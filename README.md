# Dot

Dot is a local AI chatbot built with React, ASP.NET Core, and Ollama. It supports follow-up questions and Markdown replies with highlighted code. Conversations reset when you reload the page.

## Backend authentication

Set `ConnectionStrings__Dot` to your PostgreSQL connection string and `GROQ_API_KEY` to your API key in the environment. Apply the Identity migration and run the HTTPS profile.

```powershell
dotnet tool install --global dotnet-ef --version 10.0.15
dotnet ef database update --project API/Dot.csproj
dotnet run --project API/Dot.csproj --launch-profile https
```

Fetch `GET /api/auth/csrf` and send its token as the `X-CSRF-TOKEN` header on POST requests, keeping the cookies in the same client. Register and log in with a JSON body containing `email` and `password`. Fetch a fresh CSRF token after login. Both chat endpoints require the session cookie and a CSRF token. The React sign-in flow and chat history are still pending.

With a disposable PostgreSQL database and the API running, run `./API.Tests/Test-Authentication.ps1 -BaseUrl https://localhost:7165` in PowerShell 7.

## Run locally

You need the .NET 10 SDK, Node.js 22.12+ (or 20.19+ on Node 20), and Ollama.

1. Start Ollama and run `ollama pull qwen3:1.7b`.
2. From the repository root, run the API in PowerShell. Skip the first line if Ollama is on port 11435.

   ```powershell
   $env:Ollama__BaseUrl = 'http://localhost:11434'
   dotnet run --project API/Dot.csproj --launch-profile http
   ```

3. In a second terminal, start the frontend.

   ```sh
   cd Frontend
   npm ci
   npm run dev
   ```

Open [localhost:5173](http://localhost:5173). Vite forwards chat requests to the API on port 5095. For the HTTPS launch profile, see the [frontend setup](Frontend/README.md).