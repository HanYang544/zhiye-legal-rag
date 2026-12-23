"""从本地论文原件建立逐页语料。Python 3.12 / pypdf 6.21.4。"""
import re,json,sys,hashlib,os
from pathlib import Path
from pypdf import PdfReader
base=Path(__file__).resolve().parent
root=base.parents[1]
sources=json.loads((base/'sources.json').read_text(encoding='utf-8'))
docs=[]
for s in sources:
    uid=s['id']
    assert re.fullmatch('L[0-9]{2}',uid)
    file=root/'论文原件'/(uid+'.pdf')
    pdf=PdfReader(file)
    pages=[p.extract_text().replace('\u00ad','') for p in pdf.pages]
    compact=re.sub(r'\s','',pages[0])
    meta=re.search(r'文章引用[:：](.+?)\.(.+?)\[J\]\.法学,(\d{4}),(\d+\(\d+\)):(\d+)[-–](\d+)',compact)
    if not meta: raise ValueError((uid,compact[:225]))
    author,title,year,vol,start,end=meta.groups()
    doi=re.search(r'10\.12677/ojls\.\d{4}\.\d+',compact,re.I).group(0)
    assert int(end)-int(start)+1==len(pages),uid
    assert 'creativecommons.org/licenses/by/4.0/' in re.sub(r'\s','',''.join(pages[:3]).lower()),uid
    assert not any(d['doi']==doi or d['title']==title for d in docs)
    texts=[]
    for no,p in enumerate(pages,1):
        if no==1:
            body=re.split(r'摘\s*要',p,maxsplit=1)[-1]
            body=re.split(r'关\s*键\s*词',body,maxsplit=1)[0]
            assert 'Abstract' not in body and '文章引用' not in body,uid
        else:
            head=re.search(r'DOI\s*[:：].{1,68}?\s+(\d+)\s*法\s*学',p[:220],re.I)
            if not head or int(head[1])!=int(start)+no-1:raise ValueError((uid,no,p[:140]))
            body=p[head.end():]
            if no==2:
                marker=re.search(r'creativecommons\.org/licenses/by/4\.0/',body,re.I)
                if not marker:raise ValueError((uid,no,body[:100]))
                body=body[marker.end():]
        body=body.replace('Open Access','')
        parts=re.split(r'参\s*考\s*文\s*献',body,maxsplit=1)
        text=re.sub(r'\s+','',parts[0]).strip()
        if len(text)>3:texts.append({'pdf':no,'print':int(start)+no-1,'content':text})
        if len(parts)>1:break
    count=sum(len(re.findall('[一-龥]',p['content'])) for p in texts)
    assert count>1500,(uid,count)
    docs.append({**s,'title':title,'author':author.replace(',','、'),'year':year,'volume':vol,'range':start+'–'+end,'doi':doi,'pages':texts,
                 'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),'n':count,'total':len(pages)})
    print(uid,count,len(texts),texts[1]['content'][:17],texts[-1]['content'][-14:])
print('DOCS',len(docs),'HZ',sum(d['n'] for d in docs),'PAGES',sum(d['total'] for d in docs))
(base/'law.json').write_text(json.dumps({'docs':docs},ensure_ascii=False),encoding='utf-8')