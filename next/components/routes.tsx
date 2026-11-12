import { Navigate, Route, useRouteError } from 'react-router-dom';
import { array2tree } from '@scet/utils';
import { nanoid } from 'nanoid';
import React, { Suspense } from 'react';
import { Empty } from 'antd';
import { result } from 'lodash-es';
import { lazy } from 'react';
import asyncComponents from '../components/asyncComponents';
import axios from '../tools/request';
import { env } from 'process';
import getConfig from 'next/config';
export function ErrorBoundary() {
  const error = useRouteError();
  console.error(error);
  return <div>错误!</div>;
}

export const getRoutes = async () => {
  const prefix = '';
  const applicationPathname = `/fujian-canjiao`;

  const { publicRuntimeConfig } = getConfig();


  const res: any = await axios.get(
    `${publicRuntimeConfig.authUrl}/get-account?url=${applicationPathname}`
  );

  if (res?.statusCode != 200) {
    window.location.href = `${publicRuntimeConfig.signinUrl}?redirectUrl=${location.href}`;
  }

  const { routes, application, user } = res?.data || {};

  window.localStorage.setItem('user', JSON.stringify(user));

  const appProperties = application?.properties;

  const routesString = JSON.stringify(routes)?.replace(
    /\${(.+?)\.(.+?)}/g,
    (substring, $1, $2) => result(appProperties, $2) || ''
  );

  const appRoutes = [];

  JSON.parse(routesString).forEach((item: any) => {
    const { path, redirect, properties } = item;

    const route = {
      ...item,
      id: item.name,
      parentId: item.parentName,
      appProperties,
      component: null
    };

    if (properties) {
      if (appProperties?.api && properties.url?.indexOf?.('http') < 0) {
        route.properties.url = `${appProperties.api}/${properties.url}`;
      }
    }

    if (asyncComponents[item?.component]) {
      route.componentName = item.component;
      route.component = lazy(() => asyncComponents[item.component]().then((def) => def));
    }

    if (path) {
      route.path = `${prefix}${path?.replace(applicationPathname, '')}` || '/';
    }

    if (redirect) {
      route.redirect = `${prefix}${redirect?.replace(applicationPathname, '')}`;
    }

    appRoutes.push(route);
  });

  return { appRoutes, routes, application, user };
};

function renderRoutes(route) {
  let path = route.path || nanoid();
  let redirect;

  if (route.parent) {
    path = path?.replace(route.parent.path + '/', '');
    redirect = route?.redirect?.replace(route.parent.path + '/', '');
  }

  const element = route.component && (
    <Suspense fallback={<></>}>
      <route.component {...route.properties} route={route} routes={route.children} />
    </Suspense>
  );

  const children = [];

  if (route.redirect) {
    redirect = route.redirect?.replace(/(\/$)/g, '');

    // 相等的时候重定向会触发爆栈
    if (path != redirect) {
      children.push(
        <Route key={'Navigate' + redirect} index element={<Navigate replace to={redirect} />} />
      );
    }
  }

  if (route.children) {
    children.push(...route.children.map((child) => renderRoutes(child)));
  }

  return (
    <Route
      key={route.levels}
      path={path?.length > 0 ? path : ''}
      element={
        route.componentName === 'CommonContainer' || route.componentName === 'Outlet'
          ? null
          : element
      }
      errorElement={<ErrorBoundary />}
    >
      {children}
    </Route>
  );
}

export const nestedRoutes = (routes) => {
  return routes && array2tree(routes).map((route) => renderRoutes(route));
};

export const arraytreeRoutes = (routes) => {
  return routes && array2tree(routes);
};
