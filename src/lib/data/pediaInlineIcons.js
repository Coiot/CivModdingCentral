import { resolveFandomImageUrl } from "../utils/fandomImages.js";

const FANDOM_BASE_URL = "https://civilization-v-customisation.fandom.com";

function cleanValue(value) {
	return String(value || "").trim();
}

function templateUrl(template) {
	const normalized = cleanValue(template).replace(/^Template:/i, "");
	return normalized ? `${FANDOM_BASE_URL}/wiki/Template:${normalized.replace(/\s+/g, "_")}` : "";
}

function fileRedirectUrl(fileName) {
	const normalized = cleanValue(fileName);
	return normalized ? resolveFandomImageUrl(`${FANDOM_BASE_URL}/wiki/Special:Redirect/file/${encodeURIComponent(normalized)}`) : "";
}

function normalizeTemplateName(value) {
	return cleanValue(value).replace(/^Template:/i, "");
}

function normalizeLookupKey(value) {
	return cleanValue(value)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function compactWords(value) {
	return cleanValue(value)
		.replace(/^Template:/i, "")
		.replace(/\bicon\b/gi, "")
		.replace(/[^a-z0-9]+/gi, " ")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
}

function titleCaseWords(words) {
	return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join("");
}

function sentenceCaseWordRun(words) {
	const joined = titleCaseWords(words);
	return joined ? joined.charAt(0).toUpperCase() + joined.slice(1).toLowerCase() : "";
}

function uniqueValues(values) {
	return Array.from(new Set(values.map((value) => cleanValue(value)).filter(Boolean)));
}

function candidateFileNames(definition) {
	const explicitFileNames = [definition.fileName, ...(Array.isArray(definition.fileNames) ? definition.fileNames : [])];
	const generatedFileNames = [];
	for (const source of [definition.label, ...(definition.templates || [])]) {
		const words = compactWords(source);
		if (!words.length) {
			continue;
		}
		const titleCase = titleCaseWords(words);
		const sentenceCase = sentenceCaseWordRun(words);
		generatedFileNames.push(`${titleCase}.png`, `${titleCase}Icon.png`, `${sentenceCase}.png`, `${sentenceCase}Icon.png`);
	}
	return uniqueValues([...explicitFileNames, ...generatedFileNames]);
}

function buildImageUrls(definition) {
	return uniqueValues([definition.imageUrl, ...(Array.isArray(definition.imageUrls) ? definition.imageUrls : []), ...candidateFileNames(definition).map((fileName) => fileRedirectUrl(fileName))]);
}

const PEDIA_INLINE_ICON_DEFINITIONS = [
	{ templates: ["Bananas", "Bananas Icon"], label: "Bananas", fileName: "Bananas_Icon.png" },
	{ templates: ["Cattle", "Cattle Icon"], label: "Cattle", fileName: "Cattle_Icon.png" },
	{ templates: ["Citizen", "Citizen Icon"], label: "Citizens", fileName: "Citizen.png" },
	{ templates: ["Citrus", "Citrus Icon"], label: "Citrus", fileName: "Citrus_Icon.png" },
	{ templates: ["Copper", "Copper Icon"], label: "Copper", fileName: "Copper_Icon.png" },
	{ templates: ["Coal", "Coal Icon"], label: "Coal", fileName: "Coal_Icon.png" },
	{ templates: ["Crabs", "Crabs Icon"], label: "Crabs", fileName: "Crabs_Icon.png" },
	{ templates: ["City-State Icon", "City State Icon"], label: "City-State", fileName: "Citystate.png" },
	{ templates: ["Culture Icon"], label: "Culture", fileName: "CultureIcon.png" },
	{ templates: ["Deer", "Deer Icon"], label: "Deer", fileName: "Deer_Icon.png" },
	{ templates: ["Defense Icon", "Strength Icon"], label: "Strength", fileNames: "Strength.png" },
	{ templates: ["Diplomat", "Diplomat Icon"], label: "Diplomats", fileName: "Diplomat.png" },
	{ templates: ["Dyes", "Dyes Icon"], label: "Dyess", fileName: "Dyes_Icon.png" },
	{ templates: ["Faith Icon"], label: "Faith", fileName: "FaithIcon.png" },
	{
		templates: ["Food Icon"],
		label: "Food",
		fileName: "Food.png",
		imageUrl: "https://static.wikia.nocookie.net/civilization-v-customisation/images/c/c6/Food.png",
	},
	{ templates: ["Golden Age", "Golden Age Icon", "Golden Age Points"], label: "Golden Age", fileName: "Goldenage.png" },
	{ templates: ["Gold Icon"], label: "Gold", fileName: "Gold.png" },
	{ templates: ["Gold Resource Icon", "GoldRes Icon"], label: "Gold Resource", fileName: "GoldRes_Icon.png" },
	{ templates: ["Great Admiral Icon", "Great Admiral"], label: "Great Admiral", fileName: "Greatadmiral.png" },
	{ templates: ["Great Artist Icon", "Great Artist"], label: "Great Artist", fileName: "Greatartist.png" },
	{ templates: ["Great Engineer Icon", "Great Engineer"], label: "Great Engineer", fileName: "Greatengineer.png" },
	{ templates: ["Great General Icon", "Great General"], label: "Great General", fileName: "Greatgeneral.png" },
	{ templates: ["Great Merchant Icon", "Great Merchant"], label: "Great Merchant", fileName: "Greatmerchant.png" },
	{ templates: ["Great Musician Icon", "Great Musician"], label: "Great Musician", fileName: "Greatmusician.png" },
	{ templates: ["Great Person Icon", "Great People Icon", "Great Person", "Great People"], label: "Great People", fileName: "Greatperson.png" },
	{ templates: ["Great Scientist Icon", "Great Scientist"], label: "Great Scientist", fileName: "Greatscientist.png" },
	{
		templates: ["Great Work Icon"],
		label: "Great Work",
		fileName: "Greatwork.png",
		imageUrl: "https://static.wikia.nocookie.net/civilization-v-customisation/images/6/67/Greatwork.png",
	},
	{ templates: ["Great Writer Icon", "Great Writer"], label: "Great Writer", fileName: "Greatwriter.png" },
	{ templates: ["Happiness Icon", "Happiness"], label: "Happiness", fileName: "Happy.png" },
	{ templates: ["Influence Icon", "Influence"], label: "Influence", fileName: "Influence.png" },
	{ templates: ["Capital", "Capital Icon"], label: "Capital", fileName: "Capital.png" },
	{ templates: ["Horse", "Horse Icon"], label: "Horse", fileName: "Horses.png" },
	{ templates: ["Ivory", "Ivory Icon"], label: "Ivory", fileName: "Ivory_Icon.png" },
	{ templates: ["Iron", "Iron Icon"], label: "Iron", fileName: "Iron_Icon.png" },
	{ templates: ["Connection", "Connection Icon"], label: "Connection", fileName: "Connection.png" },
	{ templates: ["Moves Icon", "Move Icon", "Movement Icon"], label: "Movement", fileName: "Moves.png" },
	{ templates: ["Marble Icon"], label: "Marbles", fileName: "Marble_icon.png" },
	{ templates: ["Occupied Icon"], label: "Occupied", fileName: "Occupied.png" },
	{ templates: ["Production Icon"], label: "Production", fileName: "Production.png" },
	{ templates: ["Puppet Icon"], label: "Puppet", fileName: "Puppet.png" },
	{ templates: ["Range Strength Icon", "Ranged Strength Icon"], label: "Ranged Strength", fileName: "Rangestrength.png" },
	{ templates: ["Religion Icon"], label: "Religion", fileName: "Religion.png" },
	{ templates: ["Religious Pressure Icon"], label: "Religious Pressure", fileName: "Religiouspressure.png" },
	{ templates: ["Resistance", "Resistance Icon"], label: "Resistance", fileName: "Resistance.png" },
	{ templates: ["Science Icon", "Research Icon"], label: "Science", fileName: "Science.png" },
	{ templates: ["Spy", "Spy Icon"], label: "Spy", fileName: "SpyIcon.png" },
	{ templates: ["Strength Icon", "Combat Strength Icon"], label: "Strength", fileName: "Strength.png" },
	{ templates: ["Tourism Icon"], label: "Tourism", fileName: "Tourism.png" },
	{ templates: ["Trade Route Icon", "Trade Routes Icon"], label: "Trade Routes", fileName: "Traderoute.png" },
	{ templates: ["Aluminum Icon"], label: "Aluminum", fileName: "Aluminum.png" },
	{ templates: ["ClaimWeak"], label: "Claim Weak", fileName: "Claimweak.png" },
	{ templates: ["Coal Icon"], label: "Coal", fileName: "Coal.png" },
	{ templates: ["CrimeLightBlue"], label: "Crime Light Blue", fileName: "Crimelightblue.png" },
	{ templates: ["Crimes"], label: "Crimes", fileName: "Crimes.png" },
	{ templates: ["CrimesBlue"], label: "Crimes Blue", fileName: "Crimesblue.png" },
	{ templates: ["CrimesCyan"], label: "Crimes Cyan", fileName: "Crimescyan.png" },
	{ templates: ["CrimesGreen"], label: "Crimes Green", fileName: "Crimesgreen.png" },
	{ templates: ["CrimesOrange"], label: "Crimes Orange", fileName: "Crimesorange.png" },
	{ templates: ["CrimesPink"], label: "Crimes Pink", fileName: "Crimespink.png" },
	{ templates: ["CrimesPurple"], label: "Crimes Purple", fileName: "Crimespurple.png" },
	{ templates: ["CrimesRed"], label: "Crimes Red", fileName: "Crimesred.png" },
	{ templates: ["CrimesSilver"], label: "Crimes Silver", fileName: "Crimessilver.png" },
	{ templates: ["CrimesWhite"], label: "Crimes White", fileName: "Crimeswhite.png" },
	{ templates: ["CrimesYellow"], label: "Crimes Yellow", fileName: "Crimesyellow.png" },
	{ templates: ["OrganizedCrime"], label: "Organized Crime", fileName: "Organizedcrime.png" },
	{ templates: ["Development"], label: "Development", fileName: "Development.png" },
	{ templates: ["Claim"], label: "Claim", fileName: "Claim.png" },
	{ templates: ["ClaimStrong"], label: "Claim Strong", fileName: "Claimstrong.png" },
	{ templates: ["Colony"], label: "Colony", fileName: "Colony.png" },
	{ templates: ["Disease"], label: "Disease", fileName: "Disease.png" },
	{ templates: ["Elector"], label: "Elector", fileName: "Elector.png" },
	{ templates: ["Faction"], label: "Faction", fileName: "Faction.png" },
	{ templates: ["Furs"], label: "Furs", fileName: "Furs_Icon.png" },
	{ templates: ["Vote"], label: "Vote", fileName: "Vote.png" },
	{ templates: ["Great Explorer Icon"], label: "Great Explorer", fileName: "Greatexplorer.png" },
	{ templates: ["Health", "HealthIcon"], label: "Health", fileName: "Health.png" },
	{ templates: ["Iron Icon"], label: "Iron", fileName: "Iron.png" },
	{ templates: ["Incense Icon"], label: "Incense", fileName: "Incense_Icon.png" },
	{ templates: ["Legitimacy"], label: "Legitimacy", fileName: "Legitimacy.png" },
	{ templates: ["Loyalty", "Loyalty Icon"], label: "Loyalty", fileName: "Loyalty.png" },
	{ templates: ["LoyaltyGreen"], label: "Loyalty Green", fileName: "Loyaltygreen.png" },
	{ templates: ["LoyaltyRed"], label: "Loyalty Red", fileName: "Loyaltyred.png" },
	{ templates: ["LoyaltySilver"], label: "Loyalty Silver", fileName: "Loyaltysilver.png" },
	{ templates: ["LoyaltyYellow"], label: "Loyalty Yellow", fileName: "Loyaltyyellow.png" },
	{ templates: ["Magistrates Icon"], label: "Magistrates", fileName: "Magistrates.png" },
	{ templates: ["Oil Icon"], label: "Oil", fileName: "Oil.png" },
	{ templates: ["Paper CSD Icon"], label: "Paper CSD", fileName: "Papercsd.png" },
	{ templates: ["Piety Icon"], label: "Piety", fileName: "Piety.png" },
	{ templates: ["Plague"], label: "Plague", fileName: "Plague.png" },
	{ templates: ["Power"], label: "Power", fileName: "Power.png" },
	{ templates: ["Prestige Icon"], label: "Prestige", fileName: "Prestige.png" },
	{ templates: ["Prosperity"], label: "Prosperity", fileName: "Prosperity.png" },
	{ templates: ["Reform"], label: "Reform", fileName: "Reform.png" },
	{ templates: ["Senator"], label: "Senator", fileName: "Senator.png" },
	{ templates: ["Slavery"], label: "Slavery", fileName: "Slavery.png" },
	{ templates: ["Salt"], label: "Salt", fileName: "Salt_Icon.png" },
	{ templates: ["Sheep"], label: "Sheep", fileName: "Sheep_Icon.png" },
	{ templates: ["Silk"], label: "Silk", fileName: "Silk_Icon.png" },
	{ templates: ["Silver"], label: "Silver", fileName: "Silver_Icon.png" },
	{ templates: ["Sovereignty"], label: "Sovereignty", fileName: "Sovereignty.png" },
	{ templates: ["Stone"], label: "Stone", fileName: "Stone_Icon.png" },
	{ templates: ["Sugar"], label: "Sugar", fileName: "Sugar_Icon.png" },
	{ templates: ["Trade Icon"], label: "Trade", fileName: "Trade.png" },
	{ templates: ["Tribes"], label: "Tribes", fileName: "Tribes.png" },
	{ templates: ["Truffles"], label: "Truffles", fileName: "Truffles_Icon.png" },
	{ templates: ["Unhappiness Icon"], label: "Unhappiness", fileName: "Unhappiness.png" },
	{ templates: ["Uranium Icon"], label: "Uranium", fileName: "Uranium.png" },
	{ templates: ["War Icon"], label: "War", fileName: "War.png" },
	{ templates: ["Whales_Icon Icon"], label: "Whales_Icon", fileName: "Whales_Icon.png" },
];

export const PEDIA_INLINE_ICONS = PEDIA_INLINE_ICON_DEFINITIONS.flatMap((definition) =>
	definition.templates.map((template) => {
		const fileNames = candidateFileNames(definition);
		const imageUrls = buildImageUrls(definition);
		return {
			template,
			canonicalTemplate: definition.templates[0],
			label: definition.label,
			fileName: fileNames[0] || "",
			fileNames,
			href: templateUrl(template),
			imageUrl: imageUrls[0] || "",
			imageUrls,
		};
	}),
);

export const PEDIA_INLINE_ICON_HELPER_TEMPLATES = [
	"Food Icon",
	"Production Icon",
	"Gold Icon",
	"Science Icon",
	"Culture Icon",
	"Faith Icon",
	"Happiness Icon",
	"Golden Age",
	"Influence Icon",
	"City-State Icon",
	"Trade Route Icon",
	"Moves Icon",
	"Strength Icon",
	"Range Strength Icon",
	"Defense Icon",
	"Religion Icon",
	"Great Person Icon",
	"Great Engineer Icon",
	"Great Merchant Icon",
	"Great Scientist Icon",
	"Great Writer Icon",
	"Great Artist Icon",
	"Great Musician Icon",
	"Great General Icon",
	"Great Admiral Icon",
	"Great Work Icon",
	"Capital",
	"Connection",
	"Citizen",
];

const HELPER_TEMPLATE_KEYS = new Set(PEDIA_INLINE_ICON_HELPER_TEMPLATES.map((template) => normalizeLookupKey(template)));

export const PEDIA_INLINE_ICONS_FOR_HELPER = PEDIA_INLINE_ICONS.filter((icon) => HELPER_TEMPLATE_KEYS.has(normalizeLookupKey(icon.template)));

const ICONS_BY_TEMPLATE = new Map(PEDIA_INLINE_ICONS.map((icon) => [normalizeLookupKey(icon.template), icon]));
const ICONS_BY_LABEL = new Map(PEDIA_INLINE_ICONS.map((icon) => [normalizeLookupKey(icon.label), icon]));

export function getPediaInlineIconByTemplate(templateName) {
	return ICONS_BY_TEMPLATE.get(normalizeLookupKey(normalizeTemplateName(templateName))) || null;
}

export function getPediaInlineIconByLabel(label) {
	return ICONS_BY_LABEL.get(normalizeLookupKey(label)) || null;
}

export function resolvePediaInlineIconRef(ref) {
	const byTemplate = getPediaInlineIconByTemplate(ref?.template);
	if (byTemplate) {
		return {
			label: byTemplate.label,
			template: byTemplate.canonicalTemplate || byTemplate.template,
			href: byTemplate.href,
			imageUrl: byTemplate.imageUrl,
			imageUrls: byTemplate.imageUrls,
		};
	}

	const byLabel = getPediaInlineIconByLabel(ref?.label);
	if (byLabel) {
		return {
			label: byLabel.label,
			template: byLabel.canonicalTemplate || byLabel.template,
			href: byLabel.href,
			imageUrl: byLabel.imageUrl,
			imageUrls: byLabel.imageUrls,
		};
	}

	const label = cleanValue(ref?.label);
	const template = normalizeTemplateName(ref?.template);
	return {
		label,
		template,
		href: cleanValue(ref?.href) || templateUrl(template),
		imageUrl: resolveFandomImageUrl(cleanValue(ref?.imageUrl)),
		imageUrls: uniqueValues([ref?.imageUrl, ...(Array.isArray(ref?.imageUrls) ? ref.imageUrls : [])].map(resolveFandomImageUrl)),
	};
}

export function segmentPediaInlineText(text, refs) {
	const source = String(text || "");
	const icons = (Array.isArray(refs) ? refs : []).map((ref) => resolvePediaInlineIconRef(ref)).filter((icon) => icon?.label || icon?.template);

	if (!source) {
		return source ? [{ type: "text", text: source }] : [];
	}
	const iconByToken = new Map();
	for (const icon of icons) {
		const templateKey = normalizeLookupKey(icon.template);
		const labelKey = normalizeLookupKey(icon.label);
		if (templateKey && !iconByToken.has(templateKey)) {
			iconByToken.set(templateKey, icon);
		}
		if (labelKey && !iconByToken.has(labelKey)) {
			iconByToken.set(labelKey, icon);
		}
	}
	const tokenPattern = /\{\{\s*([^}|]+?)\s*}}/g;
	const segments = [];
	let lastIndex = 0;
	let match = tokenPattern.exec(source);

	while (match) {
		const start = match.index;
		if (start > lastIndex) {
			segments.push({
				type: "text",
				text: source.slice(lastIndex, start),
			});
		}
		const rawToken = String(match[1] || "").trim();
		const resolved = iconByToken.get(normalizeLookupKey(rawToken)) || getPediaInlineIconByTemplate(rawToken) || null;
		if (resolved) {
			segments.push({
				type: "icon",
				text: rawToken,
				icon: resolved,
			});
		} else {
			segments.push({
				type: "text",
				text: match[0],
			});
		}
		lastIndex = tokenPattern.lastIndex;
		match = tokenPattern.exec(source);
	}

	if (lastIndex < source.length) {
		segments.push({
			type: "text",
			text: source.slice(lastIndex),
		});
	}

	return segments.length ? segments : [{ type: "text", text: source }];
}
