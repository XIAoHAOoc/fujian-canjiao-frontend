import { Html, Head, Main, NextScript } from 'next/document';
import getConfig from 'next/config';

export default function MyDocument() {
  const { publicRuntimeConfig } = getConfig();
  const { basePath } = publicRuntimeConfig;

  return (
    <Html lang="zh-CN">
      <Head>
        <link rel="shortcut icon" href="/static/favicon.ico" />
        <link rel="stylesheet" href={`${basePath}/vendors/maptalks/maptalks.css`} />
        {!publicRuntimeConfig.localMode && <script
          type="text/javascript"
          src={`${basePath}/vendors/maptalks/maptalks.min.js`}
          async
        ></script>}
        {!publicRuntimeConfig.localMode && <script type="text/javascript" src={`${basePath}/vendors/Cesium/Cesium.js`} async></script>}
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
