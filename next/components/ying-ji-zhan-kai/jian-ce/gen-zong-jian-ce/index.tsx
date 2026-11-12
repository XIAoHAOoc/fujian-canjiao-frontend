import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio, Result } from '@components/common/controls';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Title from '@components/common/title';
import getConfig from 'next/config';
import BianZhiYingJi from './bian-zhi-ying-ji';
import YangPinCaiJi from './yang-pin-cai-ji';
import ShiYanShi from './shi-yan-shi';
import BaoGao from './bao-gao';

const { publicRuntimeConfig } = getConfig();

const GenZongJianCe = ({ route }) => {
  const [flowSorting, setFlowSorting] = useState(1); // 当前显示流程

  // 切换流程
  const onFlowSorting = (sorting: number) => {
    setFlowSorting(sorting);
  };

  const [bzyjForm, setBzyjForm] = useState(); // 编制应急监测方案 表单数据
  // 样品采集
  const [ypcjForm, setYpcjForm] = useState(); // 表单数据
  const [ypcjChecked, setYpcjChecked] = useState([]); // 对应的采样容器
  const [showYpcjList2, setShowYpcjList2] = useState(false);
  const [showYpcjList3, setShowYpcjList3] = useState(false);
  const [sysForm, setSysForm] = useState(); // 实验室分析及数据处理 表单数据
  const [bgForm, setBgForm] = useState(); // 应急监测报告 表单数据

  // 流程数据
  const flowData = [
    {
      sort: 1,
      name: '编制应急监测方案',
      reactDOM: (
        <BianZhiYingJi
          onFlowSorting={onFlowSorting}
          form={bzyjForm}
          setForm={setBzyjForm}
        ></BianZhiYingJi>
      )
    },
    {
      sort: 2,
      name: '样品采集',
      reactDOM: (
        <YangPinCaiJi
          onFlowSorting={onFlowSorting}
          form={ypcjForm}
          setForm={setYpcjForm}
          checked={ypcjChecked}
          setChecked={setYpcjChecked}
          showList2={showYpcjList2}
          setShowList2={setShowYpcjList2}
          showList3={showYpcjList3}
          setShowList3={setShowYpcjList3}
        ></YangPinCaiJi>
      )
    },
    {
      sort: 3,
      name: '实验室分析及数据处理',
      reactDOM: (
        <ShiYanShi onFlowSorting={onFlowSorting} form={sysForm} setForm={setSysForm}></ShiYanShi>
      )
    },
    {
      sort: 4,
      name: '应急监测报告',
      reactDOM: <BaoGao form={bgForm} setForm={setBgForm} route={route}></BaoGao>
    }
  ];

  return (
    <div className={style['container']}>
      <div className={style['flow']}>
        {flowData?.map((item, i) => (flowSorting == item?.sort ? item?.reactDOM : null))}
      </div>
      <div className={style['flow-items']}>
        {flowData?.map((item, i) => {
          return (
            <div className={style['flow-item']} key={item?.sort || i}>
              <div
                className={
                  style[flowSorting === item?.sort ? 'flow-item-btn-active' : 'flow-item-btn']
                }
                onClick={() => {
                  onFlowSorting(item?.sort);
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

export default GenZongJianCe;
