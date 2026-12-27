'use strict';
const LabLanguage=(()=>{
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const tr=(cn,eng)=>en?eng:cn;
 const title=()=>tr('实验不确定度','Uncertainty Lab');
 const example=id=>({
   ruler:tr('同尺测距','Ruler'),pendulum:tr('单摆测 g','Pendulum'),density:tr('圆柱密度','Density'),
   gum:tr('电阻与电抗','AC circuit'),curve:tr('一阶失效','Zero slope'),new:tr('新建','Blank')
 })[id];
 function header(){
   document.documentElement.lang=en?'en':'zh-CN';
   document.title=title()+' · CampusKit';
   document.querySelector('.crumb').textContent=title();
   const {$,icon}=Kit;
   $('lang').textContent=tr('EN','中文');$('help').innerHTML=icon('info')+tr('使用说明','Help');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=tr('离线下载','Offline kit');links[1].textContent=tr('反馈问题','Feedback');
   document.querySelector('footer>span').innerHTML=icon('lock',15)+tr('数据在本机处理','Processed on this device');
   $('title').textContent=title();
   $('subtitle').textContent=tr('粘贴读数，核对单位。看看重复测量、仪器和共用误差源各占多少。','Paste readings, check units and see how repeated trials and shared sources affect the result.');
   $('open').innerHTML=icon('upload')+tr('打开实验','Open');
   $('save').textContent=tr('保存副本','Save');
   $('export').innerHTML=icon('download')+tr('导出结果','Export');
   $('inputTitle').textContent=tr('测量数据','Measurements');
   $('inputNote').textContent=tr('读数用空格分隔。点每行的设置可添加仪器分量或指定配对组。','Separate readings with spaces. Row settings add instrument terms or paired trials.');
   $('paste').textContent=tr('粘贴表格','Paste table');
   $('addInput').innerHTML=icon('plus',15)+tr('变量','Input');
   $('commonTitle').textContent=tr('共享来源','Shared sources');
   $('addSource').innerHTML=icon('plus',15)+tr('添加来源','Add source');
   $('commonNote').textContent=tr('同一来源增加一个标准差时，各读数会改变多少？减小填负数，单位跟随变量。','Each row is one shared source. Give its signed standard effect in each input’s unit.');
   $('outputTitle').textContent=tr('计算公式','Formulas');
   $('syntax').textContent=tr('函数与单位','Functions & units');
   $('addOutput').innerHTML=icon('plus',15)+tr('结果','Output');
   $('kLabel').textContent=tr('包含因子 k','Coverage factor k');
   $('targetNote').textContent=tr('输出单位留空时自动换算为 SI。k 仅用于计算扩展不确定度。','Blank target units use SI. The factor k applies only to expanded uncertainty.');
   $('privacy').textContent=tr('仅供实验课学习。数据保留在当前页，刷新前请保存副本。','For classroom use. Save a copy before reloading. No data is stored automatically.');
   $('share').textContent=tr('分享原始例题','Share original example');
   $('reset').textContent=tr('清空新建','Start over');
 }
 function toggle(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
 }
 const type=key=>({
   none:tr('无独立分量','None'),standard:tr('标准不确定度 u','Standard uncertainty u'),
   half:tr('均匀分布半宽 ±a','Uniform half-width ±a'),step:tr('数显分辨力 Δ','Display step Δ'),
   expanded:tr('扩展不确定度 U','Expanded uncertainty U')
 })[key];
 const kind=key=>({
   repeat:tr('均值','Mean'),paired:tr('配对组','Paired'),instrument:tr('仪器','Device'),common:tr('共享','Shared')
 })[key];
 function error(e){
   const msg={
     range:tr('数值超出可计算范围，检查量级和单位','Value outside numeric range. Check units'),
     formula:tr('公式格式有误，请写出乘号并检查括号','Check the formula. Include multiplication signs and match parentheses'),
     number:tr('需要十进制数字，支持 1.2e-3','Use decimal numbers such as 1.2e-3'),
     exponent:tr('指数只接受 −12 到 12 的整数','Exponents must be integers from −12 to 12'),
     unit:tr('不能识别单位，请查看函数与单位','Unknown unit. Check Functions & units'),
     sumUnit:tr('只有量纲相同的量才能相加减','Addition requires matching dimensions'),
     rootUnit:tr('开方后需要整数次量纲','Roots must leave whole unit powers'),
     unitless:tr('该函数要求无量纲输入，角度可填 deg 或 rad','This function needs dimensionless input. Use deg or rad for angles'),
     outUnit:tr('目标单位的量纲与公式不匹配','Output unit does not match the formula'),
     domain:tr('取值超出函数范围或在此处不可导','Undefined or non-differentiable here'),
     unknown:tr('公式只能引用已定义的输入变量','Formulas may reference defined inputs only'),
     name:tr('名称限英文开头的 1–12 位字母、数字、下划线，避开函数名和 pi','Use 1–12 ASCII letters, digits or underscores. Start with a letter. Avoid functions and pi'),
     duplicate:tr('变量或结果重名','Duplicate input or output name'),
     readings:tr('每列填写 1–1000 个数字，不留空格位','Each series needs 1–1,000 numeric observations without gaps'),
     format:tr('请检查输入内容或实验文件格式','Check the inputs or project file format'),
     size:tr('最多 10 个输入、6 个结果、6 项共享来源','Limit of 10 inputs, 6 outputs and 6 shared sources'),
     source:tr('来源名称不能为空、重名或以运算符开头','Give sources unique names without leading operators'),
     pair:tr('配对组至少需两列、两行，各列等长且同轮对齐','Pairing needs two or more equal-length columns with at least two aligned trials'),
     negative:tr('独立分量的大小不能为负','Instrument magnitude must be nonnegative'),
     factor:tr('包含因子需大于 0，且不超过 100','Set a coverage factor greater than 0 and at most 100'),
     header:tr('表头用变量名和方括号单位，例如 L[cm]','Use column labels such as L[cm]'),
     row:tr('这一行有缺项、非数字或列数错误','Missing, nonnumeric or extra cell on row')
   }[e.code]||tr('读取失败，请检查文件或选项','Could not read this file or selection');
   return msg+(e.info?' · '+e.info:'');
 }
 function warning(key){
   return ({
    noSpread:tr('当前没有非零不确定度分量。请检查读数和仪器信息。','No nonzero uncertainty components. Check readings and instrument terms.'),
    divide:tr('分母在两个标准不确定度内可触及零。请检查模型。','The denominator can reach zero within two standard uncertainties. Check the model.'),
    pole:tr('角度接近正切函数的极点。','The angle is close to a tangent pole.'),
    root:tr('输入接近开方或对数的定义域边缘。','A root or logarithm is close to its domain boundary.'),
    corner:tr('绝对值输入接近折点。','The absolute value is near its kink.'),
    curved:tr('曲率较大。一阶合成可能失准，请检查原模型或用其他方法复核。','Curvature is substantial. Verify the first-order estimate with another method.'),
    cancelled:tr('一阶影响相互抵消。请核实同源关系和方向。','First-order effects cancel. Verify shared sources and signs.'),
    flat:tr('一阶灵敏度为零。请区分同一变量抵消和函数在该点斜率为零。','Zero sensitivity. Check for exact cancellation or a function with zero slope.')
   })[key];
 }
 return {tr,header,toggle,title,example,type,kind,error,warning,en:()=>en};
})();
