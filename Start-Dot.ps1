$ErrorActionPreference = 'Stop'

$envPath = Join-Path $PSScriptRoot '.env'
$originalKey = $env:GROQ_API_KEY

if ([string]::IsNullOrWhiteSpace($originalKey) -and (Test-Path -LiteralPath $envPath -PathType Leaf)) {
    foreach ($line in Get-Content -LiteralPath $envPath) {
        if ($line -match '^\s*GROQ_API_KEY\s*=\s*(.*?)\s*$') {
            $key = $Matches[1]
            if ($key -match '^(["''])(.*)\1$') {
                $key = $Matches[2]
            }
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($key)) {
        $env:GROQ_API_KEY = $key
    }
}

if ([string]::IsNullOrWhiteSpace($env:GROQ_API_KEY)) {
    throw 'Set GROQ_API_KEY in the .env file next to Start-Dot.ps1.'
}

try {
    $projectPath = Join-Path $PSScriptRoot 'API/Dot.csproj'
    dotnet run --project $projectPath @args
    $exitCode = $LASTEXITCODE
}
finally {
    $env:GROQ_API_KEY = $originalKey
}

exit $exitCode