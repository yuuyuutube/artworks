import { icon, npcPortrait } from './art';
import { tourSteps } from './copy';
import './tour.css';

// 聚光框依真實元素的位置計算，不複製 UI，縮放或重新排版後仍對準同一個操作。
export function mountTour(trigger: HTMLButtonElement, pause: () => void): void {
  let dialog: HTMLDialogElement | null = null;
  trigger.addEventListener('click', () => {
    if (dialog) return;
    pause();
    const previous = document.activeElement as HTMLElement | null;
    dialog = document.createElement('dialog');
    const overlay = dialog;
    overlay.className = 'ui-tour'; overlay.setAttribute('aria-label', '操作導覽');
    overlay.innerHTML = `<div class="tour-highlight" aria-hidden="true"></div><button class="tour-close icon-button" aria-label="結束導覽">${icon('close')}</button><div class="tour-caption"><div class="tour-npc" aria-hidden="true">${npcPortrait}</div><div class="tour-copy"><p class="tour-line" role="status" aria-live="polite"></p><nav class="tour-navigation" aria-label="導覽步驟"><button class="tour-prev icon-button" aria-label="上一步">${icon('back')}</button><span class="tour-count"></span><button class="tour-next icon-button" aria-label="下一步">${icon('next')}</button></nav></div></div>`;
    const highlight = overlay.querySelector<HTMLElement>('.tour-highlight')!;
    const caption = overlay.querySelector<HTMLElement>('.tour-caption')!;
    const line = overlay.querySelector<HTMLElement>('.tour-line')!;
    const count = overlay.querySelector<HTMLElement>('.tour-count')!;
    const back = overlay.querySelector<HTMLButtonElement>('.tour-prev')!;
    const next = overlay.querySelector<HTMLButtonElement>('.tour-next')!;
    let step = 0, frame = 0;
    const place = () => {
      const target = document.querySelector<HTMLElement>(tourSteps[step].target);
      if (!target || !target.getClientRects().length) { overlay.close(); return; }
      const r = target.getBoundingClientRect(), margin = 6;
      const left = Math.max(8, r.left - margin), top = Math.max(8, r.top - margin);
      const right = Math.min(innerWidth - 8, r.right + margin), bottom = Math.min(innerHeight - 8, r.bottom + margin);
      Object.assign(highlight.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      const w = caption.offsetWidth, h = caption.offsetHeight, gap = 22;
      let x = (left + right - w) / 2, y = bottom + gap;
      // 桌面先找左右留白，手機則放在目標上／下方，避免台詞蓋住被介紹的操作。
      if (innerWidth - right >= w + gap + 16) { x = right + gap; y = (top + bottom - h) / 2; }
      else if (left >= w + gap + 16) { x = left - w - gap; y = (top + bottom - h) / 2; }
      else if (innerHeight - bottom - gap < h + 16) y = top - h - gap;
      Object.assign(caption.style, {
        left: `${Math.max(16, Math.min(innerWidth - w - 16, x))}px`,
        top: `${Math.max(72, Math.min(innerHeight - h - 16, y))}px`,
      });
      overlay.dataset.target = tourSteps[step].target;
      overlay.dataset.step = String(step + 1);
    };
    const render = () => {
      line.textContent = tourSteps[step].line; count.textContent = `${step + 1} / ${tourSteps.length}`;
      back.disabled = step === 0; next.setAttribute('aria-label', step === tourSteps.length - 1 ? '完成導覽' : '下一步');
      next.innerHTML = icon(step === tourSteps.length - 1 ? 'check' : 'next');
      place();
    };
    const advance = () => { if (step === tourSteps.length - 1) overlay.close(); else { step++; render(); } };
    const retreat = () => { if (step > 0) { step--; render(); if (back.disabled) next.focus({ preventScroll: true }); } };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };
    next.addEventListener('click', advance); back.addEventListener('click', retreat);
    overlay.querySelector('.tour-close')!.addEventListener('click', () => overlay.close());
    overlay.addEventListener('keydown', event => {
      if (event.key === 'Tab') {
        const controls = [...overlay.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
        const first = controls[0], last = controls.at(-1)!;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        return;
      }
      if (event.key === 'ArrowRight' || (event.key === 'Enter' && event.target === overlay)) { event.preventDefault(); advance(); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); retreat(); }
    });
    const observer = new ResizeObserver(schedule);
    for (const { target } of tourSteps) { const element = document.querySelector(target); if (element) observer.observe(element); }
    window.addEventListener('resize', schedule); window.visualViewport?.addEventListener('resize', schedule);
    overlay.addEventListener('close', () => {
      observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); window.visualViewport?.removeEventListener('resize', schedule);
      overlay.remove(); dialog = null; previous?.focus({ preventScroll: true });
    }, { once: true });
    document.body.append(overlay); overlay.showModal(); render(); next.focus({ preventScroll: true });
  });
}
