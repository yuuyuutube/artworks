// 圖片先在開啟收藏視窗時準備好；點分享當下直接呼叫系統，保留瀏覽器的使用者啟用權限。
export function mountNativeShare(button: HTMLButtonElement, dialog: HTMLDialogElement, createImage: () => Promise<Blob>, status: (message: string) => void): () => void {
  let file: File | null = null, generation = 0;
  const supported = (): boolean => {
    try { return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([], 'orbit.png', { type: 'image/png' })] }); }
    catch { return false; }
  };
  const prepare = async () => {
    const current = ++generation; file = null;
    button.hidden = !supported(); button.disabled = true;
    if (button.hidden) return;
    button.setAttribute('aria-busy', 'true');
    try {
      const blob = await createImage();
      if (current !== generation || !dialog.open) return;
      file = new File([blob], 'orbit.png', { type: 'image/png' });
      if (!navigator.canShare({ files: [file] })) { file = null; button.hidden = true; return; }
      button.disabled = false;
    } catch { if (current === generation) button.hidden = true; }
    finally { if (current === generation) button.removeAttribute('aria-busy'); }
  };
  button.addEventListener('click', async () => {
    if (!file || button.disabled) return;
    button.disabled = true;
    try { await navigator.share({ files: [file], title: '萬花尺｜ORBIT' }); dialog.close(); }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) status('分享沒有送出，作品還在這裡喔。'); }
    finally { button.disabled = !file; }
  });
  dialog.addEventListener('close', () => { generation++; file = null; button.disabled = true; button.removeAttribute('aria-busy'); });
  return () => { void prepare(); };
}
