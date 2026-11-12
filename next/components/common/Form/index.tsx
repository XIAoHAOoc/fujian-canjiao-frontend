/**
 * @params options : {
 *     formOptions: {   // 表单选项
 *        itemColSpan : number , //  统一设置 FormItem整体占据的份数 宽度一共分24格
 *        itemColOffset: number, //   统一设置 FormItem整体的左外边距 默认0
 *        btnOffset: number , // 查询按钮左外边距
 *        btnSpan : number ,  // 查询按钮 form-item 占据的份数
 *        btnName: string // 按钮名称 默认查询
 *        gutter: array // 表单间距 [水平: number, 垂直: number] 默认0
 *        labelCol: object // 表单标题到控件的距离 参考antd Col
 *        ...参考antd form 配置项
 *
 *    },
 *    formList: [ // 控件列表配置
 *      {
 *        label?: string,  //  表单项标题
 *        name? : string,  //   表单项原生对应的name属性
 *        type: string,    //  控件类型  小写 input | select | selectGroup ....
 *        span: number,  // form-item整体占据的宽度 设置该项时 formOptions-itemColspan失效
 *        offset : number,//form-item整体左外边距 设置该项时 formOptions-itemColOffset失效
 *        labelCol: object, // 表单项标题到控件的距离 参考antd Col
 *        initialValue: string || number, // 表单项默认值
 *        rules: object, // 表单验证
 *        optionList: [     //  select 框必须配置的 options选项列表
 *          {
 *            id : string,  // options项对应的id
 *            text :string ,  // options项显示的文字内容
 *          },
 *          {   // 分组选项卡配置对象
 *            id : string,  // Optgroup 对应的id
 *            text: string, //  Optgroup 对应的文字
 *            children : [
 *              {
 *                 id : string,
 *                 text : string,
 *              }
 *            ]
 *          }
 *        ],
 *        attrs: {
 *          ...控件自身的属性 参考antd 控件对应属性及配置项
 *        }
 *      }
 *    ]
 *
 * }
 *
 *
 */

import {
  Button,
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  Row,
  Segmented,
  Select,
  Space
} from 'antd';
import React, { useEffect, useImperativeHandle } from 'react';
import style from './index.module.css';

const { Option, OptGroup } = Select;
const { RangePicker } = DatePicker;
const { TextArea } = Input;
const renderTargetElement = (info) => {
  if (!info.type) return '没有指定的控件类型';
  switch (info.type) {
    case 'checkbox':
      return <Checkbox {...info?.attrs}></Checkbox>;
    case 'select':
      return (
        <Select {...info?.attrs}>
          {info?.optionList?.map((item, i) => {
            return (
              <Option value={item?.id} key={item?.id || item?.key || item?.text || i} {...item}>
                {item?.text}
              </Option>
            );
          })}
        </Select>
      );
    case 'datePicker':
      return <DatePicker {...info?.attrs}></DatePicker>;
    case 'rangePicker':
      return <RangePicker {...info?.attrs}></RangePicker>;
    case 'button':
      return <Button {...info?.attrs}>{info?.text}</Button>;
    case 'segmented':
      return <Segmented {...info?.attrs}></Segmented>;
    case 'textArea':
      return <TextArea {...info?.attrs}></TextArea>;
    case 'selectGroup':
      return (
        <Select {...info?.attrs}>
          {info?.optionList?.map((item, i) => {
            return (
              <OptGroup label={item?.text || item?.name} key={item.id || i}>
                {item?.children?.map((option, j) => {
                  return (
                    <Option value={option.id} key={option.id || j}>
                      {option.text}
                    </Option>
                  );
                })}
              </OptGroup>
            );
          })}
        </Select>
      );
    default:
      return <Input {...info?.attrs}></Input>;
  }
};

const FormItem = (options) => {
  return (
    <React.Fragment>
      {options?.formList?.map((item, i) => {
        return (
          <Col
            span={item?.span || options?.formOptions?.itemColSpan || 8}
            key={item?.key || item?.name || i}
            offset={item?.offset || options?.formOptions?.itemColOffset || 0}
          >
            <Form.Item
              {...item}
              className="form-item"
              label={item?.label}
              name={item?.name}
              initialValue={item?.initialValue}
              labelCol={item?.labelCol}
              rules={item?.rules}
            >
              {item?.type && renderTargetElement(item)}
            </Form.Item>
          </Col>
        );
      })}
      <Col
        className={style.search}
        span={options?.formOptions?.btnSpan || 1}
        offset={options?.formOptions?.btnOffset || 0}
      >
        <Form.Item>
          <div className={style.btn}>
            <Space>
              <Button className={style.searchBtn} htmlType="submit" type="primary">
                {options?.formOptions?.btnName || '查询'}
              </Button>
              {options?.formOptions?.noResetBtn ? null : (
                <Button className={style.resetBtn} htmlType="reset">
                  重置
                </Button>
              )}
              {options?.expansionBtn ? options?.expansionBtn : null}
            </Space>
          </div>
        </Form.Item>
      </Col>
    </React.Fragment>
  );
};

const HbFormControl = (props) => {
  const { options, getFormMethods, formRef } = props;

  const [resetForm] = Form.useForm();
  useEffect(() => {
    if (getFormMethods) getFormMethods(resetForm); // 初始化值
  }, []);
  useImperativeHandle(formRef, () => resetForm);
  return (
    <div className={style.formControl}>
      <Form form={resetForm} {...options?.formOptions}>
        {options?.formOptions?.gutter ? (
          <Row gutter={options?.formOptions?.gutter} style={{ width: '100%' }}>
            {FormItem(options)}
          </Row>
        ) : (
          FormItem(options)
        )}
      </Form>
    </div>
  );
};

export default HbFormControl;
