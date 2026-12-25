$ErrorActionPreference = "Stop"

$required = @(
    ".env.example",
    "docker-compose.yml",
    "deploy-docnivo.sh",
    "verify-docnivo.ps1",
    "api\requirements-local.txt",
    "api\app\main.py",
    "api\app\routes_ai.py",
    "worker\app\phase7_ops.py",
    "web\src\components\AiConsentPanel.tsx"
)

foreach ($path in $required) {
    if (-not (Test-Path $path)) {
        throw "Missing required file: $path"
    }
    Write-Host "OK: $path" -ForegroundColor Green
}

powershell -NoProfile -ExecutionPolicy Bypass -File .\verify-docnivo.ps1
