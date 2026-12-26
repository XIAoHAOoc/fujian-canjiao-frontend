const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Keep the default local launch fast without serving a classroom build from
// a different checkout. Public classroom media is served directly from disk.
const output = '.next-classroom';
const sourcePattern = /\.(?:[cm]?[jt]sx?|s?css|less|json|yaml|html)$/i;
function sourceSignature(root) {
  const digest = createHash('sha256');
  function add(relative) {
    const data = fs.readFileSync(path.join(root,relative));
    digest.update(JSON.stringify([relative, data.length])).update(data);
  }
  function visit(relative) {
    const entries = fs.readdirSync(path.join(root,relative),{withFileTypes:true});
    for(const entry of entries.sort((a,b)=>a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      if(entry.name.startsWith('.') || entry.name==='node_modules')continue;
      const file = relative+'/'+entry.name;
      if(file==='next/public' || file==='next/next-env.d.ts' || file.startsWith('local/test-'))continue;
      if(entry.isDirectory()) visit(file);
      else if(entry.isFile() && sourcePattern.test(entry.name)) add(file);
    }
  }
  visit('next');
  visit('local');
  for(const name of ['package.json','pnpm-lock.yaml','package-lock.json','tailwind.config.js','tsconfig.json','node_modules/next/package.json']){
    if(fs.existsSync(path.join(root,name)))add(name);
  }
  return digest.digest('hex');
}

function writeBuildStamp(root, before) {
  const folder = path.join(root,'next',output);
  const id = fs.readFileSync(path.join(folder,'BUILD_ID'),'utf8').trim();
  if (!id || sourceSignature(root)!==before) return false;
  fs.writeFileSync(path.join(folder,'classroom-source.json'),JSON.stringify({id,signature:before}));
  return true;
}

function currentBuild(root) {
  const folder = path.join(root,'next',output);
  try {
    const {id,signature} = JSON.parse(fs.readFileSync(path.join(folder,'classroom-source.json'),'utf8'));
    return Boolean(id && id===fs.readFileSync(path.join(folder,'BUILD_ID'),'utf8').trim() &&
      ['build-manifest.json','routes-manifest.json','server/pages-manifest.json','static/chunks'].every(f=>fs.existsSync(path.join(folder,f))) &&
      signature===sourceSignature(root));
  } catch {
    // A missing build or an unfinished compilation should leave development available.
    return false;
  }
}

module.exports={output,sourceSignature,writeBuildStamp,currentBuild};

