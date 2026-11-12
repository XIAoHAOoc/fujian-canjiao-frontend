import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import DiffuseMTNew from './MTDiffuseNew';

const FjcjSimulatedDiffusion = (props) => {
  return (
    <div className={style['container']}>
      <DiffuseMTNew width={512} background={'rgba(16,27,41,0.8600)'} />
    </div>
  );
};

export default FjcjSimulatedDiffusion;
