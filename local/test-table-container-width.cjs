const assert=require('assert/strict');
const widthFor=require('./table-container-width.cjs')('ant-table');
assert.equal(widthFor(null,700),700);
assert.equal(widthFor(undefined,700),700);
assert.equal(widthFor({querySelector:selector=>{assert.equal(selector,'.ant-table-container');return null;}},700),700);
const old=global.getComputedStyle;
try{
 const container={};global.getComputedStyle=element=>{assert.equal(element,container);return{borderLeftWidth:'1px',borderRightWidth:'2px'};};
 const element={querySelector:()=>container};assert.equal(widthFor(element,700),697);
 // The same callback remains safe when a queued resize fires after the ref detaches.
 assert.equal(widthFor(null,700),700);
}finally{if(old===undefined)delete global.getComputedStyle;else global.getComputedStyle=old;}
console.log('PASS 表格存活时扣除边框宽度，空容器与卸载后回调安全返回，保留原布局规则');
