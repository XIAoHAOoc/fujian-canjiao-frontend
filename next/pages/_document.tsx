import { Html, Head, Main, NextScript } from 'next/document';
import { classroomBasePath as basePath } from '../components/local-operations/classroom-config';

export default function MyDocument() {
  const localMode = process.env.NEXT_PUBLIC_FJCJ_LOCAL_MODE === 'true';

  return (
    <Html lang="zh-CN">
      <Head>
        <link rel="shortcut icon" href="/static/favicon.ico" />
        <link rel="stylesheet" href={`${basePath}/vendors/maptalks/maptalks.css`} />
        {!localMode && <script
          type="text/javascript"
          src={`${basePath}/vendors/maptalks/maptalks.min.js`}
          async
        ></script>}
        {!localMode && <script type="text/javascript" src={`${basePath}/vendors/Cesium/Cesium.js`} async></script>}
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
