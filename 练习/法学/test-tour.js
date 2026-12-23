'use strict';
// In-memory integration tests. No browser profile, network, or filesystem writes.
const fs = require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../../交付/法律论文助手使用演示.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,4);
const {docs}=JSON.parse(scripts[0]),Z=require('./engine');
assert.equal(scripts[1],fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'));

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
 show(){this.open=true}
 removeAttribute(key){delete this[key]}
 querySelector(){return new Element("details")}
 get lastElementChild(){return this.children.at(-1)}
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
const document={addEventListener(){},getElementById:id=>{assert(nodes[id],id);return nodes[id]},createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>nav};
let output='';
const ctx=vm.createContext({requestAnimationFrame:f=>f(),document,performance,TextDecoder,navigator:{clipboard:{writeText:s=>output=s}},Option:Element,
 confirm:()=>true,setTimeout:(f,t)=>t>100?0:setTimeout(f,t),clearTimeout,fetch:()=>{throw Error('unexpected network access')}});
vm.runInContext(scripts[1],ctx);vm.runInContext(scripts[2],ctx);
const page=s=>vm.runInContext(s,ctx);
vm.runInContext(scripts[3],ctx);
assert.equal(nodes.question.value,'什么是大数据杀熟？');
for(let i=1;i<8;i++){
 nodes.nextTour.click();assert.equal(page('step'),i);
 if(i===1)assert.equal(page('current.turns[0].hits[0].print'),3271);
 if(i===2)assert(nodes.dialog.open);
 if(i===4)assert.equal(page('current.turns[1].hits[0].print'),2583);
 if(i===5)assert.equal(nodes.catalog.children.length,1);
 if(i===6)assert(page("current.turns[0].hits.every(h=>h.paper==='L18')"));
 if(i===7)assert.equal(page('rows.length'),1);
 console.log(nodes.where.textContent,nodes.guideTitle.textContent)
}
nodes.backTour.click();assert.equal(page('step'),6);
nodes.nextTour.click();nodes.playTour.click();assert.equal(page('step'),0);
nodes.playTour.click();assert.equal(page('play'),false);nodes.tryTour.click();assert.equal(page('rows.length'),0);assert.equal(page('current.turns.length'),0);
console.log('PASS tour, pause, restart, free use');