using Microsoft.AspNetCore.Mvc;

namespace Dot.Controllers
{
	public class ChatController : ControllerBase
	{
		[HttpGet("chat")]
		[ProducesResponseType(StatusCodes.Status200OK)]
		public string Ask(string prompt)
		{
			return prompt;
		}
	}
}
