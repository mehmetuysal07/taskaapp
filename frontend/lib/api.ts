export const labels = {
  WAITING: 'Bekleniyor', MET: 'Karşılandı', ANALYZING: 'Analiz Ediliyor',
  SENT_TO_COMPANY: 'Firmaya Gönderildi', REJECTED: 'Reddedildi', RESOLVED: 'Sonuçlandı',
};
export type Status = keyof typeof labels;
export const statuses = Object.keys(labels) as Status[];
export type Company = { id: string; name: string; contactEmail?: string; notes?: string; _count?: { tasks: number } };
export type Task = {
  id: string; title: string; description?: string; status: Status; companyId?: string; company?: Company;
  addedBy?: string | null; performedBy?: string | null; workPerformed?: string | null;
  createdAt: string; reminderUntil?: string; statusLogs?: { id: string; toStatus: Status; changedAt: string }[];
};
export const dayKey = (date: Date) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
export const localDate = (date: string) => new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul',
}).format(new Date(date));
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
let accessToken = '';
let refreshPromise: Promise<boolean> | undefined;

async function request(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken);
  return fetch('/api' + path, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
}
async function responseData<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message;
    throw new ApiError(Array.isArray(message) ? message.join(' ') : message ?? 'İstek tamamlanamadı.', response.status);
  }
  return data;
}

export async function login(email: string, password: string) {
  const result = await responseData<{ accessToken: string }>(await request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }));
  accessToken = result.accessToken;
}
export function session() {
  if (accessToken) return Promise.resolve(true);
  if (!refreshPromise) {
    const refresh = async () => {
      const response = await request('/auth/refresh', { method: 'POST' });
      if (response.status === 401) return false;
      accessToken = (await responseData<{ accessToken: string }>(response)).accessToken;
      return true;
    };
    refreshPromise = (async () => typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('tracker-session', refresh)
      : refresh())().finally(() => { refreshPromise = undefined; });
  }
  return refreshPromise;
}
export async function logout() {
  await responseData(await request('/auth/logout', { method: 'POST' }));
  accessToken = '';
}
export async function api<T>(path: string, options?: RequestInit) {
  const oldToken = accessToken;
  let response = await request(path, options);
  if (response.status === 401) {
    if (accessToken === oldToken) accessToken = '';
    if (await session()) response = await request(path, options);
    if (response.status === 401) window.location.assign('/login');
  }
  return responseData<T>(response);
}
