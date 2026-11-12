import StyleLayoutCard from '@components/common/style-layout-card';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  Radio,
  RadioChangeEvent,
  Row,
  Select,
  Space,
  message
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import style from './index.module.scss';
import { useGetSearchParams } from '@hooks/routerHooks';
import { getMonitorFrequencyApi, saveMonitorFrequencyApi } from '@api/yjjcbdfajsjjc';
const { TextArea } = Input;
const FjcjYinJiJianceJiancePinCi = (props) => {
  const ref = useRef<any>();
  const navigate = useNavigate();
  const { eventId } = useGetSearchParams(({ id }) => {
    return {
      eventId: Number(id)
    };
  });
  const [stage, setStage] = useState(1);

  const stageOnChange = (e: RadioChangeEvent) => {
    setStage(e?.target?.value);
  };

  useEffect(() => {
    form?.resetFields();
    getMonitorFrequency(stage);
  }, [stage]);

  const next = () => {
    navigate(`/hjyjfz/yjjcbdfajsjjc/yjjcbdfa/bdfa/jiancexiangmu?id=${eventId}`);
  };

  const [form] = Form.useForm();

  const airenvir = Form.useWatch('air', form);
  const waterenvir = Form.useWatch('water', form);

  const getMonitorFrequency = (stage: number) => {
    getMonitorFrequencyApi({
      eventId,
      stage
    }).then(({ data }: any) => {
      form?.setFieldsValue(data);
    });
  };
  const onFinish = (vals: any) => {
    saveMonitorFrequencyApi({
      eventId,
      stage,
      ...vals
    }).then(({ message: msg }: any) => {
      message?.success(msg);
    });
  };
  return (
    <div className={`antd-stylize pb-4 px-4 overflow-hidden h-full`} ref={ref}>
      <StyleLayoutCard
        title="监测频次设置"
        footer={null}
        className="h-full w-[652px]"
        showClose={false}
      >
        <h2 className={`text-lg text-white mb-1 `}>事故阶段</h2>
        <Radio.Group className="mb-3" onChange={stageOnChange} value={stage}>
          <Radio value={1}>事故初期</Radio>
          <Radio value={2}>事故中期</Radio>
          <Radio value={3}>事故后期</Radio>
        </Radio.Group>

        <Form
          form={form}
          labelCol={{
            span: 2
          }}
          labelAlign="right"
          onFinish={onFinish}
        >
          <Form.Item name="id" hidden>
            <Input></Input>
          </Form.Item>
          <h2 className={`text-lg text-white mb-1`}>事故情况</h2>
          <Form.Item label="污染物类型及性质" name="nature">
            <TextArea placeholder="" autoSize={{ minRows: 3, maxRows: 5 }} />
          </Form.Item>
          <Form.Item label="现场污染处理情况" name="treatment">
            <TextArea placeholder="" autoSize={{ minRows: 3, maxRows: 5 }} />
          </Form.Item>
          <Form.Item label="周边敏感点情况" name="point">
            <TextArea placeholder="" autoSize={{ minRows: 3, maxRows: 5 }} />
          </Form.Item>

          <h2 className={`text-lg text-white mb-1`}>事故研判</h2>
          <Form.Item label="污染程度研判" name="degree">
            <TextArea placeholder="" autoSize={{ minRows: 3, maxRows: 5 }} />
          </Form.Item>
          <Form.Item label="事故态势研判" name="situation">
            <TextArea placeholder="" autoSize={{ minRows: 3, maxRows: 5 }} />
          </Form.Item>

          <h2 className={`text-lg text-white p-2 pl-0`}>监测环境对象</h2>

          <Row>
            <Col span={10}>
              <Form.Item
                label="大气环境"
                name="air"
                labelCol={{
                  span: 7
                }}
              >
                <Select
                  allowClear
                  options={[
                    { label: '监测', value: true },
                    { label: '不监测', value: false }
                  ]}
                ></Select>
              </Form.Item>
            </Col>
            <Col span={10} offset={1}>
              <Form.Item
                name="airFrequency"
                hidden={airenvir ? false : true}
                labelCol={{
                  span: 7
                }}
              >
                <Select
                  allowClear
                  options={[
                    { label: '1小时/次', value: '1' },
                    { label: '2小时/次', value: '2' },
                    { label: '1天/次', value: '3' }
                  ]}
                ></Select>
              </Form.Item>
            </Col>
          </Row>

          <Row>
            <Col span={10}>
              <Form.Item
                label="水环境"
                name="water"
                labelCol={{
                  span: 7
                }}
              >
                <Select
                  allowClear
                  options={[
                    { label: '监测', value: true },
                    { label: '不监测', value: false }
                  ]}
                ></Select>
              </Form.Item>
            </Col>
            <Col span={10} offset={1}>
              <Form.Item
                name="waterFrequency"
                hidden={waterenvir ? false : true}
                labelCol={{
                  span: 7
                }}
              >
                <Select
                  allowClear
                  options={[
                    { label: '1小时/次', value: '1' },
                    { label: '2小时/次', value: '2' },
                    { label: '1天/次', value: '3' }
                  ]}
                ></Select>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </StyleLayoutCard>
      <div
        className={`flex justify-end p-4 pointer-events-auto absolute top-[8px] right-0 ${style['control-bg']}`}
      >
        <Space>
          <Button onClick={() => navigate(-1)}>上一步</Button>
          <Button onClick={form?.submit}>保存</Button>
          <Button onClick={() => next()}>下一步</Button>
        </Space>
      </div>
    </div>
  );
};

export default FjcjYinJiJianceJiancePinCi;
