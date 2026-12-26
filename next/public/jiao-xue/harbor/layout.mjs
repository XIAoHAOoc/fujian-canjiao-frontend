// Local metres, x east and z south. Geometry follows the teaching imagery.
// Pipe runs and equipment are illustrations, not engineering drawings.
export const metre=4.324, X=u=>(u-561)*metre, Z=w=>(w-318)*metre;
export const site=(u,w,h=0)=>[X(u),h,Z(w)];
export const references={
  wharf:site(551.72,320.16,6),raft:site(658.91,201.97,1),
  village:site(365.07,321.19,14),south:site(372.02,640.98,13),west:site(82.96,658.07,22)
};
export const pumpX=X(415),pumpZ=Z(369),shaftY=6.04;
export const pumpAt=(x=0,y=0,z=0)=>[pumpX+x,shaftY+y,pumpZ+z];
export const tank=[X(408)+77,26.62,Z(425)];
export const bridgeZ=Z(338),wharfLine=i=>[-11.75-i*1.35,6.66,bridgeZ+(2-i)*1.35];
export const corridorX=X(422.5);
export const feed=[
  tank,[tank[0],7.72,tank[2]-28.6],[corridorX,7.72,tank[2]-28.6],
  [corridorX,7.72,pumpZ],[pumpX+5.7,7.72,pumpZ],[pumpX+5.7,shaftY,pumpZ],
  pumpAt(),pumpAt(0,1.68),[pumpX,7.72,wharfLine(0)[2]],
  [X(450),7.72,wharfLine(0)[2]],[X(456),6.66,wharfLine(0)[2]],
  wharfLine(0),[-11.75,6.69,0],[-11.75,7.8,0],[-7.83,7.8,0]
];
