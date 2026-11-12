import { CSSProperties, ReactNode } from 'react';
import styles from './index.module.scss';
import { CloseOutlined } from '@ant-design/icons';
import { isObject } from 'lodash';
import { Button, ButtonProps, Space } from 'antd';
interface Options {
  mode?: 'modal' | 'card'; // 显示模式 modal为对话框， 'card'为卡片模式
  children?: any;
  header?: boolean | null; // 头部
  title?: ReactNode | string; // 标题
  titleExpandRight?: ReactNode | string; // 标题右侧拓展
  headerExpand?: ReactNode | string; // 头顶部拓展
  footer?: boolean | ReactNode; // 值为null时不显示footer区域
  showTitle?: boolean; // 显示标题
  showClose?: boolean; // 显示右上角关闭按钮
  open?: boolean; // 控制是否显示卡片
  closeMode?: 'display' | 'destroy'; // 关闭卡片的模式 值为destroy时 关闭卡片时将进行销毁
  className?: string; // 最外层的className
  style?: CSSProperties;
  bodyClassName?: string; // 内容区域的className
  bodyStyle?: CSSProperties;
  onCancel?: () => void; // 取消按钮点击事件
  onOk?: () => void; // 确定按钮点击事件
  cancelBtnProps?: ButtonProps; // footer 取消按钮的props，
  cancelText?: string | number | ReactNode; // 取消按钮的文本
  okBtnProps?: ButtonProps; // 确定按钮的props
  okBtnText?: string | number | ReactNode; // 确定按钮的文本
}

const RenderCard = ({
  mode = 'card',
  style,
  children,
  header = true,
  title,
  titleExpandRight = null,
  headerExpand = null,
  showTitle = true,
  showClose = true,
  footer = true,
  className,
  bodyClassName,
  bodyStyle,
  open = true,
  onCancel,

  onOk,
  closeMode = 'display',
  cancelBtnProps,
  cancelText = '取消',
  okBtnProps,
  okBtnText = '确定'
}: Options) => {
  return (
    <div
      className={`w-full relative ${styles['style-layout-card']} ${
        closeMode && open ? 'flex' : 'hidden'
      } ${mode === 'modal' ? styles['style-layer-card-modal'] : ''} ${className || ''}  `}
      style={style}
    >
      {headerExpand || null}

      <div className={`${styles['title']} w-full p-5 ${header ? '' : 'hidden'} `}>
        <h2 className="text-[16px]  relative pb-3 font-amb overflow-hidden font-normal flex items-center min-h-[30px]">
          {showTitle ? title : null}
          {showClose ? (
            <p className={`${styles['close-icon']}`} onClick={onCancel}>
              <CloseOutlined />
            </p>
          ) : null}

          <p className={`${styles['title-underline']}`}></p>
          {titleExpandRight ? titleExpandRight : null}
        </h2>
      </div>
      <div className={`${styles['body']} ${bodyClassName}`} style={bodyStyle}>
        {children}
      </div>

      <span className={`${styles['angle']}`}></span>
      <span className={`${styles['angle']}`}></span>
      <span className={`${styles['angle']}`}></span>
      <span className={`${styles['angle']}`}></span>

      {footer === null ? null : (
        <footer className="p-4">
          {isObject(footer) ? (
            footer
          ) : (
            <div className="flex justify-center items-center">
              <Space>
                <Button onClick={onCancel} {...cancelBtnProps}>
                  {cancelText}
                </Button>
                <Button onClick={onOk} type="primary" {...okBtnProps}>
                  {okBtnText}
                </Button>
              </Space>
            </div>
          )}
        </footer>
      )}
    </div>
  );
};

const StyleLayoutCard = ({ open = true, closeMode = 'display', ...otherProps }: Options) => {
  return (
    <>
      {closeMode === 'destroy' ? (
        open && <RenderCard open={open} closeMode={closeMode} {...otherProps}></RenderCard>
      ) : (
        <RenderCard open={open} closeMode={closeMode} {...otherProps}></RenderCard>
      )}
    </>
  );
};

export default StyleLayoutCard;
