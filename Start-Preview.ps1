# Local preview only. Reuses the isolated database and existing private keys.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
foreach ($file in 'backend/.dev.vars','backend/.wrangler/psgcas-v2','ai_engine/.venv/Scripts/python.exe','node_modules/wrangler/bin/wrangler.js','node_modules/vite/bin/vite.js') {
    if (!(Test-Path -LiteralPath $file)) { throw "Missing $file. See documentation/campus.md for initial setup." }
}
function Start-PreviewService($Port, $Folder, $Program, $Arguments) {
    if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) {
        Write-Host "Port $Port is in use. Leaving its process unchanged."
        return
    }
    $log = Join-Path $PSScriptRoot "preview-$Port"
    Start-Process -WindowStyle Hidden -WorkingDirectory (Join-Path $PSScriptRoot $Folder) -FilePath $Program -ArgumentList $Arguments -RedirectStandardOutput "$log.log" -RedirectStandardError "$log.err.log"
}
$env:GRADIO_SERVER_PORT = '7866'
$env:GRADIO_SERVER_NAME = '127.0.0.1'
$env:YOLO_CONFIG_DIR = Join-Path $PSScriptRoot 'ai_engine/.venv/yolo'
$env:WRANGLER_SEND_METRICS = 'false'
Start-PreviewService 7866 'ai_engine' (Join-Path $PSScriptRoot 'ai_engine/.venv/Scripts/python.exe') '-u app.py'
Start-PreviewService 8790 'backend' 'node.exe' '../node_modules/wrangler/bin/wrangler.js dev --local --ip 127.0.0.1 --port 8790 --persist-to .wrangler/psgcas-v2 --var ALLOWED_ORIGINS:http://localhost:4180 --var HF_SPACE_URL:http://127.0.0.1:7866 --show-interactive-dev-session false'
if (!(Get-NetTCPConnection -State Listen -LocalPort 4180 -ErrorAction SilentlyContinue)) {
    $env:VITE_API_URL = 'http://127.0.0.1:8790'
    npm.cmd run build -w frontend
    if ($LASTEXITCODE) { throw 'Frontend build failed' }
    Start-PreviewService 4180 'frontend' 'node.exe' '../node_modules/vite/bin/vite.js preview --port 4180 --strictPort'
}
Write-Host 'Local preview starting at http://localhost:4180/SmartPark-AI/ . Check preview-*.log for startup errors.'
