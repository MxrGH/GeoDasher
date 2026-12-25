// Procedural chiptune: every level gets its own original track from its seed and tempo.
(function () {
  const GD = window.GD;
  let ac, master, timer, step = 0, next = 0, song, startedAt = 0, track = null, wanted = 0;
  const scale = [0, 3, 5, 7, 10, 12, 15, 17];
  const freq = n => 110 * Math.pow(2, n / 12);

  function ctx() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ac = new A(); master = ac.createGain(); master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    master.gain.value = GD.store ? GD.store.data.settings.volume : 0.5;
    return ac;
  }
  function tone(f, t, len, type, vol, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + len + 0.02);
  }
  function schedule() {
    const s16 = 60 / song.bpm / 4;
    while (next < ac.currentTime + 0.15) {
      const i = step % 16, bar = Math.floor(step / 16);
      const root = [0, -4, 3, -2][bar % 4];
      if (i % 4 === 0) tone(150, next, 0.14, 'sine', 0.5, 45);            // kick
      if (i % 8 === 4) tone(900, next, 0.07, 'square', 0.08, 120);        // snare
      if (i % 2 === 1) tone(6000 + (i % 4) * 500, next, 0.025, 'square', 0.025);
      if (i % 2 === 0) tone(freq(root + (i % 4 ? 12 : 0)) / 2, next, s16 * 1.7, 'sawtooth', 0.12);
      const r = (song.seed * 7 + (i * 13) + (bar % 8 >= 4 ? 5 : 0) + (bar % 2) * 3) % 11;
      if (r < 8) tone(freq(root + scale[r] + 12), next, s16 * 0.9, 'square', 0.07);
      next += s16; step++;
    }
  }
  GD.audio = {
    play(level) {
      this.stop();
      const ticket = ++wanted;
      // Use the level's Newgrounds song if this device has it, otherwise the generated track.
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
      song = { bpm: level.bpm || 128, seed: level.seed || 1 };
      step = 0; next = startedAt = ac.currentTime + 0.05;
      timer = setInterval(schedule, 40); schedule();
    },
    stop() { wanted++; clearInterval(timer); timer = null; track?.pause(); track = null; },
    // 0..1 pulse on each beat, used to make the scenery react to the music.
    beat() {
      if (track) return Math.pow(1 - (((track.currentTime * song.bpm) / 60) % 1), 3);
      if (!timer) return 0;
      const b = (Math.max(0, ac.currentTime - startedAt) * song.bpm) / 60;
      return Math.pow(1 - (b % 1), 3);
    },
    sfx(kind) {
      if (!ctx()) return;
      const t = ac.currentTime;
      if (kind === 'die') tone(300, t, 0.3, 'sawtooth', 0.25, 40);
      else if (kind === 'coin') { tone(990, t, 0.09, 'square', 0.15); tone(1480, t + 0.08, 0.18, 'square', 0.15); }
      else if (kind === 'win') [0, 4, 7, 12, 16].forEach((n, i) => tone(440 * Math.pow(2, n / 12), t + i * 0.1, 0.3, 'square', 0.14));
      else tone(660, t, 0.05, 'square', 0.08);
    },
  };
})();
