const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const {currentBuild, output, sourceSignature, writeBuildStamp} = require('./classroom-build.cjs');

test('本地已有课堂版仅在文件齐全、构建编号和源码匹配时自动使用', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fjcj-build-test-'));
  const dest = path.join(root, 'next', output);
  try {
    for (const dir of ['local','next/components','next/public','next/'+output+'/server','next/'+output+'/static/chunks']) {
      fs.mkdirSync(path.join(root,dir), { recursive:true });
    }
    const component = path.join(root,'next/components/head.tsx');
    fs.writeFileSync(component,'first');
    fs.writeFileSync(path.join(root,'local/lesson.cjs'),'lesson');
    assert.equal(currentBuild(root),false);
    const snap = sourceSignature(root);
    fs.writeFileSync(path.join(dest,'BUILD_ID'),'class-a');
    for(const json of ['build-manifest.json','routes-manifest.json','server/pages-manifest.json']) {
      fs.writeFileSync(path.join(dest,json),'{}');
    }
    assert.equal(writeBuildStamp(root,snap),true);
    assert.equal(currentBuild(root),true);
    fs.writeFileSync(path.join(root,'next/public/fixture.txt'),'updated');
    assert.equal(currentBuild(root),true);
    fs.writeFileSync(component,'other');
    assert.equal(currentBuild(root),false);
    assert.equal(writeBuildStamp(root,snap),false);
    fs.writeFileSync(component,'first');
    const shared=path.join(root,'local/another.cjs');
    fs.writeFileSync(shared,'added');
    assert.equal(currentBuild(root),false);
    fs.unlinkSync(shared);
    assert.equal(currentBuild(root),true);
    fs.writeFileSync(path.join(dest,'BUILD_ID'),'class-b');
    assert.equal(currentBuild(root),false);
    assert.equal(writeBuildStamp(root,snap),true);
    fs.unlinkSync(path.join(dest,'server/pages-manifest.json'));
    assert.equal(currentBuild(root),false);
  } finally {
    if(path.dirname(root)===path.resolve(os.tmpdir()) && path.basename(root).startsWith('fjcj-build-test-')) {
      fs.rmSync(root,{recursive:true,force:true});
    }
  }
});

