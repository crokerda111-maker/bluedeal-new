"""Prepare a Pages Direct Upload of tracked public images only. Run at repo root."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import zipfile

allowed = re.compile(r"public/(?:hotdeals/(?:11st-\d+|deal-[a-f0-9]{32})\.webp|products/fullpc/(?:gmarket|11st|ohou)-\d+\.webp|gmarket-linkprice-banner-320x100\.jpg)")
paths = subprocess.check_output(["git", "ls-files", "-z", "public/"]).decode().split("\0")
dest = Path(".test-tmp")
dest.mkdir(exist_ok=True)
manifest = {}
with zipfile.ZipFile(dest / "bluedeal-assets.zip", "w", compression=zipfile.ZIP_DEFLATED) as package:
    for name in filter(allowed.fullmatch, paths):
        path = Path(name)
        data = subprocess.check_output(["git", "show", "HEAD:" + name])
        if path.is_symlink() or data != path.read_bytes():
            raise ValueError("Uncommitted image or symlink")
        if path.suffix == ".jpg":
            assert data.startswith(b"\xff\xd8\xff")
        else:
            assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
        digest = hashlib.sha256(data).hexdigest()
        manifest[name[len("public"):]] = digest
        entry = "img/" + digest + path.suffix
        if entry not in package.namelist():
            package.writestr(entry, data)
    if not manifest:
        raise ValueError("No eligible images")
    package.writestr("_headers", "/img/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n  Cross-Origin-Resource-Policy: cross-origin\n")
    package.writestr("404.html", "<!doctype html><title>404</title>Image not found")
    package.writestr("index.html", '<!doctype html><meta name="robots" content="noindex"><title>BLUEDEAL Images</title><a href="https://bluedeal.co.kr/">BLUEDEAL</a>')
(dest / "images.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(len(manifest), "source paths,", len(set(manifest.values())), "distinct images")
