using Dot.Config;
using Dot.DTOs;
using Microsoft.Extensions.Options;
using System.Runtime.CompilerServices;
using System.Text.Json;

namespace Dot.Providers;

public sealed class GroqProvider(HttpClient httpClient, IOptions<GroqOptions> options) : IAIProvider
{
    public async Task<string> GenerateResponseAsync(
        IReadOnlyList<ChatMessage> messages, CancellationToken cancellationToken = default)
    {
        using var request = CreateRequest(messages, stream: false);
        using var response = await httpClient.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();

        var result = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
        var answer = result.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
        return string.IsNullOrWhiteSpace(answer)
            ? throw new InvalidDataException("Groq returned an empty answer.")
            : answer;
    }

    public async IAsyncEnumerable<ChatChunk> StreamResponseAsync(
        IReadOnlyList<ChatMessage> messages,
        [EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.Value.TimeoutSeconds));
        var token = timeout.Token;

        using var request = CreateRequest(messages, stream: true);
        using var response = await httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token);
        response.EnsureSuccessStatusCode();
        using var stream = await response.Content.ReadAsStreamAsync(token);
        using var reader = new StreamReader(stream);

        while (await reader.ReadLineAsync(token) is { } line)
        {
            if (!line.StartsWith("data:", StringComparison.Ordinal))
                continue;

            var data = line[5..].Trim();
            if (data == "[DONE]")
            {
                yield return new ChatChunk("done", "");
                yield break;
            }

            using var document = JsonDocument.Parse(data);
            var frame = document.RootElement;
            if (frame.TryGetProperty("error", out _))
                throw new IOException("Groq reported an error during streaming.");

            if (frame.GetProperty("choices").GetArrayLength() == 0)
                continue;

            var delta = frame.GetProperty("choices")[0].GetProperty("delta");
            if (delta.TryGetProperty("reasoning", out var reasoning) &&
                reasoning.GetString() is { Length: > 0 } thinking)
                yield return new ChatChunk("thinking", thinking);

            if (delta.TryGetProperty("content", out var content) &&
                content.GetString() is { Length: > 0 } answer)
                yield return new ChatChunk("answer", answer);
        }

        throw new IOException("Groq stream ended before generation completed.");
    }

    private HttpRequestMessage CreateRequest(IReadOnlyList<ChatMessage> messages, bool stream)
    {
        var body = new { model = options.Value.Model, messages, stream };

        return new HttpRequestMessage(HttpMethod.Post, "chat/completions")
        {
            Content = JsonContent.Create(body)
        };
    }
}