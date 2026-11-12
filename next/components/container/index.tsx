import React, { useEffect, useState, useRef, Fragment } from 'react';
import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import style from '@style/index.module.css';

import Header from '@components/common/header/index';
import Map from '@components/common/map/index';

const Container = (props) => {
  return (
    <div className={style.container}>
    <Layout
      style={{
        height: '100%',
        background: 'transparent',
        pointerEvents: 'none',
        overflow: 'hidden'
      }}
    >
      <Header {...props} />
      <Outlet />
      <Map {...props} />
    </Layout>
  </div>
  );
};

export default Container;
