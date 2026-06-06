import crypto from 'crypto';
import querystring from 'querystring';
import {
  VNPAY_HASH_SECRET,
  VNPAY_PAYMENT_URL,
  VNPAY_RETURN_URL,
  VNPAY_TMN_CODE,
  MOMO_ACCESS_KEY,
  MOMO_IPN_URL,
  MOMO_PARTNER_CODE,
  MOMO_PAYMENT_URL,
  MOMO_RETURN_URL,
  MOMO_SECRET_KEY,
} from '../config/env.js';

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatVnpayDate(date = new Date()) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function sortObject(input) {
  const sorted = {};
  Object.keys(input)
    .filter((key) => input[key] !== undefined && input[key] !== null && input[key] !== '')
    .map(encodeURIComponent)
    .sort()
    .forEach((encodedKey) => {
      sorted[encodedKey] = encodeURIComponent(input[encodedKey]).replace(/%20/g, '+');
    });
  return sorted;
}

function buildVnpayQuery(sortedParams) {
  return querystring.stringify(sortedParams, null, null, {
    encodeURIComponent: (value) => value,
  });
}

function signParams(params) {
  const sorted = sortObject(params);
  const signData = buildVnpayQuery(sorted);
  const secureHash = crypto.createHmac('sha512', VNPAY_HASH_SECRET).update(Buffer.from(signData, 'utf-8')).digest('hex');
  return { secureHash, signData, sorted };
}

function createVnpayDebug({ signData, secureHash, paymentUrl }) {
  if (process.env.NODE_ENV === 'production') return undefined;
  return {
    tmnCode: VNPAY_TMN_CODE,
    returnUrl: VNPAY_RETURN_URL,
    paymentUrlBase: VNPAY_PAYMENT_URL,
    secretConfigured: Boolean(VNPAY_HASH_SECRET),
    signData,
    secureHash,
    paymentUrl,
  };
}

function getClientIp(req) {
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1')
    .toString()
    .split(',')[0]
    .replace('::ffff:', '');
  return ip === '::1' || ip === 'localhost' ? '127.0.0.1' : ip;
}

function signMomo(rawSignature) {
  return crypto.createHmac('sha256', MOMO_SECRET_KEY).update(rawSignature).digest('hex');
}

function createMomoRequestSignature(params) {
  const rawSignature = [
    `accessKey=${MOMO_ACCESS_KEY}`,
    `amount=${params.amount}`,
    `extraData=${params.extraData}`,
    `ipnUrl=${params.ipnUrl}`,
    `orderId=${params.orderId}`,
    `orderInfo=${params.orderInfo}`,
    `partnerCode=${params.partnerCode}`,
    `redirectUrl=${params.redirectUrl}`,
    `requestId=${params.requestId}`,
    `requestType=${params.requestType}`,
  ].join('&');
  return { rawSignature, signature: signMomo(rawSignature) };
}

function createMomoReturnSignature(params) {
  const rawSignature = [
    `accessKey=${MOMO_ACCESS_KEY}`,
    `amount=${params.amount || ''}`,
    `extraData=${params.extraData || ''}`,
    `message=${params.message || ''}`,
    `orderId=${params.orderId || ''}`,
    `orderInfo=${params.orderInfo || ''}`,
    `orderType=${params.orderType || ''}`,
    `partnerCode=${params.partnerCode || ''}`,
    `payType=${params.payType || ''}`,
    `requestId=${params.requestId || ''}`,
    `responseTime=${params.responseTime || ''}`,
    `resultCode=${params.resultCode || ''}`,
    `transId=${params.transId || ''}`,
  ].join('&');
  return { rawSignature, signature: signMomo(rawSignature) };
}

function createMomoDebug({ rawSignature, signature, paymentUrl, response }) {
  if (process.env.NODE_ENV === 'production') return undefined;
  return {
    partnerCode: MOMO_PARTNER_CODE,
    returnUrl: MOMO_RETURN_URL,
    paymentUrlBase: MOMO_PAYMENT_URL,
    secretConfigured: Boolean(MOMO_SECRET_KEY),
    rawSignature,
    signature,
    paymentUrl,
    resultCode: response?.resultCode,
    message: response?.message,
  };
}

export async function createVnpayPayment(req, res, next) {
  try {
    if (!VNPAY_TMN_CODE || !VNPAY_HASH_SECRET) {
      return res.fail('Chưa cấu hình VNPAY sandbox', 500);
    }

    const amount = Number(req.body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return res.fail('Số tiền thanh toán không hợp lệ', 400);

    const txnRef = `HF${Date.now()}`;
    const params = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: VNPAY_TMN_CODE,
      vnp_Amount: Math.round(amount) * 100,
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: req.body.orderInfo || `Thanh toan don hang ${txnRef}`,
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      vnp_ReturnUrl: VNPAY_RETURN_URL,
      vnp_IpAddr: getClientIp(req),
      vnp_CreateDate: formatVnpayDate(),
    };

    const { secureHash, signData, sorted } = signParams(params);
    const paymentUrl = `${VNPAY_PAYMENT_URL}?${buildVnpayQuery({ ...sorted, vnp_SecureHash: secureHash })}`;
    const debug = createVnpayDebug({ signData, secureHash, paymentUrl });

    return res.success('Tạo URL thanh toán VNPAY thành công', { paymentUrl, txnRef, debug });
  } catch (error) {
    next(error);
  }
}

export async function createMomoPayment(req, res, next) {
  try {
    if (!MOMO_PARTNER_CODE || !MOMO_ACCESS_KEY || !MOMO_SECRET_KEY) {
      return res.fail('Chưa cấu hình MoMo sandbox', 500);
    }

    const amount = Number(req.body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return res.fail('Số tiền thanh toán không hợp lệ', 400);

    const orderId = `HFMM${Date.now()}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const requestId = orderId;
    const requestType = 'captureWallet';
    const extraData = '';
    const payload = {
      partnerCode: MOMO_PARTNER_CODE,
      partnerName: 'HieuFashionShop',
      storeId: 'HieuFashionShop',
      requestId,
      amount: String(Math.round(amount)),
      orderId,
      orderInfo: req.body.orderInfo || `Thanh toan don hang ${orderId}`,
      redirectUrl: MOMO_RETURN_URL,
      ipnUrl: MOMO_IPN_URL,
      lang: 'vi',
      requestType,
      autoCapture: true,
      extraData,
      orderGroupId: '',
    };
    const { rawSignature, signature } = createMomoRequestSignature(payload);
    payload.signature = signature;

    const momoResponse = await fetch(MOMO_PAYMENT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(payload),
    });
    const responseData = await momoResponse.json().catch(() => ({}));
    if (!momoResponse.ok || Number(responseData.resultCode) !== 0 || !responseData.payUrl) {
      return res.fail(responseData.message || 'Không thể tạo thanh toán MoMo', 400, responseData);
    }

    const debug = createMomoDebug({
      rawSignature,
      signature,
      paymentUrl: responseData.payUrl,
      response: responseData,
    });

    return res.success('Tạo URL thanh toán MoMo thành công', {
      paymentUrl: responseData.payUrl,
      orderId,
      requestId,
      deeplink: responseData.deeplink || null,
      qrCodeUrl: responseData.qrCodeUrl || null,
      debug,
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyVnpayReturn(req, res, next) {
  try {
    const params = { ...req.query };
    const receivedHash = params.vnp_SecureHash;
    delete params.vnp_SecureHash;
    delete params.vnp_SecureHashType;

    const { secureHash: expectedHash, signData } = signParams(params);
    const validSignature = Boolean(receivedHash) && expectedHash === receivedHash;
    const paid = validSignature && params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';

    return res.success('Xác thực kết quả VNPAY thành công', {
      validSignature,
      paid,
      responseCode: params.vnp_ResponseCode,
      transactionStatus: params.vnp_TransactionStatus,
      txnRef: params.vnp_TxnRef,
      transactionNo: params.vnp_TransactionNo || null,
      amount: params.vnp_Amount ? Number(params.vnp_Amount) / 100 : 0,
      debug: process.env.NODE_ENV === 'production' ? undefined : {
        signData,
        receivedHash,
        expectedHash,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyMomoReturn(req, res, next) {
  try {
    const params = { ...req.query };
    const receivedSignature = params.signature;
    const { rawSignature, signature: expectedSignature } = createMomoReturnSignature(params);
    const validSignature = Boolean(receivedSignature) && receivedSignature === expectedSignature;
    const paid = validSignature && Number(params.resultCode) === 0;

    return res.success('Xác thực kết quả MoMo thành công', {
      validSignature,
      paid,
      responseCode: params.resultCode,
      message: params.message,
      orderId: params.orderId,
      requestId: params.requestId,
      transactionNo: params.transId || null,
      amount: params.amount ? Number(params.amount) : 0,
      debug: process.env.NODE_ENV === 'production' ? undefined : {
        rawSignature,
        receivedSignature,
        expectedSignature,
      },
    });
  } catch (error) {
    next(error);
  }
}
