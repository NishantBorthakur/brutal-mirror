export interface CheckoutReturnUrlOptions {
  appOrigin: string;
  allowedExpoHosts: ReadonlySet<string>;
}

/**
 * Accept only the app's root callback URL for installed apps, Expo Go, or web.
 * The checkout URL is public, so callback destinations must not be arbitrary
 * redirects.
 */
export function validateCheckoutReturnUrl(
  value: unknown,
  options: CheckoutReturnUrlOptions,
): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) {
    return undefined;
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }

  if (url.username || url.password || url.hash) {
    return undefined;
  }

  const isRootPath = url.pathname === "" || url.pathname === "/";
  if (url.protocol === "brutalmirror:") {
    return url.host === "" && isRootPath ? url.toString() : undefined;
  }

  if (url.protocol === "exp:" || url.protocol === "exps:") {
    const isExpoGoRoot = isRootPath || url.pathname === "/--/";
    return options.allowedExpoHosts.has(url.host.toLowerCase()) && isExpoGoRoot
      ? url.toString()
      : undefined;
  }

  if (url.protocol === "http:" || url.protocol === "https:") {
    try {
      return url.origin === new URL(options.appOrigin).origin && isRootPath
        ? url.toString()
        : undefined;
    } catch {
      return undefined;
    }
  }

  return undefined;
}
