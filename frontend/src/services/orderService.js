import api from './api';

export async function getMyOrders() {
  const { data } = await api.get('/orders/me');
  return data;
}

export async function getOrders(params = {}) {
  const { data } = await api.get('/orders', { params });
  return data;
}

export async function getOrderStats() {
  const { data } = await api.get('/orders/stats');
  return data;
}

export async function getCheckoutSummary() {
  const { data } = await api.get('/orders/checkout-summary');
  return data;
}

export async function getOrderById(id) {
  const { data } = await api.get(`/orders/${id}`);
  return data;
}

export async function updateOrderStatus(id, payload) {
  const { data } = await api.put(`/orders/${id}/status`, payload);
  return data;
}

export async function cancelOrder(id) {
  const { data } = await api.put(`/orders/${id}/cancel`);
  return data;
}

export const ORDER_STATUS_FLOW = ['Pending', 'Confirmed', 'Shipping', 'Completed', 'Cancelled'];

export const PAYMENT_STATUS_FLOW = ['Unpaid', 'Paid'];

export function getOrderStatusLabel(status) {
  const map = {
    Pending: 'Chờ duyệt',
    Waiting: 'Chờ duyệt',
    Confirmed: 'Đã xác nhận',
    Shipping: 'Đang giao',
    Completed: 'Hoàn tất',
    Cancelled: 'Đã huỷ',
  };
  return map[status] || status || '—';
}

export function getPaymentStatusLabel(status) {
  const map = {
    Unpaid: 'Chưa thanh toán',
    Paid: 'Đã thanh toán',
  };
  return map[status] || status || '—';
}

export function getOrderStatusTone(status) {
  const map = {
    Pending: 'amber',
    Waiting: 'amber',
    Confirmed: 'blue',
    Shipping: 'violet',
    Completed: 'emerald',
    Cancelled: 'rose',
  };
  return map[status] || 'slate';
}

export async function createOrder(payload) {
  const { data } = await api.post('/orders/checkout', payload);
  return data;
}
export async function deleteOrder(id) {
  const { data } = await api.delete(`/orders/${id}`);
  return data;
}
