//事件基本信息
import React, { useEffect, useState } from 'react';
import moment from 'moment';
import EventTitle from './EventTitle.jsx';
import style from './initInfo.module.css';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();

const ActionPlan = (props) => {
  let plan = props.plan;
  return (
    <div>
      <div className={style.response} style={{ padding: 0 }}>
        <li>1. 皮肤接触急救措施：{plan?.skinContact || '暂无资料'}</li>
        <li>2. 吸入急救措施：{plan?.indraft || '暂无资料'}</li>
        <li>3. 泄露应急处理：{plan?.emDeal || '暂无资料'}</li>
      </div>
    </div>
  );
};

const InitInformation = (props) => {
  const [plan, setplan] = useState([]);

  useEffect(() => {
    getfaclist();
  }, []);

  const getfaclist = () => {
    setplan([
      {
        CAS: '9002-88-4',
        skinContact:
          '脱去并隔离被污染的衣服和鞋。确保医务人员了解该物质相关的个体防护知识，注意自身防护。',
        eyeContact: '如果皮肤或眼睛接触该物质，应立即用清水冲洗至少20min。',
        indraft:
          '移患者至空气新鲜处，就医。如果患者呼吸停止，给予人工呼吸。如果呼吸困难，给予吸氧。',
        eat: null,
        pofWay: null,
        emDeal: null
      }
    ]);
  };

  let event = props.data;
  return (
    <div
      style={{
        width: 550,
        height: 720,
        backgroundColor: 'rgba(23, 36, 46, 0.7)',
        borderRadius: 5
      }}
    >
      <EventTitle name={`${'安达XX工业气体有限公司'}-${event?.name}`} />
      <div className={style.Rbody2}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center'
          }}
        >
          <img
            style={{
              margin: 10,
              width: '20px'
            }}
            src={`${publicRuntimeConfig.basePath}/icon/elliptic.png`}
          ></img>
          <span style={{ color: '#fff', fontSize: 16 }}>事件基本信息</span>
          <div
            style={{
              marginLeft: 300,
              padding: '2px 10px',
              backgroundColor: 'rgb(255,151,82)',
              borderRadius: 3,
              display: 'flex',
              justifyContent: 'center'
            }}
          >
            <span style={{ color: '#fff', fontSize: 14 }}>
              {event?.status == 0 ? '进行中' : '已结束'}
            </span>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            color: '#fff',
            marginLeft: 40,
            lineHeight: '40px'
          }}
        >
          <span>事件编号：&nbsp;{event?.code}</span>
          <span>事件名称：&nbsp;{event?.name}</span>
          <span>启动时间：&nbsp;{moment(event?.runupTime).format('YYYY-MM-DD HH:mm:ss')}</span>
          <span>结束时间：&nbsp;2021-08-29 09:08:21</span>
          <div style={{}}>
            <div style={{ display: 'flex', flexWrap: 'wrap' }}>
              <span style={{ width: 75 }}>事件物质：</span>
              {event?.emergencyFacList.map((d) => {
                return (
                  <div
                    style={{
                      backgroundColor: 'rgba(13,155,245, 0.4)',
                      borderRadius: 3,
                      minWidth: 190,
                      height: 50,
                      marginTop: 10,
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    <div
                      style={{
                        padding: '0px 15px',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                      }}
                    >
                      {d.facName}
                    </div>
                    <div
                      style={{
                        width: 1,
                        height: 40,
                        borderLeftStyle: 'solid',
                        borderLeft: '2px solid rgba(255,255,255,0.2)'
                      }}
                    >
                      {' '}
                    </div>
                    <div
                      style={{
                        padding: '0px 15px',
                        display: 'flex',
                        marginLeft: 12,
                        lineHeight: '30px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        最高
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: 'rgba(245,166,35,0.4)',
                            color: 'rgba(245,166,35,0.7)',
                            width: 70,
                            borderRadius: 2,
                            marginLeft: 12
                          }}
                        >
                          警告-3级
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', marginLeft: 15 }}>
                        当前
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: 'rgba(248,231,28,0.4)',
                            color: 'rgba(248,231,28,0.7)',
                            width: 70,
                            borderRadius: 2,
                            marginLeft: 12
                          }}
                        >
                          注意-2级
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div
            style={{ marginLeft: 0, marginTop: 20, width: 400, height: 1, background: '#C4C8CC' }}
          />
          行动建议--MSDS库知识支持:
          <div style={{ marginTop: 10 }}>
            <ActionPlan plan={plan} />
          </div>
        </div>
      </div>
    </div>
  );
};
export default InitInformation;
