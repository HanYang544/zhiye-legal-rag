'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,file),'utf8');
const src=read('../../交付/知页法律论文助手.html');
const guide="<div id=\"guide\"><div id=\"guideCopy\" aria-live=\"polite\"><span id=\"where\"></span><span id=\"guideTitle\"></span><div id=\"guideText\"></div></div><div id=\"guideButtons\"><button id=\"backTour\">上一步</button><button id=\"playTour\">暂停</button><button id=\"nextTour\">下一步</button><button id=\"tryTour\">自己试试</button></div><div id=\"bar\"></div></div><div id=\"stage\" inert><div id=\"shade\" hidden></div>";
const demo=src.replace('<body>',()=>'<body>'+guide)
.replace('</style>',()=>read('tour.css')+'</style>')
.replace('<script type="application/json"', '</div><script type="application/json"')
.replace("$('dialog').showModal()", "activeGuide?$('dialog').show():$('dialog').showModal()")
.replace('<title>知页 · 法律论文阅读助手</title>','<title>知页 · 一分钟使用演示</title>')
.replace('</body>',()=>'<script>'+read('tour.js')+'</script></body>');
if(!demo.includes('activeGuide?')||!demo.includes('id="stage"'))throw Error('页面结构变化');
fs.writeFileSync(path.resolve(__dirname,'../../交付/法律论文助手使用演示.html'),demo);
