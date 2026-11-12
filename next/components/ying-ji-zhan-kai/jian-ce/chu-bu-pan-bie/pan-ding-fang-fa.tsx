import React, { useEffect, useState, useRef, Fragment, useMemo } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio, Transfer } from '@components/common/controls';
import { Select, Input, Form } from 'antd';
import { getMonitoringSubstancesWay, getMonitoringSubstancesSampling } from '@api/yjzk';

const { TextArea } = Input;

const PanDingFangFa = ({
  onFlowSorting,
  form,
  setForm,
  targetKeys,
  bsTargetKeys,
  pbTargetKeys,
  setPbTargetKeys,
  testability,
  setTestability
}) => {
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(4);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const onTestability = (e) => {
    setTestability(e.target.value);
  };

  // 判别方法
  const setEnd = () => {
    setForm({
      ...form,
      end: pbTargetKeys?.join('\n')
    });
  };

  const TableColumns = [
    {
      dataIndex: 'pollutantName',
      title: '污染物'
    },
    {
      dataIndex: 'monitoringProject',
      title: '监测项目'
    },
    {
      dataIndex: 'monitoringWay',
      title: '监测方法'
    }
  ];

  const [pbDataSource, setPbDataSource] = useState<any>();
  const getWay = async () => {
    const data = [];
    const item = targetKeys.concat(bsTargetKeys);
    for (let i = 0; i < item.length; i++) {
      const res = await getMonitoringSubstancesWay({
        monitoringProject: item[i]?.split('：')[2].split('；')[0]
      });
      data.push({
        ...res?.data?.list?.[0],
        key: item[i] + `监测方法：${res?.data?.list?.[0].monitoringWay}；`,
        pollutantName: item[i]?.split('：')[1].split('；')[0]
      });
    }
    setPbDataSource(data);
  };
  useEffect(() => {
    getWay();
  }, [targetKeys, bsTargetKeys]);

  const onPbTargetKeys = (targetKeys) => {
    setPbTargetKeys(targetKeys);
  };

  const pdList = [
    {
      label: '初步判别方法的确定',
      content: (
        <Form.Item name="pbTransfer" style={{ width: '100%', marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Transfer
              titles={['待选列表', '已选列表']}
              stylize={true}
              dataSource={pbDataSource}
              targetKeys={pbTargetKeys}
              onChange={onPbTargetKeys}
              leftColumns={TableColumns}
              rightColumns={TableColumns}
              width={600}
            />
            <Button style={{ marginLeft: 16 }} stylize={true} type="primary" onClick={setEnd}>
              确定
            </Button>
          </div>
        </Form.Item>
      )
    },
    {
      label: '判别方法',
      content: (
        <Form.Item
          name="end"
          style={{ width: '100%', marginBottom: 0 }}
          rules={[{ required: true, message: '请填写判别方法' }]}
        >
          <TextArea style={{ width: '100%' }} rows={5} />
        </Form.Item>
      )
    },
    {
      label: '判别方法现场可测性',
      content: (
        <Radio
          stylize={true}
          items={[
            { id: 1, name: '现场可测' },
            { id: 2, name: '现场不可测' }
          ]}
          onChange={onTestability}
          value={testability}
        />
      )
    }
  ];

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
  const resourceList = [
    {
      label: '物资',
      content: (
        <Form.Item
          name="resource"
          style={{ marginBottom: 0 }}
          rules={[{ required: true, message: '请选择物资' }]}
        >
          <Select allowClear={true} mode="multiple" style={{ width: 600 }} options={resource} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <Descriptions labelStyle={{ width: 160 }} list={pdList} stylize={true} column={1} />
          {testability == 1 ? (
            <Descriptions
              labelStyle={{ width: 160 }}
              title="领取现场物资"
              list={resourceList}
              stylize={true}
              column={1}
            />
          ) : null}
        </div>
        <div className={style['content-btn']}>
          <Form.Item>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              htmlType="submit"
              type="primary"
            >
              {testability == 1 ? '开始采样' : '采样送实验室分析'}
            </Button>
          </Form.Item>
        </div>
      </div>
    </Form>
  );
};

export default PanDingFangFa;
