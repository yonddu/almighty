// 모든 소리는 파일 없이 WebAudio 로 그 자리에서 만든다.
export function makeAudio() {
  let ac, master, music, slide, wind, verb, noise, drone, land, chord = 0, next = 0, ready = false;
  const A = { music: true, here: null, glide: 0, depth: 0, ctx: () => ac, muffle: () => { } };
  const CH = [[55, 82.4, 110, 164.8, 220, 246.9], [43.65, 87.3, 130.8, 174.6, 220, 329.6], [49, 73.4, 98, 146.8, 196, 293.7], [41.2, 82.4, 123.5, 164.8, 196, 246.9]];
  const g = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; };
  A.build = (ctx, dest) => {
    ac = ctx; const len = ac.sampleRate * 4, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const comp = ac.createDynamicsCompressor(), lid = ac.createBiquadFilter(); lid.type = 'lowpass'; lid.frequency.value = 20000; comp.connect(lid).connect(dest); A.muffle = k => lid.frequency.setTargetAtTime(k ? 420 : 20000, ac.currentTime, k ? .5 : .25); master = g(.9, comp); verb = ac.createConvolver(); verb.buffer = ir; verb.connect(g(.5, master));
    music = g(.34, master); const mv = g(.5, verb); music.connect(mv);
    drone = CH[0].map((f, i) => [-1, 1].map(s => { const o = ac.createOscillator(), fl = ac.createBiquadFilter(), a = g(0, music); o.type = i < 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; o.detune.value = s * (4 + i); fl.type = 'lowpass'; fl.frequency.value = 260 + i * 90; const l = ac.createOscillator(), lg = g(90, fl.frequency); l.frequency.value = .03 + i * .017; l.connect(lg); l.start(); o.connect(fl).connect(a); o.start(); a.gain.value = i < 2 ? .16 : .05; return o; }));
    // 크기를 오르내리는 동안 흐르는 바람. 빠를수록 크고, 작은 곳일수록 높다
    { const n = ac.createBufferSource(); slide = ac.createBiquadFilter(); slide.type = 'bandpass'; slide.Q.value = 1.1; slide.frequency.value = 300; wind = g(0, master); wind.connect(verb); n.buffer = noise; n.loop = true; n.connect(slide).connect(wind); n.start(); }
    // 땅에 섰을 때: 부는 바람, 밤벌레, 물속의 울림
    { const src = (f0, q, type) => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), a = g(0, master); n.buffer = noise; n.loop = true; f.type = type; f.Q.value = q; f.frequency.value = f0; n.connect(f).connect(a); n.start(); return [a, f]; }, lfo = (hz, d, to) => { const o = ac.createOscillator(), a = g(d, to); o.frequency.value = hz; o.connect(a); o.start(); };
      const [air, af] = src(330, .7, 'bandpass'), [sea, sf] = src(170, .4, 'lowpass'), bug = g(0, master); lfo(.11, 150, af.frequency); lfo(.043, 90, af.frequency); lfo(.07, 60, sf.frequency);
      for (const [f, trill, gate, v] of [[4320, 31, .83, .5], [4780, 27, 1.13, .34], [3650, 44, .37, .3]]) { const o = ac.createOscillator(), a = g(.5, bug), b = g(.1, a); o.frequency.value = f; o.connect(b); o.start(); lfo(trill, .5, a.gain); lfo(gate, v, b.gain); }
      land = { wind: [air, .16], sea: [sea, .3], bug: [bug, .02] }; }
    ready = true;
  };
  A.start = () => { if (ready) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = new C(); A.build(c, c.destination); };
  A.update = () => {
    if (!ready) return; const t = ac.currentTime;
    music.gain.setTargetAtTime(A.music ? .34 : 0, t, .4);
    wind.gain.setTargetAtTime(A.music ? Math.min(.2, A.glide * .42) : 0, t, .16); slide.frequency.setTargetAtTime(220 + 900 * A.depth + 1500 * Math.min(1, A.glide), t, .2);
    const E = A.music && A.here; for (const k in land) land[k][0].gain.setTargetAtTime(E ? land[k][1] * (E[k] ?? 0) : 0, t, .7); if (E?.fire > .04 && Math.random() < .16) nz(1800 + Math.random() * 4200, 700, t, .02 + Math.random() * .05, .1 * E.fire * (.3 + Math.random()), 1.6, 'bandpass');
    if (t > next) { next = t + 11; chord = (chord + 1) % 4; drone.forEach((p, i) => p.forEach(o => o.frequency.setTargetAtTime(CH[chord][i], t, 2.2))); if (A.music) for (let i = 0; i < 3; i++) bell(CH[chord][3 + (Math.random() * 3 | 0)] * 2, t + 1.5 + i * 2.4 + Math.random(), .05); }
  };
  const osc = (type, f0, f1, t, d, vol, to = master) => { const o = ac.createOscillator(), a = g(0, to); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + Math.min(.04, d * .2)); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a); o.start(t); o.stop(t + d + .1); return a; };
  const nz = (f0, f1, t, d, vol, q = .7, type = 'lowpass') => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), a = g(0, master); n.buffer = noise; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + Math.min(.05, d * .3)); a.gain.exponentialRampToValueAtTime(.0008, t + d); n.connect(f).connect(a); a.connect(verb); n.start(t, Math.random()); n.stop(t + d + .1); };
  function bell(f, t, v) { [1, 2.01, 3.02, 4.9].forEach((m, i) => osc('sine', f * m, f * m * .999, t, 3.2 / (i + 1), v / (i + 1), verb)); }
  const S = {
    // 크기를 오르내릴 때: 자리를 짚는 소리, 물러나는 소리, 닿는 소리
    aim: t => { osc('sine', 740, 744, t, .5, .07, verb); osc('sine', 1110, 1116, t + .16, .7, .06, verb); }, rise: t => { osc('sine', 620, 414, t, .7, .07, verb); }, reach: t => { osc('sine', 196, 194, t, .8, .12); },
    // 큰 우주: 별에 닿은 빛, 되감기는 시간
    chime: t => { bell([523, 587, 659, 784, 880, 1047][Math.random() * 6 | 0], t, .05); }, rewind: t => { osc('sine', 36, 760, t, 1.55, .3); nz(110, 7000, t, 1.55, .5, 2, 'bandpass'); },
    // 두 블랙홀의 마지막 나선: 도는 빠르기 그대로 높아지다가 뚝 멎는다
    chirp: t => { const n = 72, T = 1.7, F = new Float32Array(n), A2 = new Float32Array(n); for (let i = 0; i < n; i++) { const x = 1 - i / (n - 1) * .9965; F[i] = 44 * Math.pow(x, -.375); A2[i] = .15 * Math.pow(x, -.25) * Math.min(1, i / 8); } A2[n - 1] = 0; for (const k of [1, 2]) { const o = ac.createOscillator(), a = g(0, k > 1 ? verb : master); o.frequency.setValueAtTime(F[0] * k, t); o.frequency.setValueCurveAtTime(F.map(f => f * k), t, T); a.gain.setValueCurveAtTime(A2.map(v => v / k), t, T); o.connect(a); o.start(t); o.stop(t + T + .05); } osc('sine', 130, 26, t + T, 2, .9); nz(1100, 60, t + T, 1.6, .4); },
    storm: t => { nz(240, 3000, t, 2.2, .5, 1.2, 'bandpass'); osc('sine', 62, 30, t, 2, .5); nz(5200, 900, t + .3, 3, .16, .8); }, impact: t => { osc('sine', 118, 30, t, 1.1, .6); nz(3000, 90, t, 1.3, .45); bell(880, t + .08, .04); },
    land: t => { osc('sine', 128, 34, t, .5, .8); nz(2600, 120, t, .55, .32); osc('sine', 392, 384, t + .02, .9, .05, verb); },
    spring: t => { osc('triangle', 90, 620, t, .13, .22); nz(5200, 260, t + .1, .62, .5, 1.3, 'bandpass'); osc('sine', 540, 88, t + .1, .5, .3); }, plop: t => { osc('sine', 240, 940, t, .09, .4); osc('sine', 900, 380, t + .07, .3, .16, verb); nz(1800, 500, t, .22, .12); }, bloop: t => { osc('sine', 330, 760, t, .1, .22); osc('sine', 700, 420, t + .08, .2, .1, verb); }, pluck: t => { [147, 220, 294, 440, 587].forEach((f, i) => { osc('sawtooth', f, f * .998, t + i * .07, 2.2, .06, verb); osc('triangle', f, f * .997, t + i * .07, 1.6, .16); }); },
    boom: t => { nz(2600, 50, t, 3.4, 1.1); osc('sine', 110, 22, t, 2.6, .9); nz(7000, 400, t, .5, .5); }, merge: t => { osc('sine', 48, 96, t, 1.8, .7); nz(900, 90, t, 2, .6); bell(220, t + .2, .12); },
    flick: t => { nz(400, 3800, t, .35, .35, 2, 'bandpass'); osc('sine', 520, 130, t, .4, .22); }, grab: t => osc('sine', 180, 260, t, .3, .12), hole: t => { osc('sawtooth', 70, 24, t, 3.4, .3); nz(1800, 60, t, 3, .6, 3); }, white: t => { nz(200, 6000, t, 2.4, .4, 2, 'bandpass'); bell(440, t + .5, .14); },
    swallow: t => { osc('sine', 400, 20, t, 1.8, .5); nz(3000, 40, t, 1.6, .5); }, warp: t => { osc('sawtooth', 40, 900, t, 2, .16); nz(150, 8000, t, 2.1, .6, 1.4, 'bandpass'); nz(8000, 80, t + 2.1, 2.4, .8); }, worm: t => { osc('sine', 60, 240, t, 3.4, .4); nz(300, 2400, t, 3.4, .5, 4, 'bandpass'); },
    // 떨어질수록 낮아지는 울림과, 점점 느려지는 심장 소리
    fall: t => { osc('sine', 150, 34, t, 7.6, .4); osc('sawtooth', 74, 26, t, 7.6, .1); nz(2400, 90, t, 7.4, .34, 3); [0, .9, 1.9, 3.05, 4.4, 6].forEach(d => { osc('sine', 78, 34, t + d, .34, .75); osc('sine', 66, 30, t + d + .24, .3, .5); }); },
    cross: t => { osc('sine', 62, 18, t, 3.4, 1.1); osc('sine', 1568, 1560, t + .1, 4.2, .035, verb); osc('sine', 2349, 2342, t + .5, 4, .022, verb); },
    burst: t => { osc('sawtooth', 60, 2400, t, .5, .16); nz(200, 9000, t, .45, .7, 1, 'bandpass'); nz(9000, 160, t + .42, 2.6, .9); [523, 784, 1175, 1568].forEach((f, i) => bell(f, t + .42 + i * .05, .1)); },
    gush: t => { nz(260, 5200, t, 1.6, .7, 1.4, 'bandpass'); osc('sine', 40, 190, t, 1.7, .5); nz(5200, 300, t + 1.2, 2.8, .5, 1.2, 'bandpass'); },
    life: t => { [330, 440, 554, 659].forEach((f, i) => bell(f, t + i * .16, .08)); }, answer: t => { [392, 494, 587, 784].forEach((f, i) => bell(f, t + i * .09, .1)); }, tap: t => osc('sine', 660, 520, t, .08, .07), roar: t => { osc('sawtooth', 92, 38, t, 1.7, .5); osc('sawtooth', 131, 52, t, 1.5, .3); nz(700, 120, t, 1.7, .8, 2); }, song: t => { [[150, 420, 0, 1.5], [420, 190, 1.3, 1.9], [230, 330, 2.6, 1.4]].forEach(([a, b, d, l]) => { osc('sine', a, b, t + d, l, .22, verb); osc('sine', a * 2.01, b * 2.01, t + d, l, .06, verb); osc('sine', a, b, t + d, l, .1); }); }, dash: t => nz(300, 2200, t, .6, .4, 1.5, 'bandpass'), crush: t => { osc('sawtooth', 30, 420, t, 2.6, .2); osc('sine', 90, 24, t, 2.7, .7); nz(120, 5000, t, 2.6, .5, 3, 'bandpass'); }, crunch: t => { osc('sawtooth', 28, 700, t, 3.5, .22); osc('sine', 60, 1400, t, 3.5, .3); nz(90, 9000, t, 3.5, .7, 2, 'bandpass'); }, bang: t => { nz(9000, 40, t, 7, 1.5); nz(1200, 30, t, 9, 1.1); osc('sine', 150, 18, t, 5, 1.2); osc('sawtooth', 60, 20, t, 6, .4); [110, 165, 220, 277, 330, 440].forEach((f, i) => bell(f, t + 8 + i * .35, .09)); }, moon: t => { bell(660, t, .12); nz(900, 3000, t, .6, .12, 2, 'bandpass'); },
  };
  A.tone = i => { if (ready && A.music) { bell(165 * Math.pow(2, Math.floor(i / 5) * .5 + [0, 2, 4, 7, 9][i % 5] / 12), ac.currentTime + .02, .12); nz(300 + i * 160, 1600 + i * 500, ac.currentTime + .01, .9, .1, 3, 'bandpass'); } };
  // 무거운 발걸음이 땅을 울리는 소리
  A.thud = v => { if (!ready || !A.music) return; const t = ac.currentTime + .01; osc('sine', 74, 30, t, .3, .62 * v); nz(420, 60, t, .24, .3 * v); };
  A.play = (n, at) => { if (ready && A.music) S[n]?.(at ?? ac.currentTime + .01); };
  return A;
}
