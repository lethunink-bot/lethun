async function request(method, url, body, extra = {}) {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body !== undefined ? { 'content-type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
    ...extra,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  me: () => request('GET', '/api/auth'),
  logout: () => request('DELETE', '/api/auth'),

  profile: () => request('GET', '/api/profile'),
  updateProfile: (fields) => request('PUT', '/api/profile', fields),
  claimTeamBooks: (teamPassword) => request('POST', '/api/profile', { action: 'claim', teamPassword }),

  sharing: (id) => request('GET', `/api/books?id=${encodeURIComponent(id)}&sharing=1`),
  invite: (id, email) => request('POST', `/api/books?id=${encodeURIComponent(id)}&share=invite`, { email }),
  transferBook: (id, uid) => request('POST', `/api/books?id=${encodeURIComponent(id)}&share=transfer`, { uid }),
  sendMessage: (fields) => request('POST', '/api/contact', fields),
  deleteMyAccount: (confirm) => request('DELETE', '/api/profile', { confirm }),
  unshare: (id, who) => request('POST', `/api/books?id=${encodeURIComponent(id)}&share=remove`, who),

  admin: (view) => request('GET', `/api/admin?view=${view}`),
  adminDo: (action, fields = {}) => request('POST', '/api/admin', { action, ...fields }),

  listBooks: () => request('GET', '/api/books'),
  getBook: (id) => request('GET', `/api/books?id=${encodeURIComponent(id)}`),
  createBook: (book) => request('POST', '/api/books', { book }),
  saveBook: (id, book, etag, opts = {}) =>
    request('PUT', `/api/books?id=${encodeURIComponent(id)}`, { book, etag, ...opts }, opts.keepalive ? { keepalive: true } : {}),
  deleteBook: (id) => request('DELETE', `/api/books?id=${encodeURIComponent(id)}`),

  listVersions: (id) => request('GET', `/api/history?id=${encodeURIComponent(id)}`),
  getVersion: (id, path) => request('GET', `/api/history?id=${encodeURIComponent(id)}&v=${encodeURIComponent(path)}`),
  saveVersion: (id, book, label = '') => request('POST', `/api/history?id=${encodeURIComponent(id)}`, { book, label }),

  fonts: () => request('GET', '/api/fonts'),
  presence: (id, where, leave = false) =>
    request('POST', `/api/presence?id=${encodeURIComponent(id)}`, { where, leave }, leave ? { keepalive: true } : {}),
  ai: (body) => request('POST', '/api/ai', body),
  grammarProxy: (text, language) => request('POST', '/api/grammar', { text, language }),
  deleteFile: (path) => request('DELETE', `/api/file?p=${encodeURIComponent(path)}`),

  async upload(folder, file, { name, family, contentType } = {}) {
    const qs = new URLSearchParams({ folder, name: name || file.name || 'file' });
    if (family) qs.set('family', family);
    const res = await fetch(`/api/file?${qs}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': contentType || file.type || 'application/octet-stream' },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data.path;
  },
};

export const fileUrl = (path) => (path ? `/api/file?p=${encodeURIComponent(path)}` : '');
