import StyleLayoutCard from '@components/common/style-layout-card';
import { GlobalContext } from '@context/global';
import PaginationTable from '@scet/react-components/lib/table/PaginationTable';
import {
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Row,
  Select,
  SelectProps,
  Space,
  Table,
  message
} from 'antd';
import { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import style from './index.module.scss';
import { createCourseApi, getClassCourseListApi, getCourseEventListApi } from '@api/hjyjxybhsc';
import dayjs from 'dayjs';
import { omit } from 'lodash';
import { useClassEventCourse } from '../hook';
import { deleteCourseApi, getListApi } from '@api/kechengsetting';
const FjcjHjyjKechengSetting = (props: any) => {
  const { state } = useContext(GlobalContext);

  const { isTeacher, isStudent } = state?.userInfo;

  const tableRef = useRef<{
    getDataSource: () => {};
    currentDataSource: any;
  }>();
  const { id: userID } = state.userInfo;
  const { apiBaseUrl } = state?.appInfo?.properties;
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState({
    userIdentity: !isStudent ? 'teacher' : 'student',
    size: 10,
    current: 1,
    userId: userID
  });
  const [createForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const closeModal = () => {
    createForm?.resetFields();
    setModalOpen(false);
  };

  const onFinish = (vals: any) => {
    setQuery((pre) => ({ ...pre, ...vals }));
  };

  const createFormOnFinish = (vals: any) => {
    setLoading(true);
    createCourseApi({
      ...omit(vals, ['createDate', 'event']),
      eventId: vals?.event?.value,
      eventName: vals?.event?.label,
      createId: userID
    })
      ?.then((res: any) => {
        message?.success(res?.message);
        closeModal();
        getTableList();

        // tableRef?.current?.getDataSource();
      })
      ?.finally(() => {
        setLoading(false);
      });
  };

  const [classList, courseList, eventList] = useClassEventCourse();

  const navigate = useNavigate();
  const pushJsfp = (id: number, eventId: number) => {
    navigate(
      `/hjyjxyscjx/yjxybhgl/${
        isTeacher ? 'jsfphzztx' : 'yjxycxbh/student'
      }?courseId=${id}&eventId=${eventId}`
    );
  };

  const [tabledata, settabledata] = useState([]);
  const [total, settotal] = useState();
  const getTableList = async () => {
    try {
      const { data } = await getListApi(query);
      settabledata(data?.list);
      settotal(data?.total);
      // console.log(res);
    } catch (error) {}
  };
  useEffect(() => {
    getTableList();
  }, [query]);

  const deleteItem = ({ id }) => {
    deleteCourseApi({
      userIdentity: !isStudent ? 'teacher' : 'student',
      courseId: id,
      userId: userID
    }).then((res: any) => {
      message.success(res?.message);

      getTableList();
    });
  };
  return (
    <div className={`layout-style-container flex flex-col antd-stylize`}>
      <StyleLayoutCard
        title="查询课程列表"
        className={`${style['index']}`}
        bodyClassName={`${style['body']}`}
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
              <Form.Item name="createDate" label="时间" className="mb-0">
                <DatePicker allowClear></DatePicker>
              </Form.Item>
            </Col>
            <Col flex={1}>
              <Form.Item name="courseName" label="课程名称" className="mb-0">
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
                    课程查询
                  </Button>
                  <Button htmlType="reset">重置</Button>
                  {!isStudent && <Button onClick={() => setModalOpen(true)}>新建课程</Button>}
                </Space>
              </Form.Item>
            </Col>
          </Row>
        </Form>

        <div className={`h-full flex flex-col`}>
          <Table
            bordered
            rowKey={'id'}
            pagination={{
              total: total,
              showSizeChanger: true,
              showQuickJumper: true
            }}
            dataSource={tabledata}
            onChange={(pagination) => {
              console.log(pagination);
              setQuery((pre) => ({
                ...pre,
                current: pagination?.current,
                size: pagination?.pageSize
              }));
            }}
            columns={[
              {
                title: '序号',
                width: 80,
                render: (_, reocrd, index) => index + 1
              },
              {
                title: '班级',
                dataIndex: 'className'
              },
              {
                title: '课程名称',
                dataIndex: 'courseName'
              },
              {
                title: '案例名称',
                dataIndex: 'eventName'
              },
              {
                title: '创建时间',
                dataIndex: 'createDate',
                render: (_, reocrd, index) => dayjs(_)?.format('YYYY-MM-DD HH:mm:ss')
              },
              {
                title: '操作',
                render: (_, record, index) => {
                  return (
                    <Space>
                      <Button onClick={() => pushJsfp(record?.id, record?.eventId)}>进入</Button>
                      {!isStudent && <Button onClick={() => deleteItem(record)}>删除</Button>}
                    </Space>
                  );
                }
              }
            ]}
          ></Table>
        </div>
      </StyleLayoutCard>

      <Modal
        title="新建课程"
        open={modalOpen}
        onCancel={() => closeModal()}
        onOk={createForm?.submit}
        okButtonProps={{
          loading: loading
        }}
      >
        <Form
          form={createForm}
          labelCol={{ span: 4 }}
          onFinish={createFormOnFinish}
          validateMessages={{
            required: '${label} 是必选字段'
          }}
        >
          <Form.Item
            label="班级"
            required
            name="className"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Input placeholder="请输入班级" allowClear></Input>
          </Form.Item>
          <Form.Item
            label="创建时间"
            required
            initialValue={dayjs()}
            name="createDate"
            rules={[
              {
                required: true
              }
            ]}
          >
            <DatePicker></DatePicker>
          </Form.Item>
          <Form.Item
            label="课程名称"
            required
            name="courseName"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Input></Input>
          </Form.Item>
          <Form.Item
            label="案例选择"
            required
            name="event"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Select
              labelInValue={true}
              options={eventList}
              fieldNames={{
                label: 'eventName',
                value: 'id'
              }}
            ></Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
export default FjcjHjyjKechengSetting;
