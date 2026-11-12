import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import Image from 'next/image';
import { numToHan } from '@components/common/utils';
import getConfig from 'next/config';
import { Button } from '@components/common/controls';

const { publicRuntimeConfig } = getConfig();
// 演示导航栏
const Nav = ({
  event,
  showScene,
  showInfo,
  sceneActive,
  actionActive,
  onShowInfo,
  onExit,
  onLastAction,
  onRebroadcast,
  onNextAction
}) => {
  return (
    <div className={style['scene-nav']}>
      <div className={style[showScene ? 'scene-title-scene' : 'scene-title']}>
        <span style={{ marginRight: 24 }}>{event?.eventName}</span>
        {!showScene ? (
          <span style={{ marginLeft: 48, fontSize: 16, color: '#E6FBFF' }}>{`第${numToHan(
            sceneActive?.sort
          )}幕 ${sceneActive?.name}`}</span>
        ) : null}
      </div>
      <div className={style['scene-right']}>
        {!showScene ? (
          <Fragment>
            <div className={style['scene-btn']}>
              <div className={style['scene-btn-l']} onClick={onLastAction}>
                上一步
              </div>
              <Button type="primary" stylize={true} onClick={onRebroadcast}>
                重播
              </Button>
              <div
                className={style[
                  sceneActive?.action?.[sceneActive.action.length - 1]?.sort === actionActive?.sort
                    ? 'scene-btn-r-complete'
                    : 'scene-btn-r'
                ]}
                onClick={onNextAction}
              >
                {sceneActive?.action?.[sceneActive.action.length - 1]?.sort === actionActive?.sort
                  ? '完成本幕，进入下一幕'
                  : '下一步'}
              </div>
            </div>
            <div
              className={style[showInfo ? 'scene-info-active' : 'scene-info']}
              onClick={onShowInfo}
            >
              <Image
                src={
                  showInfo
                    ? `${publicRuntimeConfig.basePath}/icon/jxxxk-active.png`
                    : `${publicRuntimeConfig.basePath}/icon/jxxxk.png`
                }
                alt=""
                width={24}
                height={24}
              ></Image>
              教学信息卡
            </div>
          </Fragment>
        ) : null}
        <Button
          type="primary"
          danger
          onClick={onExit}
          popconfirm={{ title: `是否要退出${showScene ? '该事件' : '该幕'}？` }}
          stylize={true}
        >
          退出
        </Button>
      </div>
    </div>
  );
};

export default Nav;
