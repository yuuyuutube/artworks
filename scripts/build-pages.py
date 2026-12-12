#!/usr/bin/env python3
"""發布靜態作品與已建置的 Vite 成品，保留跨展覽相對路徑。"""
from pathlib import Path
import subprocess,shutil,json,re,html,os
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'.pages-release'
PROJECTS=['classroom-toy','evolution','interval','magazine','magazine2','orbit','p5-demos','p5-demos2','rhythm','shader-demos','shader-demos2','showroom','sound','twister-toy','visualizer','motion-graphics-astra','motion-graphics','pocket-physics']
EXCLUDE={'.github','dev','docs','tests','scripts','tools','review','_qa','qa','process','screenshots','experiments','reusable','templates','prototype','.openai'}
EXTS={'.html','.js','.mjs','.css','.json','.svg','.png','.jpg','.jpeg','.webp','.gif','.ico','.woff','.woff2','.ttf','.otf','.glsl','.vert','.frag','.mp3','.ogg','.wav','.webm','.mp4','.mid','.txt'}
TEXT={'.html','.js','.mjs','.css','.json','.svg','.txt','.md'}
if OUT.exists():shutil.rmtree(OUT)
OUT.mkdir()
def rewrite(s):
 for account in ['ml-yoyohuang','yuuyuutube']:
  s=s.replace(f'https://{account}.github.io/artworks/', 'https://yuuyuutube.github.io/pages/artworks/')
  for n in ['motion-graphics-astra','motion-graphics','pocket-physics']:
   s=s.replace(f'https://{account}.github.io/tools/{n}/',f'https://yuuyuutube.github.io/pages/artworks/{n}/')
 # 處理原站的絕對站內路徑，但不改已經是 /pages/artworks/ 的新網址。
 s=re.sub(r'(?<=[\"\'`(=])/artworks/', '/pages/artworks/', s)
 return s
copied=[];excluded=[]
def copy(p,rel):
 q=OUT/rel;q.parent.mkdir(parents=True,exist_ok=True)
 if p.suffix in TEXT:
  try:q.write_text(rewrite(p.read_text()))
  except UnicodeDecodeError:shutil.copy2(p,q)
 else:shutil.copy2(p,q)
 copied.append(str(rel))
files=subprocess.check_output(['git','ls-files'],cwd=ROOT,text=True).splitlines()
for f in files:
 rel=Path(f)
 if not rel.parts or rel.parts[0] not in PROJECTS:continue
 p=ROOT/rel
 if rel.parts[0] in ['evolution','orbit']:continue
 if str(rel).startswith('sound/vol1/hybrid/') or any(x in EXCLUDE for x in rel.parts[1:-1]) or p.suffix not in EXTS and 'LICENSE' not in p.name.upper():
  excluded.append(f);continue
 if p.is_file():copy(p,rel)
for n in ['evolution','orbit']:
 dist=ROOT/n/'dist'
 if not dist.exists():raise SystemExit(f'Build {n} first: dist missing')
 for p in dist.rglob('*'):
  if p.is_file() and p.suffix!='.map':copy(p,Path(n)/p.relative_to(dist))
# 正式頁面所連結的創作自述與音樂授權也屬公開內容；不把開發文件整庫複製。
for p in list(OUT.rglob('*.html')):
 for ref in re.findall(r'(?:href|src)=[\"\']([^\"\']+)',p.read_text()):
  if re.match(r'^(https?:|data:|#|mailto:|javascript:)',ref):continue
  target=(p.parent/ref.split('#')[0].split('?')[0]).resolve()
  try:rel=target.relative_to(OUT)
  except ValueError:continue
  original=ROOT/rel
  if target.suffix in {'.md','.png','.jpg','.webp','.svg'} and original.exists() and not target.exists():copy(original,rel)
# 公開版不引用未入庫的私人測試曲目；使用者音檔仍由瀏覽器本機載入。
(OUT/'visualizer/audio/tracks.js').write_text('export const tracks = [];\n')
p=OUT/'visualizer/index.html';p.write_text(p.read_text().replace('以下是本機 _incoming-assets 裡的測試曲目。音檔不會上傳。','開啟自己的音檔，只在這台裝置播放，不會上傳。'))
p=OUT/'visualizer/app.js';p.write_text(p.read_text().replace('音檔無法讀取或解碼。請開啟另一個 MP3；本機測試清單需要從 repository 根目錄啟動伺服器。','音檔無法讀取或解碼。請開啟另一個音檔。'))
# 缺少根入口的兩個作品集提供原頁的正式別名，原檔名仍完整保留。
for n,entry in [('shader-demos','shader-demo-list.html'),('shader-demos2','shader-demo-list.html'),('p5-demos','p5-demo-list.html'),('p5-demos2','p5-demo-list.html'),('motion-graphics','motion-vol01/index.html')]:
 if not (OUT/n/'index.html').exists():
  dest='./'+entry
  (OUT/n/'index.html').write_text(f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>作品集</title><meta http-equiv="refresh" content="0;url={dest}"><script>location.replace({dest!r}+location.search+location.hash)</script><a href="{dest}">開啟作品集</a></html>')
groups=[('展覽','interval/','間隙美術館'),('展覽','showroom/','從白晝走進暗房'),('展覽','magazine/','對頁'),('展覽','magazine2/','間物'),('生成','shader-demos/','光與物質'),('生成','shader-demos2/','慢物質'),('生成','p5-demos/','規則的餘溫'),('生成','p5-demos2/','規則之後'),('動態','motion-graphics/motion-vol01/','Motion Studies · 01'),('動態','motion-graphics/motion-vol02/','Motion Studies · 02'),('動態','motion-graphics-astra/motion-vol01/','Motion Studies Astra · 01'),('動態','motion-graphics-astra/motion-vol02/','Motion Studies Astra · 02'),('動態','motion-graphics-astra/motion-vol03/','Motion Studies Astra · 03'),('聲音','rhythm/vol1/','小小聲音遊樂場'),('聲音','rhythm/vol2/','接得剛剛好'),('聲音','sound/test1/','聲音成為物質'),('聲音','sound/test2/','聲音的居所'),('聲音','sound/vol1/','聲音選集'),('聲音','visualizer/','聲音放映室'),('互動','evolution/','演化機器'),('互動','orbit/','ORBIT'),('互動','pocket-physics/','Pocket Physics'),('互動','classroom-toy/','Classroom Toy'),('互動','twister-toy/','Twister Toy')]
body=''
for g in dict.fromkeys(x[0] for x in groups):
 body+='<section><h2>'+g+'</h2><div>'+''.join(f'<a href="{url}"><span>{html.escape(name)}</span><i aria-hidden="true">↗</i></a>' for group,url,name in groups if group==g)+'</div></section>'
(OUT/'index.html').write_text('''<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>藝術作品｜ARTWORKS</title><link rel="canonical" href="https://yuuyuutube.github.io/pages/artworks/"><meta name="description" content="生成、動態、聲音與互動作品。"><style>*{box-sizing:border-box}body{margin:0;background:#efede7;color:#252622;font-family:Helvetica,"PingFang TC",sans-serif}main{max-width:1040px;margin:auto;padding:70px 28px}h1{font-size:30px;font-weight:500;letter-spacing:.1em;margin:0 0 55px}section{display:grid;grid-template-columns:120px 1fr;gap:20px;margin:0 0 34px}h2{font-size:13px;font-weight:400;color:#686b61;letter-spacing:.12em;padding-top:16px;margin:0}section>div{display:grid;grid-template-columns:1fr 1fr;gap:0 30px}a{display:flex;justify-content:space-between;align-items:center;min-height:58px;text-decoration:none;color:inherit;font-size:15px;line-height:1.5;border-top:1px solid #c8c9bf;gap:12px;padding:10px 2px}a:hover{color:#735443}a:focus-visible{outline:2px solid #735443;outline-offset:3px}i{font-style:normal;color:#8e9383;font-size:18px}@media(max-width:600px){main{padding:36px 22px}h1{font-size:24px;margin-bottom:40px}section{grid-template-columns:1fr;gap:15px}section>div{grid-template-columns:1fr}h2{padding:0}}</style></head><body><main><h1>藝術作品</h1>'''+body+'</main></body></html>')
(OUT/'.nojekyll').write_text('')
manifest={'projects':PROJECTS,'groups':[{'group':g,'href':u,'name':n} for g,u,n in groups],'html':sorted(str(p.relative_to(OUT)) for p in OUT.rglob('*.html')),'files':sum(p.is_file() for p in OUT.rglob('*')),'sourceOnlyExcluded':excluded}
(ROOT/'deployment/PAGES-MANIFEST.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(f'Release: {len(manifest["html"])} HTML pages; {len(copied)} files; {len(groups)} collection entries')
