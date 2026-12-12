import { toothPath, MODULE, type Geometry, radii } from './geometry';
import { HOLES } from './catalog';
export function gearMarkup(teeth: number, color: string, _id: string, interactive = false, selected = 4): string {
  const r = teeth * MODULE / 2;
  return `<path d="${toothPath(teeth, r)}" fill="${color}" fill-opacity=".26"/>
  <circle r="${r * .12}" fill="#fbfaf6"/>
  ${HOLES.map((hole, i) => `<g ${interactive ? `data-hole="${i}" class="gear-hole"` : ''}>
    <circle cx="${r * hole}" r="${interactive ? 8 : 4}" fill="${i === selected ? '#f9f8ef' : '#f7f6ee'}" fill-opacity=".82" stroke="${color}" stroke-width="1"/>
    ${interactive ? `<circle cx="${r * hole}" r="13" fill="transparent"/><text x="${r * hole}" y="-14" text-anchor="middle" font-family="monospace" font-size="9" fill="#36565b">${i + 1}</text>` : ''}
  </g>`).join('')}`;
}
export function ringMarkup(g: Geometry): string {
  const { R } = radii(g), outer = R + 30;
  const outerPath = `M${outer},0 A${outer},${outer} 0 1 0 ${-outer},0 A${outer},${outer} 0 1 0 ${outer},0Z`;
  return `<path d="${outerPath} ${toothPath(g.ring, R, true)}" fill-rule="evenodd" fill="#0078BF" fill-opacity=".15"/>
    ${Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI / 6, inner = R + 14, out = R + 22;
      return `<path d="M${inner * Math.cos(a)} ${inner * Math.sin(a)}L${out * Math.cos(a)} ${out * Math.sin(a)}" stroke="#0078BF" stroke-opacity=".4" stroke-width="1.2"/>`;
    }).join('')}`;
}
