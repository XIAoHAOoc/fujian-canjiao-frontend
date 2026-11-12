/**
 * 单选
 * stylize: 是否风格化，不传默认为 false 不风格化
 * items: 多个单选项
 *  [
      {
        id | key: string | number,
        name: string,
      },
    ]
 * direction: 横 horizontal （默认）, 竖 vertical
 */
import React, { useState } from 'react';
import { Radio, Space } from 'antd';
import antd from '@style/antd.module.css';

const Radios = ({ stylize = false, direction = 'horizontal', items, ...props }) => {
  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']}>
      <Radio.Group {...props}>
        <Space direction={direction}>
          {items?.map((item, i) => {
            return <Radio value={item?.id || item?.key || i}>{item?.name}</Radio>;
          })}
        </Space>
      </Radio.Group>
    </div>
  );
};

export default Radios;
