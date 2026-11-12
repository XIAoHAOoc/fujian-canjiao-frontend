import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import Box from './components/box';
import Image from 'next/image';
import { numToHan, TypewriterEffect } from '@components/common/utils';
import getConfig from 'next/config';
import { LoadingOutlined } from '@ant-design/icons';
import { Spin } from 'antd';

const { publicRuntimeConfig } = getConfig();

// 演示导主页
const Scene = ({ event, sceneActive, onSceneActive }) => {
  const [show, setShow] = useState(false);

  return (
    <div className={style['scene-scene']}>
      <div className={style['scene-scene-img']}>
        {sceneActive?.url ? (
          <Image src={`${publicRuntimeConfig.basePath}${sceneActive?.url}`} alt="" layout="fill" />
        ) : null}
        {show ? (
          <div style={{ position: 'absolute', bottom: 24, left: 24 }}>
            <Box
              title={sceneActive ? `第${numToHan(sceneActive?.sort)}幕 ${sceneActive?.name}` : ''}
              type={2}
            >
              <TypewriterEffect text={sceneActive?.content} speed={50} />
            </Box>
          </div>
        ) : null}
      </div>
      <div className={style['scene-scene-items']}>
        {event?.scene?.map((item, i) => {
          return (
            <div className={style['scene-scene-item']} key={item?.sort || i}>
              {show && sceneActive?.sort === item?.sort ? (
                <Spin tip="即将进入...">
                  <div className={style['scene-scene-item-img']}>
                    {item?.url ? (
                      <Image
                        src={`${publicRuntimeConfig.basePath}${item?.url}`}
                        alt=""
                        layout="fill"
                      />
                    ) : null}
                  </div>
                </Spin>
              ) : (
                <div className={style['scene-scene-item-img']}>
                  {item?.url ? (
                    <Image
                      src={`${publicRuntimeConfig.basePath}${item?.url}`}
                      alt=""
                      layout="fill"
                    />
                  ) : null}
                </div>
              )}
              <div
                className={
                  style[
                    sceneActive?.sort === item?.sort
                      ? 'scene-scene-item-btn-active'
                      : 'scene-scene-item-btn'
                  ]
                }
                onClick={() => {
                  if (!show) {
                    setShow(true);
                    onSceneActive(item, sceneActive?.content?.length * 50 + 5000);
                  }
                }}
              >
                {item?.name}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Scene;
