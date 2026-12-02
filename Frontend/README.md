# Dot frontend

## Local setup

1. Install the Node version supported by the existing Vite scaffold and the .NET SDK required by the API.
2. Start Ollama with the model configured in `API/appsettings.json`. The current defaults are `qwen3:1.7b` and `http://localhost:11435`. If Ollama uses its default port, set `Ollama__BaseUrl=http://localhost:11434` in the API process environment.
3. From the repository root, start the API with `dotnet run --project API/Dot.csproj --launch-profile http`.
4. In `Frontend`, run `npm ci`, copy `.env.example` to `.env.local`, and run `npm run dev`. Open the URL Vite prints.

Vite forwards `/api` to `DOT_API_PROXY_TARGET` during development. Keep `VITE_API_BASE_URL` empty for that setup. If the API uses the HTTPS launch profile, set `DOT_API_PROXY_TARGET=https://localhost:7165` in `.env.local` so Vite connects directly to HTTPS. Start Vite again after changing environment variables.

## Verification and deployment

Run `npm test`, `npm run lint`, and `npm run build` in `Frontend`. The build includes TypeScript checks.

Serve `dist` and forward `/api` to ASP.NET Core on the same origin in production. The Vite development proxy is not included in the build. For a separate API origin, set `VITE_API_BASE_URL` before building and ensure the hosting layer permits the frontend origin through CORS.