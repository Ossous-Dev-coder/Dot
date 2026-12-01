using Dot.DTOs;
using Dot.Services;
using Microsoft.AspNetCore.Mvc;

namespace Dot.Controllers
{
	[ApiController]
	[Route("api/[controller]")]
	public class ChatController : ControllerBase
	{
		private readonly IChatService _chatService;

		public ChatController(IChatService chatService)
		{
			_chatService = chatService;
		}

		[HttpPost]
		[ProducesResponseType(StatusCodes.Status200OK)]
		public async Task<ActionResult<ChatResponse>> Send([FromBody] ChatRequest request, CancellationToken cancellationToken)
		{
			if (request.Messages == null || request.Messages.Count == 0)
			{
				return BadRequest("Message cannot be empty.");
			}

			var response = await _chatService.SendMessageAsync(request, cancellationToken);

			return Ok(response);
		}
	}
}
