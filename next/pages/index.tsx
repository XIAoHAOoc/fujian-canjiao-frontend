import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'dayjs/locale/zh-cn';
import { getRoutes } from '../components/routes';
import { GlobalContext, initState, reducer } from '@context/global';
import { useEffect, useReducer, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { nestedRoutes, arraytreeRoutes } from '../components/routes';
// import { NestedRoutes } from '../components/routes';
import getConfig from 'next/config';

export function getServerSideProps({ query }) {
  if (process.env.LOCAL_MODE === 'true') {
    return { redirect: { destination: '/local-teaching', permanent: false } };
  }
  const token = query?.token || null;
  return {
    props: {
      token
    }
  };
}

function App({ token }: any) {
  const [routes, setRoutes] = useState(null);

  useEffect(() => {
    const key = window.btoa('token');

    if (token) {
      window.localStorage.setItem(key, token);
      history.replaceState({}, '', location.pathname);
    }

    if (!window.localStorage.getItem(key)) {
      const { publicRuntimeConfig } = getConfig();

      window.location.href = `${publicRuntimeConfig.signinUrl}?redirectUrl=${location.href}`;
    }

    getRoutes().then(({ appRoutes, application, user }) => {
      setRoutes(appRoutes);
      const treeRoutes = arraytreeRoutes(appRoutes);
      dispatch({
        type: 'saveAppInfo',
        data: application
      });
      dispatch({
        type: 'saveUserInfo',
        data: user
      });
      dispatch({
        type: 'saveRoutes',
        data: treeRoutes
      });
    });
  }, []);

  const { publicRuntimeConfig } = getConfig();
  const [state, dispatch] = useReducer(reducer, initState);

  return (
    <ConfigProvider locale={zhCN}>
      <GlobalContext.Provider
        value={{
          state,
          dispatch
        }}
      >
        {routes && (
          <BrowserRouter window={window} basename={publicRuntimeConfig.basePath}>
            <Routes>
              {nestedRoutes(routes)}
              <Route path="*" element={<Navigate replace to={'/'} />} />
            </Routes>
          </BrowserRouter>
        )}
      </GlobalContext.Provider>
    </ConfigProvider>
  );
}

export default App;
