import { Button, Form, Input, Space, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table/interface';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { getMoitorMethodsApi, getMoitorOptionApi, saveMoitorOptionApi } from '@api/yjjcbdfajsjjc';
import { FileUpload } from '@components/common/file-upload';
import StyleLayoutCard from '@components/common/style-layout-card';
import { useGetSearchParams } from '@hooks/routerHooks';
import getConfig from 'next/config';
import style from './index.module.scss';
import { transformFilesList } from '@components/common/file-upload/hooks';

const { TextArea } = Input;

const { publicRuntimeConfig } = getConfig();

const LayoutItem = ({ children, title }) => {
  return (
    <div>
      <h2 className="text-[var(--theme-color)] text-lg">{title}</h2>
      <div className="pl-7">{children}</div>
    </div>
  );
};

const FjcjYinJiJianceCreateFanan = (props) => {
  const navigate = useNavigate();
  const { eventId } = useGetSearchParams(({ id }) => {
    return {
      eventId: Number(id)
    };
  });
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState([]);
  const [preFileList, setPreFileList] = useState([]);

  const columns: ColumnsType = [
    {
      title: '监测对象',
      dataIndex: 'monitoringType',
      render: (_) => {
        return !_ ? '大气环境监测' : '水环境监测';
      }
    },
    {
      title: '监测污染物',
      dataIndex: 'pollutantName'
    },
    {
      title: '监测项目',
      dataIndex: 'monitoringProject'
    },
    {
      title: '监测方法',
      key: 'monitoringWay',
      dataIndex: 'monitoringWay'
    }
  ];
  const [data, setData] = useState<any>([]);

  const getOption = () => {
    getMoitorOptionApi({
      eventId
    }).then(({ data }) => {
      const { programs, programsImg } = data;
      form?.setFieldsValue({
        id: programs?.id,
        overview: programs?.overview,
        purpose: programs?.purpose,
        standards: programs?.standards,
        requirements: programs?.requirements
      });
      setPreFileList(transformFilesList(programsImg));
    });
  };
  const getData = () => {
    getMoitorMethodsApi({
      eventId
    }).then(({ data }) => {
      setData(data);
    });
  };
  useEffect(() => {
    getData();
    getOption();
  }, []);

  const close = () => {
    navigate('/hjyjfz/yjjcbdfajsjjc/yjjcbdfa');
  };

  const onFinish = (vals: any) => {
    const { id, overview, purpose, requirements, standards } = vals;
    saveMoitorOptionApi({
      programs: {
        eventId,
        id,
        overview,
        purpose,
        requirements,
        standards
      },
      fileIdList: fileList?.map(({ res }) => res?.id)
    }).then((res: any) => {
      message.success(res?.message);
      getOption();
    });
  };
  return (
    <div className={`antd-stylize  pb-4 px-4 h-full flex flex-col items-center overflow-hidden`}>
      <StyleLayoutCard
        title="20150902企业储罐泄漏事故监测方案"
        className="h-full w-[1214px]"
        footer={null}
        showClose={false}
      >
        <Form
          labelCol={{
            span: 3
          }}
          labelAlign="left"
          labelWrap={true}
          onFinish={onFinish}
          form={form}
        >
          <Form.Item hidden name="id">
            <Input></Input>
          </Form.Item>
          <LayoutItem title="一、概述：">
            <Form.Item label="（一）事故概况" name="overview">
              <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
            </Form.Item>
            <Form.Item label="（二）监测目的" name="purpose">
              <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
            </Form.Item>
          </LayoutItem>

          <LayoutItem title="二、监测内容">
            <Form.Item label="（一）点位布设图">
              <Space align="start">
                <FileUpload
                  prefiles={preFileList}
                  showUploadList={false}
                  customFileListProps={{
                    edit: true
                  }}
                  showCustomFileList={true}
                  model="monitoringDots"
                  listType="picture"
                  accept="image/png,image/jpeg,image/jpg"
                  filesOnChange={(files) => {
                    setFileList(files);
                  }}
                ></FileUpload>
              </Space>
            </Form.Item>
            <Form.Item label="（二）监测项目、方法、频次">
              <Table
                size="small"
                columns={columns}
                dataSource={data}
                pagination={false}
                rowKey={(record: any) => record?.id}
              ></Table>
            </Form.Item>
          </LayoutItem>

          <LayoutItem title="三、评价标准">
            <Form.Item label="评价标准" name="standards">
              <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
            </Form.Item>
          </LayoutItem>
          <LayoutItem title="四、监测数据及报告要求">
            <Form.Item label="监测数据及报告要求" name="requirements">
              <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
            </Form.Item>
          </LayoutItem>
        </Form>
      </StyleLayoutCard>
      <div
        className={`flex justify-end p-4 pointer-events-auto absolute top-[8px] right-0 ${style['control-bg']}`}
      >
        <Space>
          <Button onClick={() => navigate(-1)}>上一步</Button>
          <Button type="primary" onClick={form?.submit}>
            保存
          </Button>
          <Button onClick={() => close()}>关闭</Button>
        </Space>
      </div>
    </div>
  );
};

export default FjcjYinJiJianceCreateFanan;
