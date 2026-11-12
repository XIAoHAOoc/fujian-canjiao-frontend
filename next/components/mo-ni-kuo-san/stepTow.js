import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio } from 'antd';
const { Option } = Select;
const { TextArea } = Input;

class stepTow extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      pollutionType: ['储罐', '管道', '液池'], // 污染源类型
      pollutionTypeValue: '储罐',
      textValue: '化学品从储罐中泄漏',
      stepTowForm: {
        pollutionType: '',
        pollutionTypeEescribe: '',
      },
    };
  }

  async componentDidMount() { }

  componentWillUnmount() { }

  setPollutionTypeValue(e) {
    this.props.switchSourceType(e.target.value);
    this.setState({
      pollutionTypeValue: e.target.value,
      textValue: `化学品从${e.target.value}中泄漏`,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { pollutionType, pollutionTypeValue, stepTowForm, textValue } = this.state;
    const { stepsIndex, previous, next } = this.props;
    return (
      <div className={style['form']} style={{ display: stepsIndex === 1 ? 'flex' : 'none' }}>
        <div className={style['form-title']}>污染源类型</div>
        <Form
          naem="stepTow"
          colon={false}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div style={{ display: 'flex' }}>
            <Form.Item style={{ flex: 1 }}>
              <Radio.Group value={pollutionTypeValue}>
                {pollutionType.map((item, index) => {
                  return (
                    <Radio
                      onChange={e => {
                        this.setPollutionTypeValue(e);
                      }}
                      style={{ width: '100%' }}
                      key={index}
                      value={item}>
                      {item}
                    </Radio>
                  );
                })}
              </Radio.Group>
            </Form.Item>
            <Form.Item style={{ display: pollutionTypeValue ? 'flex' : 'none', flex: 3 }}>
              <TextArea autoSize={{ minRows: 4 }} value={textValue} style={{ background: 'rgba(175,190,204,0.2)' }} />
            </Form.Item>
          </div>
          <div className={style['btn']}>
            <Button
              style={{ marginRight: 8, display: stepsIndex === 0 ? 'none' : 'inline-block' }}
              onClick={() => {
                previous();
              }}>
              上一步
            </Button>
            <Form.Item>
              <Button
                type="primary"
                style={{ marginRight: 8 }}
                onClick={() => {
                  next();
                }}
                htmlType="submit">
                下一步
              </Button>
            </Form.Item>
            <Button
              onClick={() => {
                this.props.data.getCancelCount();
              }}>
              取消
            </Button>
          </div>
        </Form>
      </div>
    );
  }
}

export default stepTow;
