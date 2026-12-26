// Print the student sheet from the same HTML that is distributed with the model.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'../..');
const file = path.join(root,'next/public/classroom/worksheets/xc-harbor.html');
const target = path.join(root,'output/pdf/XC码头三维实训观察单.pdf');

async function main() {
  const browser = await chromium.launch({ channel:process.env.QG_BROWSER || 'msedge',headless:true,timeout:120000 });
  try {
    const page = await browser.newPage({ viewport:{ width:390, height:844 } });
    page.setDefaultTimeout(90000);
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(img=>img.decode()));
    });
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({ width, height:880 });
      const checks = await page.evaluate(()=>({
        imageCount: document.querySelectorAll('figure img').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
        fit: [...document.querySelectorAll('figure')].every(f=>{
          const label = f.querySelector('figcaption').getBoundingClientRect(), box=f.getBoundingClientRect();
          return label.right<=box.right && label.top>box.top+box.height*.58;
        }),
      }));
      assert.deepEqual(checks, {imageCount:4, overflow:0, fit:true}, 'Layout '+width+' '+JSON.stringify(checks));
    }
    const links = await page.locator('nav a[target="_blank"]').evaluateAll(items=>items.map(a=>a.href));
    assert.equal(links.length,3);
    for(const link of links) assert.ok(fs.existsSync(new URL(link)),link);
    await page.emulateMedia({media:'print'});
    fs.mkdirSync(path.dirname(target),{recursive:true});
    await page.pdf({path:target,format:'A4',preferCSSPageSize:true,printBackground:true,tagged:true});
    const download = path.join(path.dirname(file),'xc-harbor.pdf');
    assert.equal(await page.locator('nav a[download]').getAttribute('href'),path.basename(download));
    fs.copyFileSync(target,download);
    console.log('PASS 4 comparison plates, 4 widths and 3 film links.',target);
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
