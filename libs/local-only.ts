const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isLocalRequest(headers: Headers): boolean {
  if (process.env.NODE_ENV !== "development") {
    return false;
  }

  const rawHost =
    headers.get("x-forwarded-host") ?? headers.get("host") ?? "";
  if (!rawHost) return false;

  // Handle IPv6 ([::1]:3000) and IPv4/hostname (localhost:3000)
  const hostname = rawHost.startsWith("[")
    ? rawHost.slice(0, rawHost.indexOf("]") + 1)
    : rawHost.split(":")[0];

  return LOCAL_HOSTS.has(hostname.toLowerCase());
}
