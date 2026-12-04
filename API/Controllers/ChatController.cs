using Dot.DTOs;
using Dot.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dot.Controllers
{
	[ApiController]
	[Authorize]
	[AutoValidateAntiforgeryToken]
	[Route("api/[controller]")]
	public class ChatController : ControllerBase
	{
		private readonly IChatService _chatService;

		public ChatController(IChatService chatService)
		{
			_chatService = chatService;
		}

		[HttpPost]
		public async Task<ActionResult<ChatResponse>> SendMessageAsync([FromBody] ChatRequest request, CancellationToken cancellationToken)
		{
			if (request.Messages == null || request.Messages.Count == 0)
			{
				return BadRequest("Message cannot be empty.");
			}

			var response = await _chatService.SendMessageAsync(request, cancellationToken);

			return Ok(response);
		}

		[HttpPost("stream")]
		public IResult StreamResponseAsync([FromBody] ChatRequest request, CancellationToken cancellationToken)
		{
			if (request.Messages == null || request.Messages.Count == 0)
			{
				return Results.BadRequest("Message cannot be empty.");
			}

			var chunks = _chatService.StreamResponseAsync(request, cancellationToken);

			return TypedResults.ServerSentEvents(chunks);

		}

	}
}
