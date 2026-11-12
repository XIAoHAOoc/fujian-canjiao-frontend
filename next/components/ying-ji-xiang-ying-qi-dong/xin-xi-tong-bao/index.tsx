import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { useLocation, useNavigate } from 'react-router-dom';
import Title from '@components/common/title';
import Forms from '../../common/Form';
import antd from '@style/antd.module.css';
import dayjs from 'dayjs';
import { Radio, Button } from '@components/common/controls';
import { Form, message, Popconfirm } from 'antd';
import {
  getNotificationInformation,
  getNotificationInform,
  getNotificationFrist,
  getNotificationNotice,
  getNotificationContinue,
  getNotificationFinal
} from '@api/yjxyqd';

const YuJingLiuCheng = ({ route }) => {
  const navigate = useNavigate();

  // 事件信息
  const [event, setEvent] = useState(
    useLocation()?.state || JSON.parse(window.sessionStorage.getItem('yjevent')) || {}
  );

  const [resetForm] = Form.useForm();
  const [flowSorting, setFlowSorting] = useState<number>(1); // 当前显示流程
  const [formDatas, setFormDatas] = useState<any>([
    {
      sort: 1,
      name: '接收信息',
      formData: [
        {
          label: '发生时间',
          type: 'datePicker',
          name: 'time'
        },
        {
          label: '地点',
          type: 'textArea',
          name: 'place'
        },
        {
          label: '起因',
          type: 'textArea',
          name: 'cause'
        },
        {
          label: '人员伤亡情况',
          type: 'textArea',
          name: 'dead'
        },
        {
          label: '报告人',
          type: 'textArea',
          name: 'reporter'
        },
        {
          label: '联系方式',
          type: 'textArea',
          name: 'phone'
        },
        {
          label: '备注',
          type: 'textArea',
          name: 'remark'
        }
      ]
    },
    {
      sort: 2,
      name: '内部通知',
      formData: [
        {
          label: '发生时间',
          type: 'datePicker',
          name: 'time'
        },
        {
          label: '具体地点',
          type: 'textArea',
          name: 'place'
        },
        {
          label: '涉及物质',
          type: 'textArea',
          name: 'material'
        },
        {
          label: '备注',
          type: 'textArea',
          name: 'remark'
        }
      ]
    },
    {
      sort: 3,
      name: '初次上报',
      formData: [
        {
          label: '上报单位',
          type: 'select',
          name: 'unit',
          optionList: [
            {
              id: 1,
              text: '园区应急中心'
            },
            {
              id: 2,
              text: '区域应急中心'
            },
            {
              id: 3,
              text: '区域环保部门'
            },
            {
              id: 4,
              text: '上一级领导部门'
            }
          ]
        },
        {
          label: '发生时间',
          type: 'datePicker',
          name: 'reportTime'
        },
        {
          label: '地点',
          type: 'textArea',
          name: 'place'
        },
        {
          label: '事件起因',
          type: 'textArea',
          name: 'cause'
        },
        {
          label: '人员伤亡情况',
          type: 'textArea',
          name: 'dead'
        },
        {
          label: '事件影响范围',
          type: 'textArea',
          name: 'reportRange'
        },
        {
          label: '报告单位',
          type: 'textArea',
          name: 'report'
        },
        {
          label: '联系方式',
          type: 'textArea',
          name: 'phone'
        }
      ]
    },
    {
      sort: 4,
      name: '周边通报',
      children: [
        {
          sort: 1,
          name: '周边企业',
          formData: [
            {
              label: '时间',
              type: 'datePicker',
              name: 'noticeCompanyTime'
            },
            {
              label: '地点',
              type: 'textArea',
              name: 'noticeCompanyPlace'
            },
            {
              label: '情况说明',
              type: 'textArea',
              name: 'noticeCompanyExplain'
            }
          ]
        },
        {
          sort: 2,
          name: '支援单位',
          formData: [
            {
              label: '时间',
              type: 'datePicker',
              name: 'noticeUnitTime'
            },
            {
              label: '地点',
              type: 'textArea',
              name: 'noticeUnitPlace'
            },
            {
              label: '情况说明',
              type: 'textArea',
              name: 'noticeUnitExplain'
            }
          ]
        },
        {
          sort: 3,
          name: '周边居民',
          formData: [
            {
              label: '时间',
              type: 'datePicker',
              name: 'noticeResidentTime'
            },
            {
              label: '地点',
              type: 'textArea',
              name: 'noticeResidentPlace'
            },
            {
              label: '情况说明',
              type: 'textArea',
              name: 'noticeResidentExplain'
            }
          ]
        }
      ]
    },
    {
      sort: 5,
      name: '事件续报',
      formData: [
        {
          label: '上报单位',
          type: 'select',
          name: 'continueUnit',
          optionList: [
            {
              id: 1,
              text: '园区应急中心'
            },
            {
              id: 2,
              text: '区域应急中心'
            },
            {
              id: 3,
              text: '区域环保部门'
            },
            {
              id: 4,
              text: '上一级领导部门'
            }
          ]
        },
        {
          label: '最新处置情况',
          type: 'textArea',
          name: 'continueResult'
        }
      ]
    },
    {
      sort: 6,
      name: '事件终报',
      formData: [
        {
          label: '上报单位',
          type: 'select',
          name: 'unit',
          optionList: [
            {
              id: 1,
              text: '园区应急中心'
            },
            {
              id: 2,
              text: '区域应急中心'
            },
            {
              id: 3,
              text: '区域环保部门'
            },
            {
              id: 4,
              text: '上一级领导部门'
            }
          ]
        },
        {
          label: '处置结果',
          type: 'textArea',
          name: 'result'
        },
        {
          label: '造成的损失',
          type: 'textArea',
          name: 'loss'
        },
        {
          label: '社会影响',
          type: 'textArea',
          name: 'society'
        },
        {
          label: '事件等级',
          type: 'select',
          name: 'level',
          optionList: [
            {
              id: 1,
              text: 'I级'
            },
            {
              id: 2,
              text: 'Ⅱ级'
            },
            {
              id: 3,
              text: 'Ⅲ级'
            },
            {
              id: 4,
              text: 'Ⅳ级'
            }
          ]
        },
        {
          label: '遗留问题',
          type: 'textArea',
          name: 'problem'
        },
        {
          label: '责任追究',
          type: 'textArea',
          name: 'duty'
        },
        {
          label: '报告单位',
          type: 'textArea',
          name: 'report'
        },
        {
          label: '联系方式',
          type: 'textArea',
          name: 'phone'
        },
        {
          label: '备注',
          type: 'textArea',
          name: 'remark'
        }
      ]
    }
  ]);
  const [formValue, setFormValue] = useState<any>(); // 表单值

  // 退出事件
  const onExit = () => {
    navigate(route?.parent?.path + '/sjxq');
  };

  // 表单控制选项
  const [formControlOptions, setFormControlOptions] = useState({
    formOptions: {
      form: resetForm,
      layout: 'inline',
      itemColSpan: 8,
      labelCol: { span: 6 },
      wrapperCol: { span: 18 },
      gutter: [0, 16],
      btnOffset: 20,
      noResetBtn: true,
      btnName: '确认',
      onFinish: (value) => {
        setFormValue(value);
      }
    },
    formList: []
  });

  // 周边通报
  const [circum, setCircum] = useState<number>(0);
  const onCircum = (e) => {
    setCircum(e.target.value);
  };

  // 获取表单
  const getForm = () => {
    setFormControlOptions((pre) => {
      const newData = { ...pre };
      newData.formList = formDatas?.[flowSorting - 1]?.formData;
      if (flowSorting == 4) {
        newData.formList = formDatas?.[flowSorting - 1]?.children?.[circum]?.formData;
      }
      const newValue = {};
      newData.formList?.forEach((item) => {
        if (item?.type === 'datePicker') {
          item.initialValue = item.initialValue ? dayjs(item.initialValue) : dayjs();
          item.attrs = {
            showTime: true
          };
        }
        if (item?.type === 'textArea') {
          item.attrs = {
            rows: Math.ceil(item.initialValue?.length / 18)
          };
        }
        if (item?.type === 'select') {
          item.attrs = {
            mode: 'multiple',
            allowClear: true
          };
        }
        item.attrs = {
          ...item.attrs,
          required: true
        };
        newValue[item?.name] = item?.initialValue;
      });
      resetForm.setFieldsValue(newValue);
      return newData;
    });
  };

  // 获取表单提示
  const getFormHelp = async () => {
    let res;
    switch (flowSorting) {
      case 1:
        res = await getNotificationInformation(event.id);
        break;
      case 2:
        res = await getNotificationInform(event.id);
        break;
      case 3:
        res = await getNotificationFrist(event.id);
        break;
      case 4:
        res = await getNotificationNotice(event.id);
        break;
      case 5:
        res = await getNotificationContinue(event.id);
        break;
      case 6:
        res = await getNotificationFinal(event.id);
        break;
      default:
        break;
    }
    const data: any[] = res?.data;
    if (data) {
      setFormControlOptions((pre) => {
        const newData = { ...pre };
        Object?.entries(data)?.forEach((item1) => {
          newData?.formList?.forEach((item2) => {
            if (item2.name === item1[0]) item2.help = item1[1];
          });
        });
        return newData;
      });
    }
  };

  useEffect(() => {
    getForm();
  }, [circum]);

  // 显示答案
  useEffect(() => {
    if (formValue) {
      getFormHelp();
      setFormDatas((pre) => {
        const newData = [...pre];
        Object?.entries(formValue)?.forEach((item1) => {
          if (flowSorting == 4) {
            newData?.[flowSorting - 1]?.children?.[circum]?.formData?.forEach((item2) => {
              if (item2.name === item1[0]) item2['initialValue'] = item1[1];
            });
          } else {
            newData?.[flowSorting - 1]?.formData?.forEach((item2) => {
              if (item2.name === item1[0]) item2['initialValue'] = item1[1];
            });
          }
        });
        return newData;
      });
    }
  }, [formValue]);

  const forbid = (sort, text = '') => {
    if (sort == 4) {
      if (
        formDatas?.[sort - 1]?.children?.[0].formData
          ?.map((item) => item?.initialValue)
          ?.includes(undefined) &&
        formDatas?.[sort - 1]?.children?.[1].formData
          ?.map((item) => item?.initialValue)
          ?.includes(undefined) &&
        formDatas?.[sort - 1]?.children?.[2]?.formData
          ?.map((item) => item?.initialValue)
          ?.includes(undefined)
      ) {
        if (text) message.error(text);
        return false;
      }
    } else {
      if (formDatas?.[sort - 1]?.formData?.map((item) => item?.initialValue)?.includes(undefined)) {
        if (text) message.error(text);
        return false;
      }
    }
    return true;
  };

  const down = () => {
    if (forbid(flowSorting, '请确定是否完整填写信息！')) {
      setFlowSorting(flowSorting + 1);
      setFormValue(undefined);
      if (flowSorting >= 6) {
        message.success('完成上报！');
        onExit();
      }
    }
  };

  useEffect(() => {
    getForm();
  }, [flowSorting]);

  // 流程数据
  const flowData = [
    {
      sort: 1,
      name: '接收信息',
      reactDOM: (
        <>
          <Forms options={formControlOptions} />
          <div className={style['down']}>
            <Button
              stylize={true}
              type="primary"
              onClick={() => {
                down();
              }}
            >
              下一步
            </Button>
          </div>
        </>
      )
    },
    {
      sort: 2,
      name: '内部通知',
      reactDOM: (
        <>
          <Forms options={formControlOptions} />
          <div className={style['down']}>
            <Button
              stylize={true}
              type="primary"
              onClick={() => {
                down();
              }}
            >
              下一步
            </Button>
          </div>
        </>
      )
    },
    {
      sort: 3,
      name: '初次上报',
      reactDOM: (
        <>
          <Forms options={formControlOptions} />
          <div className={style['down']}>
            <Button
              stylize={true}
              type="primary"
              onClick={() => {
                down();
              }}
            >
              下一步
            </Button>
          </div>
        </>
      )
    },
    {
      sort: 4,
      name: '周边通报',
      reactDOM: (
        <div>
          <Radio
            stylize={true}
            items={formDatas?.[flowSorting - 1]?.children}
            onChange={onCircum}
            value={circum}
          />
          <>
            <Forms options={formControlOptions} />
            <div className={style['down']}>
              <Button
                stylize={true}
                type="primary"
                onClick={() => {
                  down();
                }}
              >
                下一步
              </Button>
            </div>
          </>
        </div>
      )
    },
    {
      sort: 5,
      name: '事件续报',
      reactDOM: (
        <>
          <Forms options={formControlOptions} />
          <div className={style['down']}>
            <Button
              stylize={true}
              type="primary"
              onClick={() => {
                down();
              }}
            >
              下一步
            </Button>
          </div>
        </>
      )
    },
    {
      sort: 6,
      name: '事件终报',
      reactDOM: (
        <>
          <Forms options={formControlOptions} />
          <div className={style['down']}>
            <Button
              stylize={true}
              type="primary"
              onClick={() => {
                down();
              }}
            >
              完成
            </Button>
          </div>
        </>
      )
    }
  ];

  return (
    <div className={style['container']}>
      <div className={style['flow-items']}>
        {flowData?.map((item, i) => {
          return (
            <div className={style['flow-item']} key={item?.sort || i}>
              <div
                className={
                  style[
                    flowSorting === item?.sort
                      ? 'flow-item-btn-active'
                      : forbid(item?.sort)
                      ? 'flow-item-btn'
                      : 'flow-item-btn-no-hover'
                  ]
                }
                style={{ cursor: forbid(item?.sort) ? 'pointer' : 'no-drop' }}
                onClick={() => {
                  if (forbid(item?.sort)) setFlowSorting(item?.sort);
                }}
              >
                {item?.name}
              </div>
            </div>
          );
        })}
      </div>
      <div className={style['flow']}>
        <Title title={`${event?.sceneObject}-${event?.eventName}`} style={{ fontSize: 18 }}>
          <Popconfirm
            okText="是"
            cancelText="否"
            onConfirm={onExit}
            title="是否要退出该警情事件流程？"
          >
            <div className={style['exit']}></div>
          </Popconfirm>
        </Title>
        <div className={antd['antd-stylize']} style={{ flex: 1, overflowY: 'auto' }}>
          {flowData?.map((item, i) => (flowSorting == item?.sort ? item?.reactDOM : null))}
        </div>
      </div>
    </div>
  );
};

export default YuJingLiuCheng;
