import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Select } from 'antd';
import { Button, Descriptions, Radio, Checkbox } from '@components/common/controls';
import {
  getMonitoringSubstancesSmell,
  getMonitoringSubstancesColour,
  getChemical
} from '@api/yjzk';

const { TextArea } = Input;

const PaiCha = ({
  onFlowSorting,
  form,
  setForm,
  situation,
  setSituation,
  type,
  setType,
  showPollutant,
  setShowPollutant
}) => {
  const [formData] = Form.useForm();

  const onFinish = (value) => {
    setForm(value);
    onFlowSorting(3);
  };

  useEffect(() => {
    formData.setFieldsValue(form);
  }, [form]);

  const situationItems = [
    { id: 1, name: '污染物已知、污染源已知' },
    { id: 2, name: '污染物已知、污染源未知' },
    { id: 3, name: '污染源已知、污染物未知' },
    { id: 4, name: '污染源、污染物未知' }
  ];

  const typeItems = [
    { id: 1, name: '固定污染源' },
    { id: 2, name: '流动污染源' }
  ];

  const onSituation = (e) => {
    setSituation(e.target.value);
    if (e.target.value == 2 || e.target.value == 4) setType(undefined);
    if (e.target.value == 1 || e.target.value == 3) setType(1);
    setShowPollutant(false);
  };

  const onType = (e) => {
    setType(e.target.value);
    setShowPollutant(false);
  };

  const onInspect = () => {
    setShowPollutant(true);
  };

  const [pollutant, setPollutant] = useState();
  const getPollutant = async () => {
    const res = await getChemical({});
    setPollutant(
      res?.data?.list?.map((item) => {
        return { label: item?.name, value: item.id };
      })
    );
  };

  const onPollutant1 = (value) => {
    setForm({
      ...form,
      pollutant1: value
    });
  };

  const onPollutant2 = async () => {
    const res = await getChemical({ id: form?.pollutant1 });
    const data = res?.data?.list[0];
    setForm({
      ...form,
      pollutant2: `CAS号：${data?.casNo}；\nEINECS号：${data?.ecNo}；\n中文别名：${data?.synonyms}；\n英文名称：${data?.nameEn}；\n分子式：${data?.mf}；\n分子量：${data?.mw}；\n外观与性状：${data?.form}；\n物理状态：${data?.physicalState}；\n颜色：${data?.color}；\n气味：${data?.odour}；\npH值：${data?.ph}；\n熔点：${data?.meltingPoint}；\n沸点：${data?.boilingPoint}；\n相对密度：${data?.relativeDensity}；\n相对蒸汽密度：${data?.relativeVapourDensity}；\n饱和蒸汽压：${data?.vapourPressure}；\n临界温度(C)：${data?.criticalTemp}；\n临界压力(MPa)：${data?.criticalPressure}；\nLogP：${data?.logp}；\n闪点(C)：${data?.flashPoint}；\n引燃温度(c)：${data?.autoignitionTemp}；\n燃烧热(kJ/mol)：${data?.combustionHeat}；\n爆炸下限(%)：${data?.lel}；\n爆炸上限(%)：${data?.uel}；\n溶解性：${data?.solubility}；\n风险物质的最大存在量：${data?.maxQuantity}；\n风险物质的临界量：${data?.thresholdQuantity}；\n风险物质的最大存在量与临界值的比值：${data?.quantityRatio}；\n半致死浓度(mg/m3)：${data?.Ic50}；\n立即威胁生命和健康浓度(mg/m3)：${data?.idlh}；\n职业接触限值-最高容许浓度(mg/m3)：${data?.oelMac}；\n职业接触限值-短时间接触容许浓度(mg/m3)：${data?.oelPcStel}；\n职业接触限值-时间加权平均容许浓度(mg/m3)v：${data?.oelPcTwa}；\n职业接触限值-临界不良健康效应(mg/m3)：${data?.oelCahe}；\n嗅阈值(ppm)：${data?.odorThreshold}；\n厂界大气污染物无组织排放限值：${data?.fugitiveEmissionLimit}；\n最大增量反应活性MIR：${data?.mir}；\n危险性分类：${data?.hazardclass}；\n致癌物类别IARC：${data?.iarc}；\n英文别名：${data?.synonymsEn}；\nPAC-1(mg/m3)：${data?.pac1}；\nPAC-2(mg/m3)：${data?.pac2}；\nPAC-3(mg/m3)：${data?.pac3}；\n臭气强度公式类型：${data?.odorIntensityType}；\nk常数：${data?.constantK}；\na常数：${data?.constantA}； `
    });
  };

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

  useEffect(() => {
    getSmell();
    getColr();
    getPollutant();
  }, []);

  const situationList = [
    {
      label: '污染调查情况',
      content: (
        <Radio stylize={true} items={situationItems} value={situation} onChange={onSituation} />
      )
    }
  ];

  const typeList = [
    {
      label: situation == 1 || situation == 3 ? '污染源类别' : '判断污染源为',
      content: <Radio stylize={true} items={typeItems} value={type} onChange={onType} />
    }
  ];

  const checkList = [
    {
      label: '排查方式',
      content: (
        <Form.Item name="check1" style={{ marginBottom: 0 }}>
          <Select
            allowClear={true}
            style={{ width: 500 }}
            options={[
              { label: '人工排查', value: '人工排查' },
              { label: '技术溯源', value: '技术溯源' }
            ]}
          />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '技术方法',
      content: (
        <Form.Item name="check2" style={{ marginBottom: 0 }}>
          <Select
            mode="multiple"
            allowClear={true}
            style={{ width: 500 }}
            options={[
              { label: '仪器探查', value: '仪器探查' },
              { label: '水质监测', value: '水质监测' },
              { label: '烟雾试验', value: '烟雾试验' },
              { label: '染色试验', value: '染色试验' },
              { label: '泵站运行', value: '泵站运行' },
              { label: '其他', value: '其他' }
            ]}
          />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '污染源研判',
      content: (
        <Form.Item name="check3" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={3} />
        </Form.Item>
      ),
      span: 2
    }
  ];

  //  固定源调查情况
  const fixList = [
    {
      label: '(一) 固定源的位置、面积规模',
      content: (
        <Form.Item name="fix1" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(二) 生产设备、工艺流程',
      content: (
        <Form.Item name="fix2" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(三) 原辅材料、产品',
      content: (
        <Form.Item name="fix2" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(四) 污染源样品采集和鉴定情况',
      content: (
        <Form.Item name="fix4" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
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
        <Form.Item name="move1" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(二) 运输物品来源、生产/使用单位',
      content: (
        <Form.Item name="move2" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
        </Form.Item>
      ),
      span: 1
    },
    {
      label: '(三) 污染源样品采集和鉴定情况',
      content: (
        <Form.Item name="move3" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={2} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  // 污染物调查情况
  const pollutantList = [
    {
      label: '污染物',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item name="pollutant1" style={{ marginBottom: 0 }}>
            <Select
              allowClear={true}
              style={{ width: 300 }}
              options={pollutant}
              onChange={onPollutant1}
              showSearch={true}
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </Form.Item>
          <Button stylize={true} type="primary" style={{ marginLeft: 16 }} onClick={onPollutant2}>
            查询
          </Button>
        </div>
      ),
      span: 1
    },
    {
      label: '污染物信息',
      content: (
        <Form.Item name="pollutant2" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={3} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  // 气味匹配
  const smellList = [
    {
      label: '气味',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item name="smell1" style={{ marginBottom: 0 }}>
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
        <Form.Item name="smell2" style={{ marginBottom: 0 }}>
          <TextArea style={{ width: 500 }} rows={3} />
        </Form.Item>
      ),
      span: 1
    }
  ];

  // 颜色匹配
  const colorList = [
    {
      label: '颜色',
      content: (
        <div style={{ display: 'flex' }}>
          <Form.Item name="color1" style={{ marginBottom: 0 }}>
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
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <Form.Item name="color2" style={{ marginBottom: 0, marginRight: 10 }}>
            <TextArea style={{ width: 500 }} rows={3} />
          </Form.Item>
          <Button stylize={true} type="primary" onClick={onInspect}>
            现场采样送检
          </Button>
        </div>
      ),
      span: 1
    }
  ];

  return (
    <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
      <div className={style['content']}>
        <div className={style['content-descriptions']}>
          <Descriptions
            labelStyle={{ width: 150 }}
            list={situationList}
            stylize={true}
            column={1}
          />
          {situation ? (
            <Fragment>
              {situation == 1 || situation == 3 ? (
                <Descriptions
                  labelStyle={{ width: 150 }}
                  list={typeList}
                  stylize={true}
                  column={1}
                />
              ) : null}
              {situation == 1 || situation == 2 ? (
                <Fragment>
                  <div style={{ margin: '10px 0' }}>污染物调查情况</div>
                  <Descriptions
                    labelStyle={{ width: 150 }}
                    list={pollutantList}
                    stylize={true}
                    column={1}
                  />
                </Fragment>
              ) : null}
              {situation == 2 || situation == 4 ? (
                <Fragment>
                  <div style={{ margin: '10px 0' }}>污染源调查情况</div>
                  <Descriptions
                    labelStyle={{ width: 150 }}
                    list={checkList}
                    stylize={true}
                    column={2}
                  />
                </Fragment>
              ) : null}
              {situation == 2 || situation == 4 ? (
                <Descriptions
                  labelStyle={{ width: 150 }}
                  list={typeList}
                  stylize={true}
                  column={1}
                />
              ) : null}
              {type ? (
                <Fragment>
                  {type == 1 ? (
                    <Fragment>
                      {situation == 1 || situation == 3 ? (
                        <div style={{ margin: '10px 0' }}>污染源调查情况</div>
                      ) : null}
                      <Descriptions
                        labelStyle={{ width: 150 }}
                        list={fixList}
                        stylize={true}
                        column={1}
                      />
                    </Fragment>
                  ) : (
                    <Fragment>
                      {situation == 1 || situation == 3 ? (
                        <div style={{ margin: '10px 0' }}>污染源调查情况</div>
                      ) : null}
                      <Descriptions
                        labelStyle={{ width: 150 }}
                        list={moveList}
                        stylize={true}
                        column={1}
                      />
                    </Fragment>
                  )}
                  {situation == 3 || situation == 4 ? (
                    <Fragment>
                      <div style={{ margin: '10px 0' }}>污染物调查情况</div>
                      <Descriptions
                        labelStyle={{ width: 150 }}
                        title="气味匹配"
                        list={smellList}
                        stylize={true}
                        column={1}
                      />
                      <Descriptions
                        labelStyle={{ width: 150 }}
                        title="颜色匹配"
                        list={colorList}
                        stylize={true}
                        column={1}
                      />
                      {showPollutant ? (
                        <Descriptions
                          labelStyle={{ width: 150 }}
                          list={pollutantList}
                          stylize={true}
                          column={1}
                        />
                      ) : null}
                    </Fragment>
                  ) : null}
                </Fragment>
              ) : null}
            </Fragment>
          ) : null}
        </div>
        <div className={style['content-btn']}>
          <Form.Item style={{ width: '100%' }}>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              htmlType="submit"
              type="primary"
            >
              确定
            </Button>
          </Form.Item>
        </div>
      </div>
    </Form>
  );
};

export default PaiCha;
