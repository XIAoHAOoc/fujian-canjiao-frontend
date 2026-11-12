/**
 * stylize: 是否风格化，不传默认为 true 风格化
 */

import React, { useEffect, useState, useRef, Fragment } from 'react';
import antd from '@style/antd.module.css';
import { Breadcrumb } from 'antd';

const Breadcrumbs = ({ route }) => {
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [stylize, setStylize] = useState(true);

  const getbreadcrumbs = (routes: any[]) => {
    routes?.forEach((route) => {
      if (window.location.pathname.includes(route?.path)) {
        if (route?.properties?.stylize === false) setStylize(false); // 动态配置风格
        setBreadcrumbs((pre: any[]) => {
          const newData = [...pre];
          newData.push({ title: route?.title });
          return newData;
        });
        if (route?.children) getbreadcrumbs(route?.children);
      }
    });
  };

  useEffect(() => {
    setBreadcrumbs([]);
    setStylize(true);
    getbreadcrumbs([route]);
  }, [window.location.pathname]);

  return (
    <div
      className={stylize ? antd['antd-stylize'] : antd['antd']}
      style={{ pointerEvents: 'auto' }}
    >
      <Breadcrumb style={{ padding: '14px 24px' }} items={breadcrumbs}>
        {/* {breadcrumbs?.map((item) => {
           
          return <Breadcrumb.Item key={item + nanoid()}>{item}</Breadcrumb.Item>;
        })} */}
      </Breadcrumb>
    </div>
  );
};

export default Breadcrumbs;
