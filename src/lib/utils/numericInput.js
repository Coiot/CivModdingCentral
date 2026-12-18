const digit = /\p{Decimal_Number}/u;

// Unicode decimal digits occur in contiguous sets of ten, sometimes adjacent.
export function latinDigits(text) {
	return text.replace(/\p{Decimal_Number}/gu, char => {
		if (char <= "9") return char;
		const code = char.codePointAt(0);
		let start = code;
		while (digit.test(String.fromCodePoint(start - 1))) start--;
		return String((code - start) % 10);
	});
}

export function normalizeNumber(raw, decimal, signed, percent = false) {
	const value = latinDigits(raw).replace(/[٫,]/g, ".").replace(/−/g, "-");
	if (percent) return /^[0-9]*%?$/.test(value) ? value : null;
	if (!signed && value.startsWith("-")) return null;
	if (!decimal && value.includes(".")) return null;
	return /^-?[0-9]*\.?[0-9]*$/.test(value) ? value : null;
}

function listenForDigits(input, convert, sync) {
	let previous = input.value;
	function remember() { previous = input.value; }
	function normalize(event) {
		const raw = input.value;
		const value = convert(raw);
		if (value === null) {
			input.value = previous;
			event.stopImmediatePropagation();
			return;
		}
		if (raw !== value) {
			const caret = latinDigits(raw.slice(0, input.selectionStart)).length;
			input.value = value;
			input.setSelectionRange(caret, caret);
		}
		previous = value;
		// Keep incomplete signed and decimal values out of numeric models.
		if (value && !/[0-9]/.test(value) && sync) {
			event.stopImmediatePropagation();
			return;
		}
		sync?.();
	}
	input.addEventListener("beforeinput", remember);
	input.addEventListener("input", normalize, true);
	return () => {
		input.removeEventListener("beforeinput", remember);
		input.removeEventListener("input", normalize, true);
	};
}

export function digitInput(input, percent = false) {
	return { destroy: listenForDigits(input, raw => normalizeNumber(raw, false, false, percent)) };
}

export function numericInput(input) {
	// Use a native control for step arithmetic and validity, never for display.
	const control = document.createElement("input");
	control.type = "number";
	function sync() {
		control.min = input.min;
		control.max = input.max;
		control.step = input.step;
		control.value = input.value;
		input.setCustomValidity(control.validationMessage);
	}
	const stop = listenForDigits(input, raw => normalizeNumber(raw,
		input.inputMode === "decimal", input.min === "" || Number(input.min) < 0), sync);
	function commit() {
		if (input.value && !/[0-9]/.test(input.value)) {
			input.value = "";
			input.dispatchEvent(new Event("input", { bubbles: true }));
		}
		sync();
	}
	function step(event) {
		if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
		event.preventDefault();
		sync();
		if (event.key === "ArrowUp") control.stepUp();
		else control.stepDown();
		input.value = control.value;
		input.dispatchEvent(new Event("input", { bubbles: true }));
		input.dispatchEvent(new Event("change", { bubbles: true }));
	}
	input.addEventListener("keydown", step);
	input.addEventListener("change", commit, true);
	input.addEventListener("blur", sync);
	return {
		destroy() {
			stop();
			input.removeEventListener("keydown", step);
			input.removeEventListener("change", commit, true);
			input.removeEventListener("blur", sync);
		}
	};
}

export function numericValue(input) {
	return input.value === "" ? NaN : Number(input.value);
}
