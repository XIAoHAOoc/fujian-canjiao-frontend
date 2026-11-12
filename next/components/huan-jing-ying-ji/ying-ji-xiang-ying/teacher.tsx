import { getOpProcessApi, getOpTitleApi, getProcessApi } from '@api/hjyjxybhsc';
import StyleLayoutCard from '@components/common/style-layout-card';
import { GlobalContext } from '@context/global';
import { useIntercept } from '@hooks/useIntercept';
import { Button, Image, Modal, Popconfirm, Spin, Typography } from 'antd';
import { isEmpty } from 'lodash';
import { useContext, useEffect, useRef, useState } from 'react';
import Typed from 'typed.js';
import style from './teacher.module.scss';
import { useNavigate } from 'react-router-dom';
const { Title, Paragraph, Text, Link } = Typography;

const FjcjYjxycxbhTeacher = (props) => {
  const { state } = useContext(GlobalContext);
  const { id: userId, isTeacher } = state?.userInfo;
  const fileBaseUrl = state.appInfo.properties.fileBaseUrl;
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [data, setData] = useState<any>({});
  const { params }: any = useIntercept(
    ['courseId', 'eventId'],
    '错误！请先选择课程！即将跳转至课程选择~',
    '/hjyjxyscjx/yjxybhgl/kcqjsz'
  );
  const navigate = useNavigate();
  const finish = () => {
    navigate('/hjyjxyscjx/yjxybhgl/kcqjsz');
  };

  const [waitList, setWaitList] = useState<any>([]);

  const next = () => {
    setCurrentStep((pre) => pre + 1);
  };
  const getProcess = async (data: any) => {
    return await getProcessApi(data)
      .then(({ data }) => {
        setData(data);
      })
      .catch((err) => {
        if (currentStep > 0) {
          setCurrentStep((pre) => pre - 1);
        }
      });
  };
  const getOpProcess = async (data: any) => {
    getOpProcessApi(data, {
      meta: {
        msg: false
      }
    }).then(({ data, statusCode }: any) => {
      setWaitList(data);
      setOpen(statusCode !== 200 ? false : true);
    });
  };
  useEffect(() => {
    // const socker = new WebSocket(
    //   `ws://10.10.1.71:8119/fuJianCanJiao/webSocket/${userId}/${params?.courseId}`
    // );
    // socker.addEventListener('open', (e) => {
    //   // console.log(e, 111111);
    // });
    // socker.addEventListener('message', (e) => {
    //   // console.log(e, e?.data, 22222222);
    // });
  }, [params]);

  const timer = useRef<any>();
  const isTimer = (obj: any) => {
    return Object.prototype.toString.call(obj) === '[object Timer]';
  };
  useEffect(() => {
    if (isEmpty(params)) return;

    getProcess({
      userIdentity: 'teacher',
      userId,
      courseId: params?.courseId,
      eventId: params?.eventId,
      tache: currentStep
    });

    if (isTimer(timer?.current)) {
      clearInterval(timer?.current);
    }
    timer.current = setInterval(() => {
      getOpProcess({
        courseId: params?.courseId,
        tache: currentStep
      });
    }, 5000);
    return () => {
      clearInterval(timer?.current);
    };
  }, [params, currentStep]);

  const eventNameRef = useRef(null);

  useEffect(() => {
    if (!data?.eventName) return;
    const typed = new Typed(eventNameRef?.current, {
      strings: [data?.eventName],
      typeSpeed: 50,
      showCursor: false
    });

    return () => {
      typed.destroy();
    };
  }, [data]);

  const showTitle = (courseGroupId: string | number, groupName: string, status: boolean) => {
    if (!status) return;
    getOpTitleApi({
      courseGroupId,
      eventId: params?.eventId,
      tache: currentStep
    }).then((res) => {
      Modal.confirm({
        title: groupName + '- 当前题目：',
        icon: null,
        footer: null,
        closable: true,
        content: (
          <Typography>
            {res?.data?.map((item: any) => {
              return (
                <>
                  <Paragraph>{item}</Paragraph>
                </>
              );
            })}
          </Typography>
        )
      });
    });
  };
  return (
    <div className="w-full h-full relative">
      <StyleLayoutCard
        title={data?.title + ':'}
        titleExpandRight={
          <div className="flex flex-1 justify-end">
            {data?.tache === '结束' ? (
              <Popconfirm
                title="确认结束吗？"
                description=""
                onConfirm={finish}
                okText="结束"
                cancelText="取消"
              >
                <Button type="primary">{data?.tache}</Button>
              </Popconfirm>
            ) : (
              <Button type="primary" onClick={next}>
                {data?.tache}
              </Button>
            )}
          </div>
        }
        className={`${style['tika']}`}
        footer={null}
        showClose={false}
      >
        <div className="flex">
          {data?.fileUrl ? (
            <div className={`w-[17.5rem] flex-none`}>
              <Image width="100%" src={fileBaseUrl + data?.fileUrl} alt={data?.eventName}></Image>
            </div>
          ) : null}

          <div className="ml-4 indent-8">
            <h3 ref={eventNameRef} className="text-base"></h3>
          </div>
        </div>
      </StyleLayoutCard>

      <StyleLayoutCard
        open={open}
        title={
          <div className="flex items-center">
            等待中 <Spin size="small" className="ml-2"></Spin>
          </div>
        }
        showClose={false}
        className={`${style['wait-card']}`}
        footer={null}
        bodyClassName="pt-4"
      >
        <ul className="grid  grid-cols-4 gap-4">
          {waitList?.map(({ groupId, groupName, courseGroupId, totalNum, confirmNum, status }) => {
            return (
              <li
                key={groupId}
                className={`border p-2 rounded flex justify-between ${
                  !status ? style['wait-disabled'] : style['wait-active']
                }`}
                onClick={() => showTitle(courseGroupId, groupName, status)}
              >
                <p>{groupName}</p>
                <p>
                  <span>{confirmNum}</span>
                  <span>/</span>
                  <span>{totalNum}</span>
                </p>
              </li>
            );
          })}
        </ul>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjYjxycxbhTeacher;
