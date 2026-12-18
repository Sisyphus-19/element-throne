// Mouse and keyboard input: click a card to play it, or use
// 1-5 to focus, Enter to confirm, R to redraw, M to mute, T for title.

export function bindInput(handlers) {
  document.addEventListener('click', (event) => {
    const card = event.target.closest('#your-hand .card[data-index]');
    if (card) { handlers.play(Number(card.dataset.index)); return; }
    const diff = event.target.closest('[data-diff]');
    if (diff) { handlers.difficulty(diff.dataset.diff); return; }
    if (event.target.closest('#start-btn')) handlers.start();
    else if (event.target.closest('#again-btn')) handlers.start();
    else if (event.target.closest('#next-btn')) handlers.next();
    else if (event.target.closest('#redraw-btn')) handlers.redraw();
  });

  document.addEventListener('mousemove', (event) => {
    const card = event.target.closest('#your-hand .card[data-index]');
    if (card) handlers.focus(Number(card.dataset.index), false);
  });

  document.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '5') handlers.focus(Number(key) - 1, true);
    else if (key === 'arrowleft') handlers.moveFocus(-1);
    else if (key === 'arrowright') handlers.moveFocus(1);
    else if (key === 'enter' || key === ' ') { event.preventDefault(); handlers.confirm(); }
    else if (key === 'r') handlers.redraw();
    else if (key === 'm') handlers.mute();
    else if (key === 't') handlers.title();
  });
}
