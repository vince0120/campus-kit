'use strict';
// A short original micro-lesson. The captions deliberately use different
// line breaks, and one observation only appears on the first track.
const ParallelExample=()=>{
 const sample=[
   [[0,1610,'How tall is a tree'],[1620,3770,'if we can only measure its shadow?'],
    [4000,7380,'Place a 1 m pole upright on level ground.'],
    [7590,9180,'At the same moment,'],[9240,11300,'measure both shadows.'],
    [11740,14500,'The pole casts a shadow of 0.8 m.'],
    [14950,17400,'The shadow of the tree is 4 m long.'],
    [17710,19100,'[Sketch on the board]'],
    [19870,22940,'Look at the two right triangles.'],
    [23270,24500,'The rays are parallel,'],[24570,26800,'so the triangles are similar.'],
    [27220,29220,'The ratio of their heights'],[29280,31770,'equals the ratio of their shadows.'],
    [32240,35680,'The tree is 5 times as tall as the pole.'],
    [36000,39380,'How would a slope change the result?']],
   [[40,3850,'只量影子，怎么算出树高？'],
    [3980,5110,'找一块平地，'],[5140,7450,'竖起一根 1 米长的杆。'],
    [7590,11400,'在同一时刻量出两道影子的长度。'],
    [11790,14500,'杆的影子长 0.8 米。'],
    [14980,17300,'树的影子长 4 米。'],
    [19920,22830,'看这两个直角三角形。'],
    [23330,26830,'阳光平行，所以这两个三角形相似。'],
    [27210,29290,'树高与杆高之比，'],[29320,31750,'等于它们的影长之比。'],
    [32270,35780,'这棵树的高度是杆高的 5 倍。'],
    [36110,37200,'如果地面有坡度，'],[37300,39400,'结果会怎样变化？']]
 ];
 return sample.map((track,k)=>Parallel.parse((k?'WEBVTT\n\n':'')+track.map(([a,b,s],i)=>{
   const fmt=x=>Parallel.clock(x,true,k?'.':',');
   return (i+1)+'\n'+fmt(a)+' --> '+fmt(b)+'\n'+s;
 }).join('\n\n')));
};
