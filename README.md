# Dot

Dot is a local AI chatbot built with React, ASP.NET Core, and Ollama. It supports follow-up questions and Markdown replies with highlighted code. Conversations reset when you reload the page.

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