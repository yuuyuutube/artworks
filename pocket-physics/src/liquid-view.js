export const liquidMarkup=`
<main class="room liquid-room" id="exhibit-room">
  <div class="exhibit-heading"><h1>聲音<br>液體</h1></div>
  <div class="artwork liquid-artwork" id="artwork">
    <canvas id="liquid-canvas" tabindex="0" role="group" aria-label="聲音液體。點按或拖曳液面造波，可同時用兩指；方向鍵移動撥水位置，Enter 造波。" aria-describedby="gesture-hint">用聲音或觸碰在液面上造波。</canvas>
    <div id="liquid-audio-status" class="stage-status" role="status"></div>
    <div class="gesture-hint" id="gesture-hint"><span class="gesture-line"></span><span>撥動液面，或讓聲音落下</span></div>
  </div>
  <aside class="field-panel liquid-panel" aria-label="聲音液體控制">
    <div class="liquid-sources" role="group" aria-label="聲音來源">
      <button id="liquid-mic" aria-label="麥克風" class="liquid-source" aria-pressed="false"><svg><use href="#i-mic"/></svg></button>
      <button id="liquid-bass" aria-label="低音" class="liquid-source" aria-pressed="false"><svg><use href="#i-note"/></svg></button>
      <button id="liquid-melody" aria-label="旋律" class="liquid-source" aria-pressed="false"><svg><use href="#i-notes"/></svg></button>
    </div>
    <div class="liquid-control"><label class="mirror-label" for="liquid-sensitivity"><span>感應</span><output id="liquid-sensitivity-value" aria-live="off">1.0</output></label><input class="range" id="liquid-sensitivity" type="range" min="0.3" max="2" step="0.1" value="1" aria-label="聲音感應強度"></div>
    <div class="liquid-control"><label class="mirror-label" for="liquid-persistence"><span>餘波</span><output id="liquid-persistence-value" aria-live="off">0.60</output></label><input class="range" id="liquid-persistence" type="range" min="0" max="1" step="0.05" value="0.6" aria-label="波紋持續程度"></div>
    <div class="liquid-meter" role="meter" aria-label="聲音強度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="liquid-level"></span></div>
  </aside>
  <div class="transport" role="group" aria-label="液體播放控制">
    <button class="icon-button play-button" id="pause" aria-label="暫停" aria-pressed="false"><svg><use href="#i-pause"/></svg></button><span class="transport-divider" aria-hidden="true"></span>
    <button class="icon-button" id="liquid-mute" aria-label="開啟示範音聲音" aria-pressed="true" title="示範音靜音"><svg><use href="#i-muted"/></svg></button>
    <button class="icon-button reset-button" id="reset" aria-label="重置聲音液體" title="重置（Home）"><svg><use href="#i-reset"/></svg></button>
  </div>
  <div class="quiet-status" id="status" aria-live="polite"></div>
</main><footer class="footer"><span class="footer-rule"><span class="live-dot" id="live-dot"></span><span id="flow-state">等待聲音</span></span></footer>`;
