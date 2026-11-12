import StyleLayoutCard from '@components/common/style-layout-card';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import {
  Button,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Tooltip,
  Upload,
  UploadProps,
  message
} from 'antd';
import style from './index.module.scss';
import { useContext, useEffect, useRef, useState } from 'react';
import { useTypsFeatures } from '@components/huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/hooks';
import { useNavigate } from 'react-router-dom';
import { getDutyListApi } from '@api/hjyjxybhsc';
import { cloneDeep, first, isEmpty, keys, last, omit } from 'lodash';
import mockData from '@tools/mockData';
import { nanoid } from 'nanoid';
import { MinusCircleOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useGetSearchParams } from '@hooks/routerHooks';
import { getTopicAnswerApi, saveTopicAnswerApi } from '@api/mnfzjxzxgl';
import { GlobalContext } from '@context/global';
import { FileUpload, ResFile } from '@components/common/file-upload';
import { transformFilesList } from '@components/common/file-upload/hooks';

const { TextArea } = Input;

const FjcjMoniFangzhenjiaoxueEditJxnr = (props: any) => {
  const { state } = useContext(GlobalContext);

  const { id: userId, realname, nickname } = state?.userInfo;
  const { eventId, eventName } = useGetSearchParams((params: any) => {
    const { eventId } = params;
    return {
      ...params,
      eventId: Number(eventId)
    };
  });
  const [dutyList, setDutyList] = useState([]);
  const navigate = useNavigate();
  const [formItemList, setFormItemList] = useState([]);
  const [dutyId, setdutyId] = useState<string | number | null>(null);

  const [preFormValue, setPreFormValue] = useState<any>([]);
  const responOnChange = (e: any) => {
    setdutyId(e?.target?.value);
    form?.resetFields();
  };
  useEffect(() => {
    getDutyListApi().then(({ data }) => {
      if (!data) return;
      const respons = Object.keys(data)
        ?.map((key) => data[key])
        ?.flat();

      setDutyList(respons);
      setdutyId(first(respons)?.id);
    });
  }, []);

  useEffect(() => {
    if (!dutyId || !eventId) return;
    getTopicAnswerApi({
      eventId,
      dutyId
    }).then(({ data }) => {
      const list =
        data?.homeContentDutyTache?.map((item: any) => {
          const res = {
            ...item,
            correctAns: item?.answers?.filter(({ status }) => status == 'true') || [],
            wrongAns: item?.answers?.filter(({ status }) => status == 'false') || [],
            title: {
              ...item?.title,
              newFileUrl: item?.title?.fileUrl
                ? transformFilesList([
                    {
                      url: item?.title?.fileUrl
                    }
                  ])
                : []
            }
          };

          return omit(res, 'answers');
        }) || [];
      setFormItemList(list);
      form?.setFieldsValue({
        homeContentDutyTache: list
      });

      setPreFormValue(list);
    });
  }, [dutyId, eventId]);

  const fileList = useRef([]);

  const filesOnChange = (i: number, files: ResFile[]) => {
    fileList.current[i] = files;
  };

  const onValuesChange = (changeValues: any) => {
    const { homeContentDutyTache } = changeValues;
    const changeKeys = keys(homeContentDutyTache);
    changeKeys?.forEach((key) => {
      if (!isEmpty(homeContentDutyTache[key])) {
        form?.setFieldValue(['homeContentDutyTache', key, 'update'], true);
      }
    });
  };

  const onFinish = ({ homeContentDutyTache }: any) => {
    const reqbody = {
      eventId,
      eventName,
      userId,
      userName: realname | nickname,
      homeContentDuty: [
        {
          dutyId,
          homeContentDutyTache: homeContentDutyTache?.map(
            ({ tacheId, tacheName, tache, title, correctAns, wrongAns, update }, i: number) => {
              return {
                tacheId,
                tache,
                tacheName,
                update,
                title: {
                  ...title,
                  eventId,
                  eventName,
                  dutyId,
                  tacheId,
                  fileUrl: title?.fileUrl,
                  newFileUrl:
                    (last(title?.newFileUrl) as any)?.response?.data?.url === title?.fileUrl
                      ? null
                      : (last(title?.newFileUrl) as any)?.response?.data?.url
                },
                answers: correctAns
                  ?.map((item: any) => ({ ...item, status: true, titleId: title?.id }))
                  .concat(
                    wrongAns?.map((con: any) => ({ ...con, status: false, titleId: title?.id }))
                  )
              };
            }
          )
        }
      ]
    };
    saveTopicAnswerApi(reqbody).then(({ data, message: msg }: any) => {
      message.success(msg);
    });

    const isUpdate = homeContentDutyTache?.some(({ update }) => update);

    setDutyList((pre) => {
      const n = [...pre];
      n.find(({ id }) => id === dutyId).update = isUpdate;
      return n;
    });
  };

  const [typeList, setTypeList] = useState([
    { value: 'radio', label: '单选题' },
    { value: 'select', label: '多选题' },
    { value: 'sort', label: '排序题' }
  ]);

  const [form] = Form.useForm<any>();

  const save = () => {
    form?.submit();
  };
  const back = () => {
    navigate(-1);
  };

  return (
    <div className="antd-stylize flex flex-col layout-style-container">
      <StyleLayoutCard
        title="F省G市TL公司芳烃PX项目联合装置区爆炸着火事件"
        showClose={false}
        footer={null}
        className={`${style['index']}`}
        titleExpandRight={
          <Row justify="end" className="flex-1">
            <Col>
              <Space>
                <Button danger onClick={back}>
                  退出
                </Button>
                <Button onClick={save}>保存</Button>
                <Button
                  type="primary"
                  onClick={() => {
                    message.success('提交成功');
                  }}
                >
                  提交
                </Button>
              </Space>
            </Col>
          </Row>
        }
      >
        <Radio.Group value={dutyId} onChange={responOnChange}>
          <Row gutter={[8, 8]}>
            {dutyList?.map(({ id, dutyContent, update }) => {
              return (
                <Col key={id} span={6}>
                  <Radio value={id}>{dutyContent}</Radio>
                  <span
                    className={`${
                      update ? 'block' : 'hidden'
                    } absolute -top-[.1875rem] -left-[.6875rem]  text-xl text-green-500 font-bold`}
                  >
                    <Tooltip title="更新">*</Tooltip>
                  </span>
                </Col>
              );
            })}
          </Row>
        </Radio.Group>
        <Divider orientation="left">问题设置</Divider>

        <Form
          form={form}
          name="form"
          onFinish={onFinish}
          validateMessages={{
            required: '此项为必填项'
          }}
          validateTrigger={['onChange']}
          onValuesChange={onValuesChange}
        >
          <Form.List name="homeContentDutyTache">
            {(fields) => {
              return formItemList?.map(({ tacheId, tache, tacheName, update }, i: number) => {
                return (
                  <div key={tacheId + tache + nanoid()}>
                    <Form.Item name={[i, 'tache']} hidden>
                      <Input></Input>
                    </Form.Item>

                    <Form.Item name={[i, 'tacheId']} hidden>
                      <Input></Input>
                    </Form.Item>
                    <Form.Item name={[i, 'tacheName']} hidden>
                      <Input></Input>
                    </Form.Item>
                    <Form.Item name={[i, 'title', 'id']} hidden>
                      <Input></Input>
                    </Form.Item>

                    <Row gutter={[8, 8]} className={`${style['step-item-row']}`}>
                      <Col span={2}>第{tache}步 :</Col>
                      <Col span={3}>
                        <h4>{tacheName}</h4>
                      </Col>
                      {tacheId === 0 ? null : (
                        <>
                          <Col span={4}>
                            <Form.Item name={[i, 'title', 'titleType']}>
                              <Select
                                options={typeList}
                                allowClear
                                style={{
                                  width: '100%'
                                }}
                              ></Select>
                            </Form.Item>
                          </Col>

                          <Col span={4} offset={1}>
                            <Form.Item
                              name={[i, 'title', 'newFileUrl']}
                              getValueFromEvent={({ fileList }) => {
                                return fileList;
                              }}
                              valuePropName="prefiles"
                            >
                              <FileUpload
                                maxCount={1}
                                listType="picture"
                                showUploadList={false}
                                showCustomFileList={true}
                                accept="image/png,image/jpeg,image/jpg"
                                model="sceneQuestion"
                                btnText="上传封面"
                              ></FileUpload>
                            </Form.Item>
                          </Col>
                        </>
                      )}
                    </Row>

                    {tacheId === 0 ? null : (
                      <Row wrap>
                        <Col offset={1} span={23}>
                          <Form.Item label="题目" name={[i, 'title', 'sceneTitle']}>
                            <TextArea autoSize></TextArea>
                          </Form.Item>
                        </Col>
                        <Col offset={1} span={23}>
                          <Form.Item label="解析" name={[i, 'title', 'parse']}>
                            <TextArea autoSize></TextArea>
                          </Form.Item>
                        </Col>
                        <Col offset={1} span={23}>
                          <Form.Item label="提示" name={[i, 'title', 'tips']}>
                            <TextArea autoSize></TextArea>
                          </Form.Item>
                        </Col>
                        <Col offset={1} span={23}>
                          <Form.List name={[i, 'correctAns']}>
                            {(fields, { add, remove }, { errors }) => (
                              <Space size="small">
                                <Form.Item label="正确答案"></Form.Item>
                                {fields.map((field, index) => {
                                  return (
                                    <Form.Item noStyle key={field.key}>
                                      <Form.Item name={[field?.name, 'id']} hidden>
                                        <Input></Input>
                                      </Form.Item>

                                      <Form.Item name={[field?.name, 'sceneQuestion']}>
                                        <Input
                                          placeholder=""
                                          addonAfter={
                                            fields.length > 0 ? (
                                              <MinusCircleOutlined
                                                className="dynamic-delete-button"
                                                onClick={() => remove(field.name)}
                                              />
                                            ) : null
                                          }
                                        />
                                      </Form.Item>
                                    </Form.Item>
                                  );
                                })}

                                <Form.Item>
                                  <Button
                                    type="dashed"
                                    onClick={() => add()}
                                    icon={<PlusOutlined />}
                                  >
                                    添加
                                  </Button>
                                </Form.Item>
                              </Space>
                            )}
                          </Form.List>
                        </Col>
                        <Col offset={1} span={23}>
                          <Form.List name={[i, 'wrongAns']}>
                            {(fields, { add, remove }, { errors }) => (
                              <Space size="small">
                                <Form.Item label="错误答案"></Form.Item>
                                {fields.map((field, index) => {
                                  return (
                                    <Form.Item noStyle key={field.key}>
                                      <Form.Item name={[field?.name, 'id']} hidden>
                                        <Input></Input>
                                      </Form.Item>
                                      <Form.Item name={[field?.name, 'sceneQuestion']}>
                                        <Input
                                          placeholder=""
                                          addonAfter={
                                            fields.length > 0 ? (
                                              <MinusCircleOutlined
                                                className="dynamic-delete-button"
                                                onClick={() => remove(field.name)}
                                              />
                                            ) : null
                                          }
                                        />
                                      </Form.Item>
                                    </Form.Item>
                                  );
                                })}

                                <Form.Item>
                                  <Button
                                    type="dashed"
                                    onClick={() => add()}
                                    icon={<PlusOutlined />}
                                  >
                                    添加
                                  </Button>
                                </Form.Item>
                              </Space>
                            )}
                          </Form.List>
                        </Col>
                      </Row>
                    )}

                    <Divider></Divider>
                  </div>
                );
              });
            }}
          </Form.List>
        </Form>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjMoniFangzhenjiaoxueEditJxnr;
