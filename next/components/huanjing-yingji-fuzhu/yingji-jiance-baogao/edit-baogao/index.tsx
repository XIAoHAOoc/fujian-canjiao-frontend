import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import {
  deleteReportApi,
  exportReportApi,
  getReportDetailsApi,
  getReportListApi,
  saveReportApi
} from '@api/yingji-jiance-baogao';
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
const FjcjYinJiJianceEditBaogao = (props) => {
  const { eventId, eventName } = useGetSearchParams((params) => {
    return {
      ...params,
      eventId: Number(params?.eventId)
    };
  });

  const updateReportList = (callback?: (a: any, b: any) => any) => {
    getReportListApi(eventId).then(({ data }) => {
      const yjbaogaolist =
        data
          ?.filter((item: any) => item?.reportType === '应急监测报告')
          ?.map(({ emergencyName, reportId }) => ({
            id: reportId,
            name: emergencyName
          })) || [];

      const zjbaogaolist =
        data
          ?.filter((item: any) => item?.reportType === '应急监测总结报告')
          ?.map(({ emergencyName, reportId }) => ({
            id: reportId,
            name: emergencyName
          })) || [];

      setYjbaogaolist(yjbaogaolist);

      setzjbaogaolist(zjbaogaolist);

      if (!isEmpty(yjbaogaolist) || !isEmpty(zjbaogaolist)) {
        callback && callback(yjbaogaolist, zjbaogaolist);
      }
    });
  };
  useEffect(() => {
    updateReportList((yjbaogaolist: any, zjbaogaolist: any) => {
      navItemOnClick({
        id: yjbaogaolist[0]?.id || zjbaogaolist[0]?.id
      });
    });
  }, []);

  const [currentBaogao, setCurrentBaogao] = useState<any>({});
  const [preFileList, setPreFileList] = useState<ResFile[]>([]);
  const [fileList, setFileList] = useState<ResFile[]>([]);
  const updateFiles = (files: ResFile[]) => {
    setFileList(files);
  };
  const navItemOnClick = (data: any) => {
    getReportDetailsApi({
      reportId: data?.id,
      eventId
    }).then(({ data }) => {
      setCurrentBaogao({
        ...data?.emergencyReport,
        emergencyTime: data?.emergencyReport?.emergencyTime
          ? dayjs(data?.emergencyReport?.emergencyTime)
          : null
      });
      setPreFileList(transformFilesList(data?.allFileList));
    });
  };
  const navigate = useNavigate();
  const toList = () => {
    navigate('/hjyjfz/yjjcbg/jcbg');
  };

  useEffect(() => {
    form?.resetFields();
    form?.setFieldsValue(currentBaogao);
  }, [currentBaogao]);
  const [yjbaogaolist, setYjbaogaolist] = useState<any>([]);
  const [form] = Form.useForm();

  const createBaogao = () => {
    form?.resetFields();
    setCurrentBaogao({
      emergencyName: `${eventName}-第${yjbaogaolist?.length + 1}期`,
      emergencyNumber: yjbaogaolist?.length + 1,
      reportType: '应急监测报告'
    });
  };

  const createZjBaogao = () => {
    form?.resetFields();
    setCurrentBaogao({
      emergencyName: `${eventName}-总结报告`,
      emergencyNumber: yjbaogaolist?.length,
      reportType: '应急监测总结报告'
    });
  };

  const saveReport = (vals: any) => {
    saveReportApi({
      emergencyReport: {
        ...vals,
        eventId
      },
      fileIdList: fileList?.map(({ res }) => res?.id)
    }).then(({ message: msg }: any) => {
      message?.success(msg);
      updateReportList((yjbaogaolist: any, zjbaogaolist: any) => {
        navItemOnClick({
          id:
            currentBaogao?.reportId ||
            (last(yjbaogaolist) as any)?.id ||
            (last(zjbaogaolist) as any)?.id
        });
      });
    });
  };
  const deleteReport = () => {
    deleteReportApi({
      reportId: currentBaogao?.reportId
    }).then(({ message: msg }: any) => {
      message?.success(msg);
      setCurrentBaogao(null);
      setPreFileList([]);
      form?.resetFields();
      updateReportList((yjbaogaolist: any, zjbaogaolist: any) => {
        navItemOnClick({
          id: yjbaogaolist[0]?.id || zjbaogaolist[0]?.id
        });
      });
    });
  };

  const exportReport = () => {
    exportReportApi(
      {
        reportId: currentBaogao?.reportId
      },
      {
        responseType: 'blob'
      }
    ).then((res: any) => {
      if (res?.size === 0) {
        return Promise.reject({
          message: '当前条件无数据~,请重新选择条件'
        });
      }
      const url = URL.createObjectURL(res);

      new JsFileDownloader({
        url,
        filename: `${currentBaogao?.emergencyName}.xls`,
        process: (event) => {
          if (!event.lengthComputable) return; // guard
          const downloadingPercentage = Math.floor((event.loaded / event.total) * 100);
          if (downloadingPercentage === 100) {
          }

          return undefined;
        }
      });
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
  const [open, setOpen] = useState(false);

  const openModal = () => {
    setOpen(true);
  };
  const onCancel = () => {
    setOpen(false);
    sbForm?.resetFields();
  };
  const [sbForm] = Form.useForm();
  const onOk = () => {
    message.success('上报成功');
    onCancel();
  };
  const onSbFromFinish = () => {
    onOk();
  };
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
                {currentBaogao?.reportId ? <Button onClick={exportReport}>导出</Button> : null}

                <Button type="primary" onClick={form?.submit}>
                  保存
                </Button>
                <Button onClick={openModal}>上报</Button>
                <Button onClick={() => toList()}>返回事件列表</Button>
                {currentBaogao?.reportId ? <Button onClick={deleteReport}>删除</Button> : null}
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
                title="应急监测报告"
                list={yjbaogaolist}
                currentId={currentBaogao?.reportId}
                onClick={(data) => navItemOnClick(data)}
              >
                <Button className="w-full" icon={<PlusOutlined />} onClick={createBaogao}>
                  新增报告
                </Button>
              </NavItem>
              <NavItem
                title="应急监测总结报告"
                list={zjbaogaolist}
                currentId={currentBaogao?.reportId}
                onClick={(data) => navItemOnClick(data)}
              >
                {zjbaogaolist?.length ? null : (
                  <Button className="w-full" icon={<PlusOutlined />} onClick={createZjBaogao}>
                    新增报告
                  </Button>
                )}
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
              <Form.Item name="reportId" hidden>
                <Input></Input>
              </Form.Item>
              <Row>
                <Col span={6}>
                  <Form.Item
                    label="本次监测时间"
                    name="emergencyTime"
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
                    name="emergencyNumber"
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
                    name="emergencyName"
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
              <Form.Item label="事件基本情况" name="eventDetails">
                <TextArea
                  placeholder="××河下游××至××段的全部水电站和水坝均已关闭，××电站至××沟坝之间构筑完成××道临时拦截坝。应急处置组按照工作方案于××日××时开始稀释放流作业，通过事发地下游××km电站内的清水和临时坝拦截的受污染水体按一定比例放流，逐级稀释降低污染团的浓度，截至目前稀释放流作业已持续××小时。"
                  autoSize={{ minRows: 3, maxRows: 5 }}
                />
              </Form.Item>
              <Form.Item label="监测工作情况" name="emergencyDetails">
                <TextArea
                  placeholder="2015年××月××日××时，应急监测组按照第××期监测方案完成了××期应急监测，继续监控稀释放流作业期间，××至××段的水质变化情况。本期应急监测在××至××约××km河段布设了××个断面，重点监控断面为××、××、××，主要监测项目为总磷，监测频次为××，监测点位表、监测点位图、监测数据表、监测趋势图等见附件。截至目前，应急监测组累计出动监测人员××人次，采集样品××个，报出应急监测数据××个。"
                  autoSize={{ minRows: 3, maxRows: 5 }}
                />
              </Form.Item>
              <Form.Item name="reportType" hidden>
                <Input></Input>
              </Form.Item>

              <Form.Item
                label={
                  currentBaogao?.reportType == '应急监测报告' ? '监测结论与建议' : '经验及不足'
                }
                name="emergencySuggest"
              >
                <TextArea
                  placeholder="本次应急监测按照《地表水环境质量标准》（GB 3838-2002）Ⅲ类标准评价。××月××日××时，监测数据表明，高浓度污染团正在通过××电站，该电站出水总磷浓度持续超标，最大浓度××mg/L，最大××倍。通过对××时至××时期间共××期的监测数据分析，推测高浓度污染团大致位于××至××之间，长度约××km，污染带前锋已抵达××附近，正以约××的速度向下迁移。从目前的污染团迁移降解趋势看，预计污染团抵达××水库时，总磷浓度将超过标准限值。建议××时停止××电站放流作业，同时关闭××、××电站，在××电站坝下修筑临时坝，准备下一梯度的稀释放流。 下一步，应急监测组将对××至××段加密监测，密切监控污染团浓度和位置，同时加强与应急处置作业的协同配合，第一时间调整下一应急处置作业期间的应急监测方案。"
                  autoSize={{ minRows: 3, maxRows: 5 }}
                />
              </Form.Item>

              <Form.Item label="附件">
                <FileUpload
                  model="emergencyReport"
                  prefiles={preFileList}
                  filesOnChange={updateFiles}
                ></FileUpload>
              </Form.Item>
            </Form>
          </Col>
        </Row>
      </StyleLayoutCard>

      <Modal title="报告发送" open={open} onCancel={onCancel} onOk={() => sbForm?.submit()}>
        <Form
          form={sbForm}
          onFinish={onSbFromFinish}
          labelCol={{
            span: 6
          }}
        >
          <Form.Item
            label="事故等级"
            name="level"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Radio.Group options={accidentlevel}></Radio.Group>
          </Form.Item>
          <Form.Item
            label="报告接收单位"
            name="receiveunit"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Select mode="multiple" options={receiveunit}></Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default FjcjYinJiJianceEditBaogao;
