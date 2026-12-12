import { icon } from './art';
import { copy } from './copy';

// 保留原本的 change 事件，三個繪圖模型共用自訂選單而不用改寫資料流程。
const registered = new WeakMap<HTMLSelectElement, HTMLButtonElement>();
const synchronizers = new WeakMap<HTMLSelectElement, () => void>();
function enhanceSelect(select: HTMLSelectElement): void {
  if (registered.has(select)) return;
  select.dataset.custom = 'true'; select.tabIndex = -1;
  const trigger = document.createElement('button'); trigger.type = 'button'; trigger.className = 'select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
  const label = select.getAttribute('aria-label') || select.closest('label')?.querySelector('span')?.textContent || select.title || '選擇';
  const sync = () => {
    const value = select.selectedOptions[0]?.textContent || '選擇';
    if (trigger.querySelector('span')?.textContent === value && trigger.disabled === select.disabled) return;
    trigger.replaceChildren(); const text = document.createElement('span'); text.textContent = select.selectedOptions[0]?.textContent || '選擇';
    trigger.append(text); trigger.insertAdjacentHTML('beforeend', icon('chevron'));
    trigger.setAttribute('aria-label', `${label}：${text.textContent}`); trigger.disabled = select.disabled;
    trigger.dataset.selected = String(!!select.value);
  };
  synchronizers.set(select, sync); registered.set(select, trigger); select.after(trigger); select.addEventListener('change', sync); sync();
  trigger.addEventListener('click', () => {
    const dialog = document.createElement('dialog'); dialog.className = 'select-dialog'; dialog.setAttribute('aria-label', label);
    const list = document.createElement('div'); list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', label); dialog.append(list);
    const options = [...select.options].map((option, index) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'select-option'; button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(option.selected)); button.disabled = option.disabled; button.innerHTML = icon('check');
      const text = document.createElement('span'); text.textContent = option.textContent; button.append(text);
      button.addEventListener('click', () => { select.selectedIndex = index; dialog.close(); select.dispatchEvent(new Event('change', { bubbles: true })); }); list.append(button); return button;
    });
    dialog.addEventListener('keydown', event => {
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault(); const available = options.filter(b => !b.disabled), at = available.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? available.length - 1 : (at + (event.key === 'ArrowDown' ? 1 : -1) + available.length) % available.length;
        available[next]?.focus();
      }
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
    dialog.addEventListener('close', () => { trigger.setAttribute('aria-expanded', 'false'); dialog.remove(); sync(); if (trigger.isConnected) trigger.focus(); else { const replacement = select.id ? document.getElementById(select.id) as HTMLSelectElement | null : document.querySelector<HTMLSelectElement>(`select[data-group="${select.dataset.group}"][data-key="${select.dataset.key}"]`); if (replacement) registered.get(replacement)?.focus(); } });
    // 對話框內的選單必須留在原對話框裡，才能正確還原焦點。
    (select.closest('dialog') || document.body).append(dialog); trigger.setAttribute('aria-expanded', 'true'); dialog.showModal();
    (options.find((_, i) => i === select.selectedIndex && !options[i].disabled) || options.find(b => !b.disabled))?.focus();
  });
  // 被程式還原速度或作品時，也同步顯示值。
  new MutationObserver(sync).observe(select, { childList: true, subtree: true, attributes: true });
}
export function initControls(): void {
  const scan = (root: ParentNode) => root.querySelectorAll<HTMLSelectElement>('select:not([data-custom])').forEach(enhanceSelect);
  scan(document);
  new MutationObserver(records => { for (const r of records) for (const node of r.addedNodes) if (node instanceof HTMLElement) { if (node instanceof HTMLSelectElement) enhanceSelect(node); scan(node); } document.querySelectorAll<HTMLSelectElement>('select[data-custom]').forEach(select => synchronizers.get(select)?.()); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('dragstart', e => e.preventDefault());
  document.addEventListener('click', e => {
    const target = (e.target as Element).closest<HTMLElement>('[data-help],.npc'); if (!target) return;
    const bubble = target.closest('dialog')?.querySelector('.bubble') || target.closest('.companion')?.querySelector('.bubble');
    if (bubble) bubble.textContent = target.dataset.help || copy.chatter[Math.floor(Math.random() * copy.chatter.length)];
    if (target.matches('.npc') && !matchMedia('(prefers-reduced-motion: reduce)').matches) target.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  });
  // 分段按鈕用方向鍵選擇，沿用 click 行為保持模型一致。
  document.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const button = (e.target as Element).closest<HTMLButtonElement>('.mode-switch button,.hole-buttons button,.gears-grid button,.pens button,.s-labs button'); if (!button) return;
    const siblings = [...button.parentElement!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const index = (siblings.indexOf(button) + (e.key === 'ArrowRight' ? 1 : -1) + siblings.length) % siblings.length;
    e.preventDefault(); siblings[index].focus(); siblings[index].click();
  });
}

export function confirmPaper(message: string): Promise<boolean> {
  return new Promise(resolve => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.createElement('dialog'); dialog.className = 'paper-confirm';
    const heading = document.createElement('h2'); heading.id = 'paper-confirm-title'; heading.textContent = message;
    dialog.setAttribute('aria-labelledby', heading.id);
    const actions = document.createElement('div'); actions.className = 'dialog-actions';
    const cancel = document.createElement('button'), accept = document.createElement('button');
    cancel.textContent = '取消'; accept.textContent = '好'; accept.className = 'primary';
    cancel.addEventListener('click', () => dialog.close()); accept.addEventListener('click', () => dialog.close('yes'));
    actions.append(cancel, accept); dialog.append(heading, actions); document.body.append(dialog);
    dialog.addEventListener('close', () => { const accepted = dialog.returnValue === 'yes'; dialog.remove(); previous?.focus(); resolve(accepted); }, { once: true });
    dialog.showModal(); cancel.focus();
  });
}
