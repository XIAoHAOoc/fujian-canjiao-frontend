import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio, Checkbox } from 'antd';
const { Option } = Select;

class stepSix extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      setValue: '',
      unitValue: 0,
      chemicalType: ['总质量', '液体体积', '体积百分比'], // 化学品类型
      chemicalTypeValue: '总质量',
      stepSIxForm: {
        set: '',
        chemicalType: '总质量',
        maxDiameter: 0,
        maxDiameterUnit: 'meters',
        maxArea: 0,
        maxAreaUnit: '㎡',
        situation: '水泥',
        temperature: 0,
        temperatureUnit: 'K',
        pressure: 0,
        pressureUnit: 'atm',
        same: '',
      },
    };
  }

  async componentDidMount() { }

  componentWillUnmount() { }

  setUnitValue(e) {
    this.setState({
      unitValue: e.target.value,
    });
  }

  setChemicalTypeValue(e) {
    this.setState({
      chemicalTypeValue: e.target.value,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { chemicalTypeValue, stepSIxForm, chemicalType } = this.state;
    const { stepsIndex, previous, next, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType !== '液池' && stepsIndex === 5) ? 'flex' : 'none' }}>
        <div className={style['form-title']}>存储条件</div>
        <Form
          name="stepSix"
          colon={false}
          initialValues={stepSIxForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div className={style['form-item']}>
            <div style={{ marginBottom: 20 }}>化学品储存在何种状态下？</div>
            <Form.Item name="same" style={{ paddingLeft: 12 }}>
              <Checkbox>设定储存压力为该化学品的特定储存温度下的蒸气压？</Checkbox>
            </Form.Item>
            <Form.Item label="储存温度" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex' }}>
                <Form.Item name="temperature" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="temperatureUnit" style={{ flex: 1 }}>
                  <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="K">K</Option>
                    <Option value="C">C</Option>
                    <Option value="F">F</Option>
                    <Option value="R">R</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item label="储存压力" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex' }}>
                <Form.Item name="pressure" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="pressureUnit" style={{ flex: 1 }}>
                  <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="atm">atm</Option>
                    <Option value="Pascals">Pascals</Option>
                    <Option value="bar">bar</Option>
                    <Option value="mb">mb</Option>
                    <Option value="mmHg">mmHg</Option>
                    <Option value="psia">psia</Option>
                    <Option value="inHg">inHg</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <div style={{ marginBottom: 20 }}>容器中总共储存了多少化学品？</div>
            <Form.Item name="chemicalType" label="">
              <Radio.Group value={chemicalTypeValue}>
                {chemicalType.map((item, index) => {
                  return (
                    <Radio
                      onChange={e => {
                        this.setChemicalTypeValue(e);
                      }}
                      style={{ width: '33.33%', marginTop: 0 }}
                      key={index}
                      value={item}>
                      {item}
                    </Radio>
                  );
                })}
              </Radio.Group>
            </Form.Item>
            <Form.Item label="" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex' }}>
                <Form.Item name="temperature" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="temperatureUnit" style={{ flex: 1 }}>
                  <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="Kilograms">Kilograms</Option>
                    <Option value="tons">tons</Option>
                    <Option value="pounds">pounds</Option>
                    <Option value="mertric tons">mertric tons</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item label="总质量：" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', color: '#c5d6e6', fontSize: '16px' }}>199.947 Kilograms</div>
            </Form.Item>
            <Form.Item label="液体体积：" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', color: '#c5d6e6', fontSize: '16px' }}>0.249 m**3</div>
            </Form.Item>
            <Form.Item label="体积百分比：" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', color: '#c5d6e6', fontSize: '16px' }}>25.356 %</div>
            </Form.Item>
          </div>
          <div className={style['btn']}>
            <Form.Item>
              <Button
                style={{ marginRight: 8 }}
                onClick={() => {
                  previous();
                }}>
                上一步
              </Button>
              <Button
                type="primary"
                style={{ marginRight: 8 }}
                onClick={() => {
                  next();
                }}
                htmlType="submit">
                下一步
              </Button>
              <Button
                onClick={() => {
                  this.props.data.getCancelCount();
                }}>
                取消
              </Button>
            </Form.Item>
          </div>
        </Form>
      </div>
    );
  }
}

export default stepSix;
