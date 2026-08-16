const BASE = import.meta.env.VITE_API_URL || 'https://rgaccountbackend.onrender.com';

/**
 * Short-lived re-authentication grant (spec §15).
 *
 * Deliberately in memory only. Persisting it would keep the elevation alive across
 * reloads and other tabs, which is the opposite of what a step-up control is for —
 * closing the tab should end it.
 */
let reauthToken = null;
export const setReauthToken = (t) => { reauthToken = t; };
export const clearReauthToken = () => { reauthToken = null; };

/** Tiny fetch wrapper: JSON in/out, bearer token, typed error, 401 → forced logout. */
async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('ownerToken');
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(reauthToken ? { 'X-Reauth-Token': reauthToken } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // A missing re-authentication is a 401, but it must NOT be treated as a dead session
    // — logging the operator out because they were asked to confirm a password would
    // lose their place and teach them to avoid the control entirely.
    if (data.code === 'REAUTH_REQUIRED') {
      reauthToken = null;
      const err = new Error(data.message || 'Re-authentication required');
      err.code = data.code;
      err.reason = data.reason;
      err.status = res.status;
      throw err;
    }
    // Only an UNEXPLAINED 401 means the session is gone. A 401 that carries a code is a
    // specific, expected refusal the caller can act on — signing the operator out for a
    // mistyped step-up password would throw away their work for an ordinary typo.
    if (res.status === 401 && token && !data.code) {
      localStorage.removeItem('ownerToken');
      window.location.reload();
    }
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.code = data.code;
    err.reason = data.reason;
    err.status = res.status;
    throw err;
  }
  return data;
}

/**
 * Fetch a binary document and hand it to the browser as a download.
 *
 * A plain <a href> cannot be used: the endpoint needs the bearer token, and an anchor
 * sends no Authorization header. So the file is fetched, turned into an object URL, and
 * clicked synthetically. The object URL is revoked afterwards — leaking one pins the
 * whole blob in memory for the life of the tab.
 */
async function download(path, fallbackName = 'download') {
  const token = localStorage.getItem('ownerToken');
  const res = await fetch(BASE + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) {
      localStorage.removeItem('ownerToken');
      window.location.reload();
    }
    throw new Error(data.message || `Download failed (${res.status})`);
  }

  // Prefer the filename the server chose.
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/);
  const name = match ? match[1] : fallbackName;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return name;
}

export const api = {
  get: (path) => request(path),
  download,
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  // Revocations carry a mandatory reason, so DELETE sends a body.
  delete: (path, body) => request(path, { method: 'DELETE', body }),
};
