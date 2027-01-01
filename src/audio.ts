// All sound is made here with Web Audio: no files to load.
let ac: AudioContext | null = null, out: GainNode, wet: GainNode, pad: GainNode, muted = false
const SCALE = [0, 2, 4, 7, 9], hz = (i: number, root = 261.63) => root * 2 ** ((SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12)
export const sound = {
  get muted() { return muted },
  start() {
    if (ac) { ac.resume(); return }
    try { ac = new AudioContext() } catch { return }
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(comp)
    const len = ac.sampleRate * 2.2, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3 }
    const rv = ac.createConvolver(); rv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.22; wet.connect(rv); rv.connect(out)
    pad = ac.createGain(); pad.gain.value = 0; pad.connect(out); pad.connect(wet); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.connect(pad)
    for (const [f, d] of [[130.8, -4], [196, 3], [261.6, 5], [329.6, -6]]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = d; const g = ac.createGain(); g.gain.value = 0.2; o.connect(g).connect(lp); o.start() }
    this.pad(0.1); this.tune()
  },
  mute(m: boolean) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.05) },
  pad(v: number) { if (ac) pad.gain.setTargetAtTime(v, ac.currentTime, 0.7) },
  note(f: number, t = 0, v = 0.16, d = 0.9, type: OscillatorType = 'sine') {
    if (!ac) return; const at = ac.currentTime + t, g = ac.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + d); g.connect(out); g.connect(wet)
    const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(at); o.stop(at + d); const o2 = ac.createOscillator(), g2 = ac.createGain(); g2.gain.value = 0.22; o2.frequency.value = f * 3.98; o2.connect(g2).connect(g); o2.start(at); o2.stop(at + d * 0.3)
  },
  slide(a: number, b: number, d = 0.18, v = 0.14, type: OscillatorType = 'sine') { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(); o.stop(t + d) },
  hop(k = 1) { this.slide(190 + Math.random() * 40, 110, 0.09, 0.05 * k) },
  jump() { this.slide(210, 520, 0.2, 0.12) }, land() { this.slide(260, 80, 0.16, 0.16) },
  morph() { this.slide(150, 460, 0.26, 0.12, 'triangle'); this.slide(620, 240, 0.34, 0.05) },
  /** each new hand adds the next note, so a long silence slowly becomes a chord */
  hand(i: number) { this.note(hz(i + 3), 0, 0.15, 1.6) },
  tick() { this.note(1400, 0, 0.012, 0.05) }, tap() { this.note(hz(8), 0, 0.08, 0.2) },
  good() { [5, 7, 9, 12].forEach((n, i) => this.note(hz(n), i * 0.07, 0.13, 1.4)) }, flat() { this.note(hz(4), 0, 0.1, 0.5); this.note(hz(4), 0.16, 0.08, 0.5) }, close() { [6, 4, 1].forEach((n, i) => this.note(hz(n, 196), i * 0.12, 0.12, 0.7, 'triangle')) },
  /** far thunder: low noise that rolls away */
  thunder(v = 0.5) { if (!ac) return; const t = ac.currentTime + 0.25, n = ac.sampleRate * 2.6, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let x = 0; for (let i = 0; i < n; i++) { x = x * 0.985 + (Math.random() * 2 - 1) * 0.1; d[i] = x * (1 - i / n) ** 2 * (0.7 + 0.3 * Math.sin(i / 2600)) } const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = v * 2.2; s.connect(f).connect(g).connect(out); s.start(t) },
  say(i: number) { this.note(330 + (i * 47) % 260 + Math.random() * 40, 0, 0.05, 0.08, 'triangle') },
  win() { [0, 2, 4, 5, 7, 9, 10, 12].forEach((n, i) => this.note(hz(n + 3), i * 0.1, 0.15, 2.2)) },
  tune() { // a few slow notes now and then, never a loop
    const play = () => { if (ac && !document.hidden) { let n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < 4; i++) { this.note(hz(n, 261.63), i * 0.42 + Math.random() * 0.04, 0.04, 2.4); n += [-2, -1, 1, 2][Math.floor(Math.random() * 4)] } } setTimeout(play, 5200 + Math.random() * 4200) }; setTimeout(play, 1600)
  },
}
export const buzz = (ms: number) => { try { navigator.vibrate?.(ms) } catch { /* not supported */ } }
