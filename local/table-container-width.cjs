// Ant Design 5.9.1 can receive a queued ResizeObserver callback after unmount.
// Keep its border-width adjustment while allowing the detached ref to be null.
module.exports=function useContainerWidth(prefixCls){
 return (element,width)=>{
  if(!element)return width;
  const container=element.querySelector(`.${prefixCls}-container`);
  if(!container)return width;
  const style=getComputedStyle(container);
  return width-parseInt(style.borderLeftWidth,10)-parseInt(style.borderRightWidth,10);
 };
};
