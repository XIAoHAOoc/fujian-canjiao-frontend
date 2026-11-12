import StyleLayoutCard from '@components/common/style-layout-card';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import {
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  message
} from 'antd';
import style from './index.module.scss';
import { useRef, useState } from 'react';
import { useTypsFeatures } from '@components/huanjing-yingji-fuzhu/yingji-jiance-budian-fangan/hooks';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import EventCommonForm, { formRefMethods } from '@components/huanjing-yingji-fuzhu/common-form';
import { deleteAlApi, saveAlApi } from '@api/mnfzjxzxgl';

const FjcjMoniFangzhenJiaoxueEventList = (props: any) => {
  const navigate = useNavigate();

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
      render: (_: any) => {
        return _ ? dayjs(_)?.format('YYYY-MM-DD ') : '-';
      }
    }
  ]);

  const tableRef = useRef<any>(null);
  const formRef = useRef<formRefMethods>(null);
  const [query, setQuery] = useState({});
  const getQuery = (val: any) => {
    setQuery(val);
  };
  const pushDwbs = ({ id, name }: any) => {
    navigate(`${props?.nextPath}?eventId=${id}&eventName=${name}`);
  };

  const edit = ({ name, typeId, featuresId, id, eventTime }) => {
    formRef?.current?.createForm?.setFieldsValue({
      id,
      name,
      typeId,
      featuresId,
      eventTime: eventTime ? dayjs(eventTime) : null
    });
    formRef?.current?.setModalOpen(true);
  };

  const deleteEvent = (id: string | number) => {
    deleteAlApi(id).then(({ message: msg }: any) => {
      tableRef?.current?.getDataSource();
      message.success(msg);
    });
  };

  return (
    <div className="antd-stylize flex flex-col layout-style-container">
      <StyleLayoutCard
        title="案例列表"
        showClose={false}
        footer={null}
        className={`${style['index']}`}
        bodyClassName={`${style['body']}`}
      >
        <EventCommonForm
          getQuery={getQuery}
          tableRef={tableRef}
          formRef={formRef}
          createFormAddApi={saveAlApi}
        ></EventCommonForm>

        <div className={`flex-1 flex flex-col`}>
          <PaginationTable
            tableRef={tableRef}
            query={query}
            containerStyle={{
              padding: 0
            }}
            {...props}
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
                      <Button type="primary" onClick={() => pushDwbs(record)}>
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
            rowSelection={null}
          ></PaginationTable>
        </div>
      </StyleLayoutCard>
    </div>
  );
};

export default FjcjMoniFangzhenJiaoxueEventList;
