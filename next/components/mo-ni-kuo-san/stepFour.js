import React from 'react';
import style from './NewMTDiffuseModel.module.css';
import { Button, Form, Input, Select, Radio } from 'antd';
const { Option } = Select;
const { TextArea } = Input;

class stepFour extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      storage: ['液化气体（加压）', '液化气体（冷冻）', '常温常压下的液体', '压缩气体'], // 污染源类型
      storageValue: '液化气体（加压）',
      textValue: '常温常压下的气体，加压液态存储。压力必须足够将气态转化为液态',
      stepFourForm: {
        storage: '液化气体（加压）',
      },
    };
  }

  async componentDidMount() { }

  componentWillUnmount() { }

  setstorageValue(e) {
    let msg = '';
    if (e.target.value == '液化气体（加压）') {
      msg = '常温常压下的气体，加压液态存储。压力必须足够将气态转化为液态';
    } else if (e.target.value == '液化气体（冷冻）') {
      msg = '常温常压下的气体，经低温冷冻后液态存储。冷冻温度必须足够将化学品由气态转化为液态';
    } else if (e.target.value == '常温常压下的液体') {
      msg = '泄漏物质以环境温度和压力条件液体存储。该选项只有当物质的沸点高于环境温度才能使用';
    } else if (e.target.value == '压缩气体') {
      msg = '泄漏物质以加压气体存储';
    }

    this.setState({
      storageValue: e.target.value,
      textValue: msg,
    });
  }

  onFinish(values) {
    this.props.setForm(values);
  }

  render() {
    const { storage, storageValue, stepFourForm, textValue } = this.state;
    const { stepsIndex, previous, next, soureType } = this.props;
    return (
      <div className={style['form']} style={{ display: (soureType !== '液池' && stepsIndex === 3) ? 'flex' : 'none' }}>
        <div className={style['form-title']}>
          <span style={{ display: 'none' }}>污染源类型</span>
          <span>储存状态</span>
        </div>
        <Form
          naem="stepFour"
          colon={false}
          initialValues={stepFourForm}
          onFinish={values => {
            this.onFinish(values);
          }}>
          <div style={{ display: 'flex' }}>
            <Form.Item name="storage" style={{ flex: 1 }}>
              <Radio.Group value={storageValue}>
                {storage.map((item, index) => {
                  return (
                    <Radio
                      onChange={e => {
                        this.setstorageValue(e);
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
            <Form.Item style={{ display: 'flex', flex: 1.4 }}>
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

export default stepFour;
