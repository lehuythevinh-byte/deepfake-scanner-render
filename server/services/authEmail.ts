import { lookup, resolveMx } from 'node:dns/promises';
import { domainToASCII } from 'node:url';

export type EmailValidationResult =
  | { valid: true; email: string; domain: string }
  | { valid: false; reason: 'invalid_format' | 'invalid_domain' | 'disposable_domain' | 'dns_unavailable' };

const DEFAULT_DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  'dispostable.com',
  'getnada.com',
  'guerrillamail.com',
  'maildrop.cc',
  'mailinator.com',
  'sharklasers.com',
  'tempmail.com',
  'yopmail.com',
]);

const COMMON_WEAK_PASSWORDS = new Set([
  'password123456',
  'password1234567',
  'qwerty123456',
  '123456789012',
  '1234567890123',
  'iloveyou12345',
  'admin12345678',
  'welcome123456',
]);

function configuredDisposableDomains(): Set<string> {
  const configured = String(process.env.DISPOSABLE_EMAIL_DOMAINS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_DISPOSABLE_DOMAINS, ...configured]);
}

export function normalizeAccountEmail(input: unknown): string {
  const raw = typeof input === 'string' ? input.trim() : '';
  const separator = raw.lastIndexOf('@');
  if (separator < 1) return raw.toLowerCase();
  const local = raw.slice(0, separator).toLowerCase();
  const domain = domainToASCII(raw.slice(separator + 1).toLowerCase());
  return domain ? local + '@' + domain : raw.toLowerCase();
}

export async function validateAccountEmail(input: unknown): Promise<EmailValidationResult> {
  const email = normalizeAccountEmail(input);
  if (!email || email.length > 254 || /[\s<>(),;:"\[\]]/.test(email)) {
    return { valid: false, reason: 'invalid_format' };
  }

  const separator = email.lastIndexOf('@');
  if (separator < 1 || separator > 64 || separator === email.length - 1) {
    return { valid: false, reason: 'invalid_format' };
  }

  const local = email.slice(0, separator);
  const domain = email.slice(separator + 1);
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_{|}~-]+$/i.test(local) ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    domain.length > 253
  ) {
    return { valid: false, reason: 'invalid_format' };
  }

  const labels = domain.split('.');
  if (
    labels.length < 2 ||
    labels.some((label) => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-') || !/^[a-z0-9-]+$/i.test(label)) ||
    !/^[a-z]{2,}$/i.test(labels[labels.length - 1])
  ) {
    return { valid: false, reason: 'invalid_domain' };
  }

  const blocked = configuredDisposableDomains();
  if ([...blocked].some((blockedDomain) => domain === blockedDomain || domain.endsWith('.' + blockedDomain))) {
    return { valid: false, reason: 'disposable_domain' };
  }

  try {
    const mxRecords = await resolveMx(domain);
    if (mxRecords.some((record) => record.exchange === '.')) {
      // RFC 7505 Null MX explicitly declares that the domain does not accept email.
      return { valid: false, reason: 'invalid_domain' };
    }
    if (mxRecords.some((record) => record.exchange)) {
      return { valid: true, email, domain };
    }
    // Domains without MX records may still receive mail via an A/AAAA fallback.
    const addresses = await lookup(domain, { all: true });
    if (addresses.length > 0) return { valid: true, email, domain };
    return { valid: false, reason: 'invalid_domain' };
  } catch (error: any) {
    const code = String(error?.code || '');
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ENONAME') {
      try {
        const addresses = await lookup(domain, { all: true });
        if (addresses.length > 0) return { valid: true, email, domain };
        return { valid: false, reason: 'invalid_domain' };
      } catch (lookupError: any) {
        const lookupCode = String(lookupError?.code || '');
        if (lookupCode === 'ENOTFOUND' || lookupCode === 'ENODATA' || lookupCode === 'ENONAME') {
          return { valid: false, reason: 'invalid_domain' };
        }
        return { valid: false, reason: 'dns_unavailable' };
      }
    }
    return { valid: false, reason: 'dns_unavailable' };
  }
}

export function validateAccountPassword(password: string, email: string): string | null {
  if (password.length < 12 || password.length > 128) {
    return 'Mật khẩu phải có từ 12 đến 128 ký tự.';
  }
  const normalized = password.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(normalized)) {
    return 'Mật khẩu quá phổ biến. Hãy chọn một cụm mật khẩu riêng.';
  }
  if (/(.)\1{7,}/.test(password) || /^(?:123456|abcdef|qwerty)/i.test(password)) {
    return 'Mật khẩu quá dễ đoán. Hãy dùng một cụm mật khẩu khác.';
  }
  const emailName = email.split('@')[0] || '';
  if (emailName.length >= 4 && normalized.includes(emailName)) {
    return 'Không nên dùng tên email trong mật khẩu.';
  }
  return null;
}

export function isAccountEmailDeliveryConfigured(): boolean {
  return Boolean(
    String(process.env.RESEND_API_KEY || '').trim() &&
    String(process.env.EMAIL_FROM || '').trim() &&
    String(process.env.APP_BASE_URL || '').trim()
  );
}

export async function sendAccountVerificationEmail(to: string, token: string): Promise<void> {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();
  const baseUrl = String(process.env.APP_BASE_URL || '').trim();

  if (!apiKey || !from || !baseUrl) {
    throw new Error('EMAIL_DELIVERY_NOT_CONFIGURED');
  }

  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error('APP_BASE_URL_INVALID');
  }
  if (
    !['http:', 'https:'].includes(base.protocol) ||
    (process.env.NODE_ENV === 'production' && base.protocol !== 'https:') ||
    base.username ||
    base.password
  ) {
    throw new Error('APP_BASE_URL_INVALID');
  }

  const verifyUrl = new URL('/api/auth/verify-email', base.origin);
  verifyUrl.searchParams.set('token', token);
  const escapedUrl = verifyUrl.toString().replace(/&/g, '&amp;');
  const html = [
    '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033;max-width:560px;margin:auto">',
    '<h2>Xác minh email – Deepfake Scanner</h2>',
    '<p>Chúng tôi nhận được yêu cầu tạo tài khoản bằng địa chỉ email này.</p>',
    '<p>Nhấn nút bên dưới để xác nhận hộp thư. Tại trang tiếp theo, chính bạn sẽ tạo mật khẩu đăng nhập.</p>',
    '<p style="margin:28px 0"><a href="' + escapedUrl + '" style="display:inline-block;background:#0ea5c6;color:#061523;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:8px">Xác minh và tạo mật khẩu</a></p>',
    '<p>Liên kết chỉ dùng một lần và hết hạn sau 30 phút. Nếu bạn không yêu cầu tạo tài khoản, hãy bỏ qua email này.</p>',
    '<p style="color:#64748b;font-size:12px">Không chuyển tiếp hoặc chia sẻ liên kết xác minh này.</p>',
    '</div>',
  ].join('');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'account-verification-' + token,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: 'Xác minh email Deepfake Scanner',
      html,
      text: 'Xác minh email và tạo mật khẩu tài khoản Deepfake Scanner: ' + verifyUrl.toString() + '\nLiên kết dùng một lần, hết hạn sau 30 phút.',
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    // Do not propagate provider response bodies: they can contain recipient or account details.
    throw new Error('EMAIL_PROVIDER_REJECTED');
  }
}
