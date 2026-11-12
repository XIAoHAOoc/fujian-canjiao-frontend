import { exportReportApi, getCascApi } from '@api/hjyjxybhsc';
import StyleLayoutCard from '@components/common/style-layout-card';
import { GlobalContext } from '@context/global';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import { Button, Cascader, Col, DatePicker, Form, Modal, Row, Select, Space, message } from 'antd';
import JsFileDownloader from 'js-file-downloader';
import { useContext, useEffect, useState } from 'react';
import { useClassEventCourse } from '../hook';
import style from './index.module.scss';

const FjcjRwglygz = (props) => {
  const { state } = useContext(GlobalContext);

  const { isTeacher, isStudent, id } = state?.userInfo;

  const [classList, courseList, eventList] = useClassEventCourse();
  const [query, setQuery] = useState({
    userIdentity: !isStudent ? 'teacher' : 'student',
    userId: id
  });
  const onFinish = (vals: any) => {
    setQuery((pre) => ({ ...pre, ...vals }));
  };
  const columns = [
    {
      title: '班级',
      dataIndex: 'className'
    },
    {
      title: '时间',
      dataIndex: 'createDate'
    },
    {
      title: '课程名称',
      dataIndex: 'courseName'
    },
    {
      title: '模拟案例名称',
      dataIndex: 'eventName'
    },
    {
      title: '实操账号',
      dataIndex: 'userId'
    },
    {
      title: '角色',
      dataIndex: 'groupName'
    }
  ];

  const openDetails = (record) => {
    Modal.confirm({
      width: '40%',
      title: null,
      footer: null,

      closable: true,
      icon: null,
      content: (
        <PaginationTable
          dataSourceUrl={props?.detailsDataSourceUrl}
          dataSourceReqConfig={{
            method: 'GET'
          }}
          query={{
            courseGroupId: record?.courseGroupId,
            userId: record?.userId,
            page: null,
            size: null
          }}
          extendColumns={[
            {
              title: '实操项名称',
              dataIndex: 'dutyName'
            },
            {
              title: '组别',
              dataIndex: 'groupName'
            },
            {
              title: '职责',
              dataIndex: 'dutyContent'
            },
            {
              title: '步骤',
              dataIndex: 'tacheName'
            },
            {
              title: '正确与否',
              dataIndex: 'right',
              render: (_) => {
                return _ ? '正确' : '错误';
              }
            }
          ]}
          exclude={['operation']}
          creatable={false}
          deletable={false}
          toolbar={false}
          rowSelection={null}
        ></PaginationTable>
      )
    });
  };

  const [reportForm] = Form.useForm();

  const [modalData, setModalData] = useState({
    open: false,
    okButtonProps: {
      loading: false
    },
    okText: '确定'
  });
  const openReportModal = () => {
    setModalData((pre) => ({
      ...pre,
      open: true
    }));
  };
  const reportFormOnFinish = (vals: any) => {
    const { params } = vals;
    setModalData((pre) => ({
      ...pre,
      okButtonProps: {
        loading: true
      },
      okText: '生成中~'
    }));
    exportReportApi(
      {
        className: params?.[0] || '',
        courseId: params?.[1] || '',
        courseGroupId: params?.[2] || '',
        userId: params?.[3] || '',
        opId: id,
        userIdentity: !isStudent ? 'teacher' : 'student'
      },
      {
        responseType: 'blob'
      }
    )
      .then((res: any) => {
        if (res?.size === 0) {
          return Promise.reject({
            message: '当前条件无数据~,请重新选择条件'
          });
        }
        const url = URL.createObjectURL(res);

        new JsFileDownloader({
          url,
          filename: '成绩报告.xls',
          process: (event) => {
            if (!event.lengthComputable) return; // guard
            const downloadingPercentage = Math.floor((event.loaded / event.total) * 100);
            if (downloadingPercentage === 100) {
              onCancel();
            }

            return undefined;
          }
        });
      })
      .catch((err) => {
        message?.warning(err?.message);
        setModalData((pre) => ({
          ...pre,
          okButtonProps: {
            loading: false
          },
          okText: '确定'
        }));
      });
  };
  const onCancel = () => {
    setModalData((pre) => ({
      open: false,
      okButtonProps: {
        loading: false
      },
      okText: '确定'
    }));

    reportForm?.resetFields();
  };

  const dealWithOptions = (options: any, level: number) => {
    return options?.map((item: any) => ({
      ...item,
      isLeaf: level < 3 ? false : true,
      children: dealWithOptions(item?.children, level + 1)
    }));
  };
  const [options, setOptions] = useState([]);

  useEffect(() => {
    getCascApi({
      className: ''
    }).then(({ data }) => {
      setOptions(dealWithOptions(data, 0));
    });
  }, []);

  const loadData = (selectedOptions: any) => {
    const params = selectedOptions?.map((item: any) => item?.value);
    getCascApi({
      className: params?.[0],
      courseId: params?.[1],
      courseGroupId: params?.[2],
      userId: params?.[3]
    }).then(({ data }) => {
      setOptions(dealWithOptions(data, 0));
    });
  };

  return (
    <div className={`layout-style-container flex flex-col antd-stylize overflow-hidden max-h-full`}>
      <StyleLayoutCard
        className="h-full"
        bodyClassName={`${style['body']}`}
        title="操作记录"
        showClose={false}
        footer={null}
      >
        <Form className="mb-4" onFinish={onFinish}>
          <Row gutter={[10, 0]}>
            <Col flex={1}>
              <Form.Item name="className" label="班级" className="mb-0">
                <Select placeholder="请选择班级" options={classList} allowClear></Select>
              </Form.Item>
            </Col>
            <Col>
              <Form.Item name="createTime" label="时间" className="mb-0">
                <DatePicker allowClear></DatePicker>
              </Form.Item>
            </Col>
            <Col flex={1}>
              <Form.Item name="courseName" label="
              " className="mb-0">
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder="请选择课程"
                  options={courseList}
                ></Select>
              </Form.Item>
            </Col>
            <Col>
              <Form.Item className="mb-0">
                <Space>
                  <Button htmlType="submit" type="primary">
                    查询
                  </Button>
                  <Button htmlType="reset">重置</Button>
                </Space>
              </Form.Item>
            </Col>
          </Row>
        </Form>
        <div className={`flex-1 flex   overflow-hidden`}>
          <PaginationTable
            containerStyle={{
              padding: 0
            }}
            query={query}
            creatable={false}
            deletable={false}
            toolbar={{
              buttons: (
                <Space>
                  <Button type="primary" onClick={openReportModal}>
                    生成报告
                  </Button>
                </Space>
              )
            }}
            extendColumns={columns}
            columnsMap={{
              id: {
                hidden: true
              },
              courseGroupId: {
                hidden: true
              },
              opId: {
                hidden: true
              },
              tacheId: {
                hidden: true
              },
              dutyId: {
                hidden: true
              },
              titleId: {
                hidden: true
              },

              operation: {
                title: '任务操作记录',
                render: (_, record) => {
                  return (
                    <Button type="primary" onClick={() => openDetails(record)}>
                      详情
                    </Button>
                  );
                }
              }
            }}
            rowSelection={null}
            {...props}
          ></PaginationTable>
        </div>
      </StyleLayoutCard>

      <Modal title="生成报告" {...modalData} onCancel={onCancel} onOk={() => reportForm?.submit()}>
        <Form form={reportForm} onFinish={reportFormOnFinish}>
          <Form.Item
            label="筛选条件"
            name="params"
            rules={[
              {
                required: true,
                message: '请选择课程'
              }
            ]}
          >
            <Cascader options={options} loadData={loadData} changeOnSelect />
            {/* <Select
              allowClear
              style={{ width: '100%' }}
              placeholder="请选择课程"
              options={courseList}
            ></Select> */}
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
export default FjcjRwglygz;
