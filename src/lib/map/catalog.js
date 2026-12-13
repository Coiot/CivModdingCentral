import previews from "./previews.json" with { type: "json" };

const YNAEMP_MAP_PREFIXES = [
	"Adriatic",
	"Aegean",
	"AfriAsiaAust",
	"AfriGiant",
	"AfriSouthEuro",
	"AfricaLarge",
	"Americas",
	"AmericasGiant",
	"Apennine",
	"Asia",
	"AsiaSmall",
	"AsiaSteppeGiant",
	"AtlanticGiant",
	"AustralasiaGiant",
	"Australia",
	"BritishIsles",
	"Caribbean",
	"CaribbeanHuge",
	"Caucasus",
	"CentralAfricaLarge",
	"CentralAsia",
	"Cordiform",
	"Denmark",
	"EarthMk3",
	"EastAsia",
	"EuroEastern",
	"EuroGiant",
	"EuroLarge",
	"EuroLargeNew",
	"GermanyHuge",
	"GreatestEarth",
	"Iberia",
	"India",
	"IndiaGiant",
	"IndianOcean",
	"Indonesia",
	"JapanHuge",
	"Levant",
	"Mediterranean",
	"MediterraneanHuge",
	"Mesopotamia",
	"MesopotamiaGiant",
	"Netherlands",
	"NileValley",
	"NorthAmericaGiant",
	"NorthAmericaHuge",
	"NorthAtlantic",
	"NorthEastAsia",
	"NorthSeaEurope",
	"NorthSeaGiant",
	"NorthWestEurope",
	"Orient",
	"Pacific",
	"Patagonia",
	"RussiaLarge",
	"ScotlandIrelandHuge",
	"SeaOfJapan",
	"SouthAmericaCentralGiant",
	"SouthAmericaCentralHuge",
	"SouthAmericaGiant",
	"SouthAmericaLarge",
	"SouthAsiaHuge",
	"SouthPacific",
	"SouthPacificGiant",
	"SouthernAfrica",
	"Texcoco",
	"Vietnam",
	"Wales",
	"WestAfrica",
	"Yagem",
	"Yahem",
];
const YNAEMP_MAP_PREFIX_LOOKUP = new Set(YNAEMP_MAP_PREFIXES);

const worlds = new Set(["cordiform", "earth-mk3", "greatest-earth", "yagem", "yahem"]);
const regions = {
	"Africa": "afri-asia-aust africa-large afri-south-euro afri-giant central-africa-large nile-valley southern-africa west-africa",
	"Asia": "afri-asia-aust asia east-asia indian-ocean mesopotamia north-east-asia orient lung-south-asia-1 monsoon crossroads-of-eurasia asia-small asia-steppe-giant caucasus central-asia india india-giant indonesia japan-huge levant mesopotamia-giant russia-large sea-of-japan south-asia-huge vietnam",
	"Europe": "afri-south-euro apennine british-isles euro-large euro-large-new mediterranean north-atlantic north-west-europe crossroads-of-eurasia adriatic aegean caucasus denmark euro-eastern euro-giant germany-huge iberia mediterranean-huge netherlands north-sea-europe north-sea-giant russia-large scotland-ireland-huge wales",
	"North America": "americas caribbean north-atlantic gerstein-goons-north-american-pacific-coast-map americas-giant caribbean-huge north-america-giant north-america-huge south-america-central-giant south-america-central-huge texcoco",
	"South America": "americas americas-giant patagonia south-america-central-giant south-america-central-huge south-america-giant south-america-large",
	"Oceania": "afri-asia-aust south-pacific australasia-giant australia pacific south-pacific-giant",
};

export function deriveYnaempMapPrefix(mapEntry) {
	const sourceUrl = String(mapEntry?.mapConfig?.sourceUrl || "").trim();
	const fileName = sourceUrl.split("/").pop() || "";
	return fileName.replace(/\.Civ5Map$/i, "").trim();
}
export function describeMap(entry) {
	const prefix = deriveYnaempMapPrefix(entry);
	const supported = YNAEMP_MAP_PREFIX_LOOKUP.has(prefix);
	const group = !supported ? "Community" : worlds.has(entry.id) ? "World" : "Regional";
	const region = Object.keys(regions).filter(name => regions[name].split(" ").includes(entry.id)).join(" ");
	const info = previews.entries[entry.id];
	const {cols, rows} = previews;
	const x = info?.index % cols / (cols - 1);
	const y = Math.floor(info?.index / cols) / (rows - 1);
	const thumbnail = info ? "background-size:" + cols*100 + "% " + rows*100 + "%;background-position:" + x*100 + "% " + y*100 + "%" : "";
	return {...entry, ...info, prefix, supported, group, region, thumbnail};
}

export function mapHref(id, panel = "") {
	const params = new URLSearchParams({map: id});
	if (panel) params.set("panel", panel);
	return "/map-viewer?" + params;
}

export function civDefine(name) {
	const token = name.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
	return "CIVILIZATION_" + token;
}

export function validDefine(value) {
	return /^CIVILIZATION_[A-Z0-9_]*[A-Z0-9][A-Z0-9_]*$/i.test(value);
}

