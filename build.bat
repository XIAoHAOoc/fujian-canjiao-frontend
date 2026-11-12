@echo off
echo ^+--------------------------------
echo ^|
echo ^|   福建产教线上服务器版本构建
echo ^|
echo +----------------------------------


set NODE_ENV=production;
set assetPrefix=/app/
set basePath=/app
set distDir=../dist/next/.next
set authUrl=http://211.80.233.138/auth
echo $NODE_ENV;

echo $basePath;

call npx rimraf dist
call npm run build:nest
call npx cpy cert dist
call npm run build:next
call npx cpy ./next/public ./dist
PAUSE