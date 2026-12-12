export const copy = {
  welcome: '挑一枚齒輪，讓我幫你轉～',
  play: '在紙上轉一圈，花就長出來啦！',
  studio: '這裡的墨水，不用等它乾喔。',
  chatter: ['我有把每個齒輪擦乾淨喔。', '今天的工作：認真轉圈！', '花瓣好多，我數到忘記了。', '不急，這張桌子借你慢慢玩～'],
};

export const tourSteps = [
  { target: '#paper', line: '在紙上拖著轉圈，花就長出來啦！' },
  { target: '.ring-control .select-trigger', line: '這個齒圈，決定花能長多大喔。' },
  { target: '.gears-grid', line: '換一枚齒輪，就換一種花樣～' },
  { target: '.hole-buttons', line: '筆孔換個位置，花瓣也會變喔。' },
  { target: '.pens', line: '左右滑筆架，挑一支墨水吧！' },
  { target: '#draw-button', line: '按這裡我幫你轉，再按就暫停～' },
  { target: '.mode-speed', line: '手動、自動，還有快慢都在這。' },
  { target: '.history-controls', line: '這裡能復原、重做，或換張新紙。' },
  { target: '#export-button', line: '花畫好了，就從這裡帶走吧！' },
] as const;
