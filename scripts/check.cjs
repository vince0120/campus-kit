const {readdirSync}=require('node:fs');
const {spawnSync}=require('node:child_process');
const {resolve}=require('node:path');
const root=resolve(__dirname,'..');
const tests=readdirSync(resolve(root,'tests')).sort().map(f=>'tests/'+f);
function run(args) {
  const res=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});
  if(res.status!==0)process.exit(res.status||1);
}
run(['scripts/offline.cjs']);
run(['--test',...tests.filter(f=>f.endsWith('.test.cjs'))]);
if (process.argv.includes('--browser')) {
  for (const f of tests.filter(f=>f.endsWith('.browser.cjs')))run([f]);
}
