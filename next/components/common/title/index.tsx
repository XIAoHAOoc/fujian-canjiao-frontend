/**
 * title: 标题文本
 * type: 标题类型
    1: 下划线 (默认)
    2: 图标
 */

import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';

const Title = ({ title, type = 1, ...props }) => {
  return (
    <div
      {...props}
      className={style['title']}
      style={type == 1 ? { flexDirection: 'column', border: 'none', padding: 'none' } : null}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
        <div style={{ display: 'flex' }}>
          {type == 2 ? <div className={style['title-icon']} /> : null}
          {title}
        </div>
        {props?.children}
      </div>
      {type == 1 ? (
        <div className={style['title-line']}>
          <div className={style['title-line1']}></div>
          <div className={style['title-line2']}></div>
          <div className={style['title-line3']}></div>
        </div>
      ) : null}
    </div>
  );
};

export default Title;
