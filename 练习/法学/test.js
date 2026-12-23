'use strict';
// In-memory integration tests. No browser profile, network, or filesystem writes.
const fs = require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../../交付/知页法律论文助手.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,3);
const {docs}=JSON.parse(scripts[0]),Z=require('./engine');
assert.equal(scripts[1],fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'));
assert.equal(scripts[2],fs.readFileSync(path.join(__dirname,'app.js'),'utf8'));
const db=Z.index(docs);
assert(docs.length>=30 && docs.every(d=>d.pages.length>=3));
assert(db.chunks.every(c=>c.body.length<=340 && c.body.length>0));
assert.equal(new Set(docs.map(d=>d.doi)).size,docs.length);
for(const d of docs){
 const pdf=fs.readFileSync(path.join(__dirname,'../../论文原件/'+d.id+'.pdf'));
 assert.equal(require('node:crypto').createHash('sha256').update(pdf).digest('hex'),d.sha256);
 assert(db.chunks.some(c=>c.paper===d.id));
 for(const c of db.chunks.filter(c=>c.paper===d.id)){
  const p=d.pages.find(p=>p.pdf===c.pdf);assert.equal(p.print,c.print);
  assert(p.content.replace(/\[([\d,，\-–]+)\]/g,'〔$1〕').includes(c.body));
 }
}
console.log('PASS',docs.length,'PDF hashes and unique DOIs,',db.chunks.length,'page-level source checks');
const first=db.ask('什么是算法歧视？');
assert.match(first.answer,/不公正/);
const next=db.ask('它有哪些风险？',first.topic);
assert(next.follow && next.phrase.includes('算法歧视') && !next.refused);
assert(db.ask('食堂明天几点开门？').refused);
assert(db.ask('今天的天气怎么样？').refused);
assert(!db.ask('什么是深度伪造？',first.topic).follow);
for(const k of [1,2,3,4,5,6,8]){
 for(const q of ['什么是算法歧视？','什么是大数据杀熟？','什么是人脸识别技术？','什么是深度伪造？']){
  const r=db.ask(q,'',k);assert(!r.refused,q);assert(r.hits.length<=k);
  for(const line of r.answer.split('\n\n')){
   const [,s,id]=line.match(/^(.*) \[(\d+)\]$/s);assert(r.hits[id-1].body.includes(s));
  }
 }
}
assert.equal(Z.metrics([]).accuracy,null);
assert.equal(Z.metrics([{refused:true}]).citation,null);
assert.equal(Z.metrics([{grade:'对'},{}]).accuracy,null);
assert.deepEqual(Z.metrics([{grade:'对',cite:'错'},{refused:true,grade:'错'}]),{accuracy:.5,citation:0,refusal:.5});
console.log('PASS corpus, chunk limits, follow-up, refusal, all Top-k options, exact citation substrings, metric denominators');
class Element {
 constructor(name){this.name=name;this.style={};this.children=[];this.dataset={};this.classList={toggle(){}};this.value='';this.textContent=''}
 append(...x){this.children.push(...x)}
 replaceChildren(...x){this.children=x}
 add(x){this.append(x)}
 setAttribute(){}
 focus(){}
 select(){}
 showModal(){this.open=true}
 close(){this.open=false}
 click(){return this.onclick?.()}
}
const nodes={};
for(const [,id] of html.slice(0,html.indexOf(scripts[0])).matchAll(/\bid="([^"]+)"/g)){
 assert(!nodes[id],id);nodes[id]=new Element(id);
}
nodes.data.textContent=scripts[0];
const nav=['chat','library','review'].map(p=>{const x=new Element('button');x.dataset.page=p;return x});
const document={getElementById:id=>{assert(nodes[id],id);return nodes[id]},createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>nav};
let output='';
const ctx=vm.createContext({document,performance,TextDecoder,navigator:{clipboard:{writeText:s=>output=s}},Option:Element,
 confirm:()=>true,setTimeout:(f,t)=>t>100?0:setTimeout(f,t),clearTimeout,fetch:()=>{throw Error('unexpected network access')}});
vm.runInContext(scripts[1],ctx);vm.runInContext(scripts[2],ctx);
const page=s=>vm.runInContext(s,ctx);
(async()=>{
 assert.equal(nodes.catalog.children.length,docs.length);
 await nodes.examples.children[0].click();
 assert.equal(page('current.topic'),'算法歧视');
 await page("ask('它有哪些风险？')");
 assert(page('current.turns[1].follow'));
 const answer=nodes.messages.children[0];
 answer.children[2].children.find(e=>e?.className==='ref').click();
 assert(nodes.dialog.open);nodes.close.click();
 answer.children.at(-1).click();answer.children.at(-1).click();assert.equal(page('rows.length'),1);
 nodes.catalog.children[0].click();nodes.panel.children[0].click();assert.equal(page('current.scope'),0);
 await page("ask('生成式人工智能的侵权责任主体有哪些？')");
 assert(page('current.turns[0].hits.length>0 && current.turns[0].hits.every(h=>h.id===0)'));
 nodes.batch.value='什么是深度伪造？\n食堂明天几点开门？';
 await nodes.run.click();assert.equal(page('rows.length'),3);assert(page('rows[2].refused'));
 await nodes.copy.click();assert.equal(output.split('\r\n').length,4);
 nodes.clear.click();assert.equal(page('rows.length'),0);
 nodes.replace.click();
 const file={name:'note.txt',size:128,arrayBuffer:async()=>new TextEncoder().encode('深度学习是通过学习多层次的转换来进行的多层次的表示学习。')};
 await nodes.files.onchange({target:{files:[file]}});
 assert.equal(page('docs.length'),1);await page("ask('什么是深度学习？')");assert(!page('current.turns[0].refused'));
 nodes.reset.click();assert.equal(page('docs.length'),docs.length);
 console.log('PASS packaged scripts via simulated DOM: startup, examples, chat, citation dialog, review, clipboard, import, reset');
 const mock=s=>async(url,opts)=>{
   assert(url.startsWith('http://127.0.0.1:11434/'));assert(JSON.parse(opts.body).messages.length===2);
   return {ok:true,json:async()=>({choices:[{message:{content:s}}]})};
 };
 assert.equal((await Z.generate(first,'test',mock('接口测试 [1]'))).mode,'test');
 await assert.rejects(Z.generate(first,'test',mock('接口测试 [99]')));
 await assert.rejects(Z.generate(first,'test',mock('无引用')));
 assert((await Z.generate(first,'test',mock('资料不足'))).refused);
 console.log('PASS simulated local model protocol only; no live model was called');
})().catch(e=>{console.error(e);process.exitCode=1});