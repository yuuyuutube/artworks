export const guideArt = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <path fill="var(--blue)" d="M20 94a30 30 0 0 1 60 0z"/>
  <circle fill="#f3e3cf" cx="50" cy="49" r="34"/>
  <path fill="var(--yellow)" d="M17 36c0-19 16-29 32-29 19 0 32 8 35 23L17 40z"/>
  <path fill="var(--yellow)" d="M48 27h42c9 0 9 8 1 10l-40 3z"/>
  <g class="eyes" fill="var(--ink)"><circle cx="44" cy="49" r="2.6"/><circle cx="56" cy="49" r="2.6"/></g>
  <g fill="var(--pink)" opacity=".45"><ellipse cx="33" cy="56" rx="5" ry="3"/><ellipse cx="66" cy="56" rx="5" ry="3"/></g>
  <path class="mouth-closed" d="M47 56q3 4 6 0" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round"/>
  <path class="mouth-open" fill="var(--ink)" d="M46 56h8a4 4 0 0 1-8 0z"/>
</svg>`;

export const exhibitArt = {
  hourglass: `<path fill="var(--blue)" opacity=".22" d="M31 16h52c0 28-24 31-24 47s24 19 24 47H31c0-28 24-31 24-47S31 44 31 16Z"/>
    <path fill="var(--paper)" d="M24 11h52c0 28-24 31-24 47s24 19 24 47H24c0-28 24-31 24-47S24 39 24 11Z"/>
    <path fill="var(--pink)" d="M31 103q3-10 19-16 17 7 19 16z"/><circle fill="var(--pink)" cx="50" cy="70" r="2.5"/>
    <path fill="var(--blue)" d="M22 10h56v6H22zm0 92h56v6H22z"/>`,
  bubble: `<circle fill="var(--blue)" cx="59" cy="48" r="28"/><circle fill="var(--pink)" style="mix-blend-mode:multiply" cx="35" cy="76" r="21"/>
    <circle fill="var(--yellow)" cx="77" cy="90" r="13"/><circle fill="var(--paper)" cx="51" cy="37" r="5"/>`,
  mirror: `<circle fill="var(--pink)" cx="57" cy="64" r="37"/><circle fill="var(--blue)" cx="49" cy="58" r="37"/>
    <circle fill="var(--paper)" cx="49" cy="58" r="31"/><path fill="var(--yellow)" d="m23 50 31-16 22 15-3 30-30 11-17-16zm14 7 2 10 10 8 13-5 1-11-10-8z" fill-rule="evenodd"/>
    <circle fill="var(--blue)" cx="20" cy="94" r="11"/>`,
  liquid: `<ellipse fill="var(--pink)" cx="50" cy="77" rx="38" ry="20"/><ellipse fill="var(--blue)" cx="50" cy="68" rx="38" ry="20"/>
    <ellipse fill="var(--paper)" cx="49" cy="65" rx="23" ry="8"/><ellipse fill="var(--blue)" cx="48" cy="64" rx="18" ry="5"/>
    <circle fill="var(--yellow)" cx="52" cy="41" r="6"/>`
};

export function updateStageStatus(status, message = '') {
  if (status.textContent === message) return;
  status.replaceChildren();
  if (message) {
    const text = document.createElement('span');
    text.textContent = message;
    status.innerHTML = guideArt;
    status.append(text);
  }
}
