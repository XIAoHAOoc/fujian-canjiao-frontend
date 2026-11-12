import StyleLayoutCard from '@components/common/style-layout-card';
import { Button, Col, Divider, Form, FormInstance, Input, Row, Space, message } from 'antd';
import { useNavigate } from 'react-router-dom';
import style from './index.module.scss';
import { useEffect, useState } from 'react';
import { getReportApi, saveReportApi } from '@api/sjbg';
import { useGetSearchParams } from '@hooks/routerHooks';
import dayjs from 'dayjs';
const { TextArea } = Input;
const LayoutItem = ({ children, title }) => {
  return (
    <div>
      <h2 className="text-[var(--theme-color)] text-lg">{title}</h2>
      <div className="pl-7">{children}</div>
    </div>
  );
};
const FjcjYinJiJianceSjdcForm = (props) => {
  const navigate = useNavigate();
  const [edit, setEdit] = useState(false);
  const [form] = Form.useForm();
  const { eventId, typeId, reportId } = useGetSearchParams(({ eventId, typeId, reportId }) => {
    return {
      eventId: Number(eventId),
      typeId: Number(typeId),
      reportId: Number(reportId) || undefined
    };
  });

  const initForm = () => {
    if (!reportId) {
      return form?.resetFields();
    }

    // 查询报告
    getReportApi({
      reportId,
      typeId
    })
      .then(({ data }) => {
        form?.setFieldsValue(data);
      })
      .catch((err) => {
        form?.resetFields();
      });
  };
  useEffect(() => {
    initForm();
  }, []);
  const onFinish = (vals: any) => {
    saveReportApi({
      eventId,
      typeId,
      eventReportSurvey: vals
    }).then((res) => {
      message?.success(`保存成功！${reportId ? '' : '请从上一页重新进入！'}`, () => {
        !reportId && navigate(-1);
      });
      setEdit(false);
    });
  };
  return (
    <div
      className={`layout-style-container max-h-full overflow-hidden flex flex-col antd-stylize items-center`}
    >
      <StyleLayoutCard
        title={`事故调查报告`}
        className={`${style['index']}`}
        showClose={false}
        titleExpandRight={
          <Row className="flex-1" justify="end">
            <Col>
              <Space>
                {!edit ? (
                  <Button type="primary" onClick={() => setEdit(true)}>
                    编辑
                  </Button>
                ) : (
                  <Button type="primary" onClick={() => setEdit(false)}>
                    取消编辑
                  </Button>
                )}

                <Button onClick={() => navigate(-1)}>返回</Button>
              </Space>
            </Col>
          </Row>
        }
        footer={
          edit ? (
            <Row gutter={[20, 0]} justify="center">
              <Col>
                <Button type="primary" onClick={() => form?.submit()}>
                  保存
                </Button>
              </Col>
              <Col>
                <Button
                  onClick={() => {
                    message.success('报送成功！');
                  }}
                >
                  报送
                </Button>
              </Col>
              <Col>
                <Button danger onClick={() => navigate(`/hjyjfz/sjbg/sjlb`)}>
                  关闭
                </Button>
              </Col>
            </Row>
          ) : null
        }
      >
        <Form
          form={form}
          labelCol={{
            span: 3
          }}
          onFinish={onFinish}
        >
          <Form.Item hidden name="id">
            <Input></Input>
          </Form.Item>
          <LayoutItem title="一、事件基本情况:">
            <Form.Item label="（一）事故企业概况">
              <Form.Item noStyle name="overview" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('overview', form), edit)}</>
            </Form.Item>

            <Form.Item label="（二）事件经过">
              <Form.Item noStyle name="passed" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('passed', form), edit)}</>
            </Form.Item>

            <Form.Item label="（三）经济损失">
              <Form.Item noStyle name="lost" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('lost', form), edit)}</>
            </Form.Item>

            <Form.Item label="（四）环境影响情况">
              <Form.Item noStyle name="impacted" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('impacted', form), edit)}</>
            </Form.Item>
          </LayoutItem>

          <LayoutItem title="二、应对处置">
            <Form.Item label="（一）现场处置情况">
              <Form.Item noStyle name="disposition" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('disposition', form), edit)}</>
            </Form.Item>

            <Form.Item label="（二）信息公开情况">
              <Form.Item noStyle name="disclosure" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('disclosure', form), edit)}</>
            </Form.Item>
            <Form.Item label="（三）饮水保障情况">
              <Form.Item noStyle name="safeguard" hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('safeguard', form), edit)}</>
            </Form.Item>
          </LayoutItem>

          <LayoutItem title="三、事件发生原因">
            <Form.Item
              wrapperCol={{
                offset: 3
              }}
            >
              <Form.Item name="cause" noStyle hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('cause', form), edit)}</>
            </Form.Item>
          </LayoutItem>

          <LayoutItem title="四、责任认定">
            <Form.Item
              wrapperCol={{
                offset: 3
              }}
            >
              <Form.Item name="liability" noStyle hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('liability', form), edit)}</>
            </Form.Item>
          </LayoutItem>
          <LayoutItem title="五、防范和整改措施建议">
            <Form.Item
              name="suggestion"
              wrapperCol={{
                offset: 3
              }}
            >
              <Form.Item name="suggestion" noStyle hidden={!edit}>
                <TextArea autoSize={{ minRows: 3, maxRows: 5 }} placeholder="请输入"></TextArea>
              </Form.Item>
              <>{renderHtml(Form.useWatch('suggestion', form), edit)}</>
            </Form.Item>
          </LayoutItem>
        </Form>
      </StyleLayoutCard>
    </div>
  );
};
export default FjcjYinJiJianceSjdcForm;

const renderHtml = (value: string | undefined, hidden: boolean) => {
  const pList = value?.split(/\n/);

  if (!pList) return <p className={`text-[var(--theme-color)] ${hidden ? 'hidden' : ''}`}>无</p>;
  return (
    <ul className={`text-[var(--theme-color)] ${hidden ? 'hidden' : ''}`}>
      {pList?.map((p) => {
        return <li>{p}</li>;
      })}
    </ul>
  );
};
