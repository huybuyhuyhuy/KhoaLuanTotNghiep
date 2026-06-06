import dotenv from 'dotenv';
dotenv.config();

import sql from 'mssql';
import { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_ENCRYPT } from './env.js';

const dbConfig = {
  user: DB_USER,
  password: DB_PASSWORD,
  server: DB_HOST,
  database: DB_NAME,
  port: DB_PORT,
  options: {
    encrypt: DB_ENCRYPT,
    trustServerCertificate: true,
    useUTC: true,
  },
};

let poolPromise;

export async function getDbPool() {
  if (!poolPromise) {
    poolPromise = sql.connect(dbConfig);
  }
  return poolPromise;
}

export { sql };
export default dbConfig;
