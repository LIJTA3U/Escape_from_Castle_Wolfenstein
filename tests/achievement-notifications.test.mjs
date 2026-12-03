import test from 'node:test';
import assert from 'node:assert/strict';
import { createAchievementNotificationSystem } from '../js/modules/ui/achievement-notifications.js';

function fakeNode(tagName = 'div') {
  const classes = new Set();
  const node = {
    tagName,
    children: [],
    attributes: {},
    dataset: {},
    className: '',
    textContent: '',
    offsetWidth: 0,
    parentNode: null,
    classList: {
      add: value => classes.add(value),
      remove: value => classes.delete(value),
      contains: value => classes.has(value)
    },
    setAttribute: (key, value) => { node.attributes[key] = value; },
    append(...items) { items.forEach(item => node.appendChild(item)); },
    appendChild(child) { child.parentNode = node; node.children.push(child); return child; },
    remove() {
      if (!node.parentNode) return;
      const index = node.parentNode.children.indexOf(node);
      if (index >= 0) node.parentNode.children.splice(index, 1);
      node.parentNode = null;
    }
  };
  return node;
}

function fakeClock() {
  let serial = 0;
  const timers = new Map();
  return {
    timers,
    windowRef: {
      setTimeout: (callback, delay) => { const id = ++serial; timers.set(id, { callback, delay }); return id; },
      clearTimeout: id => timers.delete(id)
    },
    runNext() {
      const [id, timer] = timers.entries().next().value || [];
      if (id == null) return false;
      timers.delete(id);
      timer.callback();
      return timer.delay;
    }
  };
}

function makeDocument() {
  const root = fakeNode('root');
  root.id = 'achievementToasts';
  const body = fakeNode('body');
  return {
    root,
    body,
    documentRef: {
      body,
      createElement: tag => fakeNode(tag),
      getElementById: id => id === 'achievementToasts' ? root : null
    }
  };
}

test('achievement toast displays one card, queues the next, and suppresses duplicate unlock events', () => {
  const { root, documentRef } = makeDocument();
  const clock = fakeClock();
  const notifications = createAchievementNotificationSystem({ documentRef, windowRef: clock.windowRef, duration: 1000, exitDuration: 100 });
  const first = { id: 'geist_hunter', title: 'ОХОТНИК НА ПРИВИДЕНИЙ', description: 'Впервые уничтожить Geist' };
  const second = { id: 'rocket_cutter', title: 'РАКЕТА НЕ ВЗЛЕТИТ', description: 'Уничтожить установку Totenkopf' };
  assert.equal(notifications.notify(first), true);
  assert.equal(notifications.notify(second), true);
  assert.equal(notifications.notify(first), false);
  assert.equal(root.children.length, 1, 'only the active toast is mounted');
  assert.equal(notifications.queued, 2);
  const active = root.children[0];
  assert.equal(active.classList.contains('is-visible'), true);
  assert.equal(active.children[1].children[1].textContent, first.title);

  assert.equal(clock.runNext(), 1000);
  assert.equal(active.classList.contains('is-visible'), false);
  assert.equal(active.classList.contains('is-leaving'), true);
  assert.equal(clock.runNext(), 100);
  assert.equal(root.children.length, 1, 'next toast becomes active after first exits');
  assert.equal(root.children[0].children[1].children[1].textContent, second.title);
  assert.equal(notifications.notify(second), false);
  notifications.dispose();
  assert.equal(root.children.length, 0);
});

test('notification system safely degrades without a DOM', () => {
  const notifications = createAchievementNotificationSystem({ documentRef: null, windowRef: null });
  assert.equal(notifications.notify({ id: 'anything' }), false);
  assert.equal(notifications.queued, 0);
  notifications.dispose();
});

test('achievement notification stylesheet is non-blocking, responsive and respects reduced motion', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.achievementToasts\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /@media \(max-width:\s*600px\)[\s\S]*?\.achievementToasts/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
