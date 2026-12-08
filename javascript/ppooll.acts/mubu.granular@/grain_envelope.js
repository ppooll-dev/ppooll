// grain_envelope.js  —  v8ui grain envelope control for mc.mubu.granular~
//
// Drag in the box:
//   horizontal = skew      (left = percussive, centre = symmetric, right = swell)
//   vertical   = softness  (top = all fade / bell window, bottom = hard-edged)
//   double-click = reset (softness 0.5, skew 0.5)
//   alt/option-click = full bell window (softness 1, skew 0.5)
//
// INLET (messages)
//   duration <ms>          set grain length, output attack/release to outlet 0
//   softness <0..1>        set softness,     output attack/release to outlet 0
//   skew <0..1>            set skew,         output attack/release to outlet 0
//   set duration <ms>      update + redraw only, no output anywhere
//   set softness <0..1>    update + redraw only, no output anywhere
//   set skew <0..1>        update + redraw only, no output anywhere
//   minfade <ms>           minimum fade time (click protection, default 2)
//   passlength <0|1>       also send "duration <ms>" out outlet 0 (default 1)
//   bang                   re-send attack/release (and duration) to outlet 0
//
// OUTLET (single, every message is prefixed)
//   attack <ms>       -> mc.mubu.granular~
//   release <ms>      -> mc.mubu.granular~
//   duration <ms>     -> mc.mubu.granular~ (if passlength 1)
//   softness <0..1>   -> dial, only on mouse interaction
//   skew <0..1>       -> dial, only on mouse interaction
//
// Messages coming from the dials never produce softness/skew output,
// so the dials stay the source of truth with no feedback loops.
//
// Suggested routing:
//   [route softness skew]
//    |          |         \
//   [prepend set] [prepend set]  everything else -> mc.mubu.granular~
//    |            |
//   softness dial skew dial
//
// COLOR ATTRIBUTES (inspector > Color, or messages / [attrui]):
//   backgroundcolor gridcolor fillcolor curvecolor pointcolor   <r g b a>
//   e.g. "backgroundcolor 0 0 0 0" for a transparent background

autowatch = 1;
inlets = 1;
outlets = 1;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

// ---------- color attributes (inspector category "Color", saved with the patch) ----------

const colors = {
	backgroundcolor: [0.12, 0.12, 0.13, 1],
	gridcolor: [1, 1, 1, 0.07],
	fillcolor: [0.35, 0.65, 0.95, 0.25],
	curvecolor: [0.45, 0.75, 1, 0.95],
	pointcolor: [1, 0.8, 0.3, 1],
};

function setColor(name, a) {
	if (a.length < 3) return;
	colors[name] = [a[0], a[1], a[2], a.length > 3 ? a[3] : 1];
	mgraphics.redraw();
}

// set the drawing color, optionally scaling its alpha
function src(c, alphaScale) {
	const k = alphaScale === undefined ? 1 : alphaScale;
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3] * k);
}

function getbackgroundcolor() { return colors.backgroundcolor; }
function setbackgroundcolor(...a) { setColor("backgroundcolor", a); }
declareattribute("backgroundcolor", { getter: "getbackgroundcolor", setter: "setbackgroundcolor", type: "float", size: 4, default: [0.12, 0.12, 0.13, 1], style: "rgba", label: "Background Color", category: "Color", embed: 1 });

function getgridcolor() { return colors.gridcolor; }
function setgridcolor(...a) { setColor("gridcolor", a); }
declareattribute("gridcolor", { getter: "getgridcolor", setter: "setgridcolor", type: "float", size: 4, default: [1, 1, 1, 0.07], style: "rgba", label: "Grid Color", category: "Color", embed: 1 });

function getfillcolor() { return colors.fillcolor; }
function setfillcolor(...a) { setColor("fillcolor", a); }
declareattribute("fillcolor", { getter: "getfillcolor", setter: "setfillcolor", type: "float", size: 4, default: [0.35, 0.65, 0.95, 0.25], style: "rgba", label: "Fill Color", category: "Color", embed: 1 });

function getcurvecolor() { return colors.curvecolor; }
function setcurvecolor(...a) { setColor("curvecolor", a); }
declareattribute("curvecolor", { getter: "getcurvecolor", setter: "setcurvecolor", type: "float", size: 4, default: [0.45, 0.75, 1, 0.95], style: "rgba", label: "Curve Color", category: "Color", embed: 1 });

function getpointcolor() { return colors.pointcolor; }
function setpointcolor(...a) { setColor("pointcolor", a); }
declareattribute("pointcolor", { getter: "getpointcolor", setter: "setpointcolor", type: "float", size: 4, default: [1, 0.8, 0.3, 1], style: "rgba", label: "Point Color", category: "Color", embed: 1 });

let len = 100;
let soft = 0.5;
let sk = 0.5;
let minFade = 2;
let passLen = 1;

let attackMs = 0;
let releaseMs = 0;

const PAD = 4;

function clamp(v, lo, hi) {
	return Math.min(hi, Math.max(lo, v));
}

function compute() {
	let a = Math.max(minFade, len * soft * sk);
	let r = Math.max(minFade, len * soft * (1 - sk));
	// never let the fades exceed the grain itself
	if (a + r > len && len > 0) {
		const s = len / (a + r);
		a *= s;
		r *= s;
	}
	attackMs = a;
	releaseMs = r;
}

// send fade times to the granular object
function sendEngine() {
	compute();
	if (passLen) outlet(0, "duration", len);
	outlet(0, "attack", attackMs);
	outlet(0, "release", releaseMs);
	mgraphics.redraw();
}

// report softness/skew for the dials (only on mouse interaction)
function sendDials() {
	outlet(0, "softness", soft);
	outlet(0, "skew", sk);
}

// ---------- messages ----------

function bang() {
	sendEngine();
}

function duration(v) {
	if (v === undefined) return;
	len = Math.max(0.1, v);
	sendEngine();
}

function softness(v) {
	if (v === undefined) return;
	soft = clamp(v, 0, 1);
	sendEngine();
}

function skew(v) {
	if (v === undefined) return;
	sk = clamp(v, 0, 1);
	sendEngine();
}

// "set <name> <value>": update and redraw, no output
function set(name, v) {
	if (v === undefined) return;
	if (name === "length") len = Math.max(0.1, v);
	else if (name === "softness") soft = clamp(v, 0, 1);
	else if (name === "skew") sk = clamp(v, 0, 1);
	else return;
	compute();
	mgraphics.redraw();
}

function minfade(v) {
	minFade = Math.max(0, v);
	sendEngine();
}

function passlength(v) {
	passLen = v ? 1 : 0;
}

// ---------- drawing ----------

function envelopeAt(t, aFrac, rFrac) {
	// raised-cosine fades (an approximation; the real curve follows @window)
	if (aFrac > 0 && t < aFrac) return 0.5 - 0.5 * Math.cos(Math.PI * t / aFrac);
	if (rFrac > 0 && t > 1 - rFrac) return 0.5 - 0.5 * Math.cos(Math.PI * (1 - t) / rFrac);
	return 1;
}

function paint() {
	compute();
	const size = mgraphics.size;
	const w = size[0];
	const h = size[1];
	const left = PAD;
	const right = w - PAD;
	const top = PAD;
	const bottom = h - PAD;
	const gw = right - left;
	const gh = bottom - top;

	// background
	src(colors.backgroundcolor);
	mgraphics.rectangle(0, 0, w, h);
	mgraphics.fill();

	// faint centre guide
	src(colors.gridcolor);
	mgraphics.set_line_width(1);
	mgraphics.move_to(left + gw * 0.5, top);
	mgraphics.line_to(left + gw * 0.5, bottom);
	mgraphics.stroke();

	// envelope
	const aFrac = len > 0 ? attackMs / len : 0;
	const rFrac = len > 0 ? releaseMs / len : 0;
	const N = 96;

	mgraphics.move_to(left, bottom);
	for (let i = 0; i <= N; i++) {
		const t = i / N;
		mgraphics.line_to(left + t * gw, bottom - envelopeAt(t, aFrac, rFrac) * gh);
	}
	mgraphics.line_to(right, bottom);
	mgraphics.close_path();
	src(colors.fillcolor);
	mgraphics.fill_preserve();
	src(colors.curvecolor);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();

	// control point
	const px = left + sk * gw;
	const py = top + (1 - soft) * gh;
	src(colors.pointcolor);
	mgraphics.ellipse(px - 4, py - 4, 8, 8);
	mgraphics.fill();
}

// ---------- mouse (the only path that updates the dials) ----------

function userChange() {
	sendEngine();
	sendDials();
}

function setFromMouse(x, y) {
	const size = mgraphics.size;
	const left = PAD;
	const right = size[0] - PAD;
	const top = PAD;
	const bottom = size[1] - PAD;
	sk = clamp((x - left) / (right - left), 0, 1);
	soft = clamp(1 - (y - top) / (bottom - top), 0, 1);
	userChange();
}

function onclick(x, y, but, cmd, shift, capslock, option, ctrl) {
	if (option) {
		soft = 1;
		sk = 0.5;
		userChange();
		return;
	}
	setFromMouse(x, y);
}

function ondrag(x, y, but, cmd, shift, capslock, option, ctrl) {
	if (but) setFromMouse(x, y);
}

function ondblclick(x, y, but, cmd, shift, capslock, option, ctrl) {
	soft = 0.5;
	sk = 0.5;
	userChange();
}

function onresize(w, h) {
	mgraphics.redraw();
}