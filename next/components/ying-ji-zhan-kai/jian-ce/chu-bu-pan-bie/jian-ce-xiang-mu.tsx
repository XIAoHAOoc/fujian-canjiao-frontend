import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button, Descriptions, Radio, Transfer } from '@components/common/controls';
import { Select, Input, Form } from 'antd';
import { nanoid } from 'nanoid';
import {
  getMonitoringSubstances,
  getMonitoringSubstancesSmell,
  getMonitoringSubstancesColour
} from '@api/yjzk';

const { TextArea } = Input;

const JianCeXiangMu = ({
  onFlowSorting,
  form,
  setForm,
  inspect,
  setInspect,
  source,
  setSource,
  sense,
  setSense,
  targetKeys,
  settargetKeys,
  bsTargetKeys,
  setBsTargetKeys
}) => {
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(3);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  // 确认最终监测项目
  const setEnd = () => {
    setForm({
      ...form,
      end: `${targetKeys?.join('\n')}\n${bsTargetKeys?.join('\n')}`
    });
  };

  // 污染调查情况
  const onInspect = (e) => {
    setInspect(e.target.value);
  };
  const inspectRadioList = [
    {
    
      label: "污染调查情况",
      content: (
        <Radio
          stylize={true}
          items={[
            { id: 1, name: '污染物已知' },
            { id: 2, name: '已知污染源、污染物来知' },
            { id: 3, name: '污染源、污染物来知' }
          ]}
          onChange={onInspect}
          value={inspect}
        />
      )
    }
  ];

  // 污染源情况
  const onSource = (e) => {
    setSource(e.target.value);
  };
  const sourceRadioList = [
    {
      label: '污染源情况',
      content: (
        <Radio
          stylize={true}
          items={[
            { id: 1, name: '固定源' },
            { id: 2, name: '移动源' }
          ]}
          onChange={onSource}
          value={source}
        />
      )
    }
  ];

  // 现场感官情况
  const onSense = (e) => {
    setSense(e.target.value);
  };
  const senseRadioList = [
    {
      label: '现场感官情况',
      content: (
        <Radio
          stylize={true}
          items={[
            { id: 1, name: '有颜色' },
            { id: 2, name: '有气味' },
            { id: 3, name: '有颜色、有气味' },
            { id: 4, name: '无色无珠' }
          ]}
          onChange={onSense}
          value={sense}
        />
      )
    }
  ];

  //  固定源调查情况
  const fixList = [
    {
      label: '(一) 固定源的位置、面积规模',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写固定源的位置、面积规模' }]}
          name="fix1"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(二) 生产设备、工艺流程',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写生产设备、工艺流程' }]}
          name="fix2"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(三) 原辅材料、产品',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写原辅材料、产品' }]}
          name="fix2"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(四) 污染源样品采集和鉴定情况',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写污染源样品采集和鉴定情况' }]}
          name="fix4"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  //  移动源调查情况
  const moveList = [
    {
      label: '(一) 运输物品名称、数量',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写运输物品名称、数量' }]}
          name="move1"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(二) 运输物品来源、生产/使用单位',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写运输物品来源、生产/使用单位' }]}
          name="move2"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(三) 污染源样品采集和鉴定情况',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写污染源样品采集和鉴定情况' }]}
          name="move3"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={1} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  const [smell, setSmell] = useState();
  const getSmell = async () => {
    const res = await getMonitoringSubstancesSmell({});
    setSmell(
      res?.data?.list?.map((item) => {
        return { label: item?.characteristic, value: item.id };
      })
    );
  };

  const onSmell1 = (value) => {
    setForm({
      ...form,
      smell1: value
    });
  };

  const onSmell2 = async () => {
    const res = await getMonitoringSubstancesSmell({ id: form?.smell1 });
    setForm({
      ...form,
      smell2: res?.data?.list[0]?.conformingSubstance
    });
  };

  // 气味匹配
  const smellList = [
    {
      label: '气味',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item
            rules={[{ required: true, message: '请选择气味' }]}
            name="smell1"
            style={{ marginBottom: 0 }}
          >
            <Select
              allowClear={true}
              style={{ width: 300 }}
              options={smell}
              onChange={onSmell1}
              showSearch={true}
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </Form.Item>
          <Button stylize={true} type="primary" style={{ marginLeft: 16 }} onClick={onSmell2}>
            查询
          </Button>
        </div>
      ),
      span: 1
    },
    {
      label: '可能污染物',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写可能污染物' }]}
          name="smell2"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={3} />
        </Form.Item>
      ),
      span: 1
    }
  ];
  const [color, setColor] = useState();
  const getColr = async () => {
    const res = await getMonitoringSubstancesColour({});
    setColor(
      res?.data?.list?.map((item) => {
        return { label: item?.characteristic, value: item.id };
      })
    );
  };

  const onColor1 = (value) => {
    setForm({
      ...form,
      color1: value
    });
  };

  const onColor2 = async () => {
    const res = await getMonitoringSubstancesColour({ id: form?.color1 });
    setForm({
      ...form,
      color2: res?.data?.list[0]?.conformingSubstance
    });
  };

  // 颜色匹配
  const colorList = [
    {
      label: '颜色',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item
            rules={[{ required: true, message: '请选择颜色' }]}
            name="color1"
            style={{ marginBottom: 0 }}
          >
            <Select
              allowClear={true}
              style={{ width: 300 }}
              options={color}
              onChange={onColor1}
              showSearch={true}
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </Form.Item>
          <Button stylize={true} type="primary" style={{ marginLeft: 16 }} onClick={onColor2}>
            查询
          </Button>
        </div>
      ),
      span: 1
    },
    {
      label: '可能污染物',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请选择污染物' }]}
          name="color2"
          style={{ marginBottom: 0 }}
        >
          <TextArea style={{ width: 500 }} rows={3} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  useEffect(() => {
    getSmell();
    getColr();
  }, []);

  const TableColumns = [
    {
      dataIndex: 'pollutantName',
      title: '污染物'
    },
    {
      dataIndex: 'monitoringProject',
      title: '监测项目'
    }
  ];

  // 污染物监测项目
  const [dataSource, setdataSource] = useState([]);
  const onTransfer = (targetKeys) => {
    settargetKeys(targetKeys);
  };

  // 伴生污染物监测项目
  const [bsDataSource, setBsDataSource] = useState([]);
  const onBsTransfer = (targetKeys) => {
    setBsTargetKeys(targetKeys);
  };

  const getSubstances = async () => {
    const res = await getMonitoringSubstances({});
    const data = res?.data?.list?.map((item) => {
      return {
        ...item,
        key: `污染物：${item?.pollutantName}；监测项目：${item?.monitoringProject}；`
      };
    });
    setdataSource(data);
    setBsDataSource(data);
  };

  useEffect(() => {
    getSubstances();
  }, []);

  const bottomList = [
    {
      label: '污染物监测项目',
      content: (
        <Form.Item name="transfer" style={{ width: '100%', marginBottom: 0 }}>
          <Transfer
            titles={['待选列表', '已选列表']}
            stylize={true}
            dataSource={dataSource}
            targetKeys={targetKeys}
            onChange={onTransfer}
            leftColumns={TableColumns}
            rightColumns={TableColumns}
          />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '伴生污染物监测项目',
      content: (
        <Form.Item name="bsTransfer" style={{ width: '100%', marginBottom: 0 }}>
          <Transfer
            titles={['待选列表', '已选列表']}
            stylize={true}
            dataSource={bsDataSource}
            targetKeys={bsTargetKeys}
            onChange={onBsTransfer}
            leftColumns={TableColumns}
            rightColumns={TableColumns}
          />
        </Form.Item>
      ),
      span: 1
    },
    {
      content: (
        <Button stylize={true} type="primary" onClick={setEnd}>
          确定
        </Button>
      ),
      span: 2
    },
    {
      label: '最终监测项目',
      content: (
        <Form.Item
          rules={[{ required: true, message: '请填写最终监测项目' }]}
          name="end"
          style={{ width: '100%', marginBottom: 0 }}
        >
          <TextArea style={{ width: '100%' }} rows={5} />
        </Form.Item>
      ),
      span: 2
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <div style={{ display: 'flex' }}>
            <Descriptions
              labelStyle={{ width: 112 }}
              list={inspectRadioList}
              stylize={true}
              column={1}
            />
            {inspect == 2 ? (
              <Descriptions
                labelStyle={{ width: 112 }}
                list={sourceRadioList}
                stylize={true}
                column={1}
              />
            ) : null}
            {inspect == 3 ? (
              <Descriptions
                labelStyle={{ width: 112 }}
                list={senseRadioList}
                stylize={true}
                column={1}
              />
            ) : null}
          </div>
          {inspect == 3 && (sense == 2 || sense == 3) ? (
            <Descriptions title="气味匹配" list={smellList} stylize={true} column={2} />
          ) : null}
          {inspect == 3 && (sense == 1 || sense == 3) ? (
            <Descriptions title="颜色匹配" list={colorList} stylize={true} column={2} />
          ) : null}
          {(inspect == 2 && source == 1) || inspect == 3 ? (
            <Descriptions
              title="固定源调查情况"
              labelStyle={{ width: 280 }}
              list={fixList}
              stylize={true}
              column={2}
            />
          ) : null}
          {(inspect == 2 && source == 2) || inspect == 3 ? (
            <Descriptions
              title="移动源调查情况"
              labelStyle={{ width: 280 }}
              list={moveList}
              stylize={true}
              column={2}
            />
          ) : null}
          <Descriptions
            colon={false}
            layout="vertical"
            list={bottomList}
            stylize={true}
            column={2}
          />
        </div>
        <div className={style['content-btn']}>
          <Form.Item rules={[{ required: true, message: '请填写调查人员' }]}>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              htmlType="submit"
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

export default JianCeXiangMu;
