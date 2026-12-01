using Dot.Config;
using Dot.DTOs;
using Microsoft.Extensions.Options;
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

		
	}
}
