using Dot.Config;
using Dot.Providers;
using Dot.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();
builder.Services.AddOpenApi();


var groqApiKey = builder.Configuration["GROQ_API_KEY"];
if (string.IsNullOrWhiteSpace(groqApiKey))
    throw new InvalidOperationException("Set GROQ_API_KEY before starting Dot.");

builder.Services.AddOptions<GroqOptions>()
    .BindConfiguration(GroqOptions.SectionName)
    .Validate(options => !string.IsNullOrWhiteSpace(options.Model), "Groq:Model is required.")
    .Validate(options => options.TimeoutSeconds > 0, "Groq:TimeoutSeconds must be positive.")
    .ValidateOnStart();

builder.Services.AddHttpClient<IAIProvider, GroqProvider>((services, client) =>
{
    var options = services.GetRequiredService<Microsoft.Extensions.Options.IOptions<GroqOptions>>().Value;
    client.BaseAddress = new Uri("https://api.groq.com/openai/v1/");
    client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", groqApiKey);
    client.Timeout = TimeSpan.FromSeconds(options.TimeoutSeconds);
});

builder.Services.AddScoped<IChatService, ChatService>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
	app.MapOpenApi();

	app.UseSwaggerUI(options =>
	{
		options.SwaggerEndpoint("/openapi/v1.json", "Dot API V1");
	});
}

app.UseHttpsRedirection();

app.MapControllers();

app.Run();

