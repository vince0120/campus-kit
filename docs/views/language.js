'use strict';
// Capture the existing Chinese controls once. Changing language keeps the live exercise.
const ViewLanguage=(()=>{
 const { $ }=Kit;
 const labels={
   '.crumb':'Three-View Lab','.intro h1':'Three-View Lab',
   '.intro p':'Match the three silhouettes using stacks of cubes. Build from the ground up, with no gaps.',
   '#code':'Share or load','#print':'Print sheet','#another':'New puzzle',
   '.model h2':'My build','#undo':'Undo','#clear':'Clear','#home':'Reset view',
   '.controls small':'Drag to rotate · Tap a stack','.matrix small:first-child':'Back','.matrix small:last-child':'Front',
   '.build h2':'Stack height','.right .card:first-child h2':'Target views',
   '.key span:nth-child(1)':'Match','.key span:nth-child(2)':'Missing','.key span:nth-child(3)':'Extra',
   '#drawing .hint':'Tap a front or right cell to set its height. Tap the highest filled cell again to lower it by one. Toggle the footprint in the top view.',
   '#derive':'Use my build','#empty':'Clear views','#practice':'Start building',
   '.solution h2':'How many builds?','#example':'Load example','.tail .hint':'Silhouettes only. Internal and hidden edges are ignored.',
   '#shelf h2':'My collection','#challenge':'Share the puzzle','footer a:first-child':'Offline files','footer a:last-of-type':'Feedback'
 };
 const aria={
   '#size':'Grid size','#stage':'3D model. You can also use the height grid below.',
   '[data-yaw="-30"]':'Rotate left','[data-yaw="30"]':'Rotate right',
   '#lower':'Remove one cube','#raise':'Add one cube'
 };
 const Chinese=[];
 const bind=(obj,prop,value)=>Chinese.push({obj,prop,old:obj[prop],value});
 const find=s=>document.querySelector(s);
 Object.entries(labels).forEach(([selector,value])=>bind(find(selector),'textContent',value));
 Object.entries(aria).forEach(([selector,value])=>bind(find(selector).getAttributeNode('aria-label'),'value',value));
 bind(find('footer span:first-child').lastChild,'textContent','Processed locally');
 bind($('help').lastChild,'textContent','Help');
 bind(document,'title','Three-View Lab · CampusKit');
 const switcher=document.createElement('button');
 switcher.id='language';switcher.className='link';
 $('help').before(switcher);
 let english=new URL(location.href).searchParams.get('lang')==='en';
 function apply(){
   for(const {obj,prop,value,old} of Chinese)obj[prop]=english?value:old;
   document.documentElement.lang=english?'en':'zh-CN';
   switcher.textContent=english?'中文':'English';
   switcher.lang=english?'zh-CN':'en';
   switcher.setAttribute('aria-label',english?'切换到中文':'Switch to English');
 }
 function toggle(){
   english=!english;
   apply();
   if(location.protocol!=='file:'){
     const u=new URL(location.href);
     if(english)u.searchParams.set('lang','en');else u.searchParams.delete('lang');
     history.replaceState(history.state,'',u);
   }
 }
 apply();
 return {get english(){return english;},toggle};
})();
