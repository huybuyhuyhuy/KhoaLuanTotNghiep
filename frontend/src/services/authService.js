import api from './api';

export async function getMe() {
  const { data } = await api.get('/auth/me');
  return data;
}

export async function updateMe(payload) {
  const { data } = await api.put('/auth/me', payload);
  return data;
}

export async function uploadAvatarImage(file) {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await api.post('/uploads/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return data;
}

export async function changePassword(payload) {
  const { data } = await api.put('/auth/change-password', payload);
  return data;
}

export async function changeCustomerPassword(payload) {
  const { data } = await api.put('/auth/customer/change-password', payload);
  return data;
}

export async function login(payload) {
  const { data } = await api.post('/auth/login', payload);
  return data;
}

export async function register(payload) {
  const { data } = await api.post('/auth/register', payload);
  return data;
}
