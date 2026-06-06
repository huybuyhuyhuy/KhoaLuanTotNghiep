import api from './api';

export const getSuppliers = (params) => api.get('/suppliers', { params }).then((res) => res.data);
export const getSupplierById = (id) => api.get(`/suppliers/${id}`).then((res) => res.data);
export const createSupplier = (payload) => api.post('/suppliers', payload).then((res) => res.data);
export const updateSupplier = (id, payload) => api.put(`/suppliers/${id}`, payload).then((res) => res.data);
export const deleteSupplier = (id) => api.delete(`/suppliers/${id}`).then((res) => res.data);
export const getSupplierStatistics = () => api.get('/suppliers/statistics').then((res) => res.data);
export const getSupplierSummary = () => api.get('/suppliers/summary').then((res) => res.data);
