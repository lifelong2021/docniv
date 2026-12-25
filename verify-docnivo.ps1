$ErrorActionPreference = "Stop"

if (-not (Test-Path ".\.env.local")) {
    throw "Missing .env.local in project root."
}

Get-Content .\.env.local | ForEach-Object {
    if ($_ -match '^\s*([^#=]+?)\s*=\s*(.+?)\s*$') {
        [Environment]::SetEnvironmentVariable($matches[1], $matches[2], "Process")
    }
}

$env:DATABASE_URL = "sqlite:///./docnivo_local.db"
$env:PYTHONPATH = (Get-Location).Path

.\.venv\Scripts\python.exe -c "from api.app.registry import TOOL_REGISTRY; assert len(TOOL_REGISTRY) == 33, len(TOOL_REGISTRY); print('REGISTRY_OK: 33 tools')"
.\.venv\Scripts\pytest.exe -q .\tests\test_merge.py .\tests\test_phase2.py .\tests\test_phase3.py .\tests\test_phase4.py .\tests\test_phase5.py .\tests\test_phase6.py .\tests\test_phase7.py .\tests\test_routes_ai.py

Write-Host "DOCNIVO LOCAL VERIFICATION PASSED" -ForegroundColor Green
