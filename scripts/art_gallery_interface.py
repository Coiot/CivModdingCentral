"""Classify stock Civ V interface textures by their in-game use."""
import re

STRATEGIC_GROUPS = {
    "Unit": "Strategic map · Units",
    "Resource": "Strategic map · Resources",
    "Feature": "Strategic map · Features",
    "Terrain": "Strategic map · Terrain",
    "Improvement": "Strategic map · Improvements",
}

# These textures reside in UI archives but depict standalone game artwork.
ART_RULES = (
    (r"loading_\d+$", "Loading illustrations"),
    (r"dom_", "Dawn of Man"),
    (r"era_", "Era illustrations"),
    (r"gw_writing_", "Great Work backdrops"),
    (r"gw_", "Great Works"),
    (r"wonderconcept", "Wonder concept art"),
    (r"abelincoln$|jeffersondavis$", "Leader illustrations"),
    (r"scenario_|screen_(confed|union)$", "Scenario illustrations"),
    (r"mapafrica_scenario", "Civilization maps"),
    (r"victory_defeat$", "Victory screens"),
)

# Match specific game screens and asset families before shared widget names.
UI_RULES = (
    (r"notification|actionitems|trophy|peace$", "Notifications"),
    (r"civilopedia", "Civilopedia"),
    (r"citystate", "City-states"),
    (r"citybanner|garrisonframe|capital(star|animation)|capitollost", "City banners"),
    (r"yield|resources(back|happy|strategic)|32x32_(apple|science)|^science$", "Yields & resources"),
    (r"city|citizen|production|workerslot|\d+x\d+cityworker|1920_(left|right)side|quetag", "City management & production"),
    (r"diplomat|esp_|espionage|meterbargreatespionage", "Espionage"),
    (r"advisor", "Advisors"),
    (r"worldcongress|diplomacyvote", "World Congress"),
    (r"diplomacy", "Diplomacy"),
    (r"pantheon|religion|enhancereligion|found_religion|top(512|1024)icontrim", "Religion & pantheons"),
    (r"greatworks|creategreatwork|createartifact|archaeologicaldig|swap_arrows|bartourism|barculture|tourism|culturaloverview|meterbarculture", "Culture, tourism & Great Works"),
    (r"socialpolic|ideolog|for_policy|policybranch|connect_|connector_y", "Social policies & ideologies"),
    (r"cargoship_|tradecaravan_", "Trade routes"),
    (r"civsymbolsframe|civicon|civcolor", "Civilization icon frames"),
    (r"civsymbols(color|white)|expscen_civsymbols|.*(unitflagatlas|technologyatlas|unitportraits_|terrainicons\d)|freetechatlas|techatlassmall|promotions(\d|confed|enlarged|union)|fonticons", "Icon sheets"),
    (r"unitflag", "Unit flags & status"),
    (r"unitaction|buildcity", "Unit actions"),
    (r"unit|enemy|promotion|xpmeter|closesecondary|opensecondary|healthbar|workermeter", "Unit panels & combat"),
    (r"tech", "Technology tree"),
    (r"color(attack|embark|inaccessible|oneturn|threeturns|twoturns)|movement|center(one|two|three)turn", "Movement & pathfinding"),
    (r"victory|steamvictory|un128$|swords(32|64)$|meterbarutopia", "Victory progress"),
    (r"loadingmeter|downloadingmeter", "Progress bars & meters"),
    (r"loading($|_)|loadingbasegame|civilzationv|sidmeirscivilzationv|v$", "Logos & title screens"),
    (r".*_available_background|playacepatrol", "Main menu promotions"),
    (r"mainchat|wait(onplayer|ingforplayers)|modtimer|timer|endturn|playerindicator", "Multiplayer & turn controls"),
    (r"main(city|strategic|tech|unit|world)button|main(open|close)", "HUD navigation"),
    (r"setup|maprandom", "Game setup"),
    (r".*popuptop|wonderstatus_popup", "Event popup headers"),
    (r"twcenmt|font", "Lettering"),
    (r"grid9|\d+_9_scale|grid(glass|square)|window(hl)?grid", "Nine-slice panels"),
    (r"iconframe|leaderportraits.*frame|\d+x\d+frame|45x45baseframe", "Icon frames"),
    (r"meter|bar($|\d)|bluebar|oversupplylimit", "Progress bars & meters"),
    (r"button|checkbox|check(mark|x)|\d+checked|48lock|blankbutton|close(button|minbuttons)|dropdown|listbutton|delete$|disable$|enable$|download$|search$|newx$|thumbs-up", "Buttons & toggles"),
    (r"scroll|slider|sort(ascending|descending)|selected(up|down)|pager|arrows_trend|marcpips", "Lists, scrolling & sliders"),
    (r"bubble|bounce_|shineanim", "Highlights & animation"),
    (r"black256|color(red|white)|spec(black|gray)|missingtexture|.*mask$", "Color swatches & masks"),
    (r"frame|window|.*(trim|corner|panel)|^(top|bottom|side|dec|divider|glassback)|360frameatlas", "Frames, trim & dividers"),
    (r"cog32", "Interface symbols"),
)


def classify_texture(filename, tile_type=None):
    stem = filename.lower().removesuffix(".dds")
    if tile_type in STRATEGIC_GROUPS:
        return "Interface", STRATEGIC_GROUPS[tile_type]
    # These four scenario unit sprites have no row in the merged stock database.
    if stem in {"sv_axeman", "sv_gadraught", "sv_horse_archer", "sv_seaxman"}:
        return "Interface", STRATEGIC_GROUPS["Unit"]
    for rules, category in ((ART_RULES, "Artwork"), (UI_RULES, "Interface")):
        for pattern, group in rules:
            if re.match(pattern, stem):
                return category, group
    return "Interface", "Other interface textures"


def interface_section(group):
    if group in STRATEGIC_GROUPS.values():
        return "Strategic map"
    if group in {
        "City banners", "HUD navigation", "Multiplayer & turn controls", "Movement & pathfinding",
        "Notifications", "Unit flags & status", "Unit actions", "Unit panels & combat", "Event popup headers",
    }:
        return "Map & HUD"
    if group in {
        "Advisors", "City management & production", "City-states", "Civilopedia", "Culture, tourism & Great Works",
        "Diplomacy", "Espionage", "Game setup", "Logos & title screens", "Main menu promotions",
        "Religion & pantheons", "Social policies & ideologies", "Technology tree", "Trade routes",
        "Victory progress", "World Congress", "Yields & resources",
    }:
        return "Game screens"
    return "Shared interface components"
