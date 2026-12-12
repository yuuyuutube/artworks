export const mirrorMarkup = `
<main class="room mirror-room" id="exhibit-room">
  <div class="exhibit-heading"><h1>四維<br>鏡子</h1></div>
  <div class="artwork mirror-artwork" id="artwork">
    <canvas id="mirror-canvas" tabindex="0" role="group" aria-label="四維鏡子。拖曳或按方向鍵旋轉，3D 轉視角，4D 轉內外。" aria-describedby="gesture-hint">角色面向鏡子，鏡中的輪廓隨四維旋轉變形。可用控制面板與方向鍵調整。</canvas>
    <div class="gesture-hint" id="gesture-hint"><span class="gesture-line"></span><span id="mirror-hint">拖曳，看看鏡中的自己</span></div>
  </div>
  <aside class="field-panel mirror-panel" aria-label="四維鏡子控制">
    <div class="dimension-switch" role="radiogroup" aria-label="拖曳旋轉方式"><button id="dimension-3d" role="radio" aria-checked="false" tabindex="-1" aria-label="3D 視角旋轉">3D</button><button id="dimension-4d" role="radio" aria-checked="true" aria-label="4D 內外旋轉">4D</button></div>
    <div class="mirror-control"><label class="mirror-label" for="fourth-angle"><span>內外</span><output id="fourth-angle-value" aria-live="off">23°</output></label><input class="range" id="fourth-angle" type="range" min="-180" max="180" step="1" value="23" aria-label="第四維旋轉角度"></div>
    <div class="mirror-control"><label class="mirror-label" for="mirror-depth"><span>深度</span><output id="mirror-depth-value" aria-live="off">3.60</output></label><input class="range" id="mirror-depth" type="range" min="2.7" max="6" step="0.05" value="3.6" aria-label="第四維投影深度"></div>
  </aside>
  <div class="transport" role="group" aria-label="四維鏡子播放控制">
    <button class="icon-button play-button" id="pause" aria-label="暫停" aria-pressed="false" title="暫停 / 播放（空白鍵）"><svg><use href="#i-pause"/></svg></button>
    <span class="transport-divider" aria-hidden="true"></span>
    <button class="transport-button" id="mirror-flip" aria-label="翻轉" title="沿第四維翻轉（F）"><svg><use href="#i-rotate"/></svg></button>
    <button class="icon-button reset-button" id="reset" aria-label="重置四維鏡子" title="重置（Home）"><svg><use href="#i-reset"/></svg></button>
  </div>
  <div class="quiet-status" id="status" aria-live="polite"></div>
</main>
<footer class="footer"><span class="footer-rule"><span class="live-dot" id="live-dot"></span><span id="flow-state">四維旋轉</span></span></footer>`;
