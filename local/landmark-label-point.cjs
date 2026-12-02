// Choose a point within a GeoJSON polygon using an even-odd horizontal scan.
// This is a display anchor only, not a surveyed facility coordinate.
function labelPoint(rings){
 if(!Array.isArray(rings)||!rings[0]?.length)return null;
 const all=rings.flat().filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
 if(all.length<3)return null;
 const ys=all.map(p=>p[1]),low=Math.min(...ys),high=Math.max(...ys);
 if(high<=low)return null;
 let best=null;
 for(const fraction of [.5,.35,.65,.2,.8]){
  const y=low+(high-low)*fraction,intersections=[];
  for(const ring of rings){if(!Array.isArray(ring))continue;for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length];
   if(!a||!b||![a[0],a[1],b[0],b[1]].every(Number.isFinite))continue;
   if((a[1]>y)!==(b[1]>y))intersections.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
  }}
  intersections.sort((a,b)=>a-b);
  for(let i=0;i+1<intersections.length;i+=2){const width=intersections[i+1]-intersections[i];if(width>0&&(!best||width>best.width))best={point:[(intersections[i]+intersections[i+1])/2,y],width};}
 }
 return best?.point||null;
}
module.exports={labelPoint};
