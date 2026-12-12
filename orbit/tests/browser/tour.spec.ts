import { test, expect } from '@playwright/test';
for (const viewport of [{width:1280,height:800},{width:375,height:812}]) {
  test(`real UI spotlight, keyboard, focus and resize at ${viewport.width}px`, async ({browser}) => {
    const context=await browser.newContext({viewport,hasTouch:viewport.width<600,reducedMotion:'reduce'});
    const page=await context.newPage(), errors: string[]=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/'); await page.locator('#draw-button').click(); await page.locator('#about-button').click();
    const tour=page.locator('.ui-tour'); await expect(tour).toBeVisible(); await expect(page.locator('#play-label')).toHaveText('繼續繪製');
    await expect(page.locator('#about-dialog')).toHaveCount(0);
    for(let step=1;step<=9;step++) {
      await expect(tour).toHaveAttribute('data-step',String(step));
      const selector=await tour.getAttribute('data-target'); const target=(await page.locator(selector!).boundingBox())!, light=(await page.locator('.tour-highlight').boundingBox())!, caption=(await page.locator('.tour-caption').boundingBox())!;
      expect(light.x).toBeLessThanOrEqual(target.x); expect(light.y).toBeLessThanOrEqual(target.y); expect(light.x+light.width).toBeGreaterThanOrEqual(target.x+target.width-1); expect(light.y+light.height).toBeGreaterThanOrEqual(target.y+target.height-1);
      expect(caption.x).toBeGreaterThanOrEqual(0); expect(caption.y).toBeGreaterThanOrEqual(0); expect(caption.x+caption.width).toBeLessThanOrEqual(viewport.width); expect(caption.y+caption.height).toBeLessThanOrEqual(viewport.height);
      const overlap=Math.max(0,Math.min(light.x+light.width,caption.x+caption.width)-Math.max(light.x,caption.x))*Math.max(0,Math.min(light.y+light.height,caption.y+caption.height)-Math.max(light.y,caption.y)); expect(overlap).toBe(0);
      if(step===1||step===4||step===9) await page.screenshot({path:`qa/redesign/${viewport.width}-tour-${step}.png`});
      if(step===2){ await page.keyboard.press('ArrowLeft'); await expect(tour).toHaveAttribute('data-step','1'); await page.keyboard.press('ArrowRight'); }
      await page.keyboard.press('Tab'); expect(await page.evaluate(()=>!!document.activeElement?.closest('.ui-tour'))).toBe(true);
      await page.locator('.tour-next').click();
    }
    await expect(tour).toHaveCount(0); await expect(page.locator('#about-button')).toBeFocused();
    await page.locator('#about-button').click(); await page.setViewportSize({width:viewport.width,height:viewport.height-100}); await page.waitForTimeout(100);
    const target=(await page.locator('#paper').boundingBox())!, light=(await page.locator('.tour-highlight').boundingBox())!; expect(light.y).toBeLessThanOrEqual(target.y+1);
    await page.keyboard.press('Escape'); await expect(tour).toHaveCount(0); await expect(page.locator('#about-button')).toBeFocused();
    for(const [i,name,color] of [[5,'螢光綠','#00D98B'],[6,'螢光紫','#AD46FF'],[7,'螢光紅','#FF405E']] as const) { const pen=page.locator(`[data-ink="${i}"]`); await pen.scrollIntoViewIfNeeded(); await pen.click(); await expect(pen).toHaveAttribute('aria-label',name); expect(await pen.getAttribute('style')).toContain(color); }
    expect(errors).toEqual([]); await context.close();
  });
}
