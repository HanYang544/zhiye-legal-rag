'use strict';
const lessons=[
 ['在全部论文中提问','点首页的「什么是大数据杀熟？」，或在底部输入同样的问题，按 Enter 发送。',6500],
 ['读答案，认准引用','摘答来自邓颖异的论文。点答案后的 [1] 或下方的论文题名，就能核对原文。',8300],
 ['核对页码和原文','刊页 3271 对应这份 PDF 的第 2 页。正式使用时，点「本地 PDF 第 2 页」可打开原件。',9500],
 ['接着上一轮问','输入「它有哪些特征？」。留意底部的「上文」，这里的“它”指大数据杀熟。',5500],
 ['看追问用了哪篇论文','检索词补上了“大数据杀熟”。这次引用的是刘亚群、郭森的论文。全库追问可以跨论文查找。',8500],
 ['缩小范围','打开「资料库」，搜“刘亚群”，点这篇论文的标题。在详情页点「只问这一篇」就能限定范围。',7000],
 ['在一篇论文里查证','现在只检索刘亚群、郭森这篇。输入「大数据杀熟有哪些特征？」后，展开召回片段，核对 PDF 页码。',8500],
 ['记下需要核对的回答','点「加入评测记录」，再打开「评测记录」。答案和引用都要你对照原文判断。演示没有代打分。',8500]
];
let step=0,play=true,handle,activeGuide=true;
const demoQ='什么是大数据杀熟？',demoF='它有哪些特征？',single='大数据杀熟有哪些特征？';
const slot=docs.findIndex(d=>d.id==='L18');
function halt(){clearTimeout(handle);play=false;$('playTour').textContent='继续'}
function schedule(){
 clearTimeout(handle);
 $('playTour').textContent=play?'暂停':'继续';
 if(play)handle=setTimeout(()=>{if(step+1<lessons.length)showStep(step+1);else{halt();$('playTour').textContent='重播'}},lessons[step][2]);
}
function sample(q,prev='',n=-1){
 const start=performance.now(),r=db.ask(q,prev,4,n);
 return {...r,ms:Math.round(performance.now()-start),uid:++uid,generation,scope:n<0?'全部资料':docs[n].title};
}
function showStep(n){
 if(!activeGuide)return;
 step=n;
 const title=lessons[n][0];
 $('guideTitle').textContent=title;$('guideText').textContent=lessons[n][1];
 $('where').textContent=(n+1)+' / '+lessons.length;
 $('bar').style.width=((n+1)*100/lessons.length)+'%';
 $('backTour').disabled=n===0;
 $('nextTour').textContent=n===lessons.length-1?'重播':'下一步';
 if($('dialog').open)$('dialog').close();
 $('shade').hidden=true;
 $('stage').dataset.step=String(n);
 const c={topic:'',generation,turns:[],scope:n>=6?slot:-1};
 const push=q=>{const r=sample(q,c.topic,c.scope);c.topic=r.topic;c.turns.push(r)};
 if(n>=1&&n<=5)push(demoQ);
 if(n===4||n===5)push(demoF);
 if(n>=6)push(single);
 chats=[c];openChat(c);
 if(n===0)$('question').value=demoQ;
 if(n===2){
   showQuote(c.turns[0].hits[0]);$('shade').hidden=false;
   $('dialog').scrollTop=0;
 }
 if(n===3)$('question').value=demoF;
 if(n===5){
   $('filter').value='刘亚群';catalog();page('library');$('library').scrollTop=0;
 }
 if(n===6){
  const details=$('messages').querySelector('details');details.open=true;
 }
 if(n===7){
   rows=[{...c.turns[0]}];renderRows();page('review');
 }
 requestAnimationFrame(()=>{
  if(!activeGuide||step!==n)return;
  if(n===4)$('feed').scrollTop=$('messages').lastElementChild.offsetTop-$('messages').offsetTop;
  else $('feed').scrollTop=0;
  if(n===7)$('review').scrollTop=$('review').scrollHeight;
 });
 schedule();
}
$('backTour').onclick=()=>{halt();showStep(Math.max(0,step-1))};
$('nextTour').onclick=()=>{halt();if(step===lessons.length-1)play=true;showStep((step+1)%lessons.length)};
$('playTour').onclick=()=>{if(play)halt();else{play=true;if(step===lessons.length-1)showStep(0);else schedule()}};
$('tryTour').onclick=()=>{
 halt();activeGuide=false;
 if($('dialog').open)$('dialog').close();
 $('shade').hidden=true;$('guide').hidden=true;$('stage').inert=false;$('stage').removeAttribute('data-step');
 $('filter').value='';rows=[];chats=[];refresh();renderRows();$('question').focus();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&activeGuide)halt()});
showStep(0);