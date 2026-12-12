import { exhibitArt, guideArt } from './art.js';
import { guideLines } from './copy.js';
import { SingingLiquid } from './liquid.js';
import { liquidMarkup } from './liquid-view.js';
import { ReverseHourglass } from './hourglass.js';
import { UnbreakableBubble } from './bubble.js';
import { bubbleMarkup } from './bubble-view.js';
import { FourthDimensionMirror } from './mirror.js';
import { mirrorMarkup } from './mirror-view.js';

const shell = document.querySelector('.app-shell');
const originalRoom = document.querySelector('#exhibit-room'), originalFooter = document.querySelector('.footer');
const notesBody = document.querySelector('.notes-body');
const speech = notesBody.querySelector('.speech span');
const guide = notesBody.querySelector('.guide');
guide.innerHTML = guideArt;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let line = 0;
let guideTimer;
function speak() {
  clearTimeout(guideTimer);
  speech.textContent = guideLines[currentId][line];
  if (!reducedMotion.matches) {
    guide.classList.remove('speaking');
    void guide.offsetWidth;
    guide.classList.add('speaking');
    if (line < guideLines[currentId].length - 1) guideTimer = setTimeout(advanceGuide, 4500);
  }
}
function advanceGuide() {
  line = (line + 1) % guideLines[currentId].length;
  speak();
}
notesBody.querySelectorAll('button').forEach(button => button.addEventListener('click', advanceGuide));
const initialSurface = document.createElement('section');
initialSurface.className = 'exhibit-surface';
shell.append(initialSurface); initialSurface.append(originalRoom, originalFooter);

// One retained surface and independent controller per exhibit. Only the active surface is attached.
const exhibits = new Map([
  ['hourglass', { title: '反重力沙漏', create: root => new ReverseHourglass(root), surface: initialSurface }],
  ['bubble', { title: '不破的泡泡', markup: bubbleMarkup, create: root => new UnbreakableBubble(root) }],
  ['mirror', { title: '四維鏡子', markup: mirrorMarkup, create: root => new FourthDimensionMirror(root) }],
  ['liquid', { title: '聲音液體', markup: liquidMarkup, create: root => new SingingLiquid(root) }]
]);
const cache = new Map();
let current, currentId;
const nextExhibit = id => { const ids=[...exhibits.keys()];return ids[(ids.indexOf(id)+1)%ids.length]; };

function selectExhibit(id, push = false) {
  if (!exhibits.has(id)) id = 'hourglass';
  if (id === currentId) return;
  const config = exhibits.get(id);
  current?.controller.setActive(false); current?.surface.remove();
  if (!cache.has(id)) {
    const surface = config.surface || document.createElement('section');
    surface.className = 'exhibit-surface';
    if (config.markup) surface.innerHTML = config.markup;
    shell.append(surface);
    try {
      const controller = config.create(surface);
      controller.mount(); cache.set(id, { surface, controller });
    } catch (error) {
      const message = document.createElement('p'); message.className = 'canvas-error';
      message.textContent = '目前無法啟動藏品，請更新瀏覽器後重新整理。';
      surface.querySelector('#artwork').append(message); console.error(error); return;
    }
  }
  current = cache.get(id); currentId = id;
  shell.append(current.surface);
  document.documentElement.dataset.exhibit = id;
  document.title = `${config.title}｜POCKET PHYSICS`;
  line = 0;
  document.querySelectorAll('button[data-exhibit]').forEach(entry => {
    if (entry.dataset.exhibit === id) entry.setAttribute('aria-current', 'page'); else entry.removeAttribute('aria-current');
  });
  document.querySelector('#next-exhibit').setAttribute('aria-label', `切換至${exhibits.get(nextExhibit(id)).title}`);
  if (push) history.pushState(null, '', `#${id}`);
  current.controller.setActive(!document.querySelector('dialog[open]'));
}

const book = document.querySelector('#collection-dialog');
const pages = book.querySelector('.collection-pages');
const compactBook = matchMedia('(max-width: 599px)');
const entries = [];
for (const [id, config] of exhibits) {
  const entry = document.createElement('button');
  entry.className = 'exhibit-entry';
  entry.id = id + '-entry';
  entry.dataset.exhibit = id;
  entry.innerHTML = `<span aria-hidden="true"><svg viewBox="0 0 100 120">${exhibitArt[id]}</svg></span><span><strong></strong></span><svg class="entry-check" aria-hidden="true"><use href="#i-check"/></svg>`;
  entry.querySelector('strong').textContent = config.title;
  pages.append(entry);
  entries.push(entry);
}

const back = book.querySelector('[data-back]');
const forward = book.querySelector('[data-forward]');
let page = 0;
const pageSize = () => compactBook.matches ? 1 : 2;
function showPage(next, focus = false) {
  const size = pageSize();
  const max = Math.ceil(entries.length / size) - 1;
  page = Math.max(0, Math.min(next, max));
  entries.forEach((entry, index) => { entry.hidden = Math.floor(index / size) !== page; });
  book.querySelector('#collection-page').textContent = `${page + 1} / ${max + 1}`;
  back.disabled = page === 0;
  forward.disabled = page === max;
  if (focus) entries[page * size].focus({ preventScroll: true });
}
function showCurrentPage() {
  showPage(Math.floor(entries.findIndex(entry => entry.dataset.exhibit === currentId) / pageSize()));
}
compactBook.addEventListener('change', () => { if (book.open) showCurrentPage(); });
back.addEventListener('click', () => showPage(page - 1, true));
forward.addEventListener('click', () => showPage(page + 1, true));
book.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  showPage(page + (event.key === 'ArrowLeft' ? -1 : 1), true);
});
let swipe;
let suppressClick = false;
pages.addEventListener('pointerdown', event => {
  if (event.isPrimary && event.pointerType !== 'mouse') swipe = { x: event.clientX, y: event.clientY };
});
pages.addEventListener('pointercancel', () => { swipe = null; });
pages.addEventListener('pointerup', event => {
  if (!swipe || !event.isPrimary) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
  suppressClick = true;
  showPage(page + (dx < 0 ? 1 : -1));
  setTimeout(() => { suppressClick = false; }, 300);
});
pages.addEventListener('click', event => {
  if (suppressClick && event.detail) event.stopPropagation();
}, true);

initialSurface.remove();
selectExhibit(location.hash.slice(1) || 'hourglass');
window.addEventListener('hashchange', () => selectExhibit(location.hash.slice(1)));
document.querySelector('#next-exhibit').addEventListener('click', () => selectExhibit(nextExhibit(currentId), true));
for (const [triggerId, dialogId] of [['notes-open', 'notes-dialog'], ['collection-open', 'collection-dialog']]) {
  const trigger = document.getElementById(triggerId), dialog = document.getElementById(dialogId);
  trigger.addEventListener('click', () => {
    current?.controller.setActive(false);
    if (dialog === book) showCurrentPage();
    else { line = 0; speak(); }
    dialog.showModal();
    if (dialog === book) entries.find(entry => entry.dataset.exhibit === currentId)?.focus();
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const buttons = [...dialog.querySelectorAll('button:not(:disabled):not([hidden])')];
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { clearTimeout(guideTimer); current?.controller.setActive(true); trigger.focus({ preventScroll: true }); });
}
document.querySelectorAll('.exhibit-entry').forEach(entry => entry.addEventListener('click', () => {
  selectExhibit(entry.dataset.exhibit, true); document.getElementById('collection-dialog').close();
}));
window.addEventListener('pagehide', () => current?.controller.setActive(false));
window.addEventListener('pageshow', () => current?.controller.setActive(!document.querySelector('dialog[open]')));
window.addEventListener('beforeunload', () => { for (const entry of cache.values()) entry.controller.dispose(); }, { once: true });

if (new URLSearchParams(location.search).has('qa') && current) {
  const file = currentId === 'liquid' ? '../dev/liquid-checks.js' : currentId === 'mirror' ? '../dev/mirror-checks.js' : currentId === 'bubble' ? '../dev/bubble-checks.js' : '../dev/browser-checks.js';
  import(file).then(module => module.runBrowserChecks(current.controller, { selectExhibit, cache, getCurrent: () => current }));
}
