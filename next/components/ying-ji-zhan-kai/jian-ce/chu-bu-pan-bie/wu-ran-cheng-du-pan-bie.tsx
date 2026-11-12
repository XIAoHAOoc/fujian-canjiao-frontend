import React, { useEffect, useState, useRef, Fragment, useMemo } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Menu } from '@components/common/controls';
import { Input, message, Form, Table, DatePicker } from 'antd';
import * as echarts from 'echarts';
import 'echarts/theme/dark'; // 导入深色主题
import { nanoid } from 'nanoid';
import { useNavigate } from 'react-router-dom';
import { PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { TextArea } = Input;

const LineChart = ({ xData, data }) => {
  const chartRef = useRef(null);

  useEffect(() => {
    const chart = echarts.init(chartRef.current, 'dark'); // 初始化图表，指定使用深色主题

    // 绘制图表
    const options = {
      backgroundColor: 'transparent', // 设置背景色为透明
      xAxis: {
        type: 'category',
        data: xData?.map((item) =>
          item?.key ? dayjs(item?.key)?.format('YYYY-MM-DD HH:mm:ss') : ''
        )
      },
      yAxis: {
        type: 'value'
      },
      series: [
        {
          data: data?.map((item) => Number(item?.key)),
          type: 'line'
        }
      ]
    };

    chart?.setOption(options);

    return () => {
      // 在组件销毁时销毁图表实例
      chart?.dispose();
    };
  }, [xData, data]);

  return <div ref={chartRef} style={{ width: '50%', height: '300px' }} />;
};

const WuRanChengDuPanBie = ({ route }) => {
  const [formData] = Form.useForm();
  const [form, setForm] = useState<any>();
  const [dataSource, setDataSource] = useState([
    {
      id: nanoid(),
      rownum: 1,
      obj: '',
      time: '',
      pollutants: '',
      ite: '',
      method: '',
      concentratio: '',
      limi: '',
      analysisTi: '',
      isLast: true
    }
  ]);
  const addRow = (record) => {
    setForm(undefined);
    setDataSource((pre) => {
      const n = [...pre];
      n.find((t) => t?.id === record?.id).isLast = false;
      n.push({
        id: nanoid(),
        rownum: n.length + 1,
        obj: '',
        time: '',
        pollutants: '',
        ite: '',
        method: '',
        concentratio: '',
        limi: '',
        analysisTi: '',
        isLast: true
      });
      return n;
    });
  };
  const [columns, setColumns] = useState([
    {
      title: '序号',
      dataIndex: 'rownum',
      render: (_, record) => {
        return record?.isLast ? <PlusOutlined onClick={() => addRow(record)} /> : _;
      }
    },
    {
      title: '监测对象',
      dataIndex: 'obj',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'obj' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '监测/采样时间',
      dataIndex: 'time',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'time' + record.rownum} initialValue={_} noStyle>
                <DatePicker showTime />
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '监测污染物',
      dataIndex: 'pollutants',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'pollutants' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '监测项目',
      dataIndex: 'ite',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'ite' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '监测方法',
      dataIndex: 'method',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'method' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '检测浓度',
      dataIndex: 'concentratio',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'concentratio' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '参考限值',
      dataIndex: 'limi',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'limi' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '分析时间',
      dataIndex: 'analysisTi',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'analysisTi' + record.rownum} initialValue={_} noStyle>
                <DatePicker showTime />
              </Form.Item>
            )}
          </>
        );
      }
    }
  ]);
  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);
  const onFinishTable = (value) => {
    setForm(value);
  };

  const navigate = useNavigate();
  const onFinish = () => {
    navigate(route?.parent?.children?.[1]?.path);
    message.success('结束污染态势初步判别');
  };

  const [typeItemsKeys, setTypeItemsKeys] = useState(); // 当前物质类型
  // 切换物质类型
  const onTypeItemsKeys = (value) => {
    setTypeItemsKeys(value.key);
  };
  const list = useMemo(() => {
    return [
      {
        label: '监测数据管理',
        content: (
          <Form onFinish={onFinishTable} style={{ width: '100%' }}>
            <Table
              style={{ width: '100%' }}
              bordered={true}
              columns={columns}
              pagination={false}
              dataSource={dataSource}
              rowKey={(record) => record?.id}
            ></Table>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              type="primary"
              htmlType="submit"
            >
              开始分析
            </Button>
          </Form>
        )
      },
      {
        label: '污染浓度分析',
        content: (
          <div style={{ width: '100%' }}>
            <Menu
              stylize={true}
              mode="horizontal"
              items={
                form
                  ? Array.from(
                      new Set(
                        Object.entries(form)
                          ?.map((item) => {
                            if (item[0].includes('pollutants')) {
                              return { label: item[1], key: item[1] };
                            }
                          })
                          ?.filter((item) => item)
                          .map((item) => item.key)
                      )
                    ).map((name) => {
                      return Object.entries(form)
                        ?.map((item) => {
                          if (item[0].includes('pollutants')) {
                            return { label: item[1], key: item[1] };
                          }
                        })
                        ?.filter((item) => item)
                        .find((item) => item.key === name);
                    })
                  : []
              }
              selectedKeys={typeItemsKeys}
              onClick={onTypeItemsKeys}
            />
            <LineChart
              xData={
                form
                  ? Object.entries(form)
                      ?.map((item) => {
                        if (
                          item[0].includes('analysisTi') &&
                          form?.['pollutants' + item[0]?.replace('analysisTi', '')] ===
                            typeItemsKeys
                        ) {
                          return {
                            label: item[1],
                            key: item[1]
                          };
                        }
                      })
                      ?.filter((item) => item)
                  : []
              }
              data={
                form
                  ? Object.entries(form)
                      ?.map((item) => {
                        if (
                          item[0].includes('concentratio') &&
                          form?.['pollutants' + item[0]?.replace('concentratio', '')] ===
                            typeItemsKeys
                        ) {
                          return {
                            label: item[1],
                            key: item[1]
                          };
                        }
                      })
                      ?.filter((item) => item)
                  : []
              }
            />
          </div>
        )
      },
      {
        label: '污染范围及程度判别',
        content: (
          <Form onFinish={onFinish} style={{ width: '100%' }}>
            <Form.Item
              rules={[{ required: true, message: '请填写污染范围及程度判别' }]}
              name="wrwfw"
              style={{ width: '100%', marginBottom: 0 }}
            >
              <TextArea style={{ width: '100%' }} rows={5} />
            </Form.Item>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              type="primary"
              htmlType="submit"
            >
              开始跟踪监测
            </Button>
          </Form>
        )
      }
    ];
  }, [form, dataSource, typeItemsKeys]);

  return (
    <div className={style['content']}>
      <div className={style['content-descriptions']}>
        <Descriptions layout="vertical" list={list} stylize={true} column={1} />
      </div>
    </div>
  );
};

export default WuRanChengDuPanBie;
