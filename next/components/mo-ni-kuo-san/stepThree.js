import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio } from 'antd';
const { Option } = Select;

class stepThree extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      tankType: ['卧式储罐', '立式储罐', '球形储罐'], // 污染源类型
      tankTypeValue: '卧式储罐',
      stepThreeForm: {
        tankType: '卧式储罐',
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

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { tankType, stepThreeForm, tankTypeValue } = this.state;
    const { stepsIndex, previous, next, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType === '储罐' && stepsIndex === 2) ? 'flex' : 'none' }}>
        <div className={style['form-title']}>储罐规格</div>
        <Form
          name="stepThree"
          colon={false}
          initialValues={stepThreeForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <Form.Item name="tankType" label="储罐类型">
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
          <Form.Item label="储罐长度" style={{ marginBottom: 0, display: tankTypeValue != '球式储罐' ? 'flex' : 'none' }}>
            <div style={{ display: 'flex' }}>
              <Form.Item name="length" style={{ flex: 3, marginRight: 16 }}>
                <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
              </Form.Item>
              <Form.Item name="lengthUnit" style={{ flex: 1 }}>
                <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                  <Option value="meters">meters</Option>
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
          <Form.Item label="储罐直径" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex' }}>
              <Form.Item name="diameter" style={{ flex: 3, marginRight: 16 }}>
                <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
              </Form.Item>
              <Form.Item name="diameterUnit" style={{ flex: 1 }}>
                <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                  <Option value="meters">meters</Option>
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
          <Form.Item label="储罐离地高度" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex' }}>
              <Form.Item name="heightGround" style={{ flex: 3, marginRight: 16 }}>
                <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
              </Form.Item>
              <Form.Item name="heightGroundUnit" style={{ flex: 1 }}>
                <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                  <Option value="meters">meters</Option>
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
          <Form.Item label="储罐容积" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex' }}>
              <Form.Item name="volume" style={{ flex: 3, marginRight: 16 }}>
                <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
              </Form.Item>
              <Form.Item name="volumeUnit" style={{ flex: 1 }}>
                <Input style={{ background: 'rgba(175,190,204,0)' }} />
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

export default stepThree;
