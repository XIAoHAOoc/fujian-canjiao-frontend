# 完整原版课堂系统：云端部署

本目录用于部署 `codex/case-practice-review-v1` 的完整本地课堂版本。Docker 构建使用原有 `local/prepare-classroom.cjs`、锁定 npm 依赖、Next.js 页面与原版全部课堂静态资源。没有重写首页、导航、地图界面、案例演示或实验页面；后端直接调用原 Express `createApp`、`initializeSchema` 与 MariaDB，不是模拟 API。

## Railway 云主机

建两个服务。先配置 MariaDB（官方 `mariadb:10.11` 镜像），在 `/var/lib/mysql` 挂持久卷，设置 MARIADB_DATABASE=fjcj、MARIADB_USER=fjcj、MARIADB_PASSWORD 和 MARIADB_ROOT_PASSWORD（各自随机密钥，禁止公开数据库端口）。数据库服务仅私网访问。

网页服务连接 GitHub 部署分支，设置 Dockerfile 路径 `deploy/classroom.Dockerfile`（Railway 变量 `RAILWAY_DOCKERFILE_PATH`），为 `/data` 挂持久卷。设置变量：

- FJCJ_DB_HOST：MariaDB 服务私网主机名；FJCJ_DB_PORT=3306；FJCJ_DB_NAME=fjcj；FJCJ_DB_USER=fjcj。
- FJCJ_DB_PASSWORD：引用数据库服务的 MARIADB_PASSWORD，不把密码写入仓库。
- FJCJ_JWT_SECRET：独立至少 48 字符随机密钥；FJCJ_ADMIN_PASSWORD：独立 16–128 字符初始账号密码。只通过托管平台的密钥设置输入。首次启动初始化 admin；以后更改变量不会重置现有账号密码。
- FJCJ_DATA_DIR=/data；PORT=8080。
- 为网页服务生成 HTTPS 域名后，FJCJ_PUBLIC_ORIGIN 配为其精确 origin（例如 https://example.up.railway.app；不要附带 /app），或使用 Railway 自动提供的 RAILWAY_PUBLIC_DOMAIN。
- 仅在具有影像服务许可时设置 FJCJ_MAP_TILE_URL 和 FJCJ_MAP_ATTRIBUTION；缺省使用项目内置的离线地图路径。
- 健康检查路径：/app/local-api/health。教师端：/app/teacher；学生端：/app/student。

通过健康检查后还须实际登录教师与学生、检查原页面资源、创建课程/事件、运行和保存实验、重启验证数据持久化，才能确认上线。原线上历史数据库、私有 Java 后端、外部专有服务或 Windows 专用求解器不包含在仓库中；不承诺这些外部依赖在 Linux 主机可用。不要将旧 Dockerfile、旧 .env 或历史 Docker Compose 中的凭据用于该部署。

## 自有 Docker 主机

安全设置 FJCJ_DB_PASSWORD、MARIADB_ROOT_PASSWORD、FJCJ_JWT_SECRET、FJCJ_ADMIN_PASSWORD 后运行：
```bash
docker compose -f deploy/classroom.compose.yml up -d --build
```
本配置只监听主机回环口，默认地址 http://localhost:8080/app/student；公网使用管理者配置的 HTTPS 反向代理与 FJCJ_PUBLIC_ORIGIN，保留真实账号认证。数据库和附件卷需定期备份，不要执行 down -v。
