'use strict';
const DormLabels=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;
 const language=document.createElement('button');language.id='language';language.className='link';
 document.querySelector('header nav').prepend(language);
 const staticText=[...document.querySelectorAll('[data-en]')].map(n=>[n,n.textContent,n.dataset.en]);
 function translate(){
   document.documentElement.lang=t('zh-CN','en');
   for(const [el,a,b] of staticText)el.textContent=t(a,b);
   language.textContent=t('English','中文');language.lang=t('en','zh-CN');
   document.title=document.querySelector('h1').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=t('宿舍试摆','Dorm Layout');
   $('help').innerHTML=icon('info')+t('使用说明','Help');
   const foot=document.querySelector('footer');
   foot.querySelector('span').lastChild.textContent=t('数据在本机处理','Processed on this device');
   foot.querySelector('a').textContent=t('离线下载','Download offline');
   foot.querySelector('a:nth-of-type(2)').textContent=t('反馈问题','Feedback');
   $('done').setAttribute('aria-label',t('关闭','Close'));
   $('floor').setAttribute('aria-label',t('平面图。方向键移动选中物件，回车编辑','Floor plan. Use arrows to move a selection. Press Enter to edit.'));
   for(const [id,description] of [['undo',t('撤销','Undo')],['redo',t('重做','Redo')]]){
     $(id).title=description;$(id).setAttribute('aria-label',description);
   }
   $('credit').innerHTML=t('示例为虚构房间。部分家具尺寸参考','The example room is fictional. Some furniture sizes reference ')+
     '<a href="https://diligentia.cuhk.edu.cn/page/958" rel="noreferrer" target="_blank">'+t('学勤书院的公开清单','Diligentia College')+' ↗</a>'+t('。','.');
 }
 function toggle(){
   en=!en;const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url.href);}catch{}
   translate();
 }
 const labels=()=>({
   bed:t('床','Bed'),desk:t('书桌','Desk'),wardrobe:t('衣柜','Closet'),shelf:t('书架','Shelf'),
   chair:t('椅子','Chair'),trunk:t('收纳箱','Trunk'),other:t('自定义','Item'),pillar:t('固定柱','Post')
 });
 function names(r){
   const count={},seen={},kinds=labels();
   for(const a of r.items)if(!a.name)count[a.kind]=(count[a.kind]||0)+1;
   return r.items.map(a=>{
     if(a.name)return a.name;
     const i=seen[a.kind]=(seen[a.kind]||0)+1;
     return kinds[a.kind]+(count[a.kind]>1?' '+String.fromCharCode(64+i):'');
   });
 }
 const sides=()=>({N:t('上','Top'),E:t('右','Right'),S:t('下','Bottom'),W:t('左','Left')});
 const toward=({dx,dy})=>t('往'+(dx?dx>0?'右':'左':dy>0?'下':'上')+'挪 '+Math.abs(dx||dy)+' cm',
   'Move '+Math.abs(dx||dy)+' cm '+(dx?dx>0?'right':'left':dy>0?'down':'up'));
 function issue(x,l){
   const a=l[x.i],b=l[x.j];
   return {
     wall:t(a+' 伸出墙外',a+' crosses a wall'),
     swing:t(a+' 挡住开门范围',a+' blocks the door swing'),
     clash:t(a+' 与 '+b+' 重叠',a+' overlaps '+b),
     front:t(b+' 占用了 '+a+' 前方的留空区',b+' blocks space reserved for '+a),
     zoneDoor:t(a+' 的留空区碰到打开的门',a+' needs space taken by the open door'),
     zoneWall:t(a+' 的留空区伸出墙外',a+' needs space beyond the wall')
   }[x.type];
 }
 function message(e){
   const dict={
     room:t('房间宽和深须为 100 至 1200 cm 的整数。','Room sides must be 100–1200 cm in whole units.'),
     door:t('门宽须为 20 至 240 cm，厚度为 0 至 16 cm。请检查所在墙面、偏移和开门深度。','Use a door 20–240 cm wide and 0–16 cm thick. Check the wall, offset and swing depth.'),
     bag:t('行李边长 1 至 300 cm，每侧余量 0 至 30 cm。请填写房间内的整数坐标。','Bag dimensions must be 1–300 cm. Use a margin of 0–30 cm per side and whole coordinates inside the room.'),
     count:t('最多放 26 件物品。','Up to 26 items.'),
     item:t('请核对物件。宽、深为 1 至 1200，留空深度为 0 至 300，坐标为非负整数，名称最多 36 个字符。','Use whole, positive sizes up to 1200, clearance up to 300, nonnegative coordinates and names of up to 36 characters.'),
     place:t('附近试过的位置放不下。请改小尺寸或手动指定位置。','No fit at the tested positions. Try a smaller size or enter a position.'),
     locked:t('这件已锁定。确认允许移动后可在编辑中解锁。','Locked. Only unlock if you are allowed to move it.'),
     input:t('请输入完整的整数尺寸。','Fill all measurements using whole numbers.'),
     load:t('请打开从宿舍试摆保存的 JSON 文件。','Open a JSON file saved by Dorm Layout.'),
     image:t('无法生成图片。可改用 SVG。','Could not make the image. Try SVG.'),
     blocked:t('通道中间有遮挡。','The middle of the route is blocked.'),
     target:t('终点处没有足够空间。请移动行李目标。','No room at the destination. Move the target.'),
     edge:t('终点太靠近墙面。','The target is too close to the wall.'),
     narrow:t('门完全打开后，净宽仍然不够。','The open doorway is too narrow.'),
     entry:t('箱子无法直进门内。','No straight entry through the door.')
   };
   return dict[e?.kind]||t('未完成，请检查尺寸和文件。','Could not finish. Check measurements and files.');
 }
 translate();
 return {t,toggle,issue,names,labels,sides,toward,message};
})();
