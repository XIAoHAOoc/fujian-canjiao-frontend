import { Button, Col, Divider, Form, Input, Row, Space, message } from 'antd';
import { nanoid } from 'nanoid';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import DescriptionsPro, { dataProps } from '@components/common/descriptions-pro';
import StyleLayoutCard from '@components/common/style-layout-card';

import style from './index.module.scss';
import { useGetSearchParams } from '@hooks/routerHooks';
import { getReportApi, saveReportApi } from '@api/sjbg';
import { isEmpty, omitBy } from 'lodash';
import dayjs from 'dayjs';
import { FileUploadInstance, useFileUpload } from '@components/common/file-upload';
import { transformFilesList } from '@components/common/file-upload/hooks';

type searchParams = string | number;

const FjcjYinJiJianceXcdcXxForm = (props) => {
  const [edit, setEdit] = useState(false);
  const { eventId, typeId, reportId } = useGetSearchParams(({ eventId, typeId, reportId }) => {
    return {
      eventId: Number(eventId),
      typeId: Number(typeId),
      reportId: Number(reportId) || undefined
    };
  });

  const [preFileList, setPreFileList] = useState([]);
  const [fileList, setFileList] = useState([]);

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
        data.eventReportScene.arrivalTime = dayjs(data.eventReportScene.arrivalTime) || null;
        form?.setFieldsValue(data?.eventReportScene);
        setPreFileList(transformFilesList(data?.imgList));
      })
      .catch((err) => {
        form?.resetFields();
      });
  };
  useEffect(() => {
    initForm(typeId, reportId);
  }, []);
  const [uploader]: any = useFileUpload();

  const navigate = useNavigate();
  const [form] = Form.useForm();

  const data: dataProps[] = useMemo(() => {
    return [
      {
        id: nanoid(),
        label: '单位',
        props: {
          span: 6
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        },
        name: 'organization',
        children: []
      },
      {
        id: nanoid(),
        label: '突发环境事件地点',
        props: {
          span: 5
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        },
        name: 'location',
        children: []
      },
      {
        id: nanoid(),
        label: '地理坐标',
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
              column: 2
            },
            data: [
              {
                id: nanoid(),
                label: '东经',
                name: 'lon',
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '北纬',
                name: 'lat',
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
        label: '到达现场时间',
        name: 'arrivalTime',
        props: {
          span: 5
        },
        value: '',
        control: {
          props: {},
          type: 'DatePicker'
        }
      },
      {
        id: nanoid(),
        label: '气象参数',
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
              column: 2,
              labelStyle: {
                width: 75
              }
            },
            data: [
              {
                id: nanoid(),
                label: '风向',
                name: 'windDirection',
                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '风速',
                name: 'windSpeed',

                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '温度',
                name: 'temperature',

                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '大气压',
                name: 'air',

                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '降水',
                name: 'precipitation',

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
        label: '纳污水体水文情况',
        props: {
          span: 5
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
              column: 2,
              labelStyle: {
                width: 75
              }
            },
            data: [
              {
                id: nanoid(),
                label: '流向',
                name: 'flowDirection',

                control: {
                  type: 'Input'
                }
              },
              {
                id: nanoid(),
                label: '流速（量）',
                name: 'flowSpeed',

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
        label: '防护措施',
        name: 'measure',

        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '调查人员',
        name: 'investigator',
        props: {
          span: 5
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '记录人',
        name: 'recorder',
        value: '',
        control: {
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        name: 'scope',
        label: '突发环境事件发生时间、起因、受影响环境要素及大致范围',
        value: '',
        control: {
          props: {},
          type: 'Input'
        },
        props: {
          span: 6
        }
      },
      {
        id: nanoid(),
        label: '主要污染物、特性及流失量',
        name: 'amount',
        props: {
          span: 6
        },
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '环境敏感点情况',
        name: 'situation',
        props: {
          span: 6
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '可能的伴生物质、衍生污染物或次生污染物',
        name: 'contaminants',
        props: {
          span: 6
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '现场初步判别结果（污染物和监测项目)',
        name: 'results',
        props: {
          span: 6
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      },
      {
        id: nanoid(),
        label: '现场环境及敏感点示意图',
        props: {
          span: 6
        },
        control: {
          props: {
            model: 'reportScene',
            accept: '.png, .jpg, .jpeg',
            prefiles: preFileList,
            listType: 'picture',
            filesOnChange: (files) => {
              setFileList(files);
            },
            uploader
          },
          type: 'Upload'
        }
      },
      {
        id: nanoid(),
        label: '其他相关信息',
        name: 'other',
        props: {
          span: 6
        },
        value: '',
        control: {
          props: {},
          type: 'Input'
        }
      }
    ];
  }, [preFileList]);

  const onFinish = (vals: any) => {
    saveReportApi({
      eventId,
      typeId,
      upSceneDTO: {
        eventReportScene: vals,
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

  return (
    <div
      className={`layout-style-container max-h-full overflow-hidden flex flex-col antd-stylize items-center`}
    >
      <StyleLayoutCard
        className={`${style['index']}`}
        title="现场调查信息表"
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
export default FjcjYinJiJianceXcdcXxForm;
