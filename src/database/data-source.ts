import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Report } from '../reports/reports.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER ?? 'postgres',
  password: process.env.POSTGRES_PASSWORD ?? 'postgres',
  database: process.env.POSTGRES_DB ?? 'reports_db',
  entities: [Report],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
});
