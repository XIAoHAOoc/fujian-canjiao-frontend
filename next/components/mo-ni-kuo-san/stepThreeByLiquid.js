import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio } from 'antd';
const { Option } = Select;

class stepThreeByLiquid extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      tankType: ['液池面积', '液池直径'], // 污染源类型
      tankTypeValue: '液池面积',
      liquidType: ['总质量', '液池面积', '液池的平均深度'], // 污染源类型
      liquidTypeValue: '总质量',
      stepThreeForm: {
        tankType: '液池面积',
        liquidType: '总质量',
        length: 0,
        lengthUnit: 'meters',
        diameter: 0,
        diameterUnit: 'meters',
        heightGround: 0,
        heightGroundUnit: 'meters',
        volume: 0,
        volumeUnit: 'm³',
      },
    };
  }

  async componentDidMount() { }

  componentWillUnmount() { }

  setTankTypeValue(e) {
    this.setState({
      tankTypeValue: e.target.value,
    });
  }

  setLiquidTypeValue(e) {
    this.setState({
      liquidTypeValue: e.target.value,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { tankType, stepThreeForm, tankTypeValue, liquidType, liquidTypeValue } = this.state;
    const { stepsIndex, previous, next, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType === '液池' && stepsIndex === 2) ? 'flex' : 'none' }}>
        <div className={style['form-title']}>液池的尺寸</div>
        <Form
          name="stepThree"
          colon={false}
          initialValues={stepThreeForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div style={{ margin: '10px 0px', color: '#c5d6e6', fontSize: '16px' }}>描述储存容器的规格.</div>
          <Form.Item name="tankType" label="">
            <Radio.Group value={tankTypeValue}>
              {tankType.map((item, index) => {
                return (
                  <Radio
                    onChange={e => {
                      this.setTankTypeValue(e);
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
          <Form.Item label="" style={{ marginBottom: 0, display: tankTypeValue != '球式储罐' ? 'flex' : 'none' }}>
            <div style={{ display: 'flex' }}>
              <Form.Item name="length" style={{ flex: 3, marginRight: 16 }}>
                <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
              </Form.Item>
              <Form.Item name="lengthUnit" style={{ flex: 1 }}>
                <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                  <Option value="m**2">m**2</Option>
                  <Option value="cm">cm</Option>
                  <Option value="mm">mm</Option>
                  <Option value="km">km</Option>
                  <Option value="yards">yards</Option>
                  <Option value="feet">feet</Option>
                  <Option value="inches">inches</Option>
                  <Option value="miles">miles</Option>
                </Select>
              </Form.Item>
            </div>
          </Form.Item>
          <div style={{ margin: '10px 0px', color: '#c5d6e6', fontSize: '16px' }}>液池中储存了多少化学品？</div>
          <Form.Item name="liquidType" label="">
            <Radio.Group value={liquidTypeValue}>
              {liquidType.map((item, index) => {
                return (
                  <Radio
                    onChange={e => {
                      this.setLiquidTypeValue(e);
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
          <div style={{ margin: '10px 0px', color: '#c5d6e6', fontSize: '16px' }}>液池内的化学品总量</div>
          <Form.Item label="" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex' }}>
              <Form.Item name="diameter" style={{ flex: 3, marginRight: 16 }}>
                <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
              </Form.Item>
              <Form.Item name="diameterUnit" style={{ flex: 1 }}>
                <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                  <Option value="kilogram">kilogram</Option>
                  <Option value="cm">cm</Option>
                  <Option value="mm">mm</Option>
                  <Option value="km">km</Option>
                  <Option value="yards">yards</Option>
                  <Option value="feet">feet</Option>
                  <Option value="inches">inches</Option>
                  <Option value="miles">miles</Option>
                </Select>
              </Form.Item>
            </div>
          </Form.Item>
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

export default stepThreeByLiquid;
