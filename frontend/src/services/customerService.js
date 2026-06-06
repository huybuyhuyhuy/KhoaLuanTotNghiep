import api from './api';

export async function getCustomers(params = {}) {
  const { data } = await api.get('/customers', { params });
  return data;
}

export async function getCustomerById(id, includeDeleted = false) {
  const { data } = await api.get(`/customers/${id}`, { params: includeDeleted ? { includeDeleted: true } : undefined });
  return data;
}

export async function createCustomer(payload) {
  const { data } = await api.post('/customers', payload);
  return data;
}

export async function updateCustomer(id, payload) {
  const { data } = await api.put(`/customers/${id}`, payload);
  return data;
}

export async function deleteCustomer(id, payload = {}) {
  const { data } = await api.delete(`/customers/${id}`, { data: payload });
  return data;
}

export async function lockCustomer(id, payload = {}) {
  const { data } = await api.post(`/customers/${id}/lock`, payload);
  return data;
}

export async function unlockCustomer(id) {
  const { data } = await api.post(`/customers/${id}/unlock`);
  return data;
}

export async function getCustomerStatistics() {
  const { data } = await api.get('/customers/statistics');
  return data;
}

export async function getCustomerRanks() {
  const { data } = await api.get('/customers/ranks');
  return data;
}
