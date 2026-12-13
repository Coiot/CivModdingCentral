import { galleryHref } from "./gameArtGallery.js";
import { ddsPreviewTarget } from "../utils/ddsHandoff.js";
import { schemaHref } from "../utils/siteLinks.js";

const artAudio = "/template-generators?generator=art-audio-setup";
const alphas = galleryHref({ category: "Alpha masks", group: "Civilization alphas" });

function link(label, href, description) {
	return { label, href, description };
}

// Pick the artwork shown by each screen. These links only select a tool or preset.
const screenArtwork = {
	"select-civilization": ["icon_sheet", "civs", "Icons", "Civilizations"],
	"game-setup": ["screen", "map-load", "Artwork", "Civilization maps"],
	"city-banner": ["civ_alpha_bundle", null, "Alpha masks", "Civilization alphas"],
	"combat-unit": ["unit_alpha_bundle", null, "Alpha masks"],
	"civilian-unit": ["unit_alpha_bundle", null, "Alpha masks", "Civilian units"],
	"dawn-of-man": ["screen", "dom-standard", "Artwork", "Dawn of Man"],
	diplomacy: ["screen", "diplo-wide", "Leader scenes"],
	civilopedia: ["icon_sheet", "leaders", "Icons", "Leaders"],
	"technology-tree": ["icon_sheet", "techs", "Icons", "Technologies"],
	"production-menu": ["icon_sheet", "buildings", "Icons", "Buildings"],
	"social-policies": ["screen", "policy-panel", "Icons", "Social policies"],
	"religion-selection": ["religion_alpha_bundle", null, "Icons", "Religions"],
	"leader-selection": ["icon_sheet", "leaders", "Icons", "Leaders"],
	notifications: ["ui", null, "Interface", "Notifications"],
	"wonder-completion": ["screen", "wonder-splash", "Artwork", "Wonder illustrations"],
	"strategic-map": ["sv", "unit-sv", "Interface", "Strategic map · Units"],
	scoreboard: ["icon_sheet", "civs", "Icons", "Civilizations"],
};

export function uiScreenHelperLinks(screen) {
	const [workflow, preset, category, group] = screenArtwork[screen] ?? screenArtwork["select-civilization"];
	const params = new URLSearchParams({ workflow });
	if (preset) params.set("preset", preset);
	return [
		link("Civ Icon Maker", "/civ-icon-maker", "Create a civilization icon and its matching alpha."),
		link("DDS Converter", "/dds-converter?" + params, "Convert your finished artwork to DDS for Civ V."),
		link("Game Art Gallery", galleryHref({ category, group }), "Compare your artwork with the original Civ V assets."),
		link("Art + Audio Generator", artAudio, "Generate SQL for player colors and icon atlases."),
	];
}

export const civIconMakerLinks = [
	link("Art + Audio Generator", artAudio, "Generate SQL from your saved civilization colors."),
	link("Civilization Alphas", alphas, "Browse the alpha masks behind the original Civ V icons."),
	link("PlayerColors Table", schemaHref("PlayerColors"), "See how Civ V pairs primary and secondary colors."),
	link("Colors Table", schemaHref("Colors"), "Look up the red, green, blue and alpha values for each color."),
];

export function ddsConverterLinks(settings) {
	const target = ddsPreviewTarget(settings.workflow, settings.preset);
	const preview = target ? "/ui-screen-viewer?screen=" + target.screenId : "/ui-screen-viewer";
	return [
		link("Art + Audio Generator", artAudio, "Generate SQL to register your icon atlases."),
		link(".modinfo Builder", "/modinfo-builder?section=files", "Mark your DDS files for import into VFS."),
		link("Mod Doctor", "/mod-doctor?section=folder", "Check your mod for missing atlases and DDS import errors."),
		link("UI Screen Helper", preview, "Check how your artwork fits the game’s interface."),
	];
}
