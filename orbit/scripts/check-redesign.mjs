import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('qa/redesign', { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [], report = [];
for (const [name, width, height] of [['desktop',1280,800], ['mobile',375,812]]) {
  const context = await browser.newContext({ viewport:{ width,height }, hasTouch:name==='mobile', reducedMotion:'reduce' });
  const page = await context.newPage(); page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5174'); await page.waitForTimeout(300);
  await page.screenshot({ path:`qa/redesign/${name}-classic.png` });
  report.push({ mode:`${name}-classic`, boxes: await page.locator('.paper,.instruments,.control-strip,.atelier>.companion').evaluateAll(els=>els.map(e=>({class:e.className,box:e.getBoundingClientRect().toJSON()}))) });
  await page.locator('#enter-play').click(); await page.waitForTimeout(250);
  await page.screenshot({path:`qa/redesign/${name}-play.png`});
  await page.locator('#p-back').click(); await page.locator('#enter-studio').click(); await page.waitForTimeout(300);
  await page.screenshot({path:`qa/redesign/${name}-studio.png`});
  await page.locator('[data-lab="geometry"]').click(); await page.waitForTimeout(100);
  await page.screenshot({path:`qa/redesign/${name}-geometry.png`});
  report.push({ mode:`${name}-geometry`, overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth) });
  await context.close();
}
await writeFile('qa/redesign/report.json',JSON.stringify({errors,report},null,2));
console.log(JSON.stringify({errors,report},null,2)); await browser.close();
