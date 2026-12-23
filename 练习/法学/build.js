'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const data=JSON.parse(read('law.json'));
if(data.docs.length<30)throw Error('论文文件不完整');
const html=read('page.html')
  .replace('/*STYLE*/',()=>read('style.css'))
  .replace('/*ENGINE*/',()=>read('engine.js'))
  .replace('/*APP*/',()=>read('app.js'))
  .replace('__DATA__',()=>JSON.stringify(data).replace(/</g,'\\u003c'));
const file=path.resolve(__dirname,'../../交付/知页法律论文助手.html');
fs.writeFileSync(file,html);
console.log(file,fs.statSync(file).size);