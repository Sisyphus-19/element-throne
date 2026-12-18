// Feel and polish: synthesized sound (no audio files, works offline),
// particle bursts on the canvas overlay, and a table shake on big hits.

let audio = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ctx() {
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  }
  if (audio && audio.state === 'suspended') audio.resume();
  return audio;
}

/** One short synthesized note with a soft envelope. */
function tone(freq, start, dur, type = 'triangle', gain = 0.16) {
  const ac = ctx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  amp.gain.setValueAtTime(0, ac.currentTime + start);
  amp.gain.linearRampToValueAtTime(gain, ac.currentTime + start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.05);
}

export const sfx = {
  deal() { tone(520, 0, 0.09, 'sine', 0.08); tone(660, 0.05, 0.09, 'sine', 0.07); },
  play() { tone(340, 0, 0.12, 'triangle', 0.14); tone(510, 0.04, 0.12, 'triangle', 0.1); },
  counter() { tone(740, 0, 0.16, 'square', 0.08); tone(1108, 0.07, 0.22, 'square', 0.08); },
  winRound() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.08, 0.22)); },
  loseRound() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.09, 0.24, 'sine', 0.13)); },
  special() { [880, 1174, 1568].forEach((f, i) => tone(f, i * 0.06, 0.26, 'sine', 0.11)); },
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.42, 'triangle', 0.17)); },
  dirge() { [440, 415, 392, 330].forEach((f, i) => tone(f, i * 0.22, 0.5, 'sine', 0.14)); },
};

/* ---------------- particles ---------------- */

const particles = [];
let raf = null;

function loop(canvas) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.vy += p.gravity; p.life -= 1;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    g.globalAlpha = Math.max(0, p.life / p.maxLife);
    g.fillStyle = p.color;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.spin * p.life * 0.04);
    g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
    g.restore();
  }
  g.globalAlpha = 1;
  raf = particles.length ? requestAnimationFrame(() => loop(canvas)) : null;
}

/** Burst of coloured sparks from a point on the 1280x720 board. */
export function burst(x, y, colors, count = 46, power = 7) {
  const canvas = document.getElementById('fx');
  if (!canvas) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (0.3 + Math.random()) * power;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3.4,
      gravity: 0.24,
      size: 5 + Math.random() * 8,
      color: colors[i % colors.length],
      life: 42 + Math.random() * 34,
      maxLife: 76,
      spin: Math.random() - 0.5,
    });
  }
  if (!raf) raf = requestAnimationFrame(() => loop(canvas));
}

/** Gold confetti rain for the win screen. */
export function confetti() {
  const colors = ['#ffd166', '#ff7a2f', '#3fa9ff', '#43d17c', '#fff3cf'];
  for (let i = 0; i < 5; i++) {
    setTimeout(() => burst(180 + i * 230, 150, colors, 52, 8.5), i * 160);
  }
}

/** A short shake of the whole board when a counter lands. */
export function shakeBoard() {
  const board = document.getElementById('board');
  if (!board || !board.animate) return;
  board.animate(
    [
      { transform: board.style.transform + ' translate(0,0)' },
      { transform: board.style.transform + ' translate(-9px,4px)' },
      { transform: board.style.transform + ' translate(8px,-3px)' },
      { transform: board.style.transform + ' translate(-5px,2px)' },
      { transform: board.style.transform + ' translate(0,0)' },
    ],
    { duration: 320, easing: 'ease-out' },
  );
}
