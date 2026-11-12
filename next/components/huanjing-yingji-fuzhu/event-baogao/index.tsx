import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import { Button, Col, Dropdown, Form, MenuProps, Popconfirm, Row, Space, message } from 'antd';
import { nanoid } from 'nanoid';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import style from './index.module.scss';
import StyleLayoutCard from '@components/common/style-layout-card';
import { useIntercept } from '@hooks/useIntercept';
import { deleteReportApi, getReportTypesApi } from '@api/sjbg';
import dayjs from 'dayjs';
import { useGetSearchParams } from '@hooks/routerHooks';
const FjcjYinJiJianceEventBaogao = (props) => {
  const tableRef = useRef(null);
  const { eventId } = useGetSearchParams(({ id }) => {
    return {
      eventId: Number(id)
    };
  });
  const [query, setQuery] = useState({});

  const [reportTypes, setReportTypes] = useState([]);
  useEffect(() => {
    getReportTypesApi().then(({ data }) => {
      setReportTypes(data);
    });
  }, []);
  useEffect(() => {
    setQuery({
      eventId
    });
  }, [eventId]);
  const [columns, setColumns] = useState([
    {
      title: '报告类型',
      dataIndex: 'type'
    },
    {
      title: '填报时间',
      dataIndex: 'createTime',
      render: (_: string) => {
        return dayjs(_)?.format('YYYY-MM-DD HH:mm:ss');
      }
    }
  ]);

  const navigate = useNavigate();

  const pushForm = (typeId: any, eventId: any, reportId?: any) => {
    switch (Number(typeId)) {
      case 1:
        return navigate(
          `/hjyjfz/sjbg/xcdcxxb?typeId=${typeId}&eventId=${eventId}&reportId=${reportId}`
        );
      case 2:
        return navigate(
          `/hjyjfz/sjbg/yjjckb?typeId=${typeId}&eventId=${eventId}&reportId=${reportId}`
        );

      case 3:
        return navigate(
          `/hjyjfz/sjbg/yjsjbgd?typeId=${typeId}&eventId=${eventId}&reportId=${reportId}`
        );

      case 4:
        return navigate(
          `/hjyjfz/sjbg/sgdcbg?typeId=${typeId}&eventId=${eventId}&reportId=${reportId}`
        );

      default:
        return;
    }
  };

  const items: MenuProps['items'] = reportTypes?.map((item: any) => ({
    key: item?.id,
    label: (
      <Button className={`w-full `} onClick={() => pushForm(item?.id, eventId)}>
        {item?.type}
      </Button>
    )
  }));

  const deleteEvent = ({ id, reportId, eventId, typeId }: any) => {
    deleteReportApi({
      id,
      eventId,
      reportId,
      typeId
    }).then((res: any) => {
      message.success(res?.message);
      tableRef?.current?.getDataSource();
    });
  };
  return (
    <div className={`layout-style-container flex flex-col items-center antd-stylize`}>
      <StyleLayoutCard
        title="报告清单"
        className={`mx-auto ${style['index']}`}
        footer={null}
        showClose={false}
        titleExpandRight={
          <Row justify="end" className="flex-1">
            <Col>
              <Dropdown
                trigger={['click']}
                overlayClassName="antd-stylize"
                menu={{ items }}
                placement="bottomRight"
              >
                <Button>新增报告</Button>
              </Dropdown>
            </Col>
          </Row>
        }
      >
        <PaginationTable
          tableRef={tableRef}
          query={query}
          rowKey={(record) => record?.id}
          containerClassName={`${style.table}`}
          creatable={false}
          deletable={false}
          toolbar={false}
          extendColumns={columns}
          columnsMap={{
            operation: {
              title: '操作',
              render: (_, record) => {
                return (
                  <Space>
                    <Button
                      type="primary"
                      onClick={() => pushForm(record?.typeId, eventId, record?.reportId)}
                    >
                      查看
                    </Button>
                    {/* <Button onClick={() => pushForm(record?.bgTypeId)}>填报</Button> */}
                    <Popconfirm
                      title="温馨提示"
                      description="确认删除吗?"
                      onConfirm={() => deleteEvent(record)}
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
          {...props}
        ></PaginationTable>
      </StyleLayoutCard>
    </div>
  );
};
export default FjcjYinJiJianceEventBaogao;
