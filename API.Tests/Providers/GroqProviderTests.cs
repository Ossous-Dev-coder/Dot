using Dot.Config;
using Dot.DTOs;
using Dot.Providers;
using Microsoft.Extensions.Options;
using System.Net;
using System.Text.Json;
using Xunit;

public sealed class GroqProviderTests
{
    private static readonly ChatMessage[] Messages = [new() { Role = "user", Content = "Hello" }];

    [Fact]
    public async Task SendsConversationAndReturnsAssistantText()
    {
        using var client = CreateClient(async (request, token) =>
        {
            Assert.Equal("https://api.groq.com/openai/v1/chat/completions", request.RequestUri!.AbsoluteUri);
            using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(token));
            Assert.Equal("openai/gpt-oss-20b", body.RootElement.GetProperty("model").GetString());
            Assert.Equal("Hello", body.RootElement.GetProperty("messages")[0].GetProperty("content").GetString());
            Assert.False(body.RootElement.GetProperty("stream").GetBoolean());
            return Reply("""{"choices":[{"message":{"content":"Hello back"}}]}""");
        });

        Assert.Equal("Hello back", await CreateProvider(client).GenerateResponseAsync(Messages));
    }

    [Fact]
    public async Task MapsStreamingDeltasToDotChunks()
    {
        const string frames = """
            data: {"choices":[{"delta":{"reasoning":"Thinking"}}]}

            data: {"choices":[{"delta":{"content":"Hello"}}]}

            data: {"choices":[]}

            data: [DONE]

            """;
        using var client = CreateClient(async (request, token) =>
        {
            using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(token));
            Assert.True(body.RootElement.GetProperty("stream").GetBoolean());
            Assert.False(body.RootElement.TryGetProperty("reasoning_format", out _));
            return Reply(frames);
        });
        var chunks = new List<ChatChunk>();
        await foreach (var chunk in CreateProvider(client).StreamResponseAsync(Messages))
            chunks.Add(chunk);

        Assert.Equal(new ChatChunk[] { new("thinking", "Thinking"), new("answer", "Hello"), new("done", "") }, chunks);
    }

    [Fact]
    public async Task RejectsAnInterruptedStream()
    {
        using var client = CreateClient((_, _) => Task.FromResult(Reply("""
            data: {"choices":[{"delta":{"content":"Partial"}}]}
            """)));
        await using var chunks = CreateProvider(client).StreamResponseAsync(Messages).GetAsyncEnumerator();
        Assert.True(await chunks.MoveNextAsync());
        await Assert.ThrowsAsync<IOException>(async () => { await chunks.MoveNextAsync(); });
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.NotFound)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    public async Task PreservesUpstreamFailureStatus(HttpStatusCode status)
    {
        using var client = CreateClient((_, _) => Task.FromResult(new HttpResponseMessage(status)));
        var error = await Assert.ThrowsAsync<HttpRequestException>(
            () => CreateProvider(client).GenerateResponseAsync(Messages));
        Assert.Equal(status, error.StatusCode);
    }

    [Fact]
    public async Task CancelsAnInFlightRequest()
    {
        using var cancellation = new CancellationTokenSource();
        using var client = CreateClient(async (_, token) =>
        {
            cancellation.Cancel();
            await Task.Delay(Timeout.InfiniteTimeSpan, token);
            return Reply("");
        });
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => CreateProvider(client).GenerateResponseAsync(Messages, cancellation.Token));
    }

    private static GroqProvider CreateProvider(HttpClient client) =>
        new(client, Options.Create(new GroqOptions { Model = "openai/gpt-oss-20b" }));

    private static HttpClient CreateClient(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send) =>
        new(new StubHandler(send)) { BaseAddress = new Uri("https://api.groq.com/openai/v1/") };

    private static HttpResponseMessage Reply(string body) => new(HttpStatusCode.OK) { Content = new StringContent(body) };

    private sealed class StubHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> send)
        : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            send(request, cancellationToken);
    }
}