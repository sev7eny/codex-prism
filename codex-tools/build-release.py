"""Build the offline Windows marketplace ZIP. Codex Prism, GPL-3.0-only."""
from pathlib import Path
import hashlib
import json
import os
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

project = Path(__file__).resolve().parent.parent
plugin = project / "plugins" / "codex-prism"
manifest = json.loads((plugin / "plugin.json").read_text(encoding="utf-8-sig"))
version = manifest["version"]
release = project / "dist" / f"Codex-Prism-{version}-Windows.zip"
release.parent.mkdir(parents=True, exist_ok=True)
catalog = {
    "name": "codex-prism-local", "interface": {"displayName": "Codex Prism"},
    "plugins": [{"name": manifest["name"], "source": {"source": "local", "path": "./plugins/codex-prism"},
                 "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"}, "category": "Productivity"}],
}
entries = {}
for item in ["plugin.json", "README.md", "NOTICE", "LICENSE", "THIRD_PARTY_NOTICES.md", "codex.js", "codex.css",
             "settings.js", "studio.js", "wallpaper.js", "model-picker.js", "context-vial.js", "launcher.cjs", "windows.cjs", "assets", "skills", "prism"]:
    p = plugin / item
    for f in (sorted(p.rglob("*")) if p.is_dir() else [p]):
        if f.is_file():
            entries[f.relative_to(plugin).as_posix()] = f.read_bytes()
def dump(obj):
    return (json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")
inventory = {name: hashlib.sha256(content).hexdigest() for name,content in entries.items()}
entries["release-files.json"] = dump(inventory)
bootstrap = r"""@echo off
setlocal
set "PRISM_SETUP=%~dp0plugins\codex-prism\windows.cjs"
set "PRISM_QUIET="
if /i "%~1"=="--quiet" set "PRISM_QUIET=--quiet"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $p=Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1; if (!$p) { throw 'Install Codex Desktop for Windows first.' }; $node=Join-Path $p.InstallLocation 'app\resources\cua_node\bin\node.exe'; if ($env:PRISM_QUIET) { & $node $env:PRISM_SETUP install --quiet } else { & $node $env:PRISM_SETUP install }; exit $LASTEXITCODE"
set "PRISM_RESULT=%ERRORLEVEL%"
if not "%PRISM_RESULT%"=="0" if not defined PRISM_QUIET pause
exit /b %PRISM_RESULT%
"""
delivery = {"Install.cmd": bootstrap.replace("\n", "\r\n").encode("ascii"), "README.md": entries["README.md"],
            ".agents/plugins/marketplace.json": dump(catalog), **{"plugins/codex-prism/"+k:v for k,v in entries.items()}}
temp = release.with_suffix(".zip.tmp")
with ZipFile(temp, "w") as z:
    for name, content in sorted(delivery.items()):
        info = ZipInfo(name, date_time=(2026,12,2,0,0,0)); info.compress_type = ZIP_DEFLATED
        z.writestr(info,content,compresslevel=9)
with ZipFile(temp) as z:
    assert z.testzip() is None and len(z.namelist())==len(delivery)
os.replace(temp,release)
print(release, release.stat().st_size, hashlib.sha256(release.read_bytes()).hexdigest())
