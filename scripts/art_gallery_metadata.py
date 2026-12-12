#!/usr/bin/env python3
"""Annotate gallery exports with Civilization V's gameplay and art references."""
from argparse import ArgumentParser
from collections import defaultdict
from importlib import import_module
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/lib/data"
ATLAS_ID = re.compile(r"([A-Z0-9_]+)\[(\d+)\]")
ATLAS_FIELDS = (
    ("IconAtlas", "PortraitIndex"), ("IconAtlas", "IconIndex"),
    ("IconAtlasAchieved", "PortraitIndex"), ("AlphaIconAtlas", "PortraitIndex"),
    ("UnitFlagAtlas", "UnitFlagIconOffset"),
)

# Scenario NewCivilizations.xml files replace stock civilizations, including
# their localized names. The normal game schema only has the original rows.
SCENARIO_CIVS = {
    "EXPANSION_SCEN": ["The Goths", "The Franks", "The Vandals", "The Almohads", "The Ayyubids",
                       "Orlin", "Vedria", "Pulias", "Eruch", "Dalmace"],
    "CIVIL_WAR": ["Union", "Confederacy"],
    "HARALD": [None, "Normandy", "Norway", "England"],
    "KAMEHAMEHA": [None, "Samoa", "Tonga", "Tahiti"],
    "SEJONG": [None, "Manchuria"],
}
SCENARIO_LEADERS = {
    "EXPANSION_SCEN": [("Ignace Curnow", "Orlin"), ("Luther Griggs", "Vedria"),
                       ("Octavius Cutler", "Pulias"), ("Cyrus Rotheram", "Eruch"),
                       ("Clinton Alderdice", "Dalmace")],
    "CIVIL_WAR": [("Jefferson Davis", "Confederacy"), ("Abraham Lincoln", "Union")],
    "HARALD": [None, ("Harold Godwinson", "England"), ("Harald Hardrada", "Norway"),
               ("William the Conqueror", "Normandy")],
}
SCENARIO_ART = {
    "goth": "The Goths", "franks": "The Franks", "vandals": "The Vandals",
    "almohad": "The Almohads", "ayyubid": "The Ayyubids", "davis": "Confederacy",
    "lincoln": "Union", "jeffersondavis": "Confederacy", "abelincoln": "Union",
    "leopold_ii": "Belgium", "paul_kruger": "The Boers", "nurhaci": "Manchuria",
    "ignace_curnow": "Orlin", "luther_griggs": "Vedria", "octavius_cutler": "Pulias",
    "cyrus_rotheram": "Eruch", "clinton_alderdice": "Dalmace",
    "bluetooth": "Denmark", "conqueror": "Normandy", "godwinson": "England",
    "hardrada": "Norway", "gilgamesh": "Sumeria", "muwatallis": "The Hittites",
    "mapmanchu360x410": "Manchuria", "maphittite360x410": "The Hittites", "mapsumeria360x410": "Sumeria",
    "screen_confed": "Confederacy", "screen_union": "Union", "sv_bannercavalry": "Manchuria",
    "sv_clan": "Manchuria", "sv_confederate_ironclad_acw": "Confederacy", "sv_union_ironclad_acw": "Union",
}
# The same scenario unit can have a portrait, a separate white flag and
# a strategic sprite. Only bind types shared by the actual scenario rows.
SCENARIO_UNITS = {
    "Axeman": ("UNIT_VANDAL_AXEMAN", "The Vandals", "sv_axeman.dds"),
    "Seaxman": ("UNIT_FRANK_SEAXMAN", "The Franks", "sv_seaxman.dds"),
    "Gadrauht": ("UNIT_GOTH_GADRAUHT", "The Goths", "sv_gadraught.dds"),
    "Huscarl": ("UNIT_SAXON_HUSCARL", "England", "sv_huscarl.dds"),
    "Land Ironclad": ("UNIT_LAND_IRONCLAD", None, "sv_landironclad.dds"),
    "Landship": ("UNIT_LANDSHIP", None, "sv_landship.dds"),
    "Land Leviathan": ("UNIT_LAND_LEVIATHAN", None, "sv_landleviathan.dds"),
    "Flyer": ("UNIT_FLYER", None, "sv_flyer.dds"),
    "Airship": ("UNIT_AIRSHIP", None, "sv_airship.dds"),
    "Sky Fortress": ("UNIT_SKY_FORTRESS", None, "sv_skyfortress.dds"),
    "Treasure": ("UNIT_TREASURE", None, "sv_treasure.dds"),
    "Explorer": ("UNIT_EXPLORER", None, "sv_explorer.dds"),
}
# Names from the scenario database updates, in their sheet order. Shared
# portraits are labeled for the artwork in common across the relevant rows.
SCENARIO_SLOTS = {
    "EXPANSION_SCEN_UNIT_ATLAS": ["Axeman", "Seaxman", "Gadrauht", "Land Ironclad", "Landship",
                                  "Land Leviathan", "Flyer", "Airship", "Sky Fortress", "Scourge of God"],
    "EXPANSION_SCEN_BUILDING_ATLAS": ["Stave Church", "Chateau", "Madrasah", "Grandstand", "Luboric Factory",
                                      "Torus Dynamo", "Aetherium Factory", "Aerodrome", "Clockwork Chest", "Hov"],
    "EXPANSION_SCEN_WONDER_ATLAS": ["Analytical Engine", "Biltmore House", "Inventor’s Hall", "Carnegie Hall",
                                    "Perpetual Motion Engine", "Subterranean Colony", "United Nations"],
    "EXPANSION_SCEN_TECH_ATLAS": ["Steampunk Technologies I", "Steampunk Technologies II",
                                  "Acoustics", "Exploration"],
    "CIVIL_WAR_UNIT_ATLAS": ["Confederate Cannon", "Confederate Carbine Cavalry", "Confederate Cavalry",
                             "Ironclad", "Confederate Rifled Cannon", "Confederate Infantry",
                             "Union Cannon", "Union Carbine Cavalry", "Union Cavalry", "Monitor",
                             "Union Rifled Cannon", "Union Infantry"],
    "CIVIL_WAR_UNIT_FLAG_ATLAS": ["Carbine Cavalry", "Ironclad", "Rifled Cannon", "Monitor", "Infantry Corps"],
    "CIVIL_WAR_GREATGENERAL_ATLAS": ["Confederate Great General", "Union Great General"],
    "CIVIL_WAR_RESOURCE_ATLAS_EXP2": ["Manpower"],
    "DLC02_UNIT_ATLAS": [None, None, "Privateer", None, "Treasure"],
    "HARALD_UNIT_ATLAS": [None, None, "Huscarl"],
    "SEJONG_UNIT_FLAG_ATLAS": [None, None, "Clan", "Banner Cavalry"],
}
for prefix in ("EXPANSION_SCEN", "DLC02", "HARALD"):
    SCENARIO_SLOTS[prefix + "_UNIT_FLAG_ATLAS"] = SCENARIO_SLOTS[prefix + "_UNIT_ATLAS"]
SCENARIO_SLOTS["EXPANSION2_BUILDING_ATLAS"] = {10: "Staatsmuseum", 11: "Turkish Bath"}
SCENARIO_SLOTS["EXPANSION2_UNIT_ATLAS"] = {5: "Explorer"}
SCENARIO_SLOTS["EXPANSION2_UNIT_FLAG_ATLAS"] = {5: "Explorer"}

# Pre-BNW policy rows from CIV5Policies.xml. Both sheets use the same offsets.
OLDER_POLICIES = {
    0: "Autocracy", 1: "Populism", 2: "Militarism", 3: "Fascism", 4: "Police State", 5: "Total War",
    7: "Trade Unions", 12: "Freedom", 13: "Constitution", 14: "Universal Suffrage", 15: "Civil Society",
    16: "Free Speech", 17: "Democracy", 30: "Order", 31: "United Front", 32: "Socialism", 33: "Nationalism",
    34: "Planned Economy", 35: "Communism",
}
# For sheet cells without an active database row, describe the visible art.
# These are intentionally not linked to an inferred gameplay Type.
EXTRA_SLOTS = {
    "BW_ATLAS_1": {4: "Industrial Smokestacks", 12: "Medical Lab", 17: "Spice Market", 20: "Theatre",
                   27: "Waterfront Building", 40: "Monument", 41: "Supermarket"},
    "BW_ATLAS_2": {25: "Canal Locks", 26: "United Nations", 28: "Stadium", 30: "Scales of Justice",
                   34: "Launch Pad", 42: "Apollo Program", 43: "Utopia Project"},
    "CITY_ATLAS": {0: "City"},
    "ENEMY_CITY_ATLAS": {0: "Enemy City"},
    "CITY_STATE_INFLUENCE_METER_ICON_ATLAS": {0: "Allies", 1: "Friends", 2: "Angry or at War",
                                             3: "Afraid", 4: "Neutral"},
    "CITIZEN_ATLAS": {0: "Citizen", 6: "Unassigned Citizen", 9: "Inactive Citizen", 10: "Locked Citizen",
                      11: "City Center", 12: "Reassign Citizens", 13: "Contested Tile"},
    "CIV_COLOR_ATLAS": {3: "Babylon", 10: "The Inca", 14: "Mongolia", 21: "Spain", 23: "Random Civilization"},
    "ISABELLA_CIV_COLOR_ATLAS": {0: "The Inca"},
    "PACHACUTI_CIV_COLOR_ATLAS": {1: "Spain"},
    "ISABELLA_LEADER_ATLAS": {0: "Pachacuti"},
    "PACHACUTI_LEADER_ATLAS": {1: "Isabella"},
    "LEADER_ATLAS": {22: "Random Leader"},
    "SEJONG_UNIT_ATLAS": {2: "Temporary Unit 03", 3: "Temporary Unit 04"},
    "GENERIC_FUNC_ATLAS": {0: "Eight-Pointed Star"},
    "EXPANSION_UNIT_ACTION_ATLAS": {2: "Crossed Tools"},
    "TECH_ATLAS_1": {20: "Aqueduct", 26: "Sealed Document", 47: "Signing a Document",
                     51: "Telegraph", 54: "Empty Technology Frame", 59: "Mass Media"},
    "TERRAIN_ATLAS": {0: "Shoreline", 18: "Ruins", 20: "City", 34: "Capitol"},
    "NW_ATLAS": {6: "River and Cliffs"},
    "NEW_BLDG_ATLAS_DLC": {1: "National Treasury"},
    "UNIT_ATLAS_1": {8: "Slinger", 20: "Mounted Archer", 35: "Armored Spearman"},
    "UNIT_ATLAS_2": {2: "Mounted Conquistador", 7: "Galleon Placeholder", 19: "Sailing Ship",
                     32: "Stealth Bomber", 41: "Panzer", 44: "Great Artist"},
    "DIFFICULTY_ATLAS": {8: "Difficulty Cross"},
    "GAMESPEED_ATLAS": {4: "Game Speed Cross", 5: "Game Speed Cross", 6: "Empty Game Speed Frame",
                        7: "Game Speed Cross"},
    "WORLDSIZE_ATLAS": {6: "Random World Size", 7: "World Size Cross"},
    "WORLDTYPE_ATLAS": {4: "Random Map", 6: "Seven", 7: "Map Type Cross", 9: "North America",
                        11: "Island Chains", 16: "Scattered Islands"},
    "WORLDTYPE_ATLAS_2": {1: "Circular Sea"},
    "WORLDTYPE_ATLAS_3": {17: "Eastern North America", 19: "Inland Sea", 20: "East Asia",
                          24: "Indian Ocean", 25: "The Americas"},
}
for prefix in ("", "ISABELLA_", "PACHACUTI_"):
    EXTRA_SLOTS[prefix + "CIV_ALPHA_ATLAS"] = EXTRA_SLOTS[prefix + "CIV_COLOR_ATLAS"]


def clean_name(name):
    # Civ's color, link and pluralization syntax is not part of the asset name.
    return re.sub(r"\[(?:COLOR_\w+|ENDCOLOR|LINK=[^\]]+|\\LINK)\]", "", name).split("|")[0].strip()


def annotate_artwork(entries, tables, english):
    artists = {row["GreatWorkType"]: english[row["UniqueName"]] for row in tables["Unit_UniqueNames"]
               if row.get("GreatWorkType") and row.get("UniqueName") in english}
    works = {row["Image"].lower(): row["Type"] for row in tables["GreatWorks"]
             if row.get("Image") and row["GreatWorkClassType"] == "GREAT_WORK_ART"}
    # These two art files have no GreatWorks row. Identified against the MFA
    # Boston and National Museum of Norway collections, respectively.
    # https://customprints.mfa.org/detail/476112/sargent-rehearsal-of-the-pasdeloup-orchestra-at-the-cirque-dhiver-about-1879-80
    # https://www.nasjonalmuseet.no/globalassets/dokumenter/1901_142_ford_paper_printed_200521.pdf#page=7
    extra_works = {
        "gw_rehearsal_of_the_pas.dds": ("Rehearsal of the Pasdeloup Orchestra at the Cirque d’Hiver", "John Singer Sargent"),
        "gw_the_scream.dds": ("The Scream", "Edvard Munch"),
    }
    shared = {"greatwriter_background.dds": "Great Writing Background",
              "greatmusician_background.dds": "Great Music Background"}
    for entry in entries:
        key = entry["id"]
        if key in works:
            entry["gameType"] = works[key]
            if works[key] == "GREAT_WORK_PARTHENON_FRIEZE":
                entry["artist"] = "Lawrence Alma-Tadema"
                entry["name"] = entry["name"].removesuffix(" (Lawrence Alma-Tadema)")
            elif works[key] in artists:
                entry["artist"] = artists[works[key]]
        elif key in extra_works:
            entry["name"], entry["artist"] = extra_works[key]
            entry.update(detail="Great Work", variant="Unused art")
        elif key in shared:
            entry.update(name=shared[key], detail="Shared backdrop")
        if key.endswith(".dds"):
            stem = key[:-4].removeprefix("dom_")
            if stem in SCENARIO_ART:
                entry.update(civilization=SCENARIO_ART[stem], origin="Scenario")


def slot_at(sheet, index):
    if isinstance(sheet, dict):
        return sheet.get(index)
    if sheet and 0 <= index < len(sheet):
        return sheet[index]
    return None


def annotate_slots(entries):
    by_id = {entry["id"]: entry for entry in entries}
    for entry in entries:
        atlas = entry.get("atlas")
        if not atlas:
            continue
        index = entry["index"]
        if entry.get("group") == "Social policies":
            achieved = atlas.startswith("POLICY_A_") or "_ACHIEVED_" in atlas
            entry["variant"] = "Adopted" if achieved else "Standard"
            if atlas in ("POLICY_ATLAS", "POLICY_A_ATLAS") and index in OLDER_POLICIES:
                entry["name"] = OLDER_POLICIES[index]
        if not re.search(r" · [0-9]+$", entry["name"]):
            continue
        scenario = slot_at(SCENARIO_SLOTS.get(atlas), index)
        extra = slot_at(EXTRA_SLOTS.get(atlas), index)
        civ = slot_at(SCENARIO_CIVS.get(atlas.partition("_CIV_")[0]), index) if "_CIV_" in atlas else None
        leader = slot_at(SCENARIO_LEADERS.get(atlas.removesuffix("_LEADER_ATLAS")), index)
        if scenario:
            entry.update(name=scenario, origin="Scenario")
            if scenario == "Clockwork Chest":
                entry["variant"] = "Atlas extra"
        elif extra:
            entry.update(name=extra, variant="Atlas extra")
            if entry.get("group") in ("Civilizations", "Civilization emblems") and index != 23:
                entry["civilization"] = entry["name"]
        elif civ:
            entry.update(name=civ, civilization=civ, origin="Scenario")
        elif leader:
            entry.update(name=leader[0], civilization=leader[1], origin="Scenario")
        elif atlas in ("ABILITY_ATLAS", "PROMOTION_ATLAS"):
            # Same physical sheet. Most ABILITY slots are artwork aliases
            # only. Never assign a promotion Type to an unreferenced slot.
            other = "PROMOTION_ATLAS" if atlas == "ABILITY_ATLAS" else "ABILITY_ATLAS"
            sibling = by_id.get(f"{other}[{index}]")
            if 60 <= index <= 63:
                entry.update(name="Empty Promotion Frame", variant="Unused slot")
            elif sibling and sibling["url"] == entry["url"]:
                entry.update(name=sibling["name"], variant="Shared artwork")
        elif atlas.endswith("_GOLD_ATLAS"):
            sibling = by_id.get(f"{atlas.replace('_GOLD_ATLAS', '_ATLAS')}[{index}]")
            if sibling:
                entry.update(name=sibling["name"], variant="Gold atlas")
        elif atlas == "UNIT_FLAG_ATLAS":
            entry.update(name=f"Extra Unit Flag {index}", variant="Atlas extra")
        if atlas == "CITY_STATE_INFLUENCE_METER_ICON_ATLAS":
            entry["indexField"] = "StatusMeterIconAtlasIndex"
            entry.pop("variant", None)


def link_scenario_units(entries):
    sprites = {sprite: name for name, (_, _, sprite) in SCENARIO_UNITS.items()}
    for entry in entries:
        if entry["id"] in sprites:
            entry.update(name=sprites[entry["id"]], origin="Scenario")
        if entry.get("origin") != "Scenario":
            continue
        name = entry["name"]
        if name in SCENARIO_UNITS:
            game_type, owner, _ = SCENARIO_UNITS[name]
            entry["gameType"] = game_type
            if owner:
                entry["civilization"] = owner
        elif name in ("Clan", "Banner Cavalry"):
            entry["civilization"] = "Manchuria"
        elif name.startswith("Confederate "):
            entry["civilization"] = "Confederacy"
        elif name.startswith("Union "):
            entry["civilization"] = "Union"


def gameplay_links(tables, english):
    civs = {r["Type"]: english.get(r["ShortDescription"]) for r in tables["Civilizations"]}
    owners = {}
    for table, field in (("Civilization_Leaders", "LeaderheadType"),
                         ("Civilization_UnitClassOverrides", "UnitType"),
                         ("Civilization_BuildingClassOverrides", "BuildingType")):
        for row in tables[table]:
            if row.get(field) and civs.get(row["CivilizationType"]):
                owners[row[field]] = civs[row["CivilizationType"]]
    leaders = {owners[r["Type"]]: r["Type"] for r in tables["Leaders"] if r["Type"] in owners}
    owners.update(civs)
    references = {}
    aliases = defaultdict(set)
    art_types = {}
    for table, rows in tables.items():
        if table == "ArtDefine_UnitInfos":
            continue
        for row in rows:
            game_type = row.get("Type")
            tag = row.get("UnitArtInfo") or row.get("ArtDefineTag")
            if tag and table in ("Units", "Features", "Resources", "Improvements", "Terrains"):
                art_types.setdefault(tag.replace("__", "_"), game_type)
            for field in ("WonderSplashImage", "MapImage", "DawnOfManImage", "ProjectSplashImage"):
                if row.get(field):
                    references[row[field].lower()] = {"gameType": game_type}
            for field, index_key in ATLAS_FIELDS:
                if not row.get(field) or row.get(index_key) is None:
                    continue
                key = f"{row[field]}[{row[index_key]}]"
                reference = references.setdefault(key, {"indexField": index_key})
                if game_type and "gameType" not in reference:
                    reference["gameType"] = game_type
                if table in ("MapScripts", "Maps"):
                    label = english.get(row.get("Name"))
                    if label:
                        reference.setdefault("name", label)
                else:
                    label = english.get(row.get("ShortDescription") or row.get("Description"))
                if label and table != "Map_Folders":
                    aliases[key].add(clean_name(label))
    # Earlier artist models predate the GREAT_ARTIST tag.
    art_types.setdefault("ART_DEF_UNIT_ARTIST", "UNIT_ARTIST")
    unit_names = {row["Type"]: clean_name(english[row["Description"]]) for row in tables["Units"]
                  if row.get("Description") in english}
    for row in tables["ArtDefine_UnitInfos"]:
        if not row.get("IconAtlas") or row.get("PortraitIndex") is None:
            continue
        key = f"{row['IconAtlas']}[{row['PortraitIndex']}]"
        base, _, era = row["Type"].replace("__", "_").rpartition("_")
        if era not in ("LATE", "RENAISSANCE", "POSTMODERN"):
            base, era = row["Type"], ""
        game_type = art_types.get(base)
        if game_type in unit_names:
            reference = references.setdefault(key, {"indexField": "PortraitIndex"})
            reference.update(name=unit_names[game_type], gameType=game_type)
            if era:
                reference["variant"] = era.title() + " art"
    for row in tables["ArtDefine_StrategicView"]:
        game_type = art_types.get(row["StrategicViewType"].replace("__", "_"))
        if game_type and row.get("Asset"):
            references.setdefault(row["Asset"].lower(), {"gameType": game_type})
    return references, aliases, owners, leaders


def annotate_gallery(entries, catalog, tables, english, ui):
    references, aliases, owners, leaders = gameplay_links(tables, english)
    layers = {"base": "Base game", "expansion": "Gods & Kings", "expansion2": "Brave New World"}
    fonts = {"fonticons": "Base game", "fonticons_expansion2": "Brave New World", "fonticons_dlc_07": "DLC"}
    # Some leaders are repackaged in later expansions and scenario DLC.
    # Use their civilization's original icon set to identify the release.
    civ_origins = {"CIV_COLOR_ATLAS": "Base game", "EXPANSION_CIV_COLOR_ATLAS": "Gods & Kings",
                   "EXPANSION2_CIV_COLOR_ATLAS": "Brave New World"}
    releases = {owners[r["Type"]]: civ_origins.get(r["IconAtlas"], "DLC")
                for r in tables["Civilizations"] if r.get("Playable") and owners.get(r["Type"])}
    for entry in entries:
        key = entry["id"]
        entry["name"] = clean_name(entry["name"])
        if "origin" not in entry:
            if key in ui["icons"]:
                entry["origin"] = fonts[ui["icons"][key]["font"]]
            else:
                # Classify the actual exported texture. An identically named file
                # in an earlier archive may contain entirely different artwork.
                source = catalog.entries.get(entry["source"])
                if source:
                    entry["origin"] = layers.get(source.layer.lower(), "DLC")
        match = ATLAS_ID.fullmatch(key)
        if match:
            atlas, index = match.groups()
            entry.update(atlas=atlas, index=int(index))
        if entry["category"] == "Leader scenes":
            entry["civilization"] = entry["detail"]
            if entry["detail"] in leaders:
                entry["gameType"] = leaders[entry["detail"]]
        if key in references:
            entry.update(references[key])
        game_type = entry.get("gameType")
        if game_type in owners and owners[game_type]:
            entry["civilization"] = owners[game_type]
        if entry.get("civilization") in releases and entry.get("origin") != "Scenario" and game_type:
            entry["origin"] = releases[entry["civilization"]]
        if game_type == "LEADER_WILLIAM":
            entry["name"] = "William of Orange"
        if key in aliases:
            other_names = sorted(aliases[key] - {entry["name"]})
            if other_names:
                entry["aliases"] = other_names
            else:
                entry.pop("aliases", None)
    annotate_slots(entries)
    annotate_artwork(entries, tables, english)
    link_scenario_units(entries)


def gallery_sort_key(entry):
    name = entry["name"].casefold()
    name = re.sub(r"\d+", lambda match: match[0].zfill(10), name)
    return name, entry["id"]


if __name__ == "__main__":
    builder = import_module("build-art-gallery")
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--assets", type=Path, default=builder.textures.DEFAULT_ASSETS)
    parser.add_argument("--rebuilt", type=Path, default=builder.textures.DEFAULT_REBUILT)
    args = parser.parse_args()
    catalog = builder.gallery_catalog(args.assets, args.rebuilt)
    entries = builder.read_json(args.input)
    from art_gallery_extras import annotate_art_groups
    annotate_art_groups(entries)
    tables = {t["name"]: t["rows"] for t in builder.read_json(DATA / "civ-schema.json")["tables"]}
    annotate_gallery(entries, catalog, tables, builder.read_json(DATA / "civ-text-en-us.json"),
                     builder.read_json(ROOT / "static/ui-preview/manifest.json"))
    entries.sort(key=gallery_sort_key)
    builder.write_atomic(args.output, json.dumps(entries, separators=(",", ":")).encode())
