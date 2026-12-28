'use strict';
// Run after tour-images.cjs. Only the bundled classroom example is used.
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),assert=require('node:assert/strict');
async function draw(){
 const root='docs/tour/';
 const webp=async id=>'data:image/webp;base64,'+(await fs.readFile(root+'board-'+id+'.webp')).toString('base64');
 const brand=await fs.readFile('docs/shared/mark.svg','utf8');
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
  const p=await b.newPage({viewport:{width:1280,height:640}});
  await p.context().setOffline(true);
  await p.setContent('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>'+
   'body{min-height:100vh;margin:0;color:#effef6;background:radial-gradient(circle,#99e1c528 1.2px,transparent 1.4px) 0 0/24px 24px,linear-gradient(105deg,#0d332e,#125145);font:500 24px Arial,"Microsoft YaHei",sans-serif}'+
   'main{position:absolute;inset:0;background:linear-gradient(90deg,#0d332efc 16%,#0d332e00 73%);padding:64px 54px}'+
   'header{display:flex;align-items:center;gap:14px;font-size:36px;font-weight:700;letter-spacing:-1.2px}'+
   'header svg{width:56px;height:56px}header span{font-size:25px;letter-spacing:1px;margin-left:10px;color:#beede1}'+
   'h1{margin:79px 0 21px;font-size:54px;line-height:1.39;letter-spacing:-1.6px}'+
   'p{margin:0;color:#c1e8d8;font-size:24px;letter-spacing:-.2px}'+
   'aside{margin-top:74px;color:#163c2f;background:#dcf78c;border-radius:100px;padding:14px 26px;display:inline-flex;gap:18px;align-items:center;font-size:24px;font-weight:700}'+
   'section{position:absolute;top:137px;right:49px;width:730px;height:366px;border-radius:24px;overflow:hidden;box-shadow:0 22px 50px #001a15a6,0 0 0 2px #bafad291}'+
   'img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:80% 50%}'+
   '#old{clip-path:inset(0 29% 0 0)}'+
   's{position:absolute;left:71%;top:0;bottom:0;width:4px;background:#e5ff9e;border:none;box-shadow:0 0 10px #133f3988}'+
   'b{display:grid;place-items:center;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#e5ff9e;border-radius:50%;width:59px;height:59px;box-shadow:0 3px 15px #031b1d77}'+
   '</style><main><header>'+brand+'CampusKit <span>课间工具箱</span></header>'+
   '<h1>板书被挡，<br>公式还能补全吗？</h1><p>Drag to reveal the missing steps</p>'+
   '<aside>试试 12 个校园场景 <span>→</span></aside></main>'+
   '<section><img src="'+await webp(2)+'"><img id="old" src="'+await webp(0)+'">'+
   '<s><b><svg width="34" height="24" viewBox="0 0 34 24" fill="none" stroke="#193b31" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5l-7 7 7 7m12-14 7 7-7 7"/></svg></b></s></section></html>');
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()));});
  const png=await p.screenshot({path:root+'cover.png'});
  assert.equal(png.readUInt32BE(16),1280);assert.equal(png.readUInt32BE(20),640);
  assert.ok(png.length<1e6);console.log('Tour preview:',png.length,'bytes');
 }finally{await b.close();}
}
draw().catch(e=>{console.error(e);process.exitCode=1;});
