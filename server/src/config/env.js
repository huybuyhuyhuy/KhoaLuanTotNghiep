import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

export const PORT = process.env.PORT || 5000;
export const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const CORS_ORIGINS = (process.env.CORS_ORIGINS || FRONTEND_URL)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const DB_HOST = process.env.DB_HOST || process.env.DB_SERVER || 'localhost';
export const DB_PORT = Number(process.env.DB_PORT || 1433);
export const DB_NAME = process.env.DB_NAME || process.env.DB_DATABASE || 'HieuFashionShopDB';
export const DB_USER = process.env.DB_USER || '';
export const DB_PASSWORD = process.env.DB_PASSWORD || '';
export const DB_INSTANCE = process.env.DB_INSTANCE || process.env.DB_INSTANCE_NAME || '';
export const DB_WINDOWS_AUTH = String(process.env.DB_WINDOWS_AUTH || 'false').toLowerCase() === 'true';
export const DB_ENCRYPT = String(process.env.DB_ENCRYPT || 'false').toLowerCase() === 'true';

export const VNPAY_TMN_CODE = process.env.VNPAY_TMN_CODE || '';
export const VNPAY_HASH_SECRET = process.env.VNPAY_HASH_SECRET || '';
export const VNPAY_PAYMENT_URL = process.env.VNPAY_PAYMENT_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
export const VNPAY_RETURN_URL = process.env.VNPAY_RETURN_URL || `${FRONTEND_URL}/payment/vnpay-return`;

export const MOMO_PARTNER_CODE = process.env.MOMO_PARTNER_CODE || '';
export const MOMO_ACCESS_KEY = process.env.MOMO_ACCESS_KEY || '';
export const MOMO_SECRET_KEY = process.env.MOMO_SECRET_KEY || '';
export const MOMO_PAYMENT_URL = process.env.MOMO_PAYMENT_URL || 'https://test-payment.momo.vn/v2/gateway/api/create';
export const MOMO_RETURN_URL = process.env.MOMO_RETURN_URL || `${FRONTEND_URL}/payment/momo-return`;
export const MOMO_IPN_URL = process.env.MOMO_IPN_URL || `${FRONTEND_URL}/payment/momo-return`;

export const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
export const AI_MODEL = process.env.AI_MODEL || 'gpt-4o-mini';
