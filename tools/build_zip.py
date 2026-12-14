"""Builds the Chrome Web Store package: save-to-sheet-<version>.zip.

The "key" field only fixes the extension ID of an unpacked copy (Google sign-in
needs the same ID as in the store). The store signs the package itself, so the
field is left out of the ZIP.
"""
import json
import pathlib
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
manifest = json.loads((root / "manifest.json").read_text("utf-8"))
manifest.pop("key", None)
out = root / f"save-to-sheet-{manifest['version']}.zip"

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("manifest.json", json.dumps(manifest, indent=2, ensure_ascii=False))
    for folder in ("src", "icons"):
        for f in sorted((root / folder).iterdir()):
            if not f.name.startswith("."):
                z.write(f, f"{folder}/{f.name}")
print(out.name)
