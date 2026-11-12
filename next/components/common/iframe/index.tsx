import styles from './Iframe.module.css';

export default function HbLayoutIframe({ url }: any) {
  return (
    <div className={`${styles.container} pointer-auto`}>
      <iframe className={styles.iframe} id="inlineFrameExample" title="Inline Frame Example" src={url} />
    </div>
  );
}
