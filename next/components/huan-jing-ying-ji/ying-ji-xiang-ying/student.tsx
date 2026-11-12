import { useEffect, useState, useRef, useContext, useMemo, memo } from 'react';
import style from './student.module.scss';
import Typed from 'typed.js';
import {
  Space,
  Button,
  Image,
  message,
  Progress,
  Form,
  Radio,
  Row,
  Col,
  Card,
  Divider,
  RadioChangeEvent,
  Checkbox,
  Input,
  Popconfirm,
  Badge
} from 'antd';
import mockData from '@tools/mockData';
import { nanoid } from 'nanoid';
import getConfig from 'next/config';
import { getOrginGrouppostApi, getProcessApi } from '@api/hjyjxybhsc';
import { useIntercept } from '@hooks/useIntercept';
import { GlobalContext } from '@context/global';
import { cloneDeep, has, isArray, isEmpty, last, values } from 'lodash';
import StyleLayoutCard from '@components/common/style-layout-card';
import Title from '@components/common/title';
import { CheckboxChangeEvent } from 'antd/es/checkbox';
import { useNavigate } from 'react-router-dom';

const FjcjYjxycxbhStudent = (props) => {
  const { state } = useContext(GlobalContext);
  const fileBaseUrl = state.appInfo.properties.fileBaseUrl;
  const [currentStep, setCurrentStep] = useState(0);

  const { params }: any = useIntercept(
    ['courseId', 'eventId'],
    '错误！请先选择课程！即将跳转至课程选择~',
    '/hjyjxyscjx/yjxybhgl/kcqjsz'
  );
  const { id: userId, isTeacher } = state?.userInfo;

  const navigate = useNavigate();
  const finish = () => {
    navigate('/hjyjxyscjx/yjxybhgl/kcqjsz');
  };
  //  课程信息
  const [courseData, setCourseData] = useState<any>({});
  // 当前显示的数据
  const [currentData, setCurrentData] = useState<any>({});

  const [form] = Form.useForm();
  const onFinish = (vals: any) => {
    const request = vals?.data?.map(({ dutyId, tache, tacheId, titleId, titleType, answers }) => {
      return getProcessApi({
        userIdentity: 'student',
        userId,
        courseId: params?.courseId,
        eventId: params?.eventId,
        tache,
        tacheId,
        dutyId,
        titleId,
        titleType,
        answers: isArray(answers) ? answers : [answers],
        courseGroupId: courseData?.courseGroupId
      });
    });

    Promise.all(request).then((res) => {
      getProcess({
        userIdentity: 'student',
        userId,
        courseId: params?.courseId,
        eventId: params?.eventId,
        tache: currentStep,
        courseGroupId: courseData?.courseGroupId
      })
        .then((data) => {
          if (data?.status === false && currentStep > 0) {
            return setCurrentStep((pre) => pre - 1);
          }
          setCurrentData(() => {
            return {
              ...data,
              tip: '正在进行',
              taches: data?.dutys
            };
          });
          const initValue = data?.dutys?.map(({ dutyId, taches }) => {
            const tachess = (last(taches) as any) || null;
            return {
              dutyId,
              tache: tachess?.tache,
              tacheId: tachess?.tacheId,
              titleId: tachess?.title?.titleId,
              titleType: tachess?.title?.titleType,
              answers: transformAnswers(tachess?.title?.titleType, tachess?.answers)
            };
          });
          form?.setFieldsValue({
            data: initValue
          });
        })
        .catch((err) => {
          if (currentStep > 0) {
            setCurrentStep((pre) => pre - 1);
          }
        });
    });
  };

  const getCourse = (data: any) => {
    getOrginGrouppostApi(data).then(({ data }) => {
      setCourseData(data);
      setCurrentData({
        tip: '消息提示',
        title: ` 你被分配到${data?.groupName},负责${data?.dutys
          ?.map(({ dutyContent }) => dutyContent)
          ?.join('; ')}
        `,
        dutys: data?.dutys,
        fileUrl: data?.loadImg,
        courseGroupId: data?.courseGroupId
      });
    });
  };

  useEffect(() => {
    if (isEmpty(params)) return;

    getCourse({
      userIdentity: 'student',
      userId,
      courseId: params?.courseId,
      eventId: params?.eventId
    });
  }, [params]);

  const titleRef = useRef(null);

  useEffect(() => {
    // console.log(currentData);
    if (!currentData?.title) return;
    const typed = new Typed(titleRef?.current, {
      strings: [currentData?.title],
      typeSpeed: 50,
      showCursor: false
    });

    return () => {
      typed.destroy();
    };
  }, [currentData]);

  const getProcess = async (body: any) => {
    return await getProcessApi(body).then(({ data }) => {
      return Promise.resolve(data);
    });
  };
  const next = async () => {
    setCurrentStep((pre) => pre + 1);
  };

  const transformAnswers = (type: string, answer: any) => {
    switch (type) {
      case 'select':
        return answer;

      default:
        return last(answer);
    }
  };
  useEffect(() => {
    if (currentStep == 0) return;

    getProcess({
      userIdentity: 'student',
      userId,
      courseId: params?.courseId,
      eventId: params?.eventId,
      tache: currentStep,
      courseGroupId: courseData?.courseGroupId
    })
      .then((data) => {
        if (data?.status === false) {
          message.warning('请等待！');
          return setCurrentStep((pre) => pre - 1);
        }
        setCurrentData(() => {
          return {
            ...data,
            tip: '正在进行',
            taches: data?.dutys
          };
        });
        const initValue = data?.dutys?.map(({ dutyId, taches }) => {
          const tachess = (last(taches) as any) || null;
          return {
            dutyId,
            tache: tachess?.tache,
            tacheId: tachess?.tacheId,
            titleId: tachess?.title?.titleId,
            titleType: tachess?.title?.titleType,
            answers: transformAnswers(tachess?.title?.titleType, tachess?.answers)
          };
        });
        form?.setFieldsValue({
          data: initValue
        });
      })
      .catch((err) => {
        console.log(err);
        setCurrentStep((pre) => pre - 1);
      });
  }, [currentStep]);

  return (
    <div className="w-full h-full overflow-hidden">
      <StyleLayoutCard
        title={currentData?.tip + ' :'}
        showClose={false}
        footer={null}
        className={`${style['card']}`}
        titleExpandRight={
          <div className="flex flex-1 justify-end">
            {currentData?.taches?.every(
              ({ taches }) => (last(taches) as any)?.tacheName === '结束'
            ) ? (
              <Popconfirm
                title="确认结束吗？"
                description=""
                onConfirm={finish}
                okText="结束"
                cancelText="取消"
              >
                <Button type="primary">结束</Button>
              </Popconfirm>
            ) : (
              <Button type="primary" onClick={next}>
                下一步
              </Button>
            )}
          </div>
        }
      >
        <div className="flex w-full">
          {currentData?.fileUrl ? (
            <div className={`w-[17.5rem] flex-none`}>
              <Image
                width="100%"
                src={fileBaseUrl + currentData?.fileUrl}
                alt={currentData?.title}
              ></Image>
            </div>
          ) : null}

          {currentData?.title ? (
            <div className="ml-4 indent-8 flex-1 flex flex-col">
              <h3 ref={titleRef} className="text-base indent-4"></h3>
            </div>
          ) : null}

          <Form
            className={`w-full ${currentData?.taches ? 'block' : 'hidden'}`}
            layout="vertical"
            labelWrap={true}
            form={form}
            onFinish={onFinish}
          >
            <Form.List name="data">
              {(fields) => {
                return currentData?.taches?.map(
                  ({ dutyContent, dutyId, taches }: any, i: number) => {
                    if (isEmpty(taches)) return <></>;
                    const { title, tacheName, question, answers, tache, tacheId } = last(
                      taches
                    ) as any;

                    return (
                      <div key={dutyId}>
                        <Title title={`${dutyContent} —— ${tacheName}`}></Title>
                        <>
                          <Form.Item name={[i, 'dutyId']} hidden>
                            <Input></Input>
                          </Form.Item>
                          <Form.Item name={[i, 'tache']} hidden>
                            <Input></Input>
                          </Form.Item>
                          <Form.Item name={[i, 'tacheId']} hidden>
                            <Input></Input>
                          </Form.Item>
                          <Form.Item name={[i, 'titleId']} hidden>
                            <Input></Input>
                          </Form.Item>
                          <Form.Item name={[i, 'titleType']} hidden>
                            <Input></Input>
                          </Form.Item>

                          {question ? (
                            <Form.Item
                              name={[i, 'answers']}
                              rules={
                                [
                                  {
                                    required: true,
                                    message: '请选择答案'
                                  },
                                  title?.titleType === 'sort'
                                    ? {
                                        len: question?.length,
                                        type: 'array',
                                        message: '答案不完整！'
                                      }
                                    : null
                                ]?.filter((item) => item) as any
                              }
                              label={title?.sceneTitle}
                            >
                              <RenderOptions
                                title={title}
                                question={question}
                                answers={answers}
                              ></RenderOptions>
                            </Form.Item>
                          ) : null}

                          {!isEmpty(answers) && title?.parse ? (
                            <Form.Item>
                              <p className="text-[var(--theme-color)]">解析: {title?.parse}</p>
                            </Form.Item>
                          ) : null}
                        </>
                      </div>
                    );
                  }
                );
              }}
            </Form.List>

            <Row
              justify="end"
              className={` ${
                currentData?.taches &&
                currentData?.taches?.some(({ taches }) => has(last(taches), 'question')) &&
                currentData?.taches?.every(({ taches }) => isEmpty((last(taches) as any)?.answers))
                  ? 'flex'
                  : 'hidden'
              }`}
            >
              <Button onClick={form.submit}>确认答案</Button>
            </Row>
          </Form>
        </div>
      </StyleLayoutCard>
    </div>
  );
};

const RenderOptions = ({ title, question, onChange, value, answers }: any) => {
  const transformQuestion = cloneDeep(question)?.map((item: any, i) => {
    let index = answers?.findIndex((j: number) => j === item?.questionId);
    return {
      ...item,
      sort: index > -1 ? index + 1 : null
    };
  });
  const [sortQuestion, setSortQuestion] = useState(transformQuestion);

  const sortTitleOnchange = (e: any) => {
    // console.log(e, sortQuestion);
    const list = [...sortQuestion];
    list.forEach((item) => {
      item.sort = null;
    });
    setSortQuestion((pre) => list);
    e?.forEach((qid: number, i: number) => {
      const target = list.find(({ questionId }) => questionId === qid);
      target.sort = i + 1;
    });
    setSortQuestion(list);

    onChange(e);
  };
  switch (title?.titleType) {
    case 'sort':
      return (
        <Checkbox.Group onChange={sortTitleOnchange}>
          <Space direction="vertical">
            {sortQuestion?.map(({ questionId, sceneQuestion, sort }) => {
              return (
                <Badge count={sort} size="small" key={questionId}>
                  <Checkbox value={questionId}>{sceneQuestion}</Checkbox>
                </Badge>
              );
            })}
          </Space>
        </Checkbox.Group>
      );
    case 'radio':
      return (
        <Radio.Group size="small" value={value} onChange={onChange}>
          <Space direction="vertical">
            {question?.map(({ questionId, sceneQuestion, status }) => {
              return (
                <Radio value={questionId} key={questionId}>
                  {sceneQuestion}
                </Radio>
              );
            })}
          </Space>
        </Radio.Group>
      );

    case 'select':
      return (
        <Checkbox.Group value={value} onChange={onChange}>
          <Space direction="vertical">
            {question?.map(({ questionId, sceneQuestion }) => {
              return (
                <Checkbox key={questionId} value={questionId}>
                  {sceneQuestion}
                </Checkbox>
              );
            })}
          </Space>
        </Checkbox.Group>
      );
  }
};
export default FjcjYjxycxbhStudent;
