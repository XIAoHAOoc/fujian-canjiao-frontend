import { CloseOutlined } from '@ant-design/icons';
import StyleLayoutCard from '@components/common/style-layout-card';
import mockData from '@tools/mockData';
import { Button, Col, Divider, Form, Input, Row, Select, Space, Table } from 'antd';
import getConfig from 'next/config';
import Image from 'next/image';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import style from './index.module.scss';
const { TextArea } = Input;
const LayoutItem = ({ children, title, className }: any) => {
  return (
    <div className={className}>
      <h2 className="text-[var(--theme-color)] text-lg">{title}</h2>
      <div className="pl-7">{children}</div>
    </div>
  );
};
const FjcjXitongguanliYjsjlSz = (props) => {
  const navigate = useNavigate();
  const { publicRuntimeConfig } = getConfig();

  const [step, setStep] = useState(0);
  const need = (curstep) => {
    return curstep <= step;
  };
  const showNext = () => {
    setStep((pre) => pre + 1);
  };
  const [eventLevelDecisionColumns, setEventLevelDecisionColumns] = useState([
    {
      title: '序号',
      render: (_, record, i) => {
        return String(i + 1)?.padStart(2, '0');
      }
    },
    {
      title: '参与部门',
      dataIndex: 'department'
    },
    {
      title: '参与人',
      dataIndex: 'personnel'
    }
  ]);
  const [eventLevelDecisionData, setEventLevelDecisionData] = useState(
    mockData(4, (id, i, { Random }) => {
      return {
        id,
        department: Random.pick(['监管部门', '专家', '政府部门', '指挥部']),
        personnel: Random.cname()
      };
    })?.data
  );
  const [emergencyDisposalColumns, setEmergencyDisposalColumns] = useState([
    {
      title: '序号',
      render: (_, record, i) => {
        return String(i + 1)?.padStart(2, '0');
      }
    },
    {
      title: '处置单位',
      dataIndex: 'department'
    },
    {
      title: '负责人',
      dataIndex: 'personnel'
    }
  ]);
  const [emergencyDisposalData, setEmergencyDisposalData] = useState(
    mockData(4, (id, i, { Random }) => {
      return {
        id,
        department: '',
        personnel: Random.cname()
      };
    })?.data
  );
  const [showAcgroup, setShowAcGroup] = useState(false);
  const changeshowAcgroup = () => {
    setShowAcGroup((pre) => !pre);
  };
  return (
    <div className={`layout-style-container max-h-full overflow-hidden flex flex-col antd-stylize`}>
      <StyleLayoutCard header={false} footer={null} bodyClassName={`${style['container']}`}>
        <Form labelCol={{ span: 3 }}>
          <Row justify="center">
            <Col span={6}>
              <Form.Item label="事件名称" className="mb-0" labelCol={{ span: 5 }}>
                <Input></Input>
              </Form.Item>
            </Col>
          </Row>
          <Divider />

          <LayoutItem title="第一步：接报" className="mb-2">
            <div className="py-4">
              <Row gutter={[14, 0]}>
                <Col span={8}>
                  <Form.Item label="来源" className="mb-0">
                    <Input></Input>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item label="上报人" className="mb-0">
                    <Input></Input>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Button onClick={() => showNext()}>确定</Button>
                </Col>
              </Row>
            </div>
          </LayoutItem>

          {need(1) && (
            <LayoutItem title="第二步：信息核实" className="mb-2">
              <div className="py-4">
                <Row gutter={[14, 0]}>
                  <Col span={8}>
                    <Form.Item label="核实单位" className="mb-0">
                      <Input></Input>
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item label="负责人" className="mb-0">
                      <Input></Input>
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Button onClick={() => showNext()}>确定</Button>
                  </Col>
                </Row>
              </div>
            </LayoutItem>
          )}

          {need(2) && (
            <LayoutItem title="第三步：事件调查" className="mb-2">
              <div className="py-4">
                <Row gutter={[14, 0]}>
                  <Col span={8}>
                    <Form.Item label="调查部门" className="mb-0">
                      <Input></Input>
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item label="调查人" className="mb-0">
                      <Input></Input>
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Button onClick={() => showNext()}>确定</Button>
                  </Col>
                </Row>
              </div>
            </LayoutItem>
          )}

          {need(3) && (
            <Row gutter={[30, 0]} className="mb-2">
              <Col span={10}>
                <LayoutItem title="第四步：事件级别判定">
                  <div className="py-4">
                    <Table
                      size="small"
                      pagination={false}
                      columns={eventLevelDecisionColumns}
                      dataSource={eventLevelDecisionData}
                    ></Table>
                    <Row justify="end">
                      <Col>
                        <Button onClick={() => showNext()}>确定</Button>
                      </Col>
                    </Row>
                  </div>
                </LayoutItem>
              </Col>

              {need(4) && (
                <Col span={10}>
                  <LayoutItem title="第五步：应急处置">
                    <div className="py-4">
                      <Table
                        size="small"
                        pagination={false}
                        columns={emergencyDisposalColumns}
                        dataSource={emergencyDisposalData}
                      ></Table>
                      <Row justify="end">
                        <Col>
                          <Button onClick={() => showNext()}>确定</Button>
                        </Col>
                      </Row>
                    </div>
                  </LayoutItem>
                </Col>
              )}
            </Row>
          )}
          {need(5) && (
            <LayoutItem title="第六步：结束" className="">
              <div className="py-4">
                <Row gutter={[14, 0]}>
                  <Col span={8}>
                    <Form.Item label="终止单位" className="mb-0">
                      <Input></Input>
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item label="终止人" className="mb-0">
                      <Input></Input>
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Space size="large">
                      <Button htmlType="submit">保存</Button>
                      <Button onClick={() => changeshowAcgroup()}>组建交流群</Button>
                    </Space>
                  </Col>
                </Row>
              </div>
            </LayoutItem>
          )}
        </Form>
      </StyleLayoutCard>

      {showAcgroup && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto w-[584px] h-[544px] flex justify-center items-center">
          <CloseOutlined
            className="absolute  cursor-pointer right-8 top-6 text-lg text-[#999999]"
            onClick={changeshowAcgroup}
          />
          <img className="" alt="" src={`${publicRuntimeConfig.basePath}/流程管理/1.png`}></img>
        </div>
      )}
    </div>
  );
};
export default FjcjXitongguanliYjsjlSz;
