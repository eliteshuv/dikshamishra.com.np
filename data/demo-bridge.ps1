<#
.SYNOPSIS
  Optional Local Live Bridge for dikshamishra.com.np Demo Hub.
  Starts a lightweight CORS-enabled HTTP controller on http://127.0.0.1:9090
  so clicking "Launch Local Backend" on dikshamishra.com.np can spin up your
  real local FastAPI, Streamlit, Node, or Ollama backends from ALL_projects.

.USAGE
  .\demo-bridge.ps1
  # Optional public tunnel during remote presentations:
  # cloudflared tunnel --url http://127.0.0.1:9090
#>

param(
    [int]$Port = 9090
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Py = Join-Path $Root "_shared_venv\Scripts\python.exe"
if (!(Test-Path $Py)) {
    Write-Error "Shared Python venv not found at $Py"
    exit 1
}

$BridgeScript = @"
import json, subprocess, os, sys
from http.server import HTTPServer, BaseHTTPRequestHandler

ROOT = r'''$Root'''
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9090

TARGET_PORTS = {
    'sentrix-api': 8002,
    'urop': 8501,
    'edurag': 8502,
    'hospital-api': 8005,
    'aerospace-web': 5000,
    'aerospace-hazard': 8503,
    'aerospace-maint': 8504,
    'aerospace-pilot': 8505,
    'hs8708': 8080,
    'veedol': 8008,
    'import-classifier': 8507,
    'inventory': 8508,
    'bus': 4080,
    'streambase': 8506,
    'ecommerce': 5050,
    'lan-chat': 3000,
    'phone-finder': 8000,
}
PROCS = {}

class Handler(BaseHTTPRequestHandler):
    def _cors(self, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_OPTIONS(self):
        self._cors(204)

    def do_GET(self):
        if self.path == '/health':
            self._cors(200)
            running = {k: {'running': p.poll() is None, 'port': TARGET_PORTS.get(k)} for k, p in PROCS.items()}
            self.wfile.write(json.dumps({'ok': True, 'targets': running}).encode())
            return
        self._cors(404)
        self.wfile.write(json.dumps({'error': 'not found'}).encode())

    def do_POST(self):
        if self.path.startswith('/api/start/'):
            target = self.path.split('/api/start/', 1)[1].strip()
            if not target.replace('-', '').isalnum():
                self._cors(400)
                self.wfile.write(json.dumps({'ok': False, 'message': 'Invalid target'}).encode())
                return
            if target not in PROCS or PROCS[target].poll() is not None:
                PROCS[target] = subprocess.Popen(
                    ['powershell', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(ROOT, 'run.ps1'), target],
                    cwd=ROOT,
                    creationflags=subprocess.CREATE_NEW_CONSOLE if os.name == 'nt' else 0
                )
            p = TARGET_PORTS.get(target)
            url = f'http://127.0.0.1:{p}' if p else None
            self._cors(200)
            self.wfile.write(json.dumps({'ok': True, 'target': target, 'url': url, 'message': f'Launched {target}'}).encode())
            return
        self._cors(404)
        self.wfile.write(json.dumps({'ok': False, 'message': 'unknown route'}).encode())

print(f'Demo Live Bridge listening on http://127.0.0.1:{PORT} (CORS enabled for dikshamishra.com.np)')
HTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
"@

Write-Host "Starting ALL_projects Demo Live Bridge on http://127.0.0.1:$Port ..." -ForegroundColor Cyan
& $Py -c $BridgeScript $Port
