"""Rebuild the Windows Codex Prism offline package. Updated 2026-12-19. GPL-3.0-only."""
from pathlib import Path
import hashlib
import json
import os
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

project = Path(__file__).resolve().parent.parent
plugin = project / "plugins" / "codex-prism"
manifest = json.loads((plugin / "plugin.json").read_bytes())
version = manifest["version"]
if manifest["name"] != "codex-prism" or not re.fullmatch(r"\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?", version):
    raise ValueError("Unexpected plugin name or version")

# Use the same allowlist as the installer. Never sweep local work files into a ZIP.
inventory_file = "release-files.json"
inventory_bytes = (plugin / inventory_file).read_bytes()
inventory = json.loads(inventory_bytes)
required = {
    "plugin.json", "README.md", "LICENSE", "NOTICE", "THIRD_PARTY_NOTICES.md",
    "windows.cjs", "launcher.cjs", "instance-detection.cjs", "prism-host.vbs",
    "timing.js", "interactions.js", "interactions.css", "polish.css",
    "codex.js", "codex.css", "studio.js", "studio110.css", "settings.js",
    "wallpaper.js", "model-picker.js", "context-vial.js", "workbench.js",
    "workbench.css", "gallery.js", "gallery.css", "assets/prism.svg",
    "skills/prism-appearance/SKILL.md",
}
if not required.issubset(inventory) or inventory_file in inventory:
    raise ValueError(f"Invalid inventory. Missing files: {sorted(required - inventory.keys())}")

entries = {"Install.cmd": (project / "Install.cmd").read_bytes(),
           "plugins/codex-prism/" + inventory_file: inventory_bytes}
for name, digest in inventory.items():
    path = plugin / name
    if (not re.fullmatch(r"[A-Za-z0-9._/-]+", name) or path.resolve() != path
            or plugin not in path.parents or path.relative_to(plugin).as_posix() != name):
        raise ValueError(f"Invalid package path: {name}")
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"File does not match release-files.json: {name}")
    entries["plugins/codex-prism/" + name] = data

release = project / "dist" / f"Codex-Prism-{version}-Windows.zip"
release.parent.mkdir(parents=True, exist_ok=True)
temp = release.with_suffix(".zip.tmp")
with ZipFile(temp, "w") as archive:
    for name, data in sorted(entries.items()):
        info = ZipInfo(name, date_time=(2026, 12, 19, 0, 0, 0))
        info.create_system = 0
        info.compress_type = ZIP_DEFLATED
        archive.writestr(info, data, compresslevel=9)
with ZipFile(temp) as archive:
    if archive.namelist() != sorted(entries) or any(archive.read(k) != v for k, v in entries.items()):
        raise ValueError("Archive verification failed")
os.replace(temp, release)
print(release, len(entries), "files", hashlib.sha256(release.read_bytes()).hexdigest())
