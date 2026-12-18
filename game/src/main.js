// Element Throne boot and turn flow.
// Offline static game: no network requests, no external assets.

import { burst, confetti, shakeBoard, sfx, toggleMute } from './effects.js';
import { bindInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import {
  advance, confirmMulligan, matchWinner, newMatch, nextGame, playCard,
  startMatch, toggleMulligan,
} from './state.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
const match = newMatch(seed, 'normal');
let autoTimer = null;

/** Scale the fixed 1280x720 board to fit any desktop window. */
function fitBoard() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  document.getElementById('board').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitBoard);
fitBoard();

function show() {
  render(match);
}

function celebrate(result) {
  if (!result) return;
  if (match.playedYou?.kind !== 'element' || match.playedFoe?.kind !== 'element') sfx.special();
  if (result.myCounter || result.foeCounter) {
    sfx.counter();
    shakeBoard();
    burst(640, 330, ['#ffd166', '#ff7a2f', '#fff3cf'], 58, 8);
  }
  if (result.winner === 'you') {
    sfx.winRound();
    burst(880, 330, ['#ffd166', '#43d17c', '#fff3cf'], 44, 7);
  } else if (result.winner === 'foe') {
    sfx.loseRound();
    burst(400, 330, ['#8f9be0', '#5b2ea6'], 30, 5.5);
  }
}

function afterReveal() {
  clearTimeout(autoTimer);
  const phase = advance(match);
  if (phase === 'matchover') {
    if (matchWinner(match) === 'you') { sfx.fanfare(); confetti(); }
    else sfx.dirge();
  } else if (phase === 'gameover') {
    autoTimer = setTimeout(() => { nextGame(match); sfx.deal(); show(); }, 2100);
  }
  show();
}

const handlers = {
  start() {
    clearTimeout(autoTimer);
    startMatch(match);
    sfx.deal();
    show();
  },
  difficulty(id) {
    match.difficulty = id;
    show();
  },
  title() {
    clearTimeout(autoTimer);
    match.screen = 'title';
    show();
  },
  focus(index, redraw) {
    if (match.screen !== 'table' || (match.phase !== 'pick' && match.phase !== 'mulligan')) return;
    if (index < 0 || index >= match.handYou.length) return;
    if (match.focusIndex !== index) {
      match.focusIndex = index;
      if (redraw) show();
      else {
        document.querySelectorAll('#your-hand .card').forEach((el, i) =>
          el.classList.toggle('focused', i === index));
      }
    }
  },
  moveFocus(delta) {
    handlers.focus(match.focusIndex + delta, true);
  },
  confirm() {
    if (match.screen === 'title' || match.screen === 'end') handlers.start();
    else if (match.phase === 'mulligan') handlers.mulliganConfirm();
    else if (match.phase === 'pick') handlers.play(match.focusIndex);
    else handlers.next();
  },
  toggle(index) {
    if (match.screen !== 'table') return;
    if (match.phase === 'mulligan') {
      if (toggleMulligan(match, index)) { sfx.play(); show(); }
    } else if (match.phase === 'pick') {
      handlers.play(index);
    }
  },
  mulliganConfirm() {
    if (match.screen === 'table' && confirmMulligan(match)) {
      sfx.deal();
      show();
    }
  },
  play(index) {
    if (match.screen !== 'table' || match.phase !== 'pick') return;
    sfx.play();
    const result = playCard(match, index);
    if (!result) return;
    match.message = result.winner === 'you'
      ? '漂亮！点「继续」打下一回合'
      : result.winner === 'foe'
        ? '这一回合被守卫者拿下 — 点「继续」'
        : '平局 — 点「继续」';
    show();
    celebrate(result);
    // Auto-advance after a beat so the duel reads without extra clicks;
    // clicking 继续 / Enter moves on immediately.
    clearTimeout(autoTimer);
    autoTimer = setTimeout(afterReveal, 2400);
  },
  next() {
    if (match.phase === 'reveal') afterReveal();
    else if (match.phase === 'gameover') {
      clearTimeout(autoTimer);
      nextGame(match);
      sfx.deal();
      show();
    }
  },
  redraw() {
    handlers.mulliganConfirm();
  },
  mute() {
    match.message = toggleMute() ? '已静音（M 恢复）' : '声音已开';
    show();
  },
};

bindInput(handlers);

if (params.has('shot')) {
  document.body.classList.add('no-anim');
  stageShot(params.get('shot'), match);
  show();
} else {
  show();
}
