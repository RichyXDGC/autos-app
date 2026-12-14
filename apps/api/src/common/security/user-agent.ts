export interface ParsedUserAgent {
  browser: string | null;
  os: string | null;
}

/**
 * Parser ligero y determinista de User-Agent. No pretende ser exhaustivo:
 * identifica los navegadores y sistemas más habituales para mostrar información
 * legible en auditoría sin añadir dependencias.
 */
export function parseUserAgent(userAgent: string | null | undefined): ParsedUserAgent {
  if (!userAgent) {
    return { browser: null, os: null };
  }

  const ua = userAgent.slice(0, 512);

  return {
    browser: detectBrowser(ua),
    os: detectOs(ua),
  };
}

function detectBrowser(ua: string): string {
  if (/Edg(?:e|A|iOS)?\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/SamsungBrowser\//i.test(ua)) return 'Samsung Internet';
  if (/Firefox\/|FxiOS\//i.test(ua)) return 'Firefox';
  if (/CriOS\//i.test(ua)) return 'Chrome';
  if (/Chrome\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua)) return 'Safari';
  if (/curl\//i.test(ua)) return 'curl';
  if (/PostmanRuntime\//i.test(ua)) return 'Postman';
  if (/node-fetch\//i.test(ua)) return 'node-fetch';
  return 'Otro';
}

function detectOs(ua: string): string {
  if (/Windows NT 10\.0/i.test(ua)) return 'Windows 10/11';
  if (/Windows NT 6\.3/i.test(ua)) return 'Windows 8.1';
  if (/Windows NT 6\.2/i.test(ua)) return 'Windows 8';
  if (/Windows NT 6\.1/i.test(ua)) return 'Windows 7';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPod/i.test(ua)) return 'iOS';
  if (/iPad/i.test(ua)) return 'iPadOS';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Otro';
}
