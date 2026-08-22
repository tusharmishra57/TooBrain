import axios from 'axios';

const API_BASE = '/api';

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tb_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 � redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('tb_token');
      localStorage.removeItem('tb_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// -- Auth ----------------------------------
export const authApi = {
  signup: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/signup', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
};

// -- Brains -------------------------------
export const brainsApi = {
  list: () => api.get('/brains'),
  create: (data: { name: string; description?: string }) =>
    api.post('/brains', data),
  get: (id: string) => api.get(`/brains/${id}`),
  delete: (id: string) => api.delete(`/brains/${id}`),
};

// -- Sources ------------------------------
export const sourcesApi = {
  list: (brainId: string) => api.get(`/brains/${brainId}/sources`),
  uploadPdf: (brainId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/brains/${brainId}/sources/pdf`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  addText: (brainId: string, data: { name: string; content: string }) =>
    api.post(`/brains/${brainId}/sources/text`, data),
  addYoutube: (brainId: string, data: { name: string; youtubeUrl: string }) =>
    api.post(`/brains/${brainId}/sources/youtube`, data),
  delete: (id: string) => api.delete(`/sources/${id}`),
};

// -- Chat ---------------------------------
export const chatApi = {
  ask: (brainId: string, question: string) =>
    api.post(`/brains/${brainId}/chat`, { question }),
};
