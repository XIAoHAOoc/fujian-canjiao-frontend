import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio, Checkbox } from 'antd';
const { Option } = Select;

class stepFive extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      setValue: '',
      unitValue: 0,
      situation: ['水泥', '土地（含水8%）', '干涸土地', '湿地', '砂砾地', '自定义'],
      situationValue: '水泥',
      stepFiveForm: {
        set: '',
        maxDiameter: 0,
        maxDiameterUnit: 'meters',
        maxArea: 0,
        maxAreaUnit: '㎡',
        situation: '水泥',
        temperature: 0,
        temperatureUnit: 'K',
        same: '',
      },
    };
  }

  async componentDidMount() { }

  componentWillUnmount() { }

  setSetValue(e) {
    this.setState({
      setValue: e.target.value,
    });
    if (e.target.value !== '设有围堰或者其他围堵液体流动的建造物。') {
      this.setState({
        unitValue: null,
      });
    }
  }

  setUnitValue(e) {
    this.setState({
      unitValue: e.target.value,
    });
  }

  setSituationValue(value) {
    this.setState({
      situationValue: value,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { setValue, unitValue, situation, stepFiveForm, situationValue } = this.state;
    const { stepsIndex, previous, next, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType !== '液池' && stepsIndex === 4) ? 'flex' : 'none' }}>
        <div className={style['form-title']}>围堰或者其他围堵液体流动的建造物</div>
        <Form
          name="stepFive"
          colon={false}
          initialValues={stepFiveForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div className={style['form-item']}>
            <div style={{ marginBottom: 20 }}>选择液池的最大面积或者直径：</div>
            <Form.Item style={{ paddingLeft: 16 }}>
              <Radio.Group
                value={setValue}
                defaultValue={'不设有围堰或者其他围堵液体流动的建造物。此时，模型按照深度为1cm计算所形成液池的面积。'}
                onChange={e => {
                  this.setSetValue(e);
                }}>
                <Radio style={{ width: '100%', display: 'flex', whiteSpace: 'pre-wrap' }} value="不设有围堰或者其他围堵液体流动的建造物。此时，模型按照深度为1cm计算所形成液池的面积。">
                  不设有围堰或者其他围堵液体流动的建造物。此时，模型按照深度为1cm计算所形成液池的面积。
                </Radio>
                <Radio style={{ width: '100%' }} value="设有围堰或者其他围堵液体流动的建造物。">
                  设有围堰或者其他围堵液体流动的建造物。
                </Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item style={{ paddingLeft: 32 }}>
              <Radio.Group
                value={unitValue}
                onChange={e => {
                  this.setUnitValue(e);
                }}
                defaultValue={0}
                disabled={setValue !== '设有围堰或者其他围堵液体流动的建造物。'}>
                <Radio style={{ width: '30%' }} value={0}>
                  最大直径
                </Radio>
                <Radio style={{ width: '30%' }} value={1}>
                  最大面积
                </Radio>
              </Radio.Group>
            </Form.Item>
            {unitValue == 0 ? (
              <div style={{ display: 'flex', paddingLeft: 32 }}>
                <Form.Item name="maxDiameter" style={{ flex: 4, marginRight: 16 }}>
                  <Input disabled={setValue !== '设有围堰或者其他围堵液体流动的建造物。'} />
                </Form.Item>
                <Form.Item name="maxDiameterUnit" style={{ flex: 1 }}>
                  <Select
                    disabled={setValue !== '设有围堰或者其他围堵液体流动的建造物。'}
                    suffixIcon={<span className={style['suffixIcon']} />}
                    style={{ background: 'rgba(175,190,204,0.2)', border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="meters">meters</Option>
                    <Option value="cm">cm</Option>
                    <Option value="mm">mm</Option>
                  </Select>
                </Form.Item>
              </div>
            ) : (
              <div style={{ display: 'flex', paddingLeft: 32 }}>
                <Form.Item name="maxArea" style={{ flex: 4, marginRight: 16 }}>
                  <Input disabled={setValue !== '设有围堰或者其他围堵液体流动的建造物。'} />
                </Form.Item>
                <Form.Item name="maxAreaUnit" style={{ flex: 1 }}>
                  <Select disabled={setValue !== '设有围堰或者其他围堵液体流动的建造物。'} suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="㎡">m</Option>
                  </Select>
                </Form.Item>
              </div>
            )}
          </div>
          <div className={style['form-item']}>
            <div style={{ marginBottom: 20 }}>选择地面类型:</div>
            <Form.Item name="situation" label="地面情况">
              <Select
                onChange={e => {
                  this.setSituationValue(e);
                }}
                value={situationValue}
                suffixIcon={<span className={style['suffixIcon']} />}>
                {situation.map((item, index) => {
                  return (
                    <Option key={index} value={item}>
                      {item}
                    </Option>
                  );
                })}
              </Select>
            </Form.Item>
            <Form.Item label="表面热导系数" style={{ marginBottom: 0, display: situationValue == '自定义' ? 'flex' : 'none' }}>
              <div style={{ display: 'flex' }}>
                <Form.Item style={{ flex: 3, marginRight: 16 }}>
                  <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
                </Form.Item>
                <Form.Item style={{ flex: 1 }}>
                  <div>W/(m*K)</div>
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item label="表面热扩散系数" style={{ marginBottom: 0, display: situationValue == '自定义' ? 'flex' : 'none' }}>
              <div style={{ display: 'flex' }}>
                <Form.Item style={{ flex: 3, marginRight: 16 }}>
                  <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
                </Form.Item>
                <Form.Item style={{ flex: 1 }}>
                  <div>m**2/s</div>
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item label="地面温度" style={{ marginBottom: 0 }}>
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
            <Form.Item name="same" style={{ paddingLeft: 128 }}>
              <Checkbox>与环境温度相同</Checkbox>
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

export default stepFive;
