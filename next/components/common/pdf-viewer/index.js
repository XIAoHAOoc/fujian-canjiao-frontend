import { LitElement, html, } from 'lit-element';

function debounce(fn, delay) {
  let timerId;
  var count = 0;

  return function (...args) {
    if (timerId) {
      clearTimeout(timerId);
    }
    if (count === 0) {
      // 第一次立即执行
      fn.apply(...args);
      count++;
    } else {
      timerId = setTimeout(() => {
        fn(...args);
        timerId = null;
        count++;
      }, delay);
    }
  };
}

// 服务端渲染的pdf阅读器
class PDFViewer extends LitElement {
  constructor() {
    super();
    this.page = 1;
    this.zoomLevel = 6;
    this.loading = true;
    this.ac = new AbortController();
  }

  static get properties() {
    return {
      title: { type: String },
      src: { type: String },
      url: { type: String },
      pageCount: { type: Number },
      pdfDocument: { type: Object },
      page: { type: Number },
      close: { type: Object },
      zoomLevel: { type: Number },
      loading: { type: Boolean },
    };
  }

  closeWin() {
    let myEvent = new CustomEvent('closepdf', {
      detail: { message: 'ShowPDF happened.' },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(myEvent);
  }

  getNumPages() {
    fetch(this.src)
      .then(res => res.json())
      .then(json => {
        if (json.data) {
          this.pageCount = json.data.numPages;
        }
      });
  }

  firstUpdated(changedProperties) {
    console.log("jjj就将计就计");
    console.log(changedProperties);
    this.page = 1;
    this.getNumPages();
    this.loadPage();
  }

  disconnectedCallback() {
    this?.ac?.abort();
  }

  _handlePageChange(e) {
    let page = Math.min(Math.max(Number(e.target.value), 1), this.pageCount);
    requestAnimationFrame(() => {
      if (this.page !== page) {
        this.page = page;
        this.ac.abort();

        this.loading = true;
        this.loadPage();
      } else {
        this.page = page;
      }
    });
  }

  nextPage = debounce(() => {
    this.ac.abort();
    if (this.page + 1 > this.pageCount) {
      this.page = this.pageCount;
    } else {
      this.loading = true;

      this.page = this.page + 1;
      this.loadPage();
    }
  }, 300);

  prevPage = debounce(() => {
    this.ac.abort();
    if (this.page - 1 > 0) {
      this.loading = true;

      this.page = this.page - 1;
      this.loadPage();
    } else {
      this.page = 1;
    }
  }, 300);

  zoomIn() {
    this.zoomLevel = Math.min(this.zoomLevel + 1, 10);
  }

  zoomOut() {
    this.zoomLevel = Math.max(this.zoomLevel - 1, 0);
  }

  test() {
    this.loading = false;
  }

  _handleImgError() {
    this.url = null;
    this.loading = false;
  }

  loadPage = async () => {
    this?.ac?.abort();
    this.ac = new AbortController();

    const res = await fetch(this.src + '/' + (this.page || 1), { signal: this.ac.signal });
    const blob = await res.blob();
    this.url = URL.createObjectURL(blob);
  };

  render() {
    return html`
    :host {
      display: flex;
    }
    
    .pdf-viewer { 
      top: 0px;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 102;
      width: 850px; 
      height: 590px;
      display: flex;
      justify-content: flex-start;
      flex-direction: column;
      background: rgba(82, 86, 89, 0.8);
    }
    
    .loading {
      position: absolute;
      top: 54px;
      bottom: 0;
      left: 300px;
      right: 0;
      z-index: 103;
      width: 100%;
      height: 100%;
      display: flex;
      justify-content: flex-start;
      flex-direction: column;
      background: rgba(82, 86, 89, 0.8);
    }
    input[type='number'] {
      &::-webkit-outer-spin-button,
      &::-webkit-inner-spin-button {
        -webkit-appearance: none;
      } 
      -moz-appearance: textfield;
    }
    .content {
      padding: 0 26px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: 54px;
      background: #222;
      box-sizing: border-box;
      flex-shrink: 0;
    }
    
    .page-control {
      display: flex;
      align-items: center;
    }
    
    .title {
      flex: 1;
      font-size: 20px;
      font-weight: bold;
      color: #ffffff;
      text-align: center;
    }
    
    .close {
      cursor: pointer;
      display: flex;
      align-items: center; 
    }
    
    .img-box {
      display: flex;
      flex: 1;
      height: 100%;
      width: 100%;
      display: flex;
      justify-content: center;
      align-items: flex-end;
      overflow-y: scroll;
    }
    
    .pdfpage {
      object-fit: contain;
      user-select: none;
      transition: height 0.3s; 
      height: 100%;
      transform-origin: 50% 0%; 
      transition: all 0.3s;
      background-color: #fff;
    }
    .fail {
      height: 100%;
      width: 40%;
      background-color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .buttons {
      position: absolute;
      bottom: 40px;
      right: 20px;
      display: flex;
      flex-direction: column;
      height: 80px;
      align-items: center;
      justify-content: space-between;
    }
    
    .zoom {
      height: 36px;
      width: 36px;
      background-color: #ffffff;
      border-radius: 25px; 
      font-size: 30px;
      text-align: center;
      line-height: 36px;
      cursor: pointer;
    }
    
      <div class="pdf-viewer">
        ${this.loading ? html`<page-loading style="pointer-events:none;z-index:103"></page-loading>` : null} 
        <div class="content"> 
          <div class="page-control" style="color:#fff;">
            <div class="close" @click="${this.prevPage}">
              <svg
                t="1603700811522"
                class="icon"
                viewBox="0 0 1024 1024"
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                p-id="4824"
                width="200"
                height="200"
                style="height:20px;width:20px;fill:#fff"
              >
                <path d="M752.4 172.6L413 512l339.4 339.4-70.7 70.7L271.6 512l410.1-410.1 70.7 70.7z" fill="" p-id="4825"></path>
              </svg>
            </div>
            <div>
              <input
                type="number"
                .value="${this.page}"
                style="width:20px;text-align:center;"
                oninput="if(value > ${this.pageCount}){value=${this.pageCount}} else if( value < 1 ){value = 1}"
                @change="${this._handlePageChange}"
              /><span style="user-select:none;">/${this.pageCount}</span>
            </div>
            <div class="close" @click="${this.nextPage}">
              <svg
                t="1603700835299"
                class="icon"
                viewBox="0 0 1024 1024"
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                p-id="1697"
                width="200"
                height="200"
                style="height:20px;width:20px;fill:#fff"
              >
                <path d="M342.3 101.9L752.4 512 342.3 922.1l-70.7-70.7L611 512 271.6 172.6l70.7-70.7z" fill="" p-id="1698"></path>
              </svg>
            </div>
          </div> 
          <div class="title">${this.title}</div>  
        </div>

        <div class="img-box">
          ${this.url
        ? html`<img @load="${this.test}" src="${this.url}" @error="${this._handleImgError}" class="pdfpage" style="transform:scale(${1 + this.zoomLevel * 0.2});" />`
        : this.loading
          ? null
          : html`<div class="fail">加载失败</div>`}
        </div>
        <div class="buttons">
          <div class="zoom" @click="${this.zoomIn}">
            <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24">
              <path d="M0 0h24v24H0z" fill="none" />
              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
            </svg>
          </div>
          <div class="zoom" @click="${this.zoomOut}">
            <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24">
              <path d="M0 0h24v24H0z" fill="none" />
              <path d="M19 13H5v-2h14v2z" />
            </svg>
          </div>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('pdf-viewer-embedded')) {
  customElements.define('pdf-viewer-embedded', PDFViewer);
}
