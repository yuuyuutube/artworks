import { INKS } from '../catalog';
// 保留舊色號，讓暫存作品可接續；新油墨共用色票，隨紙色篩掉過淡的筆跡。
export const PLAY_INKS = ['#0078BF', '#FF48B0', '#24221f', '#0078BF', '#24221f', '#24221f', '#0078BF', '#FF48B0', ...INKS.slice(4).map(ink => ink.color)] as const;
export const GEAR_MATERIALS = ['#0078BF', '#FF48B0', '#FFE800', '#0078BF', '#FFE800'] as const;
export const PAPERS = [
  { name: '奶油白', english: 'CREAM', color: '#fbfaf6', preferred: [0, 1, 2, 3], secondary: [4, 5, 6, 7] },
  { name: '檸檬黃', english: 'LEMON', color: '#f7f4ee', preferred: [1, 3, 6, 7], secondary: [0, 2, 5] },
  { name: '蜜桃粉', english: 'PEACH', color: '#fbfaf6', preferred: [1, 2, 5, 7], secondary: [0, 3, 6] },
  { name: '薄荷綠', english: 'MINT', color: '#f7f4ee', preferred: [0, 3, 5, 6], secondary: [1, 2, 4] },
  { name: '晴空藍', english: 'SKY', color: '#fbfaf6', preferred: [0, 3, 4, 6], secondary: [1, 2, 5] },
  { name: '薰衣紫', english: 'LILAC', color: '#f7f4ee', preferred: [0, 2, 4, 7], secondary: [1, 3, 5] },
] as const;
const luminance = (hex: string) => {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
};
export function contrast(a: string, b: string): number { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
export function compatibleInks(paper: number): number[] {
  const p = PAPERS[paper];
  return [...p.preferred, ...p.secondary, ...PLAY_INKS.map((_, i) => i).slice(8)].filter(i => contrast(p.color, PLAY_INKS[i]) >= 4);
}
