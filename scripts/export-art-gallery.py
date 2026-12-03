#!/usr/bin/env python3
"""Refresh the individual website assets from the local game-art exports."""
from filecmp import cmp
import json
from pathlib import Path
import re
from shutil import copyfile
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[1]
GALLERY = ROOT / ".cache/art-gallery"
VIEWER = ROOT / ".cache/leader-scene/site"


def export(output):
    entries = json.loads((GALLERY / "manifest.json").read_text())
    leaders = json.loads((VIEWER / "leaders.json").read_text())
    scenes = {entry["id"] for entry in entries if entry["category"] == "Leader scenes"}
    if not scenes or scenes != {leader["id"] for leader in leaders}:
        raise ValueError("Rebuild the gallery index after exporting the leader scenes")
    files = {}
    for entry in entries:
        for field in ("url", "thumbnail"):
            url = entry[field]
            if url.startswith("/img/pedia-game-icons.svg#"):
                continue
            filename = url.rsplit("/", 1)[-1]
            if not re.fullmatch(r"[a-f0-9]{20}\.webp", filename):
                raise ValueError(f"Unexpected gallery image: {url}")
            key = "images/" + filename
            files[key] = GALLERY / key
            entry[field] = "/gallery-assets/" + key
    for name in ["three.module.js", "three.core.js", "OrbitControls.js", "LICENSE", "leaders.json"]:
        files["viewer/" + name] = VIEWER / name
    for leader in sorted(scenes):
        if not re.fullmatch(r"[a-z0-9-]+", leader):
            raise ValueError(leader)
        directory = VIEWER / "scenes" / leader
        metadata = json.loads((directory / "scene.json").read_text())
        names = {"scene.json", "scene.bin", "color-key.rgba"}
        names.update(f"{kind}-{i}.png" for kind in ("reflection", "diffuse") for i in range(6))
        for model in metadata["models"]:
            for mesh in model["meshes"]:
                for group in mesh["groups"]:
                    names.update(v for v in group.values() if isinstance(v, str) and v.endswith((".webp", ".png")))
        for name in names:
            if Path(name).name != name:
                raise ValueError(name)
            files[f"viewer/scenes/{leader}/{name}"] = directory / name
    # Verify the source set before updating the served files. Write the catalog
    # last so every new reference already has a file at its published URL.
    for source in files.values():
        if not source.is_file():
            raise FileNotFoundError(source)
    for key, source in files.items():
        destination = output / key
        if destination.is_file() and cmp(source, destination, shallow=False):
            continue
        destination.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(dir=destination.parent, delete=False) as temporary:
            staged = Path(temporary.name)
        try:
            copyfile(source, staged)
            staged.chmod(0o644)
            staged.replace(destination)
        finally:
            staged.unlink(missing_ok=True)
    with NamedTemporaryFile(dir=output, mode="w", delete=False) as temporary:
        json.dump(entries, temporary, separators=(",", ":"))
        manifest = Path(temporary.name)
    manifest.chmod(0o644)
    manifest.replace(output / "manifest.json")
    print(f"{len(entries)} entries, {len(scenes)} scenes, {len(files) + 1} files")


if __name__ == "__main__":
    export(ROOT / "static/gallery-assets")
