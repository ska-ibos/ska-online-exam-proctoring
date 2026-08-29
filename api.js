const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  const host = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
  return `http://${host}:5000/api`;
};

const API_BASE_URL = getApiBaseUrl();

const getHeaders = () => {
  const token = localStorage.getItem('exam_token');
  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const handleResponse = async (res) => {
  const contentType = res.headers.get('content-type');
  let data;

  if (contentType && contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch (e) {
      data = { error: 'Failed to parse JSON response from server' };
    }
  } else {
    const text = await res.text();
    data = { error: text || `HTTP ${res.status} ${res.statusText}` };
  }

  if (!res.ok) {
    const errorMsg =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      `Request failed with status ${res.status}`;
    const err = new Error(errorMsg);
    if (data && typeof data === 'object') {
      Object.assign(err, data);
    }
    throw err;
  }

  return data;
};

export const api = {
  get: async (endpoint) => {
    const baseUrl = getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      return await handleResponse(res);
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error(`Unable to connect to backend server at ${baseUrl}. Please ensure the backend server is running.`);
      }
      throw err;
    }
  },

  post: async (endpoint, body) => {
    const baseUrl = getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(body),
      });
      return await handleResponse(res);
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error(`Unable to connect to backend server at ${baseUrl}. Please ensure the backend server is running.`);
      }
      throw err;
    }
  },

  put: async (endpoint, body) => {
    const baseUrl = getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(body),
      });
      return await handleResponse(res);
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error(`Unable to connect to backend server at ${baseUrl}. Please ensure the backend server is running.`);
      }
      throw err;
    }
  },

  delete: async (endpoint) => {
    const baseUrl = getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      return await handleResponse(res);
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error(`Unable to connect to backend server at ${baseUrl}. Please ensure the backend server is running.`);
      }
      throw err;
    }
  },
};
