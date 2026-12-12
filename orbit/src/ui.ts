import { GEARS, HOLES, INKS, RINGS } from './catalog';
import { gearMarkup } from './gears';
import { companion, icon } from './art';
import { copy } from './copy';
const tool = (id: string, name: string, label: string, extra = '') => `<button id="${id}" class="icon-button ${id === 'close-export' ? 'dialog-close' : ''}" aria-label="${label}" title="${label}" ${extra}>${icon(name)}</button>`;
export function layout(): string {
  return `<a class="skip-link" href="#draw-button">跳至繪圖操作</a>
  <header class="masthead"><div class="mode-tabs">${tool('enter-play', 'random', '簡易遊玩')}</div><div>${tool('focus-toggle', 'focus', '全螢幕繪圖', 'aria-pressed="false"')}${tool('about-button', 'info', '操作說明')}</div></header>
  <main><h1 class="sr-only">萬花尺</h1><section class="atelier" aria-label="萬花尺工作桌">
    <div class="paper-column"><div class="paper-topline"><div class="paper-actions">${tool('tools-toggle', 'eye', '顯示或隱藏齒輪', 'aria-pressed="true"')}${tool('quick-draw', 'play', '快速開始繪製')}</div></div>
      <div class="paper" id="paper"><canvas id="completed-canvas" aria-hidden="true"></canvas><canvas id="active-canvas" aria-hidden="true"></canvas><svg id="mechanism" viewBox="0 0 760 760" tabindex="0" role="group" aria-label="手動繪圖區，拖曳或用左右方向鍵轉動齒輪" aria-describedby="drawing-hint"></svg></div>
      <div class="drawing-caption"><span id="stroke-count" class="sr-only"></span><div class="progress-track" role="progressbar" aria-label="曲線閉合進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="progress-fill"></span></div><span id="progress-text">00%</span></div>
    </div>
    <aside class="instruments" aria-label="繪圖工具">
      <div class="ring-control"><label for="ring-select">齒圈</label><select id="ring-select" aria-label="固定齒圈">${RINGS.map(n => `<option value="${n}" ${n === 120 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <fieldset class="gear-collection"><legend>齒輪</legend><div class="gears-grid">${GEARS.map((g, i) => `<button class="gear-choice" data-gear="${g.teeth}" aria-label="${g.teeth} 齒齒輪" aria-pressed="${g.teeth === 52}"><svg viewBox="-165 -165 330 330" aria-hidden="true">${gearMarkup(g.teeth, g.color, `choice-${i}`)}</svg><span>${g.teeth}</span></button>`).join('')}</div></fieldset>
      <fieldset class="hole-control"><legend>筆孔</legend><div class="hole-buttons">${HOLES.map((_, i) => `<button data-hole-choice="${i}" aria-label="筆孔 ${i + 1}" aria-pressed="${i === 4}"><span class="hole-dot" style="--hole-size:${5 + i * 1.4}px"></span></button>`).join('')}</div></fieldset>
      <fieldset class="ink-station"><legend>墨色</legend><div class="pens">${INKS.map((ink, i) => `<button class="pen-choice" data-ink="${i}" style="--pen:${ink.color}" aria-label="${ink.name}" title="${ink.name}" aria-pressed="${i === 0}"><span class="pen-object"><span class="pen-tip"></span></span></button>`).join('')}</div><div class="ink-caption"><span id="ink-name"></span><span id="ink-english" hidden></span></div></fieldset>
    </aside>
    <div class="control-strip"><div class="play-control"><button id="draw-button" class="draw-button"><span id="play-icon" aria-hidden="true">${icon('play')}</span><span id="play-label">開始繪製</span></button>${tool('stop-button', 'stop', '結束這一筆')}</div><div class="mode-speed"><div class="mode-switch" role="group" aria-label="繪圖方式"><button data-mode="auto" aria-label="自動繪圖" aria-pressed="true">${icon('play')}</button><button data-mode="manual" aria-label="手動繪圖" aria-pressed="false">${icon('hand')}</button></div><label class="speed-label"><span class="sr-only">速度</span><select id="speed" aria-label="繪圖速度">${[.5, 1, 2, 4, 10, 20].map(n => `<option value="${n}" ${n === 1 ? 'selected' : ''}>${n}×</option>`).join('')}</select></label></div><div class="history-controls">${tool('undo', 'undo', '復原上一筆')}${tool('redo', 'redo', '重做上一筆')}${tool('clear', 'clear', '清空紙張')}</div>${tool('export-button', 'export', '收藏作品')}</div>
    <div class="technical-line" hidden><span id="status-text"></span><span id="geometry-info"></span></div>
    ${companion('drawing-hint', copy.welcome)}
  </section><div class="colophon" hidden><button id="new-paper">換張紙</button></div></main>
  <p class="sr-only" id="announcement" role="status" aria-live="polite"></p><div id="toast" class="toast" aria-hidden="true"></div>
  <dialog id="export-dialog" aria-labelledby="export-title"><form method="dialog">${tool('close-export', 'close', '關閉', '')}</form><h2 id="export-title">收下這朵花？</h2><label class="paper-checkbox"><input id="include-paper" type="checkbox" checked/>保留紙色</label><div class="export-options"><button id="save-png" aria-label="下載 PNG 圖片">PNG</button><button id="save-svg" aria-label="下載 SVG 向量圖">SVG</button></div><div class="share-action">${tool('share-artwork', 'share', '分享作品', 'hidden')}</div></dialog>
  <dialog id="clear-dialog" aria-labelledby="clear-title"><h2 id="clear-title">換一張新紙？</h2><div class="dialog-actions"><button id="cancel-clear">取消</button><button id="confirm-clear" class="primary">好</button></div></dialog>
  `;
}
