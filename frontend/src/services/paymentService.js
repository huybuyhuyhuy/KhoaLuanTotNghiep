import api from './api';

export async function createVnpayPayment(payload) {
  const { data } = await api.post('/payments/vnpay/create', payload);
  return data;
}

export async function verifyVnpayReturn(params) {
  const { data } = await api.get('/payments/vnpay/return', { params });
  return data;
}

export async function createMomoPayment(payload) {
  const { data } = await api.post('/payments/momo/create', payload);
  return data;
}

export async function verifyMomoReturn(params) {
  const { data } = await api.get('/payments/momo/return', { params });
  return data;
}
