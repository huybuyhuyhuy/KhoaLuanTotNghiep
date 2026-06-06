import api from './api';

export async function getDashboardStats() {
  const { data } = await api.get('/admin/dashboard-stats');
  return data;
}

export async function getInventoryLogs(params = {}) {
  const { data } = await api.get('/admin/inventory-logs', { params });
  return data;
}

export async function getAdminNotifications() {
  const { data } = await api.get('/admin/notifications');
  return data;
}

export async function resetShoppingData() {
  const { data } = await api.post('/admin/reset-shopping-data');
  return data;
}
