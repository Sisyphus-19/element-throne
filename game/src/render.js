// Rendering: title screen, the card table, and win / loss screens.
// Cards are DOM so values stay crisp at thumbnail size; element suits are
// told apart by colour and shape, never by text alone.

import { ELEMENTS, suitSvg } from './cards.js';
import { bannerFor, previewFor } from './rules.js';
import { GAMES_TO_WIN, MULLIGAN_MAX, matchWinner } from './state.js';

const $ = (id) => document.getElementById(id);

function cardHtml(card, opts = {}) {
  const cls = card.kind === 'element' ? card.element : 'special';
  const classes = ['card', cls, opts.extra ?? ''].join(' ');
  const key = opts.key ? `<span class="key">${opts.key}</span>` : '';
  const title = card.kind === 'element'
    ? `${ELEMENTS[card.element].name} · ${card.name}`
    : card.element ? `${card.name} · ${ELEMENTS[card.element].name}` : card.name;
  return `<div class="${classes}" data-uid="${card.uid}" ${opts.index !== undefined ? `data-index="${opts.index}"` : ''}
    role="button" aria-label="${title} ${card.value} 点" title="${card.text ?? title}">
    <span class="num">${card.value}</span>
    <span class="cost" title="费用">${card.value}</span>
    <span class="art">${suitSvg(card)}</span>
    ${key}
    <span class="name">${title}<small>${card.en}</small></span>
  </div>`;
}

/** The warden's hand is open information: element (or special kind) shows,
 *  the value stays hidden, so you can count its counters before ordering. */
function foeCardHtml(card) {
  const cls = card.kind === 'element' ? card.element : 'special';
  const title = card.kind === 'element'
    ? ELEMENTS[card.element].name
    : card.element ? `${card.name} · ${ELEMENTS[card.element].name}` : card.name;
  return `<div class="card foe-open ${cls}" aria-label="守卫者的${title}，点数未知">
    <span class="num">?</span>
    <span class="art">${suitSvg(card)}</span>
    <span class="name">${title}<small>点数未知</small></span>
  </div>`;
}

function pips(won) {
  return Array.from({ length: GAMES_TO_WIN }, (_, i) =>
    `<span class="pip ${i < won ? 'won' : ''}"></span>`).join('');
}

export function renderTitle(match) {
  const ring = ['fire', 'grass', 'water'].map((id, i) => {
    const e = ELEMENTS[id];
    const probe = { kind: 'element', element: id };
    const beats = ['克', '克', '克'][i];
    return `${i ? `<span class="beats">— ${beats} →</span>` : ''}
      <div class="node ${id}">${suitSvg(probe)}${e.name}</div>`;
  }).join('');
  $('title').innerHTML = `
    <div class="crown">♛</div>
    <h1>元素王座</h1>
    <div class="subtitle">ELEMENT THRONE</div>
    <div class="ring">${ring}<span class="beats">— 克 → 火</span></div>
    <p class="tagline">火克草 · 草克水 · 水克火 — <b>克制时点数 ×2</b>，五局三胜登上王座<br>
    每局先换最多 2 张牌，先后手轮流亮牌 — 先手钓鱼、后手算牌；对手元素公开、点数隐藏，数清克制再排顺序</p>
    <div class="diffrow" role="group" aria-label="难度">
      ${[['easy', '简单 EASY'], ['normal', '普通 NORMAL'], ['hard', '困难 HARD']].map(([id, label]) =>
        `<button class="diff ${match.difficulty === id ? 'sel' : ''}" data-diff="${id}">${label}</button>`).join('')}
    </div>
    <button class="bigbtn" id="start-btn">开始对决</button>
    <p class="keys">鼠标点牌出战 · 键盘 <b>1</b>–<b>5</b> 选牌 <b>Enter</b> 确认 · <b>R</b> 确认换牌· <b>M</b> 静音</p>`;
}

export function renderTable(match) {
  const result = match.lastResult;
  const banner = result && match.playedYou
    ? bannerFor(match.playedYou, match.playedFoe, result)
    : '';
  const verdict = !result ? ''
    : result.winner === 'you' ? (result.combo ? '你赢下回合 · 连击 +1 分！' : '你赢下这一回合')
    : result.winner === 'foe' ? (result.combo ? '守卫者连击 +1 分' : '守卫者赢下这一回合')
    : '平局 · 各不得分';
  const x2 = result && (result.myCounter || result.foeCounter) ? '<span class="x2">×2</span>' : '';

  const foeHand = match.handFoe.map((card) => foeCardHtml(card)).join('')
    || '<div class="hint" style="color:#9aa3cf;font-weight:800">守卫者已出完手牌</div>';
  const yourHand = match.handYou.map((card, i) => cardHtml(card, {
    index: i,
    key: (match.phase === 'pick' || match.phase === 'mulligan') ? i + 1 : '',
    extra: `${(match.phase === 'pick' || match.phase === 'mulligan') ? 'playable' : ''} ${i === match.focusIndex && (match.phase === 'pick' || match.phase === 'mulligan') ? 'focused' : ''} ${match.mulliganSel.includes(i) ? 'selected swap' : ''} dealt`,
  })).join('');

  const slotYou = match.playedYou
    ? cardHtml(match.playedYou, { extra: `flip ${result?.winner === 'you' ? 'winner' : result?.winner === 'foe' ? 'loser' : ''}` })
    : '<span class="hint">你的出牌<br>YOUR CARD</span>';
  const slotFoe = match.playedFoe
    ? cardHtml(match.playedFoe, { extra: `flip ${result?.winner === 'foe' ? 'winner' : result?.winner === 'you' ? 'loser' : ''}` })
    : '<span class="hint">守卫者的出牌<br>FOE CARD</span>';

  const history = match.history.map((h) =>
    `<span class="hchip ${h.kind}">${h.label}</span>`).join('');
  const inMulligan = match.phase === 'mulligan';
  const responding = match.phase === 'pick' && match.leader === 'foe' && match.playedFoe;
  const preview = responding ? previewFor(match.handYou[match.focusIndex], match.playedFoe) : '';
  const leadText = inMulligan
    ? `换牌阶段 · 已选 ${match.mulliganSel.length}/${MULLIGAN_MAX} 张`
    : match.phase === 'pick'
      ? (match.leader === 'you' ? '你先手 · 守卫者后手算牌' : '守卫者先手 · 你后手应对')
      : '';

  $('table').innerHTML = `
    <div class="topbar">
      <div class="fighter foe">
        <span class="face">守</span>
        <span class="who">王座守卫者<small>THRONE WARDEN · AI</small></span>
        <span class="pips">${pips(match.gamesFoe)}</span>
      </div>
      <div class="scorebox">
        <div class="games">你 <span>${match.gamesYou} : ${match.gamesFoe}</span> 守卫者</div>
        <div class="meta">五局三胜 · 第 ${match.gameNumber} 局 · 第 ${Math.min(match.roundIndex + 1, 5)}/5 回合</div>
      </div>
      <div class="fighter you">
        <span class="face">王</span>
        <span class="who">挑战者 · 你<small>CHALLENGER · YOU</small></span>
        <span class="pips">${pips(match.gamesYou)}</span>
      </div>
    </div>
    <div class="hand" id="foe-hand">${foeHand}</div>
    <div id="arena">
      <div class="slot">${slotFoe}</div>
      <div id="versus">
        <div id="banner">${result
          ? `<span>${banner} ${x2}</span><span class="sub">${result.myValue} 点 vs ${result.foeValue} 点 — ${verdict}</span>`
          : `<span>${inMulligan ? '换牌阶段' : match.leader === 'you' ? '你先手亮牌' : '守卫者先手亮牌'}</span><span class="sub">${preview || leadText}</span>`}
        </div>
        <div class="roundscore">本局小分&nbsp; 你 <b>${match.pointsYou}</b> : <b>${match.pointsFoe}</b> 守卫者</div>
        <div id="history">${history}</div>
      </div>
      <div class="slot">${slotYou}</div>
    </div>
    <div class="hand" id="your-hand">${yourHand}</div>
    <div class="controls">
      <button class="ctl" id="mulligan-btn" ${inMulligan ? '' : 'disabled'}>确认换牌 R（${match.mulliganSel.length}/${MULLIGAN_MAX}）</button>
      <span id="prompt">${match.message}</span>
      <button class="ctl gold" id="next-btn" ${(match.phase === 'pick' || inMulligan) ? 'disabled' : ''}>${
        match.phase === 'gameover' ? '下一局 →' : match.phase === 'reveal' ? '继续 →' : inMulligan ? '点牌换掉' : '选牌出战'}</button>
    </div>`;
}

export function renderEnd(match) {
  const won = matchWinner(match) === 'you';
  const end = $('end');
  end.className = `screen on ${won ? 'win' : 'lose'}`;
  end.innerHTML = `
    <div class="crest">${won ? '♛' : '♞'}</div>
    <h2>${won ? '登上王座' : '王座易主'}</h2>
    <div class="subtitle">${won ? 'YOU TAKE THE THRONE' : 'THE WARDEN PREVAILS'}</div>
    <div class="final">最终局分&nbsp; 你 <span>${match.gamesYou} : ${match.gamesFoe}</span> 守卫者</div>
    <div style="display:flex;gap:26px;justify-content:center;align-items:center;margin-top:16px">
      <span class="pips">${pips(match.gamesYou)}</span>
      <span style="font-size:19px;font-weight:900;color:#ffd166">火克草 · 草克水 · 水克火 ×2</span>
      <span class="pips">${pips(match.gamesFoe)}</span>
    </div>
    ${match.gameHistory?.length ? `<p class="story">逐局小分 ${match.gameHistory.join(' · ')}</p>` : ''}
    <p class="story">${won
      ? `克制命中 ${match.stats.counters} 次 · 特殊牌 ${match.stats.specials} 张 · 连击 ${match.stats.combos} 次 — 王座是你的了`
      : '守卫者守住了王座。数清他的元素、别咬低牌的钩，再战一场'}</p>
    <button class="bigbtn" id="again-btn">再来一场</button>
    <p class="keys">按 <b>Enter</b> 再来一场 · <b>T</b> 回标题画面</p>`;
}

export function render(match) {
  for (const id of ['title', 'table', 'end']) {
    $(id).classList.toggle('on', match.screen === id);
  }
  if (match.screen === 'title') renderTitle(match);
  if (match.screen === 'table') renderTable(match);
  if (match.screen === 'end') renderEnd(match);
  $('status').textContent = match.message || '';
}
