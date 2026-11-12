import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio, Checkbox, Spin } from 'antd';
const { Option } = Select;

class stepSeven extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      leakType: ['储罐上开孔', '与储罐相连的管道泄漏'],
      leakTypeValue: '与储罐相连的管道泄漏',
      storage: ['根据化学品存储量和泄漏速率计算泄漏持续时间', '用户指定持续泄漏时间'], // 污染源类型
      storageValue: '根据化学品存储量和泄漏速率计算泄漏持续时间',
      stepThreeForm: {
        leakType: '储罐上开孔',
        length: 0,
        storage: '根据化学品存储量和泄漏速率计算泄漏持续时间',
        lengthUnit: 'meters',
        diameter: 0,
        diameterUnit: 'meters',
        heightGround: 0,
        heightGroundUnit: 'meters',
        heightGroundUnit2: 'meters',
        heightGroundUnit3: 'meters',
        heightGroundUnit4: 'meters',
        volume: 0,
        volumeUnit: 'm³',
        temperature0: '',
        temperatureUnit0: 'seconds',
        temperature1: '',
        temperatureUnit1: 'seconds',
      }, 
    };
  }

  async componentDidMount() {

  }

  componentWillUnmount() { }

  setleakTypeValue(e) {
    this.setState({
      leakTypeValue: e.target.value,
    });
  }

  setStorageValue(e) {
    this.setState({
      storageValue: e.target.value,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { leakType, stepThreeForm, leakTypeValue, storage, storageValue  } = this.state;
    const { stepsIndex, previous, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType !== '液池' && stepsIndex === 6) ? 'flex' : 'none' }}> 
        <div className={style['form-title']}>泄漏特点</div>
        <Form
          name="stepThree"
          colon={false}
          initialValues={stepThreeForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div className={style['form-item']}>
            <div style={{ marginBottom: 20, display: soureType === '管道' ? 'none' : 'flex' }}>泄漏开孔在储罐上，还是与储罐相连的管道上？</div>
            <Form.Item name="leakType" label="" style={{ display: soureType === '管道' ? 'none' : 'flex' }}>
              <Radio.Group value={leakTypeValue}>
                {leakType.map((item, index) => {
                  return (
                    <Radio
                      onChange={e => {
                        this.setleakTypeValue(e);
                      }}
                      key={index}
                      value={item}>
                      {item}
                    </Radio>
                  );
                })}
              </Radio.Group>
            </Form.Item>
            <Form.Item label="泄漏系数（0-1）" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <Form.Item name="length" style={{ flex: 3, marginRight: 16 }}>
                  <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
                </Form.Item>
              </div>
            </Form.Item>
            <Form.Item label="泄漏孔径（直径）" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <Checkbox>使用管道直径</Checkbox>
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
            <Form.Item label="泄漏孔底部距离储" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{ color: '#c5d6e6', fontSize: '16px', marginRight: '10px' }}>罐底部的高度</div>
                <Form.Item name="heightGround" style={{ flex: 1, marginRight: 16 }}>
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
            <Form.Item label="管道直径" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <Form.Item name="volume" style={{ flex: 3, marginRight: 16 }}>
                  <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
                </Form.Item>
                <Form.Item name="heightGroundUnit2" style={{ flex: 1 }}>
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
            <Form.Item label="管道长度（储罐与管" className={style['to-long-small']} style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{ color: '#c5d6e6', fontSize: '14px' }}>道接口距泄漏口的距离）</div>
                <Form.Item name="volume" style={{ flex: 1, marginRight: 16 }}>
                  <Input style={{ background: 'rgba(175,190,204,0.2)' }} />
                </Form.Item>
                <Form.Item name="heightGroundUnit3" style={{ flex: 1 }}>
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
            <Form.Item label="管道材质" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <Form.Item style={{ flex: 4 }}>
                  <Select style={{ border: '1px solid rgba(175,190,204,0.6)' }} suffixIcon={<span className={style['suffixIcon']} />}>
                    <Option value="沥青铸铁管">沥青铸铁管</Option>
                    <Option value="铸铁管">铸铁管</Option>
                    <Option value="商用钢或锻钢管">商用钢或锻钢管</Option>
                    <Option value="水泥管">水泥管</Option>
                    <Option value="冷拔管">冷拔管</Option>
                    <Option value="镀锌铁管">镀锌铁管</Option>
                    <Option value="玻璃">玻璃</Option>
                    <Option value="塑料（PVC,ABS,聚乙烯）">塑料（PVC,ABS,聚乙烯）</Option>
                    <Option value="铆结构钢管">铆结构钢管</Option>
                    <Option value="木质管">木质管</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <div style={{ marginBottom: 0 }}>选择确定泄漏持续时间的方法：</div>
            <div style={{ display: 'flex' }}>
              <Form.Item name="storage" style={{ flex: 1 }}>
                <Radio.Group value={storageValue}>
                  {storage.map((item, index) => {
                    return (
                      <Radio
                        onChange={e => {
                          this.setStorageValue(e);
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
                <Form.Item name="temperature0" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="temperatureUnit0" style={{ flex: 1 }}>
                  <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option selected value="seconds">seconds</Option>
                    <Option value="minutes">minutes</Option>
                  </Select>
                </Form.Item>
              </div>
            </Form.Item>
            <Checkbox>指定从泄漏开始到清理完毕所需要的时间</Checkbox>
            <Form.Item label="" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex' }}>
                <Form.Item name="temperature1" style={{ flex: 3, marginRight: 16 }}>
                  <Input />
                </Form.Item>
                <Form.Item name="temperatureUnit1" style={{ flex: 1 }}>
                  <Select suffixIcon={<span className={style['suffixIcon']} />} style={{ border: '1px solid rgba(175,190,204,0.6)' }}>
                    <Option selected value="seconds">seconds</Option>
                    <Option value="minutes">minutes</Option>
                  </Select>
                </Form.Item>
              </div>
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
                  this.props.getSlabList();
                  this.state.spinLoading = true;
                  setTimeout(() => {
                    this.setState({ spinLoading: false });
                  }, 10000);
                }}>
                开始计算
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

export default stepSeven;
