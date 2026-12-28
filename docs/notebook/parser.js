'use strict';
// Lezer provides ranges in UTF-16 code units, matching source.slice(). Only
// a directly consumed, ordinary Python string can be a rewrite target.
const BookPython=((parser,P)=>{
 const kids=n=>{
   const out=[];
   for(let v=n?.firstChild;v;v=v.nextSibling)if(v.name!=='Comment')out.push(v);
   return out;
 };
 const walk=(top,visit)=>{
   const stack=[top];
   while(stack.length){
     const n=stack.pop();visit(n);
     for(let k=n.lastChild;k;k=k.prevSibling)stack.push(k);
   }
 };
 const readers=new Map();
 function rule(names,keyword){
   for(const name of names.split(' '))readers.set(name,keyword);
 }
 rule('open io.open builtins.open numpy.load','file');
 rule('pandas.read_csv pandas.read_table pandas.read_fwf','filepath_or_buffer');
 rule('datascience.Table.read_table datascience.tables.Table.read_table','filepath_or_buffer');
 rule('pandas.read_excel','io');
 rule('pandas.read_parquet pandas.read_feather','path');
 rule('pandas.read_json pandas.read_stata','path_or_buf');
 rule('numpy.loadtxt numpy.genfromtxt matplotlib.pyplot.imread matplotlib.image.imread','fname');
 rule('PIL.Image.open','fp');
 rule('cv2.imread soundfile.read','filename');
 rule('scipy.io.loadmat','file_name');
 const directories=new Set(['os.chdir','os.fchdir']);
 function args(node){
   const all=kids(node),pos=[],named=new Map();let group=[];
   for(const child of all.slice(1)){
     if(child.name===','||child.name===')'){
       if(group.length===1)pos.push(group[0]);
       else if(group.length===3&&group[0].name==='VariableName'&&group[1].name==='AssignOp')named.set(group[0].from,group);
       else if(group.length>0)return null;
       group=[];
     }else group.push(child);
   }
   return {pos,named};
 }
 function imports(stmt,read){
   const nodes=kids(stmt),mapping=[];
   let base='';
   if(nodes[0]?.name==='from'){
     const i=nodes.findIndex(n=>n.name==='import');if(i<2)return [];
     base=nodes.slice(1,i).map(read).join('')+'.';nodes.splice(0,i+1);
   }else nodes.shift();
   let group=[];
   const end=()=>{
     if(!group.length)return;
     const alias=group.findIndex(n=>n.name==='as');
     const value=group.slice(0,alias===-1?group.length:alias).map(read).join('');
     const name=alias===-1?(base?value:value.split('.')[0]):read(group.at(-1));
     mapping.push({name,full:!base&&alias===-1?name:base+value});
     group=[];
   };
   for(const n of nodes){
     if(n.name===',')end();
     else if(n.name!=='('&&n.name!==')')group.push(n);
   }
   end();return mapping;
 }
 function state(){
   return {names:new Map(),values:new Map(),writes:new Map(),roots:new Set(),readers:[],notices:[],shift:false,open:true,tokens:0};
 }
 function scan(src,cell,env){
   P.check(src.length<=120000,'largeCell');
   const lines=[0];for(let i=0;i<src.length;i++)if(src[i]==='\n')lines.push(i+1);
   function line(at){
     let a=0,b=lines.length;
     while(a<b){const k=(a+b)>>>1;if(lines[k]<=at)a=k+1;else b=k;}
     return a;
   }
   const notice=(kind,at=0)=>env.notices.push({kind,cell,line:line(at)});
   // Do not interpret shell commands or IPython-specific syntax as Python.
   // Ignore these cells conservatively, since they may change the namespace.
   const blanked=src.replace(/^[ \t]*%matplotlib[ \t]+inline[ \t]*\r?$/gm,s=>' '.repeat(s.length));
   if(/^\s*[%!?]/m.test(blanked)){
     notice('magic');env.values.clear();
     if(/^\s*%?(?:cd|pushd|popd)\b/m.test(blanked))env.shift=true;
     env.names.clear();
     return;
   }
   if(blanked!==src)notice('inline');
   const tree=parser.parse(blanked);
   let error=null;
   walk(tree.topNode,n=>{
     P.check(++env.tokens<=300000,'complex');
     if(n.type.isError&&!error)error=n;
   });
   if(error){notice('parse',error.from);env.values.clear();env.names.clear();return;}
   const read=n=>src.slice(n.from,n.to);
   const parts=arg=>{
     const values=args(arg);
     if(!values)return null;
     const {pos,named}=values,kwargs=new Map();
     for(const a of named.values())kwargs.set(read(a[0]),a[2]);
     return {pos,kwargs,get:(n,name)=>pos[n]||kwargs.get(name)};
   };
   function qualified(node,depth=0){
     if(!node||depth>12)return '';
     if(node.name==='VariableName'){
       const name=read(node);
       return env.names.get(name)||(name==='open'&&env.open?'open':'');
     }
     if(node.name==='MemberExpression'){
       const [obj,dot,prop]=kids(node);
       if(!obj||dot?.name!=='.'||prop?.name!=='PropertyName')return '';
       const parent=qualified(obj,depth+1);
       return parent?parent+'.'+read(prop):'';
     }
     return '';
   }
   function folded(node,depth=0){
     if(!node||depth>14)return null;
     const fold=n=>folded(n,depth+1);
     if(node.name==='String'){
       const value=P.decodeLiteral(read(node));
       return value===null||value.length>1024?null:{value,kind:'string',token:node};
     }
     if(node.name==='VariableName'){
       const v=env.values.get(read(node));
       return v?{value:v.value,kind:v.kind,guess:v.guess}:null;
     }
     if(node.name==='ParenthesizedExpression')return fold(kids(node)[1]);
     if(node.name==='ContinuedString'){
       const terms=kids(node).map(fold);if(terms.some(v=>v?.kind!=='string'))return null;
       const value=terms.map(v=>v.value).join('');
       return value.length>1024?null:{value,kind:'string',guess:terms.some(v=>v.guess)};
     }
     if(node.name==='CallExpression'){
       const [target,arg]=kids(node),fn=qualified(target),a=parts(arg);
       if(!['pathlib.Path','os.path.join'].includes(fn)||!a?.pos.length||a.kwargs.size)return null;
       const terms=a.pos.map(fold);
       if(terms.some(v=>!v))return null;
       const value=P.join(terms.map(t=>t.value));
       if(value===null)return null;
       const path=fn==='pathlib.Path';
       return {value,kind:path?'path':'string',token:path&&terms.length===1?terms[0].token:null,guess:terms.some(t=>t.guess)};
     }
     if(node.name==='BinaryExpression'){
       const [a,op,b]=kids(node),left=fold(a),right=fold(b);if(!left||!right)return null;
       if(read(op)==='/'&&left.kind==='path'){
         const value=P.join([left.value,right.value]);
         return value===null?null:{value,kind:'path',guess:left.guess||right.guess};
       }
       if(read(op)==='+'&&left.kind==='string'&&right.kind==='string'&&left.value.length+right.value.length<=1024)
         return {value:left.value+right.value,kind:'string',guess:left.guess||right.guess};
     }
     return null;
   }
   function processCall(n,nested){
     const [target,arg]=kids(n),full=qualified(target),a=parts(arg);
     const wrote=input=>{
       if(input?.value)env.writes.set(input.value,{cell,line:line(n.from)});
     };
     const method=target?.name==='MemberExpression'?read(target.lastChild):'';
     if(a&&['savefig','to_csv','to_excel','to_parquet','to_json','savetxt','imsave'].includes(method)){
       wrote(folded(a.pos[0]));return;
     }
     if(method==='write_bytes'||method==='write_text'){
       wrote(folded(target.firstChild));return;
     }
     if(directories.has(full)){
       notice('cwd',n.from);env.shift=true;env.values.clear();return;
     }
     const named=readers.get(full);
     let reader=full,input,mode,kind;
     if(named){
       if(!a){notice('dynamic',n.from);return;}
       if(['open','io.open','builtins.open'].includes(full))mode=a.get(1,'mode');
       input=folded(a.get(0,named));
     }else if(target.name==='MemberExpression'){
       const [obj,dot,prop]=kids(target);
       if(dot?.name!=='.'||!prop||!['open','read_text','read_bytes'].includes(read(prop)))return;
       input=folded(obj);
       if(!input||input.kind!=='path'){
         if(!full||!full.endsWith('.open'))notice('dynamic',n.from);
         return;
       }
       reader='Path.'+read(prop);
       if(!a){notice('dynamic',n.from);return;}
       if(read(prop)==='open')mode=a.get(0,'mode');
     }else return;
     if(mode){
       const resolvedMode=folded(mode);
       const value=resolvedMode?.guess?null:resolvedMode?.value;
       if(!value||value.includes('+')){notice('dynamic',n.from);return;}
       if(/[wax]/.test(value)){wrote(input);return;}
       if(!/^r(?:b|t)?$|^[bt]r$/.test(value)){notice('dynamic',n.from);return;}
     }
     if(!input){notice('dynamic',n.from);return;}
     const {value,token}=input;kind=P.classify(value);
     let context=n.parent;
     while(context&&context.name!=='Script'){
       if(/Comprehension|Lambda|Generator/.test(context.name)){nested=true;break;}
       context=context.parent;
     }
     if(nested||env.shift||kind==='move'&&(!token||input.guess))kind='manual';
     const writer=env.writes.get(value);
     if(writer)kind='generated';
     if(kind==='unknown'){notice('dynamic',n.from);return;}
     const result={reader,cell,line:line(n.from),value,kind,writer,candidate:!!input.guess};
     if(kind==='move'&&token)result.edit={from:token.from,to:token.to,was:read(token)};
     env.readers.push(result);
     P.check(env.readers.length<=1500,'complex');
   }

   function invalidate(name){
     env.names.delete(name);env.values.delete(name);
     if(name==='open')env.open=false;
   }
   function stmt(n){
     if(n.name==='StatementGroup'){
       for(const x of kids(n))if(x.name!==';')stmt(x);
       return;
     }
     if(n.name==='ImportStatement'){
       for(const {name,full} of imports(n,read)){
         if(name==='*'){
           notice('star',n.from);env.names.clear();env.open=false;
           // Earlier names may have been shadowed. Keep them only as
           // proposals for relative paths, with no bulk match or edits.
           for(const v of env.values.values())v.guess=true;
           if(full==='datascience.*'){
             env.names.set('Table','datascience.Table');env.roots.add('datascience');
           }
           continue;
         }
         const base=full.split('.')[0];if(base)env.roots.add(base);
         invalidate(name);env.names.set(name,full);
       }
       return;
     }
     const blocks=['FunctionDefinition','ClassDefinition','DecoratedStatement','ForStatement','IfStatement','WhileStatement','TryStatement','MatchStatement','AsyncStatement'];
     const nested=blocks.includes(n.name);
     const bound=[],outerNames=nested?new Map(env.names):null;
     walk(n,k=>{
       if(nested&&k.name==='ImportStatement'){
         for(const {name,full} of imports(k,read))if(name!=='*')env.names.set(name,full);
       }
       if(k.name==='CallExpression')processCall(k,nested);
       if(k.name==='AssignStatement'||k.name==='UpdateStatement'){
         for(const node of kids(k)){
           if(['AssignOp','UpdateOp','TypeDef'].includes(node.name))break;
           if(node.name==='VariableName')bound.push(read(node));
         }
       }
       if(k.name==='DeleteStatement')for(const v of kids(k))if(v.name==='VariableName')bound.push(read(v));
       if(k.name==='FunctionDefinition'||k.name==='ClassDefinition'){
         const name=kids(k).find(v=>v.name==='VariableName');
         if(name)bound.push(read(name));
       }
       if(k.name==='WithStatement'||k.name==='ForStatement')
         for(const v of kids(k))if(v.name==='VariableName')bound.push(read(v));
     });
     if(outerNames)env.names=outerNames;
     const children=kids(n).filter(k=>k.name!=='TypeDef');
     const plain=n.name==='AssignStatement'&&children.length===3&&children[0].name==='VariableName'&&children[1].name==='AssignOp';
     const val=plain?folded(children[2]):null;
     for(const name of bound)invalidate(name);
     if(val)env.values.set(read(children[0]),{value:val.value,kind:val.kind,guess:val.guess});
   }
   for(const n of kids(tree.topNode))stmt(n);
   P.check(env.notices.length<=3000&&env.roots.size<=600,'complex');
 }
 return {state,scan};
})(...(typeof module!=='undefined'?[require('./vendor/python.js'),require('./paths.js')]:[NotebookParser,BookPaths]));
if(typeof module!=='undefined')module.exports=BookPython;
