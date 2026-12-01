"""Load generated starter files into the stock BNW snapshot. No Civ V install needed."""
import json
from pathlib import Path
import sqlite3
import sys
from xml.etree import ElementTree

case = json.load(sys.stdin)
civ, unit, second = (case[k] for k in ("civ", "unit", "second"))
db = sqlite3.connect(":memory:")
schema = Path(__file__).resolve().parents[2] / "src/lib/data/civ-schema.json"
for table in json.loads(schema.read_text())["tables"]:
    columns = [
        f"[{c['name']}] {c['type']}" + (" NOT NULL" if c["notNull"] else "")
        + (f" DEFAULT {c['defaultValue']}" if c["defaultValue"] is not None else "")
        for c in table["columns"]
    ]
    keys = [f"[{c['name']}]" for c in table["columns"] if c["primaryKey"]]
    if keys:
        columns.append("PRIMARY KEY (" + ", ".join(keys) + ")")
    db.execute(f"CREATE TABLE [{table['name']}] ({', '.join(columns)})")
    for row in table["rows"]:
        fields = ", ".join(f"[{k}]" for k in row)
        db.execute(f"INSERT INTO [{table['name']}] ({fields}) VALUES ({','.join('?' * len(row))})", tuple(row.values()))


def rows(query, *args):
    return db.execute(query, args).fetchall()


for file in ("game", "art", "music", "unitArt", "landmarkArt"):
    db.executescript(case[file])

assert rows("""SELECT m.Model, sv.Asset FROM Units u
    JOIN ArtDefine_UnitInfoMemberInfos i ON i.UnitInfoType=u.UnitArtInfo
    JOIN ArtDefine_UnitMemberInfos m ON m.Type=i.UnitMemberInfoType
    JOIN ArtDefine_StrategicView sv ON sv.StrategicViewType=u.UnitArtInfo WHERE u.Type=?""",
    unit["type"]) == [("King's Guard.fxsxml", "King's Guard.dds")]
assert rows("SELECT UnitArtInfo FROM Units WHERE Type='UNIT_SWORDSMAN'") == [("ART_DEF_UNIT_SWORDSMAN",)]
assert rows("SELECT FriendlyName FROM ArtDefine_LandmarkTypes WHERE Type='ART_DEF_IMPROVEMENT_TEST_SHRINE'") == [("Queen's Shrine",)]

text = {r.attrib["Tag"]: r.findtext("Text") for r in ElementTree.fromstring(case["text"]).findall("Language_en_US/Row")}
root = ElementTree.fromstring(case["text"], parser=ElementTree.XMLParser(target=ElementTree.TreeBuilder(insert_comments=True)))
assert not root.findall("Diplomacy_Responses/Row")
templates = [node.text for node in root if node.tag is ElementTree.Comment and "<Diplomacy_Responses>" in node.text]
assert len(templates) == 12
for block in templates:
    enabled = ElementTree.fromstring("<GameData>" + block.replace("<Text></Text>", "<Text>Test line</Text>") + "</GameData>")
    response = enabled.find("Diplomacy_Responses/Row").attrib
    line = enabled.find("Language_en_US/Row")
    assert response["LeaderType"] == civ["leaderType"] and response["Response"] == line.attrib["Tag"]
    assert rows("SELECT 1 FROM Diplomacy_Responses WHERE ResponseType=? LIMIT 1", response["ResponseType"])
assert rows("SELECT PrimaryColor, SecondaryColor FROM PlayerColors WHERE Type=?", civ["playerColor"]) == [
    ("COLOR_PLAYER_" + civ["civSuffix"] + "_ICON", "COLOR_PLAYER_" + civ["civSuffix"] + "_BACKGROUND")]
for key, value in [(civ["civDescKey"], civ["civilizationName"]), (civ["civShortKey"], civ["civilizationName"]),
                   (civ["leaderNameKey"], civ["leaderName"]), (unit["nameKey"], unit["displayName"]),
                   (second["nameKey"], second["displayName"])]:
    assert text[key] == value, key
history, prefix, map_file, dawn, voice = rows(
    "SELECT Civilopedia, CivilopediaTag, MapImage, DawnOfManImage, DawnOfManAudio FROM Civilizations WHERE Type=?", civ["civType"])[0]
assert history in text and prefix + "_HEADING_1" in text and prefix + "_TEXT_1" in text
assert civ["fileStem"] in map_file and civ["fileStem"] in dawn and voice is None

for state, file in (("PEACE", "King's Peace"), ("WAR", "War Theme")):
    script = "AS2D_LEADER_MUSIC_" + civ["leaderType"][len("LEADER_"):] + "_" + state
    assert rows("SELECT Filename FROM Audio_2DSounds JOIN Audio_Sounds USING (SoundID) WHERE ScriptID=? AND IsMusic=1", script) == [(file,)]

kind = second["kind"]
targets = [("Civilizations", civ["civType"]), ("Leaders", civ["leaderType"]), ("Units", unit["type"]),
           ({"unit": "Units", "building": "Buildings", "improvement": "Improvements"}[kind], second["type"])]
for slot, (table, target) in enumerate(targets):
    assert rows(f"SELECT IconAtlas, PortraitIndex FROM {table} WHERE Type=?", target) == [(civ["iconAtlas"], slot)]
dimensions = "SELECT DISTINCT IconsPerRow, IconsPerColumn FROM IconTextureAtlases WHERE Atlas=?"
assert rows(dimensions, civ["iconAtlas"]) == [("2", "2")]
assert rows(dimensions, civ["alphaAtlas"]) == [("1", "1")]
assert rows(dimensions, civ["unitFlagAtlas"]) == [("2" if kind == "unit" else "1", "1")]
db.execute("DELETE FROM IconTextureAtlases WHERE Atlas=?", (civ["unitFlagAtlas"],))
db.execute("INSERT INTO IconTextureAtlases (Atlas, IconSize, Filename, IconsPerRow, IconsPerColumn) VALUES " + case["flagRow"])
assert rows(dimensions, civ["unitFlagAtlas"]) == [("2" if kind == "unit" else "1", "1")]
for slot, u in enumerate([unit, second] if kind == "unit" else [unit]):
    assert rows("SELECT UnitFlagAtlas, UnitFlagIconOffset FROM Units WHERE Type=?", u["type"]) == [(civ["unitFlagAtlas"], slot)]
assert rows("SELECT ResourceType, Cost FROM Unit_ResourceQuantityRequirements WHERE UnitType=?", unit["type"]) == [("RESOURCE_IRON", 1)]
if kind == "unit":
    assert rows("SELECT PromotionType FROM Unit_FreePromotions WHERE UnitType=?", second["type"]) == [("PROMOTION_ONLY_DEFENSIVE",)]
elif kind == "building":
    assert rows("SELECT YieldType, Yield FROM Building_YieldChanges WHERE BuildingType=?", second["type"]) == [("YIELD_CULTURE", 2)]
else:
    assert rows("SELECT b.ImprovementType FROM Unit_Builds u JOIN Builds b ON u.BuildType=b.Type WHERE u.UnitType='UNIT_WORKER' AND b.Type=?", second["buildType"]) == [(second["type"],)]
    assert rows("SELECT CivilizationType, SpecificCivRequired FROM Improvements WHERE Type=?", second["type"]) == [(civ["civType"], 1)]
    for table, cols in [("Improvement_ValidTerrains", "TerrainType"), ("Improvement_Yields", "YieldType, Yield"),
                        ("Improvement_TechYieldChanges", "TechType, YieldType, Yield")]:
        sql = f"SELECT {cols} FROM {table} WHERE ImprovementType=? ORDER BY {cols}"
        assert rows(sql, second["type"]) == rows(sql, "IMPROVEMENT_TRADING_POST") != [], table

tables = [("Leader_MajorCivApproachBiases", "MajorCivApproachType, Bias", 7),
          ("Leader_MinorCivApproachBiases", "MinorCivApproachType, Bias", 5), ("Leader_Flavors", "FlavorType, Flavor", 38)]
def profile(leader):
    return [rows(f"SELECT {cols} FROM {table} WHERE LeaderType=? ORDER BY 1", leader) for table, cols, _ in tables]

stock = profile("LEADER_WASHINGTON")
leader = civ["leaderType"]
assert profile(leader) == stock
for _ in range(2):
    db.executescript(case["tuning"])
    tuned = profile(leader)
    for weights, (_, _, expected) in zip(tuned, tables):
        assert len(weights) == len(dict(weights)) == expected
    assert tuned != stock and profile("LEADER_WASHINGTON") == stock
    assert rows("SELECT Boldness FROM Leaders WHERE Type=?", leader) == [(9,)]
