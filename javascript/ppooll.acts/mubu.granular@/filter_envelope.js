// grain_filter.js  —  v8ui grain filter control for mc.mubu.granular~
//
// Drag in the box:
//   horizontal   = frequency (log)
//   vertical     = gain in peak/shelf modes, Q in all other modes
//   shift-drag   = vertical always sets Q (use it for Q in peak/shelf modes)
//   double-click = reset (1000 Hz, Q 0.707, 0 dB)
//
// INLET (messages)
//   freq <Hz>              set frequency, output to granular
//   q <Q>                  set Q,         output to granular
//   gain <dB>              set gain,      output to granular
//   mode <name>            set filter mode (see MODES below), output to granular
//   set freq|q|gain|mode <v>   update + redraw only, no output
//   freqrange <lo> <hi>    drag/display range in Hz   (default 20 20000)
//   qrange <lo> <hi>       drag range for Q           (default 0.1 20)
//   gainrange <dB>         drag/display range +/- dB  (default 24)
//   samplerate <Hz>        used only for drawing      (default 48000)
//   bang                   re-send everything to granular
//
// OUTLET (single, every message is prefixed)
//   filtermode <v>, filterfreq <Hz>, filterq <Q>, filtergain <dB>  -> mc.mubu.granular~
//   freq <Hz>, q <Q>, gain <dB>  -> dials, only on mouse interaction
//
// Suggested routing:
//   [route freq q gain]
//    |      |     |      \
//   [prepend set] x3      everything else -> mc.mubu.granular~
//    |      |     |
//   dials
//
// The curve is drawn with standard biquad (RBJ cookbook) responses as a
// visual guide; MuBu's filter may differ in detail.

autowatch = 1;
inlets = 1;
outlets = 1;

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

// ---------------------------------------------------------------------------
// MODE TABLE — edit to match what mc.mubu.granular~ accepts for @filtermode.
// Check the help patcher or an [attrui] set to filtermode for the real values.
//   key   = what you send to this v8ui as "mode <key>"
//   curve = which response to draw: off lowpass highpass bandpass notch
//           peak lowshelf highshelf allpass
//   out   = the value sent out as "filtermode <out>"
// Numeric keys work too ("0": {...}) if you drive it from a umenu index.
// ---------------------------------------------------------------------------
const MODES = {
	off:       { curve: "off",       out: "off" },
	lowpass:   { curve: "lowpass",   out: "lowpass" },
	highpass:  { curve: "highpass",  out: "highpass" },
	bandpass:  { curve: "bandpass",  out: "bandpass" },
	notch:     { curve: "notch",     out: "notch" },
	peak:      { curve: "peak",      out: "peak" },
	lowshelf:  { curve: "lowshelf",  out: "lowshelf" },
	highshelf: { curve: "highshelf", out: "highshelf" },
	allpass:   { curve: "allpass",   out: "allpass" },
};

let modeKey = "lowpass";
let cFreq = 1000;
let cQ = 0.707;
let cGain = 0;

let fLo = 20, fHi = 20000;
let qLo = 0.1, qHi = 20;
let gRange = 24;
let sr = 48000;

const PAD = 4;
let dragQ = false;

function clamp(v, lo, hi) {
	return Math.min(hi, Math.max(lo, v));
}

function curveType() {
	const m = MODES[modeKey];
	return m ? m.curve : "off";
}

function isGainMode() {
	const c = curveType();
	return c === "peak" || c === "lowshelf" || c === "highshelf";
}

// ---------- output ----------

function sendEngine() {
	const m = MODES[modeKey];
	if (m) outlet(0, "filtermode", m.out);
	outlet(0, "filterfreq", cFreq);
	outlet(0, "filterq", cQ);
	outlet(0, "filtergain", cGain);
	mgraphics.redraw();
}

function sendDials() {
	outlet(0, "freq", cFreq);
	outlet(0, "q", cQ);
	outlet(0, "gain", cGain);
}

// ---------- setters (no output) ----------

function setParam(name, v) {
	if (v === undefined) return false;
	if (name === "freq") cFreq = clamp(v, 1, sr * 0.49);
	else if (name === "q") cQ = Math.max(0.01, v);
	else if (name === "gain") cGain = v;
	else if (name === "mode") {
		if (MODES[v] === undefined) {
			post("grain_filter: unknown mode " + v + "\n");
			return false;
		}
		modeKey = String(v);
	} else return false;
	return true;
}

// ---------- messages ----------

function bang() { sendEngine(); }

function freq(v) { if (setParam("freq", v)) sendEngine(); }
function q(v) { if (setParam("q", v)) sendEngine(); }
function gain(v) { if (setParam("gain", v)) sendEngine(); }
function mode(v) { if (setParam("mode", v)) sendEngine(); }

function set(name, v) {
	if (setParam(name, v)) mgraphics.redraw();
}

function freqrange(lo, hi) {
	if (lo > 0 && hi > lo) { fLo = lo; fHi = hi; mgraphics.redraw(); }
}

function qrange(lo, hi) {
	if (lo > 0 && hi > lo) { qLo = lo; qHi = hi; mgraphics.redraw(); }
}

function gainrange(db) {
	if (db > 0) { gRange = db; mgraphics.redraw(); }
}

function samplerate(v) {
	if (v > 0) { sr = v; mgraphics.redraw(); }
}

// ---------- biquad response (RBJ cookbook) ----------

function coeffs() {
	const c = curveType();
	const f0 = clamp(cFreq, 1, sr * 0.49);
	const w0 = 2 * Math.PI * f0 / sr;
	const cw = Math.cos(w0);
	const sw = Math.sin(w0);
	const alpha = sw / (2 * Math.max(0.01, cQ));
	const A = Math.pow(10, cGain / 40);
	const sq = 2 * Math.sqrt(A) * alpha;
	let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;

	switch (c) {
		case "lowpass":
			b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2;
			a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
		case "highpass":
			b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2;
			a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
		case "bandpass":
			b0 = alpha; b1 = 0; b2 = -alpha;
			a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
		case "notch":
			b0 = 1; b1 = -2 * cw; b2 = 1;
			a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
		case "peak":
			b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A;
			a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
		case "lowshelf":
			b0 = A * ((A + 1) - (A - 1) * cw + sq);
			b1 = 2 * A * ((A - 1) - (A + 1) * cw);
			b2 = A * ((A + 1) - (A - 1) * cw - sq);
			a0 = (A + 1) + (A - 1) * cw + sq;
			a1 = -2 * ((A - 1) + (A + 1) * cw);
			a2 = (A + 1) + (A - 1) * cw - sq; break;
		case "highshelf":
			b0 = A * ((A + 1) + (A - 1) * cw + sq);
			b1 = -2 * A * ((A - 1) + (A + 1) * cw);
			b2 = A * ((A + 1) + (A - 1) * cw - sq);
			a0 = (A + 1) - (A - 1) * cw + sq;
			a1 = 2 * ((A - 1) - (A + 1) * cw);
			a2 = (A + 1) - (A - 1) * cw - sq; break;
		default: // off, allpass: flat magnitude
			break;
	}
	return [b0, b1, b2, a0, a1, a2];
}

function magDb(f, k) {
	const w = 2 * Math.PI * f / sr;
	const c1 = Math.cos(w), s1 = Math.sin(w);
	const c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
	const nr = k[0] + k[1] * c1 + k[2] * c2;
	const ni = -(k[1] * s1 + k[2] * s2);
	const dr = k[3] + k[4] * c1 + k[5] * c2;
	const di = -(k[4] * s1 + k[5] * s2);
	const mag = Math.sqrt(nr * nr + ni * ni) / Math.max(1e-12, Math.sqrt(dr * dr + di * di));
	return 20 * Math.log10(Math.max(1e-6, mag));
}

// ---------- geometry ----------

function area() {
	const s = mgraphics.size;
	return { l: PAD, r: s[0] - PAD, t: PAD, b: s[1] - PAD, w: s[0], h: s[1] };
}

function freqToX(f, a) {
	return a.l + Math.log(f / fLo) / Math.log(fHi / fLo) * (a.r - a.l);
}

function xToFreq(x, a) {
	const t = clamp((x - a.l) / (a.r - a.l), 0, 1);
	return fLo * Math.pow(fHi / fLo, t);
}

function dbToY(db, a) {
	return a.t + (gRange - db) / (2 * gRange) * (a.b - a.t);
}

function yToDb(y, a) {
	const t = clamp((y - a.t) / (a.b - a.t), 0, 1);
	return gRange - t * 2 * gRange;
}

function qToY(qq, a) {
	const t = Math.log(clamp(qq, qLo, qHi) / qLo) / Math.log(qHi / qLo);
	return a.b - t * (a.b - a.t);
}

function yToQ(y, a) {
	const t = clamp((a.b - y) / (a.b - a.t), 0, 1);
	return qLo * Math.pow(qHi / qLo, t);
}

// ---------- drawing ----------

function paint() {
	const a = area();
	const off = curveType() === "off";

	// background
	mgraphics.set_source_rgba(0.12, 0.12, 0.13, 1);
	mgraphics.rectangle(0, 0, a.w, a.h);
	mgraphics.fill();

	// grid: decades and 0 dB
	mgraphics.set_source_rgba(1, 1, 1, 0.07);
	mgraphics.set_line_width(1);
	[100, 1000, 10000].forEach(function (f) {
		if (f > fLo && f < fHi) {
			const x = freqToX(f, a);
			mgraphics.move_to(x, a.t);
			mgraphics.line_to(x, a.b);
		}
	});
	const y0 = dbToY(0, a);
	mgraphics.move_to(a.l, y0);
	mgraphics.line_to(a.r, y0);
	mgraphics.stroke();

	// response curve
	const k = coeffs();
	const N = 128;
	const pts = [];
	for (let i = 0; i <= N; i++) {
		const x = a.l + (i / N) * (a.r - a.l);
		const f = xToFreq(x, a);
		const db = off ? 0 : magDb(Math.min(f, sr * 0.49), k);
		pts.push([x, clamp(dbToY(db, a), a.t, a.b)]);
	}

	mgraphics.move_to(a.l, a.b);
	pts.forEach(function (p) { mgraphics.line_to(p[0], p[1]); });
	mgraphics.line_to(a.r, a.b);
	mgraphics.close_path();
	mgraphics.set_source_rgba(0.35, 0.65, 0.95, off ? 0.06 : 0.22);
	mgraphics.fill();

	mgraphics.move_to(pts[0][0], pts[0][1]);
	for (let i = 1; i < pts.length; i++) mgraphics.line_to(pts[i][0], pts[i][1]);
	mgraphics.set_source_rgba(0.45, 0.75, 1.0, off ? 0.3 : 0.95);
	mgraphics.set_line_width(1.5);
	mgraphics.stroke();

	// control point
	const px = freqToX(clamp(cFreq, fLo, fHi), a);
	const py = (isGainMode() && !dragQ) ? dbToY(clamp(cGain, -gRange, gRange), a) : qToY(cQ, a);
	mgraphics.set_source_rgba(1, 0.8, 0.3, off ? 0.4 : 1);
	mgraphics.ellipse(px - 4, py - 4, 8, 8);
	mgraphics.fill();
}

// ---------- mouse (the only path that updates the dials) ----------

function userChange() {
	sendEngine();
	sendDials();
}

function setFromMouse(x, y, shift) {
	const a = area();
	cFreq = xToFreq(x, a);
	dragQ = !!shift;
	if (isGainMode() && !shift) cGain = yToDb(y, a);
	else cQ = yToQ(y, a);
	userChange();
}

function onclick(x, y, but, cmd, shift, capslock, option, ctrl) {
	setFromMouse(x, y, shift);
}

function ondrag(x, y, but, cmd, shift, capslock, option, ctrl) {
	if (but) setFromMouse(x, y, shift);
	else { dragQ = false; mgraphics.redraw(); }
}

function ondblclick(x, y, but, cmd, shift, capslock, option, ctrl) {
	cFreq = 1000;
	cQ = 0.707;
	cGain = 0;
	userChange();
}

function onresize(w, h) {
	mgraphics.redraw();
}