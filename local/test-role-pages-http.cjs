const assert=require('assert/strict');
(async()=>{
 let count=0;
 const port = Number(process.env.FJCJ_WEB_PORT || 8080);
 assert.ok(require('./classroom-port.cjs').localPorts.includes(port));
 const suffixes=['','/login','/systems/simulation','/systems/simulation/map','/systems/simulation/models?modelTab=aftox-native','/systems/support','/systems/simulation/cases?caseId=1&caseView=resume','/systems/simulation/case-learning-progress?caseId=1','/systems/simulation/records','/systems/simulation/response-start','/systems/support/isolation','/systems/simulation/boat-platform','/systems/support/records?kind=chemical','/systems/system','/systems/practical/records','/systems/spatial/map','/systems/spatial/models'];
 for(const audience of ['teacher','student'])for(const suffix of suffixes){
  const response=await fetch(`http://127.0.0.1:${port}/app/${audience}${suffix}`);
  assert.equal(response.status,200);
  const html=await response.text(),data=JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]);
  assert.equal(data.page,`/${audience}/[[...path]]`,'地址须匹配对应身份页面');
  count++;
 }
 console.log(`PASS ${count} 个师生门户、新工具及兼容地址匹配对应身份路由`);
})().catch(e=>{console.error(e.message);process.exitCode=1;});
