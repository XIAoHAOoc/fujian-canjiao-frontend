import {
  Button,
  Checkbox,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  Row,
  Space,
  Table,
  Upload,
  message
} from 'antd';
import { nanoid } from 'nanoid';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import style from './index.module.scss';

import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import DescriptionsPro from '@components/common/descriptions-pro';
import dayjs from 'dayjs';
import StyleLayoutCard from '@components/common/style-layout-card';
import { useGetSearchParams } from '@hooks/routerHooks';
import { getReportApi, saveReportApi } from '@api/sjbg';
import { omit } from 'lodash';
import { useFileUpload } from '@components/common/file-upload';
import { transformFilesList } from '@components/common/file-upload/hooks';
type searchParams = string | number;

const renderValue = (value: any) => {
  if (!value) return '无';
  if (dayjs.isDayjs(value)) {
    return dayjs(value)?.format('YYYY-MM-DD HH:mm:ss');
  }
  return value?.toString();
};
const FjcjYinJiJianceJckbForm = (props) => {
  const [edit, setEdit] = useState(false);
  const { eventId, typeId, reportId } = useGetSearchParams(({ eventId, typeId, reportId }) => {
    return {
      eventId: Number(eventId),
      typeId: Number(typeId),
      reportId: Number(reportId) || undefined
    };
  });
  const [fileList, setFileList] = useState([]);
  const [preFileList, setPreFileList] = useState([]);
  const initForm = (typeId: searchParams, reportId: searchParams) => {
    if (!reportId) {
      return form?.resetFields();
    }

    // 查询报告
    getReportApi({
      reportId,
      typeId
    })
      .then(({ data }) => {
        data.monitoring.formTime = dayjs(data.monitoring.formTime) || null;
        data?.belongs?.forEach(
          (item: any) => (item.time = dayjs.isDayjs(item.time) ? dayjs(item.time) : null)
        );
        form?.setFieldsValue(data?.monitoring);
        setDataSource(data?.belongs);
        setPreFileList(transformFilesList(data?.imgList));
      })
      .catch((err) => {
        form?.resetFields();
        setDataSource([]);
      });
  };
  const [uploader]: any = useFileUpload();

  useEffect(() => {
    initForm(typeId, reportId);
  }, []);
  const navigate = useNavigate();
  const addRow = (record: any) => {
    setDataSource((pre) => {
      const n = [...pre];
      n.push({
        id: nanoid(),
        name: '',
        lonLat: '',
        time: '',
        aItems: '',
        aStandard: '',
        aAppraise: '',
        bItems: '',
        bStandard: '',
        bAppraise: '',
        cItems: '',
        cStandard: '',
        cAppraise: ''
      });
      return n;
    });
  };
  const deleteRow = (record: any) => {
    setDataSource((pre: any) => {
      return pre?.filter((item: any) => item?.id !== record?.id);
    });
  };
  const [tableForm] = Form.useForm();
  const [dataSource, setDataSource] = useState([]);

  const columns = useMemo(() => {
    return [
      {
        title: '监测点位及监测时间',
        children: [
          {
            title: '点位编号',
            render: (_: any, record: any, i: number) => {
              return record?.isLast ? (
                <PlusOutlined
                  onClick={() => addRow(record)}
                  className="text-white cursor-pointer hover:text-lg"
                />
              ) : (
                i + 1
              );
            }
          },
          {
            title: '点位名称',
            dataIndex: 'name',
            render: (_: string, record: any, i: number) => {
              return (
                <>
                  {record?.isLast ? null : edit ? (
                    <Form.Item noStyle name={[i, 'name']}>
                      <Input></Input>
                    </Form.Item>
                  ) : (
                    renderValue(_)
                  )}
                </>
              );
            }
          },
          {
            title: '坐标（经纬度）',
            dataIndex: 'lonLat',
            render: (_: string, record: any, i: number) => {
              return (
                <>
                  {record?.isLast ? null : edit ? (
                    <Form.Item noStyle name={[i, 'lonLat']}>
                      <Input></Input>
                    </Form.Item>
                  ) : (
                    renderValue(_)
                  )}
                </>
              );
            }
          },
          {
            title: '监测时间',
            dataIndex: 'time',
            render: (_: string, record: any, i: number) => {
              return (
                <>
                  {record?.isLast ? null : edit ? (
                    <Form.Item noStyle name={[i, 'time']}>
                      <DatePicker></DatePicker>
                    </Form.Item>
                  ) : (
                    renderValue(_)
                  )}
                </>
              );
            }
          }
        ]
      },
      {
        title: '监测项目及结果',
        dataIndex: 'aItems',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'aItems']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '标准限值',
        dataIndex: 'aStandard',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'aStandard']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '评价',
        dataIndex: 'aAppraise',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'aAppraise']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '监测项目及结果',
        dataIndex: 'bItems',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'bItems']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '标准限值',
        dataIndex: 'bStandard',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'bStandard']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '评价',
        dataIndex: 'bAppraise',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'bAppraise']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '监测项目及结果',
        dataIndex: 'cItems',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'cItems']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '标准限值',
        dataIndex: 'cStandard',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'cStandard']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '评价',
        dataIndex: 'cAppraise',
        render: (_: string, record: any, i: number) => {
          return (
            <>
              {record?.isLast ? null : edit ? (
                <Form.Item noStyle name={[i, 'cAppraise']}>
                  <Input></Input>
                </Form.Item>
              ) : (
                renderValue(_)
              )}
            </>
          );
        }
      },
      {
        title: '操作',
        render: (_: any, record: any) => {
          return record?.isLast ? null : (
            <Button type="link" danger onClick={() => deleteRow(record)}>
              删除
            </Button>
          );
        }
      }
    ];
  }, [edit]);
  const tableDataSource = useMemo(() => {
    return [
      ...dataSource,
      edit
        ? {
            id: nanoid(),
            isLast: true
          }
        : null
    ]?.filter((item) => item);
  }, [dataSource, edit]);
  useEffect(() => {
    tableForm?.setFieldValue('belongs', dataSource);
  }, [dataSource]);

  const onFinish = (vals: any) => {
    const belongs = tableForm?.getFieldValue('belongs');
    setDataSource(belongs);
    saveReportApi({
      eventId,
      typeId,

      upMonitoringDTO: {
        belongs: belongs?.map((item: any) => omit(item, 'id')),
        monitoring: vals,
        fileIdList: fileList?.map((item) => item?.res?.id)
      }
    }).then((res) => {
      message?.success(`保存成功！${reportId ? '' : '请从上一页重新进入！'}`, () => {
        !reportId && navigate(-1);
      });
      setEdit(false);
      initForm(typeId, res?.data);
    });
  };
  const [form] = Form.useForm();
  const data = useMemo<any>(() => {
    return [
      {
        id: nanoid(),
        label: '事件名称',
        name: 'event',
        props: {
          span: 1
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '监测要素',

        props: {
          span: 20
        },
        value: '',
        customRender: () => {
          return (
            <Form.Item noStyle className="w-full">
              <Row gutter={[0, 5]} className="w-full">
                <Col>
                  <Form.Item noStyle name="air" valuePropName="checked">
                    <Checkbox disabled={!edit}>环境空气</Checkbox>
                  </Form.Item>
                </Col>
                <Col>
                  <Form.Item noStyle name="exhaustGas" valuePropName="checked">
                    <Checkbox disabled={!edit}>废气</Checkbox>
                  </Form.Item>
                </Col>
                <Col>
                  <Form.Item noStyle name="surfaceWater" valuePropName="checked">
                    <Checkbox disabled={!edit}>地表水</Checkbox>
                  </Form.Item>
                </Col>
                <Col>
                  <Form.Item noStyle name="groundWater" valuePropName="checked">
                    <Checkbox disabled={!edit}>地下水</Checkbox>
                  </Form.Item>
                </Col>
                <Col>
                  <Form.Item noStyle name="sewage" valuePropName="checked">
                    <Checkbox disabled={!edit}>污水</Checkbox>
                  </Form.Item>
                </Col>
                <Col>
                  <Form.Item noStyle name="soil" valuePropName="checked">
                    <Checkbox disabled={!edit}>土壤</Checkbox>
                  </Form.Item>
                </Col>
                <Col>
                  <Form.Item noStyle name="solidWaste" valuePropName="checked">
                    <Checkbox disabled={!edit}>固废</Checkbox>
                  </Form.Item>
                </Col>
              </Row>
            </Form.Item>
          );
        }
      },
      {
        id: nanoid(),
        label: '分析方法',
        name: 'methods',
        props: {
          span: 1
        },
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '仪器设备',
        name: 'equipment',
        props: {
          span: 1
        },
        value: '',
        control: {
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '评价标准',
        name: 'standards',
        props: {
          span: 1
        },
        control: {
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '点位列表',
        props: {
          span: 24
          // labelStyle: {
          //   display: 'none'
          // }
        },
        customRender: () => {
          return (
            <Form form={tableForm}>
              <Form.List name="belongs">
                {(fields) => (
                  <Table
                    bordered={true}
                    columns={columns}
                    pagination={false}
                    dataSource={tableDataSource}
                    rowKey={(record) => record?.id}
                  ></Table>
                )}
              </Form.List>
            </Form>
          );
        }
      },
      {
        id: nanoid(),
        label: '结论与建议',
        name: 'conclusion',
        props: {
          span: 24
        },
        control: {
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '备注',
        props: {
          span: 21
        },
        childrenLayout: {
          col: {
            span: 24
          }
        },
        children: [
          {
            wraptype: 'Descriptions',

            props: {
              labelStyle: {
                width: 80
              }
            },
            data: [
              {
                id: nanoid(),
                label: '风速',
                name: 'windSpeed',
                props: {
                  span: 24
                },
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '风向',
                name: 'windDirection',
                props: {
                  span: 8
                },
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '温度',
                name: 'temperature',
                props: {
                  span: 8
                },
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '水流速度',
                name: 'waterSpeed',
                props: {
                  span: 8
                },
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '水温',
                name: 'waterTemperature',
                props: {
                  span: 8
                },
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '大气压',
                props: {
                  span: 8
                },
                name: 'atmospheric',
                control: {
                  type: 'Input'
                }
              }
            ]
          }
        ]
      },
      {
        id: nanoid(),
        props: {
          span: 3
        },
        label: '监测点位及周边情况示意图',
        control: {
          props: {
            model: 'reportMonitoring',
            accept: '.png, .jpg, .jpeg',
            prefiles: preFileList,
            listType: 'picture',

            filesOnChange: (files: any) => {
              setFileList(files);
            },
            uploader
          },
          type: 'Upload'
        }
      },
      {
        id: nanoid(),
        label: '填表人',
        name: 'formFiller',
        props: {
          span: 16
        },
        control: {
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '审核人',
        name: 'reviewer',
        props: {
          span: 5
        },
        control: {
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '填表时间',
        name: 'formTime',
        props: {
          span: 3
        },
        control: {
          type: 'DatePicker'
        }
      }
    ];
  }, [dataSource, edit, preFileList]);
  return (
    <div
      className={`layout-style-container max-h-full overflow-hidden flex flex-col antd-stylize items-center`}
    >
      <StyleLayoutCard
        title="应急监测快报"
        className="max-h-full"
        showClose={false}
        titleExpandRight={
          <Row className="flex-1" justify="end">
            <Col>
              <Space>
                {!edit ? (
                  <Button type="primary" onClick={() => setEdit(true)}>
                    编辑
                  </Button>
                ) : (
                  <Button type="primary" onClick={() => setEdit(false)}>
                    取消编辑
                  </Button>
                )}

                <Button onClick={() => navigate(-1)}>返回</Button>
              </Space>
            </Col>
          </Row>
        }
        footer={
          edit ? (
            <Row justify="center">
              <Col>
                <Space>
                  <Button type="primary" onClick={() => form?.submit()}>
                    保存
                  </Button>
                  <Button
                    onClick={() => {
                      message?.success('报送成功！');
                    }}
                  >
                    报送
                  </Button>
                  <Button onClick={() => navigate(`/hjyjfz/sjbg/sjlb`)}>关闭</Button>
                </Space>
              </Col>
            </Row>
          ) : null
        }
      >
        <Form form={form} onFinish={onFinish}>
          <Form.Item name="id" hidden>
            <Input></Input>
          </Form.Item>
          <DescriptionsPro
            form={form}
            edit={edit}
            data={data}
            className="mb-4"
            bordered
            column={24}
            size="small"
          ></DescriptionsPro>
        </Form>
      </StyleLayoutCard>
    </div>
  );
};
export default FjcjYinJiJianceJckbForm;
