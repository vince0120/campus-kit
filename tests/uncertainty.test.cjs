'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const U=require('../docs/uncertainty/model.js'),M=require('../docs/uncertainty/math.js'),E=require('../docs/uncertainty/examples.js');
const close=(x,y,tol=1e-11)=>a.ok(Math.abs(x-y)<=tol*Math.max(1,Math.abs(y)),x+' ≠ '+y);
const run=(formula,inputs,target='')=>M.evaluate(M.compile(formula),inputs.map(([name,average,unit])=>({name,average,unit:M.unit(unit)})),target);
const code=c=>err=>err.code===c;
test('SI scaling, degree conversion, formula precedence and unit consistency',()=>{
 close(run('v*t',[['v',72,'km/h'],['t',.25,'s']],'cm').v,500);
 close(run('a+b',[['a',20,'mm'],['b',.3,'m']],'cm').v,32);
 close(run('-2^2 + 3^(-1) * 6 - (-2)^2',[]).v,-6);
 close(run('cos(x)^2+sin(x)^2',[['x',112,'deg']]).v,1);
 close(run('sqrt(A)',[['A',16,'cm²']],'mm').v,40);
 close(run('ln(exp(-1)) + log10(10) + abs(-1) + tan(pi/4)',[]).v,2);
 close(run('r',[['r',3,'%']],'1').v,.03);
 close(run('v/i',[['v',5,'mV'],['i',2,'μA']],'kΩ').v,2.5);
 close(run('.2e+3 × 4 ÷ 100',[]).v,8);
 a.equal(run('v/i',[['v',1,'V'],['i',1,'A']]).unit,'Ω');
 a.throws(()=>run('m+t',[['m',2,'m'],['t',4,'s']]),code('sumUnit'));
 a.throws(()=>run('sin(m)',[['m',1,'m']]),code('unitless'));
 a.throws(()=>run('sqrt(m)',[['m',1,'m']]),code('rootUnit'));
 a.throws(()=>run('1',[],'m'),code('outUnit'));
 for(const u of ['°C','ms-1','kg s','m//s','m^65','h/','*V','m^0','foo'])a.throws(()=>M.unit(u));
});
test('formula input is data, with bounded grammar and explicit domain failures',()=>{
 for(const s of ['','x y','1+','2(1)','ππ','2^0.5','x^y','0^0','2^13','1/0','1e-322','1e309','sqrt(-1)','abs(0)','log(0)','tan(pi/2)','exp(999)',
   'NaN',';','window.print()','x[0]','constructor.constructor(1)','globalThis.x=4','<img>','a'.repeat(250),'(-'.repeat(100)+'2']){
   a.throws(()=>run(s,[['x',2,'']]),undefined,s);
 }
 for(const s of ['1e','1,5','1e+900','+','2x','--1','NaN','0x23'])a.throws(()=>M.number(s));
});
test('typed arrays of observations and independent Type B sources',()=>{
 const x={...U.empty('r','mm','1,2,3'),type:'step',amount:'0.5'};
 const v=U.input(x);
 close(v.average,2);close(v.sd,1);close(v.uA,1/Math.sqrt(3));close(v.uB,.5/Math.sqrt(12));
 close(U.input({...x,type:'half'}).uB,.5/Math.sqrt(3));
 close(U.input({...x,type:'expanded'}).uB,.25);
 close(U.input({...x,type:'standard'}).uB,.5);
 a.equal(U.input({...x,data:'0.1 0.1 0.1'}).sd,0);
 a.equal(U.input({...x,data:'5'}).sd,null);
 for(const s of ['','1,,3','1, ,3','2\n\n2','1\t\t2','1,','1 bad','1 2 '.repeat(510)])a.throws(()=>U.read(s));
 a.throws(()=>U.input({...x,amount:'-1'}),code('negative'));
 a.throws(()=>U.input({...x,type:'expanded',factor:'0'}),code('factor'));
});
test('shared origin cancels in a difference but reinforces a sum',()=>{
 const p=E.load('ruler');p.outputs.push({name:'S',formula:'b + a',unit:'mm'});
 const {results:[l,s],vars}=U.model(p);
 close(l.value,74.24);close(l.u,.07527726527090814);close(l.independent,.29268868558020256);
 close(l.parts.at(-1).variance,0);close(s.parts.at(-1).u,.4);
 close(l.doubleN**2,vars.reduce((n,v)=>n+v.uA**2/2+v.uB**2,0));
 a.ok(l.u<l.independent&&s.u>s.independent);
 p.common[0].effects[0]='-0.20';
 const m=U.model(p);close(m.results[0].u,s.u);close(m.results[1].u,l.u);
});
test('same variable in ratio differs from two independent identical readings',()=>{
 const p=E.load('ruler');p.common=[];
 p.inputs[0].data=p.inputs[1].data='1234.3';
 p.outputs=[{name:'r',formula:'a/a',unit:'1'},{name:'q',formula:'a/b',unit:'1'}];
 const [r,q]=U.model(p).results;
 a.equal(r.u,0);a.equal(r.curvature,0);close(q.u,Math.sqrt(2)*.1/Math.sqrt(12)/1234.3);
 a.ok(q.u>0);
});
test('JCGM 100:2008 H.2, first approach from raw observations and output correlations',()=>{
 const p=E.load('gum'),m=U.model(p);
 const expected=[[127.73216993,.071071407397,.19454445449],[219.84651191,.29558167736,.20090930593],[254.25970195,.23633613008,.20407642545]];
 for(let i=0;i<3;i++){
   const y=m.results[i],target=expected[i];
   close(y.value,target[0],1e-10);close(y.u,target[1]);close(y.independent,target[2]);
   close(y.expanded,y.u*2);close(y.doubleN,y.u/Math.sqrt(2));
 }
 close(m.outCorrelation[0][1],-.58842978,1e-8);close(m.outCorrelation[1][2],.99251165,1e-8);
 close(m.outCorrelation[0][2],-.48525922,1e-8);
 for(const x of p.inputs)x.group='';
 const unpaired=U.model(p);
 for(let i=0;i<3;i++)close(unpaired.results[i].u,expected[i][2]);
});
test('paired series align explicitly, cancellation is stable, one-column and incomplete groups fail',()=>{
 const p=E.load('ruler');p.common=[];
 p.inputs=[U.empty('a','mm','1 2 3','A'),U.empty('b','mm','2 3 4','A')];
 const m=U.model(p);close(m.results[0].u,0);
 a.ok(m.results[0].warnings.includes('cancelled'));
 p.inputs[1].data='3 2';a.throws(()=>U.model(p),code('pair'));
 p.inputs[1].group='';a.throws(()=>U.model(p),code('pair'));
});
test('curvature and zero-crossing diagnostics do not claim coverage',()=>{
 const p=E.load('curve'),y=U.model(p).results[0];
 a.equal(y.u,0);close(y.curvature,.04);a.ok(y.warnings.includes('curved'));
 p.inputs[0].data='.15';p.outputs=[{name:'r',formula:'1/x',unit:''}];
 a.ok(U.model(p).results[0].warnings.includes('divide'));
 p.inputs[0].data='0';p.inputs.push({...p.inputs[0],name:'t'});p.outputs[0].formula='x*t';
 const t=U.model(p).results[0];a.ok(t.warnings.includes('curved'));a.equal(t.unit,'m^2');close(t.curvature,Math.sqrt(.0008)*1e-6);
 p.outputs[0].unit='mm^2';close(U.model(p).results[0].curvature,Math.sqrt(.0008));
});
test('imports, projection columns, rounding and safe summary export',()=>{
 const inputs=U.columns('\ufeffx[mm],"B[s]"\r\n1,3\r\n2,4',true);
 a.equal(inputs[0].group,'A');a.equal(inputs[1].data,'3 4');
 a.equal(U.columns('x\tB\n1\t3')[0].group,'');
 for(const str of ['a,a\n2,3','a\n','a,b\n2,','x,y\n2\n3','a,b\nbad,3','a[bad]\n2'])a.throws(()=>U.columns(str));
 for(const id of E.ids){
   const p=E.load(id),clean=U.restore(JSON.stringify(p));a.deepEqual(clean,p);
   const csv=U.csv(U.model(p));a.ok(csv.includes('output_r'));a.ok(!/NaN|Infinity|undefined/.test(csv));
 }
 const p=E.load('ruler');p.common[0].name='=SUM()';a.throws(()=>U.model(p));
 a.equal(U.label(13.452,.0137),'13.452 ± 0.014');
 a.equal(U.label(3.041,.0999),'3.04 ± 0.10');
 a.deepEqual(U.rounded(.00000455,.0000002),{value:'45.5',u:'2.0',exp:-7});
 for(const v of ['null','{"schema":"bad"}','3','[]','bad'])a.throws(()=>U.restore(v));
});
