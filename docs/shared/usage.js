'use strict';
// Online Pages only. Keep all the data that reaches the network inside this
// small protocol. Ignore the search string, fragment, DOM values and filenames.
const Usage=(()=>{
  const origin='https://vince0120.github.io';
  const endpoint='https://campus-kit-metrics-vince0120.glad-moose-5423.chatgpt.site/api/count';
  const repo='https://github.com/vince0120/campus-kit';
  const preference='campuskit.usage.v1', historyKey='campuskit.days.v1';
  const dayMs=86400000;
  // Static identifiers of actions, including those rendered inside tools.
  // Generic nav, help, language and merely loading a demo don't count.
  const actions={
    apply:'saveJob saveTask import stage event',
    audit:'find', backrow:'trial suggest store precise', bind:'rotate crop mask build',
    board:'corners mask add merged', bubble:'manualAlign acceptCorners manual print',
    burst:'swap pick remove', calibrate:'apply start mapping checks addSamples',
    changes:'find manual swap', circuit:'freeze project', cite:'find changes',
    collect:'audit pack group', copycheck:'swap confirm keep saveNow patch',
    credits:'addCourse addModule inspect report', cue:'loop attach',
    curve:'resolve evidence whole', deck:'checklist media',
    dedupe:'link bulk again', delta:'mark accept add', dorm:'rotate apply guess compare',
    due:'scan preview', duo:'play reveal attempt blind', duplex:'apply lock guess recover reverse anchors compareScans',
    fit:'rotate orient calibrate agree mark', flow:'auto play check step adjust',
    folio:'trim note print', gap:'play bookmark useNow auto',
    grade:'add proof accept', grid:'map addBox rescan manual', gutter:'mark guides',
    handout:'build split generate', hours:'apply applyPool join intake later',
    lines:'narrow together facets values ink', links:'add dupe photo present print',
    loop:'reveal pass pick drill audit', mask:'miss know reveal split',
    meet:'finish selectAll add', mend:'listenA listenB listenMix commit manual align',
    meter:'addMeter convert addPayment compare', mix:'improve draw generate adjust',
    motion:'auto erase step', notebook:'match build', notes:'pair batch include preview',
    notice:'verify again save restore', ocr:'region proof fitLine',
    pair:'ci swap', peer:'solve reshuffle pin', pitch:'toggle advance balance cast',
    plan:'pick release forget print', plot:'compare grid', poster:'tiles budget turn protect measure',
    quote:'use check revise candidate', rally:'start finish advance join reopen plus create begin',
    rank:'check seeMoves compare addOne findCap', receipt:'start confirm rename',
    replay:'listen loop mask', review:'progress move add print', rooms:'add gaps',
    rota:'freeze order add confirmPlan', screen:'commit match discuss',
    scrub:'mask crop turn review', share:'record refund bill print',
    shelf:'check accept run review change', shuttle:'reverse lastBus firstBus direct tomorrow',
    slots:'replan add reply', split:'fix rerun remap exportPlan method',
    spread:'ccw cw line detected trim batch', stack:'accept bulk add pack',
    survey:'report plot detail', swap:'cycle pair vary audit', swing:'play propose chooseA chooseB half full',
    sync:'play take pin cut applyMap ack', uncertainty:'addInput addSource addOutput paste',
    views:'derive practice reveal remember raise lower challenge', vote:'pick revote project',
    xref:'compare steps'
  };
  function routeFor(host,path){
    if(host!==origin)return '';
    if(path==='/campus-kit/'||path==='/campus-kit/index.html')return 'home';
    if(path==='/campus-kit/tour.html')return 'tour';
    const m=/^\/campus-kit\/([a-z0-9-]+)\/(?:index\.html)?$/.exec(path);
    return m&&Object.hasOwn(actions,m[1])?m[1]:'';
  }
  const day=ms=>Math.floor((ms+28800000)/dayMs);
  const month=d=>new Date(d*dayMs).toISOString().slice(0,7);
  const week=d=>Math.floor((d+3)/7); // Monday in Beijing
  function first(old,now){
    if(!Number.isSafeInteger(old)||old<0||old>1000000)return 15;
    if(old>=now)return 0;
    return 1+(week(old)!==week(now)?2:0)+(month(old)!==month(now)?4:0);
  }
  function message(log,route,kind,today){
    const tool=Object.hasOwn(actions,route);
    if(!tool&&!['home','tour'].includes(route))return null;
    if(!['view','share','repo'].includes(kind)&&(!tool||!['use','out','ask','star'].includes(kind)))return null;
    const key=route+'.'+kind,all='all.'+kind;
    const a=first(log[key],today),b=first(log[all],today)&a;
    return {key,all,body:['1',route,kind,a,b].join('|')};
  }
  function start(){
    const route=routeFor(location.origin,location.pathname);
    if(!route||window.top!==window||document.documentElement.hasAttribute('data-offline'))return;
    const tool=Object.hasOwn(actions,route);
    const en=()=>document.documentElement.lang.startsWith('en');
    const t=(zh,english)=>en()?english:zh;
    const header=document.querySelector('header'),footer=document.querySelector('footer');
    if(!header||!footer)return;
    const blocked=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
    function choice(){
      if(blocked())return 'privacy';
      try{
        const value=localStorage.getItem(preference);
        return value==='on'||value==='off'?value:'';
      }catch{return 'unavailable';}
    }
    function readLog(){
      try{
        const data=JSON.parse(localStorage.getItem(historyKey));
        if(data&&typeof data==='object'&&!Array.isArray(data))return data;
      }catch{}
      return {};
    }
    // Serialize updates for the same event across tabs where possible. No
    // cookie, identifier, timestamp, browser field or arbitrary string is sent.
    function count(kind){
      if(choice()!=='on'||unavailable)return;
      const send=async()=>{
        if(choice()!=='on')return;
        const today=day(Date.now()),entry=message(readLog(),route,kind,today);
        if(!entry)return;
        const r=await fetch(endpoint,{
          method:'POST',body:entry.body,credentials:'omit',referrerPolicy:'no-referrer',
          cache:'no-store',mode:'cors',keepalive:true,redirect:'error',
          ...(globalThis.AbortSignal?.timeout?{signal:AbortSignal.timeout(7000)}:{})
        });
        if(r.status!==204)throw Error('Delivery');
        if(choice()!=='on')return;
        noteDelivery('ok');
        const log=readLog();
        log[entry.key]=today;
        log[entry.all]=today;
        localStorage.setItem(historyKey,JSON.stringify(log));
      };
      try{
        const work=navigator.locks?navigator.locks.request(preference+'.'+kind,send):send();
        work.catch(()=>noteDelivery('failed')); // No retries, no offline queue, no interference with tools.
      }catch{}
    }
    let viewed=-1,used=-1;
    function visible(){return document.visibilityState==='visible'&&!document.prerendering;}
    function view(){
      if(!visible()||choice()!=='on')return;
      const today=day(Date.now());
      if(today!==viewed){viewed=today;count('view');}
    }
    function use(){
      if(!tool||choice()!=='on'||!visible())return;
      view();
      if(used!==viewed){used=viewed;count('use');}
    }
    function component(place,id){
      const host=document.createElement('div');
      host.id=id;place.append(host);
      return host.attachShadow({mode:'open'});
    }
    const banner=component(header,'ck-participate');
    const settings=component(footer,'ck-preference');
    const base='<style>:host{font:13px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#24463d;box-sizing:border-box} *{box-sizing:border-box} a,button,summary{color:#126752;font:inherit;cursor:pointer}button{border:1px solid #bfd8cb;background:white;border-radius:9px;min-height:34px;padding:4px 13px;font-weight:600}button:hover{background:#ecf7f0} :focus-visible{outline:3px solid #20806b;outline-offset:2px} @media print{:host{display:none!important}}</style>';
    const panelCss='<style>.bar{border-top:1px solid #e4ede6;background:#f5faf6}.bar>div{max-width:1190px;padding:9px 23px;margin:auto;display:flex;align-items:center;gap:10px 20px;flex-wrap:wrap}.prompt{flex:1 1 350px}.buttons{display:flex;flex-wrap:wrap;gap:8px}summary{display:inline;text-decoration:underline;text-underline-offset:3px}summary::-webkit-details-marker{display:none}details{display:inline}details[open]{display:block}p{margin:5px 0 0;max-width:74ch}.note{color:#51685f}@media(max-width:600px){.bar>div{padding:9px 15px;gap:7px}.buttons{width:100%}.buttons button{flex:1;min-height:38px}}</style>';
    let options=false,delivery='',unavailable=false;
    function noteDelivery(status){
      if(choice()!=='on')return;
      delivery=status;
      const box=banner.querySelector('[role=status]');
      if(!box)return;
      box.textContent=status==='failed'?
        t('当前网络无法送达计数，工具仍可正常使用。','Counts could not be delivered on this network. All tools still work.'):
        status==='ok'?t('本页计数已获接收确认。','This page has received a confirmation.'):
        t('本页尚未收到计数确认。','Waiting for a confirmation on this page.');
    }
    function display(){
      const current=unavailable?'unavailable':choice();
      const enabled=current==='on';
      const label=t('统计设置','Usage settings');
      const restricted=current==='privacy'||current==='unavailable';
      settings.innerHTML=base+'<style>button{border:none;padding:0;background:transparent;font-weight:500;text-decoration:underline;text-underline-offset:3px}</style><button type="button">'+label+'</button>';
      settings.querySelector('button').onclick=()=>{
        options=true;display();
        banner.host.scrollIntoView({block:'center'});
        banner.querySelector('button')?.focus({preventScroll:true});
      };
      if(current&&!options){banner.replaceChildren();return;}
      const details=t('仅统计固定工具代号和操作类别，如打开、编辑、导出或点击 GitHub。浏览器在本机记录各类操作的最近日期，用几个是非标记去重。不会发送文件、输入、完整网址或访客编号。计数通过 ChatGPT Sites 发送，托管服务在传输时会接触网络地址。可在页脚关闭并清除本机日期，已汇总的数字无法单独撤回。',
        'Only fixed tool and action codes are counted, such as opening, editing, exporting or visiting GitHub. This browser stores the latest day for each action locally and sends first-use flags. No files, input, page URL or visitor ID. ChatGPT Sites handles network addresses during delivery. Opt out in the footer to clear local dates. Previous totals cannot be separated by visitor.');
      const prompt=restricted?(current==='privacy'?
        t('浏览器已开启隐私信号，统计已停用。','Your browser requests privacy. Usage counts are off.'):
        t('浏览器无法保存选择，统计已停用。','Storage is unavailable. Usage counts are off.')):
        !current?t('哪些工具对你有用？自愿分享匿名使用次数，文件和输入留在本机。','Which tools help you? Share optional usage counts. Files and input stay on this device.'):
        enabled?t('使用统计已开启。','Usage counts are on.'):t('使用统计已关闭。','Usage counts are off.');
      const button=(op,txt)=>'<button type="button" data-choice="'+op+'">'+txt+'</button>';
      const controls=(restricted||enabled?'':button('on',t('允许统计','Allow counts')))+
        (enabled||!current?button('off',enabled?t('关闭并清除本机记录','Disable and clear local dates'):t('不参与','Decline')):'')+
        (current==='privacy'?button('off',t('清除原有选择和日期','Clear preference and dates')):'')+
        (current?button('close',t('关闭设置','Close')):'');
      banner.innerHTML=base+panelCss+'<section class="bar" aria-label="'+label+'"><div><div class="prompt">'+prompt+
        ' <details><summary>'+t('统计说明','Details')+'</summary><p class="note">'+details+'</p></details>'+
        (enabled?'<p role="status"></p>':'')+
        '</div><div class="buttons">'+controls+'</div></div></section>';
      if(enabled)noteDelivery(delivery);
      banner.querySelectorAll('button').forEach(button=>{
        button.onclick=e=>{
          if(!e.isTrusted)return;
          const value=button.dataset.choice;
          if(value!=='close'){
            if(value==='on'&&blocked())return;
            try{
              localStorage.setItem(preference,value);
              if(value==='off'){
                localStorage.removeItem(historyKey);
                if(restricted)localStorage.removeItem(preference);
                viewed=used=-1;delivery='';
              }
            }catch{unavailable=true;options=true;display();return;}
          }
          options=false;display();view();
        };
      });
    }
    window.addEventListener('storage',e=>{
      if(e.key!==null&&e.key!==preference)return;
      if(choice()!=='on'){viewed=used=-1;delivery='';}
      options=false;display();view();
    });
    new MutationObserver(display).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    document.addEventListener('visibilitychange',view);
    window.addEventListener('pageshow',e=>{if(e.persisted)display();view();});
    display();view();
    // A quiet invitation after a useful result. No gate and no auto-star.
    // A session flag prevents repeated prompts. A dismissal is remembered.
    const tip='campuskit.star.v1';
    let invitation=null,timer=0,done=false;
    function stopTip(remember){
      if(remember)try{localStorage.setItem(tip,'hide');}catch{}
      clearTimeout(timer);invitation?.host.remove();invitation=null;
    }
    function invite(deadline=Date.now()+90000){
      if(done||!tool||Date.now()>deadline)return;
      try{
        if(sessionStorage.getItem(tip)||localStorage.getItem(tip)==='hide')return;
      }catch{return;}
      if(!visible()||document.fullscreenElement||document.querySelector('dialog[open],#toast:not([hidden])')){
        timer=setTimeout(()=>invite(deadline),900);return;
      }
      done=true;
      try{sessionStorage.setItem(tip,'shown');}catch{}
      invitation=component(document.body,'ck-thanks');
      invitation.innerHTML=base+
        '<style>:host{display:block;position:fixed;z-index:50;bottom:max(14px,env(safe-area-inset-bottom));right:15px;max-width:min(365px,calc(100vw - 30px))}aside{padding:14px 16px;border-radius:16px;background:#113f35;color:white;box-shadow:0 7px 35px #0a332633;border:1px solid #ffffff25}b{font-size:14px}p{color:#e5f6ec;margin:3px 0 10px}.choices{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}a,button{font-size:13px;line-height:1.5;padding:7px 10px;border-radius:9px}a{font-weight:700;background:#dcf78c;color:#143f33;text-decoration:none}button{color:white;padding-inline:2px;background:transparent;border:0;font-weight:400}button:hover{background:transparent;text-decoration:underline}a:focus-visible,button:focus-visible{outline-color:#dcf78c}@media(max-width:600px){p{display:none}aside{padding:10px 14px}.choices{margin-top:5px}}</style>'+
        '<aside aria-label="CampusKit" role="status"><b>'+t('这次省了点时间吗？','Did this save you time?')+'</b><p>'+
        t('喜欢的话，去 GitHub 点颗 Star，下次就能从收藏里找到工具箱。','If it helped, star CampusKit on GitHub to find all the tools again.')+
        '</p><div class="choices"><a href="'+repo+'" target="_blank" rel="noopener noreferrer">☆ '+t('去 GitHub 点 Star ↗','Star on GitHub ↗')+
        '</a><button type="button">'+t('不再提示','Don’t show again')+'</button></div></aside>';
      const link=invitation.querySelector('a');
      const measured=choice()==='on';
      link.addEventListener('click',e=>{
        if(!e.isTrusted)return;
        if(measured){count('star');count('repo');}
        setTimeout(()=>stopTip(true),0);
      });
      invitation.querySelector('button').onclick=()=>stopTip(true);
      if(measured)count('ask');
      const dismiss=()=>{
        if(!invitation)return;
        if(invitation.activeElement||invitation.host.matches(':hover'))timer=setTimeout(dismiss,2500);
        else stopTip(false);
      };
      timer=setTimeout(dismiss,14000);
    }
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&invitation)stopTip(false);});
    // Leave the keyboard and the next interaction to the tool immediately.
    for(const type of ['focusin','pointerdown','wheel','touchmove']){
      document.addEventListener(type,e=>{
        if(invitation&&!e.composedPath().includes(invitation.host))stopTip(false);
      },{capture:true,passive:true});
    }
    let actionAt=-Infinity,eligible=false;
    function action(){actionAt=performance.now();eligible=choice()==='on';}
    function output(){
      if(!tool||performance.now()-actionAt>120000)return;
      if(eligible){use();count('out');}
      if(!done){clearTimeout(timer);timer=setTimeout(invite,1650);}
    }
    // File downloads are emitted by the shared Kit util. Only successful
    // clipboard writes emit the same signal. It has no detail or payload.
    document.addEventListener('campuskit:output',output);
    const moreShares={dorm:'#share',mix:'#link',loop:'#copy',uncertainty:'#copyLink'};
    const shareSelectors='.shareTool,#shareHome,#copySet,#shareSet,#copyTour,[data-quiz-copy]'+
      (moreShares[route]?','+moreShares[route]:'');
    const core=tool?new Set(actions[route].split(' ')):new Set();
    const extra={
      views:'[data-cell],[data-solve],[data-yaw]',rally:'[data-pick]',
      grade:'[data-goal],[data-remove]',collect:'[data-shift]',
      pair:'[data-role]',dedupe:'[data-select],[data-main]',
      loop:'[data-stop]',plan:'[data-pick]'
    };
    document.addEventListener('click',e=>{
      if(!e.isTrusted||!(e.target instanceof Element))return;
      if(e.target.closest(shareSelectors)){actionAt=-Infinity;view();count('share');return;}
      const link=e.target.closest('a');
      if(link?.getAttribute('href')===repo){view();count('repo');return;}
      if(!tool||e.target.closest('header,footer,#ck-thanks'))return;
      action();
      const el=e.target.closest('button');
      if(el&&!el.disabled&&(core.has(el.id)||core.has(el.dataset.do)||core.has(el.dataset.act)||core.has(el.dataset.action)||
        (extra[route]&&el.matches(extra[route]))))use();
    },true);
    function edit(e){
      const el=e.target;
      if(!tool||!e.isTrusted||!(el instanceof Element)||el.closest('header,footer'))return;
      if(!el.matches('textarea,input,select,[contenteditable=true]')||el.matches('[readonly],[disabled],[type=hidden],[type=button],#lang,#language,#locale,#help'))return;
      if(el.type==='file'&&!el.files?.length)return;
      action();use();
    }
    document.addEventListener('input',edit,true);
    document.addEventListener('change',edit,true);
    document.addEventListener('drop',e=>{
      if(tool&&e.isTrusted&&e.dataTransfer?.types.includes('Files')){action();use();}
    },true);
  }
  return {routeFor,day,first,message,actions,start};
})();
if(typeof module!=='undefined')module.exports=Usage;
else if(typeof document!=='undefined')Usage.start();
