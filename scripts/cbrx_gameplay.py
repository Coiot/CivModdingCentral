"""Load the CBRX gameplay data used by the Tech Tree Viewer."""
import json
import sys
import xml.etree.ElementTree as ET


def load_gameplay(gameplay, data):
    sys.path.insert(0, str(gameplay / "More Wonders (Coiot Edit)/tests"))
    from support import dbtools, seed

    db, schema = seed(data, content=True)
    for name in ("More Wonders (Coiot Edit)", "Religion Expansion (Coiot Edit)",
                 "CBRX Gameplay Changes", "JFD's Gameplay - Workforces (CBR Version) (v 1)",
                 "JFD's Rise to Power (Coiot Edit)"):
        dbtools.apply_mod(db, schema, gameplay / name)
    return db


def load_season_six(root, data):
    """Replay the selected Season 6 manifests against the CMC and VMC schema."""
    gameplay = root / "Gameplay"
    sys.path.insert(0, str(gameplay / "More Wonders (Coiot Edit)/tests"))
    from support import dbtools, seed

    preset = json.loads((root / "Utilities/CBRX Mod Manager/presets/CBRX Season 6.json").read_text())
    selected = {mod["id"].lower(): int(mod["version"]) for mod in preset["mods"]}
    if not selected or len(selected) != len(preset["mods"]):
        raise ValueError("The Season Six preset is empty or contains duplicate IDs.")
    manifests = {}
    for folder in (gameplay, root / "Civs"):
        for path in sorted(folder.rglob("*.modinfo")):
            manifest = ET.parse(path).getroot()
            mod_id = manifest.get("id").lower()
            if selected.get(mod_id) != int(manifest.get("version")):
                continue
            if mod_id in manifests:
                raise ValueError(f"A selected package has two manifests: {path}")
            for element in manifest.iter():
                element.tag = element.tag.rsplit("}", 1)[-1]
            manifests[mod_id] = path, manifest
    if missing := selected.keys() - manifests.keys():
        raise ValueError(f"Missing Season Six packages: {sorted(missing)}")

    db, schema = seed(data, content=False)
    # The replay seed applies the bundled DLL's database extensions, as in
    # the modset's own audits. Do not replay its schema migrations twice.
    applied = {key for key, (path, _) in manifests.items() if path.parent.name.startswith("DLL -")}
    visiting = set()

    def apply(mod_id):
        if mod_id in applied:
            return
        path, manifest = manifests[mod_id]
        if mod_id in visiting:
            raise ValueError(f"Cyclic manifest dependencies: {path}")
        visiting.add(mod_id)
        for kind in ("Dependencies", "References"):
            for ref in manifest.findall(f"{kind}/Mod"):
                key = ref.get("id").lower()
                if key in selected and int(ref.get("minversion", 0)) <= selected[key] <= int(ref.get("maxversion", 999999)):
                    apply(key)
                elif kind == "Dependencies":
                    raise ValueError(f"{path.name} requires an unavailable package: {key}")
        for entry in manifest.findall(".//UpdateDatabase"):
            action = path.parent / entry.text.replace("\\", "/")
            try:
                replay_action(db, dbtools, action)
            except Exception as error:
                raise ValueError(f"{action.relative_to(root)}: {error}") from error
        visiting.remove(mod_id)
        applied.add(mod_id)

    for mod_id in sorted(selected):
        apply(mod_id)
    return db, schema, [manifests[mod_id][0].parent for mod_id in sorted(selected)]


def replay_action(db, dbtools, action):
    """Apply a manifest database action, including Civ V XML row operations."""
    raw = action.read_bytes()
    try:
        source = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        source = raw.decode("cp1252")
    if not source.strip():
        return
    if action.suffix.lower() == ".sql":
        db.executescript(source)
        return
    document = ET.fromstring(source)
    if document.tag != "GameData":
        return  # The action carries a scene or art definition rather than gameplay data.

    quote = dbtools.quote
    fields = dbtools.fields
    insert_modes = {"Row": "INSERT", "Replace": "INSERT OR REPLACE",
                    "InsertOrIgnore": "INSERT OR IGNORE", "InsertOrAbort": "INSERT OR ABORT"}
    for table in document:
        if table.tag == "Table":
            columns = [
                quote(col.get("name")) + " " + col.get("type")
                + (" PRIMARY KEY" if col.get("primarykey") == "true" else "")
                + (" DEFAULT " + col.get("default") if col.get("default") is not None else "")
                for col in table
            ]
            db.execute("CREATE TABLE IF NOT EXISTS " + quote(table.get("name")) + " (" + ",".join(columns) + ")")
            continue
        if table.tag.startswith("Language_") and table.tag not in dbtools.LANGUAGES:
            continue
        name = quote(table.tag)
        for row in table:
            if row.tag in insert_modes:
                values = fields(row)
                columns = ",".join(map(quote, values))
                placeholders = ",".join("?" for _ in values)
                db.execute(f"{insert_modes[row.tag]} INTO {name} ({columns}) VALUES ({placeholders})",
                           list(values.values()))
                continue
            if row.tag not in ("Update", "Delete"):
                raise ValueError(f"Unsupported XML operation: {table.tag}/{row.tag}")
            where = fields(row.find("Where") if row.tag == "Update" else row)
            clause = " WHERE " + " AND ".join(quote(k) + "=?" for k in where) if where else ""
            if row.tag == "Delete":
                db.execute(f"DELETE FROM {name}" + clause, list(where.values()))
            else:
                values = fields(row.find("Set"))
                assignments = ",".join(quote(k) + "=?" for k in values)
                db.execute(f"UPDATE {name} SET {assignments}" + clause,
                           [*values.values(), *where.values()])
