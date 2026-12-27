// Original music and sound effects, synthesised live. Each track has an intro, build, drop and break.
(function () {
  const GD = window.GD;
  let ac, master, musicBus, sfxBus, echo, noise, timer, step = 0, next = 0, song, startedAt = 0, track = null, wanted = 0;
  const hz = semi => 55 * Math.pow(2, semi / 12);
  const MINOR = [0, 2, 3, 5, 7, 8, 10];

  function ctx() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ac = new A();
      master = ac.createDynamicsCompressor(); master.connect(ac.destination);
      musicBus = ac.createGain(); sfxBus = ac.createGain(); musicBus.connect(master); sfxBus.connect(master);
      echo = ac.createDelay(1); const fb = ac.createGain(), wet = ac.createGain();
      fb.gain.value = 0.32; wet.gain.value = 0.3; echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(musicBus);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    const s = GD.store?.data.settings || { volume: 0.5, sfx: 0.7 };
    musicBus.gain.value = s.volume; sfxBus.gain.value = s.sfx;
    return ac;
  }
  function voice(bus, t, len, f, o = {}) {
    const osc = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    osc.type = o.type || 'sawtooth'; osc.frequency.setValueAtTime(f, t); osc.detune.value = o.detune || 0;
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + len);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(o.cut || 8000, t);
    if (o.sweep) lp.frequency.exponentialRampToValueAtTime(o.sweep, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol || 0.1, t + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(lp); lp.connect(g); g.connect(bus); if (o.echo) g.connect(echo);
    osc.start(t); osc.stop(t + len + 0.05);
  }
  function hiss(bus, t, len, vol, type, f, slide) {
    const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise; fl.type = type; fl.frequency.setValueAtTime(f, t);
    if (slide) fl.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(fl); fl.connect(g); g.connect(bus); src.start(t, Math.random() * 0.5, len + 0.05);
  }

  // Each level has its own style: instruments, drum pattern, bass rhythm and chords.
  // kick/snare/hat are 16-step patterns; bass lists the steps that play.
  const STYLES = [
    { lead: 'triangle', bass: 'square', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', line: [0, 3, 6, 8, 11, 14], prog: [0, 5, 8, 7], oct: 36 },
    { lead: 'square', bass: 'sawtooth', kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', line: [2, 5, 10, 13], prog: [0, 3, 5, 8], oct: 36 },
    { lead: 'sawtooth', bass: 'sawtooth', kick: 'x.......x.x.....', snare: '........x.......', hat: '....x.......x...', line: [0, 1, 2, 8, 9, 10, 11], prog: [0, 1, 0, 10], oct: 24 },
    { lead: 'sine', bass: 'triangle', kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', line: [0, 6, 10], prog: [0, 10, 8, 10], oct: 48 },
    { lead: 'square', bass: 'square', kick: 'x...x...x...x...', snare: '....x..x....x...', hat: '..x...x...x...xx', line: [2, 3, 6, 7, 10, 11, 14, 15], prog: [0, 8, 3, 10], oct: 36 },
    { lead: 'sawtooth', bass: 'square', kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', line: [0, 2, 4, 6, 8, 10, 12, 14], prog: [0, 5, 3, 7], oct: 36 },
    { lead: 'triangle', bass: 'sawtooth', kick: 'x.........x.....', snare: '....x.......x...', hat: 'x..x..x..x..x..x', line: [0, 3, 6, 9, 12], prog: [0, 7, 8, 5], oct: 36 },
    { lead: 'square', bass: 'sawtooth', kick: 'x..x....x..x....', snare: '....x.......x.x.', hat: '..x...x...x...x.', line: [0, 1, 4, 7, 8, 9, 12, 15], prog: [0, 0, 8, 10], oct: 24 },
    { lead: 'sawtooth', bass: 'sawtooth', kick: 'x..xx..xx..xx..x', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', line: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], prog: [0, 1, 8, 7], oct: 36 },
  ];
  // 16th-note sequencer. Sections are 4 bars: intro, build, drop, drop, break, drop...
  function tick(t, s16) {
    const i = step % 16, bar = Math.floor(step / 16), section = Math.floor(bar / 4);
    const part = section === 0 ? 'intro' : section === 1 ? 'build' : section % 4 === 0 ? 'break' : 'drop';
    const y = song.style, chord = y.prog[bar % 4], drop = part === 'drop';
    const note = deg => chord + MINOR[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
    if (part !== 'break' && y.kick[i] === 'x') { voice(musicBus, t, 0.22, 150, { type: 'sine', slide: 42, vol: 0.55 }); hiss(musicBus, t, 0.02, 0.12, 'highpass', 3000); }
    if (part !== 'intro' && y.snare[i] === 'x') { hiss(musicBus, t, 0.16, 0.2, 'bandpass', 1900); voice(musicBus, t, 0.09, 220, { type: 'triangle', slide: 120, vol: 0.15 }); }
    if (part === 'build' && bar % 4 === 3) hiss(musicBus, t, 0.08, 0.04 + i * 0.01, 'bandpass', 2200);
    if (part !== 'break' && y.hat[i] === 'x') hiss(musicBus, t, i % 4 === 2 ? 0.08 : 0.03, i % 4 === 2 ? 0.1 : 0.05, 'highpass', 8000);
    if (part !== 'intro' && y.line.includes(i)) voice(musicBus, t, s16 * 1.3, hz(chord + (i % 8 === 6 ? 12 : 0)), { type: y.bass, cut: drop ? 1000 : 450, sweep: 130, vol: drop ? 0.22 : 0.12 });
    // Chords duck on the beat, which gives the track its pump.
    if (i % 4 === 2) for (const d of [0, 2, 4]) for (const det of [-9, 9]) voice(musicBus, t, s16 * 2.6, hz(note(d) + 24), { detune: det, cut: drop ? 2600 : 1100, vol: 0.03, attack: 0.03 });
    const hook = song.hook[(i + (bar % 2) * 16) % 32];
    if (hook != null && (drop || part === 'break')) {
      voice(musicBus, t, s16 * 2.2, hz(note(hook) + y.oct), { type: y.lead, cut: 4200, sweep: 900, vol: drop ? 0.08 : 0.055, echo: true });
      if (drop && section % 4 >= 2) voice(musicBus, t, s16 * 1.5, hz(note(hook) + y.oct + 12), { type: 'triangle', vol: 0.03, detune: 6 });
    }
    if (part === 'intro' && i % 2 === 0) voice(musicBus, t, s16 * 1.5, hz(note([0, 2, 4, 7][(i / 2) % 4]) + 36), { type: y.lead === 'sine' ? 'sine' : 'triangle', vol: 0.07, echo: true });
  }
  function schedule() {
    const s16 = 60 / song.bpm / 4;
    while (next < ac.currentTime + 0.15) { tick(next, s16); next += s16; step++; }
  }
  // A two-bar hook generated from the level's seed, so every level has its own tune.
  function compose(seed, bpm, style) {
    let n = seed * 2654435761 >>> 0;
    const rnd = m => { n = (n * 1664525 + 1013904223) >>> 0; return (n >>> 16) % m; };
    const motif = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 || rnd(3) === 0 ? [0, 2, 4, 5, 7, 9][rnd(6)] : null));
    const answer = motif.map((v, i) => (i < 8 ? v : v == null ? null : [4, 2, 1, 0][rnd(4)]));
    return { bpm, style: STYLES[style ?? seed % STYLES.length], hook: motif.concat(answer) };
  }

  const buffers = {};
  function sample(name, vol, fallback) {
    if (buffers[name]) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buffers[name]; g.gain.value = vol; src.connect(g); g.connect(sfxBus); return src.start(); }
    if (buffers[name] === undefined) {
      buffers[name] = null;
      const bytes = Uint8Array.from(atob(GD.SAMPLES[name]), c => c.charCodeAt(0));
      ac.decodeAudioData(bytes.buffer).then(b => { buffers[name] = b; }).catch(() => {});
    }
    fallback();
  }
  const fx = {
    click: t => sample('click', 0.8, () => voice(sfxBus, t, 0.07, 520, { type: 'triangle', slide: 900, vol: 0.2 })),
    hover: t => sample('hover', 0.35, () => voice(sfxBus, t, 0.035, 1300, { type: 'sine', vol: 0.05 })),
    pop: t => { voice(sfxBus, t, 0.12, 220, { type: 'sine', slide: 1100, vol: 0.35 }); hiss(sfxBus, t + 0.05, 0.09, 0.15, 'highpass', 2500); },
    die: t => { hiss(sfxBus, t, 0.45, 0.45, 'lowpass', 5000, 150); voice(sfxBus, t, 0.35, 220, { slide: 35, vol: 0.3, cut: 1500 }); },
    coin: t => [0, 7, 12, 19].forEach((s, i) => voice(sfxBus, t + i * 0.055, 0.25, 880 * Math.pow(2, s / 12), { type: 'triangle', vol: 0.18 })),
    win: t => { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => voice(sfxBus, t + i * 0.09, 0.45, 440 * Math.pow(2, s / 12), { type: 'square', cut: 3000, vol: 0.13 })); hiss(sfxBus, t + 0.6, 0.9, 0.12, 'highpass', 5000); },
    reward: t => [0, 5, 9, 12, 17, 21].forEach((s, i) => voice(sfxBus, t + i * 0.06, 0.35, 523 * Math.pow(2, s / 12), { type: 'triangle', vol: 0.16 })),
    orb: t => voice(sfxBus, t, 0.14, 500, { type: 'sine', slide: 1000, vol: 0.16 }),
    portal: t => { hiss(sfxBus, t, 0.3, 0.14, 'bandpass', 500, 4000); voice(sfxBus, t, 0.3, 200, { type: 'sine', slide: 800, vol: 0.1 }); },
    deny: t => voice(sfxBus, t, 0.2, 180, { type: 'square', slide: 110, vol: 0.14, cut: 900 }),
  };

  GD.audio = {
    play(level) {
      this.stop();
      const ticket = ++wanted;
      if (level.song && GD.songs) {
        GD.songs.url(level.song).then(url => {
          if (ticket !== wanted) return;
          if (!url) return this.synth(level);
          track = new Audio(url); track.volume = GD.store.data.settings.volume; track.loop = true;
          song = { bpm: level.bpm || 128 };
          track.play().catch(() => this.synth(level));
        });
      } else this.synth(level);
    },
    synth(level) {
      if (!ctx()) return;
      song = compose(level.seed || 1, level.bpm || 128, level.style);
      echo.delayTime.value = (60 / song.bpm) * 0.75;
      step = 0; next = startedAt = ac.currentTime + 0.05;
      timer = setInterval(schedule, 40); schedule();
    },
    stop() { wanted++; clearInterval(timer); timer = null; track?.pause(); track = null; if (ac) musicBus.gain.value = 0; if (ac) musicBus.gain.value = GD.store?.data.settings.volume ?? 0.5; },
    beat() {
      if (track) return Math.pow(1 - (((track.currentTime * song.bpm) / 60) % 1), 3);
      if (!timer) return (performance.now() / 500) % 1 < 0.15 ? 0.3 : 0;
      return Math.pow(1 - (((Math.max(0, ac.currentTime - startedAt) * song.bpm) / 60) % 1), 3);
    },
    sfx(kind) { if (ctx()) (fx[kind] || fx.click)(ac.currentTime); },
    // Renders a short preview of a level's track (used to share samples).
    async render(level, seconds) {
      const keep = [ac, master, musicBus, sfxBus, echo, noise, song, step];
      ac = new OfflineAudioContext(1, 44100 * seconds, 44100); master = ac.destination;
      musicBus = ac.createGain(); musicBus.gain.value = 0.6; musicBus.connect(master); echo = ac.createDelay(1); echo.connect(musicBus);
      noise = ac.createBuffer(1, 44100, 44100); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      song = compose(level.seed, level.bpm, level.style); echo.delayTime.value = 45 / song.bpm;
      const s16 = 15 / song.bpm; step = 64; for (let t = 0; t < seconds; t += s16, step++) tick(t, s16);
      const out = await ac.startRendering();
      [ac, master, musicBus, sfxBus, echo, noise, song, step] = keep;
      return Array.from(out.getChannelData(0));
    },
  };
})();
