import React, { Component } from 'react';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();

const EventTitle = (props) => {
  return (
    <div
      style={{
        height: 60,
        backgroundImage: 'url(' + `${publicRuntimeConfig.basePath}/icon/eventBackground.png` + ')',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      <span style={{ color: '#fff', fontSize: 20 }}>{props.name}</span>
    </div>
  );
};
export default EventTitle;
