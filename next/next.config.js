/* eslint-disable @typescript-eslint/no-var-requires */
/**
 * @type {import('next').NextConfig}
 */
const path = require('path');
const fse = require('fs-extra');
const { env } = require('process');
const localMode = env.LOCAL_MODE === 'true';
const legacyNext = Number(require('next/package.json').version.split('.')[0]) < 16;

if (fse.existsSync(path.join(__dirname, '../node_modules/maptalks/dist'))) {
  fse.copySync(
    path.join(__dirname, '../node_modules/maptalks/dist'),
    path.join(__dirname, './public/vendors/maptalks')
  );
}

if (!localMode && fse.existsSync(path.join(__dirname, '../node_modules/cesium/Build/Cesium'))) {
  fse.copySync(
    path.join(__dirname, '../node_modules/cesium/Build/Cesium'),
    path.join(__dirname, './public/vendors/Cesium')
  );
}

if (!localMode) require('dotenv').config();
const publicKey = localMode ? '' : Buffer.from(env.PUBLIC_KEY, 'base64').toString('utf8');

const nextConfig = {
  reactStrictMode: false,
  ...(localMode && !legacyNext && { devIndicators: false }),
  distDir: process.env.distDir,
  ...(legacyNext && { swcMinify: false, eslint: { ignoreDuringBuilds: true } }),
  ...(!legacyNext && { outputFileTracingRoot: path.join(__dirname, '..') }),
  env: {
    NEXT_PUBLIC_FJCJ_BASE_PATH: env.basePath || '',
    NEXT_PUBLIC_FJCJ_LOCAL_MODE: String(localMode)
  },
  typescript: {
    ignoreBuildErrors: true
  },
  assetPrefix: process.env.assetPrefix || '',
  basePath: process.env.basePath || '',
  images: { unoptimized: true },
  redirects: async () => localMode ? [
    { source: '/', destination: '/local-teaching', permanent: false },
    { source: '/app/local-teaching', destination: '/local-teaching', permanent: false }
  ] : [],
  rewrites: async () => {
    return [
      ...(localMode
        ? [{ source: '/local-api/:path*', destination: `${process.env.LOCAL_API_URL || 'http://127.0.0.1:8083'}/local-api/:path*` }]
        : []),
      ...(localMode ? [] : [{
        source: '/:any*',
        destination: '/'
      }])
    ];
  },

  ...(!localMode && { publicRuntimeConfig: {
    localMode,
    key: publicKey,
    publicKey,
    baseUrl: process.env.assetPrefix || '',
    basePath: process.env.basePath || '',
    authUrl: process.env.authUrl || 'https://dev.scet.com.cn/project/fjcj/auth',
    onlyofficeUrl: process.env.onlyofficeUrl || 'https://dev.scet.com.cn/onlyoffice/',
    signinUrl: process.env.signinUrl || 'https://dev.scet.com.cn/project/fjcj/auth/built-in/fujian-canjiao/signin.html',
    ENV: env.NODE_ENV
  } }),
  compiler: {
    styledComponents: true
  },
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    if (localMode) {
      if (dev) config.cache = { type: 'memory' };
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^\.\.\/legacy-entry$/, path.join(__dirname, 'classroom-entry.tsx')));
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^\.\/hooks\/useContainerWidth$/, resource => {
        if (/[\\/]antd[\\/](es|lib)[\\/]table$/.test(resource.context)) {
          resource.request = path.join(__dirname, '../local/table-container-width.cjs');
        }
      }));
    }
    config.snapshot.managedPaths = [/^(.+?[\\/]node_modules[\\/])((?!@scet\/).)+/]; // 在next原基础修改的
    config.externals = [...config.externals, { maptalks: 'maptalks', cesium: 'Cesium' }];

    config.resolve.alias['@components'] = path.join(__dirname, './components');
    config.resolve.alias['@axios'] = path.join(__dirname, './tools/request.ts');
    config.resolve.alias['@jaxios'] = path.join(__dirname, './tools/requestJava.ts');
    config.resolve.alias['@context'] = path.join(__dirname, './context');
    config.resolve.alias['@style'] = path.join(__dirname, './styles');
    config.resolve.alias['@api'] = path.join(__dirname, './apis');
    config.resolve.alias['@public'] = path.join(__dirname, './public');
    config.resolve.alias['@tools'] = path.join(__dirname, './tools');
    config.resolve.alias['@hooks'] = path.join(__dirname, './hooks');

    return config;
  }
};

module.exports = localMode ? nextConfig : require('next-transpile-modules')(
  Object.keys(require('../package.json').dependencies).filter(name => name.startsWith('@scet/'))
)(nextConfig);
