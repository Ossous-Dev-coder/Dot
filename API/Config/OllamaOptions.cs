namespace Dot.Config
{
	public class OllamaOptions
	{
		public const string SectionName = "Ollama";

		public required	string BaseUrl { get; set; }
		public required string Model { get; set; }
		public int TimeoutSeconds { get; set; } = 180;

	}
}
