/* eslint-disable @typescript-eslint/no-var-requires */
/**
 * @type {import('next').NextConfig}
 */
const withTM = require('next-transpile-modules');
const packages = require('../package.json');
const path = require('path');
const dotenv = require('dotenv');
const fse = require('fs-extra');
const { env } = require('process');
const modules = Object.keys(packages.dependencies).filter((key) => key.indexOf('@scet') === 0);

if (fse.existsSync(path.join(__dirname, '../node_modules/maptalks/dist'))) {
  fse.copySync(
    path.join(__dirname, '../node_modules/maptalks/dist'),
    path.join(__dirname, './public/vendors/maptalks')
  );
}

if (fse.existsSync(path.join(__dirname, '../node_modules/cesium/Build/Cesium'))) {
  fse.copySync(
    path.join(__dirname, '../node_modules/cesium/Build/Cesium'),
    path.join(__dirname, './public/vendors/Cesium')
  );
}

dotenv.config();

if (process.env.LOCAL_MODE !== 'true') console.log({
  key: Buffer.from(process.env.PUBLIC_KEY, 'base64').toString('utf8'),
  publicKey: Buffer.from(process.env.PUBLIC_KEY, 'base64').toString('utf8'),
  baseUrl: process.env.assetPrefix || '',
  basePath: process.env.basePath || '',
  ENV: env.NODE_ENV
});

const nextConfig = {
  reactStrictMode: false,
  swcMinify: false,
  distDir: process.env.distDir,
  eslint: {
    ignoreDuringBuilds: true
  },
  typescript: {
    ignoreBuildErrors: true
  },
  assetPrefix: process.env.assetPrefix || '',
  basePath: process.env.basePath || '',
  images: { unoptimized: true },
  redirects: async () => process.env.LOCAL_MODE === 'true' ? [
    { source: '/', destination: '/local-teaching', permanent: false },
    { source: '/app/local-teaching', destination: '/local-teaching', permanent: false }
  ] : [],
  rewrites: async () => {
    return [
      ...(process.env.LOCAL_MODE === 'true'
        ? [{ source: '/local-api/:path*', destination: `${process.env.LOCAL_API_URL || 'http://127.0.0.1:8083'}/local-api/:path*` }]
        : []),
      ...(process.env.LOCAL_MODE === 'true' ? [] : [{
        source: '/:any*',
        destination: '/'
      }])
    ];
  },

  publicRuntimeConfig: {
    localMode: process.env.LOCAL_MODE === 'true',
    key: Buffer.from(process.env.PUBLIC_KEY, 'base64').toString('utf8'),
    publicKey: Buffer.from(process.env.PUBLIC_KEY, 'base64').toString('utf8'),
    baseUrl: process.env.assetPrefix || '',
    basePath: process.env.basePath || '',
    authUrl: process.env.authUrl || 'https://dev.scet.com.cn/project/fjcj/auth',
    onlyofficeUrl: process.env.onlyofficeUrl || 'https://dev.scet.com.cn/onlyoffice/',
    signinUrl: process.env.signinUrl || 'https://dev.scet.com.cn/project/fjcj/auth/built-in/fujian-canjiao/signin.html',
    ENV: env.NODE_ENV
  },
  compiler: {
    styledComponents: true
  },
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    if (process.env.LOCAL_MODE === 'true') {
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

module.exports = withTM(modules)(nextConfig);
