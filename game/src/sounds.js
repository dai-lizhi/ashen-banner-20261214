// Ashen Banner — all sound is synthesized with WebAudio: sword clashes,
// bow twangs, ember whooshes, healing chimes and a low war-drum for the
// enemy phase. No audio files, no network.

let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, filterFreq = 1200, delay = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buffer = a.createBuffer(1, len, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.06); },
  move() { noise(0.12, 0.04, 500); tone(180, 0.1, "sine", 0.03, 120); },
  sword() { noise(0.14, 0.14, 2600); tone(1400, 0.12, "square", 0.03, 500); },
  bow() { tone(900, 0.16, "sawtooth", 0.04, 300); noise(0.1, 0.06, 1800); },
  magic() { tone(320, 0.35, "sine", 0.1, 980); noise(0.3, 0.07, 900); },
  crit() { tone(220, 0.25, "square", 0.12, 60); noise(0.22, 0.16, 3200); },
  miss() { noise(0.16, 0.06, 1400); },
  heal() { tone(523, 0.25, "sine", 0.08); tone(784, 0.35, "sine", 0.08, null, 0.12); },
  death() { tone(300, 0.5, "triangle", 0.12, 55); noise(0.4, 0.08, 400); },
  drum() { tone(82, 0.4, "sine", 0.22, 48); tone(82, 0.4, "sine", 0.18, 48, 0.35); },
  horn() { tone(392, 0.3, "sawtooth", 0.05); tone(523, 0.45, "sawtooth", 0.05, null, 0.18); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, "triangle", 0.1, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "triangle", 0.1, null, i * 0.2)); },
  error() { tone(160, 0.15, "square", 0.05, 120); },
};
