import test from "node:test";
import assert from "node:assert/strict";
import { latinDigits, normalizeNumber, digitInput } from "../src/lib/utils/numericInput.js";

test("mixed scripts and adjacent Unicode digit sets become ASCII", () => {
	assert.equal(latinDigits("၀၁၂၃၄၅၆၇၈၉"), "0123456789");
	assert.equal(latinDigits("1၂٣۴५৬７𝟠𝟿"), "123456789");
	for (const locale of ["my", "ar-EG", "fa", "bn", "en-US"]) {
		assert.equal(latinDigits(new Intl.NumberFormat(locale, {useGrouping:false}).format(1234567890)), "1234567890");
	}
});

test("numeric fields respect signs, decimal separators and percentage suffixes", () => {
	assert.equal(normalizeNumber("−၂٫၅", true, true), "-2.5");
	assert.equal(normalizeNumber("၀,၂", true, false), "0.2");
	assert.equal(normalizeNumber("၂၅၀%", false, false, true), "250%");
	for (const raw of ["-၁", "၁.၂", "၁၂px", "1e3", "၁%"]) {
		assert.equal(normalizeNumber(raw, false, false), null);
	}
});

test("numeric text fields normalize pasted digits before bindings read the value", () => {
	const input = Object.assign(new EventTarget(), { value: "", selectionStart: 2,
		setSelectionRange(start) { this.selectionStart = start; } });
	const action = digitInput(input);
	let bound;
	input.addEventListener("input", () => bound = input.value);
	input.value = "𝟚၃";
	input.dispatchEvent(new Event("input"));
	assert.equal(bound, "23");
	assert.equal(input.selectionStart, 1);
	action.destroy();
});
