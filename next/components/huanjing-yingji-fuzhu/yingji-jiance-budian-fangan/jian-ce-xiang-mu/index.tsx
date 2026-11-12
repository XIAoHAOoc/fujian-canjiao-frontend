import {
  Button,
  Card,
  Checkbox,
  Col,
  Form,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Tabs,
  TabsProps,
  Tag,
  message
} from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import TableTransfer, { DataType, TableTransferProps } from './TableTransfer';
import type { ColumnsType, TableRowSelection } from 'antd/es/table/interface';
import { nanoid } from 'nanoid';
import { isEmpty, keys, truncate } from 'lodash';
import style from './index.module.scss';
import StyleLayoutCard from '@components/common/style-layout-card';
import { useGetSearchParams } from '@hooks/routerHooks';
import Title from '@components/common/title';
import {
  getMoitorProjectApi,
  getMoitorSurveyApi,
  getPollutantApi,
  saveMoitorProjectApi
} from '@api/yjjcbdfajsjjc';
import { arabicToChinese } from '@tools/toLocalNum';
const { TextArea } = Input;
const FjcjYinJiJianceJianceXiangmu = (props) => {
  const ref = useRef<any>();
  const navigate = useNavigate();
  const { eventId } = useGetSearchParams(({ id }) => {
    return {
      eventId: Number(id)
    };
  });

  const updateForm = () => {
    Promise.all(
      monirtoringType?.map(({ value }) => {
        return getMoitorProjectApi({
          type: Number(value),
          eventId
        });
      })
    ).then((res) => {
      monirtoringType?.forEach(({ formItemName }, i) => {
        form?.setFieldsValue({
          [formItemName]: {
            eventId,
            detection: res?.[i]?.data?.item ? 1 : 0,
            isKnow: res?.[i]?.data?.item?.know ? 1 : 0,
            surveys: res?.[i]?.data?.surveys,
            mainItems: res?.[i]?.data?.mainItems,
            belongItems: res?.[i]?.data?.belongItems,
            itemId: res?.[i]?.data?.item?.id || null
          }
        });
        onpollutantChange(res?.[i]?.data?.mainItems || [], formItemName);

        oncompanionPollutantChange(res?.[i]?.data?.belongItems || [], formItemName);
      });
    });
  };

  useEffect(() => {
    if (!eventId) return;
    updateForm();
  }, [eventId]);
  const [resData, setResData] = useState<any>([]);
  const [monirtoringType, setMonirtoringType] = useState([
    { label: '大气环境监测', value: '0', formItemName: 'air' },
    { label: '水环境监测', value: '1', formItemName: 'water' }
  ]);
  const [isKnowList, setIsKnowList] = useState([
    { label: '已知', value: 1 },
    { label: '未知', value: 0 }
  ]);

  // 现场调查项
  const [surveyitemList, setSurveyitemList] = useState([]);

  // 污染物质列表
  const [pollutantData, setPollutantData] = useState<DataType[]>([]);
  useEffect(() => {
    getMoitorSurveyApi().then(({ data }) => {
      setSurveyitemList(
        data?.map(({ id, name }) => ({
          value: id,
          label: name
        })) || []
      );
    });

    getPollutantApi().then(({ data }) => {
      const res = data?.list?.map((item) => ({
        ...item,
        key: item?.id
      }));
      setPollutantData(res);
    });
  }, []);

  const [pollutantTargetKeys, setPollutantTargetKeys] = useState({
    air: [],
    water: []
  });
  const onpollutantChange = (nextTargetKeys: string[], target: string) => {
    setPollutantTargetKeys((pre) => {
      const n = { ...pre };
      n[target] = nextTargetKeys;
      return n;
    });
  };

  const [companionPollutantTargetKeys, setCompanionPollutantTargetKeys] = useState({
    air: [],
    water: []
  });
  const oncompanionPollutantChange = (nextTargetKeys: string[], target: string) => {
    setCompanionPollutantTargetKeys((pre) => {
      const n = { ...pre };
      n[target] = nextTargetKeys;
      return n;
    });
  };

  const next = () => {
    navigate(`/hjyjfz/yjjcbdfajsjjc/yjjcbdfa/bdfa/jiancefangfa?id=${eventId}`);
  };

  const TableColumns: ColumnsType<DataType> = [
    {
      dataIndex: 'name',
      title: '污染物'
    },
    {
      dataIndex: 'project',
      title: '监测项目'
    }
  ];

  const [form] = Form.useForm();
  const formAir = Form.useWatch('air', {
    form,
    preserve: true
  });
  const formWater = Form.useWatch('water', {
    form,
    preserve: true
  });
  const formVals = useMemo(() => {
    return {
      air: formAir,
      water: formWater
    };
  }, [formAir, formWater]);
  useEffect(() => {
    setResData((pre: any) => {
      if (Object.keys(formVals)?.every((item) => isEmpty(item))) return null;
      const targetKeys = keys(formVals)?.filter((key: string) => formVals?.[key]?.detection);
      return targetKeys?.map((key: string) => {
        return {
          moitoringType: {
            label: '监测类型',
            value: monirtoringType?.find(({ formItemName }) => formItemName === key)
          },
          isKnow: {
            label: '污染物是否已知',
            value: formVals?.[key]?.isKnow
          },
          surveys: {
            label: '现场调查项目',
            value: formVals?.[key]?.surveys?.map((id: number | string) =>
              surveyitemList?.find((item) => item?.value === id)
            )
          },
          pollutant: {
            label: '污染物监测项目',
            value: formVals?.[key]?.mainItems?.map((id: number | string) =>
              pollutantData?.find((item) => item?.key === id)
            )
          },
          companion: {
            label: '伴生污染物监测项目',
            value: formVals?.[key]?.belongItems?.map((id: number | string) =>
              pollutantData?.find((item) => item?.key === id)
            )
          }
        };
      });
    });
  }, [formVals]);

  const renderFormItem = ({ name, form }) => {
    return (
      <Form.Item name={name}>
        <Form.Item name={[name, 'itemId']} hidden>
          <Input></Input>
        </Form.Item>
        <Form.Item name={[name, 'eventId']} hidden initialValue={eventId}>
          <Input></Input>
        </Form.Item>
        <Form.Item name={[name, 'detection']} label="是否监测">
          <Radio.Group>
            <Radio value={1}>是</Radio>
            <Radio value={0}>否</Radio>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="污染物是否已知" name={[name, 'isKnow']}>
          <Radio.Group
            options={isKnowList}
            disabled={Form.useWatch([name, 'detection'], form) ? false : true}
          />
        </Form.Item>

        {Form.useWatch([name, 'isKnow'], form) == false ? (
          <Form.Item label="完成如下现场调查项" name={[name, 'surveys']} preserve={false}>
            <Checkbox.Group options={surveyitemList} />
          </Form.Item>
        ) : null}

        <Row className="w-full" gutter={[20, 0]}>
          <Col span={12}>
            <Title title="污染物监测项目"></Title>
            <Form.Item name={[name, 'mainItems']}>
              <TableTransfer
                disabled={Form.useWatch([name, 'detection'], form) ? false : true}
                className="h-full"
                dataSource={pollutantData}
                targetKeys={pollutantTargetKeys[name]}
                showSearch={true}
                onChange={(currentKeys) => onpollutantChange(currentKeys, name)}
                filterOption={(inputValue, item) =>
                  item.name!.indexOf(inputValue) !== -1 || item.project.indexOf(inputValue) !== -1
                }
                leftColumns={TableColumns}
                rightColumns={TableColumns}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Title title="伴生污染物监测项目"></Title>
            <Form.Item name={[name, 'belongItems']}>
              <TableTransfer
                disabled={Form.useWatch([name, 'detection'], form) ? false : true}
                dataSource={pollutantData}
                targetKeys={companionPollutantTargetKeys[name]}
                showSearch={true}
                onChange={(currentKeys) => oncompanionPollutantChange(currentKeys, name)}
                filterOption={(inputValue, item) =>
                  item.name!.indexOf(inputValue) !== -1 || item.project.indexOf(inputValue) !== -1
                }
                leftColumns={TableColumns}
                rightColumns={TableColumns}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form.Item>
    );
  };
  const items: TabsProps['items'] = [
    {
      key: '0',
      label: `大气环境监测`,
      children: renderFormItem({
        name: 'air',
        form
      })
    },
    {
      key: '1',
      label: `水环境监测`,
      children: renderFormItem({
        name: 'water',
        form
      })
    }
  ];

  const save = () => {
    const datas = form?.getFieldsValue();

    const requests = keys(datas)?.map((key, k) => {
      const vals = datas[key];
      const belongItems = vals?.belongItems;
      const item = {
        know: vals?.isKnow,
        id: vals?.itemId,
        eventId: vals?.eventId,
        monitoringType: Number(
          monirtoringType?.find(({ formItemName }) => formItemName === key)?.value
        )
      };
      const mainItems = vals?.mainItems;
      const surveys = vals?.surveys;

      return saveMoitorProjectApi({
        belongItems,
        eventId,
        item,
        mainItems,
        surveys
      });
    });
    Promise.all(requests)
      .then((res) => {
        message?.success('保存成功');
      })
      .catch((err) => {
        message?.success('保存失败');
      })
      .finally(() => {
        updateForm();
      });
  };
  return (
    <div className={`antd-stylize pb-4 px-4 h-full overflow-hidden`} ref={ref}>
      <StyleLayoutCard
        title="监测项目"
        footer={null}
        className="h-full w-[1242px]"
        showClose={false}
      >
        <Form form={form}>
          <Tabs items={items} defaultActiveKey="0"></Tabs>
        </Form>

        <div>
          <Title title="最终监测项目："></Title>
          <ul className="border rounded p-4">
            {resData?.map(({ moitoringType, companion, pollutant, surveys, isKnow }, i) => {
              return (
                <li className="mb-4 border-b border-dashed p-4  last:border-none last:mb-0 ">
                  <p>
                    <span>{arabicToChinese(i + 1)}、</span>
                    <span>{moitoringType?.value?.label} ：</span>
                  </p>
                  <ol className="ml-12 ">
                    <li className="list-disc mb-2">
                      <span>{isKnow?.label}：</span>
                      <span>{isKnow?.value ? '是' : '否'}</span>
                    </li>
                    <li className="list-disc mb-2">
                      <span>{surveys?.label} ：</span>
                      <span>{surveys?.value?.map(({ label }) => label + '、') || '无'}</span>
                    </li>
                    <li className="list-disc mb-2">
                      <span>{pollutant?.label} ：</span>
                      <ol className="ml-8">
                        {pollutant?.value?.map(({ name, project }) => (
                          <li className="list-decimal">
                            <span>{name} - </span>
                            <span>{project}</span>
                          </li>
                        )) || '无'}
                      </ol>
                    </li>
                    <li className="list-disc">
                      <span>{companion?.label} ：</span>
                      <ol className="ml-8">
                        {companion?.value?.map(({ name, project }) => (
                          <li className="list-decimal">
                            <span>{name} - </span>
                            <span>{project}</span>
                          </li>
                        )) || '无'}
                      </ol>
                    </li>
                  </ol>
                </li>
              );
            })}
          </ul>
        </div>
      </StyleLayoutCard>
      <div
        className={`flex justify-end p-4 pointer-events-auto absolute top-[8px] right-0 ${style['control-bg']}`}
      >
        <Space>
          <Button onClick={() => navigate(-1)}>上一步</Button>
          <Button onClick={save}>保存</Button>
          <Button onClick={() => next()}>下一步</Button>
        </Space>
      </div>
    </div>
  );
};

export default FjcjYinJiJianceJianceXiangmu;
