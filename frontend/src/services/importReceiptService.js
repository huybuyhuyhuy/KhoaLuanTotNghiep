import api from './api';

export const getImportReceipts = (params) => api.get('/import-receipts', { params }).then((res) => res.data);
export const getImportReceiptById = (id) => api.get(`/import-receipts/${id}`).then((res) => res.data);
export const createImportReceipt = (payload) => api.post('/import-receipts', payload).then((res) => res.data);
export const getImportReceiptStatistics = () => api.get('/import-receipts/statistics').then((res) => res.data);
export const getImportHistory = (params) => api.get('/import-receipts/history', { params }).then((res) => res.data);
