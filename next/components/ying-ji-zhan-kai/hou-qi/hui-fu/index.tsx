import React, { useState, Fragment, useEffect } from 'react';
import style from './index.module.css';
import { message } from 'antd';
import antd from '@style/antd.module.css';
import { Button, Descriptions } from '@components/common/controls';
import { useNavigate } from 'react-router-dom';
import Checkboxs from './Checkboxs';
import { Form, Input, Table, Upload, DatePicker } from 'antd';
import { nanoid } from 'nanoid';
import { PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { TextArea } = Input;

const FjcjHuiFu = ({ route }) => {
  const navigate = useNavigate();

  // 现场保护
  const [xcbhCheckboxList, setXcbhCheckboxList] = useState<any>([
    { key: 0, name: '设置内部警戒', checked: false, input: '', time: '' },
    {
      key: 1,
      name: '保护现场被破坏的设备部件、碎片、残留物及其位置',
      checked: false,
      input: '',
      time: ''
    },
    { key: 2, name: '现场搜集物件标签化管理', checked: false, input: '', time: '' }
  ]);

  // 善后处置
  const [shczCheckboxList, setShczCheckboxList] = useState<any>([
    { key: 0, name: '遗留污染物处理', checked: false, input: '', time: '' },
    {
      key: 1,
      name: '应急仪器设备维护保养',
      checked: false,
      input: '',
      time: ''
    },
    { key: 2, name: '应急物资补充更新', checked: false, input: '', time: '' },
    {
      key: 3,
      name: '恢复正常运行或生产',
      checked: false,
      input: '',
      time: ''
    },
    {
      key: 4,
      name: '配合开展损害评估、赔偿、事件调查、环境修复和生态修复',
      checked: false,
      input: '',
      time: ''
    }
  ]);

  // 现场清消与恢复
  const [xcqxDataSource, setXcqxDataSource] = useState([
    {
      id: nanoid(),
      rownum: 1,
      a: '',
      b: '',
      c: '',
      d: '',
      e: '',
      f: '',
      isLast: true
    }
  ]);
  const xcqxAddRow = (record) => {
    setXcqxDataSource((pre) => {
      const n = [...pre];
      n.find((t) => t?.id === record?.id).isLast = false;
      n.push({
        id: nanoid(),
        rownum: n.length + 1,
        a: '',
        b: '',
        c: '',
        d: '',
        e: '',
        f: '',
        isLast: true
      });
      return n;
    });
  };
  const [xcqxColumns, setXcqxColumns] = useState([
    {
      title: '序号',
      dataIndex: 'rownum',
      render: (_, record) => {
        return record?.isLast ? <PlusOutlined onClick={() => xcqxAddRow(record)} /> : _;
      }
    },
    {
      title: '污染/影响',
      dataIndex: 'a',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'a' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '清消和恢复方法',
      dataIndex: 'b',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'b' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '责任人',
      dataIndex: 'c',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'c' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '时间',
      dataIndex: 'd',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'d' + record.rownum} initialValue={_} noStyle>
                <DatePicker showTime />
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '处理路径',
      dataIndex: 'e',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'e' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '处理结果',
      dataIndex: 'f',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'f' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    }
  ]);
  const [xcqxFormData] = Form.useForm();
  const [xcqxForm, setXcqxForm] = useState();
  useEffect(() => {
    xcqxFormData.setFieldsValue(xcqxForm);
  }, [xcqxFormData]);
  const onXcqxFinish = (value) => {
    setXcqxForm(value);
  };

  // 环境恢复计划
  const [hfjhDataSource, setHfjhDataSource] = useState([
    {
      id: nanoid(),
      rownum: 1,
      a: '',
      b: '',
      c: '',
      isLast: true
    }
  ]);
  const hfjhAddRow = (record) => {
    setHfjhDataSource((pre) => {
      const n = [...pre];
      n.find((t) => t?.id === record?.id).isLast = false;
      n.push({
        id: nanoid(),
        rownum: n.length + 1,
        a: '',
        b: '',
        c: '',
        isLast: true
      });
      return n;
    });
  };
  const [hfjhColumns, setHfjhColumns] = useState([
    {
      title: '序号',
      dataIndex: 'rownum',
      render: (_, record) => {
        return record?.isLast ? <PlusOutlined onClick={() => hfjhAddRow(record)} /> : _;
      }
    },
    {
      title: '环境恢复计划内容',
      dataIndex: 'a',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'a' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '责任人',
      dataIndex: 'b',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'b' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '时间',
      dataIndex: 'c',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'c' + record.rownum} initialValue={_} noStyle>
                <DatePicker showTime />
              </Form.Item>
            )}
          </>
        );
      }
    }
  ]);
  const [hfjhFormData] = Form.useForm();
  const [hfjhForm, setHfjhForm] = useState();
  useEffect(() => {
    hfjhFormData.setFieldsValue(hfjhForm);
  }, [hfjhFormData]);
  const onHfjhFinish = (value) => {
    setHfjhForm(value);
  };

  // 流程
  const [flowSorting, setFlowSorting] = useState<number>(1); // 当前显示流程
  // 切换流程
  const onFlowSorting = (sorting: number) => {
    if (sorting == 0) {
      navigate(route?.parent?.path + '/pgzj');
      message.success('事后恢复结束');
      return;
    }
    setFlowSorting(sorting);
  };
  // 流程数据
  const flowData: any = [
    {
      sort: 1,
      name: '现场保护',
      reactDOM: (
        <Fragment>
          <Checkboxs checkboxList={xcbhCheckboxList} setCheckboxList={setXcbhCheckboxList} />
          <Button
            style={{ marginTop: 16, marginLeft: 'auto' }}
            stylize={true}
            type="primary"
            onClick={() => {
              onFlowSorting(2);
            }}
          >
            下一步
          </Button>
        </Fragment>
      )
    },
    {
      sort: 2,
      name: '现场清消与恢复',
      reactDOM: (
        <Form onFinish={onXcqxFinish} form={xcqxFormData}>
          <Table
            bordered={true}
            columns={xcqxColumns}
            pagination={false}
            dataSource={xcqxDataSource}
            rowKey={(record) => record?.id}
          ></Table>
          <Button
            style={{ marginTop: 16, marginLeft: 'auto' }}
            stylize={true}
            type="primary"
            onClick={() => {
              onFlowSorting(3);
            }}
          >
            下一步
          </Button>
        </Form>
      )
    },
    {
      sort: 3,
      name: '污染物跟踪与评估',
      reactDOM: (
        <Fragment>
          <Descriptions
            labelStyle={{ width: 150 }}
            title="大气监测"
            list={[
              {
                label: '跟踪监测报告',
                content: (
                  <Upload>
                    <Button stylize={true}>上传</Button>
                  </Upload>
                )
              },
              {
                label: '污染物迁移预测',
                content: <TextArea rows={3} />
              },
              {
                label: '调整对策',
                content: <TextArea rows={3} />
              }
            ]}
            stylize={true}
            column={1}
          />
          <Descriptions
            labelStyle={{ width: 150 }}
            title="水体监测"
            list={[
              {
                label: '跟踪监测报告',
                content: (
                  <Upload>
                    <Button stylize={true}>上传</Button>
                  </Upload>
                )
              },
              {
                label: '污染物迁移预测',
                content: <TextArea rows={3} />
              },
              {
                label: '调整对策',
                content: <TextArea rows={3} />
              }
            ]}
            stylize={true}
            column={1}
          />
          <Button
            style={{ marginTop: 16, marginLeft: 'auto' }}
            stylize={true}
            type="primary"
            onClick={() => {
              onFlowSorting(4);
            }}
          >
            下一步
          </Button>
        </Fragment>
      )
    },
    {
      sort: 4,
      name: '环境恢复计划',
      reactDOM: (
        <Form onFinish={onHfjhFinish} form={hfjhFormData}>
          <Table
            bordered={true}
            columns={hfjhColumns}
            pagination={false}
            dataSource={hfjhDataSource}
            rowKey={(record) => record?.id}
          ></Table>
          <Button
            style={{ marginTop: 16, marginLeft: 'auto' }}
            stylize={true}
            type="primary"
            onClick={() => {
              onFlowSorting(5);
            }}
          >
            下一步
          </Button>
        </Form>
      )
    },
    {
      sort: 5,
      name: '善后处置',
      reactDOM: (
        <Fragment>
          <Checkboxs checkboxList={shczCheckboxList} setCheckboxList={setShczCheckboxList} />
          <Button
            style={{ marginTop: 16, marginLeft: 'auto' }}
            stylize={true}
            type="primary"
            onClick={() => {
              onFlowSorting(0);
            }}
          >
            结束
          </Button>
        </Fragment>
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
      <div className={style['flow']}>
        <div className={antd['antd-stylize']}>
          {flowData?.map((item) => (flowSorting == item?.sort ? item?.reactDOM : null))}
        </div>
      </div>
    </div>
  );
};

export default FjcjHuiFu;
