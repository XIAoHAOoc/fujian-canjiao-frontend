import { DataSource, DataSourceOptions } from 'typeorm';
import * as fse from 'fs-extra';
import * as path from 'path';

export const dataSourceOptions: DataSourceOptions = {
  type: 'mariadb',
  name: 'default',
  host: process.env.mysql_host || '10.10.1.120',
  port: Number(process.env.mysql_port) || 3306,
  username: process.env.mysql_username || 'scet',
  password: process.env.mysql_password || 'qwe123!@#',
  database: process.env.mysql_database || 'fujian_canjiao',
  entities: [__dirname + '/entities/**/*{.ts,.js}'],
  synchronize: true,
  logging: false,
  ssl: process.env.mysql_ssl
    ? { ca: fse.readFileSync(path.resolve(__dirname, '../cert/ca-cert.pem')) }
    : undefined
  // timezone: process.env.timezone || '+00:00'
};
