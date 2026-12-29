/** The port of the dev app (Kubernetes), used when only the Mac's name is typed. */
const APP_PORT = '8090';
const THIS_COMPUTER = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'];

/**
 * The address a phone on the same Wi-Fi opens, from what the admin typed: a Mac's name (`Demo-Mac`), a host with or without a
 * port, or a whole URL. Null when it is no web address, or one that only works on this computer (localhost).
 */
export function phoneAddress(typed: string): string | null {
  const text = typed.trim();
  const hasScheme = /^https?:\/\//i.test(text);
  if (!text || /\s/.test(text)) {
    return null;
  }
  try {
    const url = new URL(hasScheme ? text : `http://${text}`);
    if (THIS_COMPUTER.includes(url.hostname) || url.username || url.password) {
      return null;
    }
    if (!url.hostname.includes('.') && !url.hostname.startsWith('[')) {
      url.hostname += '.local';
    }
    if (!hasScheme && !url.port) {
      url.port = APP_PORT;
    }
    return url.origin;
  } catch {
    return null;
  }
}
