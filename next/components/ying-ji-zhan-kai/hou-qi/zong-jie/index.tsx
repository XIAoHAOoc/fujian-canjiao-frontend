import React, { useState, useEffect } from 'react';
import style from './index.module.css';
import antd from '@style/antd.module.css';
import { Button } from '@components/common/controls';
import { Form, Input, Table, message } from 'antd';
import { nanoid } from 'nanoid';
import { PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const FjcjZongJie = ({ route }) => {
  const navigate = useNavigate();

  // 经验总结评估
  const [jyzjDataSource, setJyzjDataSource] = useState([
    {
      id: nanoid(),
      rownum: 1,
      a: '事件调查',
      b: '事件发生原因',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 2,
      a: '风险防范与应急准备',
      b: '风险源的监控、管理是否合理',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 3,
      a: '风险防范与应急准备',
      b: '工程防范措施是否满足',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 4,
      a: '风险防范与应急准备',
      b: '应急准备工作是否充足',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 5,
      a: '应急过程',
      b: '信息接收、传递、响应措施是否及时',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 6,
      a: '应急过程',
      b: '事态的初步评估与发展趋势是否准确',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 7,
      a: '应急过程',
      b: '处置措施是否恰当',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 8,
      a: '应急过程',
      b: '应急任务的完成程度',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 9,
      a: '应急过程',
      b: '出动的应急物资与人员是否与应急任务相适应',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 10,
      a: '应急过程',
      b: '应急工作是否符合保护公众、环境的总要求',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 11,
      a: '事件影响',
      b: '事件造成的经济损失',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 12,
      a: '事件影响',
      b: '事件对环境的损害程度',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 13,
      a: '事件影响',
      b: '事件对公众的生活与心里造成的影响',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 14,
      a: '',
      b: '',
      c: '',
      d: '',
      isLast: true
    }
  ]);
  const jyzjAddRow = (record) => {
    setJyzjDataSource((pre) => {
      const n = [...pre];
      n.find((t) => t?.id === record?.id).isLast = false;
      n.push({
        id: nanoid(),
        rownum: n.length + 1,
        a: '',
        b: '',
        c: '',
        d: '',
        isLast: true
      });
      return n;
    });
  };
  const [jyzjColumns, setJyzjColumns] = useState([
    {
      title: '序号',
      dataIndex: 'rownum',
      render: (_, record) => {
        return record?.isLast ? <PlusOutlined onClick={() => jyzjAddRow(record)} /> : _;
      }
    },
    {
      title: '评估事项',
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
      title: '评估内容',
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
      title: '评估结论',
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
      title: '备注',
      dataIndex: 'd',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'d' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    }
  ]);
  const [jyzjFormData] = Form.useForm();
  const [jyzjForm, setJyzjForm] = useState();
  useEffect(() => {
    jyzjFormData.setFieldsValue(jyzjForm);
  }, [jyzjFormData]);
  const onJyzjFinish = (value) => {
    setJyzjForm(value);
  };

  // 防控措施完善计划
  const [fkcsDataSource, setFkcsDataSource] = useState([
    {
      id: nanoid(),
      rownum: 1,
      a: '管理防控措施',
      b: '应急预案管理',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 2,
      a: '管理防控措施',
      b: '风险管理制度',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 3,
      a: '管理防控措施',
      b: '环境应急管理',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 4,
      a: '工程防控措施',
      b: '预警监测措施',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 5,
      a: '工程防控措施',
      b: '三级防控体系',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 6,
      a: '工程防控措施',
      b: '环境风险单位风险防控措施',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 7,
      a: '工程防控措施',
      b: '风险监控与预警',
      c: '',
      d: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 8,
      a: '',
      b: '',
      c: '',
      d: '',
      isLast: true
    }
  ]);
  const fkcsAddRow = (record) => {
    setFkcsDataSource((pre) => {
      const n = [...pre];
      n.find((t) => t?.id === record?.id).isLast = false;
      n.push({
        id: nanoid(),
        rownum: n.length + 1,
        a: '',
        b: '',
        c: '',
        d: '',
        isLast: true
      });
      return n;
    });
  };
  const [fkcsColumns, setFkcsColumns] = useState([
    {
      title: '序号',
      dataIndex: 'rownum',
      render: (_, record) => {
        return record?.isLast ? <PlusOutlined onClick={() => fkcsAddRow(record)} /> : _;
      }
    },
    {
      title: '完善项目',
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
      title: '完善内容',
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
      title: '是否开展',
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
      title: '开展计划',
      dataIndex: 'd',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'d' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    }
  ]);
  const [fkcsFormData] = Form.useForm();
  const [fkcsForm, setFkcsForm] = useState();
  useEffect(() => {
    fkcsFormData.setFieldsValue(fkcsForm);
  }, [fkcsFormData]);
  const onFkcsFinish = (value) => {
    setFkcsForm(value);
  };

  // 流程
  const [flowSorting, setFlowSorting] = useState(1); // 当前显示流程
  // 切换流程
  const onFlowSorting = (sorting: number) => {
    if (sorting == 0) {
      navigate(route?.parent?.path + '/pgzj');
      message.success('评估总结结束');
      return;
    }
    setFlowSorting(sorting);
  };
  // 流程数据
  const flowData = [
    {
      sort: 1,
      name: '经验总结评估',
      reactDOM: (
        <Form onFinish={onJyzjFinish} form={jyzjFormData}>
          <Table
            bordered={true}
            columns={jyzjColumns}
            pagination={false}
            dataSource={jyzjDataSource}
            rowKey={(record) => record?.id}
          ></Table>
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
        </Form>
      )
    },
    {
      sort: 2,
      name: '防控措施完善计划',
      reactDOM: (
        <Form onFinish={onFkcsFinish} form={fkcsFormData}>
          <Table
            bordered={true}
            columns={fkcsColumns}
            pagination={false}
            dataSource={fkcsDataSource}
            rowKey={(record) => record?.id}
          ></Table>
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
        </Form>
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
          {flowData?.map((item, i) => (flowSorting == item?.sort ? item?.reactDOM : null))}
        </div>
      </div>
    </div>
  );
};

export default FjcjZongJie;
