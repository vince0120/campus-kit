'use strict';
const PrintWords=(()=>{
 const {$,icon}=Kit;
 let en=new URL(location.href).searchParams.get('lang')==='en';
 const t=(zh,eng)=>en?eng:zh;

 const errors={
   stl:['读取失败。请选择标准的二进制或逐行 ASCII STL，检查文件是否截断。','Use a complete binary STL or a standard line-based ASCII STL. Check for truncation.'],
   size:['文件必须非空，最多 24 MiB 和 16 万个三角面。','Use a non-empty file up to 24 MiB and 160,000 triangles.'],
   coordinate:['顶点坐标无效或绝对值大于 10⁹。请先在建模软件里检查。','Invalid vertex or magnitude above 10⁹. Check the source model.'],
   extent:['模型跨度超出支持范围。请在建模软件里检查单位。','Unsupported model extent. Check the original units.'],
   empty:['没有找到有效三角面。请检查模型。','No usable triangles. Check the mesh.'],
   angle:['角度应介于 −180° 和 180°。','Choose an angle from −180° to 180°.'],
   bed:['宽、深和高各为 1–10,000 mm。留边不能为负，扣除两侧留边后至少剩 1 mm。','Set each dimension to 1–10,000 mm. Leave at least 1 mm after nonnegative margins on both sides.'],
   face:['请点选模型表面上一个完整的三角面。','Select a triangle on the visible surface.'],
   support:['这个面两侧都有模型，无法直接贴底。请选择外侧的平面。','The model extends to both sides of this face. Choose a flat exterior face.'],
   scale:['换算后尺寸过大或过小。请检查单位和长度。','Size out of range. Verify units or known length.'],
   verify:['副本的坐标或网格发生意外变化。请返回建模软件导出。','Unexpected coordinate or mesh change. Export from the design app instead.']
 };
 const reason=e=>t(...(Object.hasOwn(errors,e?.code)?errors[e.code]:errors.stl));
 function header(){
   for(const el of document.querySelectorAll('[data-en]')){
     if(el.dataset.zh===undefined)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   $('language').textContent=t('English','中文');$('language').lang=t('en','zh-CN');
   $('help').innerHTML=icon('info')+t('使用说明','Guide');
   $('close').setAttribute('aria-label',t('关闭','Close'));
   $('minus').setAttribute('aria-label',t('缩小视图','Zoom out'));
   $('plus').setAttribute('aria-label',t('放大视图','Zoom in'));
   $('scene').setAttribute('aria-label',t('拖动视图，方向键转动相机','Drag or use arrow keys to turn the camera'));
   document.documentElement.lang=t('zh-CN','en');
   document.title=$('title').textContent+' · CampusKit';
   document.querySelector('.crumb').textContent=$('title').textContent;
   document.querySelector('footer>span').innerHTML=icon('lock',15)+t('数据在本机处理','Processed on this device');
   const links=document.querySelectorAll('footer a');
   links[0].textContent=t('离线下载','Offline files');links[1].textContent=t('反馈问题','Feedback');
 }
 function toggle(){
   en=!en;
   const url=new URL(location.href);
   if(en)url.searchParams.set('lang','en');else url.searchParams.delete('lang');
   try{history.replaceState(null,'',url);}catch{}
   header();
 }

 function guide(){
   return [
     t('选择或拖入一个 STL，文件只在本机读取。支持标准单行分段的文本 STL 与无额外尾部数据的二进制 STL，上限 24 MiB、16 万个三角面。多个实体会整体摆放。',
       'Drop or open one STL. Files stay on your device. Standard line-based ASCII and binary STL without extra trailing data are supported, up to 24 MiB and 160,000 triangles. All shells move as one part.'),
     t('STL 没有单位。请选择导出时的原单位，也可以输入原始姿态下最长外包尺寸的实际毫米数。平台默认为示例。按实验室规定设置长宽、限高和四边各自的留边。',
       'STL does not store units. Select the original units or enter the known length of the longest original bounding-box dimension in mm. Replace the example bed, height and per-side margin with your lab’s limits.'),
     t('拖动模型或按方向键只改变视角。用滑杆或点角度数值实际旋转模型。换底面提供六个轴向，也可以开启点选，轻点一个外侧平面。只有其他顶点都在该平面同一侧时才可贴底。',
       'Drag or use arrow keys to orbit. Use the slider or angle value to turn the part. Choose one of six axes or pick an exterior triangle. All other vertices must lie on one side of that plane.'),
     t('推荐角度会在当前底面内尽量减小长、宽占可用平台的较大比例。高度单独检查。不主动缩放，也不保证能用这个姿态打印。下方留边只表示水平平台四周的空白，未考虑平台缺口、裙边或支撑。',
       'With the current base fixed, the suggested turn minimizes the larger fraction of usable width or depth. Height is checked separately. Size stays unchanged. This does not account for excluded zones, brims, supports or printability.'),
     t('红色面片表示超出设定范围，亮红色线段表示选中的异常边，即使藏在背面也会显示。另存时只保留几何和三角面顺序，坐标用毫米数值，水平居中，最低点放在 Z = 0。切片时请再次核对单位。',
       'Red surfaces exceed the usable box. Highlighted red edges can show through the mesh. Saving keeps the geometry and face order with coordinates in mm, centered horizontally at Z minimum 0. Verify units in the slicer.')
   ].map(s=>'<p>'+s+'</p>').join('');
 }
 return {t,reason,header,toggle,guide};
})();
