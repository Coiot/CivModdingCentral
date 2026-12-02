"""Read the chart unlocks on stdin and export their CBRX gameplay details."""
import json
from pathlib import Path
import re
import sys

gameplay = Path(sys.argv[1]) / "Gameplay"
sys.path.insert(0, str(gameplay / "CBRX Tech Tree/tests"))
from database import apply_mod, seed, xml_statements

db, schema = seed(Path(__file__).resolve().parents[1] / "src/lib/data")
for mod in ("CBRX Tech Tree", "Enlightenment Era (Coiot Edit)", "Future Worlds (Coiot Edit)"):
    apply_mod(db, schema, gameplay / mod, verify=False)
jfd = gameplay / "JFD's Rise to Power (Coiot Edit)/Database"
changes = gameplay / "CBRX Gameplay Changes/Database"
for path in (jfd / "Buildings.sql", jfd / "Localization.sql", changes / "Cities.sql",
             changes / "Units.sql", changes / "StrategicResources.sql"):
    db.executescript(path.read_text())
for _, sql, args in xml_statements(changes / "Localization.xml", schema):
    db.execute(sql, args)

texts = dict(db.execute("SELECT Tag, Text FROM Language_en_US"))
tables = {"U": "Units", "B": "Buildings", "W": "Buildings", "N": "Buildings",
          "P": "Projects", "I": "Builds", "R": "Resources"}


# Use natural phrasing for tooltip copy while retaining names from the game.
phrasing = {
    "industrial-era": "Industrial Era", "renaissance-era": "Renaissance Era",
    "late-game": "late game", "early-game": "early game", "end-game": "endgame",
    "mid-game": "midgame", "anti-tank": "antitank", "civilization-wide": "civilization wide",
    "empire-wide": "empire wide", "direct-combat": "direct combat", "front-line": "frontline",
    "land-based": "land based", "sea-based": "sea based", "long-range": "long range",
    "main-path": "main path", "newly-trained": "newly trained", "non-air units": "units other than aircraft",
    "non-occupied": "unoccupied", "special-government": "special government", "toe-to-toe": "toe to toe",
}
phrase_pattern = re.compile(r"\b(?:" + "|".join(map(re.escape, phrasing)) + r")\b", re.I)


def display_phrase(match):
    original = match.group()
    result = phrasing[original.lower()]
    return result[:1].upper() + result[1:] if original[0].isupper() else result


def lookup(table, key):
    row = db.execute(f"SELECT * FROM {table} WHERE Type = ?", (key,)).fetchone()
    if row is None:
        raise ValueError(f"Missing {table} row for {key}")
    return dict(row)


def names(table, keys):
    return ", ".join(texts[lookup(table, key)["Description"]] for key, in keys)


def yields(table, field, key):
    return ", ".join(f"{amount:+} {texts[lookup('Yields', kind)['Description']]}"
                     for kind, amount in db.execute(
                         f"SELECT YieldType, Yield FROM {table} WHERE {field} = ? AND Yield != 0", (key,)))


def preview(group, item):
    key = item["rawType"]
    table = tables[group]
    row = lookup(table, key)
    stats = []

    def add(label, value):
        if value:
            stats.append(f"{label}: {value}")

    if group == "I":
        build = row
        if build["ImprovementType"]:
            row = lookup("Improvements", build["ImprovementType"])
            add("Base yields", yields("Improvement_Yields", "ImprovementType", row["Type"]))
            resources = db.execute("SELECT ResourceType FROM Improvement_ResourceTypes WHERE ImprovementType=? AND ResourceTrade=1 ORDER BY ResourceType", (row["Type"],))
            add("Connects", names("Resources", resources))
        elif build["RouteType"]:
            row = lookup("Routes", build["RouteType"])
        add("Worker cost", f"{build['Time']} work" if build["Time"] else None)
    elif group == "U":
        for field, label in (("Combat", "Strength"), ("RangedCombat", "Ranged strength"),
                             ("Range", "Range"), ("Moves", "Movement")):
            add(label, row[field])
        for resource, amount in db.execute("SELECT ResourceType, Cost FROM Unit_ResourceQuantityRequirements WHERE UnitType=?", (key,)):
            add("Requires", f"{amount} {texts[lookup('Resources', resource)['Description']]}")
    elif group in ("B", "W", "N"):
        add("Yields", yields("Building_YieldChanges", "BuildingType", key))
        add("Happiness", row["Happiness"])
        if row["SpecialistCount"]:
            add("Specialist slots", f"{row['SpecialistCount']} × {texts[lookup('Specialists', row['SpecialistType'])['Description']]}")
    elif group == "R":
        add("Resource type", ("Bonus", "Strategic", "Luxury")[row["ResourceUsage"]])
        add("Tile yields", yields("Resource_YieldChanges", "ResourceType", key))

    if group in ("B", "W", "N", "U", "P") and row["Cost"] > 0:
        add("Production cost", row["Cost"])
    add("Gold maintenance", row.get("GoldMaintenance"))
    description = next((texts[row[field]] for field in ("Help", "Strategy")
                        if row.get(field) in texts and texts[row[field]]), "")
    if not description and group == "I":
        description = texts.get(build["Help"], "")
    description = re.sub(r"\[NEWLINE\]", "\n", description)
    description = re.sub(r"\[[^\]]+\]", "", description)
    description = "\n".join(" ".join(line.split()) for line in description.splitlines() if line.strip())
    if not stats and not description:
        raise ValueError(f"No gameplay information for {key}")
    return {"stats": stats, "description": phrase_pattern.sub(display_phrase, description)}


result = {item["rawType"]: preview(group["id"], item) for tech in json.load(sys.stdin)
          for group in tech["unlockGroups"] for item in group["items"]}
json.dump(result, sys.stdout)
