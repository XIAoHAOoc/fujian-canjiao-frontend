import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio } from 'antd';
const { Option } = Select;
const { TextArea } = Input;

class stepEight extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      result: [],
      resultValue: '总结',
      stepEightForm: {
        result: '总结',
      },
    };
  }

  async componentDidMount() {
    let { sourceType } = this.props;
    let data = [];
    if (sourceType != '液池') {
      data.push('总结', '气象', '化学物质', '源', '泄漏', '结果');
    }
    this.setState({ result: data });
  }

  componentWillUnmount() { }

  setresultValue(e) {
    this.setState({
      resultValue: e.target.value,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { result, resultValue, stepEightForm } = this.state;
    const { stepsIndex, previous, next, sourceType } = this.props;
    return (
      <div className={style['form']} style={{ display: stepsIndex === 7 ? 'flex' : 'none' }}>
        <div className={style['form-title']}>结果摘要</div>
        <Form
          name="stepEight"
          colon={false}
          initialValues={stepEightForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div className={style['form-eight']}>
            <Form.Item name="result" style={{ flex: 1 }}>
              <Radio.Group value={resultValue}>
                {result.map((item, index) => {
                  return (
                    <Radio
                      onChange={e => {
                        this.setresultValue(e);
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
            <Form.Item style={{ display: 'flex', height: '500px', overflowY: 'auto' }}>
              <div className={style['form-table']} style={{ display: resultValue == '总结' ? 'flex' : 'none' }}>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>参数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>是否连续排放？</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>容器类型</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏方向</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>化学品储存方式</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>相位数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>理查德森数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>浮力</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>化学物ID号</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>化学品名称</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>CAS编号</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>液池</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>液池面积</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']} style={{ textAlign: 'center', fontSize: '13px', paddingLeft: '20px' }}>最大平均排放速率（一分钟）</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>容器量 — 质量</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>风速仪高度的风速</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>排放高度的风速</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>设定的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>计算的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>使用的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>储罐温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>环境温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>沸点</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>储存压力</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>环境气压</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>储存密度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>环境空气密度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏密度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>容器直径</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>孔径</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>扩张后的泄漏直径</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>围堰或者液池面积</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>气相比例</div>
                  </div>
                </div>
                <div className={style['form-table-center-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>值</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>是</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>卧式储罐</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>水平的</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>液化气体（加压）</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>两相</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>19.174</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>重气体</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>BRZ025</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>一氧化碳</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>630-08-0</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>否</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1300</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1649805.421</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>120</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>120</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>10.464</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1.5</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.261</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>未指定</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.073</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.073</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>132.8</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>298.18</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>82</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>100</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>803</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1.167</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>8.246</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>100</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>50</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>493.414</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.785</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.502</div>
                  </div>
                </div>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>单位</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m**2</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>g/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kilograms</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kilograms</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>seconds</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>seconds</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>atm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>atm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kg/m**3</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kg/m**3</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kg/m**3</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>cm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>cm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>cm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m**2</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                </div>
              </div>
              <div className={style['form-table']} style={{ display: resultValue == '气象' ? 'flex' : 'none' }}>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>参数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>名称</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>压力</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>湿度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>风速仪高度的风速</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏高度的风速</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>地表粗糙度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>稳定度等级</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>风速计高度</div>
                  </div>
                </div>
                <div className={style['form-table-center-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>值</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>50</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>298.18</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1.5</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.261</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.03</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>10</div>
                  </div>
                </div>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>单位</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>atm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>%</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>meters</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>meters</div>
                  </div>
                </div>
              </div>
              <div className={style['form-table']} style={{ display: resultValue == '化学物质' ? 'flex' : 'none' }}>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>参数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>化学物ID号</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>化学品名称</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>CAS号</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>比热比</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>蒸发热</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>沸点</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>摩尔质量</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>临界温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>气体等压热容</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>液体热熔</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>液体密度</div>
                  </div>
                </div>
                <div className={style['form-table-center-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>值</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>BRZ025</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>一氧化碳</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>630-08-0</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1.4</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>216000</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>82</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>28.001</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>132.9</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>1047</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>2135</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>803</div>
                  </div>
                </div>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>单位</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>J/kg</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>g/g-mole</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>J/kg K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>J/kg K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kg/m**3</div>
                  </div>
                </div>
              </div>
              <div className={style['form-table']} style={{ display: resultValue == '源' ? 'flex' : 'none' }}>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>参数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>污染源ID号</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>污染源描述</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>X坐标</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>Y坐标</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>容器类型</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>化学品的储存方式</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>管道内的化学品量</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>储存温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>储存压力</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>管道直径</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>孔径</div>
                  </div>
                </div>
                <div className={style['form-table-center-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>值</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>4PKCF001</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>有限管道</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>液化气体（加压）</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>120</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>132.8</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>29.775</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>50</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>50</div>
                  </div>
                </div>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>单位</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>meters</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>meters</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kilograms</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>atm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>cm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>cm</div>
                  </div>
                </div>
              </div>
              <div className={style['form-table']} style={{ display: resultValue == '泄漏' ? 'flex' : 'none' }}>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>参数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏的方向</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>设定的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>计算的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>使用的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏高度</div>
                  </div>
                </div>
                <div className={style['form-table-center-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>值</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>水平的</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>指定的</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.133</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.133</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0</div>
                  </div>
                </div>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>单位</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>seconds</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>seconds</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>meters</div>
                  </div>
                </div>
              </div>
              <div className={style['form-table']} style={{ display: resultValue == '结果' ? 'flex' : 'none' }}>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>参数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>浮力</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>相位数</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']} style={{ textAlign: 'center', fontSize: '13px', paddingLeft: '20px' }} c    >最大平均排放速率（一分钟）</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏温度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>扩张后的泄漏直径</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>气相比例</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>泄漏密度</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>计算的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>使用的泄漏时间</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>围堰或者液池面积</div>
                  </div>
                </div>
                <div className={style['form-table-center-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>值</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>重气体</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>两相</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>900240.576</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>82</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>493.414</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.502</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>8.246</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.133</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.133</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>0.785</div>
                  </div>
                </div>
                <div className={style['form-table-content']}>
                  <div className={style['form-table-header']}>
                    <div className={style['header-word']}>单位</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>g/s</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>K</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>cm</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}></div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>kg/m**3</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>seconds</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>seconds</div>
                  </div>
                  <div className={style['body-content']}>
                    <div className={style['body-content-value']}>m**2</div>
                  </div>
                </div>
              </div>
            </Form.Item >
          </div >
          <div className={style['btn']}>
            <Button
              style={{ marginRight: 8, display: stepsIndex === 0 ? 'none' : 'inline-block' }}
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
              }}>
              开始计算
            </Button>
            <Button
              onClick={() => {
                this.props.data.getCancelCount();
              }}>
              取消
            </Button>
          </div>
        </Form >
      </div >
    );
  }
}

export default stepEight;
