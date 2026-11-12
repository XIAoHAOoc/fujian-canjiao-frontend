import React, { Suspense } from 'react';
import styles from './EventDetails.module.css';
import AccidentArea from './accidentArea.jsx';
import EmergencyPlan from './emergencyPlan.jsx';
import InitInformation from './initInformation.jsx';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();

const EventIcon = props => {
  return (
    <div className={styles.Legend}
      onMouseOver={e => { e.target.style.cursor = 'pointer'; }}
      style={{ height: props.isMinimize ? 90 : 90 }}
    >
      {props.show ? <img
        style={{
          marginLeft: 9.3,
          marginRight: -5,
          width: '25px',
        }}
        src={`${publicRuntimeConfig.basePath}/icon/selected.png`}></img> :
        <img
          style={{
            marginLeft: 34.3,
            marginRight: -5,
          }}></img>
      }
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div><img
          style={{
            width: '35px',
            marginLeft: props.isMinimize ? 20 : 60,
            display: 'flex',
            justifyContent: 'center'
          }}
          src={props.show ?
            `${publicRuntimeConfig.basePath}/icon/${props.icon}-active.png` :
            `${publicRuntimeConfig.basePath}/icon/${props.icon}.png`}></img>
        </div>
        {!props.isMinimize && <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>{props.name}</div>}
      </div>
    </div>
  );
};

class EventDetails extends React.Component {
  state = {
    weather: [],
    selected: 'initInformation',
    menu: <InitInformation />,
    stationsData: [],
    monitorsData: [],
    isMinimize: false,
  };

  async componentDidMount() {

  }

  choiceModules(e, type) {
    let { data } = this.props;
    let menuList = {
      'initInformation': <InitInformation data={data} />,
      'accidentArea': <AccidentArea data={data} />,
      'emergencyPlan': <EmergencyPlan data={data} />,
    };
    this.setState({
      selected: type,
      menu: menuList[type],
    });
  }

  close() {
    this.setState({
      selected: null,
    });
  }

  render() {
    const { selected, menu, isMinimize } = this.state;
    let { data } = this.props;
    return (
      <div className={styles.container} style={{ width: isMinimize ? 120 : 180 }}>
        <div className={styles.border}>
          <div style={{ position: 'absolute', left: 22, top: 10, width: 1, height: 260, borderLeftStyle: 'solid', borderLeft: '1px solid rgba(255,255,255,0.5)', zIndex: -1 }} > </div>
          <div style={{ position: 'absolute', left: 202 }}>
            <Suspense fallback={<div />}>
              {selected == 'initInformation' ? <InitInformation data={data} /> : null}
              {selected == 'accidentArea' ? <AccidentArea data={data} /> : null}
              {selected == 'emergencyPlan' ? <EmergencyPlan data={data} /> : null}
            </Suspense>
          </div> 
          <div
            style={{ position: 'absolute', top: 5, right: 15, width: 20, height: 20, cursor: 'pointer', }}
            onClick={(e) => { this.setState({ isMinimize: !isMinimize }); }}>
            <img
              style={{
                marginLeft: 9.3,
                marginRight: -5,
                width: '25px',
              }}
              src={!isMinimize ? `${publicRuntimeConfig.basePath}/icon/Minimize.png` : `${publicRuntimeConfig.basePath}/icon/Maximize.png`}></img>
          </div>
          <div onClick={e => {
            this.choiceModules(e, 'initInformation');
          }}><EventIcon icon={'initInformation'} name={'事件基本信息'} show={selected == 'initInformation'} isMinimize={isMinimize} />
          </div>
          <div onClick={e => {
            this.choiceModules(e, 'accidentArea');
          }}>
            <EventIcon icon={'accidentArea'} name={'事故区域信息'} show={selected == 'accidentArea'} isMinimize={isMinimize} />
          </div>
          <div onClick={e => {
            this.choiceModules(e, 'emergencyPlan');
          }}>
            <EventIcon icon={'emergencyPlan'} name={'智能应急预案'} show={selected == 'emergencyPlan'} isMinimize={isMinimize} />
          </div>
        </div>

      </div >
    );
  }
}

export default EventDetails;
