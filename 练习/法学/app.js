'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
function button(text,handler,cls=''){
  const b=el('button',text,cls);b.type='button';b.onclick=handler;return b;
}
const book=JSON.parse($('data').textContent);
for(const d of book.docs)d.text=d.pages.map(p=>p.content).join('\n');
const attribution='本库选自汉斯出版社《法学》（Open Journal of Legal Science），原作版权归各作者及 Hans Publishers Inc. 所有。原文按 CC BY 4.0 授权。抽取中文摘要和正文，去除页眉、空白及文末参考文献，按 PDF 页切分。文内引文序号改用〔〕，回答的引用标号使用 [ ]。请以 PDF 原件为准。';
function bib(d,n=1){
 const box=el('div','','bib');
 box.append(el('div',d.author+' · '+d.year+' · 《法学》 '+d.volume+' · '+d.range+' 页'),
 el('div',d.group+'　/　'+d.id+'　/　DOI '+d.doi),
 link('本地 PDF 第 '+n+' 页 ↗','../论文原件/'+d.id+'.pdf#page='+n),link('在线 PDF ↗',d.url+'#page='+n),link('DOI ↗','https://doi.org/'+d.doi),link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'));
 return box;
}
let docs=book.docs, db=Zhiye.index(docs), k=4, model='', busy=false, replace=false;
let chats=[],current, rows=[], timer, generation=1;
function notify(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4500)}
function link(name,url){const a=el('a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function modal(title,...items){$('subject').textContent=title;$('panel').replaceChildren(...items);if(!$('dialog').open)$('dialog').showModal()}
$('close').onclick=()=>$('dialog').close();
function about(){
 modal('资料来源与使用说明',el('p',attribution),link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),
 el('p','这是 AI 辅助生成的教学参考。默认通过中文双字词、英文单词构建 TF-IDF 稀疏向量，用余弦相似度、BM25 和关键词重排检索结果，摘取原句。检索分数只用于排序。'),
 el('p','当前会话、导入资料与评测仅保存在此页面内存中。关闭或刷新会丢失未复制的记录。默认不会联网，点击来源链接会访问外部网站。'),...book.docs.map(d=>{const node=el('details');node.append(el('summary',d.title),bib(d));return node}))
}
$('about').onclick=about;
function page(id){
 for(const b of document.querySelectorAll('[data-page]')){
  const active=b.dataset.page===id;b.classList.toggle('active',active);
  $(b.dataset.page).hidden=!active;if(active)$('viewtitle').textContent=b.textContent;
 }
}
for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>page(b.dataset.page);
function info(){
 $('status').textContent=model?'本机模型':'本机检索';
 $('mode').textContent=(model||'原文摘答')+'  ·  Top '+k;
 $('context').textContent=current.topic?'上文 · '+current.topic:'';
}
function listChats(){
 $('history').replaceChildren(...chats.filter(c=>c.turns.length).map(c=>button(c.turns[0].question,()=>{if(!busy)openChat(c)},c===current?'selected':'')));
}
function openChat(c){
 current=c;$('scope').value=String(c.generation===generation?c.scope:-1);page('chat');listChats();info();
 $('messages').replaceChildren(...c.turns.map(r=>turn(r)));
 $('welcome').hidden=!!c.turns.length;
 $('examples').hidden=c.scope>=0;
 $('lead').textContent=c.scope>=0?'仅检索《'+docs[c.scope].title+'》':$('corpusTitle').textContent+'　/　'+$('counter').textContent;
 $('question').value='';
 $('question').disabled=c.generation!==generation;
 $('question').placeholder=$('question').disabled?'资料库已改变，点击新对话继续':'输入问题，或接着上文追问…';
 $('send').disabled=$('question').disabled||busy;
 $('feed').scrollTop=$('feed').scrollHeight;
}
function fresh(){
 if(busy)return;
 chats=chats.filter(c=>c.turns.length);
 const c={turns:[],topic:'',generation,scope:Number($('scope').value||-1)};chats.unshift(c);openChat(c);
}
$('fresh').onclick=fresh;$('scope').onchange=fresh;
function showQuote(h){
 const items=[el('div',source(h),'meta'),el('div',h.body,'quote')];
 if(h.paper)items.push(bib(book.docs.find(d=>d.id===h.paper),h.pdf),el('p',attribution));
 modal(h.title,...items);
}
const source=h=>(h.author?h.author+' · ':'')+h.title+' · 片段 '+h.no+(h.section?' · '+h.section:'');
function turn(r,review=false){
 const box=el('article','','turn'),a=el('div','','answer');
 box.append(el('div',r.question,'user'),el('div',r.refused?'资料不足':'知页　/　'+r.mode,'by'),a);
 for(const part of r.answer.split(/(\[\d+\])/)){
  const m=/^\[(\d+)\]$/.exec(part);
  if(m&&r.hits[m[1]-1])a.append(button(part,()=>showQuote(r.hits[m[1]-1]),'ref'));
  else a.append(document.createTextNode(part));
 }
 for(const i of new Set([...r.answer.matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1])-1))){
  const h=r.hits[i];if(h?.paper)box.append(button('['+(i+1)+'] '+h.author+'《'+h.title+'》 · 刊页 '+h.print,()=>showQuote(h),'papername'));
 }
 box.append(el('div',(r.scope||'全部资料')+'　/　'+(r.follow?'追问改写':'检索词')+' · '+r.phrase+'　/　Top '+r.k+'　/　'+r.ms+' ms　/　资料版本 '+r.generation,'meta'));
 if(r.hits.length){
  const d=el('details');d.append(el('summary','查看 '+r.hits.length+' 条召回片段'));
  r.hits.forEach((h,i)=>{
   d.append(button('['+(i+1)+'] '+source(h),()=>showQuote(h)),el('div','余弦相似度 '+h.cos.toFixed(3)+'　排序分 '+h.score.toFixed(3),'meta'),el('div',h.body,'quote'));
  });box.append(d);
 }
 if(!review)box.append(button('加入评测记录',()=>{
  if(busy)return;
  if(rows.some(x=>x.uid===r.uid))return notify('该回答已加入评测');
  rows.push({...r});renderRows();notify('已加入评测记录');
 }));
 return box;
}
function lock(b){
 busy=b;$('batch').disabled=b;
 for(const id of ['fresh','tune','scope','append','replace','reset','run','clear','send','copy'])$(id).disabled=b;
 $('status').textContent=b?'正在检索…':model?'本机模型':'本机检索';
}
let uid=0;
async function execute(q,prev='',scope=-1){
 const start=performance.now();
 const r=await Zhiye.generate(db.ask(q,prev,k,scope),model);
 return {...r,scope:scope<0?'全部资料':docs[scope].title,ms:Math.round(performance.now()-start),uid:++uid,generation};
}
function warn(e){modal('未完成本次操作',el('p',String(e.message)),el('p',model?'检查模型是否运行、名称和跨域许可，或切换到原文摘答。':'请检查资料与输入。'))}
async function ask(q){
 if(!q.trim()||busy||current.generation!==generation)return;
 lock(true);
 try{
  const r=await execute(q.trim(),current.topic,current.scope);
  current.topic=r.topic;current.turns.push(r);$('welcome').hidden=true;
  $('messages').append(turn(r));$('question').value='';listChats();info();
  $('feed').scrollTop=$('feed').scrollHeight;
 }catch(e){warn(e)}finally{lock(false)}
}
$('ask').onsubmit=e=>{e.preventDefault();ask($('question').value)};
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(e.target.value)}};
function catalog(){
 const filter=$('filter').value.trim().toLowerCase();
 const matched=docs.map((d,i)=>[d,i]).filter(([d])=>(d.title+(d.author||'')+(d.group||'')+(d.doi||'')+d.text).toLowerCase().includes(filter));
 $('catalog').replaceChildren(...matched.map(([d,i])=>{
  const blocks=db.chunks.filter(c=>c.id===i);
  const b=button('',()=>{
   const items=blocks.map(c=>el('div','片段 '+c.no+'　'+c.section+'\n'+c.body,'quote'));
   if(d.doi)items.unshift(bib(d),el('p',attribution));
   items.unshift(button('只问这一篇',()=>{if(busy)return;$('scope').value=String(i);$('dialog').close();fresh();$('question').focus()},'primary'));
   modal(d.title,...items);
  });
  b.append(el('b',(d.id||String(i+1).padStart(2,'0'))+'　'+d.title),el('small',d.author?d.author+' · '+d.year+' · '+d.group:'本地导入'),el('small',blocks.length+' 个片段　·　'+d.text.length+' 字符'));
  return b;
 }));
 if(!matched.length)$('catalog').append(el('p','没有匹配结果。'));
}
function refresh(){
 $('scope').replaceChildren(new Option('全部资料','-1'),...docs.map((d,i)=>new Option((d.author?d.author+' · ':'')+d.title,String(i))));
 $('scope').value='-1';
 const count=docs.length+' 篇 · '+db.chunks.length+' 个片段';
 $('counter').textContent=count;
 $('corpusTitle').textContent=docs===book.docs?'数字时代的法律研究':'本地资料库';
 $('lead').textContent=$('corpusTitle').textContent+'　/　'+count;
 $('summary').replaceChildren(document.createTextNode(count+' · '+db.size.toLocaleString()+' 个词项 · 每段最多 340 字符　'),button('来源与许可',about));
 const qs=docs===book.docs?['什么是算法歧视？','什么是大数据杀熟？','什么是人脸识别技术？','什么是深度伪造？']:docs.slice(0,4).map(d=>d.title);
 $('examples').replaceChildren(...qs.map(q=>button(q,()=>ask(q))));
 $('filter').value='';catalog();fresh();
}
$('filter').oninput=catalog;
$('reset').onclick=()=>{docs=book.docs;db=Zhiye.index(docs);generation++;refresh()};
for(const id of ['append','replace'])$(id).onclick=()=>{replace=id==='replace';$('files').click()};
$('files').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
 lock(true);
 try{
  if(files.reduce((s,f)=>s+f.size,0)>5000000)throw Error('这批文件超过 5 MB。');
  const next=replace?[]:[...docs];
  for(const f of files){
   if(!/\.(txt|md)$/i.test(f.name))throw Error('仅支持 TXT 和 Markdown。');
   const title=f.name.replace(/\.\w+$/,'');
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()).trim();
   if(!text||text.includes('\0'))throw Error(f.name+' 没有有效文本。');
   const pos=next.findIndex(d=>d.title===title);if(pos>=0)next[pos]={title,text};else next.push({title,text});
  }
  if(next.reduce((s,d)=>s+d.text.length,0)>5500000)throw Error('资料总量超过 550 万字符。');
  const built=Zhiye.index(next);docs=next;db=built;generation++;lock(false);refresh();notify('已更新资料库，同名篇目以最新导入为准');
 }catch(e){warn(e)}finally{lock(false)}
};
$('method').onchange=()=>$('modelbox').hidden=!$('method').value;
$('tune').onclick=()=>{
 $('top').value=String(k);$('method').value=model?'llm':'';if(model)$('model').value=model;
 $('method').onchange();$('settings').showModal();
};
$('cancel').onclick=()=>$('settings').close();
$('save').onclick=()=>{
 if($('method').value&&!$('model').value.trim())return $('model').focus();
 k=Number($('top').value);model=$('method').value?$('model').value.trim():'';
 info();$('settings').close();
};
function scores(){
 const m=Zhiye.metrics(rows),pct=v=>v===null?'—':(100*v).toFixed(1)+'%';
 $('scores').replaceChildren(...['问题 '+rows.length+' / 30','准确率 '+pct(m.accuracy),'引用正确率 '+pct(m.citation),'拒答率 '+pct(m.refusal)].map(t=>el('b',t)));
}
function renderRows(){
 scores();$('results').replaceChildren(...rows.map((r,i)=>{
  const box=turn(r,true),bar=el('div','','row');
  if(r.expected)box.append(el('p','预期答案　'+r.expected));
  bar.append(el('b','#'+(i+1)));
  for(const [key,label] of [['grade','回答'],['cite','引用']]){
   const select=el('select');select.setAttribute('aria-label',label+'判定');
   for(const v of ['','对','错'])select.add(new Option(label+' · '+(v||'待核'),v));
   select.value=r[key]||'';select.onchange=()=>{r[key]=select.value;scores()};
   if(key!=='cite'||!r.refused)bar.append(select);
  }
  const note=el('input');note.placeholder='错误分析或核验说明';note.value=r.note||'';note.oninput=()=>r.note=note.value;
  bar.append(note,button('移除',()=>{rows.splice(i,1);renderRows()}));box.append(bar);return box;
 }));
}
$('run').onclick=async()=>{
 const cases=$('batch').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!cases.length||cases.length>100)return notify('每批请输入 1 至 100 个问题。');
 lock(true);
 try{
  for(const [i,line] of cases.entries()){
   const [q,expected]=line.split('\t');$('run').textContent='运行 '+(i+1)+' / '+cases.length;
   const r=await execute(q.trim());rows.push({...r,expected});$('batch').value=cases.slice(i+1).join('\n');
   await new Promise(ok=>setTimeout(ok,1));
  }
 }catch(e){warn(e)}finally{lock(false);$('run').textContent='开始评测';renderRows()}
};
$('clear').onclick=()=>{if(rows.length&&confirm('确定清空全部评测记录？')){rows=[];renderRows()}};
$('copy').onclick=async()=>{
 if(!rows.length)return notify('还没有评测记录');
 const all=[['问题','范围','预期答案','实际输出','模式','检索词','Top-k','召回来源','拒答','答案判定','引用判定','说明','耗时ms','资料版本'],
 ...rows.map(r=>[r.question,r.scope,r.expected,r.answer,r.mode,r.phrase,r.k,r.hits.map((h,i)=>'['+(i+1)+'] '+source(h)).join(' / '),r.refused?'是':'否',r.grade,r.refused?'不适用':r.cite,r.note,r.ms,r.generation])];
 const tsv=all.map(row=>row.map(x=>String(x??'').replace(/[\n\t\r]/g,' ').replace(/^\s*[=+\-@]/,"'$&")).join('\t')).join('\r\n');
 try{await navigator.clipboard.writeText(tsv);notify('已复制，可粘贴到表格。')}
 catch{const text=el('textarea');text.rows=9;text.value=tsv;modal('全选并复制结果',text);text.select()}
};
refresh();renderRows();
