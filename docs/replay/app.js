'use strict';
(() => {
  const {$,h,icon,toast,download}=Kit;
  const T=Transcript;
  const pageSize=40;
  let title='数据结构 · 栈与队列',demo=true,changed=false,editing=-1,offset=0,starter=false;
  const lesson=[
    '栈与队列都可以用数组或链表来实现。','二者的区别在于，允许插入和删除的位置不同。',
    '在栈中，入栈和出栈都发生在栈顶。','所以最后放进去的元素，会最先被取出来。',
    '这条规则叫做后进先出，简称 LIFO。','队列则不同，元素从队尾进入，从队头离开。',
    '这样就能保证最早进入的元素先被取出，我们把它称为先进','先出，也就是 FIFO。',
    '可以把队列想成大家在食堂窗口排队。','依次入队 A、B、C，第一次出队取到的是 A。',
    '如果同样的三个元素按顺序入栈，第一次出栈取到的就是 C。','广度优先搜索可以用队列保存待访问的结点。',
    '先发现的结点先处理，才能按层向外扩展。','深度优先搜索可以通过递归或者显式的栈来实现。'
  ];
  let cues=lesson.map((text,i)=>({a:i*7000,b:i*7000+6600,text}));
  let cards=[{first:2,last:4,front:'栈为什么是后进先出？',back:'入栈和出栈都在栈顶进行，新元素位于旧元素上方。',known:false}];
  let idx=T.index(cues),hits=[],pageNum=0,first=6,last=7,original,mediaURL='',segment=null,frame,working=false;
  const video=$('video');
  const range=(a,b)=>T.clock(a)+' – '+T.clock(b);
  const current=()=>({title,cues,cards,offset});
  const safeName=()=>title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/\.+$/,'').trim()||'CampusKit-replay';
  function info(msg,bad=false){
    $('status').className=bad?'error':'note';
    $('status').textContent=msg;$('status').hidden=!msg;
  }
  function popup(title,html){
    const d=$('dialog');
    d.innerHTML='<div class="body"><div class="between"><h2 id="dialogName">'+h(title)+'</h2><button class="close" id="close" aria-label="关闭">'+icon('close')+'</button></div>'+html+'<div id="dialogError" class="error" role="alert" hidden></div></div>';
    d.setAttribute('aria-labelledby','dialogName');
    $('close').onclick=()=>d.close();
    if(!d.open)d.showModal();
  }
  function err(id,e){$(id).hidden=false;$(id).textContent=e.message;}
  function heading(){
    $('title').textContent=title;$('demo').hidden=!demo;
    $('total').textContent=cues.length+' 条 · '+T.clock(cues.reduce((n,c)=>Math.max(c.b,n),0));
    document.title=title+' · 回听卡';
    $('shift').value=String(offset);
  }
  function drawHits(){
    const q=$('query').value.trim();
    $('matched').textContent=q?'找到 '+hits.length+' 个片段':'按字幕顺序排列';
    const start=pageNum*pageSize;
    $('results').innerHTML=hits.slice(start,start+pageSize).map(({first:a,last:b},i)=>{
      const text=T.excerpt(cues,a,b).text;
      const pos=q?text.toLowerCase().indexOf(q.toLowerCase()):-1;
      const left=pos>95?pos-60:0;
      let body=pos<0?h(text.slice(0,240)):(left?'…':'')+h(text.slice(left,pos))+'<mark>'+h(text.slice(pos,pos+q.length))+'</mark>'+h(text.slice(pos+q.length,pos+q.length+100));
      if (pos<0?text.length>240:pos+q.length+100<text.length)body+='…';
      return '<button class="hit" data-hit="'+(start+i)+'" aria-pressed="'+(a>=first&&b<=last)+'"><span class="time">'+T.clock(cues[a].a)+'</span><p>'+body+(b>a?'<span class="tag">跨 '+(b-a+1)+' 条</span>':'')+'</p></button>';
    }).join('')||'<p class="hint">没有匹配，试试更短的原句。卡片区保留上次选择。</p>';
    $('pager').hidden=hits.length<=pageSize;
    $('page').textContent=(pageNum+1)+' / '+Math.ceil(hits.length/pageSize);
    $('prev').disabled=!pageNum;$('next').disabled=start+pageSize>=hits.length;
  }
  function search(){
    hits=T.find(idx,$('query').value);
    pageNum=0;drawHits();$('results').scrollTop=0;
  }
  function showExcerpt(){
    const x=T.excerpt(cues,first,last);
    $('range').textContent=range(x.a,x.b);
    $('excerpt').textContent=x.text;
    for(const b of $('results').querySelectorAll('[data-hit]')) {
      const hit=hits[+b.dataset.hit];b.setAttribute('aria-pressed',String(hit.first>=first&&hit.last<=last));
    }
    $('earlier').disabled=first===0||last-first>=100;
    $('later').disabled=last===cues.length-1||last-first>=100;
    $('reset').disabled=first===original.first && last===original.last;
    $('listen').disabled=!mediaURL;
    $('listen').title=mediaURL?'播放当前片段':'先关联本地录课文件';
    $('cardError').hidden=true;
  }
  function finishEditing(){
    starter=false;editing=-1;$('cancel').hidden=true;$('add').textContent='加入卡组';
    $('front').value='';$('back').value='';$('cardError').hidden=true;
  }
  function hasDraft(){return !starter&&(editing>=0||$('front').value.trim()||$('back').value.trim());}
  $('front').oninput=$('back').oninput=()=>{starter=false;};
  function select(a,b,force=false){
    if(b-a>100){toast('匹配片段过长，请缩短检索词');return false;}
    if(!force&&hasDraft()&&!confirm('切换片段会清空当前制卡草稿，继续吗？'))return false;
    stop();finishEditing();
    first=a;last=b;original={first,last};
    const needle=$('query').value.trim();
    $('mask').value=needle&&T.normalized(T.excerpt(cues,a,b).text).includes(T.normalized(needle))?needle:'';
    showExcerpt();drawHits();
    return true;
  }
  function makeCloze(){
    try {
      const c=T.cloze($('excerpt').textContent,$('mask').value);
      if(c.front.length>1200)throw Error('问题过长，请缩小片段范围');
      if(!starter&&($('front').value||$('back').value)&&!confirm('用挖空结果覆盖制卡区的文字吗？'))return;
      starter=false;
      $('front').value=c.front;$('back').value=c.back;$('cardError').hidden=true;
    } catch(e){err('cardError',e);}
  }
  function drawDeck(){
    $('deckName').textContent='我的卡组 · '+cards.length;
    $('known').textContent=cards.length?'掌握 '+cards.filter(c=>c.known).length+' 张':'';
    $('practice').disabled=!cards.length;
    $('cards').innerHTML=cards.map((c,i)=>'<div class="flash"><div class="grow"><p>'+h(c.front)+'</p><small>'+T.clock(cues[c.first].a)+(c.known?' · 已掌握':' · 待复习')+'</small></div><div class="actions">'+
      '<button class="link" data-edit="'+i+'" aria-label="编辑第 '+(i+1)+' 张">'+icon('edit')+'</button>'+
      '<button class="link" data-remove="'+i+'" aria-label="删除第 '+(i+1)+' 张">'+icon('trash',16)+'</button></div></div>').join('')||'<p class="hint">选择字幕，写下一个问题，或把关键词挖空后加入卡组。</p>';
  }
  $('query').oninput=search;
  $('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&hits.length)select(hits[0].first,hits[0].last);};
  $('all').onclick=()=>{$('query').value='';search();};
  $('prev').onclick=()=>{pageNum--;drawHits();$('results').scrollTop=0;};
  $('next').onclick=()=>{pageNum++;drawHits();$('results').scrollTop=0;};
  $('results').onclick=e=>{
    const el=e.target.closest('[data-hit]');if(!el)return;
    const x=hits[+el.dataset.hit];
    if(select(x.first,x.last)&&matchMedia('(max-width:800px)').matches)$('maker').scrollIntoView({block:'start'});
  };
  $('earlier').onclick=()=>{stop();first--;showExcerpt();};
  $('later').onclick=()=>{stop();last++;showExcerpt();};
  $('reset').onclick=()=>{stop();first=original.first;last=original.last;showExcerpt();};
  document.addEventListener('selectionchange',()=>{
    const sel=window.getSelection();
    if(!sel||sel.isCollapsed||!$('excerpt').contains(sel.anchorNode)||!$('excerpt').contains(sel.focusNode))return;
    const word=sel.toString().trim();if(word.length>0&&word.length<=180)$('mask').value=word;
  });
  $('cloze').onclick=makeCloze;
  $('quote').onclick=()=>{
    if($('excerpt').textContent.length>3000){err('cardError',Error('原文过长，请缩小片段范围'));return;}
    if(starter||!$('back').value||confirm('用原文覆盖当前答案？')){starter=false;$('back').value=$('excerpt').textContent;}
  };
  $('cancel').onclick=finishEditing;
  $('add').onclick=()=>{
    try {
      const c={first,last,front:$('front').value.trim(),back:$('back').value.trim(),known:false};
      T.validateCard(c,cues.length);
      if(cards.some((x,i)=>i!==editing && x.front===c.front))throw Error('题面已存在，请修改问题或编辑已有卡片');
      if(editing>=0)cards[editing]=c;
      else{
        if(cards.length>=500)throw Error('单份项目最多 500 张卡片，请另存后拆分');
        cards.push(c);
      }
      changed=true;finishEditing();drawDeck();toast('已加入卡组，关闭页面前请保存项目');
    }catch(e){err('cardError',e);}
  };
  $('cards').onclick=e=>{
    const target=e.target.closest('button');if(!target)return;
    if (target.dataset.edit!=null){
      const n=+target.dataset.edit,c=cards[n];
      if(!select(c.first,c.last))return;
      editing=n;$('cancel').hidden=false;$('add').textContent='保存修改';
      $('front').value=c.front;$('back').value=c.back;
      $('maker').scrollIntoView({block:'start'});
    }else if(target.dataset.remove!=null){
      const n=+target.dataset.remove;
      if(!confirm('删除这张卡片？'))return;
      if(n===editing)finishEditing();else if(n<editing)editing--;
      cards.splice(n,1);changed=true;drawDeck();
    }
  };
  function stop(){
    if(segment)video.pause();
    segment=null;cancelAnimationFrame(frame);$('stopClip').hidden=true;
  }
  function checkEnd(){
    if(!segment || video.seeking)return;
    if(video.currentTime>=segment.b || video.ended){
      if($('loop').checked){
        video.currentTime=segment.a;
        video.play().catch(()=>stop());
      } else stop();
    }
  }
  function tick(){
    checkEnd();
    if(segment&&!video.paused)frame=requestAnimationFrame(tick);
  }
  video.addEventListener('play',()=>{cancelAnimationFrame(frame);tick();});
  video.addEventListener('timeupdate',checkEnd);
  video.addEventListener('ended',checkEnd);
  video.addEventListener('error',()=>{if(mediaURL){disconnect();info('此媒体无法播放，请改用浏览器支持的本地音视频文件。',true);}});
  video.addEventListener('loadedmetadata',()=>{
    $('mediaNote').textContent='时长 '+T.clock(Math.round(video.duration*1000))+'。正偏移让播放位置向后移。';
    $('player').classList.toggle('audio',!video.videoWidth);
  });
  function play(a,b){
    const report=e=>{
      if($('dialog').open)err('dialogError',e);else toast(e.message);
    };
    try{
      stop();
      if(!mediaURL||!Number.isFinite(video.duration))throw Error('请先关联可播放的本地录课');
      segment=T.clip(T.excerpt(cues,a,b),offset,+$('lead').value,video.duration);
      video.currentTime=segment.a;
      video.playbackRate=+$('speed').value;
      $('stopClip').hidden=false;
      video.play().catch(e=>{stop();report(e);});
    }catch(e){report(e);}
  }
  function disconnect(){
    stop();video.pause();
    const old=mediaURL;mediaURL='';
    video.removeAttribute('src');video.load();
    if(old)URL.revokeObjectURL(old);
    $('player').hidden=true;$('listen').disabled=true;
  }
  $('listen').onclick=()=>play(first,last);
  $('stopClip').onclick=stop;
  $('unload').onclick=disconnect;
  $('mediaBtn').onclick=()=>$('mediaFile').click();
  $('mediaFile').onchange=()=>{
    const f=$('mediaFile').files[0];if(!f)return;
    $('mediaFile').value='';
    if(/\.(?:m3u8?|pls|html?|svg|mpd)$/i.test(f.name)){info('请选单个本地媒体文件。',true);return;}
    disconnect();info('');mediaURL=URL.createObjectURL(f);
    $('filename').textContent=f.name;$('player').hidden=false;
    video.src=mediaURL;showExcerpt();
  };
  $('speed').onchange=()=>{video.playbackRate=+$('speed').value;};
  $('shift').onchange=()=>{
    stop();
    const v=+$('shift').value;
    if(!Number.isFinite(v)||Math.abs(v)>3600){$('shift').value=String(offset);toast('偏移范围为正负 3600 秒');return;}
    offset=v;changed=true;
  };
  function install(data,isDemo=false){
    if((changed||hasDraft())&&!confirm('导入将替换当前字幕和卡组，未保存的改动会丢失。继续吗？'))return false;
    disconnect();
    ({title,cues,cards,offset}=data);
    idx=T.index(cues);demo=isDemo;changed=false;
    $('query').value='';heading();search();select(0,0,true);drawDeck();return true;
  }
  function loadSubtitles(raw,name) {
    const out=T.parse(raw);
    if(!install({title:name.slice(0,80).trim()||'新课程',cues:out.cues,cards:[],offset:0}))return;
    const summary='已读入 '+cues.length+' 条字幕。'+(out.ignored?'跳过 '+out.ignored+' 处无效内容。':'')+(out.estimated?'文本按下一时间点估算结束，最长 30 秒，末条默认 6 秒。':'')+'需要回听时，请关联本地录课。';
    info(summary,!!out.ignored);
  }
  $('load').onclick=()=>{
    popup('打开课程资料','<button class="primary" id="pickFile">'+icon('upload')+'选择字幕或项目文件</button>'+
      '<p class="hint">支持 UTF-8 的 SRT、VTT、带时间戳的 TXT，以及回听卡 JSON 项目。先导入字幕，再关联媒体。</p>'+
      '<hr class="rule"><label class="field">也可以粘贴带时间码的文本<textarea id="pasteText" rows="6" placeholder="[00:04] 今天讨论两种数据结构。&#10;[00:10] 栈遵循后进先出原则。" maxlength="3000000"></textarea></label>'+
      '<label class="field">课程名<input id="course" maxlength="80" placeholder="例如 数据结构第五讲"></label><button class="soft" id="useText">使用粘贴的字幕</button>');
    $('pickFile').onclick=()=>$('sourceFile').click();
    $('useText').onclick=()=>{
      try {loadSubtitles($('pasteText').value,$('course').value);$('dialog').close();}
      catch(e){err('dialogError',e);}
    };
  };
  $('sourceFile').onchange=async()=>{
    const f=$('sourceFile').files[0];if(!f||working)return;
    working=true;$('sourceFile').value='';
    try {
      const isProject=/\.json$/i.test(f.name);
      if(f.size>(isProject?16:3)*1024*1024)throw Error('字幕最大 3 MB，项目最大 16 MB');
      const raw=await f.text();
      if(isProject) {
        if (install(T.restore(raw)))info('项目已恢复。媒体文件没有保存在项目中，请重新关联。');
      }else loadSubtitles(raw,f.name.replace(/\.[^.]+$/,''));
      $('dialog').close();
    }catch(e){if($('dialog').open)err('dialogError',e);else info(e.message,true);}
    finally{working=false;}
  };
  $('rename').onclick=()=>{
    popup('修改课程名','<input id="newTitle" aria-label="课程名" maxlength="80" required><button class="primary" id="commitTitle">确定</button>');
    $('newTitle').value=title;
    $('commitTitle').onclick=()=>{
      const s=$('newTitle').value.trim();
      if(!s){err('dialogError',Error('请输入课程名'));return;}
      title=s;changed=true;heading();$('dialog').close();
    };
  };
  $('save').onclick=()=>{
    popup('保存与导出',
      (hasDraft()?'<div class="error">当前还在编辑。未加入卡组的草稿不会导出。</div>':'')+
      '<p class="hint">已保存的 '+cards.length+' 张卡片。项目包含完整字幕、卡片、掌握记录和偏移量，不包含录音或视频。下次从“导入字幕”打开。</p>'+
      '<button class="primary" id="project">'+icon('download')+'保存项目 .json</button>'+
      '<hr class="rule"><p class="hint">Markdown 带原文和时间码。Anki 文件包含题面、答案、课程名和时间码，按制表符分隔。分享前请检查内容。</p>'+
      '<div class="actions"><button id="notes">Markdown 笔记</button><button id="anki">Anki 卡片 .tsv</button></div>'+
      '<p class="hint">用<a id="toStack" target="_blank" rel="noopener noreferrer" href="'+Kit.toolLink('stack')+'">口袋卡包 ↗</a>打开 TSV，给题目配图后可打包成 Anki .apkg。</p>');
    $('notes').disabled=$('anki').disabled=!cards.length;
    $('project').onclick=()=>{
      try{
        const raw=T.project(current());
        if(new Blob([raw]).size>16*1024*1024)throw Error('项目超过 16 MB，请拆分课程后保存');
        download(safeName()+'.replay.json',raw,'application/json;charset=utf-8');
        changed=false;
      }catch(e){err('dialogError',e);}
    };
    $('notes').onclick=()=>download(safeName()+'.md',T.notes(current()),'text/markdown;charset=utf-8');
    $('anki').onclick=()=>{
      try {download(safeName()+'.tsv',T.anki(current()),'text/tab-separated-values;charset=utf-8');}
      catch(e){err('dialogError',e);}
    };
  };
  function quiz(list,i=0,correct=0) {
    stop();
    if(i===list.length) {
      const missed=list.filter(x=>!x.known);
      popup('本轮结束','<p class="question">答对 '+correct+' / '+list.length+'</p><p class="hint">'+(missed.length?'还有 '+missed.length+' 张可以再练一次。':'本轮全部掌握。')+'保存项目可保留进度。</p>'+
        '<button class="primary" id="again">'+(missed.length?'只练没记住的':'再练一轮')+'</button><button class="link" id="done">回到卡组</button>');
      $('again').onclick=()=>quiz(missed.length?missed:list);
      $('done').onclick=()=>$('dialog').close();
      return;
    }
    const c=list[i];
    popup('自测 · '+(i+1)+' / '+list.length,
      '<progress value="'+i+'" max="'+list.length+'" aria-label="本轮进度"></progress><p class="question">'+h(c.front)+'</p>'+
      '<button id="reveal" class="primary">看答案</button>'+
      '<div class="stack" id="revealed" hidden><hr class="rule"><p class="answer">'+h(c.back)+'</p>'+
      '<div class="between"><strong>'+h(T.clock(cues[c.first].a,true))+'</strong><button class="soft" id="relisten">回听原声</button></div>'+
      '<p id="reviewSource">'+h(T.excerpt(cues,c.first,c.last).text)+'</p>'+
      '<div class="actions"><button id="wrong">没记住</button><button class="primary" id="right">记住了</button></div></div>');
    $('reveal').onclick=()=>{$('reveal').hidden=true;$('revealed').hidden=false;$('wrong').focus();};
    $('relisten').disabled=!mediaURL;
    $('relisten').onclick=()=>play(c.first,c.last);
    const grade=ok=>{c.known=ok;changed=true;drawDeck();quiz(list,i+1,correct+Number(ok));};
    $('wrong').onclick=()=>grade(false);
    $('right').onclick=()=>grade(true);
  }
  $('practice').onclick=()=>{
    const pending=cards.filter(c=>!c.known);
    quiz(pending.length?pending:cards);
  };
  $('dialog').addEventListener('close',stop);
  $('help').onclick=()=>popup('从录课到复习卡',
    '<p>先导入字幕或带时间码的转写文本，可选关联本地音视频。这里不做语音转写。请只处理获准使用的课程资料。</p>'+
    '<p>搜索原句，按回车选第一处匹配。检索忽略大小写、空格和常见标点，能跨相邻字幕，间隔超过 10 秒会分开。公式和标点请查看原文核实。</p>'+
    '<p>点开片段，可向前后各扩展几句。选中原文关键词或输入后点“一键挖空”。问题、答案可编辑，加入后可以自测。</p>'+
    '<p>片段时间来自字幕，播放位置可单独校正。仅支持浏览器可解码的本地媒体。原视频不写入项目，自测时可回听声音。</p>'+
    '<div class="note">刷新页面前请保存 JSON 项目。文件含完整字幕，请保存在自己的设备上。</div>');
  $('rename').innerHTML=icon('edit');
  $('load').innerHTML=icon('upload')+'导入字幕';
  $('save').innerHTML=icon('download')+'保存与导出';
  window.addEventListener('beforeunload',e=>{
    if(changed||hasDraft()){e.preventDefault();e.returnValue=true;}
  });
  heading();search();select(6,7,true);drawDeck();
  $('mask').value='先进先出';makeCloze();starter=true;
})();
