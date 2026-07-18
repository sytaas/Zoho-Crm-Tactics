// Offscreen document - plays alarm sound, single instance, lightweight
// Chrome ka official tareeka hai background audio ke liye (Manifest V3)

let loopTimer = null;
let audioCtx = null;

function playBeepPattern() {
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const now = audioCtx.currentTime;
  const beeps = [
    { f: 1047, t: 0.00, d: 0.13 },
    { f: 1047, t: 0.18, d: 0.13 },
    { f: 1319, t: 0.42, d: 0.20 },
    { f: 1568, t: 0.68, d: 0.30 },
  ];

  beeps.forEach(({ f, t, d }) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'square';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0, now + t);
    gain.gain.linearRampToValueAtTime(0.9, now + t + 0.01);
    gain.gain.setValueAtTime(0.9, now + t + d - 0.02);
    gain.gain.linearRampToValueAtTime(0, now + t + d);
    osc.start(now + t);
    osc.stop(now + t + d + 0.03);
  });
}

function startLoop() {
  if (loopTimer) return; // already playing, don't double-start
  playBeepPattern();
  loopTimer = setInterval(playBeepPattern, 1800);
}

function stopLoop() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
  if (audioCtx) {
    try { audioCtx.close(); } catch (e) {}
    audioCtx = null;
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'OFFSCREEN_PLAY') startLoop();
  if (msg.type === 'OFFSCREEN_STOP') stopLoop();
});
