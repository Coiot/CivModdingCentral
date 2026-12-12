"""Index scenario illustrations and artwork hidden by later Civ V packages."""
import re

# The stock database excludes the XML updates in each scenario. Keep their
# original texture names so links and modding references identify the same file.
SCENARIOS = {
    "Scenario illustrations": {
        "scenario_mongol": "Rise of the Mongols",
        "scenario_newworld": "Conquest of the New World",
        "scenario_conquest_of_the_new_world_deluxe": "Conquest of the New World Deluxe",
        "scenario_paradisefound": "Paradise Found",
        "scenario_paradise_found_4civs": "Paradise Found · Civilization symbols",
        "scenario_viking_fury_4civs": "1066 · Civilization symbols",
        "scenario_viking_fury_small": "1066 · Year of Viking Destiny",
        "scenario_samurai_invasion_small": "Samurai Invasion of Korea",
        "scenario_samurai_invasion_symbols": "Samurai Invasion of Korea · Civilization symbols",
        "scenario_ancientwonders_small": "Wonders of the Ancient World",
        "scenario_ancientwonders_symbols": "Wonders of the Ancient World · Civilization symbols",
        "scenario_africa_camp_splash": "Scramble for Africa · Camp",
        "scenario_civilwar_small": "American Civil War",
        "scenario_fallofrome_small": "Fall of Rome",
        "scenario_intotherenaissance_small": "Into the Renaissance",
        "scenario_scramble_for_africa_small": "Scramble for Africa",
        "scenario_smokeyskies_5civs": "Empires of the Smoky Skies · Civilization symbols",
        "scenario_smokeyskies_small": "Empires of the Smoky Skies",
        "screen_confed": "American Civil War · Confederacy",
        "screen_union": "American Civil War · Union",
    },
    "Dawn of Man": {
        "dom_bluetooth": "Harald Bluetooth",
        "dom_conqueror": "William the Conqueror",
        "dom_godwinson": "Harold Godwinson",
        "dom_hardrada": "Harald Hardrada",
        "dom_nurhaci": "Nurhaci",
        "dom_gilgamesh": "Gilgamesh",
        "dom_muwatallis": "Muwatallis",
        "dom_clinton_alderdice": "Clinton Alderdice",
        "dom_cyrus_rotheram": "Cyrus Rotheram",
        "dom_ignace_curnow": "Ignace Curnow",
        "dom_luther_griggs": "Luther Griggs",
        "dom_octavius_cutler": "Octavius Cutler",
        "dom_almohad": "The Almohads",
        "dom_ayyubid": "The Ayyubids",
        "dom_davis": "Jefferson Davis",
        "dom_franks": "The Franks",
        "dom_goth": "The Goths",
        "dom_leopold_ii": "Leopold II",
        "dom_lincoln": "Abraham Lincoln",
        "dom_paul_kruger": "Paul Kruger",
        "dom_vandals": "The Vandals",
    },
    "Civilization maps": {
        "mapmanchu360x410": "Manchuria",
        "maphittite360x410": "The Hittites",
        "mapsumeria360x410": "Sumeria",
        "mapafrica_scenario360x410": "Scramble for Africa",
    },
    "Policy backgrounds": {
        "polynesia_policybranch_blank": "Paradise Found · Blank branch",
        "polynesia_policybranch_ceremony": "Paradise Found · Ceremony",
        "polynesia_policybranch_honor": "Paradise Found · Honor",
        "polynesia_policybranch_thearts": "Paradise Found · The Arts",
    },
}

# These map sprites live in DLC archives outside the stock UI and base XML.
SCENARIO_MAP = {
    "Units": {
        "sv_bannercavalry": "Banner Cavalry",
        "sv_clan": "Clan",
        "sv_cavalrycarbine_acw": "Carbine Cavalry",
        "sv_confederate_ironclad_acw": "Confederate Ironclad",
        "sv_dervish cavalry": "Dervish Cavalry",
        "sv_forcepublique": "Force Publique",
        "sv_foreignvolunteers": "Foreign Volunteers",
        "sv_parrottcannon_acw": "Parrott Cannon",
        "sv_riflemen_corps_acw": "Riflemen Corps",
        "sv_union_ironclad_acw": "Union Ironclad",
        "sv_explorer": "Explorer",
    },
    "Improvements": {"sv_tipi": "Tipi", "sv_pontoon_bridge": "Pontoon Bridge"},
}

# The same texture is useful both as a UI component and in the artwork browser.
# Keep its canonical ID and group so existing links and favorites keep working.
ART_GROUPS = {
    "Religion & ideologies": {
        "found_religion_background": "Found a Religion",
        "ideologyoverview_background": "Ideology overview",
        "ideology_autocracy_80": "Autocracy",
        "ideology_freedom_80": "Freedom",
        "ideology_order_80": "Order",
        "religion256": "Religion",
        "pantheon256": "Pantheon",
        "enhancereligion256": "Enhance Religion",
    },
    "Technology tree backgrounds": {
        "techpanelback": "Technology panel background",
        "techtreemeterback": "Research meter background",
        "techgoldshine": "Technology tree gold highlight",
        "techpopuptop300": "Technology discovery header",
        "gridglass16": "Current era panel",
        "gridglassgold16": "Past era panel",
        "windowgrid27black": "Future era header",
        "windowgrid27gold": "Past era header",
    },
    "Policy backgrounds": {
        "policybranch_aesthetics": "Aesthetics",
        "policybranch_exploration": "Exploration",
        "policybranch_ideology": "Ideology",
        "policybranch_northafrica": "Scramble for Africa · North Africa",
        "policybranch_sub_saharan": "Scramble for Africa · Sub-Saharan Africa",
        "policybranch_africa_blank": "Scramble for Africa · Blank branch",
        "for_policybranch_blank": "Fall of Rome · Blank branch",
        **{"socialpolicies" + branch.lower(): branch for branch in (
            "Autocracy", "Commerce", "Freedom", "Honor", "Liberty", "Order",
            "Patronage", "Piety", "Rationalism", "Tradition",
        )},
    },
}

ART_LABELS = {
    "era_medievel": "Medieval Era",
    "era_renissance": "Renaissance Era",
    "wonderconceptun_small": "United Nations",
    "wonderconcepthadroncollider": "Hadron Collider",
    "wonderconceptpanamacanal": "Panama Canal",
    "wonderconceptthreegeorgesdam": "Three Gorges Dam",
}

# Earlier versions are shadowed by the latest expansion in the normal catalog.
ALTERNATES = {
    "citystatebackgroundculture": "Cultured city-state",
    "citystatebackgroundmaritime": "Maritime city-state",
    "citystatebackgroundmilitary": "Militaristic city-state",
    "ancientruinspopuptop300": "Ancient ruins header",
    "barbarianpopuptop300": "Barbarian header",
    "citystatepopuptop300": "City-state header",
    "goldenagepopuptop300": "Golden age header",
    "naturalwonderpopuptop300": "Natural wonder header",
    "techpopuptop300": "Technology discovery header",
    "wonderpopuptop300": "Wonder header",
}


def annotate_art_groups(entries):
    by_id = {entry["id"]: entry for entry in entries}
    for group, labels in ART_GROUPS.items():
        for stem, name in labels.items():
            entry = by_id.get(stem + ".dds")
            if entry:
                entry.update(artGroup=group, name=name)
                if stem.startswith(("policybranch_africa", "policybranch_north", "policybranch_sub", "for_policy")):
                    entry["origin"] = "Scenario"
    for labels in SCENARIOS.values():
        for stem, name in labels.items():
            entry = by_id.get(stem + ".dds")
            if entry:
                entry.update(name=name, origin="Scenario")

    for entry in entries:
        stem = entry["id"].removesuffix(".dds")
        # Advisors.lua switches portraits at these three era thresholds.
        portrait = re.fullmatch(r"advisor(economic|foreign|military|science)00([123])", stem)
        if portrait:
            era = ("Ancient", "Renaissance", "Modern")[int(portrait[2]) - 1]
            entry.update(name=f"{portrait[1].title()} Advisor · {era}", artGroup="Advisors & tutorials")
        elif stem in ART_LABELS:
            entry["name"] = ART_LABELS[stem]
        elif re.fullmatch(r"era_\w+", stem) and entry.get("group") == "Era illustrations":
            entry["name"] = stem[4:].title() + " Era"
        elif re.fullmatch(r"loading_\d+", stem):
            entry.update(name="Brave New World · Loading " + stem[8:], origin="Brave New World")
        elif stem in ALTERNATES:
            # The original filenames were reused for new art in the expansions.
            entry["origin"] = "Gods & Kings" if stem.startswith("citystatebackground") else "Brave New World"


def add_extra_art(entries, catalog, save, bitmap):
    ids = {entry["id"] for entry in entries}
    urls = {entry["url"] for entry in entries if "url" in entry}

    def add(stem, name, group, origin, archive=None, strategic=False):
        filename = stem + ".dds"
        ident = f"{archive.layer.lower()}/{filename}" if archive else filename
        if ident in ids or filename not in catalog.entries:
            return
        # Compressed images use an index texture from the same archive.
        source = catalog
        if archive:
            source = {filename: archive}
            index = stem + "-index.dds"
            for companion in catalog.history.get(index, []):
                if companion.path == archive.path:
                    source[index] = companion
                    break
        data = save(bitmap(source, filename))
        if data["url"] in urls:
            return
        entry = dict(id=ident, name=name, category="Artwork", group=group, origin=origin,
                     source=filename, detail=group, **data)
        if strategic:
            entry.update(category="Interface", section="Strategic map", detail="Strategic view")
        entries.append(entry)
        ids.add(ident)
        urls.add(data["url"])

    for group, labels in SCENARIOS.items():
        for stem, name in labels.items():
            add(stem, name, group, "Scenario")
    for kind, labels in SCENARIO_MAP.items():
        for stem, name in labels.items():
            add(stem, name, "Strategic map · " + kind, "Scenario", strategic=True)

    for filename, sources in catalog.history.items():
        stem = filename.removesuffix(".dds")
        if re.fullmatch(r"loadingbasegame_\d+", stem):
            number = stem.split("_")[1]
            add(stem, "Base game · Loading " + number, "Loading illustrations", "Base game")
        elif re.fullmatch(r"loading_\d+", stem) or stem in ALTERNATES:
            for source in sources:
                if source is catalog.entries[filename] or source.layer not in {"base", "Expansion"}:
                    continue
                origin = "Base game" if source.layer == "base" else "Gods & Kings"
                if stem in ALTERNATES:
                    add(stem, ALTERNATES[stem] + " · " + origin, "Alternate artwork", origin, source)
                else:
                    add(stem, origin + " · Loading " + stem[8:], "Loading illustrations", origin, source)

    annotate_art_groups(entries)
