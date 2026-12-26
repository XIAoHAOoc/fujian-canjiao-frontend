const { copyFile, cp, lstat, mkdir, readdir, realpath, rename, rm, mkdtemp } = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const guides = [
  '课堂快速上手.md',
  '本地完整系统使用说明.md',
  '独立子系统与师生端使用说明.md',
  '化工安全与风险模型教学说明.md',
  '课堂实训教师指南.md',
  '六个教学子系统使用说明.md'
];
const frontend = [
  'next/next.config.js', 'next/postcss.config.js', 'next/tsconfig.json', 'next/next-env.d.ts',
  'next/pages', 'next/styles', 'next/public',
  'next/components/local-operations',
  'next/components/common/header/nav.module.scss',
  'next/components/mo-ni-fang-zhen/jiao-xue/index.module.css',
  'next/components/mo-ni-fang-zhen/jiao-xue/event.json',
  'next/components/mo-ni-fang-zhen/jiao-xue/scene.json',
  'next/components/mo-ni-fang-zhen/jiao-xue/emulation.json'
];

async function copyProjectFile(directory, name) {
  await cp(path.join(root, name), path.join(directory, name), {
    recursive: true,
    filter: async source => {
      if (source === path.join(root, 'next', 'public', 'vendors')) return false;
      if (path.basename(source).startsWith('.')) return false;
      const entry = await lstat(source);
      if (entry.isDirectory() || entry.isFile()) return true;
      throw new Error(`无法打包链接或设备文件 ${source}`);
    }
  });
}

async function prepareClassroom(destination) {
  const parent = await realpath(path.dirname(path.resolve(destination)));
  const target = path.join(parent, path.basename(destination));
  const entries = [...guides, 'start-local.cmd', 'stop-local.cmd', 'check-classroom.cmd', 'tailwind.config.js', ...frontend];
  for (const name of [...entries, 'local']) {
    const relative = path.relative(path.join(root, name), target);
    if (!relative || !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`)) {
      throw new Error('请选择打包来源之外的新目录。');
    }
  }
  // Reserve the target so another preparation cannot claim it during the copy.
  await mkdir(target);
  let stage;
  try {
    stage = await mkdtemp(path.join(parent, '.fjcj-classroom-'));
    for (const name of entries) {
      await copyProjectFile(stage, name);
    }
    await copyFile(path.join(root, 'next', 'classroom-entry.tsx'), path.join(stage, 'next', 'pages', 'index.tsx'));
    await mkdir(path.join(stage, 'local'));
    for (const name of await readdir(__dirname)) {
      if (/^(?:attach-original-|build-catalog\.|classroom-package|import-original-|prepare-classroom\.|test(?:[-.]|$))/.test(name)) continue;
      if (/\.(?:cjs|json|sql|kml)$/.test(name)) await copyProjectFile(stage, `local/${name}`);
    }
    await copyFile(path.join(__dirname, 'classroom-package.json'), path.join(stage, 'package.json'));
    await copyFile(path.join(__dirname, 'classroom-package-lock.json'), path.join(stage, 'package-lock.json'));
    await copyFile(path.join(__dirname, 'classroom-install.cmd'), path.join(stage, 'install-classroom.cmd'));
    // Move each top-level directory so the reserved target never replaces an existing project.
    for (const name of await readdir(stage)) await rename(path.join(stage, name), path.join(target, name));
    return target;
  } catch (error) {
    // The target was atomically created by this invocation.
    await rm(target, {recursive:true, force:true});
    throw error;
  } finally {
    if (stage) await rm(stage, {recursive:true, force:true});
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length !== 1) {
    console.error('用法 node local/prepare-classroom.cjs <尚不存在的教学发布目录>');
    process.exitCode = 1;
  } else {
    prepareClassroom(args[0]).then(directory => console.log(`已准备教学发布目录 ${directory}`)).catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
  }
}

module.exports = {prepareClassroom};
