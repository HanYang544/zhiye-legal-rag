'use strict';
const {docs}=require('./law.json');
const fs=require('fs'),path=require('path');
const groups=new Set(docs.map(d=>d.group));
let s='# 数字时代的法律研究 · 论文目录\n\n';
s+='共 '+docs.length+' 篇，原件合计 '+docs.reduce((n,d)=>n+d.total,0)+' 页。点击题名打开本地 PDF，点击 DOI 可查看出版信息。编号沿用检索清单，L14 与 L19 因未取得有效 PDF 未计入。\n\n';
s+='全部文献出自汉斯出版社《法学》（Open Journal of Legal Science）。作者及 Hans Publishers Inc. 享有原作版权。各 PDF 载明 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本地原件未改动，检索版本只保留中文摘要、正文及部分注释，清理空白并转换了文内引文括号。论文中的主张及引述有时效性，仅供学术阅读。\n\n';
for(const g of groups){
 s+='## '+g+'\n\n';
 for(const d of docs.filter(x=>x.group===g)){
  s+='- '+d.id+'　['+d.title+'](../论文原件/'+d.id+'.pdf)  \n  '+d.author+'，《法学》，'+d.year+'，'+d.volume+'，第 '+d.range+' 页。['+d.doi+'](https://doi.org/'+d.doi+') · [在线原文]('+d.url+')\n';
 }
 s+='\n';
}
fs.writeFileSync(path.resolve(__dirname,'../../交付/法律论文目录.md'),s);