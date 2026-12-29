'use strict';
const D=require('../docs/dorm/engine.js'),demo=require('../docs/dorm/demo.js');
const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const results=cases.map(r=>{
 const check=D.inspect(r);
 if(check.issues.length)return {issues:check.issues};
 const actual=D.route(r),limit=D.maximum(r);
 return {limit,path:actual.path||[],distance:actual.distance??null,bends:actual.bends??null};
});
const r=demo(),summary=D.summary(r);
process.stdout.write(JSON.stringify({demo:r,choices:summary.moves,results}));
