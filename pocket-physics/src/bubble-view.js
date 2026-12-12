export const bubbleMarkup = `
<main class="room bubble-room" id="exhibit-room">
  <div class="exhibit-heading"><h1>不破的<br>泡泡</h1></div>
  <div class="artwork bubble-artwork" id="artwork">
    <canvas id="bubble-canvas" tabindex="0" role="group" aria-label="互動泡泡。拖曳表面拉伸，可同時使用兩指。方向鍵拉伸，放開回彈，Tab 切換其他操作。" aria-describedby="gesture-hint">需要支援 Canvas 才能體驗泡泡。</canvas>
    <div id="bubble-breath-status" class="stage-status" role="status"></div>
    <div class="gesture-hint" id="gesture-hint"><span class="gesture-line"></span><span>拉住表面，放手回彈</span></div>
  </div>
  <aside class="field-panel bubble-panel" aria-label="泡泡控制">
    <div class="breath-control"><button class="inflate-button" id="inflate" aria-label="啟用麥克風吹氣" aria-pressed="false"><svg><use href="#i-mic"/></svg><span>啟用麥克風</span></button><button class="icon-button mic-retry" id="mic-retry" aria-label="重新嘗試麥克風" title="重新嘗試麥克風" hidden><svg><use href="#i-mic"/></svg></button></div>
    <label class="elasticity-label" for="elasticity"><span>彈性</span><output id="elasticity-value">0.60</output></label>
    <input class="range" id="elasticity" type="range" min="0.15" max="1" step="0.05" value="0.6" aria-label="泡泡彈性">
    <button class="float-button add-bubble" id="add-bubble" aria-label="加一顆泡泡"><svg><use href="#i-add-bubble"/></svg></button><output id="bubble-count">3 / 5</output>
  </aside>
  <div class="transport" role="group" aria-label="泡泡播放控制">
    <button class="icon-button play-button" id="pause" aria-label="暫停" aria-pressed="false" title="暫停 / 播放（空白鍵）"><svg><use href="#i-pause"/></svg></button>
    <span class="transport-divider" aria-hidden="true"></span>
    <button class="transport-button" id="relax" aria-label="放鬆泡泡"><svg><use href="#i-release"/></svg></button>
    <button class="icon-button reset-button" id="reset" aria-label="重置泡泡" title="重置（Home）"><svg><use href="#i-reset"/></svg></button>
  </div>
  <div class="quiet-status" id="status" aria-live="polite"></div>
</main>
<footer class="footer"><span class="footer-rule"><span class="live-dot" id="live-dot"></span><span id="flow-state">表面張力</span></span></footer>`;
