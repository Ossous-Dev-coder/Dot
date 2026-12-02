using Dot.Config;
using Dot.DTOs;
using Microsoft.Extensions.Options;
using System.Runtime.CompilerServices;
using System.Text.Json;

namespace Dot.Providers
{
	public class OllamaProvider : IAIProvider
	{
		private readonly HttpClient _httpClient;
		private readonly OllamaOptions _options;

		public OllamaProvider(HttpClient httpClient, IOptions<OllamaOptions> options)
		{
			_httpClient = httpClient;
			_options = options.Value;

			_httpClient.BaseAddress = new Uri(_options.BaseUrl);
			_httpClient.Timeout = TimeSpan.FromSeconds(_options.TimeoutSeconds);
		}

		public async Task<string> GenerateResponseAsync(IReadOnlyList<ChatMessage> messages, CancellationToken cancellationToken = default)
		{
			var request = new
			{
				model = _options.Model,
				messages = messages,
				stream = false
			};

			using var response = await _httpClient.PostAsJsonAsync("/api/chat", request, cancellationToken);

			response.EnsureSuccessStatusCode();

			var result = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: cancellationToken);

			return result.GetProperty("message").GetProperty("content").GetString() 

				?? throw new InvalidOperationException("Empty AI Response");
		}

		public async IAsyncEnumerable<ChatChunk> StreamResponseAsync(IReadOnlyList<ChatMessage> messages, [EnumeratorCancellation]CancellationToken cancellationToken = default)
		{
			using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);

			timeoutCts.CancelAfter(TimeSpan.FromSeconds(_options.TimeoutSeconds));

			var token = timeoutCts.Token;

			var request = new
			{
				model = _options.Model,
				messages = messages,
				think = true,
				stream = true
			};

			using var httpRequest = new HttpRequestMessage(HttpMethod.Post, "/api/chat")
			{
				Content = JsonContent.Create(request)
			};

			using var response = await _httpClient.SendAsync(httpRequest, HttpCompletionOption.ResponseHeadersRead, token);

			response.EnsureSuccessStatusCode();

			using var stream = await response.Content.ReadAsStreamAsync(token);

			using var reader = new StreamReader(stream);

			while (await reader.ReadLineAsync(token) is { } line)
			{
				if (string.IsNullOrWhiteSpace(line))
					continue;

				using var document = JsonDocument.Parse(line);

				var root = document.RootElement;

				// Check for Ollama errors
				if (root.TryGetProperty("error", out var error))
				{
					throw new InvalidOperationException(
						error.GetString());
				}

				if (root.TryGetProperty("message", out var message))
				{
					// Extract thinking
					if (message.TryGetProperty(
						"thinking", out var thinking))
					{
						var text = thinking.GetString();

						if (!string.IsNullOrEmpty(text))
						{
							yield return new ChatChunk(
								"thinking", text);
						}
					}

					// Extract answer
					if (message.TryGetProperty(
						"content", out var content))
					{
						var text = content.GetString();

						if (!string.IsNullOrEmpty(text))
						{
							yield return new ChatChunk(
								"answer", text);
						}
					}
				}

				// Check whether generation has finished
				if (root.TryGetProperty("done", out var done) && done.GetBoolean())
				{
					yield return new ChatChunk("done", "");
					yield break;
				}
			}

			throw new IOException(
				"Ollama stream ended before generation completed.");
		}


	}
}
