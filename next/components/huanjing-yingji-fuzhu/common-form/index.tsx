import { PlusOutlined } from '@ant-design/icons';
import {
  Button,
  Col,
  DatePicker,
  Divider,
  Form,
  FormInstance,
  Input,
  InputRef,
  Modal,
  Row,
  Select,
  Space,
  message
} from 'antd';
import { useTypsFeatures } from '../yingji-jiance-budian-fangan/hooks';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { saveEventFeatureApi, saveEventTypeApi, saveSgApi } from '@api/sjbg';

export interface formRefMethods {
  createForm?: FormInstance;
  [key: string]: any;
}
const EventCommonForm = (props: any) => {
  const { tableRef, getQuery, formRef, onCreateFinish, createFormAddApi = saveSgApi } = props;
  const [query, setQuery] = useState({});

  useEffect(() => {
    getQuery(query);
  }, [query]);
  const [modalOpen, setModalOpen] = useState(false);
  const [createForm] = Form.useForm();
  const closeModal = () => {
    createForm?.resetFields();
    setModalOpen(false);
  };
  const [accidentTypes, accidentFeatures, getAccidentTypeAndFeature]: any = useTypsFeatures();
  const onFinish = (vals: any) => {
    setQuery(vals);
  };

  const typeInputRef = useRef<InputRef>(null);
  const [type, setType] = useState('');
  const onTypeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setType(event.target.value);
  };

  const addType = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    e.preventDefault();
    saveEventTypeApi({
      name: type
    }).then(({ data, message: msg }: any) => {
      getAccidentTypeAndFeature();
      setType('');
      message.success(msg);
    });
  };

  const featureInputRef = useRef<InputRef>(null);
  const [feature, setFeature] = useState('');
  const onFeatureChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFeature(event.target.value);
  };
  const addFeature = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    e.preventDefault();
    saveEventFeatureApi({
      name: feature
    }).then(({ data, message: msg }: any) => {
      getAccidentTypeAndFeature();
      setFeature('');
      message.success(msg);
    });
  };

  const createFormOnFinish = (vals: any) => {
    createFormAddApi(vals).then((res: any) => {
      message.success(res?.message);
      tableRef?.current?.getDataSource();
      closeModal();
      onCreateFinish && onCreateFinish();
    });
  };

  useImperativeHandle(
    formRef,
    (): formRefMethods => ({
      setModalOpen,
      createForm
    })
  );

  return (
    <>
      <Form className="mb-4" onFinish={onFinish}>
        <Row gutter={[10, 0]}>
          <Col flex={1}>
            <Form.Item name="name" label="事故名称">
              <Input></Input>
            </Form.Item>
          </Col>
          <Col flex={1}>
            <Form.Item name="typeId" label="事故类型">
              <Select
                fieldNames={{
                  label: 'name',
                  value: 'id'
                }}
                options={accidentTypes}
                style={{ width: '100%' }}
                placeholder="请选择事故类型"
              ></Select>
            </Form.Item>
          </Col>
          <Col flex={1}>
            <Form.Item name="featuresId" label="事故特征">
              <Select
                fieldNames={{
                  label: 'name',
                  value: 'id'
                }}
                options={accidentFeatures}
                style={{ width: '100%' }}
                placeholder="请选择事故特征"
              ></Select>
            </Form.Item>
          </Col>
          <Col>
            <Form.Item>
              <Space>
                <Button htmlType="submit" type="primary">
                  查询
                </Button>
                <Button htmlType="reset">重置</Button>
                <Button onClick={() => setModalOpen(true)}>新增事故</Button>
              </Space>
            </Form.Item>
          </Col>
        </Row>
      </Form>

      <Modal
        title="新增事件"
        open={modalOpen}
        onCancel={() => closeModal()}
        onOk={createForm?.submit}
      >
        <Form
          form={createForm}
          labelCol={{ span: 4 }}
          validateMessages={{
            required: '${label} 是必填字段'
          }}
          onFinish={createFormOnFinish}
        >
          <Form.Item name="id" hidden>
            <Input></Input>
          </Form.Item>
          <Form.Item label="事故名称" name="name" rules={[{ required: true }]}>
            <Input></Input>
          </Form.Item>
          <Form.Item label="事故类型" name="typeId" rules={[{ required: true }]}>
            <Select
              fieldNames={{
                label: 'name',
                value: 'id'
              }}
              options={accidentTypes}
              dropdownRender={(menu) => {
                return (
                  <>
                    {menu}
                    <Divider style={{ margin: '8px 0' }} />
                    <Space style={{ padding: '0 8px 4px' }}>
                      <Input
                        placeholder="请输入新增事故类型"
                        ref={typeInputRef}
                        value={type}
                        onChange={onTypeChange}
                      />
                      <Button type="text" icon={<PlusOutlined />} onClick={addType}>
                        新增
                      </Button>
                    </Space>
                  </>
                );
              }}
            ></Select>
          </Form.Item>
          <Form.Item label="事故特征" name="featuresId" rules={[{ required: true }]}>
            <Select
              fieldNames={{
                label: 'name',
                value: 'id'
              }}
              options={accidentFeatures}
              dropdownRender={(menu) => {
                return (
                  <>
                    {menu}
                    <Divider style={{ margin: '8px 0' }} />
                    <Space style={{ padding: '0 8px 4px' }}>
                      <Input
                        placeholder=""
                        ref={featureInputRef}
                        value={feature}
                        onChange={onFeatureChange}
                      />
                      <Button type="text" icon={<PlusOutlined />} onClick={addFeature}>
                        新增
                      </Button>
                    </Space>
                  </>
                );
              }}
            ></Select>
          </Form.Item>
          <Form.Item label="事故时间" name="eventTime" rules={[{ required: true }]}>
            <DatePicker></DatePicker>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default EventCommonForm;
