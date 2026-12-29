'use strict';
// Generate public link previews from the existing illustrations. This
// script never opens personal files. Run after adding a new catalog tile.
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','docs');
const site='https://vince0120.github.io/campus-kit/';
const cards=require('../docs/english.js').cards;
const hooks={
 rally:['两块场地，下一组谁上？','羽毛球场两侧各站两名球员，候场牌写着 03 和 04'],
 shelf:['README 里的图，交上去能打开吗？','文档里的图片和文件夹用一段勾选的连线相接'],
 quote:['原文写的是 18，还是 1.8？','放大镜正对文献中高亮的一句原文'],
 loop:['你能用六道题走回起点吗？','两张彩色题卡用箭头相连，右卡下方有对勾'],
 backrow:['坐到最后一排，图例还能看清吗？','投影仪幕布上有折线，放大镜在右侧的图例上'],
 copycheck:['都是六个文件，拷齐了吗？','两只文件夹之间有双向箭头，右边的文件夹有一个勾'],
 notice:['两个截止日都在，谁要提前交？','两份通知并排，旧版中的一行被划掉，新版中的一行打了勾'],
 lines:['黑白打印后，哪条线是你的？','三条折线配圆点、方块和三角标记，各自的名称在线尾分开排放'],
 mend:['录音漏了一句，如何从备份补回来？','两路录音上下对齐，框出主录音的空白，箭头从下方的备份波形指向缺口'],
 split:['训练和验证，真的是两批人吗？','验证记录 B03 经同一原片连到 B02，再经参与者编号连到训练记录 B01'],
 hours:['还剩 24 分钟，4 人都排得上吗？','两人自愿合讲，桌牌显示 2 号、3 号，下面是 1 号和暂离的 4 号'],
 duplex:['四张纸，漏扫了哪一面？','正面 1、3、5、7 和背面 2、6、8 排成两行，第 4 面用加号和虚线框标出'],
 meter:['住了四晚，要补三十元电费吗？','预付电表上显示六十元，下面用分段彩条画出换宿前后各人的入住时间'],
 flow:['两份简历，为什么只有一份读乱了？','双栏简历上的绿色和橙色序号沿文字提取顺序在左右栏间来回跳动'],
 swing:['单摆往返一次，怎么有两个峰？','同一只摆下方画着两条曲线，绿色的一轮往返对应橙色的两个峰'],
 apply:['这封面试邀请对应哪个岗位？','蓝色信封里露出一封标记申请编号的回信，旁边是已勾选的日历'],
 dorm:['门够宽，行李怎么还过不去？','俯视双人宿舍，行李路线沿着床和收纳箱之间的窄口拐弯'],
 curve:['训练重启，哪个高分还能用？','两条训练曲线在恢复点分开，橙色虚线的峰值落在旧分支上'],
 gutter:['封面多一页，内侧留白还对吗？','翻开的报告有几行字伸入橙色装订区，右页有一张柱状图'],
 rank:['多一个名额，给哪里才有用？','四位学生连向 A、B 两项课题，其中一条虚线通向新增的一个名额'],
 xref:['交稿前，查查「表 1」还指向哪儿','一页报告上，箭头从旧编号 1 指向新编号 2，右上角有绿色书签'],
 gap:['40 秒听完一段课，能省下多少停顿？','深绿色录音波形，高亮两段停顿，精听版缩至 23.86 秒'],
 poster:['四张 A4 印海报，怎样避开二维码？','观星活动的蓝色海报分成四块，橙色行星穿过中间的拼接线'],
 swap:['两门课要一起换，谁能和我调班？','上排绿色 A、B、C 三个教学班接力轮换，下排橙色 1、2 两个班互换'],
 notes:['想把讲者备注印在课件旁边？','两张带绿色和橙色条形图的课件图，右边对应两栏备注文字，右下角写着 W'],
 duo:['两份字幕，分句对不上？','上方英文 measure a shadow 分成两段，下方中文量一量影子对应一段紫色色条'],
 stack:['表格里有图，怎么一起带进 Anki？','叠起的复习卡上画着波形和波长符号，右下角写着 .apkg'],
 mask:['讲义画满高亮，怎么考自己？','神经元示意图上遮住两处标注，深绿色框标着当前题号 1'],
 grid:['课表只有截图，怎么加到日历？','五列彩色课表里圈出周一的课，右下角标出 08:00 的上课时间'],
 ocr:['整份讲义都是图片，怎么搜词？','书页中一行标成黄色，下方放大镜圈出需要核对的词'],
 spread:['课本两页合扫，手机怎么看？','书本的第 12、13 页沿着书脊分成两页，分割线可以拖动'],
 circuit:['一台仪器停用，怎么换站？','三个小组依次前往 A、B、C 工位，右下角标有完成记号'],
 fit:['模型太长，斜着放得下吗？','九槽理线梳旋转 45 度，斜放在方形打印平台内'],
 notebook:['助教解压后，读得到数据吗？','Python 笔记本里运行编号从 5 退回 3，旁边有待打包的 CSV'],
 deck:['换到教室电脑，视频还能播放吗？','PPTX 文档连向单独的 MP4 视频，虚线上有一个感叹号'],
 shuttle:['首程晚 5 分钟，还能赶上课吗？','两班校园巴士在同一站换乘，分别于 08:15 和 08:38 发车'],
 burst:['两张连拍，哪张更清楚？','两张风筝照片，放大对比编号的清晰度'],
 calibrate:['R² 超过 0.999，直线就合适吗？','标定直线旁的残差在两端偏高、中间偏低'],
 cue:['老师第二次讲到这页，是在几分几秒？','同一张讲义在录屏中出现两次，点击时间即可回看'],
 rooms:['换一次教室，能多学 47 分钟？','两间自习室的空闲时段与换场后的学习时间'],
 audit:['都是 28 次课，怎么还漏了一节？','两份总数相同的课表，一次遗漏和一次重复'],
 meet:['全组都有空的时间在哪儿？','一张彩色空闲时间表'],
 due:['从群消息里捞出截止日期','一张带日期的课程通知'],
 replay:['听不清的那一句，再听一次','音频波形与片段时间'],
 bind:['几张作业照，合成一份小文件','重叠的作业纸张与文件大小'],
 rota:['舍友临时有事，值日怎么换？','四张轮班代号卡'],
 folio:['把复习提纲变成课件页码表','书页和页码标签'],
 collect:['对着名单查漏交和重交','带对勾的收件清单'],
 share:['几个人垫过钱，最后谁转给谁？','带金额的分账小票'],
 plan:['先试排，看看哪两个班会撞课','三天的课程格与选中标记'],
 pitch:['每人讲多久，换谁接着讲？','带倒计时的演示页'],
 motion:['从一段视频量出小球的加速度','小球的抛物线轨迹'],
 cite:['正文里引用的论文都在库里吗？','文献条目和引用标记'],
 pair:['同一批样本，两次实验差多少？','两组读数与差值标记'],
 review:['离考试还剩几段完整的时间？','按日期安排的复习时段'],
 credits:['下学期还缺哪门必修课？','学分进度示意图'],
 scrub:['发照片前，看看里面藏了什么','带遮挡区域的照片'],
 survey:['反向题有没有忘记倒过来算？','三个评分条和反向计分标记'],
 grade:['给平时分一个范围，倒推期末分','当前分数与总评目标'],
 handout:['一边看课件，一边留空写笔记','带笔记栏的拼印纸张'],
 peer:['有人缺席，谁能补上这份互评？','两行评阅者和任务编号'],
 bubble:['自己出卷，拍下答题卡核对','纸质答题卡上的填涂圆点'],
 dedupe:['同一篇论文，从几个库搜到了？','重叠的文献卡片'],
 screen:['分头读摘要，找出意见不同的篇目','两份筛选标记'],
 vote:['先举卡，再讨论，谁改了答案？','三张朝向不同的黑白投票卡'],
 uncertainty:['同一把尺的零点误差会抵消吗？','测量读数与误差区间'],
 sync:['字幕越播越早，标两句调回来','重新对齐的两行时间轨道'],
 receipt:['一张发票，对上哪几笔付款？','付款金额与票据'],
 changes:['换了考场，还是改了时间？','两版考场安排的对照'],
 slots:['多开一个面试名额，放在哪场？','面试预约时段表'],
 board:['两张都被挡住，能补全板书吗？','一块写有公式的黑板'],
 plot:['从图表里读出坐标和误差棒','有取点标记的折线图'],
 links:['一组课堂链接，做成投屏卡','标有序号的二维码投屏卡'],
 mix:['32 人换组 10 轮，搭档不重复','四个彩色圆点组成两轮不同搭档'],
 delta:['课件换了版，笔记里的页码呢？','旧第 3 页与新第 4 页的采样率对照']
};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function tags(slug,name,desc){
 const [english,detail,,both]=cards[slug];
 const url=site+slug+'/';
 const [hook,art]=hooks[slug];
 const title=name+' · '+english+' | CampusKit';
 const info=desc+' '+detail+(both?'':' Chinese UI.');
 const alt='CampusKit '+name+' · '+english+'。'+art+'。'+hook;
 return [
   '<!-- link preview -->',
   '<link rel="canonical" href="'+url+'">',
   '<meta property="og:type" content="website">',
   '<meta property="og:site_name" content="CampusKit">',
   '<meta property="og:url" content="'+url+'">',
   '<meta property="og:title" content="'+esc(title)+'">',
   '<meta property="og:description" content="'+esc(info)+'">',
   '<meta property="og:image" content="'+site+'cards/'+slug+'.png">',
   '<meta property="og:image:width" content="1280">',
   '<meta property="og:image:height" content="640">',
   '<meta property="og:image:alt" content="'+esc(alt)+'">',
   '<meta name="twitter:card" content="summary_large_image">',
   '<!-- end preview -->'
 ].join('\n');
}
function sitemap(){
 const urls=[site,site+'tour.html',...Object.keys(cards).sort().map(s=>site+s+'/')];
 return ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
   ...urls.map(url=>'  <url><loc>'+url+'</loc></url>'),'</urlset>',''].join('\n');
}
const style=[
 'body{background:#103e37;color:#122f2c;min-height:640px;position:relative;isolation:isolate;width:1280px;height:640px;overflow:hidden}',
 '.promo{position:absolute;inset:0;display:grid;align-items:center;grid-template-columns:1fr 519px;gap:30px;padding:59px 64px 59px 76px}',
 '.promo::before{content:"";position:absolute;inset:0;z-index:-1;background-image:radial-gradient(#d5f4d025 1.4px,transparent 1.8px);background-size:24px 24px;mask-image:linear-gradient(110deg,transparent 36%,#000)}',
 '.promo .copy{align-self:stretch;display:flex;flex-direction:column;color:#fff;justify-content:space-between;min-width:0}',
 '.logo{display:flex;align-items:center;gap:14px;font:700 39px/1.05 "Segoe UI",sans-serif;letter-spacing:-1.7px}',
 '.logo svg{width:52px;height:52px}.logo svg rect{fill:#19715b}',
 '.promo h1{font-size:91px;letter-spacing:-3px;white-space:nowrap;color:#efffd2;line-height:1.26;margin:0 0 4px;font-weight:700}',
 '.promo h2{color:#acdac9;font:600 32px/1.3 "Segoe UI",sans-serif;letter-spacing:-.35px}',
 '.promo p{font-size:36px;line-height:1.4;letter-spacing:-.02em;margin-top:34px;white-space:nowrap}',
 '.promo .fine{display:flex;align-items:center;gap:17px;font-weight:500;color:#d2eeeb;font-size:24px}',
 '.promo .fine b{font-size:19px;color:#d6ff89}',
 '.paperArt{border-radius:40px;overflow:hidden;width:519px;height:440px;display:grid;place-items:center;transform:rotate(3deg);box-shadow:0 15px 28px #05221c35;position:relative}',
 '.paperArt .art{width:310px;height:265px;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(1.72)}'
].join('\n');
async function render(output,slugs){
 const {chromium}=require('playwright');
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage({viewport:{width:1280,height:640},deviceScaleFactor:1});
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.join(root,'index.html')).href);
   const list=await p.evaluate(()=>{
     const entries={};
     for(const tile of document.querySelectorAll('.tile')){
       const slug=tile.getAttribute('href').split('/')[0];
       const name=tile.querySelector('h2').firstChild.textContent.trim();
       const desc=tile.querySelector('.caption p').textContent.trim();
       const art=tile.querySelector('.art').cloneNode(true);
       art.classList.add(...Array.from(tile.classList).filter(n=>n!=='tile'&&n!=='card'));
       entries[slug]={name,desc,art:art.outerHTML};
     }
     const mark=document.querySelector('.brand svg').cloneNode(true);
     document.body.innerHTML='<section class="promo"><div class="copy"><div class="logo">CampusKit</div><div><h1></h1><h2></h2><p></p></div><div class="fine">无需注册<b>·</b>本机处理<b>·</b>离线可用</div></div><div class="paperArt"></div></section>';
     document.querySelector('.logo').prepend(mark);
     return entries;
   });
   await p.addStyleTag({content:style});
   let total=0;
   for(const slug of slugs){
     const {name,desc,art}=list[slug],en=cards[slug][0],hook=hooks[slug][0];
     const sizes=await p.evaluate(async data=>{
       document.querySelector('.paperArt').innerHTML=data.art;
       for(const [key,val] of [['h1',data.name],['h2',data.en],['p',data.hook]])document.querySelector('.promo '+key).textContent=val;
       await document.fonts.ready;
       const sizes=[];
       for(const sel of ['h1','h2','p']){
         const el=document.querySelector('.promo '+sel);
         el.style.fontSize='';
         let px=parseFloat(getComputedStyle(el).fontSize);
         while(el.scrollWidth>el.clientWidth&&px>24)el.style.fontSize=--px+'px';
         if(el.scrollWidth>el.clientWidth)throw Error(data.name+' overflows');
         sizes.push(px);
       }
       return sizes;
     },{name,art,en,hook});
     assert.ok(sizes[0]>=75&&sizes[1]>=28&&sizes[2]>=30,slug+' small type '+sizes.join('/'));
     const file=path.join(output,slug+'.png');
     const png=await p.screenshot({path:file,animations:'disabled'});
     assert.ok(png.length<1000000,slug+' needs a smaller PNG');
     total+=png.length;
   }
   console.log(slugs.length+' rendered share cards, '+total+' bytes');
   return list;
 }finally{await browser.close();}
}

async function main(){
 const args=process.argv.slice(2);
 const slugs=Object.keys(cards).filter(slug=>slug!=='views');
 assert.deepEqual(Object.keys(hooks).sort(),slugs.slice().sort(),'Add a one-line prompt and art description to scripts/social.cjs');
 const output=path.join(root,'cards');
 await fs.mkdir(output,{recursive:true});
 const selected=args.length?slugs.filter(slug=>args.includes(slug)):slugs;
 assert.ok(selected.length>0&&(!args.length||selected.length===args.length),'Use one or more catalog slugs');
 const catalog=await render(output,selected);
 for(const slug of selected){
   const f=path.join(root,slug,'index.html');
   const raw=(await fs.readFile(f,'utf8')).replace(/\r\n/g,'\n');
   const next=raw.replace(/<!-- link preview -->[\s\S]*?<!-- end preview -->\n/,'');
   assert.ok(!/property="og:|rel="canonical"/.test(next),'Existing preview for '+slug);
   const {name,desc}=catalog[slug];
   const replaced=next.replace('<title>',()=>tags(slug,name,desc)+'\n<title>');
   assert.notEqual(replaced,next,slug+' title');
   if(raw!==replaced)await fs.writeFile(f,replaced);
 }
 await fs.writeFile(path.join(root,'sitemap.xml'),sitemap());
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={hooks,tags,sitemap};
