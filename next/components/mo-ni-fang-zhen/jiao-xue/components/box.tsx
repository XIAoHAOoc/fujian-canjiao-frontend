/**
 * width: 宽 （默认 420px)
 * height: 高（默认 200px）
 * title: 标题文本
 * type: 标题类型
    1: 下划线 (默认)
    2: 图标
 */

import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import Title from '@components/common/title';

const Box = ({ title = '', type = 1, width = null, height = null, ...props }) => {
  return (
    <div className={style['box']} style={{ width, height }}>
      {title ? (
        <Fragment>
          <Title title={title} type={type} />
          <div className={style['box-content']}>{props?.children}</div>{' '}
        </Fragment>
      ) : (
        props?.children
      )}
    </div>
  );
};

export default Box;
