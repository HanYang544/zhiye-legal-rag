import urllib.request as u,concurrent.futures as cf, io,sys,os,re,gzip,json
from pypdf import PdfReader
def read(url):
 with u.urlopen(u.Request(url,headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept-Encoding':'identity'}),timeout=14) as f:
  b=f.read(10000000)
 return gzip.decompress(b) if b.startswith(b'\x1f\x8b') else b

from pathlib import Path
import time
folder=Path(__file__).resolve().parent
sources=json.loads((folder/'sources.json').read_text(encoding='utf8'))
def fetch(item):
 name=item['id']
 if not re.fullmatch('L[0-9]{2}',name) or not re.fullmatch(r'https://pdf\.hanspub\.org/[A-Za-z0-9_]+\.pdf',item['url']): raise ValueError('invalid source')
 path=folder.parents[1]/'论文原件'/(name+'.pdf')
 try:
  if path.exists():return
  b=read(item['url'])
  if not b.startswith(b'%PDF-'): raise ValueError('not pdf')
  pdf=PdfReader(io.BytesIO(b))
  txt=''.join(p.extract_text() for p in pdf.pages[:3])
  license='creativecommons.org/licenses/by/4.0/' in re.sub(r'\s+','',txt.lower())
  if not license: raise ValueError('check license '+str(re.findall(r'.{0,8}creativecommons.+',txt)))
  if not 3<=len(pdf.pages)<=35:raise ValueError('length')
  with path.open('xb') as f:f.write(b)
  print(name,len(pdf.pages),re.sub(r'\s','',txt).split('文章引用')[-1][:80],flush=True)
 except Exception as e:print(name,item['url'],str(e))
 time.sleep(.35)
with cf.ThreadPoolExecutor(3) as pool:list(pool.map(fetch,sources))