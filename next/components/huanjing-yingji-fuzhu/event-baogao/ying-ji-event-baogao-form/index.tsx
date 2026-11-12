import { Button, Col, Divider, Form, Input, Row, Space, message } from 'antd';
import { nanoid } from 'nanoid';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import style from './index.module.scss';

import DescriptionsPro from '@components/common/descriptions-pro';
import StyleLayoutCard from '@components/common/style-layout-card';
import { getReportApi, saveReportApi } from '@api/sjbg';
import { useGetSearchParams } from '@hooks/routerHooks';
import dayjs from 'dayjs';

const renderValue = (value: any) => {
  if (!value) return '无';
  if (dayjs.isDayjs(value)) {
    return dayjs(value)?.format('YYYY-MM-DD HH:mm:ss');
  }
  return value?.toString();
};
const FjcjYinJiJianceYjsjForm = (props) => {
  const navigate = useNavigate();
  const [edit, setEdit] = useState(false);
  const { eventId, typeId, reportId } = useGetSearchParams(({ eventId, typeId, reportId }) => {
    return {
      eventId: Number(eventId),
      typeId: Number(typeId),
      reportId: Number(reportId) || undefined
    };
  });

  const initForm = () => {
    if (!reportId) {
      return form?.resetFields();
    }

    // 查询报告
    getReportApi({
      reportId,
      typeId
    })
      .then(({ data }) => {
        data.happenTime = data?.happenTime ? dayjs(data?.happenTime) : null;
        data.reportTime = data?.reportTime ? dayjs(data?.reportTime) : null;

        form?.setFieldsValue(data);
      })
      .catch((err) => {
        form?.resetFields();
      });
  };
  useEffect(() => {
    initForm();
  }, []);
  const [form] = Form.useForm();
  const onFinish = (vals: any) => {
    saveReportApi({
      eventId,
      typeId,
      eventReportEvent: vals
    }).then((res) => {
      message?.success(`保存成功！${reportId ? '' : '请从上一页重新进入！'}`, () => {
        !reportId && navigate(-1);
      });
      setEdit(false);
    });
  };
  const data = useMemo<any>(() => {
    return [
      {
        id: nanoid(),
        label: '报告单位',
        props: {
          span: 5
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'organization'
      },
      {
        id: nanoid(),
        label: '报告人姓名',
        props: {
          span: 1
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'name'
      },
      {
        id: nanoid(),
        label: '事故发生时间',
        props: {
          span: 5
        },
        control: {
          props: {},
          type: 'DatePicker'
        },
        name: 'happenTime'
      },
      {
        id: nanoid(),
        label: '报告人电话',
        props: {
          span: 1
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'phone'
      },
      {
        id: nanoid(),
        label: '事故持续时间',
        props: {
          span: 5
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'duration'
      },
      {
        id: nanoid(),
        label: '报告人职务',
        props: {
          span: 1
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'office'
      },
      {
        id: nanoid(),
        label: '事故地点',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'location'
      },
      {
        id: nanoid(),
        label: '泄漏物质名称',
        props: {
          span: 5
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'substance'
      },
      {
        id: nanoid(),
        label: '是否涉及危化品',
        props: {
          span: 1
        },
        control: {
          props: {
            options: [
              { label: '是', value: 1 },
              { label: '否', value: 2 }
            ]
          },
          type: 'Select'
        },

        name: 'isRisk'
      },
      {
        id: nanoid(),
        label: '危险物质泄漏情况',
        props: {
          span: 6
        },
        childrenLayout: {
          col: {
            span: 24
          }
        },
        children: [
          {
            id: nanoid(),
            wraptype: 'Descriptions',
            props: {
              column: 1,
              bordered: false,
              labelStyle: {
                width: 280
              }
            },
            data: [
              {
                id: nanoid(),
                label: '泄漏危险化学品名称（固、液、气）',
                colSpan: 1,
                control: {
                  props: {},
                  type: 'Input'
                },
                name: 'chemicals'
              },
              {
                id: nanoid(),
                label: '泄漏量、泄漏率 ',
                colSpan: 1,
                control: {
                  props: {},
                  type: 'Input'
                },
                name: 'divulge'
              },
              {
                id: nanoid(),
                label: '毒性/易燃性',
                colSpan: 1,
                control: {
                  props: {},
                  type: 'Input'
                },
                name: 'illustrate'
              }
            ]
          }
        ]
      },
      {
        id: nanoid(),
        label: '消除泄漏物质危害的物质名称',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'eliminate'
      },
      {
        id: nanoid(),
        label: '危害情况',
        props: {
          span: 6,
          contentStyle: {
            padding: 0
          }
        },
        customRender: () => {
          return (
            <>
              <table className={`${style['customtable']}`}>
                <tr>
                  <td colSpan={3}>人员伤亡</td>
                  <td>设备受损</td>
                  <td>
                    <>
                      {edit ? (
                        <Form.Item noStyle name="equipment">
                          <Input></Input>
                        </Form.Item>
                      ) : (
                        renderValue(form?.getFieldValue('equipment'))
                      )}
                    </>
                  </td>
                </tr>
                <tr>
                  <td>死亡</td>
                  <td>重伤</td>
                  <td>轻伤</td>
                  <td>建筑物受损</td>
                  <td>
                    <>
                      {edit ? (
                        <Form.Item noStyle name="building">
                          <Input></Input>
                        </Form.Item>
                      ) : (
                        renderValue(form?.getFieldValue('building'))
                      )}
                    </>
                  </td>
                </tr>
                <tr>
                  <td>
                    <>
                      {edit ? (
                        <Form.Item noStyle name="death">
                          <Input></Input>
                        </Form.Item>
                      ) : (
                        renderValue(form?.getFieldValue('death'))
                      )}
                    </>
                  </td>
                  <td>
                    <>
                      {edit ? (
                        <Form.Item noStyle name="serious">
                          <Input></Input>
                        </Form.Item>
                      ) : (
                        renderValue(form?.getFieldValue('serious'))
                      )}
                    </>
                  </td>
                  <td>
                    <>
                      {edit ? (
                        <Form.Item noStyle name="minor">
                          <Input></Input>
                        </Form.Item>
                      ) : (
                        renderValue(form?.getFieldValue('minor'))
                      )}
                    </>
                  </td>
                  <td>财产损失</td>
                  <td>
                    <>
                      {edit ? (
                        <Form.Item noStyle name="property">
                          <Input></Input>
                        </Form.Item>
                      ) : (
                        renderValue(form?.getFieldValue('property'))
                      )}
                    </>
                  </td>
                </tr>
              </table>
            </>
          );
        }
      },
      {
        id: nanoid(),
        label: '波及范围',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'range'
      },
      {
        id: nanoid(),
        label: '事故发生原因及主要经过',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'cause'
      },
      {
        id: nanoid(),
        label: '已采取的措施',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'measure'
      },
      {
        id: nanoid(),
        label: '周边道路情况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'road'
      },
      {
        id: nanoid(),
        label: '与有关部门协调情况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'harmonize'
      },
      {
        id: nanoid(),
        label: '应急人员及设施到位情况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'place'
      },
      {
        id: nanoid(),
        label: '应急物资准备情况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'ready'
      },
      {
        id: nanoid(),
        label: '火灾爆炸情况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'explosions'
      },
      {
        id: nanoid(),
        label: '环境污染情况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'pollution'
      },
      {
        id: nanoid(),
        label: '事态及次生或衍生事态发展情况预测',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'development'
      },
      {
        id: nanoid(),
        label: '天气状况',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        },
        name: 'weather'
      },
      {
        id: nanoid(),
        label: '填报时间',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'DatePicker'
        },
        name: 'reportTime'
      }
    ];
  }, [edit]);
  return (
    <div
      className={`layout-style-container max-h-full overflow-hidden flex flex-col antd-stylize items-center`}
    >
      <StyleLayoutCard
        className={`${style['index']}`}
        title="应急事件报告单"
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
            <Row gutter={[20, 0]} justify="center">
              <Col>
                <Button type="primary" onClick={() => form?.submit()}>
                  保存
                </Button>
              </Col>
              <Col>
                <Button
                  onClick={() => {
                    message.success('报送成功！');
                  }}
                >
                  报送
                </Button>
              </Col>
              <Col>
                <Button danger onClick={() => navigate(`/hjyjfz/sjbg/sjlb`)}>
                  关闭
                </Button>
              </Col>
            </Row>
          ) : null
        }
      >
        <Form form={form} onFinish={onFinish}>
          {/* 报告id */}
          <Form.Item name="id" hidden>
            <Input></Input>
          </Form.Item>
          <DescriptionsPro
            form={form}
            edit={edit}
            data={data}
            className="mb-4"
            bordered
            column={6}
            size="small"
            labelStyle={{
              width: 200
            }}
          ></DescriptionsPro>
        </Form>
      </StyleLayoutCard>
    </div>
  );
};
export default FjcjYinJiJianceYjsjForm;
