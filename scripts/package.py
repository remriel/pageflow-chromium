"""Build a self-contained unpacked-extension ZIP from an explicit file list."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
base = root / "extension"
manifest = json.loads((base / "manifest.json").read_text(encoding="utf-8"))
assert manifest["manifest_version"] == 3
files = ["manifest.json", *manifest["content_scripts"][0]["js"],
         "popup.html", "popup.css", "popup.js", *manifest["icons"].values()]
assert set(files) == {p.relative_to(base).as_posix() for p in base.rglob("*") if p.is_file()}
output = root / "dist" / ("Pageflow-" + manifest["version"] + ".zip")
output.parent.mkdir(exist_ok=True)
with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
    for name in files:
        archive.write(base / name, name)
with ZipFile(output) as archive:
    assert set(archive.namelist()) == set(files)
print(output, len(files), "files")
