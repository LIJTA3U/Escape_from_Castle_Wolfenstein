/** Browser entry: game.js registers the bootstrap function before this module runs. */
function start() {
  const bootstrap = window.bootstrapWolfGame;
  if (typeof bootstrap !== 'function') {
    throw new Error('Game runtime has not registered its bootstrap entry');
  }
  bootstrap();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
