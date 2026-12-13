// Decode Rebuilt's paired 24-bit TGA captures. Keep the map separate from
// the native, unscaled edge controls so previews can change aspect ratio.
import { createCanvas } from "@napi-rs/canvas";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const shots = process.argv[2];
if (!shots) throw new Error("Pass the shots directory from backdrop_layers.civ5test");
const width = 1920, height = 1080;
function capture(name) {
  const raw = readFileSync(join(shots, "backdrop_layers-" + name + ".tga"));
  if (raw.length !== 18 + width * height * 3 || raw[0] !== 0 || raw[1] !== 0 || raw[2] !== 2 ||
    raw.readUInt16LE(12) !== width || raw.readUInt16LE(14) !== height || raw[16] !== 24 || raw[17] !== 32) {
    throw new Error("Expected a 1920×1080 top-down BGR capture for " + name);
  }
  return raw.subarray(18);
}
function save(name, rows, pixel) {
  const canvas = createCanvas(width, rows);
  const ctx = canvas.getContext("2d");
  const frame = ctx.createImageData(width, rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
    const offset = (y * width + x) * 4;
    const source = pixel(x, y);
    if (!source) continue;
    const [bytes, i] = source;
    frame.data[offset] = bytes[i + 2];
    frame.data[offset + 1] = bytes[i + 1];
    frame.data[offset + 2] = bytes[i];
    frame.data[offset + 3] = 255;
  }
  ctx.putImageData(frame, 0, 0);
  const png = canvas.toBuffer("image/png");
  writeFileSync(new URL("../../static/ui-preview/backdrops/" + name + ".png", import.meta.url), png);
  console.log(name, createHash("sha256").update(png).digest("hex"));
}
const game = capture("gameplay-world"), strategic = capture("strategic-world");
const gameHud = capture("gameplay-hud"), strategicHud = capture("strategic");
save("gameplay-world", height, (x, y) => [game, (y * width + x) * 3]);
save("strategic", height, (x, y) => [strategic, (y * width + x) * 3]);

// The top bar and the two minimaps occupy separate cells. Differences
// below the threshold are terrain animation between the two frames.
save("hud", 416, (x, y) => {
  const top = y < 144;
  if (!top && x >= 832) return;
  const map = !top && x < 416;
  const hud = map ? gameHud : strategicHud, world = map ? game : strategic;
  const sx = top ? x : 1504 + x % 416, sy = top ? y : y + 664;
  const i = (sy * width + sx) * 3;
  if (sy < 28 || (sx >= 1584 && sy >= 844) ||
      Math.abs(hud[i] - world[i]) + Math.abs(hud[i+1] - world[i+1]) + Math.abs(hud[i+2] - world[i+2]) > 14) {
    return [hud, i];
  }
});
