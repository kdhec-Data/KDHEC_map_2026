/* Heat pipe distance filter; original pipe coordinates remain unchanged. */
(() => {
'use strict';
let enabled=false, grid=null, pending=null;
const cache=new Map(), cell=0.025, scale=6371008.8*Math.PI/180;
const button=$('radiusFit'), select=$('radiusSelect');
const status=document.createElement('span');status.className='small';button.after(status);
const baseFiltered=filtered;
filtered=function(){const rows=baseFiltered();return enabled?rows.filter(within):rows;};
function build(paths){
 const g=new Map();
 for(const path of paths)for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];if(!a||!b||![...a,...b].every(Number.isFinite))continue;
  const seg=[a[0],a[1],b[0],b[1]];
  for(let y=Math.floor(Math.min(a[0],b[0])/cell);y<=Math.floor(Math.max(a[0],b[0])/cell);y++)
   for(let x=Math.floor(Math.min(a[1],b[1])/cell);x<=Math.floor(Math.max(a[1],b[1])/cell);x++){
    const key=y+','+x;if(!g.has(key))g.set(key,[]);g.get(key).push(seg);
   }
 }return g;
}
function load(){
 if(grid)return Promise.resolve();
 if(!pending)pending=fetch('./heat-pipes-single.js').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text();}).then(src=>{
  const start=src.indexOf('const data = '),end=src.indexOf(';',start);
  if(start<0||end<0)throw Error('좌표 데이터 없음');
  const data=JSON.parse(src.slice(start+13,end));if(!Array.isArray(data.paths)||!data.paths.length)throw Error('좌표 데이터 없음');
  grid=build(data.paths);if(!grid.size)throw Error('유효 좌표 없음');
 }).finally(()=>{pending=null;});
 return pending;
}
function within(site){
 if(!grid||!Number.isFinite(site.lat)||!Number.isFinite(site.lng))return false;
 const km=Number(select.value),limit=km*1000,lat=site.lat,lng=site.lng;
 const key=lat+','+lng+','+km;if(cache.has(key))return cache.get(key);
 const sx=scale*Math.cos(lat*Math.PI/180),dy=limit/scale,dx=limit/sx;
 const seen=new Set();let match=false;
 outer:for(let y=Math.floor((lat-dy)/cell);y<=Math.floor((lat+dy)/cell);y++)
  for(let x=Math.floor((lng-dx)/cell);x<=Math.floor((lng+dx)/cell);x++)
   for(const s of grid.get(y+','+x)||[]){
    if(seen.has(s))continue;seen.add(s);
    const ay=(s[0]-lat)*scale,ax=(s[1]-lng)*sx,by=(s[2]-lat)*scale,bx=(s[3]-lng)*sx;
    if(Math.min(ax,bx)>limit||Math.max(ax,bx)<-limit||Math.min(ay,by)>limit||Math.max(ay,by)<-limit)continue;
    const vx=bx-ax,vy=by-ay,d=vx*vx+vy*vy,t=d?Math.max(0,Math.min(1,-(ax*vx+ay*vy)/d)):0;
    if((ax+t*vx)**2+(ay+t*vy)**2<=limit**2){match=true;break outer;}
   }
 cache.set(key,match);return match;
}
function setEnabled(value){
 enabled=value;button.classList.toggle('primary',value);button.setAttribute('aria-pressed',String(value));
 button.textContent=value?'반경 보기 해제':'반경 보기';
 status.textContent=value?'열수송관 '+select.value+'km 이내 (좌표 확인 업체)':'';
 $('detail').style.display='none';update();
}
button.setAttribute('aria-pressed','false');
button.addEventListener('click',async e=>{
 e.stopImmediatePropagation();
 if(enabled){setEnabled(false);return;}
 button.disabled=true;status.textContent='열수송관 좌표 확인 중';
 try{await load();setEnabled(true);fit();}catch(err){status.textContent='';alert('열수송관 거리 필터 오류: '+err.message);}finally{button.disabled=false;}
},true);
select.addEventListener('change',()=>{if(enabled){setEnabled(true);fit();}});
$('radiusClear').addEventListener('click',()=>{if(enabled)setEnabled(false);});
$('fit').addEventListener('click',()=>{if(enabled)setEnabled(false);},true);
const notice=refreshEnergyNotice;
refreshEnergyNotice=function(){notice();if(activeTab!=='사업장')$('energyNotice').textContent=energyLoaded?(enabled?'열수송관 거리 기준 · 좌표 없는 사업장은 제외됩니다.':'전체주소 판정 기준 · 좌표 없는 행도 목록과 CSV에 포함됩니다.'):'전체 지역 데이터 미등록: energy-regions.json 파일을 불러오세요.';};
const exportHint=$('exportExcel').nextElementSibling;if(exportHint)exportHint.textContent='현재 검색·업종·종별·열수송관 거리 필터에 해당하는 업체를 저장합니다.';
update();
})();
