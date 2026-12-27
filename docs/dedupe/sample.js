'use strict';
// Fictional records. The sample contains recurring records, versions and an incomplete entry.
const BookSample=(()=>{
 const ris=[
 'TY  - JOUR',
 'TI  - 图书馆座位预约与到馆率的关系',
 'AU  - 林宁','AU  - 陈雨','PY  - 2025','DO  - 10.0000/demo.seat',
 'AB  - 比较两种预约提醒方式，记录学生到馆的时间和取消预约的情况。此处为虚构示例。',
 'ER  - ',
 '',
 'TY  - JOUR','T1  - 课程回听中的字幕标记','A1  - 周舟','Y1  - 2026/02','JF  - 课堂观察（示例）',
 'DO  - 10.0000/demo.caption.final','N2  - 期刊版增加了第二学期的访谈。','ER  - ',
 '',
 'TY  - CPAPER','TI  - Walking time between classes across campuses','AU  - Wu, Li','PY  - 2025',
 'AB  - A fictional case study about travel times between two campuses.','ER  - ',
 '',
 'TY  - JOUR','TI  - 实验记录的同伴复核','AU  - 罗果','PY  - 2024','DO  - 10.0000/demo.lab',
 'JF  - 实验课札记（示例）','AB  - 以匿名记录为例，比较复核前后的单位遗漏情况。','ER  - '
 ].join('\r\n');
 const bib=[
  '@article{lin25, title={图书馆座位预约与到馆率的关系}, author={林宁 and 陈雨}, year={2025},',
  'doi={https://doi.org/10.0000/DEMO.SEAT}, journal={学习空间研究（示例）}, volume={3}, pages={12--18} }',
  '@unpublished{zhou25, title={课程回听中的字幕标记}, author={周舟}, year={2025},',
  'doi={10.0000/demo.caption.pre}, abstract={预印本，限第一学期。} }',
  '@article{luo24, title={实验记录的同伴复核}, author={罗果}, year={2024}, doi={10.0000/demo.lab},',
  'journal={实验课札记（示例）}, abstract={以匿名记录为例，比较复核前后的单位遗漏情况。} }',
  '@inproceedings{sun25, title={社团接力任务的协作方式}, author={孙洛}, year={2025} }'
 ].join('\n');
 const json=[
  {id:'walk',type:'paper-conference',title:'Walking times between classes across campuses',
   author:[{given:'Li',family:'Wu'}],issued:{'date-parts':[[2025]]},'container-title':'Campus Workshop (example)'},
  {id:'quiet',type:'article-journal',title:'自习区的安静时段',author:[{literal:'杨青'}],issued:{'date-parts':[[2023]]}},
  {id:'untitled',type:'report',abstract:'来自缺少题名和年份的导出项。保留此记录，待回到数据库检查。'}
 ];
 return [{name:'馆藏检索.ris',source:ris},{name:'组员书目.bib',source:bib},{name:'补充检索.json',source:JSON.stringify(json,null,2)}];
})();
if(typeof module!=='undefined')module.exports=BookSample;
