/* 加载动画 */
import React from 'react';

import { Spin ,Skeleton} from 'antd';

const styles = {
  container: {
    position: 'absolute',
    height: '100%',
    width: '100%',
    background: 'rgba(0,0,0,0.6)',
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};

export const SkeletonLoading = () => {
  return (
<div style={{padding:'20px'}}><Skeleton  active  paragraph={{ rows: 5 }}></Skeleton></div>
  );
};

export const LoadingFade = () => {
  return null;
};

export const SkeletonLoadingSmall = () => {
  return (
    <div style={{ ...styles.container, background: 'transparent' }}>
      <Spin size="large" />
    </div>
  );
};

// export const Loadingwrapper = () => {
//   return (
//     <div style={styles.container}>
//       <Spin size="large" />
//     </div>
//   );
// };

export default SkeletonLoading;
