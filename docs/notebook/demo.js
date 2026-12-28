'use strict';
// All records are synthetic. No network or external data needed.
const BookSample=(()=>{
 const code=(id,count,source,stdout)=>({
   id,cell_type:'code',metadata:{},execution_count:count,source,
   outputs:stdout?[{output_type:'stream',name:'stdout',text:stdout}]:[]
 });
 const original=()=>new File([JSON.stringify({
   nbformat:4,nbformat_minor:5,
   metadata:{kernelspec:{display_name:'Python 3',language:'python',name:'python3'}},
   cells:[
     {id:'prompt',cell_type:'markdown',metadata:{},source:[
       '# How long did we wait for the shuttle?\n',
       'Compare the mean and the longest wait over five mornings. All values are fictional.\n',
       '五个早晨，平均和最长各等了多久？示例数据为虚构。'
     ]},
     code('setup',1,['import csv\n','from pathlib import Path\n','from statistics import mean']),
     code('load-data',5,[
       'with open("/home/student/course/waits.csv", encoding="utf-8", newline="") as src:\n',
       '    waits = [int(row["minutes"]) for row in csv.DictReader(src)]\n',
       'print(len(waits))'
     ],'5\n'),
     code('stop-name',3,'stop = Path("notes/stop.txt").read_text(encoding="utf-8").strip()'),
     code('result',null,'print(f"{stop} | {len(waits)} mornings | mean {mean(waits):.1f} min | max {max(waits)} min")')
   ]
 },null,1)+'\n'],'shuttle.ipynb',{type:'application/x-ipynb+json'});
 const data=()=>[
   new File(['morning,minutes\nMon,4\nTue,12\nWed,7\nThu,8\nFri,9\n'],'waits.csv',{type:'text/csv'}),
   new File(['North Gate\n'],'stop.txt',{type:'text/plain'})
 ];
 return {original,data};
})();
if(typeof module!=='undefined')module.exports=BookSample;
