import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio, Checkbox } from 'antd';
const { Option } = Select;
const { TextArea } = Input;

class stepFourByLiquid extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      storage: ['使用环境温度', '使用地面温度', '指定液池初始温度'], // 污染源类型
      storageValue: '使用环境温度',
      textValue: '常温常压下的气体，加压液态存储。压力必须足够将气态转化为液态',
      situation: ['水泥', '土地（含水8%）', '干涸土地', '湿地', '砂砾地', '自定义'],
      situationValue: '水泥',
      liquidPool: ['根据液池总质量和蒸发速率计算液池蒸发时间', '用户指定液池蒸发时间'],
      liquidPoolValue: '根据液池总质量和蒸发速率计算液池蒸发时间',
      stepFourForm: {
        storage: '使用环境温度',
        liquidPool: '根据液池总质量和蒸发速率计算液池蒸发时间'
      },
    };
  }

  async componentDidMount() { }

  componentWillUnmount() { }

  setStorageValue(e) {
    let msg = '';
    this.setState({
      storageValue: e.target.value,
      textValue: msg,
    });
  }

  setSituationValue(value) {
    this.setState({
      situationValue: value,
    });
  }

  setLiquidPoolValue(value) {
    this.setState({
      liquidPoolValue: value,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { storage, storageValue, stepFourForm, textValue, situation, situationValue, liquidPool, liquidPoolValue } = this.state;
    const { stepsIndex, previous, next, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType === '液池' && stepsIndex === 3) ? 'flex' : 'none' }}>
        <div className={style['form-title']}>泄漏特点</div>
        <Form
          naem="stepFour"
          colon={false}
          initialValues={stepFourForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ margin: '10px 0px', color: '#c5d6e6', fontSize: '16px' }}>选择地面类型:</div>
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
                <Form.Item name="GroundTemp" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="groundTemperatureUnit" style={{ flex: 1 }}>
                  <Select defaultValue={"K"} suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="K">K</Option>
                    <Option value="C">C</Option>
                    <Option value="F">F</Option>
                    <Option value="R">R</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item name="same" style={{ paddingLeft: 128 }}>
              <Checkbox>使用环境温度</Checkbox>
            </Form.Item>
            <div style={{ margin: '10px 0px', color: '#c5d6e6', fontSize: '16px' }}>液池初始温度：</div>
            <Form.Item name="storage" label="">
              <Radio.Group value={storageValue}>
                {storage.map((item, index) => {
                  return (
                    <Radio
                      onChange={e => {
                        this.setStorageValue(e);
                      }}
                      style={{ width: '33.33%', marginTop: 0, whiteSpace: 'nowrap' }}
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
                <Form.Item name="PoolInitialTemp" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="temperatureUnit" style={{ flex: 1 }}>
                  <Select defaultValue={"K"} suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="K">K</Option>
                    <Option value="C">C</Option>
                    <Option value="F">F</Option>
                    <Option value="R">R</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <div style={{ margin: '10px 0px', color: '#c5d6e6', fontSize: '16px' }}>选择确定液池蒸发时间的方法：</div>
            <div style={{ display: 'flex' }}>
              <Form.Item name="liquidPool" style={{ flex: 1 }}>
                <Radio.Group value={liquidPoolValue}>
                  {liquidPool.map((item, index) => {
                    return (
                      <Radio
                        onChange={e => {
                          this.setliquidPoolValue(e);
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
            </div>
            <Form.Item label="" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex' }}>
                <Form.Item name="temperature" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="temperatureTime" style={{ flex: 1 }}>
                  <Select defaultValue={"seconds"} suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option value="seconds">seconds</Option>
                    <Option value="minutes">minutes</Option>
                  </Select>
                </Form.Item>
              </div>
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
                  this.props.getSlabList();
                  this.state.spinLoading = true;
                  setTimeout(() => {
                    this.setState({ spinLoading: false });
                  }, 10000);
                }}>
                开始计算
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

export default stepFourByLiquid;
