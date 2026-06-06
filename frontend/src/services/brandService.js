import api from './api';

export const getBrands = (params) => api.get('/brands', { params }).then((res) => res.data);
export const getBrandById = (id) => api.get(`/brands/${id}`).then((res) => res.data);
export const createBrand = (payload) => api.post('/brands', payload).then((res) => res.data);
export const updateBrand = (id, payload) => api.put(`/brands/${id}`, payload).then((res) => res.data);
export const deleteBrand = (id) => api.delete(`/brands/${id}`).then((res) => res.data);
