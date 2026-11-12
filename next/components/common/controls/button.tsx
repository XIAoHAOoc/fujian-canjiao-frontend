/**
 * 按钮
 * stylize: 是否风格化，不传默认为 false 不风格化
 * popconfirm: 确认框 (默认不开启)
 */

import React, { useEffect, useState, useRef, Fragment } from 'react';
import { Button, Popconfirm } from 'antd';
import antd from '@style/antd.module.css';

const Buttons = ({ stylize = false, popconfirm = {}, ...props }) => {
  const onConfirm = () => {
    props.onClick();
  };

  return (
    <div className={stylize ? antd['antd-stylize'] : antd['antd']} style={{ display: 'flex' }}>
      {Object.keys(popconfirm)?.length != 0 ? (
        <Popconfirm title="提示" okText="是" cancelText="否" onConfirm={onConfirm} {...popconfirm}>
          <Button {...props} onClick={undefined}>
            {props?.children}
          </Button>
        </Popconfirm>
      ) : (
        <Button {...props}>{props?.children}</Button>
      )}
    </div>
  );
};

export default Buttons;
