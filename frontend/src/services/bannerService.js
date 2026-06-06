import api from './api';

export const getBanners = (params) => api.get('/banners', { params }).then((res) => res.data);
export const getAdminBanners = () => api.get('/banners/admin').then((res) => res.data);
export const createBanner = (payload) => api.post('/banners', payload).then((res) => res.data);
export const updateBanner = (id, payload) => api.put(`/banners/${id}`, payload).then((res) => res.data);
export const deleteBanner = (id) => api.delete(`/banners/${id}`).then((res) => res.data);
