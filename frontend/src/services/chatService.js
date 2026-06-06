import api from './api';

export const sendChatMessage = (message) => api.post('/chat', { message }).then((res) => res.data);
