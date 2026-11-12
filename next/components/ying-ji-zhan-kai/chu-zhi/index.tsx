import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio, Result } from '@components/common/controls';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Form, Input, Select, Space, message } from 'antd';
import Title from '@components/common/title';
import getConfig from 'next/config';
import GeRenFangHu from './ge-ren-fang-hu';
import PaiCha from './pai-cha';
import KongZhi from './kong-zhi';
import JieLiu from './jie-liu';
import XiaoChu from './xiao-chu';
import FeiWuChuZhi from './fei-wu-chu-zhi';
import Image from 'next/image';

const { publicRuntimeConfig } = getConfig();

const GenZongJianCe = ({ route }) => {
  const [flowSorting, setFlowSorting] = useState(0); // 当前显示流程

  // 个人防护
  const [grfuForm, setGrfuForm] = useState(); // 表单数据
  const [eventType, setEventType] = useState(); // 事件类型
  const [equipment, onEquipment] = useState(); // 个人防护装备

  // 排查
  const [pcForm, setPcForm] = useState(); // 表单数据
  const [situation, setSituation] = useState(); // 污染调查情况
  const [type, setType] = useState(); // 污染源类别
  const [showPollutant, setShowPollutant] = useState(); // 污染物

  const [kzForm, setKzForm] = useState(); // 污染源控制 表单数据

  // 扩散截流
  const [jlForm, setJlForm] = useState(); // 表单数据
  const [conversion, setConversion] = useState(); // 应急转换阀
  const [cutoff, setCutoff] = useState(); // 雨水截止阀
  const [pool, setPool] = useState(undefined); // 进入应急池，污水截流在厂区内

  const [xcForm, setXcForm] = useState(); // 污染物消除 表单数据

  // 应急废物处置
  const [pollutant, setPollutant] = useState();
  const [jdDataSource, setJdDataSource] = useState([]);
  const [jdTargetKeys, setJdTargetKeys] = useState();

  // 切换流程
  const onFlowSorting = (sorting: number) => {
    setFlowSorting(sorting);
    if (sorting == 0) {
      message.success('完成应急处置!');
      setEventType(undefined);
      setGrfuForm(undefined);
      setPcForm(undefined);
      setSituation(undefined);
      setType();
      setKzForm(undefined);
      setJlForm(undefined);
      setConversion(undefined);
      setCutoff(undefined);
      setPool(undefined);
      setXcForm(undefined);
      setPollutant(undefined);
      setJdDataSource([]);
      setJdTargetKeys(undefined);
      setShowPollutant(undefined);
    }
  };

  // 流程数据
  const flowData = [
    {
      sort: 1,
      name: '个人防护',
      text: '先期处置',
      reactDOM: (
        <GeRenFangHu
          onFlowSorting={onFlowSorting}
          form={grfuForm}
          setForm={setGrfuForm}
          eventType={eventType}
          setEventType={setEventType}
          equipment={equipment}
          onEquipment={onEquipment}
        ></GeRenFangHu>
      )
    },
    {
      sort: 2,
      name: '现场排查',
      text: '先期处置',
      reactDOM: (
        <PaiCha
          onFlowSorting={onFlowSorting}
          form={pcForm}
          setForm={setPcForm}
          situation={situation}
          setSituation={setSituation}
          type={type}
          setType={setType}
          showPollutant={showPollutant}
          setShowPollutant={setShowPollutant}
        ></PaiCha>
      )
    },
    {
      sort: 3,
      name: '污染源控制',
      text: '先期处置',
      reactDOM: <KongZhi onFlowSorting={onFlowSorting} form={kzForm} setForm={setKzForm}></KongZhi>
    },
    {
      sort: 4,
      name: '扩散截流',
      text: '事中处置',
      reactDOM: (
        <JieLiu
          onFlowSorting={onFlowSorting}
          form={jlForm}
          setForm={setJlForm}
          conversion={conversion}
          setConversion={setConversion}
          cutoff={cutoff}
          setCutoff={setCutoff}
          pool={pool}
          setPool={setPool}
        ></JieLiu>
      )
    },
    {
      sort: 5,
      name: '污染物消除',
      text: '事中处置',
      reactDOM: <XiaoChu onFlowSorting={onFlowSorting} form={xcForm} setForm={setXcForm}></XiaoChu>
    },
    {
      sort: 6,
      name: '应急废物处置',
      text: '事后处置',
      reactDOM: (
        <FeiWuChuZhi
          onFlowSorting={onFlowSorting}
          pollutant={pollutant}
          setPollutant={setPollutant}
          jdDataSource={jdDataSource}
          setJdDataSource={setJdDataSource}
          jdTargetKeys={jdTargetKeys}
          setJdTargetKeys={setJdTargetKeys}
        ></FeiWuChuZhi>
      )
    }
  ];

  return (
    <div className={style['container']}>
      <div className={style['flow']}>
        {flowData?.map((item, i) => (flowSorting == item?.sort ? item?.reactDOM : null))}
        {flowSorting == 0 ? (
          <div className={style['home']}>
            <div className={style['home-img']}>
              <div className={style['home-img-item1']}>先期处置</div>
              <div className={style['home-img-item2']}>事中处置</div>
              <div className={style['home-img-item3']}>事后处置</div>
            </div>
            <div className={style['home-content']}>
              当环境污染事故发生后，在人员组织、疏散及抢救的同时，应该查清事故源，对污染源进行有效控制。当事故源被控制后，要及时对现场泄漏物进行覆盖、收容、稀释和处理，使泄漏物得到安全可靠的处置，防止二次污染事故的发生。
              实际上环境污染事故应急处理处置过程中，污染源控制技术、污染源防扩散技术和污染物消除技术在实施过程中往往是相辅相成、环环相扣的，而应急废物处置技术的实施通常是在应急结束后，对应急过程所产生的废物进行综合处置，以防止产生二次环境污染。
              <Button
                stylize={true}
                type="primary"
                style={{ marginLeft: 'auto' }}
                onClick={() => {
                  onFlowSorting(1);
                }}
              >
                确定
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      {flowSorting != 0 ? (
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
                  <div style={{ fontSize: 14, marginTop: 2, opacity: '0.8' }}>{item?.text}</div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

export default GenZongJianCe;
