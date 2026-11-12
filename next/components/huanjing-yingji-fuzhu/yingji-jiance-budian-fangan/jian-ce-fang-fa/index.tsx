import {
  Button,
  Card,
  Checkbox,
  Col,
  Divider,
  Form,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Tag,
  message
} from 'antd';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { ColumnsType } from 'antd/es/table/interface';
import { nanoid } from 'nanoid';
import { PlusOutlined } from '@ant-design/icons';
import StyleLayoutCard from '@components/common/style-layout-card';
import style from './index.module.scss';
import {
  getMoitorMethodsApi,
  getMoitorMethodsByProjectApi,
  saveMoitorMethodsApi,
  saveMoitorMethodsByProjectApi
} from '@api/yjjcbdfajsjjc';
import { useGetSearchParams } from '@hooks/routerHooks';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';

const { TextArea } = Input;
const FjcjYinJiJianceJianceFanfa = (props) => {
  const navigate = useNavigate();
  const { eventId } = useGetSearchParams(({ id }) => {
    return {
      eventId: Number(id)
    };
  });
  const [formRef] = Form.useForm();
  const [data, setData] = useState<any>([]);

  const excludes = ['operation', 'monitoringWay'];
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
    },
    {
      title: '操作',
      key: 'operation',
      render: (_, record: any) => {
        return <Button onClick={() => edit(record)}>修改</Button>;
      }
    }
  ];
  const getData = () => {
    getMoitorMethodsApi({
      eventId
    }).then(({ data }) => {
      setData(data);
    });
  };
  useEffect(() => {
    getData();
  }, []);

  const [jianceFanfaList, setJianceFanfaList] = useState<any>([]);

  const [methodName, setMethodName] = useState('');
  const onNameChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMethodName(event.target.value);
  };
  const addItem = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    saveMoitorMethodsByProjectApi({
      monitoringProject: modalData?.data?.monitoringProject,
      monitoringWay: methodName
    }).then((res: any) => {
      message.success(res?.message);
      getMethods(modalData?.data?.monitoringProject);
      setMethodName('');
    });
  };
  const getMethods = (monitoringProject: string) => {
    getMoitorMethodsByProjectApi({
      monitoringProject
    }).then(({ data }) => {
      setJianceFanfaList(() =>
        data?.map(({ id, monitoringWay }) => ({
          value: id,
          label: monitoringWay
        }))
      );
    });
  };
  const [modalData, setModalData] = useState({
    open: false,
    data: null
  });
  const edit = (data: any) => {
    setModalData({
      open: true,
      data: {
        ...data,
        monitoringType: !data?.monitoringType ? '大气环境监测' : '水环境监测'
      }
    });

    getMethods(data?.monitoringProject);
  };
  const reset = () => {
    formRef?.resetFields();
    setModalData({
      open: false,
      data: null
    });
  };
  const onFinish = (vals) => {
    saveMoitorMethodsApi({
      id: vals?.id,
      wayId: vals?.monitoringWay
    }).then((res: any) => {
      message.success(res?.message);
      getData();
      reset();
    });
  };

  const next = () => {
    navigate(`/hjyjfz/yjjcbdfajsjjc/yjjcbdfa/bdfa/generatejiancefangan?id=${eventId}`);
  };
  return (
    <div className={`antd-stylize pb-4 px-4 h-full overflow-hidden`}>
      <StyleLayoutCard title="监测方法列表" footer={null} showClose={false}>
        <Table
          dataSource={data}
          columns={columns}
          pagination={false}
          scroll={{ y: '31.25rem' }}
          rowKey={(record: any) => record?.id}
        ></Table>
      </StyleLayoutCard>
      <div
        className={`flex justify-end p-4 pointer-events-auto absolute top-[8px] right-0 ${style['control-bg']}`}
      >
        <Space>
          <Button onClick={() => navigate(-1)}>上一步</Button>
          <Button onClick={() => next()}>下一步</Button>
        </Space>
      </div>

      <Modal title="修改" open={modalData?.open} onOk={() => formRef?.submit()} onCancel={reset}>
        <Form
          form={formRef}
          onFinish={onFinish}
          labelCol={{
            span: 6
          }}
          initialValues={modalData?.data}
        >
          <Form.Item hidden name="id">
            <Input disabled></Input>
          </Form.Item>
          <Form.Item hidden name="projectId">
            <Input></Input>
          </Form.Item>
          {columns
            ?.filter((item: any) => !excludes?.includes(item?.key))
            ?.map((item: any) => {
              return (
                <Form.Item key={item?.dataIndex} label={item?.title} name={item?.dataIndex}>
                  <Input disabled></Input>
                </Form.Item>
              );
            })}
          <Form.Item label="监测方法" name="monitoringWay">
            <Select
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                ((option?.label as string) ?? '').toLowerCase().includes(input.toLowerCase())
              }
              dropdownRender={(menu) => (
                <>
                  {menu}
                  <Divider style={{ margin: '8px 0' }} />
                  <Space style={{ padding: '0 8px 4px' }}>
                    <Input onChange={onNameChange} value={methodName} />
                    <Button type="default" icon={<PlusOutlined />} onClick={addItem}>
                      新增方法
                    </Button>
                  </Space>
                </>
              )}
              options={jianceFanfaList}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default FjcjYinJiJianceJianceFanfa;
