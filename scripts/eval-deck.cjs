'use strict';
// Offline structural test fixtures. No office installation or external
// presentation is needed. These variations are not playback tests.
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
const a=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();const unexpected=[];
   await p.context().setOffline(true);
   p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))unexpected.push('network');});
   p.on('pageerror',()=>unexpected.push('script'));
   await p.goto(pathToFileURL(path.resolve(__dirname,'../docs/deck/index.html')).href);
   await p.waitForSelector('[data-do="demoClip"]');
   const result=await p.evaluate(async()=>{
     const Z=DeckPackage,D=DeckInspect,M=DeckMedia,E=DeckEmbed,S=DeckSummary;
     const src=await Z.open(DeckSample.file()),clip=DeckSample.clip();
     const check=(c,label)=>{if(!c)throw Error(label);};
     const p='ppt/presentation.xml',s='ppt/slides/slide1.xml',r=Z.relsPath(s),t='ppt/slides/slide2.xml',q=Z.relsPath(t);
     const [pres,slide,rels,second,rel2]=await Promise.all([p,s,r,t,q].map(k=>src.text(k)));
     const flip=pres.replace(/(<p:sldId id="256"[^>]+>)(<p:sldId id="257"[^>]+>)/,'$2$1');
     const make=async edits=>D.analyze(await src.rebuild(new Map(Object.entries(edits).map(([k,v])=>[k,new Blob([v])]))));
     const media='turn-card.mp4',foreign='file:///D:/Lab%20A/'+media;
     let total=0,saved=0;
     const cases=[
      ['same folder',media,'local',true],
      ['relative path','../../folder/'+media,'local',true],
      ['file scheme',foreign,'local',true],
      ['Windows','C:\\group\\'+media,'local',true],
      ['network share','\\\\lab-server\\slides\\'+media,'local',true],
      ['https','https://example.org/'+media,'web',false],
      ['scheme-relative','//example.org/'+media,'web',false],
      ['app link','custom:slide/clip.mp4','other',false],
      ['unknown container','file:///D:/sample.mov','local',false]
     ];
     for(const [name,target,where,ok] of cases)for(const reverse of [false,true])for(const broken of [false,true]){
       const edits={
         [p]:reverse?flip:pres,[r]:rels.replaceAll(media,target),
         [q]:broken?rel2.replace('image3.png','absent.png'):rel2
       };
       const doc=await make(edits),d=S.describe(doc);
       const video=doc.items.find(i=>i.kind==='video');
       check(video.where===where&&video.canFix===ok&&video.ids.length===2,name);
       check(d.missing.length===Number(broken)&&d.hidden===1&&d.notes===1,'flags');
       check(doc.layoutFonts.get('Arial')?.join()==='1,2','template');
       check(video.slide===(reverse?2:1)&&doc.slides[video.slide-1].notes,'order');
       if(ok){
         const rebuilt=await E.build(doc,new Map([[video.key,clip]]));
         const copy=S.describe(rebuilt.output);
         check(copy.paths===0&&copy.missing.length===Number(broken),'retention');
         check(rebuilt.output.items.some(i=>i.kind==='video'&&i.where==='inside'&&i.ids.length===2),'embedded');
         saved++;
       }
       total++;
     }
     const variants=[
       ['split pair',{[r]:rels.replace(media,'different.mp4')},d=>d.items.filter(i=>i.canFix).length===0],
       ['partial ID',{[s]:slide.replace('r:link="rId2"','r:link="rId42"')},d=>!d.items.some(i=>i.canFix)&&S.describe(d).missing.length===1],
       ['unsupported namespace',{[s]:slide.replace('/powerpoint/2010/main','/powerpoint/2011/unknown')},d=>!d.items.some(i=>i.canFix)],
       ['unrelated link',{[q]:rel2.replace('</Relationships>','<Relationship Id="rId4" Type="'+D.standard+'/hyperlink" Target="file:///D:/clip.mp4" TargetMode="External"/></Relationships>')},
        d=>d.items.some(i=>i.kind==='hyperlink'&&i.where==='local'&&!i.canFix)],
       ['cached image',{[t]:second.replace('r:embed="rId3"','r:embed="rId3" r:link="rId6"'),
         [q]:rel2.replace('</Relationships>','<Relationship Id="rId6" Type="'+D.standard+'/image" Target="file:///D:/photo.jpg" TargetMode="External"/></Relationships>')},
        d=>d.items.some(i=>i.kind==='image'&&i.where==='local'&&!i.canFix)],
       ['font on slide',{[s]:slide.replace('</a:rPr>','<a:latin typeface="Local face"/></a:rPr>').replace('<a:r>','<a:r><a:rPr><a:latin typeface="Local face"/></a:rPr>')},d=>d.families.has('Local face')],
       ['external in master',{'ppt/slideMasters/_rels/slideMaster2.xml.rels':(await src.text('ppt/slideMasters/_rels/slideMaster2.xml.rels')).replace('</Relationships>','<Relationship Id="rId99" Type="'+D.standard+'/image" Target="https://example.org/p.png" TargetMode="External"/></Relationships>')},d=>d.other.length===1]
     ];
     for(const [name,changes,fn] of variants){const doc=await make(changes);check(fn(doc),name);total++;}
     for(const [changes,code] of [
       [{[s]:'<!DOCTYPE sld>'+slide},'xml'],
       [{[s]:slide.slice(0,-5)},'xml'],
       [{[r]:rels.replace('Id="rId2"','Id="rId1"')},'relationships'],
       [{[p]:pres.replace('r:id="rId4"','r:id="rId3"')},'order'],
       [{'ppt/vbaProject.bin':'fixture'},'restricted'],
       [{'_xmlsignatures/sig1.xml':'fixture'},'restricted']
     ]){
       let actual='accepted';try{await make(changes);}catch(e){actual=e.code;}
       check(code===actual,'expected '+code+' got '+actual);total++;
     }
     // Cloned slides introduce duplicate external references. A single
     // chosen file should yield one new local stream shared by all slides.
     const count=30,mainRels=Z.relsPath(p),presRels=await src.text(mainRels);
     const changes={};let additions='',targets='',types='';
     for(let n=3;n<=count;n++){
       const path='ppt/slides/slide'+n+'.xml';
       changes[path]=slide;changes[Z.relsPath(path)]=rels;
       additions+='<p:sldId id="'+(255+n)+'" r:id="rIdTest'+n+'"/>';
       targets+='<Relationship Id="rIdTest'+n+'" Type="'+D.standard+'/slide" Target="slides/slide'+n+'.xml"/>';
       types+='<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>';
     }
     changes[p]=pres.replace('</p:sldIdLst>',additions+'</p:sldIdLst>');
     changes[mainRels]=presRels.replace('</Relationships>',targets+'</Relationships>');
     changes['[Content_Types].xml']=(await src.text('[Content_Types].xml')).replace('</Types>',types+'</Types>');
     const doc=await make(changes),picks=M.suggestions(doc.items,[clip]);
     check(doc.slides.length===count&&picks.length===count-1&&picks.every(x=>x.file===clip),'repeated links');
     const rebuilt=await E.build(doc,new Map(picks.map(x=>[x.item.key,x.file])));
     check(rebuilt.count===count-1&&rebuilt.added===1&&S.describe(rebuilt.output).paths===0,'shared stream');
     return {cases:total+1,copies:saved+1,sharedReferences:rebuilt.count,addedStreams:rebuilt.added};
   });
   a.deepEqual(unexpected,[]);a.equal(result.cases,50);console.log(JSON.stringify(result));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
