import React from 'react';

import IconButton from '@material-ui/core/IconButton';
import CloseIcon from '@material-ui/icons/Close';
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';

import styles from './MenuHeader.module.css';

export const MenuHeaderAnimate = props => (
  <div className={styles.container}>
    <div className={styles.gradientBorder}>
      <div className={styles.ccc}>
        {/* <LayersIcon fontSize="inherit" style={{ marginLeft: 5 }} /> */}
        <span
          // variant="subheading"
          // color="inherit"
          style={{ color: '#fff', fontSize: '1rem', flex: 1 }}>
          {props.children}
        </span>
        <IconButton
          //    color="primary"
          style={{
            // color: '#fff',
            // fontSize: 12
            //  marginLeft: -20,
            marginRight: -15,
          }}
          onClick={props.close}>
          <ChevronLeftIcon style={{ color: '#F5F5F5' }} />
        </IconButton>
      </div>
    </div>
  </div>
);

export const MenuHeaderGradient = props => {
  const Icon = props.icon;
  return (
    <div
      className={styles.container}
      style={{
        background:
          'linear-gradient(135deg,rgba(0,156,219,0.9) 0%,rgba(0,71,130,1) 100%)',
        // borderRight: '1px solid RGB(83,86,221)',
        // borderLeft: '1px solid RGB(83,86,221)'
        justifyContent: 'space-between',
        userSelect: 'none',
        width: '100%',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
      }}>
      <div className={styles.ccc}>
        {/* <LayersIcon fontSize="inherit" style={{ marginLeft: 5 }} /> */}
        <span
          // variant="subheading"
          // color="inherit"
          style={{ color: '#fff', fontSize: '1rem', flex: 1 }}>
          {props.children}
        </span>
        <IconButton
          //    color="primary"
          style={{
            // color: '#fff',
            // fontSize: 12
            //  marginLeft: -20,
            marginRight: -15,
          }}
          onClick={props.close}>
          {props.icon === 'close' ? (
            <CloseIcon style={{ color: '#F5F5F5' }} />
          ) : (
              <ChevronLeftIcon style={{ color: '#F5F5F5' }} />
            )}
        </IconButton>
      </div>
    </div>
  );
};

export const MenuHeader = props => {
  return (
    <div
      className={styles.container}
      style={{
        background: 'RGBA(32,32,32,1)',
        ...props.style,
      }}>
      <div className={styles.ccc}>
        {/* <LayersIcon fontSize="inherit" style={{ marginLeft: 5 }} /> */}
        <span
          // variant="subheading"
          // color="inherit"
          style={{ color: '#fff', fontSize: '1rem', flex: 1 }}>
          {props.children}
        </span>
        <IconButton
          //color="primary"
          style={{
            // color: '#fff',
            // fontSize: 12
            //  marginLeft: -20,
            marginRight: -15,
          }}
          onClick={props.close}>
          <ChevronLeftIcon style={{ color: '#F5F5F5' }} />
        </IconButton>
      </div>
    </div>
  );
};

export const MenuHeaderRight = props => {
  return (
    <div
      className={styles.container}
      style={{
        background: 'linear-gradient(to right, RGBA(81, 93, 245, 1), RGBA(44, 191, 155, 1) 100%)',
        ...props.style,
      }}>
      <div className={styles.ccc}>
        {/* <LayersIcon fontSize="inherit" style={{ marginLeft: 5 }} /> */}

        <IconButton
          //    color="primary"
          style={
            {
              // color: '#fff',
              // fontSize: 12
              //  marginLeft: -20,
              // marginRight: -15,
            }
          }
          onClick={props.close}>
          <CloseIcon style={{ color: '#F5F5F5' }} />
        </IconButton>
        <span
          // variant="subheading"
          // color="inherit"
          style={{ color: '#fff', fontSize: '1rem', flex: 1 }}>
          {props.children}
        </span>
      </div>
    </div>
  );
};
