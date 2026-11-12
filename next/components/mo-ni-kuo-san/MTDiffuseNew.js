import React from 'react';
import { MenuHeaderGradient } from '../common/kml/MenuHeader';
import DiffuseModelNew from './MTDiffuseModelNew';
import NewMTDiffuseModel from './NewMTDiffuseModel';
import style from './Test.module.css';

class MTDiffuseNew extends React.Component {
  constructor(props) {
    super(props);
    this.diffuse = React.createRef();
  };
  state = {
    sourceChoose: 0,
    weather: {
      WindDirection: 0,
      weatherWindir: -1
    }
  };

  async componentDidMount() { }

  componentWillUnmount() { }

  sourceCount() {
    let data = this.diffuse.current.state;
    this.setState({
      sourceChoose: 1,
      weather: {
        WindDirection: parseInt(data.MeteorologyData.WindDirection),
        weatherWindir: data.weatherWindir
      }
    });
  }

  cancelCount() {
    this.setState({ sourceChoose: 0 });
  }

  render() {
    let { sourceChoose, weather } = this.state;
    return (
      <div className={style.container}>
        <MenuHeaderGradient  >SLAB模型设置</MenuHeaderGradient>
        <div
          style={{
            overflow: 'auto',
            flex: 1,
            width: '100%',
            position: 'relative',
            height: '100%',
            display: sourceChoose == 0 ? 'flex' : 'none',
          }}>
          <DiffuseModelNew ref={this.diffuse} getSourceCount={this.sourceCount.bind(this)} data={this.props?.data} />
        </div>
        <div
          style={{
            overflow: 'auto',
            flex: 1,
            width: '100%',
            position: 'relative',
            height: '100%',
            display: sourceChoose == 1 ? 'flex' : 'none',
          }}>
          <NewMTDiffuseModel getCancelCount={this.cancelCount.bind(this)} weather={weather} data={this.props?.data} />
        </div>
      </div>
    );
  }
}

export default MTDiffuseNew;
