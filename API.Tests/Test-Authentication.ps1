# Requires PowerShell 7 and a running API backed by a disposable PostgreSQL database.
param(
    [Parameter(Mandatory)] [uri] $BaseUrl,
    [switch] $SkipCertificateCheck
)

$ErrorActionPreference = 'Stop'
$session = [Microsoft.PowerShell.Commands.WebRequestSession]::new()
$email = "dot-test-$([guid]::NewGuid().ToString('N'))@example.com"
$password = "Test!$([guid]::NewGuid().ToString('N'))"

function Invoke-Api {
    param(
        [string] $Path,
        [int] $ExpectedStatus,
        [string] $Method = 'GET',
        [hashtable] $Body,
        [string] $CsrfToken
    )

    $request = @{
        Uri = [uri]::new($BaseUrl, $Path)
        Method = $Method
        WebSession = $session
        SkipHttpErrorCheck = $true
        SkipCertificateCheck = $SkipCertificateCheck
    }
    if ($null -ne $Body) {
        $request.ContentType = 'application/json'
        $request.Body = ConvertTo-Json -InputObject $Body -Depth 5 -Compress
    }
    if ($CsrfToken) {
        $request.Headers = @{ 'X-CSRF-TOKEN' = $CsrfToken }
    }

    $response = Invoke-WebRequest @request
    if ($response.StatusCode -ne $ExpectedStatus) {
        throw "$Method $Path returned $($response.StatusCode). Expected $ExpectedStatus."
    }

    return $response
}

$null = Invoke-Api /api/auth/me 401
$null = Invoke-Api /api/chat 401 POST @{ messages = @() }
$null = Invoke-Api /api/chat/stream 401 POST @{ messages = @() }
$credentials = @{ email = $email; password = $password }
$null = Invoke-Api /api/auth/register 400 POST $credentials

$csrf = (Invoke-Api /api/auth/csrf 200).Content | ConvertFrom-Json
$null = Invoke-Api /api/auth/register 201 POST $credentials $csrf.token
$null = Invoke-Api /api/auth/register 409 POST @{ email = $email.ToUpperInvariant(); password = $password } $csrf.token
$null = Invoke-Api /api/auth/login 401 POST @{ email = $email; password = 'WrongPassword!' } $csrf.token
$null = Invoke-Api /api/auth/login 204 POST $credentials $csrf.token

$account = (Invoke-Api /api/auth/me 200).Content | ConvertFrom-Json
if ($account.email -ne $email -or !$account.id -or $account.PSObject.Properties['passwordHash']) {
    throw 'The current-user response must contain the signed-in account ID and email only.'
}

$null = Invoke-Api /api/auth/logout 400 POST
$csrf = (Invoke-Api /api/auth/csrf 200).Content | ConvertFrom-Json
$rejectedChat = Invoke-Api /api/chat/stream 400 POST @{ messages = @() } $csrf.token
if ($rejectedChat.Content -notmatch 'Message cannot be empty') {
    throw 'The authenticated stream request did not reach chat input validation.'
}

$null = Invoke-Api /api/auth/logout 204 POST @{} $csrf.token
$null = Invoke-Api /api/auth/me 401
Write-Output 'Authentication smoke test passed.'
