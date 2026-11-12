import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Checkbox } from '@components/common/controls';
import { Select, Input, Form, Upload } from 'antd';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import { getMonitoringSubstancesWay, getMonitoringSubstancesSampling } from '@api/yjzk';

const { TextArea } = Input;

const YangPinCaiJi = ({
  onFlowSorting,
  form,
  setForm,
  checked,
  setChecked,
  showList2,
  setShowList2,
  showList3,
  setShowList3
}) => {
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(3);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const checkbOptions = ['大气污染物采样', '水质采样'];

  const onChangeCheckedList = (list: string[]) => {
    setChecked(list);
  };

  const [project, setProject] = useState();
  const getProject = async () => {
    const res = await getMonitoringSubstancesWay({});
    setProject(
      res?.data?.list?.map((item) => {
        return { label: item?.monitoringProject, value: item.id };
      })
    );
  };
  useEffect(() => {
    getProject();
  }, []);

  const onProject = (value) => {
    setForm({
      ...form,
      monitoringProject: value
    });
  };

  const onShowList2 = async () => {
    const res = await getMonitoringSubstancesWay({ id: form?.monitoringProject });
    setForm({
      ...form,
      correspondingSamplingContainer: res?.data?.list[0]?.monitoringWay
    });
    setShowList2(true);
  };

  // 气味匹配
  const list1 = [
    {
      label: '监测项目',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item
            rules={[{ required: true, message: '请选择物资' }]}
            name="monitoringProject"
            style={{ marginBottom: 0 }}
          >
            <Select
              allowClear={true}
              style={{ width: 340 }}
              options={project}
              onChange={onProject}
            />
          </Form.Item>
          <Button stylize={true} type="primary" style={{ marginLeft: 16 }} onClick={onShowList2}>
            查询
          </Button>
        </div>
      ),
      span: 1
    },
    {
      label: '对应的采样容器',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请选择物资' }]}
          name="correspondingSamplingContainer"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={8} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  const onShowList3 = () => {
    setShowList3(true);
  };

  const [resource, setResource] = useState();
  const getResource = async () => {
    const res = await getMonitoringSubstancesSampling({});
    setResource(
      res?.data?.list?.map((item) => {
        return { label: `${item?.samplingContainer}（${item?.monitoringWay}）`, value: item.id };
      })
    );
  };
  useEffect(() => {
    getResource();
  }, []);
  const list2 = [
    {
      label: '物资选择',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item
            rules={[{ required: true, message: '请选择物资' }]}
            name="materialSelection"
            style={{ marginBottom: 0 }}
          >
            <Select allowClear={true} mode="multiple" style={{ width: 500 }} options={resource} />
          </Form.Item>
          <Button style={{ marginLeft: 16 }} stylize={true} type="primary" onClick={onShowList3}>
            开始采样
          </Button>
        </div>
      ),
      span: 1
    }
  ];

  const list3 = [
    {
      label: '记录采样数据',
      content: (
        <Checkbox
          stylize={true}
          options={checkbOptions}
          value={checked}
          onChange={onChangeCheckedList}
        />
      )
    }
  ];

  const [columns1, setColumns1] = useState([
    {
      title: '仪羅型号及编号',
      dataIndex: 'modelAndNumber'
    },
    {
      title: '样品绵号',
      dataIndex: 'sampleNumber'
    },
    {
      title: '采样时间',
      children: [
        {
          title: '开蛤时间',
          dataIndex: 'clamOpeningTime'
        },
        {
          title: '结束时间',
          dataIndex: 'endTime'
        },
        {
          title: '累积时间',
          dataIndex: 'accumulationTime'
        }
      ]
    },
    {
      title: '采样流品 (L/min)',
      children: [
        {
          title: '采样前',
          dataIndex: 'preSampling'
        },
        {
          title: '采样后',
          dataIndex: 'postSampling'
        }
      ]
    },
    {
      title: '采样平均流量(L/min)',
      dataIndex: 'averageSamplingFlowRate'
    },
    {
      title: '气家五参数',
      children: [
        {
          title: '气温(°C)',
          dataIndex: 'temperature'
        },
        {
          title: '气压(kPa)',
          dataIndex: 'pressure'
        },
        {
          title: '相对湿度(%)',
          dataIndex: 'relativeHumidity'
        },
        {
          title: '风速(m/s)',
          dataIndex: 'windSpeed'
        },
        {
          title: '主导风向',
          dataIndex: 'dominantWindDirection'
        }
      ]
    },
    {
      title: '累计实况体积(m2)',
      dataIndex: 'accumulatedActualVolume'
    },
    {
      title: '累计标准状态体积(m2)',
      dataIndex: 'accumulatedStandardVolume'
    }
  ]);
  const [dataSource1, setDataSource1] = useState();



  
  const table1 = [
    {
      label: <span style={{ color: "white" }}>采样日期</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写采样日期' }]}
          name="samplingDate"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}} />
        </Form.Item>
      ),
      span: 5
    },
    {
      label: <span style={{color: "white" }}>采样地点</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写采样地点' }]}
          name="samplingLocation"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },
    {
      label: <span style={{ color: "white" }}>经度</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写经度' }]}
          name="longitude"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>纬度</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写纬度' }]}
          name="latitude"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>天气状况</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写天气状况' }]}
          name="weatherCondition"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 5
    },
    {
      label: <span style={{ color: "white" }}>监测项目</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写监测项目' }]}
          name="monitoringProject"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 5
    },
    {
      label: <span style={{ color: "white" }}>表格</span>,
      content: (
        <div id="airtable" style={{ padding: '0',margin:'0',border: '1px solid #666',borderRadius: '4px' }}>         
              <PaginationTable
                containerClassName="antd-stylize"
                dataSource={dataSource1}
                extendColumns={columns1}
                rowSelection={null}
                toolbar={false}
              ></PaginationTable>             
        </div>
      ),
      span: 5
    },
    {
      label: <span style={{ color: "white" }}>采样期间点位周围环境图像</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请上传采样期间点位周围环境图像' }]}
          name="environmentalImagesDuringSampling"
          style={{ marginBottom: 0 }}
        >
          <Upload>
            <Button stylize={true}>上传</Button>
          </Upload>
        </Form.Item>
      ),
      span: 5
    },
    {
      label: <span style={{ color: "white" }}>采样人员</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写采样人' }]}
          name="sampler"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },
    {
      label: <span style={{ color: "white" }}>校对人员</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写校对人' }]}
          name="samplingStaff"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    },
    {
      label: <span style={{ color: "white" }}>审核人员</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写审核人' }]}
          name="auditor"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 2
    }
  ];

  const [columns2, setColumns2] = useState([
    {
      title: '绵号',
      dataIndex: 'codeName'
    },
    {
      title: '河流（湖库)名称',
      dataIndex: 'riverLakeName'
    },
    {
      title: '采样月日',
      dataIndex: 'samplingDate'
    },
    {
      title: '采样位置',
      children: [
        {
          title: '断面名称',
          dataIndex: 'samplingLocationCrossSectionName'
        },
        {
          title: '断面号',
          dataIndex: 'samplingLocationCrossSectionNumber'
        },
        {
          title: '垂线号',
          dataIndex: 'samplingLocationVerticalLineNumber'
        },
        {
          title: '点位号',
          dataIndex: 'samplingLocationSamplingPointNumber'
        },
        {
          title: '水深',
          dataIndex: 'samplingLocationWaterDepth'
        }
      ]
    },
    {
      title: '气象参数',
      children: [
        {
          title: '气温',
          dataIndex: 'meteorologicalParametersEmperature'
        },
        {
          title: '气压',
          dataIndex: 'meteorologicalParametersPressure'
        },
        {
          title: '风向',
          dataIndex: 'meteorologicalParametersWindDirection'
        },
        {
          title: '风速',
          dataIndex: 'meteorologicalParametersWindSpeed'
        },
        {
          title: '相对湿度',
          dataIndex: 'meteorologicalParametersRelativeHumidity'
        }
      ]
    },
    {
      title: '水文参数',
      children: [
        {
          title: '流速',
          dataIndex: 'hydrologicalParametersLowVelocity'
        },
        {
          title: '流显',
          dataIndex: 'hydrologicalParametersFlowVisibility'
        },
        {
          title: '水温',
          dataIndex: 'hydrologicalParametersWaterTemperature'
        }
      ]
    },
    {
      title: '环境敏感点信息',
      dataIndex: 'environmentallySensitivePointInformation'
    },
    {
      title: '样品感宫指标描述',
      dataIndex: 'sampleSensitivityIndexDescription'
    },
    {
      title: '监测项目',
      dataIndex: 'monitoringProject'
    },
    {
      title: '采样时间',
      dataIndex: 'samplingTime'
    },
    {
      title: '样品数品',
      dataIndex: 'sampleNumber'
    },
    {
      title: '空白及平行样信息',
      dataIndex: 'blankAndParallelSampleInformation'
    },
    {
      title: '备注',
      dataIndex: 'remarks'
    }
  ]);
  const [dataSource2, setDataSource2] = useState();

  const table2 = [
    {
      label: <span style={{ color: "white" }}>表格</span>,
      content: (
        <div id="wartertable" style={{ padding: '0',margin:'0',border: '1px solid #666',borderRadius: '4px' }}>
          <PaginationTable
            containerClassName="antd-stylize"
            dataSource={dataSource2}
            extendColumns={columns2}
            rowSelection={null}
            toolbar={false}
          ></PaginationTable>
        </div>
      ),
      span: 5
    },
    {
      label: <span style={{ color: "white" }}>采样人员</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写采样人员' }]}
          name="validator"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span: 1
    },    
    {
      label: <span style={{ color: "white" }}>校核人员</span>,
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写校核人员' }]}
          name="verificationStaff"
          style={{ marginBottom: 0 }}
        >
          <Input style={{width:'450px',border: '1px solid #666',borderRadius: '4px',}}/>
        </Form.Item>
      ),
      span:1
    },

  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <Descriptions
            title="确认采样容器"
            labelStyle={{ width: 130 }}
            list={list1}
            stylize={true}
            column={1}
          />
          {showList2 ? (
            <Descriptions
              labelStyle={{ width: 130 }}
              title="领取现场物资"
              list={list2}
              stylize={true}
              column={1}
            />
          ) : null}
          {showList3 ? (
            <Descriptions labelStyle={{ width: 130 }} list={list3} stylize={true} column={1} />
          ) : null}
          {checked.includes('大气污染物采样') ? (
            <Descriptions
              labelStyle={{ width: 150 }}
              title="大气污染物采样"
              bordered
              list={table1}
              stylize={true}
              column={5}
            />
          ) : null}
          {checked.includes('水质采样') ? (
            <Descriptions
              labelStyle={{ width: 150 }}
              title="水质采样"
              bordered
              list={table2}
              stylize={true}
              column={2}
            />
          ) : null}
        </div>
        <div className={style['content-btn']}>
          <Form.Item rules={[{ required: true, message: '请选择物资' }]}>
            <Button
              htmlType="submit"
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              type="primary"
            >
              下一步
            </Button>
          </Form.Item>
        </div>
      </div>
    </Form>
  );
};

export default YangPinCaiJi;
