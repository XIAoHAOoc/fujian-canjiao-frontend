import StyleLayoutCard from '@components/common/style-layout-card';
import { useTypsFeatures } from '@components/huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/hooks';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import {
  Button,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  InputRef,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  message
} from 'antd';
import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import style from './index.module.scss';
import { deleteEventApi, saveSgApi } from '@api/sjbg';
import { PlusOutlined } from '@ant-design/icons';
import EventCommonForm, { formRefMethods } from '@components/huanjing-yingji-fuzhu/common-form';

const FjcjYinJiJianceEventList = (props) => {
  const [columns, setColumns] = useState([
    {
      title: '事故类型',
      dataIndex: 'type'
    },
    {
      title: '事故特征',
      dataIndex: 'features'
    },
    {
      title: '事故名称',
      dataIndex: 'name'
    },
    {
      title: '事故时间',
      dataIndex: 'eventTime',
      render: (_) => {
        return dayjs(_)?.format('YYYY-MM-DD  ');
      }
    },
    {
      title: '现场调查信息表',
      dataIndex: 'scene',
      render: (_) => {
        return _ ? '已填' : '未填';
      }
    },
    {
      title: '监测快报',
      dataIndex: 'monitoring',
      render: (_) => {
        return _ ? '已填' : '未填';
      }
    },
    {
      title: '应急事件报告',
      dataIndex: 'event',
      render: (_) => {
        return _ ? '已填' : '未填';
      }
    },
    {
      title: '事故调查报告',
      dataIndex: 'survey',
      render: (_) => {
        return _ ? '已填' : '未填';
      }
    }
  ]);

  const navigate = useNavigate();
  const pushDwbs = (id?: any) => {
    navigate(`${props?.nextPath}?id=${id}`);
  };
  const tableRef = useRef<any>(null);
  const formRef = useRef<formRefMethods>(null);
  const [query, setQuery] = useState({});
  const getQuery = (val: any) => {
    setQuery(val);
  };

  const edit = ({ name, typeId, featuresId, id, eventTime }) => {
    formRef?.current?.createForm?.setFieldsValue({
      id,
      name,
      typeId,
      featuresId,
      eventTime: dayjs(eventTime)
    });
    formRef?.current?.setModalOpen(true);
  };

  const deleteEvent = (id: string | number) => {
    deleteEventApi(id).then(({ message: msg }: any) => {
      tableRef?.current?.getDataSource();
      message.success(msg);
    });
  };
  return (
    <div className={`layout-style-container flex flex-col antd-stylize`}>
      <StyleLayoutCard
        title="事故列表"
        showClose={false}
        footer={null}
        className={`${style['index']}`}
        bodyClassName={`${style['body']}`}
      >
        <EventCommonForm
          getQuery={getQuery}
          tableRef={tableRef}
          formRef={formRef}
        ></EventCommonForm>

        <div className={`flex-1 flex flex-col`}>
          <PaginationTable
            tableRef={tableRef}
            query={query}
            containerStyle={{
              padding: 0
            }}
            bordered
            toolbar={false}
            extendColumns={columns}
            columnsMap={{
              operation: {
                title: '操作',
                width: 300,
                render: (_, record) => {
                  return (
                    <Space>
                      <Button type="primary" onClick={() => pushDwbs(record?.id)}>
                        查看
                      </Button>
                      <Button onClick={() => edit(record)}>编辑</Button>
                      <Popconfirm
                        title="温馨提示"
                        description="确认删除吗?"
                        onConfirm={() => deleteEvent(record?.id)}
                        okText="确定"
                        cancelText="取消"
                      >
                        <Button danger>删除</Button>
                      </Popconfirm>
                    </Space>
                  );
                }
              }
            }}
            {...props}
            rowSelection={null}
          ></PaginationTable>
        </div>
      </StyleLayoutCard>
    </div>
  );
};
export default FjcjYinJiJianceEventList;
