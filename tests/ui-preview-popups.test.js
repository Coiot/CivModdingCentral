import test from "node:test";
import assert from "node:assert/strict";
import { buildScreen, FIELDS } from "../src/lib/ui-preview/index.js";
import { validateImage, validateScene } from "../src/lib/ui-preview/validation.js";

const scene = (screen, state = {}, data = {}) => buildScreen({ screen, state, data, width: 1920, height: 1080 });
const get = (result, id) => result.commands.find(c => c.id === id);
const box = ({ x, y, width, height }) => [x, y, width, height];

test("SocialPolicyPopup shows unopened, unlocked, and advanced branches on the BNW grid", () => {
  const closed = scene("social-policies", { policyStatus: "unopened" });
  assert.deepEqual(box(get(closed, "Tradition.Backdrop")), [476, 278, 190, 290]);
  assert.deepEqual(box(get(closed, "Ideology.Backdrop")), [476, 573, 190, 290]);
  assert.ok(get(closed, "Tradition.Lock"));
  assert.equal(get(closed, "Tradition.Policy.0.Icon"), undefined);

  const open = scene("social-policies", { policyStatus: "available" });
  const icon = get(open, "Tradition.Policy.0.Icon");
  assert.deepEqual(box(icon), [484, 368, 64, 64]);
  assert.deepEqual(box(icon.sourceRect), [448, 384, 64, 64]);
  assert.equal(get(open, "Liberty.Policy.0.Icon"), undefined);
  assert.equal(get(open, "ToolTipText"), undefined);

  const advanced = scene("social-policies", { policyStatus: "adopted", policyView: "advanced", interaction: "hover" },
    { policyName: "Custom policy", adoptedPolicyArtUrl: "blob:adopted" });
  assert.equal(advanced.commands.filter(c => /\.Policy\.\d\.Icon$/.test(c.id)).length, 45);
  assert.equal(get(advanced, "Tradition.Policy.0.Icon").url, "blob:adopted");
  assert.match(get(advanced, "ToolTipText").text, /Custom policy/);
});

test("ChooseReligionPopup hides belief details until a symbol is selected", () => {
  const choose = scene("religion-selection", { religionStatus: "choose-symbol" });
  const icons = choose.commands.filter(c => c.id.startsWith("ReligionIcon."));
  assert.equal(icons.length, 13);
  icons.forEach((icon, i) => assert.deepEqual(box(icon), [496 + i * 72, 275, 64, 64]));
  assert.ok(get(choose, "LabelPleaseSelectAReligion"));
  assert.equal(get(choose, "ReligionPanel"), undefined);

  const beliefs = scene("religion-selection", { religionStatus: "choose-belief" },
    { religionName: "Islam", religionArtUrl: "blob:symbol", religionDate: "900 AD" });
  assert.equal(get(beliefs, "ReligionIcon.islam").url, "blob:symbol");
  assert.equal(get(beliefs, "ReligionIcon").url, "blob:symbol");
  assert.equal(get(beliefs, "ReligionIcon").width, 80);
  assert.equal(get(beliefs, "LabelReligionFoundedIn").text, "Founded in 900 AD");
  assert.equal(get(beliefs, "CloseButton.Text").text, "Back");
  assert.deepEqual(box(get(beliefs, "BeliefItem.0.Name").clip), [967, 419, 450, 412]);
  assert.equal(get(beliefs, "FoundReligion.Text"), undefined);

  const enhance = scene("religion-selection", { religionStatus: "founded" });
  assert.equal(get(enhance, "FoundReligion.Text").text, "Enhance Religion");
  assert.equal(get(enhance, "Belief.4.Lock"), undefined);
});

test("WonderPopup zoom keeps the stock clip and top-right anchor without changing the artwork size check", () => {
  for (const [splash, scale] of [["opening", 1.5], ["midway", 1.125], ["settled", 1]]) {
    const view = scene("wonder-completion", { splash }, { wonderArtUrl: "blob:splash", wonderIconUrl: "blob:icon" });
    const art = get(view, "WonderSplash");
    assert.deepEqual(box(art.clip), [475, 278, 971, 565]);
    assert.deepEqual(box(art), [1446 - 972 * scale, 278, 972 * scale, 568 * scale]);
    assert.equal(art.url, "blob:splash");
    assert.equal(get(view, "WonderIcon").url, "blob:icon");
    assert.deepEqual(validateImage(FIELDS.wonderArtUrl, { width: 972, height: 568 }, art), []);
  }
});

test("popup controls stay in native pixels and fixed chrome never reports text errors at 720p", () => {
  for (const [screen, id] of [["social-policies", "Tradition.Backdrop"], ["religion-selection", "ReligionBackground"], ["wonder-completion", "WonderSplash"]]) {
    const small = buildScreen({ screen, width: 1280, height: 720 });
    const { x, y, width, height } = get(scene(screen), id);
    assert.deepEqual(box(get(small, id)), [x - 320, y - 180, width, height]);
    assert.deepEqual(validateScene(small), []);
  }
});
