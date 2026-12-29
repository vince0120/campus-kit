'use strict';
(()=>{
 const {$,h,toast}=Kit,V=Views,dialog=$('dialog'),language=ViewLanguage;
 const tr=(zh,en)=>language.english?en:zh;
 const plural=(v,s)=>v+' '+s+(v===1?'':'s');
 const cubes=v=>tr(v+' 块',plural(v,'cube'));
 const names=()=>tr({front:'正视图',right:'右视图',top:'俯视图'},{front:'Front',right:'Right',top:'Top'});
 const captions=()=>tr({front:'左 → 右',right:'前 → 后',top:'上后 · 下前'},{front:'Left → right',right:'Front → back',top:'Back at top'});
 const stage=$('stage');
 let t,s,n,levels,pick=0,history=[],design=false,answer=false,drag=null,yaw=34,tilt=29;
 let shownCode='',book=[];
 const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const range=i=>s.floor[i]===s.most[i]?String(s.floor[i]):s.floor[i]+tr(' 至 ','–')+s.most[i];
 const pos=i=>{
   const x=i%n+1,y=Math.floor(i/n)+1;
   return tr('左起第 '+x+' 列，前起第 '+y+' 排','Column '+x+' from left, row '+y+' from front');
 };
 function dialogBox(title,body,action,submit){
   dialog.innerHTML='<form><div class="between"><h2>'+h(title)+'</h2><button type="button" class="close" id="close" aria-label="'+tr('关闭','Close')+'">'+Kit.icon('close')+'</button></div>'+
    body+'<p class="error" id="err" role="alert" hidden></p><button class="primary" id="accept">'+h(action)+'</button></form>';
   dialog.querySelector('form').onsubmit=ev=>{
     ev.preventDefault();
     try{if(submit)submit();else dialog.close();}catch(e){$('err').textContent=tr(e.message,'Check the full puzzle code, e.g. TV1-2-22-22-f.');$('err').hidden=false;}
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
   const current=V.project(n,levels),titles=names(),labels=captions();
   return Object.keys(titles).map(key=>{
     const cells=list(n*n,i=>{
       const u=i%n,v=n-1-Math.floor(i/n);
       const on=visible(t,key,u,v);
       if(paper)return '<div class="paper-cell '+(on?'on':'')+'"></div>';
       const has=visible(current,key,u,v),idx=key==='top'?v*n+u:u;
       const wrong=s.errors.some(e=>e.view===key&&e.i===idx&&(key==='top'||v>=e.actual&&v<e.expected));
       const trace=key==='top'?idx===pick:key==='front'?pick%n===u:Math.floor(pick/n)===u;
       const state=wrong?tr('错误','conflict'):on&&has?tr('符合','match'):on?tr('还缺','missing'):has?tr('多出','extra'):tr('空白','empty');
       const cls=wrong?'wrong':design?(on?'on':''):on?(has?'on':'miss'):(has?'over':'');
       const where=tr('，左起 '+(u+1)+'，下起 '+(v+1)+'，',', '+(u+1)+' from left, '+(v+1)+' from bottom, ');
       const label=titles[key]+where+(design?(on?tr('有','filled'):tr('无','empty')):state);
       return '<button data-view="'+key+'" data-u="'+u+'" data-v="'+v+'" class="'+cls+(trace&&!design?' trace':'')+'" aria-pressed="'+on+
        '" aria-label="'+label+'" '+(!design&&key!=='top'?'disabled':'')+'></button>';
     }).join('');
     return '<div class="tile"><h3>'+titles[key]+'</h3><div class="plane" style="--n:'+n+'">'+cells+'</div><small>'+labels[key]+'</small></div>';
   }).join('');
 }
 function scene(){
   const wrong=[];
   if(s.valid)for(let i=0;i<levels.length;i++)if(levels[i]>s.most[i])wrong.push(i);
   stage.innerHTML=Projector.scene(n,levels,yaw,tilt,pick,wrong,language.english);
 }
 function errors(){
   const titles=names();
   return s.errors.slice(0,3).map(e=>e.view==='top'?
    pos(e.i)+tr('应有方块，但侧面或正面要求这里为空。',' needs a cube, but the other views force this position to be empty.'):
    titles[e.view]+tr('左起第 '+(e.i+1)+' 列要求高 '+e.expected+'，另两面最多允许 '+e.actual+'。',
      ' column '+(e.i+1)+' needs height '+e.expected+', but the other views allow at most '+e.actual+'.')).join(' ');
 }
 function status(difference,all){
   if(!s.valid)return tr('题面无解。','No solution. ')+errors();
   if(design)return !s.max?tr('请先画出轮廓。','Draw a silhouette first.'):tr('当前题面可解。点选投影格子继续修改，或开始练习。','This puzzle has a solution. Edit more cells or start building.');
   if(!difference)return tr('三面都吻合。','All three views match. ')+(answer&&all===s.min?tr('已经用到了最少方块。','You used the fewest possible cubes.'):tr('还可以换一种搭法试试。','Try another build.'));
   return tr('与目标相差 '+difference+' 个投影格。点俯视图选列，检查还缺或多出的部分。',
    plural(difference,'cell')+(difference===1?' differs.':' differ.')+' Pick a stack in the top view and check the missing or extra cells.');
 }
 function analysis(){
   if(!s.valid)return '<p>'+tr('先改掉粉色叉号对应的矛盾，再计算搭法。','Resolve the pink crosses to see the analysis.')+'</p>';
   if(!answer)return '<p class="hint">'+tr('先独立搭一次。展开后可查看全部搭法的数量、最小值与最大值。','Try a build first. Show the analysis to see how many solutions there are and the range of cube counts.')+'</p>';
   const ways='<b>'+s.ways.toLocaleString('en-US')+'</b>',minWays='<b>'+s.minWays.toLocaleString('en-US')+'</b>';
   const explain=s.ways===1n?tr('只有一种搭法。','Only one build works.'):
    tr('共有 '+ways+' 种搭法，其中使用最少方块的有 '+minWays+' 种。',
      ways+' builds work. '+minWays+(s.minWays===1n?' uses':' use')+' the fewest cubes.');
   return '<div class="result"><div>'+tr('最少块数','Fewest')+'<b>'+s.min+'</b></div><div>'+tr('最多块数','Most')+'<b>'+s.max+'</b></div></div>'+
    '<p>'+explain+'</p><div class="actions"><button class="primary" data-solve="least">'+tr('搭出最少','Show minimum')+'</button>'+
    (s.minWays>1n?'<button class="soft" data-solve="other">'+tr('另一种最少','Another minimum')+'</button>':'')+
    '<button data-solve="most">'+tr('搭出最多','Show maximum')+'</button></div><p class="hint">'+
    tr('每个非空格的上限取正面列高、右面列高中较小的一个。每条有高度要求的视线，至少有一列要达到该高度。',
      'A stack cannot exceed the lower of its front and right limits. For each sightline, at least one stack must reach the required height.')+'</p>';
 }

 function shelf(difference){
   const code=V.encode(t);
   if(code!==shownCode){shownCode=code;book=[];}
   $('shelf').hidden=design||!s.valid||!s.max;
   const selected=book.indexOf(levels.join('')),full=book.length>=12;
   const complete=BigInt(book.length)===s.ways;
   $('finish').hidden=!complete;
   $('remember').textContent=selected>=0?tr('已收录','Collected'):tr('收录搭法','Add build');
   $('remember').disabled=!!difference||design||!s.valid||!s.max||selected>=0||full;
   $('found').textContent=complete?tr('已集齐 '+book.length+' 种搭法！','All '+book.length+' collected!'):
    full?tr('已收录 12 种，移除一项可继续收录。','12 builds stored. Remove one to make room.'):
    tr('已收录 '+book.length+' 种。三面吻合后可以收录，换题或刷新时清空。',
       book.length+' collected. Match all views to add a build. Changing puzzles or refreshing clears this list.');
   $('found').className=complete?'note pass':'hint';
   $('builds').innerHTML=book.map((code,j)=>{
      const values=[...code].map(Number);
      const rowOrder=list(n*n,i=>values[(n-1-Math.floor(i/n))*n+i%n]);
      const grid=list(n*n,i=>'<span style="--value:'+rowOrder[i]+'">'+(rowOrder[i]||'·')+'</span>').join('');
      const label=tr('恢复搭法 ','Restore build ')+(j+1)+', '+cubes(V.sum(values))+', '+
        tr('高度从后排到前排 ','heights from back to front ')+rowOrder.join(' ');
      return '<div class="piece"><button data-recall="'+j+'" aria-label="'+label+'" aria-pressed="'+(selected===j)+'"><span class="tiny" style="--n:'+n+'" aria-hidden="true">'+grid+
        '</span>'+cubes(V.sum(values))+'</button><button class="close" data-forget="'+j+'" aria-label="'+tr('移除搭法 ','Remove build ')+(j+1)+'">'+Kit.icon('close',13)+'</button></div>';
   }).join('');
 }
 $('remember').onclick=()=>{
   if($('remember').disabled)return;
   book.push(levels.join(''));draw();$('builds').lastElementChild.querySelector('[data-recall]').focus({preventScroll:true});
 };
 $('language').onclick=()=>{language.toggle();draw();};
 $('challenge').onclick=()=>$('code').click();
 function draw(){
   const difference=V.diff(t,V.project(n,levels)),all=V.sum(levels);
   $('amount').textContent=cubes(all);
   $('undo').disabled=!history.length;$('clear').disabled=!all;
   $('lower').disabled=!levels[pick];$('raise').disabled=levels[pick]>=n;
   $('level').textContent=levels[pick];
   $('location').textContent=pos(pick);
   $('explain').textContent=answer&&s.valid?(s.most[pick]?
     tr('这一列可取 '+range(pick)+' 层。其他列也要满足三视图。','Allowed height here is '+range(pick)+'. Other stacks must still match the views.'):
     tr('这里必须留空。','Leave this position empty.')):tr('先在高度表里选一列，再点数字设置高度。','Pick a stack in the grid, then choose its height.');
   $('levels').innerHTML=list(n+1,k=>'<button class="'+(levels[pick]===k?'soft':'')+'" aria-label="'+tr('设为 '+k+' 层','Set height to '+k)+'" data-level="'+k+'">'+k+'</button>').join('');
   $('heights').style.setProperty('--n',n);
   $('heights').innerHTML=list(n*n,i=>{
     const index=(n-1-Math.floor(i/n))*n+i%n,l=levels[index];
     return '<button data-pick="'+index+'" aria-pressed="'+(pick===index)+'" aria-label="'+pos(index)+tr('，'+l+' 层',', height '+l)+'" class="'+
      (l?'filled ':'')+(pick===index?'chosen':'')+'">'+(l||'·')+'</button>';
   }).join('');
   $('targets').innerHTML=planes();
   $('drawing').hidden=!design;
   $('design').textContent=design?tr('结束编辑','Done editing'):tr('自己出题','Design a puzzle');
   $('design').setAttribute('aria-pressed',String(design));
   $('practice').disabled=!s.valid||!s.max;
   $('print').disabled=!s.valid||!s.max;
   document.querySelector('.key').hidden=design;
   $('status').className=!s.valid?'error':difference||design?'note':'note pass';
   $('status').textContent=status(difference,all);
   $('reveal').textContent=answer?tr('收起分析','Hide analysis'):tr('展开分析','Show analysis');
   $('reveal').disabled=!s.valid;
   $('answer').innerHTML=analysis();
   shelf(difference);scene();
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
   if(d.recall!==undefined)replace([...book[Number(d.recall)]].map(Number));
   if(d.forget!==undefined){
     book.splice(Number(d.forget),1);draw();
     if(ev.detail===0)($('builds').querySelector('[data-recall]')||$('remember')).focus({preventScroll:true});
   }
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
 $('practice').onclick=()=>{if(!s.valid||!s.max)return;load(t);toast(tr('已按俯视图铺好第一层，试着补足其余高度','The first layer is in place. Add the remaining cubes.'));};
 $('derive').onclick=()=>{t=V.project(n,levels);s=V.solve(t);draw();};
 $('empty').onclick=()=>{t=V.project(n,Array(n*n).fill(0));s=V.solve(t);draw();};
 $('reveal').onclick=()=>{answer=!answer;draw();};


 function prepareSheet(withKey){
   function grid(a){
     return '<div class="plane print-grid" style="--n:'+n+'">'+list(n*n,i=>'<div class="paper-cell">'+(a?a[(n-1-Math.floor(i/n))*n+i%n]:'')+'</div>').join('')+'</div>';
   }
   const solution=(title,levels)=>'<h3>'+title+' · '+cubes(V.sum(levels))+'</h3><section>'+grid(levels)+
     '<svg viewBox="0 0 560 376">'+Projector.scene(n,levels,34,29,-1,[],language.english)+'</svg></section>';
   $('sheet').innerHTML='<h1>'+tr('三视图练习','Three-view worksheet')+'</h1><p>'+tr('题码 ','Puzzle ')+h(V.encode(t))+tr('　　姓名 ','　　 Name ')+'______________</p>'+
    '<p>'+tr('每列从地面连续向上堆放，最高 '+n+' 层。深色格表示该方向能看到方块。请在高度表里写出满足这三个轮廓的一种搭法，空位记 0。',
      'Stack cubes from the ground up with no gaps. Each stack can be up to '+n+' cubes tall. A dark cell means a cube is visible in that direction. Write one possible height grid. Use 0 for an empty cell.')+'</p>'+
    '<div class="tiles">'+planes(true)+'</div><h2>'+tr('高度表 · 上后，下前','Height grid · Back at top, front at bottom')+'</h2>'+grid()+
    '<p>'+tr('最少需要 ______ 块，最多可以使用 ______ 块。能否找到第二种搭法？',
      'Fewest cubes ______  Most cubes ______  Is a second build possible?')+'</p>'+
    (withKey?'<div class="print-answer"><h2>'+tr('参考答案','Answer key')+'</h2><p>'+
     tr('共有 '+s.ways+' 种，使用最少方块的有 '+s.minWays+' 种。','Total builds · '+s.ways+'　Minimum-size builds · '+s.minWays)+'</p>'+
     solution(tr('最少','Minimum'),s.least)+(s.min!==s.max?solution(tr('最多','Maximum'),s.most):'')+'</div>':'');
 }
 window.addEventListener('beforeprint',()=>{if(!$('sheet').childElementCount)prepareSheet(false);});
 window.addEventListener('afterprint',()=>$('sheet').replaceChildren());
 $('print').onclick=()=>dialogBox(tr('打印练习','Print worksheet'),
   '<p>'+tr('题面包含三面轮廓、空白高度表与题码。使用浏览器打印对话框也可以保存为 PDF。',
     'Includes the three silhouettes, a blank height grid and the puzzle code. You can save a PDF in the print dialog.')+
   '</p><label><input id="withKey" type="checkbox"> '+tr('另附一页参考答案','Add a separate answer key')+'</label>',
   tr('打印','Print'),()=>{const yes=$('withKey').checked;dialog.close();prepareSheet(yes);window.print();});
 async function copy(value){
   if(!language.english)return Kit.copy(value);
   try{await navigator.clipboard.writeText(value);/* browser event */document.dispatchEvent(new Event('campuskit:output'));toast('Copied');}
   catch{
     dialogBox('Copy this text','<textarea id="clipboard" aria-label="Puzzle code or link" readonly>'+h(value)+'</textarea>','Done');
     $('clipboard').select();
   }
 }
 $('code').onclick=()=>{
   const code=V.encode(t);
   dialogBox(tr('分享或导入题目','Share or load a puzzle'),
    '<label class="field">'+tr('题码或题目链接','Puzzle code or link')+'<input id="inputCode" spellcheck="false" maxlength="256" value="'+h(code)+'"></label>'+
     '<div class="actions"><button id="copyCode" type="button">'+tr('复制当前题码','Copy current code')+'</button><button id="copyLink" type="button">'+tr('复制练习链接','Copy puzzle link')+'</button></div>'+
     '<p class="hint">'+tr('仅含三面轮廓，不含你的搭法。链接打开在线版。也可以把题码粘贴到离线版，点击导入。',
       'The code contains only the three silhouettes. Your build stays here. Links open the online tool. You can paste a code into the offline file too.')+'</p>',
     tr('导入并练习','Load puzzle'),()=>{const q=V.decode($('inputCode').value);dialog.close();load(q);});
   $('copyCode').onclick=()=>{dialog.close();copy(code);};
   $('copyLink').onclick=()=>{dialog.close();copy('https://vince0120.github.io/campus-kit/views/'+tr('','?lang=en')+'#'+code);};
 };
 $('help').onclick=()=>dialogBox(tr('怎么练习','How to practice'),tr(
  '<p>每列从地面连续堆起，不能悬空。高度表的第 1 排靠前，正视图从前往后看，右视图从右往左看。俯视图只记录哪些位置有方块。</p>'+
  '<p>点模型或高度表选一列，设置高度。蓝格已符合，黄色斜纹还缺，粉色叉号多出。深色边框用于定位所选列。</p>'+
  '<p>三面吻合后可以收录搭法并对比高度表。只在当前页面保留，最多 12 种。改变题面或刷新会清空。自己出题时如果有矛盾，会列出达不到的高度。</p>'+
  '<p class="hint">答案按固定观察方向计数。允许相互分离的柱子。仅比对轮廓，无法复原一般机械零件的工程图。</p>',
  '<p>Build each stack from the ground up, with no gaps. Row 1 is at the front. Look from the front for the front view and from the right for the right view. The top view only shows which cells are occupied.</p>'+
  '<p>Pick a stack in the model or the height grid. Set its height. Blue cells match, stripes show missing cubes and crosses mark extras. Dark borders trace the selected stack.</p>'+
  '<p>Match all three views to collect a build. Compare up to 12 different grids. Changing the puzzle or reloading clears the collection. Design mode highlights impossible heights.</p>'+
  '<p class="hint">Viewing directions stay fixed when counting. Separate stacks are allowed. The exercise compares only silhouettes and cannot reconstruct general engineering drawings.</p>'),tr('明白了','Got it'));
 function link(){
   if(!location.hash){example();return;}
   try{load(V.decode(location.hash));}
   catch{example();toast(tr('链接中的题码无效，已显示示例','Invalid code. Showing the example.'));}
 }
 window.addEventListener('hashchange',link);link();
})();
