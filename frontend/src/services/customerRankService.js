import api from './api';

export async function getCustomerRanks() {
  const { data } = await api.get('/customers/ranks');
  return data;
}

export async function createCustomerRank(payload) {
  const { data } = await api.post('/customers/ranks', payload);
  return data;
}

export async function updateCustomerRank(id, payload) {
  const { data } = await api.put(`/customers/ranks/${id}`, payload);
  return data;
}

export async function deleteCustomerRank(id) {
  const { data } = await api.delete(`/customers/ranks/${id}`);
  return data;
}
