import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
for (const viewport of [{ width:1280, height:800 }, { width:375, height:812 }]) {
  test(`paper interface and end-to-end controls at ${viewport.width}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport, hasTouch:viewport.width<600, reducedMotion:'reduce' });
    const page = await context.newPage(); const errors: string[] = []; page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/');
    for (const selector of ['.paper','.instruments','.control-strip','.atelier>.companion']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.y, selector).toBeGreaterThanOrEqual(65); expect(box.y+box.height,selector).toBeLessThanOrEqual(viewport.height);
    }
    await expect(page.locator('select:visible')).toHaveCount(0);
    const ring = page.locator('.ring-control .select-trigger'); await ring.click();
    await expect(page.locator('.select-dialog')).toBeVisible(); await page.keyboard.press('End'); await page.keyboard.press('Enter');
    await expect(page.locator('#ring-select')).toHaveValue('144'); await expect(ring).toBeFocused();
    await ring.click(); await page.keyboard.press('Escape'); await expect(ring).toBeFocused();
    await page.locator('#tools-toggle').click(); await expect(page.locator('#mechanism')).toHaveAttribute('aria-hidden','true'); await page.locator('#tools-toggle').click();
    const gear = page.locator('[data-gear="45"]'); await gear.click(); await expect(gear).toHaveAttribute('aria-pressed','true');
    await gear.press('ArrowRight'); await expect(page.locator('[data-gear="48"]')).toHaveAttribute('aria-pressed','true');
    await page.locator('[data-ink="1"]').click();
    await page.locator('#mechanism').focus(); await page.keyboard.press('Shift+ArrowRight');
    await expect(page.locator('#undo')).toBeEnabled(); await page.locator('#undo').click(); await expect(page.locator('#redo')).toBeEnabled(); await page.locator('#redo').click();
    await page.locator('#draw-button').click(); await page.waitForTimeout(180); await page.locator('#draw-button').click();
    await expect(page.locator('#play-label')).toHaveText('繼續繪製');
    await page.locator('#export-button').click(); await expect(page.locator('#export-dialog')).toBeVisible();
    await page.locator('#include-paper').uncheck(); const pending = page.waitForEvent('download'); await page.locator('#save-svg').click();
    const svg = await readFile((await (await pending).path())!,'utf8'); expect(svg).toContain('<path'); expect(svg).not.toContain('<rect');
    await page.locator('#clear').click(); await page.locator('#cancel-clear').click(); await expect(page.locator('#clear')).toBeFocused();
    await page.locator('#enter-play').click(); await page.locator('#p-auto').click(); await page.waitForTimeout(120); await page.locator('#p-auto').click(); await expect(page.locator('#p-save')).toBeEnabled();
    await page.locator('#p-new').click(); await expect(page.locator('#p-restore')).toBeEnabled(); await page.locator('#p-restore').click(); await expect(page.locator('#p-save')).toBeEnabled(); await page.locator('#p-back').click();
    await page.locator('#enter-studio').click(); await expect(page.locator('.s-artworks article:visible')).toHaveCount(2);
    await page.locator('.s-book-nav').getByLabel('下一頁').click(); await expect(page.locator('.s-book-nav>span')).toHaveText('2 / 9');
    for (const lab of ['geometry','ink','motion','print','compose','discover']) { await page.locator(`[data-lab="${lab}"]`).click(); await expect(page.locator('#s-art>svg')).toBeVisible(); }
    await page.locator('[data-lab="geometry"]').click(); const before = await page.locator('#s-art').innerHTML(); await page.locator('[data-action="family:rose"]').click(); expect(await page.locator('#s-art').innerHTML()).not.toBe(before);
    await page.locator('[data-lab="ink"]').click(); const preset = page.locator('#s-ink-preset + .select-trigger'); await preset.click(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await expect(page.locator('.select-dialog')).toHaveCount(0);
    await page.locator('[data-lab="compose"]').click(); const layers = await page.locator('.s-layer').count(); await page.locator('[data-action="duplicate"]').click(); await expect(page.locator('.s-layer')).toHaveCount(layers+1);
    await page.locator('#back-classic').click(); await page.locator('#focus-toggle').click(); await expect(page.locator('.atelier')).toHaveClass(/is-focused/); await page.locator('#focus-toggle').click(); await expect(page.locator('.atelier')).not.toHaveClass(/is-focused/);
    expect(errors).toEqual([]); await context.close();
  });
}

test('touch drawing, PNG export, custom confirmation and small-screen fit', async ({ browser }) => {
  const context = await browser.newContext({ viewport:{width:375,height:812},hasTouch:true,isMobile:true });
  const page = await context.newPage(); await page.goto('/');
  await page.locator('#clear').tap(); await page.locator('#confirm-clear').tap();
  const box = (await page.locator('#mechanism').boundingBox())!, cx = box.x+box.width/2, cy=box.y+box.height/2, r=box.width*.25;
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy-r}]});
  for(let i=1;i<=20;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+r*Math.sin(i/10),y:cy-r*Math.cos(i/10)}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect(page.locator('#undo')).toBeEnabled(); expect(await page.evaluate(()=>window.getSelection()?.toString())).toBe('');
  await page.locator('#export-button').tap(); const pending=page.waitForEvent('download'); await page.locator('#save-png').tap();
  const bytes=await readFile((await (await pending).path())!); expect(bytes.readUInt32BE(16)).toBe(3200);
  await page.locator('#enter-studio').tap(); await page.locator('#s-save').tap(); await page.locator('[data-action="library"]').tap();
  await page.locator('[data-action^="saved-remove:"]').first().tap(); await expect(page.locator('.paper-confirm')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('.paper-confirm')).toHaveCount(0); await expect(page.locator('.s-saved')).toHaveCount(1);
  await page.locator('[data-action^="saved-remove:"]').first().tap(); await page.locator('.paper-confirm .primary').tap(); await expect(page.locator('.s-saved')).toHaveCount(0);
  await page.keyboard.press('Escape'); await page.locator('#back-classic').tap(); await page.setViewportSize({width:375,height:667});
  const controls=(await page.locator('.control-strip').boundingBox())!; expect(controls.y+controls.height).toBeLessThanOrEqual(667);
  await context.close();
});
