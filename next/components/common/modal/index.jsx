/* eslint-disable react-hooks/exhaustive-deps */
import { Modal } from 'antd';
import { useMemo } from 'react';
import styles from './index.module.css';

const CjModal = props => {
  const attrs = useMemo(() => {
    return {
      className: styles.modal,
      bodyStyle: {
        maxHeight: '100%',
        height: '100%',
      },
      style: { maxHeight: '100%' },
      width: '85%',
      getContainer: false,
      keyboard: false,
      maskClosable: false,
      destroyOnClose: true,
      ...props,
    };
  }, [{ ...props }]);

  const middleAttrs = useMemo(() => {
    return {
      className: styles.middle,
      bodyStyle: {
        maxHeight: '100%',
      },
      style: { maxHeight: '100%' },
      width: '60%',
      keyboard: false,
      maskClosable: false,
      destroyOnClose: true,
      ...props,
    };
  }, [{ ...props }]);
  const renderModal = () => { 
    switch (props?.size) {
      case 'middle':
        return <Modal {...middleAttrs}>{props?.children}</Modal>;

      default:
        return (
          <Modal {...attrs}>
            <div>{props?.children}</div>
          </Modal>
        );
    }
  };

  return renderModal();
};

export default CjModal;
