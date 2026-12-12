import { test, expect } from '@playwright/test';

test('native sharing is hidden without image-file sharing support', async ({ page }) => {
  for (const mode of ['missing', 'text-only']) {
    await page.addInitScript(mode => {
      Object.defineProperty(navigator, 'share', { configurable:true, value: mode === 'missing' ? undefined : async () => {} });
      Object.defineProperty(navigator, 'canShare', { configurable:true, value: () => false });
    }, mode);
    await page.goto('/'); await page.locator('#export-button').click();
    await expect(page.locator('#share-artwork')).toBeHidden(); await expect(page.locator('#save-png')).toBeVisible();
  }
});

for (const viewport of [{width:1280,height:800},{width:375,height:812}]) {
  test(`shares the prepared PNG and handles cancellation at ${viewport.width}px`, async ({ browser }) => {
    const context = await browser.newContext({viewport,hasTouch:viewport.width<600});
    await context.addInitScript(() => {
      const state = { calls:0, alpha:0, width:0, height:0, name:'', type:'', activation:false, mode:'cancel' };
      Object.assign(window, { shareTest: state });
      Object.defineProperty(navigator, 'canShare', { configurable:true, value: (data:ShareData) => !!data.files?.length && data.files.every(f => f.type==='image/png') });
      Object.defineProperty(navigator, 'share', { configurable:true, value: async (data:ShareData) => {
        state.calls++; state.activation = navigator.userActivation.isActive;
        const file=data.files![0]; state.name=file.name; state.type=file.type;
        const image=await createImageBitmap(file), canvas=document.createElement('canvas'); canvas.width=image.width; canvas.height=image.height;
        const c=canvas.getContext('2d')!; c.drawImage(image,0,0); state.alpha=c.getImageData(0,0,1,1).data[3]; state.width=image.width; state.height=image.height; image.close();
        if(state.mode==='cancel') throw new DOMException('Cancelled','AbortError');
        if(state.mode==='fail') throw new DOMException('Denied','NotAllowedError');
      } });
    });
    const page=await context.newPage(); await page.goto('/'); await page.locator('#export-button').click();
    const share=page.locator('#share-artwork'); await expect(share).toBeVisible(); await expect(share).toBeEnabled();
    await page.screenshot({path:`qa/redesign/${viewport.width}-share.png`});
    await share.click(); await expect(share).toBeEnabled(); await expect(page.locator('#export-dialog')).toBeVisible();
    expect(await page.evaluate(()=> (window as unknown as {shareTest:unknown}).shareTest)).toMatchObject({calls:1,alpha:255,width:3200,height:3200,name:'orbit.png',type:'image/png',activation:true});
    await expect(page.locator('#toast')).not.toHaveClass(/visible/);
    await page.locator('#include-paper').uncheck(); await expect(share).toBeEnabled();
    await page.evaluate(()=>{ (window as unknown as {shareTest:{mode:string}}).shareTest.mode='fail'; });
    await share.click(); await expect(page.locator('#toast')).toHaveClass(/visible/); await expect(share).toBeEnabled();
    await page.evaluate(()=>{ (window as unknown as {shareTest:{mode:string}}).shareTest.mode='success'; });
    await share.click(); await expect(page.locator('#export-dialog')).not.toBeVisible();
    expect(await page.evaluate(()=> (window as unknown as {shareTest:unknown}).shareTest)).toMatchObject({calls:3,alpha:0,activation:true});
    await context.close();
  });
}
