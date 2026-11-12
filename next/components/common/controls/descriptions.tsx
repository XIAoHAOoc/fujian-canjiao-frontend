/**
 * 描述列表
 * list: 数据 
   [{ key: 1, label: '标题', content: '内容', span: '占比‘ }];
 * stylize: 是否风格化，不传默认为 false 不风格化
 */

import React, { useEffect, useState, useRef, Fragment } from 'react';
import { Descriptions } from 'antd';
import antd from '@style/antd.module.css';

const Descriptionss = ({ stylize = false, list, ...props }) => {
  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <Descriptions {...props}>
        {list?.map((item, i) => {
          return (
            <Descriptions.Item
              key={item?.id || item?.key || i}
              label={item?.label}
              span={item?.span}
              {...item}
            >
              {item?.children ? (
                <div style={{ margin: '-16px -24px' }}>
                  <Descriptionss
                    {...props}
                    labelStyle={{ width: props?.labelStyle?.width / 2 }}
                    list={item?.children}
                  />
                </div>
              ) : (
                item?.content || '/'
              )}
            </Descriptions.Item>
          );
        })}
      </Descriptions>
    </div>
  );
};

export default Descriptionss;
