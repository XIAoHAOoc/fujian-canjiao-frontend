import {
  Button,
  Col,
  ColProps,
  DatePicker,
  DatePickerProps,
  Descriptions,
  Form,
  FormInstance,
  Input,
  InputProps,
  Row,
  RowProps,
  Select,
  SelectProps,
  Upload
} from 'antd';
import type { DescriptionsProps } from 'antd';
import { TextAreaProps } from 'antd/es/input';
import dayjs from 'dayjs';
import { isEmpty } from 'lodash';
import { CSSProperties, ReactElement, ReactNode, useMemo } from 'react';
import { FileUploadProps, FileUpload } from '../file-upload';
import CustomFileList from '../file-upload/custom-file-list';

const { TextArea } = Input;

// DescriptItems 配置项
export type DescriptionsItemsProps = {
  labelStyle?: CSSProperties;
  span?: number;
  contentStyle?: CSSProperties;
  label?: string | ReactNode;
};

// 控件配置项
export type controlOptions = {
  props?: InputProps | SelectProps | DatePickerProps | TextAreaProps | FileUploadProps;
  type: string | 'Input' | 'Select' | 'DatePicker' | 'TextArea';
};

// children配置项
export type childrenProps = {
  id: string | number;
  wraptype: 'Descriptions';
  props?: DescriptionsProps;
  data: dataProps[];
};
// childrenLayout 配置项
export type childrenLayoutOptions = {
  col?: ColProps;
  row?: RowProps;
};
// data 配置项
export interface dataProps {
  id: string | number;
  label?: string | ReactNode;
  value?: string | ReactNode; // 单元格内容区的值,如果单元格为表单控件则用于控件的value
  name?: string; // 单元格Form.Item 的name
  props?: DescriptionsItemsProps;
  control?: controlOptions;
  children?: childrenProps[];
  childrenLayout?: childrenLayoutOptions;
  customRender?: (record: dataProps) => ReactElement; // 单元格内容
}

// DescriptionsPro 配置项
export interface DescriptionsProProps extends DescriptionsProps {
  data?: dataProps[]; // 数据
  edit?: boolean; // 编辑模式?
  form?: FormInstance;
}

const DescriptionsPro = (props: DescriptionsProProps) => {
  const { data, edit, form, ...descriptionsProps } = props;
  return (
    <Descriptions {...descriptionsProps}>
      {data?.map((item: any) => {
        const { label, span, props, id } = item;
        return (
          <Descriptions.Item key={id} label={label} span={span} {...props}>
            {renderItem({ ...item, edit, form })}
          </Descriptions.Item>
        );
      })}
    </Descriptions>
  );
};

const renderItem = (props: any) => {
  const { children, control, name, value, childrenLayout, customRender, edit, form, initialValue } =
    props;
  if (!isEmpty(children)) {
    return (
      <Row {...childrenLayout?.row}>
        {children?.map((child: any) => {
          return (
            <Col key={child?.id} {...childrenLayout?.col}>
              {renderNextLeael({ ...child, edit, form })}
            </Col>
          );
        })}
      </Row>
    );
  }

  if (customRender) {
    return customRender(props) as ReactElement;
  }

  return (
    <>
      <Form.Item name={name} noStyle hidden={!edit} initialValue={initialValue}>
        {renderControl({ ...control, value, edit, form, name })}
      </Form.Item>
      <>{edit ? null : renderValue({ form, name, value, control })}</>
    </>
  );
};

const renderValue = ({ form, name, value, control }) => {
  if (control?.type === 'Upload') {
    const { prefiles, listType, uploader } = control?.props;
    return (
      <CustomFileList files={prefiles} listType={listType} uploader={uploader}></CustomFileList>
    );
  }

  const text = form ? Form.useWatch(`${name}`, form) : undefined;
  if (dayjs.isDayjs(text)) {
    return dayjs(text)?.format('YYYY-MM-DD HH:mm:ss');
  }
  if (!text) return '无';
  return text?.toString();
};
const renderNextLeael = ({ wraptype, props, data, edit, form }) => {
  switch (wraptype) {
    case 'Descriptions':
      return (
        <Descriptions {...props}>
          {data?.map((da: any) => {
            const { label, span, id } = da;
            return (
              <Descriptions.Item label={label} span={span} key={id}>
                {renderItem({ ...da, edit, form })}
              </Descriptions.Item>
            );
          })}
        </Descriptions>
      );

    default:
      return <div>未定义的类型</div>;
  }
};

const renderControl = ({ type, props, value }) => {
  switch (type) {
    case 'Select':
      return (
        <Select
          style={{
            width: 200
          }}
          {...props}
        ></Select>
      );
    case 'Input':
      return <Input {...props}></Input>;

    case 'DatePicker':
      return <DatePicker {...props}></DatePicker>;

    case 'TextArea':
      return <TextArea {...props}></TextArea>;
    case 'Upload':
      return <FileUpload {...props}></FileUpload>;
    default:
      return <>{value}</>;
  }
};

export default DescriptionsPro;
