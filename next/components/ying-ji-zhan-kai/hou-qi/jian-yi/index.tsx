import React, { useState, useEffect } from 'react';
import style from './index.module.css';
import antd from '@style/antd.module.css';
import { Button } from '@components/common/controls';
import { Form, Input, Table, message, DatePicker } from 'antd';
import { nanoid } from 'nanoid';
import { PlusOutlined } from '@ant-design/icons';

const FjcjJianYi = ({ route }) => {
  const [dataSource, setDataSource] = useState([
    {
      id: nanoid(),
      rownum: 1,
      a: '预警程序',
      b: '',
      c: '',
      d: '',
      e: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 2,
      a: '上报程序',
      b: '',
      c: '',
      d: '',
      e: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 3,
      a: '应急响应',
      b: '',
      c: '',
      d: '',
      e: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 4,
      a: '物资配备',
      b: '',
      c: '',
      d: '',
      e: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 5,
      a: '人员安排',
      b: '',
      c: '',
      d: '',
      e: '',
      isLast: false
    },
    {
      id: nanoid(),
      rownum: 6,
      a: '',
      b: '',
      c: '',
      d: '',
      e: '',
      isLast: true
    }
  ]);
  const addRow = (record) => {
    setDataSource((pre) => {
      const n = [...pre];
      n.find((t) => t?.id === record?.id).isLast = false;
      n.push({
        id: nanoid(),
        rownum: n.length + 1,
        a: '',
        b: '',
        c: '',
        d: '',
        e: '',
        isLast: true
      });
      return n;
    });
  };
  const [columns, setColumns] = useState([
    {
      title: '序号',
      dataIndex: 'rownum',
      render: (_, record) => {
        return record?.isLast ? <PlusOutlined onClick={() => addRow(record)} /> : _;
      }
    },
    {
      title: '改进工作项',
      dataIndex: 'a',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'a' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '是否开展',
      dataIndex: 'b',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'b' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '改进具体措施',
      dataIndex: 'c',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'c' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '责任人',
      dataIndex: 'd',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'d' + record.rownum} initialValue={_} noStyle>
                <Input></Input>
              </Form.Item>
            )}
          </>
        );
      }
    },
    {
      title: '时间',
      dataIndex: 'd',
      render: (_, record) => {
        return (
          <>
            {record?.isLast ? null : (
              <Form.Item name={'e' + record.rownum} initialValue={_} noStyle>
                <DatePicker showTime />
              </Form.Item>
            )}
          </>
        );
      }
    }
  ]);
  const [formData] = Form.useForm();
  const [form, setForm] = useState();
  useEffect(() => {
    formData.setFieldsValue(form);
  }, [formData]);
  const onFinish = (value) => {
    setForm(value);
  };

  return (
    <div className={style['container']}>
      <div className={style['flow']}>
        <div className={antd['antd-stylize']}>
          <Form onFinish={onFinish} form={formData}>
            <Table
              bordered={true}
              columns={columns}
              pagination={false}
              dataSource={dataSource}
              rowKey={(record) => record?.id}
            ></Table>
            <Button
              style={{ marginTop: 16, marginLeft: 'auto' }}
              stylize={true}
              type="primary"
              onClick={() => {
                message.success('应急改进建议结束');
              }}
            >
              结束
            </Button>
          </Form>
        </div>
      </div>
    </div>
  );
};

export default FjcjJianYi;
