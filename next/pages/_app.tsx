import '../styles/varliable.css';
import '../styles/globals.css';
import '../styles/antd.scss';
import '../styles/antd.style.scss';

function MyApp({ Component, pageProps }) {
  const getLayout = Component.getLayout || ((page) => page);

  return <>{getLayout(<Component {...pageProps} />)}</>;
}

export default MyApp;
