// Runs in the browser. Synthesises test tracks with OfflineAudioContext and
// draws test images. Exposes window.__synth.
(() => {
  const SR = 44100;
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function noiseBuffer(ctx, sec, seed = 1) {
    const b = ctx.createBuffer(1, Math.ceil(sec * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0), r = rng(seed);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    return b;
  }
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-4, peak * 1e-3), t + attack + decay);
  }
  function kick(ctx, out, t, v = 1) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    env(g, t, 0.9 * v, 0.002, 0.32); o.connect(g).connect(out); o.start(t); o.stop(t + 0.4);
    const n = ctx.createBufferSource(); n.buffer = ctx.__noise; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2000;
    const ng = ctx.createGain(); env(ng, t, 0.25 * v, 0.0005, 0.012); n.connect(hp).connect(ng).connect(out); n.start(t, Math.random() * 5); n.stop(t + 0.03);
  }
  function snare(ctx, out, t, v = 1) {
    const n = ctx.createBufferSource(); n.buffer = ctx.__noise; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.6;
    const g = ctx.createGain(); env(g, t, 0.75 * v, 0.001, 0.17); n.connect(bp).connect(g).connect(out); n.start(t, (t * 7.3) % 5); n.stop(t + 0.25);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const og = ctx.createGain(); env(og, t, 0.4 * v, 0.001, 0.1); o.connect(og).connect(out); o.start(t); o.stop(t + 0.15);
  }
  function hat(ctx, out, t, v = 1) {
    const n = ctx.createBufferSource(); n.buffer = ctx.__noise; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7500;
    const g = ctx.createGain(); env(g, t, 0.22 * v, 0.0008, 0.045); n.connect(hp).connect(g).connect(out); n.start(t, (t * 3.1) % 5); n.stop(t + 0.08);
  }
  function bassNote(ctx, out, t, f, dur, v = 1) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28 * v, t + 0.008); g.gain.setTargetAtTime(0, t + dur * 0.8, 0.04);
    o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.3);
  }
  // slow pad: detuned saws, lowpassed with a slow LFO; long attack/release, no transients
  function padChord(ctx, out, t, dur, freqs, v = 1) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07 * v, t + 3); g.gain.setValueAtTime(0.07 * v, t + dur - 3); g.gain.linearRampToValueAtTime(0, t + dur);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.5;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 500; lfo.connect(lg).connect(lp.frequency); lfo.start(t); lfo.stop(t + dur);
    lp.connect(g).connect(out);
    for (const f of freqs) for (const det of [-7, 0, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur);
    }
  }
  function riser(ctx, out, t, dur, v = 1) {
    const n = ctx.createBufferSource(); n.buffer = ctx.__noise; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.3 * v, t + dur - 0.02); g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(bp).connect(g).connect(out); n.start(t); n.stop(t + dur);
  }
  const CHORDS = [[130.81, 164.81, 196.0, 246.94], [110.0, 130.81, 164.81, 196.0], [87.31, 110.0, 130.81, 164.81], [98.0, 123.47, 146.83, 196.0]];

  async function render(sec, build) {
    const ctx = new OfflineAudioContext(1, Math.ceil(sec * SR), SR);
    ctx.__noise = noiseBuffer(ctx, 6, 7);
    const master = ctx.createGain(); master.connect(ctx.destination);
    const truth = build(ctx, master) || {};
    const buf = await ctx.startRendering();
    return { buf, truth };
  }
  function normalize(buf, peakTarget) {
    const d = buf.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    if (pk > 0) { const k = peakTarget / pk; for (let i = 0; i < d.length; i++) d[i] *= k; }
  }
  function wavB64(buf) {
    const d = buf.getChannelData(0), n = d.length, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
    const u8 = new Uint8Array(ab); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }

  const tracks = {
    async drums120() {
      const { buf, truth } = await render(30, (ctx, out) => {
        const beats = [], kicks = [], snares = [];
        for (let i = 0; ; i++) {
          const t = 0.5 + i * 0.5; if (t > 29.5) break;
          beats.push(t);
          if (i % 2 === 0) { kick(ctx, out, t); kicks.push(t); bassNote(ctx, out, t, [55, 55, 65.4, 49][(i >> 3) % 4], 0.45); }
          else { snare(ctx, out, t); snares.push(t); }
          hat(ctx, out, t, 0.8); hat(ctx, out, t + 0.25, 0.55);
        }
        return { bpm: 120, beats, kicks, snares };
      });
      normalize(buf, 0.89); return { buf, truth };
    },
    async pad() {
      const { buf, truth } = await render(40, (ctx, out) => {
        for (let i = 0; i < 6; i++) padChord(ctx, out, i * 7, 11, CHORDS[i % 4]);
        return { beats: [] };
      });
      normalize(buf, 0.6); return { buf, truth };
    },
    async structure() {
      const { buf, truth } = await render(64, (ctx, out) => {
        const beats = [];
        const sect = [{ s: 0, e: 16, name: 'verse' }, { s: 16, e: 32, name: 'chorus' }, { s: 32, e: 48, name: 'drop' }, { s: 48, e: 64, name: 'breakdown' }];
        for (let i = 0; i < 4; i++) padChord(ctx, out, i * 16 - (i ? 1.5 : 0), 17.5, CHORDS[i], [0.35, 0.9, 0.8, 0.7][i]);
        for (let i = 0; i < 128; i++) {
          const t = i * 0.5, bi = i % 4;
          if (t < 16) { if (bi === 0 || bi === 2) kick(ctx, out, t, 0.22); if (bi === 1 || bi === 3) hat(ctx, out, t, 0.25); if (bi === 0 || bi === 2) beats.push(t); }
          else if (t < 32) {
            beats.push(t);
            if (bi % 2 === 0) kick(ctx, out, t, 0.75); else snare(ctx, out, t, 0.65);
            hat(ctx, out, t, 0.6); hat(ctx, out, t + 0.25, 0.4);
            if (bi % 2 === 0) bassNote(ctx, out, t, [65.4, 55, 43.65, 49][(i >> 3) % 4], 0.45, 0.8);
          } else if (t < 48) {
            beats.push(t);
            kick(ctx, out, t, 1.0); if (bi % 2 === 1) snare(ctx, out, t, 1.0);
            hat(ctx, out, t, 0.85); hat(ctx, out, t + 0.25, 0.7);
            bassNote(ctx, out, t, [65.4, 55, 43.65, 49][(i >> 3) % 4], 0.45, 1.2);
          }
        }
        riser(ctx, out, 29, 3, 0.9);
        return { bpm: 120, beats, sections: sect, boundaries: [16, 32, 48] };
      });
      normalize(buf, 0.92); return { buf, truth };
    },
    async silence() {
      const { buf } = await render(20, () => ({}));
      return { buf, truth: { beats: [] } };
    },
  };

  function paint(w, h, seed, opts = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const r = rng(seed);
    if (!opts.alpha) {
      const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#1b0f2e'); bg.addColorStop(0.5, '#3a1430'); bg.addColorStop(1, '#0e2a3a');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
    }
    const hues = [8, 32, 48, 190, 210, 320, 280, 150];
    for (let i = 0; i < (opts.blobs || 240); i++) {
      const x = r() * w, y = r() * h, rad = (0.02 + r() * r() * 0.16) * Math.max(w, h), hue = hues[Math.floor(r() * hues.length)] + r() * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `hsla(${hue},90%,${55 + r() * 25}%,${0.55 + r() * 0.4})`); gr.addColorStop(0.7, `hsla(${hue + 20},80%,40%,${0.2 * r()})`); gr.addColorStop(1, `hsla(${hue},80%,30%,0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < (opts.strokes || 90); i++) {
      g.strokeStyle = `hsla(${hues[Math.floor(r() * hues.length)]},95%,${60 + r() * 30}%,${0.4 + r() * 0.5})`; g.lineWidth = 1 + r() * 6;
      g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { const nx = x + (r() - 0.5) * w * 0.4, ny = y + (r() - 0.5) * h * 0.4; g.quadraticCurveTo(x + (r() - 0.5) * 200, y + (r() - 0.5) * 200, nx, ny); x = nx; y = ny; }
      g.stroke();
    }
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,${200 + r() * 55},${150 + r() * 100},${r() * 0.7})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    return c.toDataURL('image/png').split(',')[1];
  }
  function pixel(n) {
    const c = document.createElement('canvas'); c.width = n; c.height = n; const g = c.getContext('2d'); const r = rng(5);
    for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) { g.fillStyle = `hsl(${Math.floor(r() * 6) * 60},80%,${40 + r() * 30}%)`; g.fillRect(x, y, 4, 4); }
    return c.toDataURL('image/png').split(',')[1];
  }

  // a fuller groove at any tempo: syncopated kick, backbeat snare, 16th hats
  // (optional swing), bass and a pad underneath — closer to real mixes
  async function loop(bpm, { swing = 0, secs = 24, halfTimeSnare = false } = {}) {
    const beat = 60 / bpm;
    const { buf, truth } = await render(secs, (ctx, out) => {
      const beats = [];
      padChord(ctx, out, 0, secs, CHORDS[1], 0.8);
      for (let i = 0; ; i++) {
        const t = 0.4 + i * beat; if (t > secs - 0.5) break;
        beats.push(t);
        const bar = i % 4;
        if (bar === 0 || bar === 2) kick(ctx, out, t);
        if (bar === 1 && (i >> 2) % 2 === 1) kick(ctx, out, t + beat * 0.5, 0.7);     // syncopated kick
        if (halfTimeSnare ? bar === 2 : bar === 1 || bar === 3) snare(ctx, out, t, 0.8);
        for (let k = 0; k < 4; k++) { const sw = k % 2 ? swing * beat * 0.25 : 0; hat(ctx, out, t + k * beat / 4 + sw, k === 0 ? 0.7 : 0.4); }
        if (bar === 0) bassNote(ctx, out, t, [55, 49, 65.4, 43.65][(i >> 2) % 4], beat * 1.8, 0.9);
      }
      return { bpm, beats };
    });
    normalize(buf, 0.9);
    return { b64: wavB64(buf), truth, duration: buf.duration };
  }

  async function tone(sec, sr) {
    const ctx = new OfflineAudioContext(1, Math.ceil(sec * sr), sr);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 220; g.gain.value = 0.3;
    o.connect(g).connect(ctx.destination); o.start(0);
    const buf = await ctx.startRendering(); return { b64: wavB64(buf) };
  }

  window.__synth = {
    loop, tone,
    async track(name) { const { buf, truth } = await tracks[name](); return { b64: wavB64(buf), truth, duration: buf.duration }; },
    images() { return { 'painterly.png': paint(1600, 1000, 11), 'tall-alpha.png': paint(360, 1400, 23, { alpha: true, blobs: 60, strokes: 30 }), 'tiny.png': pixel(48) }; },
  };
})();
