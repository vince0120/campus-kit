'use strict';
const PairDemo=[
 'method,seed,dataset,split,status,accuracy,loss',
 '原模型,01,Campus-10,test,FINISHED,80.0%,0.64',
 '加增强,01,Campus-10,test,FINISHED,81.6%,0.58',
 '原模型,02,Campus-10,test,FINISHED,82.0%,0.53',
 '加增强,02,Campus-10,test,FINISHED,81.5%,0.55',
 '原模型,03,Campus-10,test,FINISHED,80.8%,0.59',
 '加增强,03,Campus-10,test,FINISHED,82.1%,0.52',
 '原模型,04,Campus-10,test,FINISHED,81.3%,0.57',
 '加增强,04,Campus-10,test,FINISHED,81.3%,0.55',
 '原模型,05,Campus-10,test,FINISHED,82.4%,0.51',
 '加增强,05,Campus-10,test,FINISHED,83.2%,0.49',
 '原模型,06,Campus-10,test,FINISHED,80.1%,0.63',
 '加增强,06,Campus-10,test,FINISHED,81.1%,0.57',
 '原模型,07,Campus-10,test,FINISHED,81.3%,0.55',
 '加增强,07,Campus-10,test,FINISHED,87.1%,0.37',
 '加增强,07,Campus-10,test,FINISHED,79.8%,0.66',
 '原模型,08,Campus-10,test,FINISHED,79.2%,0.68',
 '加增强,08,Campus-10,test,FAILED,,',
 '原模型,09,Campus-10,test,FINISHED,81.1%,0.57',
 '加增强,09,Campus-10,validation,FINISHED,91.1%,0.18'
].join('\r\n');
if(typeof module!=='undefined')module.exports=PairDemo;
