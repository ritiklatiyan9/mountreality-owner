const BASE = import.meta.env.VITE_API_URL || 'https://rgaccountbackend.onrender.com';

/** Tiny fetch wrapper: JSON in/out, bearer token, typed error, 401 → forced logout. */
async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('ownerToken');
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      localStorage.removeItem('ownerToken');
      window.location.reload();
    }
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
