'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const {createHash}=require('node:crypto');
const {hooks,sitemap,tags}=require('../scripts/social.cjs');
const {cards}=require('../docs/english.js');
const site='https://vince0120.github.io/campus-kit/';
const tools=Object.keys(cards).sort();
const read=path=>fs.readFileSync('docs/'+path,'utf8').replace(/\r\n/g,'\n');

test('The sitemap lists each canonical route once, without state or language parameters',()=>{
 const xml=read('sitemap.xml');
 a.equal(xml,sitemap());
 const urls=Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g),m=>m[1]);
 a.deepEqual(urls,[site,site+'tour.html',...tools.map(s=>site+s+'/')]);
 a.deepEqual(Object.keys(hooks).sort(),tools.filter(s=>s!=='views'));
});

test('App previews have accessible titles, local artwork and correct dimensions',()=>{
 const pics=new Set(),home=read('index.html');
 for(const slug of ['',...tools]){
   const route=slug?slug+'/':'';
   const head=read(route+'index.html').split('</head>')[0];
   const field=property=>{
     const matches=[...head.matchAll(new RegExp('<meta property="og:'+property+'" content="([^"]+)">','g'))];
     a.equal(matches.length,1,slug+' '+property);
     return matches[0][1];
   };
   a.equal(field('url'),site+route);
   a.equal((head.match(/rel="canonical"/g)||[]).length,1);
   a.ok(head.includes('<link rel="canonical" href="'+site+route+'">'));
   a.equal(field('type'),'website');a.ok(field('title').length>6);
   a.ok(field('description').length>20);
   a.ok(field('image:alt').length>12);
   a.match(head,/<meta name="twitter:card" content="summary_large_image">/);
   if(slug&&slug!=='views'){
     const tile=home.split('href="'+route+'"')[1].split('</a>')[0].split('<div class="caption">')[1];
     const name=tile.match(/<h2>([^<]+)</)[1].trim();
     const desc=tile.match(/<p>([^<]+)<\/p>/)[1].trim().replaceAll('&amp;','&');
     a.ok(head.includes(tags(slug,name,desc)),'Refresh preview for '+slug);
   }
   const relative=!slug?'preview.png':slug==='views'?'views/challenge.png':'cards/'+slug+'.png';
   a.equal(field('image'),site+relative);
   const png=fs.readFileSync('docs/'+relative);
   a.ok(png.length<1000000&&png.length>9000);
   a.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   for(const [index,side,num] of [[16,'width',1280],[20,'height',640]]){
     a.equal(png.readUInt32BE(index),num,relative);
     a.equal(field('image:'+side),String(num));
   }
   pics.add(createHash('sha256').update(png).digest('hex'));
 }
 a.equal(pics.size,tools.length+1);
});
