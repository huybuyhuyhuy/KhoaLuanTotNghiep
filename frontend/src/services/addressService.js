import api from './api';

export async function getMyAddresses() {
  const { data } = await api.get('/customers/addresses');
  return data;
}

export async function createMyAddress(payload) {
  const { data } = await api.post('/customers/addresses', payload);
  return data;
}

export async function updateMyAddress(id, payload) {
  const { data } = await api.put(`/customers/addresses/${id}`, payload);
  return data;
}

export async function deleteMyAddress(id) {
  const { data } = await api.delete(`/customers/addresses/${id}`);
  return data;
}

export async function setDefaultMyAddress(id) {
  const { data } = await api.patch(`/customers/addresses/${id}/default`);
  return data;
}
