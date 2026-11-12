import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Form, Input, Select, Space, message } from 'antd';
import { Button, Descriptions, Transfer } from '@components/common/controls';
import antd from '@style/antd.module.css';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';

const { TextArea } = Input;

const PopUpBox = ({
  jdDataSource,
  jdTargetKeys,
  setShowPopUpBox,
  dataSource,
  setDataSource,
  setShowTable
}) => {
  const [formData] = Form.useForm();

  useEffect(() => {
    if (dataSource) {
      formData.setFieldsValue({
        dataSource
      });
    }
  }, [dataSource]);

  const onFinish = (value) => {
    setDataSource(value?.dataSource);
    setShowPopUpBox(false);
    setShowTable(true);
  };

  return (
    <div className={style['popUpBox']}>
      <div className={antd['antd-stylize']} style={{ height: '100%' }}>
        <Form onFinish={onFinish} form={formData} style={{ height: '100%' }}>
          <Form.List name="dataSource">
            {(fields) => {
              fields = jdDataSource?.map((item, i) => {
                return {
                  name: i,
                  key: i,
                  isListField: true,
                  fieldKey: i,
                  ...item
                };
              });
              return (
                <>
                  {fields?.map(({ key, name, ...restField }) => (
                    <Space key={key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                      <Form.Item
                        {...restField}
                        initialValue={key}
                        label="受污染物质"
                        name={[name, 'pollutant']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Input disabled />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        initialValue={jdTargetKeys?.includes(key) ? '危险废物' : '非危险废物'}
                        label="类别"
                        name={[name, 'type']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Input disabled />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        label="处置措施"
                        name={[name, 'measure']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Select
                          allowClear={true}
                          style={{ width: 200 }}
                          options={
                            jdTargetKeys?.includes(key)
                              ? [
                                  {
                                    label: '非焚烧处置技术-物化处理技术',
                                    value: '非焚烧处置技术-物化处理技术'
                                  },
                                  {
                                    label: '非焚烧处置技术-安全填埋处置技术',
                                    value: '非焚烧处置技术-安全填埋处置技术'
                                  },
                                  { label: '焚烧处置技术', value: '焚烧处置技术' },
                                  { label: '其他', value: '其他' }
                                ]
                              : [
                                  { label: '卫生填埋', value: '卫生填埋' },
                                  { label: '生活垃圾焚烧', value: '生活垃圾焚烧' },
                                  { label: '市政污水处理', value: '市政污水处理' },
                                  {
                                    label: '一般工业固体废物储存与处置场',
                                    value: '一般工业固体废物储存与处置场'
                                  },
                                  { label: '用于生产其他建筑材料', value: '用于生产其他建筑材料' },
                                  { label: '其他', value: '其他' }
                                ]
                          }
                        />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        label="处置后排放标准"
                        name={[name, 'standard']}
                        style={{ marginBottom: 10, marginRight: 10 }}
                      >
                        <Select
                          allowClear={true}
                          style={{ width: 200 }}
                          options={[
                            { label: '《污水综合排放标准》', value: '《污水综合排放标准》' },
                            {
                              label: '《危险废物焚烧污染控制标准》',
                              value: '《危险废物焚烧污染控制标准》'
                            },
                            {
                              label: '《危险废物填埋污染控制标准》',
                              value: '《危险废物填埋污染控制标准》'
                            },
                            { label: '其他', value: '其他' }
                          ]}
                        />
                      </Form.Item>
                    </Space>
                  ))}
                  <Form.Item>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <Button
                        stylize={true}
                        onClick={() => {
                          setShowPopUpBox(false);
                        }}
                        style={{ marginRight: 10 }}
                      >
                        取消
                      </Button>
                      <Button type="primary" htmlType="submit" stylize={true}>
                        生成
                      </Button>
                    </div>
                  </Form.Item>
                </>
              );
            }}
          </Form.List>
        </Form>
      </div>
    </div>
  );
};

const FeiWuChuZhi = ({
  onFlowSorting,
  pollutant,
  setPollutant,
  jdDataSource,
  setJdDataSource,
  jdTargetKeys,
  setJdTargetKeys
}) => {
  const onPollutant = (value) => {
    setPollutant(value);
  };

  const onJdDataSource = () => {
    setJdDataSource((pre) => {
      return pollutant?.map((item) => {
        return {
          key: item,
          title: item
        };
      });
    });
  };

  const onJdTargetKeys = (targetKeys) => {
    setJdTargetKeys(targetKeys);
  };

  const [showPopUpBox, setShowPopUpBox] = useState(false);
  const onAccomplish = () => {
    setShowPopUpBox(true);
  };

  const [columns, setColumns] = useState([
    {
      title: '污染物',
      dataIndex: 'pollutant'
    },
    {
      title: '类别',
      dataIndex: 'type'
    },
    {
      title: '处置措施',
      dataIndex: 'measure'
    },
    {
      title: '标准',
      dataIndex: 'standard'
    }
  ]);
  const [dataSource, setDataSource] = useState();
  const [showTable, setShowTable] = useState(false);

  const list = [
    {
      label: '污染物',
      content: (
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <Select
            mode="multiple"
            allowClear={true}
            style={{ width: 300 }}
            options={[
              { label: '受污染的土壤', value: '受污染的土壤' },
              { label: '沾染的覆盖材料', value: '沾染的覆盖材料' },
              { label: '污水', value: '污水' },
              { label: '受污染的底泥', value: '受污染的底泥' },
              { label: '其他', value: '其他' }
            ]}
            value={pollutant}
            onChange={onPollutant}
          />
          <Button style={{ marginLeft: 16 }} stylize={true} type="primary" onClick={onJdDataSource}>
            确定
          </Button>
        </div>
      )
    },
    {
      content: (
        <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: 16 }}>
          <Transfer
            titles={['经鉴定为危险废物', '经鉴定为非危险废物']}
            stylize={true}
            dataSource={jdDataSource}
            targetKeys={jdTargetKeys}
            onChange={onJdTargetKeys}
          />
          <Button style={{ marginLeft: 16 }} stylize={true} type="primary" onClick={onAccomplish}>
            保存
          </Button>
        </div>
      )
    },
    {
      content: showTable ? (
        <div style={{ width: '100%', marginTop: 16 }}>
          <Button style={{ marginLeft: 16 }} stylize={true} type="primary" onClick={onAccomplish}>
            编辑
          </Button>
          <PaginationTable
            containerClassName="antd-stylize"
            dataSource={dataSource}
            extendColumns={columns}
            rowSelection={null}
            toolbar={false}
            exclude={['operation', 'rownum']}
          ></PaginationTable>
        </div>
      ) : null
    }
  ];

  return (
    <div className={style['content']}>
      <div className={style['content-descriptions']}>
        <Descriptions list={list} stylize={true} column={1} />
        {showPopUpBox ? (
          <PopUpBox
            jdDataSource={jdDataSource}
            jdTargetKeys={jdTargetKeys}
            setShowPopUpBox={setShowPopUpBox}
            dataSource={dataSource}
            setDataSource={setDataSource}
            setShowTable={setShowTable}
          ></PopUpBox>
        ) : null}
      </div>
      <div className={style['content-btn']}>
        <Button
          style={{ marginTop: 16, marginLeft: 'auto' }}
          stylize={true}
          type="primary"
          popconfirm={{ title: `是否完成应急处置？` }}
          onClick={() => {
            onFlowSorting(0);
          }}
        >
          完成
        </Button>
      </div>
    </div>
  );
};

export default FeiWuChuZhi;
