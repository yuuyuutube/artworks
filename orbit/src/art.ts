// 工具圖示共用同一套筆畫，讓三個模式像同一張桌上的道具。
export function icon(name: string): string {
  const paths: Record<string, string> = {
    back: 'M14 5l-7 7 7 7M7 12h14', close: 'M6 6l12 12M6 18L18 6',
    play: 'M9 5l11 7-11 7Z', pause: 'M8 5v14M16 5v14', stop: 'M6 6h12v12H6Z',
    undo: 'M8 5l-5 5 5 5M3 10h11a6 6 0 010 12', redo: 'M16 5l5 5-5 5m5-5H10a6 6 0 000 12',
    clear: 'M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 10v8m4-8v8',
    share: 'M12 16V3m-5 5 5-5 5 5M7 12H4v9h16v-9h-3',
    export: 'M12 3v13m-5-5l5 5 5-5M4 16v5h16v-5', save: 'M5 3h13l3 3v15H3V3h2Zm2 0v7h10V3M7 21v-7h10v7',
    info: 'M12 11v6M12 7v.1M22 12a10 10 0 11-20 0 10 10 0 0120 0Z',
    gear: 'M9 3h6l1 4 4 1v7l-4 1-1 5H9l-1-5-4-1V8l4-1 1-4ZM15 12a3 3 0 11-6 0 3 3 0 016 0Z',
    lock: 'M6 10h12v11H6ZM8 10V6a4 4 0 018 0v4M12 14v3', unlock: 'M6 10h12v11H6ZM8 10V6a4 4 0 018 0M12 14v3', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 11-6 0 3 3 0 016 0Z',
    focus: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
    random: 'M3 6h3c6 0 6 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 4-2 5-4m3-5c1-2 2-3 4-3h3m-4-4 4 4-4 4',
    paper: 'M5 2h10l5 5v15H5ZM14 2v6h6', grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
    pen: 'M4 20l1-6L16 3l5 5-11 11-6 1ZM14 5l5 5', hand: 'M8 12V5a2 2 0 014 0v6-8a2 2 0 014 0v8-6a2 2 0 014 0v9c0 5-3 8-7 8-3 0-5-2-7-5l-3-5a2 2 0 013-2l2 2Z',
    ink: 'M12 2S4 11 4 15a8 8 0 0016 0c0-4-8-13-8-13Z', motion: 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l3 3m6 6 3 3M6 18l3-3m6-6 3-3',
    layers: 'M2 8l10-5 10 5-10 5L2 8Zm0 5 10 5 10-5M2 18l10 5 10-5',
    check: 'M4 12l5 5L20 6', chevron: 'M6 9l6 6 6-6', next: 'M9 5l7 7-7 7', plus: 'M12 4v16M4 12h16',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(paths[name] || paths.gear).split('|').map(d => `<path d="${d}"/>`).join('')}</svg>`;
}
export const npcArt = `<svg viewBox="0 0 120 150" aria-hidden="true"><ellipse cx="61" cy="143" rx="34" ry="5" fill="#24221f" opacity=".08"/><rect x="27" y="76" width="67" height="61" rx="28" fill="#0078BF"/><rect x="39" y="89" width="43" height="47" rx="2" fill="#fbfaf6"/><rect x="48" y="99" width="25" height="17" rx="2" fill="#FFE800"/><ellipse cx="23" cy="106" rx="10" ry="17" fill="#F3E3CF"/><ellipse cx="98" cy="106" rx="10" ry="17" fill="#F3E3CF"/><rect x="34" y="130" width="18" height="12" rx="5" fill="#24221f"/><rect x="70" y="130" width="18" height="12" rx="5" fill="#24221f"/><ellipse cx="60" cy="60" rx="43" ry="37" fill="#F3E3CF"/><path d="M17 45a43 31 0 0186 0Z" fill="#FF48B0"/><rect x="11" y="40" width="98" height="10" rx="5" fill="#FF48B0"/><path d="M50 16h22l-4 24H47Z" fill="#FFE800" style="mix-blend-mode:multiply"/><g class="npc-eyes" fill="#24221f"><circle cx="49" cy="59" r="2.8"/><circle cx="65" cy="59" r="2.8"/></g><path d="M53 69q5 5 10 0" fill="none" stroke="#24221f" stroke-width="2" stroke-linecap="round"/><ellipse cx="38" cy="68" rx="7" ry="4" fill="#FF48B0" opacity=".35"/><ellipse cx="79" cy="68" rx="7" ry="4" fill="#FF48B0" opacity=".35"/></svg>`;
// 導覽只取帽子與臉，圓框內仍保留角色的辨識特徵。
export const npcPortrait = npcArt.replace('viewBox="0 0 120 150"', 'viewBox="5 4 110 96"');
export function companion(id: string, line: string): string {
  return `<div class="companion"><button class="npc" aria-label="和小墨聊聊">${npcArt}</button><p id="${id}" class="bubble">${line}</p></div>`;
}
