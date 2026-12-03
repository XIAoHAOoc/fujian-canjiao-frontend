export type DiffusionMapCamera = { current: {center:[number,number],zoom:number}|null };

// Fit beside the desktop panel or above the mobile bottom sheet.
export function diffusionMapViewport(width:number,height:number,panel:any,toolbarBottom:number){
 let left=20,right=20,top=Math.max(20,toolbarBottom+16),bottom=48;
 if(panel&&panel.width>0&&panel.height>0){
  if(panel.width>width*.7)bottom=Math.max(bottom,height-panel.top+16);
  else left=Math.max(left,panel.right+20);
 }
 left=Math.min(left,Math.max(20,width-120));top=Math.min(top,Math.max(20,height-120));
 const usableWidth=Math.max(80,width-left-right),usableHeight=Math.max(80,height-top-bottom);
 return {left,right,top,bottom,usableWidth,usableHeight,
  offsetX:(left+width-right)/2-width/2,offsetY:(top+height-bottom)/2-height/2,
  zoomAdjustment:Math.log2(Math.min(usableWidth/width,usableHeight/height))-.2};
}
