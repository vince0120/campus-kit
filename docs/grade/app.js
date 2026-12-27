'use strict';
(()=>{
 const {$,h,icon,download,toast}=Kit;
 const {plain,display,hundredths}=Grades;
 const {dropped,range,rounding,explanation,forecast,report}=GradeOutput;
 const dialog=$('dialog');
 const ids=['name','target','max','floor','step','rounding'];
 const group=(name='',weight='10',items='?',drop='0',method='equal')=>({name,weight,items,drop,method});
 const starter=()=>({name:'',target:'80',max:'100',floor:'0',step:'1',rounding:'none',groups:[group('平时成绩','40')]});
 const sample=()=>({...starter(),name:'工程制图',target:'85',floor:'50',groups:[
   group('随堂练习','20','18/20  9/10  13/20  24/25','1','points'),
   group('实验报告','15','82  75~95'),group('期中考试','15','86')]});
 let plan=null,raw=null,score=8200,demo=true,serial=0;
 function notice(message=''){
   $('error').hidden=!message;$('error').textContent=message;
 }
 function show(title,html){
   dialog.innerHTML='<div class="body"><div class="between"><h2 id="dialogTitle">'+h(title)+'</h2><button id="close" class="close" aria-label="关闭">'+icon('close')+'</button></div>'+html+'</div>';
   $('close').onclick=()=>dialog.close();dialog.showModal();
 }
 dialog.onclose=()=>{if(!dialog.open)dialog.replaceChildren();};
 function confirmAction(title,message,label,action){
   show(title,'<p>'+h(message)+'</p><button class="primary" id="accept">'+h(label)+'</button>');
   $('accept').onclick=()=>{dialog.close();action();};
 }
 function row(g,i){
   const field=(label,key,extra='')=>'<label class="field">'+label+'<input data-key="'+key+'" autocomplete="off" '+extra+' value="'+h(g[key])+'"></label>';
   return '<div class="group" data-idx="'+i+'"><div class="line">'+field('组名','name','maxlength="48" placeholder="第 '+(i+1)+' 组"')+
     field('占比 %','weight','inputmode="decimal" maxlength="8"')+
     '<button class="remove link" aria-label="移除第 '+(i+1)+' 组" data-remove="'+i+'">'+icon('close')+'</button></div>'+
     field('成绩（得分 / 满分）','items','maxlength="3000" placeholder="如 18/20  80~90  ?"')+
     '<div class="options"><select data-key="method" aria-label="第 '+(i+1)+' 组计分方式">'+
     '<option value="equal" '+(g.method==='equal'?'selected':'')+'>各次等权</option><option value="points" '+(g.method==='points'?'selected':'')+'>按总点数</option></select>'+
     '<label>去掉 <input data-key="drop" inputmode="numeric" maxlength="2" value="'+h(g.drop)+'" aria-label="第 '+(i+1)+' 组去掉次数"> 次</label></div></div>';
 }
 function paint(){
   $('groups').innerHTML=raw.groups.map(row).join('');
   $('add').disabled=raw.groups.length>=10;
 }
 function load(obj,isDemo=false){
   raw=obj;demo=isDemo;
   ids.forEach(id=>$(id).value=raw[id]);paint();run(true);
 }
 function read(){
   const obj=Object.fromEntries(ids.map(id=>[id,$(id).value]));
   obj.groups=[...$('groups').querySelectorAll('.group')].map(div=>
     Object.fromEntries(Array.from(div.querySelectorAll('[data-key]'),el=>[el.dataset.key,el.value])));
   return obj;
 }
 function run(reset=false){
   serial++;notice();
   raw=read();$('demo').hidden=!demo;
   try{plan=Grades.solve(raw);}
   catch(error){
     plan=null;$('save').disabled=$('template').disabled=true;$('weight').textContent='请核对';
     $('bad').hidden=false;$('why').textContent=error.message;$('results').hidden=true;
     $('peek').textContent='核对计分规则 ↓';
     $('mobileError').textContent=error.message;$('mobileError').hidden=false;
     return;
   }
   $('save').disabled=$('template').disabled=false;
   $('bad').hidden=true;$('results').hidden=false;
   const p=plan;
   $('weight').textContent='占总评 '+plain(p.weight)+'%';
   $('heading').textContent='总评 '+plain(p.target)+' · 期末最低分';
   $('mobileError').hidden=true;
   $('peek').textContent='总评 '+plain(p.target)+' 分 · '+(p.best===null?'卷面满分仍不够':p.safe===null?
     '最少 '+plain(p.best)+' 分，下限情景不可达':'卷面需 '+plain(p.best)+(p.safe===p.best?'':' 至 '+plain(p.safe))+' 分')+' ↓';
   const limit=(name,value,note)=>'<div class="outcome"><span>'+name+'</span>'+
     (value===null?'<b class="none">满分仍不够</b>':'<b class="'+(plain(value).length>5?'long':'')+'">'+plain(value)+'<em>分</em></b>')+
     '<small>'+note+'</small></div>';
   $('limits').innerHTML=limit('待定项取上限',p.best,'平时贡献 '+display(p.high)+' 分')+
     limit('待定项取下限',p.safe,'平时贡献 '+display(p.low)+' 分');
   const note=p.best===null?'按当前假设，即使待定项取上限，期末满分也达不到目标。':
     !p.unpublished?'平时分已确定，两种情况相同。':p.safe===null?'待定项取下限时卷面满分仍不够。请核实未出成绩和占比。':
     p.safe===p.best?'在当前范围内，待定成绩不改变最低卷面要求。':
     '共 '+p.unpublished+' 项待定。按下限准备，比按上限多考 '+plain(p.safe-p.best)+' 分。';
   $('resultNote').textContent=note+' 卷面门槛 '+plain(p.floor)+' 分，'+rounding(p.unit)+'。';
   $('basis').textContent=range(p.low,p.high)+' 分';
   $('components').innerHTML=p.groups.map(g=>'<div class="detail"><div class="between wrap"><b>'+h(g.title)+' · '+plain(g.weight)+'%</b>'+
     '<strong>贡献 '+range(g.low.points,g.high.points)+' 分</strong></div>'+
     '<small>得分率 '+range(g.low.percentage,g.high.percentage)+'% · '+dropped(g)+'</small></div>').join('')||
     '<p class="hint">没有平时成绩，期末考试占 100%。</p>';
   $('matrix').innerHTML='<div class="grow-row hint"><span>总评目标</span><span>待定取上限</span><span>待定取下限</span></div>'+
     p.targets.map(t=>'<div class="grow-row'+(p.target===t.goal?' active':'')+'"><button data-goal="'+t.goal+'" class="link" aria-pressed="'+(p.target===t.goal)+'">'+plain(t.goal)+'</button>'+
       [t.best,t.safe].map(v=>'<span>'+(v===null?'—':plain(v))+'</span>').join('')+'</div>').join('');
   if(reset)score=demo?8200:p.safe??p.best??p.max;
   score=Math.min(p.max,Math.max(0,Math.round(score/p.step)*p.step));
   $('slider').max=p.max/p.step;
   $('outOf').textContent='/ '+plain(p.max);
   $('marks').innerHTML=Array.from({length:5},(_,i)=>'<span>'+plain(Math.round(i*p.max/4))+'</span>').join('');
   const band=[],legend=[];
   function addRange(lo,hi,color,title){
     if(hi<=lo)return;
     band.push(color+' '+lo*100/p.max+'% '+hi*100/p.max+'%');
     legend.push('<span><i style="background:'+color+'"></i>'+title+'</span>');
   }
   addRange(0,p.floor,'#e8c4ab','未过卷面门槛');
   addRange(p.floor,p.best??p.max,'#d6e0db','未达目标');
   addRange(p.best??p.max,p.safe??p.max,'#f5c45d','看待定成绩');
   addRange(p.safe??p.max,p.max,'#45aa85','两端均达标');
   if(p.safe===p.max)legend.push('<span>满分时两端均达标</span>');
   $('slider').style.background='linear-gradient(90deg,'+band.join(',')+')';
   $('legend').innerHTML=legend.join('');
   predict();
 }
 function predict(keep=false){
   $('slider').value=score/plan.step;
   $('slider').setAttribute('aria-valuetext',plain(score)+' 分');
   if(!keep)$('score').value=plain(score);
   const f=forecast(plan,score);
   $('forecast').innerHTML='<div class="between wrap '+f.kind+'"><div>'+f.label+' <strong>'+h(f.score)+'</strong></div><b>'+f.message+'</b></div>';
 }
 function update(){
   demo=false;run();
 }
 for(const id of ids)$(id).oninput=update;
 $('groups').oninput=update;
 $('groups').onclick=e=>{
   const target=e.target.closest('[data-remove]');if(!target)return;
   const i=Number(target.dataset.remove),g=raw.groups[i];
   confirmAction('移除这一组？','移除「'+(g.name||'第 '+(i+1)+' 组')+'」后，期末占比会自动重算。','移除分组',()=>{
     raw.groups.splice(i,1);paint();update();
   });
 };
 $('add').onclick=()=>{
   if(raw.groups.length>=10)return;
   const remaining=plan?.weight??1000;
   const defaultWeight=remaining>1000?'10':remaining>1?plain(Math.floor(remaining/2)):'';
   raw.groups.push(group('',defaultWeight));paint();update();
   $('groups').lastElementChild.querySelector('[data-key=name]').focus();
 };
 $('matrix').onclick=e=>{
   if(!e.target.dataset.goal)return;
   $('target').value=plain(Number(e.target.dataset.goal));update();
   document.querySelector('.goal').scrollIntoView({block:'nearest'});
 };
 $('slider').oninput=()=>{score=Number($('slider').value)*plan.step;predict();};
 $('score').oninput=()=>{
   try{
     const n=hundredths($('score').value,'试算分数',plan.max);
     if(n%plan.step)throw Error('请按 '+plain(plan.step)+' 分的步长填写');
     score=n;predict(true);
   }catch(e){$('forecast').innerHTML='<p class="error">'+h(e.message)+'</p>';}
 };
 $('score').onblur=()=>{if(plan)predict();};

 $('proof').onclick=()=>{
   const p=plan;
   show('验算最低卷面分',
     '<p>总评 = 平时贡献 + 卷面得分 ÷ '+plain(p.max)+' × '+plain(p.weight)+'。'+rounding(p.unit)+'，再与目标 '+plain(p.target)+' 比较。卷面还须至少 '+plain(p.floor)+' 分。</p>'+
     ['high','low'].map(side=>'<h3>待定项取'+(side==='high'?'上':'下')+'限 · 平时贡献约 '+display(p[side],4)+'</h3><p>'+
       explanation(p,side==='high'?p.best:p.safe,side)+'</p>').join('')+
     '<p class="note">卷面按 '+plain(p.step)+' 分递增。界面显示近似数，临界判定使用分数运算。两端假设各项目同时达到对应端点。</p>');
 };
 $('export').onclick=()=>download('CampusKit-期末试算.txt','\ufeff'+report(plan,score));
 $('new').onclick=()=>confirmAction('新建课程？','将替换本页的计分设置和成绩。若需保留，请先下载课程文件。','新建课程',()=>load(starter()));
 $('restore').onclick=()=>confirmAction('恢复虚构示例？','将替换当前内容。','载入示例',()=>load(sample(),true));
 $('save').onclick=()=>download('CampusKit-课程试算.json',JSON.stringify(Grades.serialize(raw),null,2),'application/json');
 $('template').onclick=()=>confirmAction('下载不含个人分数的模板',
   '只保留占比、量尺、卷面门槛、计分方式、去掉次数、各次满分和锁定标记。课程和分组名称会去除或重新编号，成绩改成 ?，目标重设为 60。请检查规则后再分享。','下载空模板',()=>{
     download('CampusKit-计分模板.json',JSON.stringify(Grades.serialize(raw,true),null,2),'application/json');
   });
 $('load').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';
   if(!file)return;
   const ticket=++serial;
   try{
     if(file.size>256000)throw Error('请选择 256 KB 以内的课程或模板文件');
     const input=JSON.parse(await file.text());
     if(ticket!==serial||dialog.open)return;
     const course=Grades.read(input);
     confirmAction('打开'+(input.scope==='rules'?'计分模板':'课程文件')+'？','包含 '+course.groups.length+' 个分组。将替换本页的成绩和设置，原文件不变。','确认打开',()=>load(course));
   }catch(e){if(ticket===serial)notice(e instanceof SyntaxError?'文件格式错误，请打开工具生成的 JSON。':e.message);}
 };
 $('syntax').onclick=()=>show('怎么填平时分',
   '<ol><li>每次成绩之间用空格或逗号分隔。85 表示 85/100，9/10 表示满分 10 得了 9 分。</li>'+
   '<li>80~90 表示暂估 80 到 90 分。? 表示还未公布，允许 0 到满分。?/20 可以按满分 20 试算。空白字段会提示错误，缺交按 0 分时请明确填 0。</li>'+
   '<li>各次等权取每项得分率的平均值。按总点数用保留项的总得分除以总满分。两种方式都选去掉指定次数后得分率最高的组合。</li>'+
   '<li>在某项之前加 ! 表示必须计入，如 !18/20。去掉次数只作用于未锁定项。下限和上限情景可能去掉不同项目，见「平时分怎么算」。</li></ol>');
 $('help').onclick=()=>show('期末要几分怎么用',
   '<ol><li>按课程大纲填写总评目标、卷面满分、卷面门槛和最小计分步长。满分 150 的卷子若要求达到 60%，门槛请填原始分 90。</li>'+
   '<li>每组输入占总评的百分比和各次得分。期末占比自动补齐到 100%。按课程规则选择各次等权或按总点数。每组可去掉部分成绩。</li>'+
   '<li>看上限和下限两个情景，点「查看验算」核对最低分。试算时拖动滑杆或直接输入一个卷面分。总评判定可选不取整或最后四舍五入。</li>'+
   '<li>最多 10 个平时分组，每组 50 项，满分不超过 1000，数字最多两位小数。仅适用于组内同一计分方式、独立区间、无额外加分的线性加权课程。</li>'+
   '<li>保存课程含个人成绩，供自己使用。分享空模板不会带出个人分数和课程名。数据仅保留在本页，刷新前请下载。</li></ol>'+
   '<p class="note">若有期末替换期中、未过门槛直接记卷面分、去最高分、按排名调分等规定，请单独核对。工具仅把门槛视为达标的必要条件。</p>');
 load(sample(),true);
})();
