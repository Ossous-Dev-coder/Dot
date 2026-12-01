using Dot.DTOs;

namespace Dot.Services
{
	public interface IChatService
	{
		Task<ChatResponse> SendMessageAsync(ChatRequest request, CancellationToken cancellation = default);
	}
}
