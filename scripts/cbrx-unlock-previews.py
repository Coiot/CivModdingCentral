"""Read the chart unlocks on stdin and export their CBRX gameplay details."""
import json
from pathlib import Path
import re
import sys

from cbrx_gameplay import load_gameplay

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


def make_previews(db, technologies):
    texts = dict(db.execute("SELECT Tag, Text FROM Language_en_US"))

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
            if group == "W" and not row["PrereqTech"]:
                stats.append("Available from game start")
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


    by_type = {tech["Type"]: tech for tech in technologies}
    world_items = {item["rawType"]: item for tech in technologies for group in tech["unlockGroups"]
                   if group["id"] == "W" for item in group["items"]}
    for key, tech_type, name in db.execute("""
        SELECT b.Type, b.PrereqTech, t.Text FROM Buildings b
        JOIN BuildingClasses c ON c.Type=b.BuildingClass JOIN Language_en_US t ON t.Tag=b.Description
        WHERE c.MaxGlobalInstances=1 AND b.Cost>0 ORDER BY t.Text
    """):
        if key in world_items or (tech_type and tech_type not in by_type):
            continue
        # Place wonders available from turn one on the starting technology.
        groups = by_type[tech_type or "TECH_AGRICULTURE"]["unlockGroups"]
        wonders = next((g for g in groups if g["id"] == "W"), None)
        if wonders is None:
            wonders = {"id": "W", "label": "World wonders", "items": []}
            groups.append(wonders)
        item = {"label": name, "rawType": key}
        wonders["items"].append(item)
        world_items[key] = item

    previews = {item["rawType"]: preview(group["id"], item) for tech in technologies
                for group in tech["unlockGroups"] for item in group["items"]}

    for key, name_tag, title_tag in db.execute("""
        SELECT w.BuildingType, g.Description,
               COALESCE(p.LeaderTitle, 'TXT_KEY_' || g.Type || '_LEADER_TITLE')
        FROM RTP_GovernmentWonders w JOIN JFD_Governments g ON g.Type=w.GovernmentType
        LEFT JOIN RTP_GovernmentProfiles p ON p.GovernmentType=g.Type
    """):
        if key not in world_items:
            continue
        item = world_items[key]
        item["government"] = texts[name_tag]
        item["leaderTitle"] = " / ".join(texts[tag] for tag in (title_tag, title_tag + "_FEMALE") if tag in texts)
        info = previews[key]
        # The game appends the same long construction notice to each historical wonder.
        effects = re.split(r"\s*Establishes (?:the |a cosmetic special government)", info["description"], maxsplit=1)[0]
        info["description"] = effects.rstrip() + "\nEach civilization may build one historical government wonder per game. Capturing one transfers its ongoing benefits without spending that choice. A captured government can be adopted if the captor has no historical government yet. Its own construction takes precedence."

    for key, name_tag, title_tag in db.execute("""
        SELECT BuildingType, GovernmentDescription, LeaderTitle FROM RTP_FutureWonders
        WHERE GovernmentType IS NOT NULL
    """):
        if key not in world_items:
            continue
        item = world_items[key]
        item["government"] = texts[name_tag]
        item["leaderTitle"] = texts[title_tag]
        info = previews[key]
        info["description"] = re.sub(
            r"^Establishes the .+? government and grants the leader title [^.]+\. ",
            "", info["description"], flags=re.M,
        )

    return {"technologies": technologies, "previews": previews}

if __name__ == "__main__":
    gameplay = Path(sys.argv[1]).resolve() / "Gameplay"
    db = load_gameplay(gameplay, Path(__file__).resolve().parents[1] / "src/lib/data")
    json.dump(make_previews(db, json.load(sys.stdin)), sys.stdout)
