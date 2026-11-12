import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import XianChangDiaoCha from './xian-chang-diao-cha';
import JianCeXiangMu from './jian-ce-xiang-mu';
import PanDingFangFa from './pan-ding-fang-fa';
import WuRanChengDuPanBie from './wu-ran-cheng-du-pan-bie';
import { message } from 'antd';

const ChuBuPanBie = ({ route }) => {
  const [flowSorting, setFlowSorting] = useState(1); // 当前显示流程

  // 现场调查
  const [xcdcForm, setXcdcForm] = useState(); // 表单数据
  // 确定监测项目
  const [jcxmForm, setJcxmForm] = useState(); // 表单数据
  const [inspect, setInspect] = useState(1); // 污染调查情况
  const [source, setSource] = useState(1); // 污染源情况
  const [sense, setSense] = useState(1); // 现场感官情况
  const [targetKeys, settargetKeys] = useState([]); // 污染物监测项目
  const [bsTargetKeys, setBsTargetKeys] = useState([]); // 伴生污染物监测项目
  // 判别方法
  const [pdffForm, setPdffForm] = useState(); // 表单数据
  const [pbTargetKeys, setPbTargetKeys] = useState([]); // 初步判别方法的确定
  const [testability, setTestability] = useState(1); // 判别方法现场可测性

  // 切换流程
  const onFlowSorting = (sorting: number) => {
    setFlowSorting(sorting);
  };

  // 流程数据
  const flowData = [
    {
      sort: 1,
      name: '现场调查',
      reactDOM: (
        <XianChangDiaoCha onFlowSorting={onFlowSorting} form={xcdcForm} setForm={setXcdcForm} />
      )
    },
    {
      sort: 2,
      name: '确定监测项目',
      reactDOM: (
        <JianCeXiangMu
          onFlowSorting={onFlowSorting}
          form={jcxmForm}
          setForm={setJcxmForm}
          source={source}
          setSource={setSource}
          sense={sense}
          setSense={setSense}
          inspect={inspect}
          setInspect={setInspect}
          targetKeys={targetKeys}
          settargetKeys={settargetKeys}
          bsTargetKeys={bsTargetKeys}
          setBsTargetKeys={setBsTargetKeys}
        />
      )
    },
    {
      sort: 3,
      name: '判别方法',
      reactDOM: (
        <PanDingFangFa
          onFlowSorting={onFlowSorting}
          form={pdffForm}
          setForm={setPdffForm}
          targetKeys={targetKeys}
          bsTargetKeys={bsTargetKeys}
          pbTargetKeys={pbTargetKeys}
          setPbTargetKeys={setPbTargetKeys}
          testability={testability}
          setTestability={setTestability}
        />
      )
    },
    {
      sort: 4,
      name: '污染范围及程度判别',
      reactDOM: <WuRanChengDuPanBie route={route} />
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

export default ChuBuPanBie;
