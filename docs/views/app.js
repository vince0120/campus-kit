'use strict';
(()=>{
 const {$,h,copy,toast}=Kit,V=Views,dialog=$('dialog');
 const titles={front:'正视图',right:'右视图',top:'俯视图'};
 const captions={front:'左 → 右',right:'前 → 后',top:'上后 · 下前'};
 const caption='x 从左到右，y 从前到后，第 1 排靠前。';
 const stage=$('stage');
 let t,s,n,levels,pick=0,history=[],design=false,answer=false,drag=null,yaw=34,tilt=29;
 const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const range=i=>s.floor[i]===s.most[i]?String(s.floor[i]):s.floor[i]+' 至 '+s.most[i];
 const pos=i=>'左起第 '+(i%n+1)+' 列，前起第 '+(1+Math.floor(i/n))+' 排';
 function dialogBox(title,body,action,submit){
   dialog.innerHTML='<form><div class="between"><h2>'+h(title)+'</h2><button type="button" class="close" id="close" aria-label="关闭">'+Kit.icon('close')+'</button></div>'+
    body+'<p class="error" id="err" role="alert" hidden></p><button class="primary" id="accept">'+h(action)+'</button></form>';
   dialog.querySelector('form').onsubmit=ev=>{
     ev.preventDefault();
     try{if(submit)submit();else dialog.close();}catch(e){$('err').textContent=e.message;$('err').hidden=false;}
   };
   $('close').onclick=()=>dialog.close();
   dialog.showModal();
 }
 function load(q,shown=false,initial){
   s=V.solve(q);t=q;n=q.n;levels=initial?.slice()||t.top.slice();
   pick=Math.max(0,levels.indexOf(Math.max(...levels)));history=[];design=!s.valid;answer=shown;
   $('size').value=n;yaw=34;tilt=29;
   draw();
 }
 function example(){
   const a=[1,1,0,0,1,2,1,0,0,2,3,1,0,0,2,2];
   load(V.project(4,a),true,a);pick=6;draw();
 }
 function replace(hs){
   if(hs.every((v,i)=>v===levels[i]))return;
   history.push(levels.slice());if(history.length>120)history.shift();
   levels=hs.slice();draw();
 }
 function setHeight(value){
   if(value<0||value>n)return;
   const next=levels.slice();next[pick]=value;replace(next);
 }
 function visible(q,key,u,v){return key==='top'?!!q.top[v*n+u]:q[key][u]>v;}
 function planes(paper=false){
   const current=V.project(n,levels);
   return Object.keys(titles).map(key=>{
     const cells=list(n*n,i=>{
       const u=i%n,v=n-1-Math.floor(i/n);
       const on=visible(t,key,u,v);
       if(paper)return '<div class="paper-cell '+(on?'on':'')+'"></div>';
       const has=visible(current,key,u,v),idx=key==='top'?v*n+u:u;
       const wrong=s.errors.some(e=>e.view===key&&e.i===idx&&(key==='top'||v>=e.actual&&v<e.expected));
       const trace=key==='top'?idx===pick:key==='front'?pick%n===u:Math.floor(pick/n)===u;
       const state=wrong?'错误':on&&has?'符合':on?'还缺':has?'多出':'空白';
       const cls=wrong?'wrong':design?(on?'on':''):on?(has?'on':'miss'):(has?'over':'');
       return '<button data-view="'+key+'" data-u="'+u+'" data-v="'+v+'" class="'+cls+(trace&&!design?' trace':'')+'" aria-pressed="'+on+
        '" aria-label="'+titles[key]+'，左起 '+(u+1)+'，下起 '+(v+1)+'，'+(design?(on?'有':'无'):state)+'" '+(!design&&key!=='top'?'disabled':'')+'></button>';
     }).join('');
     return '<div class="tile"><h3>'+titles[key]+'</h3><div class="plane" style="--n:'+n+'">'+cells+'</div><small>'+captions[key]+'</small></div>';
   }).join('');
 }
 function scene(){
   const wrong=[];
   if(s.valid)for(let i=0;i<levels.length;i++)if(levels[i]>s.most[i])wrong.push(i);
   stage.innerHTML=Projector.scene(n,levels,yaw,tilt,pick,wrong);
 }
 function errors(){
   return s.errors.slice(0,3).map(e=>e.view==='top'?pos(e.i)+'应有方块，但侧面或正面要求这里为空。':
    titles[e.view]+'左起第 '+(e.i+1)+' 列要求高 '+e.expected+'，另两面最多允许 '+e.actual+'。').join(' ');
 }
 function draw(){
   const difference=V.diff(t,V.project(n,levels)),all=V.sum(levels);
   $('amount').textContent=all+' 块';
   $('undo').disabled=!history.length;$('clear').disabled=!all;
   $('lower').disabled=!levels[pick];$('raise').disabled=levels[pick]>=n;
   $('level').textContent=levels[pick];
   $('location').textContent=pos(pick);
   $('explain').textContent=answer&&s.valid?(s.most[pick]?'这一列可取 '+range(pick)+' 层。其他列也要满足三视图。':'这里必须留空。'):'先在高度表里选一列，再点数字设置高度。';
   $('levels').innerHTML=list(n+1,k=>'<button class="'+(levels[pick]===k?'soft':'')+'" aria-label="设为 '+k+' 层" data-level="'+k+'">'+k+'</button>').join('');
   $('heights').style.setProperty('--n',n);
   $('heights').innerHTML=list(n*n,i=>{
     const index=(n-1-Math.floor(i/n))*n+i%n,l=levels[index];
     return '<button data-pick="'+index+'" aria-pressed="'+(pick===index)+'" aria-label="'+pos(index)+'，'+l+' 层" class="'+
     (l?'filled ':'')+(pick===index?'chosen':'')+'">'+(l||'·')+'</button>';
   }).join('');
   $('targets').innerHTML=planes();
   $('drawing').hidden=!design;
   $('design').textContent=design?'结束编辑':'自己出题';
   $('design').setAttribute('aria-pressed',String(design));
   $('practice').disabled=!s.valid||!s.max;
   $('print').disabled=!s.valid||!s.max;
   document.querySelector('.key').hidden=design;
   $('status').className=!s.valid?'error':difference||design?'note':'note pass';
   $('status').textContent=!s.valid?'题面无解。'+errors():design?(!s.max?'请先画出轮廓。':'当前题面可解。点选投影格子继续修改，或开始练习。'):
    !difference?'三面都吻合。'+(answer&&all===s.min?'已经用到了最少方块。':'还可以换一种搭法试试。'):
    '与目标相差 '+difference+' 个投影格。点俯视图选列，检查还缺或多出的部分。';
   $('reveal').textContent=answer?'收起分析':'展开分析';
   $('reveal').disabled=!s.valid;
   $('answer').innerHTML=!s.valid?'<p>先改掉粉色叉号对应的矛盾，再计算搭法。</p>':!answer?'<p class="hint">先独立搭一次。展开后可查看全部搭法的数量、最小值与最大值。</p>':
    '<div class="result"><div>最少块数<b>'+s.min+'</b></div><div>最多块数<b>'+s.max+'</b></div></div>'+
    '<p>'+(s.ways===1n?'只有一种搭法。':'共有 <b>'+s.ways.toLocaleString('en-US')+'</b> 种搭法，其中使用最少方块的有 <b>'+s.minWays.toLocaleString('en-US')+'</b> 种。')+'</p>'+
    '<div class="actions"><button class="primary" data-solve="least">搭出最少</button>'+(s.minWays>1n?'<button class="soft" data-solve="other">另一种最少</button>':'')+
    '<button data-solve="most">搭出最多</button></div><p class="hint">每个非空格的上限取正面列高、右面列高中较小的一个。每条有高度要求的视线，至少有一列要达到该高度。</p>';
   scene();
 }
 function change(view,u,v){
   if(!design){
     if(view==='top'){pick=n*v+u;draw();}
     return;
   }
   if(view==='top')t.top[n*v+u]^=1;
   else t[view][u]=t[view][u]===v+1?v:v+1;
   s=V.solve(t);answer=false;draw();
 }
 function rotate(delta){yaw=(yaw+delta+360)%360;scene();}
 stage.addEventListener('pointerdown',ev=>{
   if(drag||ev.button!==0)return;
   stage.setPointerCapture(ev.pointerId);
   drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,yaw,tilt,cell:ev.target.closest('[data-cell]')?.dataset.cell,moved:false};
 });
 stage.addEventListener('pointermove',ev=>{
   if(drag?.id!==ev.pointerId)return;
   const x=ev.clientX-drag.x,y=ev.clientY-drag.y;
   if(!drag.moved&&Math.hypot(x,y)<4)return;
   drag.moved=true;yaw=(drag.yaw+x*.53)%360;tilt=Math.max(10,Math.min(78,drag.tilt+y*.36));scene();
 });
 stage.addEventListener('pointerup',ev=>{
   if(drag?.id!==ev.pointerId)return;
   if(!drag.moved&&drag.cell!==undefined){pick=Number(drag.cell);draw();}
   drag=null;
 });
 stage.addEventListener('lostpointercapture',()=>{drag=null;});
 document.addEventListener('click',ev=>{
   const btn=ev.target.closest('button');
   if(!btn)return;
   const d=btn.dataset;
   if(d.pick!==undefined){pick=Number(d.pick);draw();}
   if(d.level!==undefined)setHeight(Number(d.level));
   if(d.yaw)rotate(Number(d.yaw));
   if(d.solve&&s.valid)replace(s[d.solve]);
   if(d.view)change(d.view,Number(d.u),Number(d.v));
   if(ev.detail===0&&!btn.isConnected){
     const selectors=[...Object.entries(d)].map(([k,v])=>'[data-'+k+'="'+v+'"]').join('');
     if(selectors)document.querySelector(selectors)?.focus({preventScroll:true});
   }
 });
 $('home').onclick=()=>{yaw=34;tilt=29;scene();};
 $('raise').onclick=()=>setHeight(levels[pick]+1);
 $('lower').onclick=()=>setHeight(levels[pick]-1);
 $('undo').onclick=()=>{if(history.length){levels=history.pop();draw();}};
 $('clear').onclick=()=>replace(Array(n*n).fill(0));
 $('another').onclick=()=>load(V.generate(Number($('size').value)));
 $('size').onchange=()=>$('another').click();
 $('example').onclick=example;
 $('design').onclick=()=>{design=!design;if(design)answer=false;draw();};
 $('practice').onclick=()=>{if(!s.valid||!s.max)return;load(t);toast('已按俯视图铺好第一层，试着补足其余高度');};
 $('derive').onclick=()=>{t=V.project(n,levels);s=V.solve(t);draw();};
 $('empty').onclick=()=>{t=V.project(n,Array(n*n).fill(0));s=V.solve(t);draw();};
 $('reveal').onclick=()=>{answer=!answer;draw();};

 function prepareSheet(withKey){
   function grid(a){
     return '<div class="plane print-grid" style="--n:'+n+'">'+list(n*n,i=>'<div class="paper-cell">'+(a?a[(n-1-Math.floor(i/n))*n+i%n]:'')+'</div>').join('')+'</div>';
   }
   const solution=(title,levels)=>'<h3>'+title+' · '+V.sum(levels)+' 块</h3><section>'+grid(levels)+'<svg viewBox="0 0 560 376">'+Projector.scene(n,levels)+'</svg></section>';
   $('sheet').innerHTML='<h1>三视图练习</h1><p>题码 '+h(V.encode(t))+'　　姓名 ______________</p>'+
    '<p>每列从地面连续向上堆放，最高 '+n+' 层。深色格表示该方向能看到方块。请在高度表里写出满足这三个轮廓的一种搭法，空位记 0。</p>'+
    '<div class="tiles">'+planes(true)+'</div><h2>高度表 · 上后，下前</h2>'+grid()+
    '<p>最少需要 ______ 块，最多可以使用 ______ 块。能否找到第二种搭法？</p>'+
    (withKey?'<div class="print-answer"><h2>参考答案</h2><p>共有 '+s.ways+' 种，使用最少方块的有 '+s.minWays+' 种。</p>'+
     solution('最少',s.least)+(s.min!==s.max?solution('最多',s.most):'')+'</div>':'');
 }
 window.addEventListener('beforeprint',()=>{if(!$('sheet').childElementCount)prepareSheet(false);});
 window.addEventListener('afterprint',()=>$('sheet').replaceChildren());
 $('print').onclick=()=>dialogBox('打印练习',
   '<p>题面包含三面轮廓、空白高度表与题码。使用浏览器打印对话框也可以保存为 PDF。</p><label><input id="withKey" type="checkbox"> 另附一页参考答案</label>',
   '打印',()=>{const yes=$('withKey').checked;dialog.close();prepareSheet(yes);window.print();});
 $('code').onclick=()=>{
   const code=V.encode(t);
   dialogBox('分享或导入题目',
    '<label class="field">题码或题目链接<input id="inputCode" spellcheck="false" maxlength="256" value="'+h(code)+'"></label>'+
     '<div class="actions"><button id="copyCode" type="button">复制当前题码</button><button id="copyLink" type="button">复制练习链接</button></div>'+
     '<p class="hint">仅含三面轮廓，不含你的搭法。链接打开在线版。也可以把题码粘贴到离线版，点击导入。</p>',
     '导入并练习',()=>{const q=V.decode($('inputCode').value);dialog.close();load(q);});
   $('copyCode').onclick=()=>{dialog.close();copy(code);};
   $('copyLink').onclick=()=>{dialog.close();copy('https://vince0120.github.io/campus-kit/views/#'+code);};
 };
 $('help').onclick=()=>dialogBox('怎么练习',
  '<p>同样大小的方块堆在方格底板上，每列必须从地面连续堆到指定高度。'+caption+'正视图从前往后看，右视图从右往左看。俯视图只记录每个位置有没有方块。</p>'+
  '<p>点模型或高度表选一列，设置高度。蓝格已符合，黄色斜纹还缺，粉色叉号多出。投影格上的深色边框用于定位所选列。</p>'+
  '<p>切换到自己出题，设定三个目标轮廓。若有矛盾会列出达不到的高度。换题会重置本次练习，想保留题面请先复制题码。</p>'+
  '<p class="hint">答案按固定观察方向计数。允许相互分离的柱子。只检查是否有方块投影到该格，不能用于一般机械零件的工程图重建。</p>','明白了');
 function link(){
   if(!location.hash){example();return;}
   try{load(V.decode(location.hash));}
   catch{example();toast('链接中的题码无效，已显示示例');}
 }
 window.addEventListener('hashchange',link);link();
})();
