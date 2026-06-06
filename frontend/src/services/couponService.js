import api from './api';

export async function getCoupons(params = {}) {
  const { data } = await api.get('/coupons', { params });
  return data;
}

export async function getCouponById(id) {
  const { data } = await api.get(`/coupons/${id}`);
  return data;
}

export async function createCoupon(payload) {
  const { data } = await api.post('/coupons', payload);
  return data;
}

export async function updateCoupon(id, payload) {
  const { data } = await api.put(`/coupons/${id}`, payload);
  return data;
}

export async function deleteCoupon(id) {
  const { data } = await api.delete(`/coupons/${id}`);
  return data;
}

export async function validateCoupon(payload) {
  const { data } = await api.post('/coupons/validate', payload);
  return data;
}

export async function getCouponStats(params = {}) {
  const { data } = await api.get('/coupons/stats', { params });
  return data;
}
