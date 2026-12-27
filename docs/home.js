'use strict';
(()=>{
 const {$}=Kit;
 const hints={meet:'组会 投票 约时间 课表 匹配 排期 日历 ics',due:'ddl 课表 备忘 截止日期 微信 QQ ics',bind:'作业照片 扫描 合并 图片 裁剪 打码 隐私 体积',rota:'宿舍 卫生 打扫 清洁 排班 值班 ics',folio:'搜索 页码 查找 考试 期末 讲义 课件',replay:'背书 录音 课程视频 时间戳 英语 srt vtt 闪卡'};
 const tiles=Array.from(document.querySelectorAll('.tile'));
 const lower=s=>s.normalize('NFKC').toLowerCase();
 const index=tiles.map(t=>{
   const slug=t.getAttribute('href').split('/')[0];
   return lower([t.querySelector('.caption').textContent,slug,hints[slug],t.dataset.keys].join(' '));
 });
 function filter(){
   const q=lower($('find').value).trim().split(/\s+/);
   let n=0;
   tiles.forEach((t,i)=>{t.hidden=!q.every(word=>index[i].includes(word));if(!t.hidden)n++;});
   $('total').textContent=(n===tiles.length?'共 '+n:'找到 '+n+' / '+tiles.length)+' 款工具';
   document.querySelector('.empty').hidden=!!n;
 }
 document.querySelector('.finder').hidden=false;
 $('shareHome').onclick=()=>Kit.copy('https://vince0120.github.io/campus-kit/','工具箱链接已复制，不含搜索词或个人数据');
 $('find').oninput=filter;
 $('unfilter').onclick=()=>{$('find').value='';filter();$('find').focus();};
 window.addEventListener('pageshow',filter);
 filter();
})();
