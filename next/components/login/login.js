/* eslint-disable no-undef */
const usernameInp = document.querySelector('#username');
const passwordInp = document.querySelector('#password');
const clearUserName = document.querySelector('#clearUserName');
const checkRead = document.querySelector('#checkRead');
// const captchaInp = document.querySelector('#captcha');

// const remeberCheck = document.querySelector('#remember_me');
const loginBtn = document.querySelector('.login-btn');
const loadingSvg = document.querySelector('svg');

const url = 'https://dev.scet.com.cn/project/fjcj/auth';
let ticket;

async function fetchCaptcha() {
  const res = await fetch(`${url}/captcha?background=#fff`, { credentials: 'include' });
  const result = await res.json();
  if (result.statusCode === 200) {
    ticket = result.ticket;
    document.querySelector('#captcha-box').innerHTML = result.data;
  }
}

const alertBox = document.querySelector('.alert-danger');
(async function () {
  const loadJsencrypt = () => {
    return new Promise((resolve, reject) => {
      const jsencryptScript = document.createElement('script');
      const jsencryptSrc = 'https://dev.scet.com.cn/project/fjcj/auth/lib/jsencrypt/jsencrypt.min.js';
      jsencryptScript.setAttribute('type', 'text/javascript');
      jsencryptScript.setAttribute('src', jsencryptSrc);
      jsencryptScript.onload = function (e) {
        resolve(JSEncrypt);
      };
      document.querySelectorAll('head')[0].appendChild(jsencryptScript);
    });
  };

  //   fetchCaptcha();

  await loadJsencrypt().then((JSEncrypt) => {
    // const remenberToken = window.localStorage.getItem('rtk');
    // let rememberInfo = {};

    // if (remenberToken) {
    //   const strs = window.atob(remenberToken).split('.');
    //   if (strs.length === 2) {
    //     rememberInfo.data = strs[0];
    //     rememberInfo.username = strs[1];

    //     usernameInp.value = rememberInfo.username;
    //     passwordInp.value = '************';
    //     remeberCheck.checked = 'checked';
    //   }
    // }

    // #region 登录请求
    function fetchLogin({ username, password }, headers) {
      if (username && password) {
        const JsEncrypt = new JSEncrypt();
        const publicKey = window.atob(
          'LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlHZk1BMEdDU3FHU0liM0RRRUJBUVVBQTRHTkFEQ0JpUUtCZ1FEOTZDa3ZPME5RVEtWemY0TG1mcWZTR2Y5QwpjblJyV2IyQlUvKy91MENINzNVMUJCdDcxaTRWZGp2cC9oMUtFd2x4bEV5aUVRbXJTRnMzYmR5SUtMS1NJcW1YCjBQWlYrRE9XRlJOaXJKR0hlUllRTHlVS0VYcUhjSG5ROXozNk9sMkZndjdBc1VYbEtRVDAzRVNkR0t3N0dlOHYKaEN1OEJObm40blRjeEN0TXhRSURBUUFCCi0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLQ=='
        );
        JsEncrypt.setPublicKey(publicKey);

        const body = {
          /* password === '************'
          ? rememberInfo.data
          :  */
          data: JsEncrypt.encrypt(
            JSON.stringify({
              username,
              password,
              iat: Date.now(),
              exp: Date.now() + 7 * 24 * 60 * 60 * 1000
            })
          )
        };

        // if (remeberCheck.checked) {
        //   window.localStorage.setItem('rtk', window.btoa(`${body.data}.${username}`));
        // } else {
        //   window.localStorage.removeItem('rtk');
        // }

        return fetch(`${url}/login`, {
          method: 'POST',
          body: JSON.stringify(body),
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json'
            // ...headers,
          }
        });
      }
    }
    //# endregion

    const show_to_close = (ele, time) => {
      ele.classList.remove('hidden');
      ele.classList.add('show');
      setTimeout(() => {
        ele.classList.remove('show');
        ele.classList.add('hidden');
      }, time);
    };

    const loginFn = async (e) => {
      if (!e.keyCode || e.keyCode === 13) {
        const username = usernameInp.value;
        const password = passwordInp.value;
        // let captcha = captchaInp.value;

        let alertTextContent = '';

        if (username === '') {
          alertTextContent += '用户名不能为空!';
        }
        if (password === '') {
          alertTextContent += '请输入登录密码!';
        }
        // if (captcha === '') {
        //   alertTextContent += '请输入验证码!';
        // }
        alertBox.innerText = alertTextContent;
        if (!username || !password) return show_to_close(alertBox, 3000);

        loginBtn.setAttribute('disabled', 'disabled');
        let token;

        // #region 发起登录
        fetchLogin({ username, password }, { ticket })
          .then((res) => {
            token = res.headers.get(`token`);
            return res.json();
          })
          .then((result) => {
            if (result.statusCode === 511 || result.statusCode === 512) {
              alertTextContent = result.message;
              //   fetchCaptcha();
            } else if (result.statusCode !== 200) {
              alertTextContent = '用户名或密码错误!';
            } else if (token) {
              const localSearch = new URLSearchParams(window.location.search);
              if (localSearch.has('redirectUrl') && localSearch.get('redirectUrl')) {
                window.location.href = `${localSearch.get('redirectUrl')}?token=${token}`;
              } else {
                window.location.href = `${window.redirectUrl}?token=${token}`;
              }
            }
          })
          .catch((error) => {
            if (error == 'TypeError: Failed to fetch') {
              alertTextContent = '服务器连接失败!';
            } else {
              alertTextContent = error;
            }
          })
          .finally(() => {
            if (alertTextContent !== '') {
              alertBox.innerText = alertTextContent;
              show_to_close(alertBox, 3000);
            }

            loginBtn.removeAttribute('disabled');
          });
        // #endregion
      }
    };
    loginBtn.addEventListener('mousedown', loginFn);

    // captchaInp.addEventListener('keyup', loginFn);
    document.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') {
        loginBtn.dispatchEvent(new Event('mousedown'));
      }
    });

    clearUserName.addEventListener('click', () => {
      usernameInp.value = '';
    });

    checkRead.addEventListener('click', () => {
      const type = passwordInp.getAttribute('type');
      let targetType;
      switch (type) {
        case 'password':
          targetType = 'text';
          break;
        default:
          targetType = 'password';
          break;
      }
      passwordInp.setAttribute('type', targetType);
    });
  });
})();
