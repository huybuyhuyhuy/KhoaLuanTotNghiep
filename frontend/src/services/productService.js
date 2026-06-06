import api from './api';

export const getProducts = (params) => api.get('/products', { params }).then((res) => res.data);
export const getMaterials = () => api.get('/products/materials').then((res) => res.data);
export const getProductById = (id) => api.get(`/products/${id}`).then((res) => res.data);
export const getProductFullById = (id) => api.get(`/products/full/${id}`).then((res) => res.data);
export const getProductReviews = (id, params) => api.get(`/products/${id}/reviews`, { params }).then((res) => res.data);
export const getProductReviewEligibility = (id) => api.get(`/products/${id}/reviews/eligibility`).then((res) => res.data);
export const submitProductReview = (id, payload) => api.post(`/products/${id}/reviews`, payload).then((res) => res.data);
export const getAdminReviews = (params) => api.get('/products/reviews/admin', { params }).then((res) => res.data);
export const updateAdminReview = (id, payload) => api.put(`/products/reviews/admin/${id}`, payload).then((res) => res.data);
export const createProduct = (payload) => api.post('/products', payload).then((res) => res.data);
export const updateProduct = (id, payload) => api.put(`/products/${id}`, payload).then((res) => res.data);
export const deleteProduct = (id) => api.delete(`/products/${id}`).then((res) => res.data);
export const getProductStatistics = () => api.get('/products/statistics').then((res) => res.data);
export const getProductVariants = (productId) => api.get(`/products/${productId}/variants`).then((res) => res.data);
export const uploadProductImage = (file) => {
  const formData = new FormData();
  formData.append('image', file);
  return api.post('/uploads/image', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((res) => res.data);
};
