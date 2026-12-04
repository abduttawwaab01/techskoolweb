const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function isValidEmail(value) {
  return EMAIL_RE.test(value) && value.length <= 254;
}

export function isValidUuid(value) {
  return UUID_RE.test(String(value || ''));
}

export function cleanText(value, maxLength) {
  return String(value || '').trim().slice(0, maxLength);
}

export function parseAfter(value) {
  const n = Number.parseInt(value, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}

export function parseLimit(value, fallback, max) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
}

export function parseOffset(value, max = 100000) {
  const n = Number.parseInt(value, 10);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, max) : 0;
}

export async function readJson(request) {
  try {
    return { data: await request.json() };
  } catch {
    return { error: 'Invalid JSON body.' };
  }
}

export function validateSignup({ displayName, email, password, confirmPassword }) {
  const name = cleanText(displayName, 40);
  const mail = normalizeEmail(email);

  if (name.length < 2) return { error: 'Display name must be at least 2 characters.' };
  if (!isValidEmail(mail)) return { error: 'Please enter a valid email address.' };
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return { error: 'Password must be between 8 and 128 characters.' };
  }
  if (password !== confirmPassword) return { error: 'Passwords do not match.' };

  return { value: { displayName: name, email: mail, password } };
}
