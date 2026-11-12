FROM node:16 AS node-stage
WORKDIR /app
COPY package.json ./
#COPY pnpm-lock.yaml ./
COPY .npmrc ./
RUN npm install -g pnpm@7.14.1 --registry=https://registry.npmmirror.com/
RUN pnpm i

FROM node-stage AS nest-build-stage
WORKDIR /app
COPY . .
RUN npm run build

FROM node-stage AS next-build-stage
WORKDIR /app
ARG assetPrefix=$assetPrefix
ARG basePath=$basePath
ENV NODE_ENV production
ENV distDir ../dist/next/.next
COPY --from=nest-build-stage /app/dist dist
COPY . .
COPY next/public ./dist/next/public
RUN npm run build:next
RUN ls -la next
RUN ls -la dist/next

FROM node-stage AS production-stage
COPY --from=next-build-stage /app/dist .
COPY .env  ./
RUN ls -l
RUN ls -la next
RUN cat next/next.config.js
# RUN npm run prisma generate
EXPOSE 8687
ARG assetPrefix=$assetPrefix
ARG basePath=$basePath
ENV REDIS_URL redis://172.17.0.2:6379
ENV mysql_host 172.17.0.3
ENV mysql_port: 3306
ENV mysql_username: scet
ENV mysql_password: qwe123!@#
ENV mysql_database: fujian_canjiao
ENV NODE_ENV production
ENV assetPrefix ${assetPrefix}
ENV basePath ${basePath}

CMD [ "node", "src/main" ]
