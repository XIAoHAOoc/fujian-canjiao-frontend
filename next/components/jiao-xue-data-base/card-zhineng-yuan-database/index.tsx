import React from 'react';
import style from './index.module.css';
import EventDetails from './EventDetails';
import data from './data.json';

const FjcjCardIntelligentDatabase = (props) => {  
  return (
    <div className={style['container']}>
      <EventDetails data={data} width={520} background={'RGB(255,255,255,0.9)'} />
    </div>
  );
};

export default FjcjCardIntelligentDatabase;
