// Canvas 和 WebGL 共用同一組油墨，避免不同裝置出現不同展品色調。
export const ink = {
  black: '#24221f',
  paper: '#fbfaf6',
  card: '#f7f4ee',
  skin: '#f3e3cf',
  pink: '#ff48b0',
  blue: '#0078bf',
  yellow: '#ffe800',
  orange: '#ff6b35'
};

export const rgb = color => color.match(/\w\w/g).map(pair => parseInt(pair, 16));
export const glColor = color => `vec3(${rgb(color).map(value => (value / 255).toFixed(4)).join(',')})`;
