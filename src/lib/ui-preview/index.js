export { DEFAULT_DATA, FIELDS, SCREEN_DEFINITIONS, SCREENS, STATE_CHOICES, screenState } from "./metadata.js";
export { SOURCE_REFERENCES, RECONSTRUCTION_NOTES } from "./provenance.js";

/**
 * Returns { commands, width, height, label, accessibleText }.
 * Renderer contract (ordered, back-to-front primitives in commands):
 * Common: { type, id, x, y, width, height, clip?, accessibleLabel?, opacity? }
 * image: { texture, url?, sourceRect?: {x,y,width,height}, tint? }
 * nineSlice: image fields plus { insets: {left,top,right,bottom} }
 * text: { text, font: "TwCenMT18", fontSize: 18, color, align, wrap,
 *         lineHeight, fontStyle?, verticalAlign? }
 * rect: { color }
 * Geometry and fontSize are viewport pixels. texture is the stock basename;
 * url is a user override. Font names retain the game's bitmap-font identity.
 * assets may expose measureText(text, font, fontSize) => numeric width.
 * No DOM, canvas, asset loading, clock, or mutation occurs in buildScreen.
 */
export { buildScreen } from "./screens.js";
