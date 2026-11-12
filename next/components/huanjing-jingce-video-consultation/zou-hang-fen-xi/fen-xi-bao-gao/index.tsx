import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { javadownloadFileApi } from '@api/public';
import {
  deleteReportApi,
  getReportDetailsApi,
  getReportListApi,
  saveReportApi
} from '@api/video-consultation';

import { FileUpload, ResFile } from '@components/common/file-upload';
import { transformFilesList } from '@components/common/file-upload/hooks';
import StyleLayoutCard from '@components/common/style-layout-card';
import { useGetSearchParams } from '@hooks/routerHooks';
import {
  Button,
  Card,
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
  Upload,
  message
} from 'antd';
import dayjs from 'dayjs';
import JsFileDownloader from 'js-file-downloader';
import { isEmpty, last } from 'lodash';
import { nanoid } from 'nanoid';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

const { TextArea } = Input;

interface ItemProps {
  id: string;
  name: string;
}
interface NavItemProps {
  title: string;
  list?: ItemProps[];

  currentId: string;
  children?: any;
  onClick?: (item: ItemProps) => void;
}
const NavItem = ({ title, list, children, currentId, onClick }: NavItemProps) => {
  return (
    <div>
      <h3 className="mb-2 mt-3">{title}</h3>
      <Space direction="vertical">
        {list?.map((item) => {
          return (
            <Button
              className="w-[250px] flex-1"
              key={item?.id}
              type={currentId === item?.id ? 'primary' : 'default'}
              onClick={() => onClick(item)}
            >
              {item?.name}
            </Button>
          );
        })}
        {children}
      </Space>
    </div>
  );
};
const FjcjZouhangFxbaogao = (props) => {
  const { eventId, eventName } = useGetSearchParams((params) => {
    return {
      ...params,
      eventId: Number(params?.eventId)
    };
  });

  const [preFileList, setPreFileList] = useState<ResFile[]>([]);

  const [fileList, setFileList] = useState<ResFile[]>([]);

  const updateFiles = (files: ResFile[]) => {
    setFileList(files);
  };

  const updateReportList = (callback?: (a: any) => any) => {
    getReportListApi({
      eventId
    }).then(({ data }) => {
      setzjbaogaolist(data);

      if (!isEmpty(data)) {
        callback && callback(data);
      }
    });
  };
  useEffect(() => {
    updateReportList((data) => {
      navItemOnClick({
        id: data[0]?.id
      });
    });
  }, []);

  const [currentBaogao, setCurrentBaogao] = useState<any>({});

  const navItemOnClick = (data: any) => {
    getReportDetailsApi({
      reportId: data?.id,
      eventId
    }).then(({ data }) => {
      setCurrentBaogao({
        ...data?.shipReport,
        time: data?.shipReport?.time ? dayjs(data?.shipReport?.time) : null
      });

      setPreFileList(transformFilesList(data?.imgList));
    });
  };
  const navigate = useNavigate();

  useEffect(() => {
    form?.resetFields();
    form?.setFieldsValue(currentBaogao);
  }, [currentBaogao]);
  const [form] = Form.useForm();

  const createZjBaogao = () => {
    form?.resetFields();
    setPreFileList([]);
    setCurrentBaogao({
      name: `${eventName}-总结报告`,
      number: zjbaogaolist?.length + 1
    });
  };

  const saveReport = (vals: any) => {
    saveReportApi({
      shipReport: {
        ...vals,
        eventId
      },
      fileIdList: fileList?.map(({ res }) => res?.id)
    }).then(({ message: msg }: any) => {
      message?.success(msg);
      updateReportList((data) => {
        navItemOnClick({
          id: currentBaogao?.id || (last(data) as any)?.id
        });
      });
    });
  };
  const deleteReport = () => {
    deleteReportApi({
      data: {
        reportId: currentBaogao?.id
      }
    }).then(({ message: msg }: any) => {
      message?.success(msg);
      setCurrentBaogao(null);
      setPreFileList([]);

      form?.resetFields();
      updateReportList((data) => {
        if (isEmpty(data)) return;
        navItemOnClick({
          id: data[0]?.id || zjbaogaolist[0]?.id
        });
      });
    });
  };

  const exportReport = () => {
    javadownloadFileApi({
      url: '/fuJianCanJiao/d-admin/monitoring/exportShipReport',
      params: {
        eventId,
        reportId: currentBaogao?.id
      },
      filename: `${dayjs(currentBaogao?.time)?.format('YYYY-MM-DD HH:mm:ss')}-${
        currentBaogao?.name
      }-第${currentBaogao?.number}期.docx`
    });
  };
  const [zjbaogaolist, setzjbaogaolist] = useState<any>([]);

  const [accidentlevel, setaccidentlevel] = useState([
    {
      label: 'I级',
      value: 1
    },
    {
      label: 'II级',
      value: 2
    },
    {
      label: 'III级',
      value: 3
    },
    {
      label: 'IV级',
      value: 4
    }
  ]);

  const [receiveunit, setreceiveunit] = useState([
    {
      label: '省环保厅',
      value: 1
    },
    {
      label: '市环保局',
      value: 2
    },
    {
      label: '区环保局',
      value: 3
    },
    {
      label: '企业安环部门负责人',
      value: 4
    },
    {
      label: '企业负责人',
      value: 5
    }
  ]);

  return (
    <div className="antd-stylize max-h-full overflow-hidden p-2 pl-4 pr-4 h-full">
      <StyleLayoutCard
        title={eventName}
        footer={null}
        showClose={false}
        className="h-full"
        titleExpandRight={
          <Row justify="end" className="flex-1">
            <Col>
              <Space>
                {currentBaogao?.id ? <Button onClick={exportReport}>导出</Button> : null}

                <Button type="primary" onClick={form?.submit}>
                  保存
                </Button>

                <Button onClick={() => navigate(-1)}>返回事件列表</Button>
                {currentBaogao?.id ? <Button onClick={deleteReport}>删除</Button> : null}
              </Space>
            </Col>
          </Row>
        }
      >
        <Row wrap={false} className="h-full">
          <Col flex="0 1 250px">
            <div>
              <h2 className="text-lg mb-2">报告列表</h2>
              <NavItem
                title="应急监测总结报告"
                list={zjbaogaolist}
                currentId={currentBaogao?.reportId}
                onClick={(data) => navItemOnClick(data)}
              >
                <Button className="w-full" icon={<PlusOutlined />} onClick={createZjBaogao}>
                  新增报告
                </Button>
              </NavItem>
            </div>
          </Col>
          <Col>
            <Divider type="vertical" className="h-full" />
          </Col>
          <Col flex="auto">
            <Form
              form={form}
              onFinish={saveReport}
              labelWrap={true}
              labelCol={{
                span: 2
              }}
            >
              <Form.Item name="id" hidden>
                <Input></Input>
              </Form.Item>
              <Row>
                <Col span={6}>
                  <Form.Item
                    label="本次监测时间"
                    name="time"
                    labelCol={{
                      span: 8
                    }}
                    wrapperCol={{
                      span: 10
                    }}
                  >
                    <DatePicker></DatePicker>
                  </Form.Item>
                </Col>
                <Col span={5}>
                  <Form.Item
                    label="监测期数"
                    name="number"
                    labelCol={{
                      span: 7
                    }}
                    wrapperCol={{
                      span: 10
                    }}
                  >
                    <Input disabled></Input>
                  </Form.Item>
                </Col>
                <Col span={13}>
                  <Form.Item
                    label="监测报告名称"
                    name="name"
                    labelCol={{
                      span: 4
                    }}
                    wrapperCol={{
                      span: 20
                    }}
                  >
                    <Input disabled></Input>
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item label="事件基本情况" name="base">
                <TextArea
                  placeholder="××年××月××日××时××分左右，××接到群众反映，××。根据×××的调查结果，事件起因系××，所倾倒危险废物呈××状，是××，主要成分有××等（概述事情起因和主要污染物的成分、性状）。
                  （一）初步应急处置
                  ××月××日××时，按照应急处置方案要求，×××关闭了××河××至××段全部电站及水坝……（概述各阶段的主要处置工作，下同）。
                  （二）污染团转移泄流
                  ××月××日，根据监测结果，应急指挥部决定对事发地下游××km的××电站实施放流作业，××。
                  （三）××电站稀释放流
                  ××月××日××时，应急指挥部组织挖掘机在××电站坝后××km修建临时坝，××。
                  （四）××电站稀释放流
                  ××月××日××时至××月××日××时，××电站及其坝后临时拦截坝按照应急处置方案实施稀释放流作业，××。
                  （五）××电站开闸泄流
                  ××月××日××时，××电站下游××km的××电站开始放水泄流，××。"
                  autoSize={{ minRows: 3, maxRows: 5 }}
                />
              </Form.Item>
              <Form.Item label="监测工作情况" name="word">
                <TextArea
                  placeholder="××月××日至××月××日期间，应急监测组主要开展了5个阶段的应急监测，第一时间掌握污染事态，密切跟踪污染团的变化情况，为应急决策和处置提供了有力的技术支撑，各阶段主要监测数据及图表见附件。应急监测期间，应急监测组共制定监测方案××期，出动监测人员××人次，布设监测断面××个，采集样品××个，出具监测数据××个（首段概述监测工作总体情况）。
                  （一）初期污染事态应急监测
                  2018年1月17日××时××分，×××启动××级应急响应，组建应急监测组于××月××日××时到达事件现场，制定应急监测方案并开展第1次应急监测，××（与前文的应急处置阶段一一对应，概述监测工作主要内容、得出的监测结论、提出的工作建议，下同）。
                  （二）污染团泄流应急监测
                  ××月××日，××电站开始放流作业，为密切跟踪污染团的迁移速度和降解趋势，××。
                  （三）××电站稀释放流应急监测
                  ××月××日，为准确掌握××电站稀释放流作业的处置效果，进一步跟踪污染团在××至××河段的迁移变化情况，××。
                  （四）××电站稀释放流应急监测
                  ××月××日，为准确掌握××电站稀释放流作业的处置效果，进一步跟踪污染团在××至××河段的迁移变化情况，××。
                  （五）全线放流应急监测
                  ××月××日，为持续跟踪全线放流后××河水质变化，确保下游××水库入库水质达标，××。"
                  autoSize={{ minRows: 3, maxRows: 5 }}
                />
              </Form.Item>

              <Form.Item label="经验及不足" name="suggest">
                <TextArea
                  placeholder="本次××河水污染事件应急响应，应急监测组积极动员、服从指挥，全力配合应急处置工作，密切跟踪污染事态变化，为应急决策和处置提供了有力的技术支撑，但在监测工作中仍遇到一些困难，暴露出××等方面存在的不足。
                  （一）经验做法
                  总结该次应急监测过程中值得肯定、推广和发扬，对今后应急监测工作开展有启发作用和借鉴意义的亮点和经验。
                  （二）困难和不足
                  总结该次应急监测过程中在组织管理、监测能力、应急装备、后勤保障等方面暴露出的问题，找准导致问题的关键所在。
                  （三）有关工作建议
                  与困难和不足一一对应，提出能够推动落实、行之有效的工作改进建议和措施。"
                  autoSize={{ minRows: 3, maxRows: 5 }}
                />
              </Form.Item>

              <Form.Item label="附件">
                <FileUpload
                  model="consultationFolder"
                  showCustomFileList={true}
                  showUploadList={false}
                  prefiles={preFileList}
                  customFileListProps={{
                    className: 'w-max mt-2'
                  }}
                  filesOnChange={updateFiles}
                ></FileUpload>
              </Form.Item>
            </Form>
          </Col>
        </Row>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjZouhangFxbaogao;
