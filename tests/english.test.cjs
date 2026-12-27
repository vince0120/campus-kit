'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const E=require('../docs/english.js'),D=require('../docs/directory.js');
test('The English index covers every published tool and teaching preset',()=>{
 const dirs=fs.readdirSync('docs').filter(slug=>fs.existsSync('docs/'+slug+'/index.html'));
 a.deepEqual(Object.keys(E.cards).sort(),dirs.sort());
 for(const slug of dirs){
   const [name,desc,aliases]=E.cards[slug];
   a.ok(name&&desc.length>=25&&aliases.length);
   a.ok(!/\p{Script=Han}/u.test(desc));
 }
 for(const [,list] of D.presets){
   const title=D.title(list,true);a.ok(!title.includes('undefined'));a.ok(!title.includes('Custom'));
 }
 for(const key of ['review,folio,replay,due','grade,review,folio,replay,bubble,due','motion,pair,cite,bind']){
   a.notEqual(D.title(key.split(','),true),'Custom kit');
 }
});
