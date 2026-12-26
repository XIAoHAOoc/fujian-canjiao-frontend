# XC 码头首案三维复原

## 使用的文件

- 课堂片位于 `next/public/jiao-xue/films/quangang-1104.mp4`，另附同步字幕 `quangang-1104.zh.vtt`。影片为 1080p、25 帧每秒、170 秒，配有八个内嵌章节。影片和字幕均可独立使用。
- `next/public/jiao-xue/harbor` 包含本地 Three.js、地形影像、参数化几何、时序、镜头和交互入口。现场、软管、油膜和作业船都由三维场景绘制。播放器和实训通过同源 iframe 延迟加载模型。成片不依赖外部三维服务。
- `local/harbor-timeline.json` 对应课堂播放器的章节、观察时刻和来源。`script.mjs` 定义原旁白片段排时和字幕，`graphics.mjs` 将模型上的特征点投影为画面标注。`local/harbor-reconstruction.cjs` 包含作答格式及反馈检查。时间均以成片秒数记录，影片有时间压缩，不能将片长等同于事故持续时间。
- `local/test-harbor-model.cjs` 和 `local/test-case-learning.cjs` 分别检查几何与时序、草稿与提交。后者使用隔离测试库，需要先运行本地数据库。

## 资料和适用范围

依据[事故调查通报](https://www.quanzhou.gov.cn/zfb/xxgk/zfxxgkzl/qzdt/qzyw/201811/t20181126_794546.htm)及[新华社披露的经过](https://www.spp.gov.cn/spp/zdgz/201811/t20181126_400342.shtml)，复原两端系固、退潮叠加吃水加深、软管受拉破裂、发现泄漏、停泵关阀和停止外泄的先后关系。采用调查核定的 69.1 吨。初报 6.97 吨和法兰垫片破损曾被更正，在实训中只作为待甄别选项。

空气监测与清污进展依据[第四季度突发环境事件通报](https://www.quanzhou.gov.cn/zfb/xxgk/ztxxgk/hjbh/tfhjsj/201901/t20190131_1413896.htm)。地理参照来自 `local/verified-case-map.cjs`，为课堂定位服务。原文及链接保留其真实出处，教学画面采用缩写。地形底图沿用本地项目中的 Esri、Maxar、Earthstar Geographics、GIS User Community 影像。Three.js 许可随模型保存。

码头和渔排布局按影像辨识。地形高程、船体、管线和裂口位置采用示意尺寸。为观察相对高差，模型先按固定弧长求解软管下垂量，直线距离超过示意自由长度后才画出绷紧状态。破裂由时间轴触发。单因素演示只在破裂前生效。液流以近似重力轨迹绘制，海面着色仅用于表示残留及迁移方向。画面不能用于判定材料强度、泄漏通量、实测浓度、真实采样位置或现场处置距离。

## 本机重新渲染

课堂使用不需要以下步骤。修改镜头时，在项目根目录用 PowerShell 运行。开发环境用本机 Node.js、Edge、Playwright Core 和 FFmpeg。默认读取 `.local/movie1/anon` 中已有的 0 到 16 号中文旁白。末句删除含地名的一小段语音，其余使用原录音。两个环境音文件及配套数据保存在本机制作目录。更换机器时可分别设置 `QG_NARRATION`、`QG_BAY`、`QG_LEAK` 和 `QG_WORK` 指向对应素材。

```powershell
$env:Path = "$(Resolve-Path .local/runtime/node);$env:Path"
$env:NODE_PATH = (Resolve-Path .local/movie1/node_modules).Path
$env:FFMPEG = (Resolve-Path .local/movie1/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe).Path
$env:QG_BAY = (Resolve-Path .local/harbor-film/music-36s-*.wav).Path
$env:QG_LEAK = (Resolve-Path .local/harbor-film/music-16.5s-*.wav).Path
node --test local/test-harbor-model.cjs
$env:QG_WORK = Join-Path $PWD ('.local/harbor-film/render-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
node tools/harbor-film/capture.cjs proof 3.4 6.5 22.2 24 27.1 46.9 58.6 63.7 65.9 67.2 69.4 83 112 142
node tools/harbor-film/mix.mjs
node tools/harbor-film/capture.cjs frames 0 170
node tools/harbor-film/encode.cjs
$env:QG_WIDTH = '1280'
node tools/harbor-film/capture.cjs comparison 30:side:both 50:side:tide 50:side:cargo 50:side:both
Remove-Item Env:QG_WIDTH
```

逐帧渲染中断后，将 `QG_WORK` 指向原制作目录，重跑 `capture.cjs frames 0 170`，它会跳过已保存的完整帧。修改场景、机位、分辨率或字幕后使用新目录，避免混用旧帧。临时图片和编码文件建议留出 4 GB 空间。

`encode.cjs` 调用 `finish.cjs` 在制作目录合成 MP4，解码校验全部帧、音轨、时长和章节。检查完画面后，把影片和 `transcript.vtt` 放到上面的课堂路径并更新章节版本。四张对照图按命令中的顺序保存到模型目录，文件名依次为 `comparison-initial.jpg`、`comparison-tide.jpg`、`comparison-cargo.jpg` 和 `comparison-both.jpg`。课堂程序或校验逻辑发生变化后应重建课堂版本。

## 放映前检查

启动本机课堂，沿用上面的 Node.js 和 `NODE_PATH` 设置。首条命令从本地服务读取当前端口，在 Edge 中逐章跳转检查成片，并在三维场景中核对部件标记、处置状态和对照图。它不登录账号，也不写入教学记录。第二条命令检查学生观察单在四种宽度下的布局，用浏览器的打印样式输出 A4 文件。

```powershell
node tools/harbor-film/check.cjs
node tools/harbor-film/worksheet.cjs
```

观察单源文件是 `next/public/classroom/worksheets/xc-harbor.html`，页面直接引用课堂视频和四张管形对照图。打印文件位于 `output/pdf/XC码头三维实训观察单.pdf`，脚本同时将相同内容保存为观察单旁的 `xc-harbor.pdf`，供课堂下载。更换对照图后，请重新生成打印文件，核查所有内容在一张 A4 纸内，白色虚线与当前管形均清晰可见。
