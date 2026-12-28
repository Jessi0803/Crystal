export function isGoogleDriveImageUrl(src: string | null | undefined) {
  const value = src?.trim();
  if (!value) return false;

  try {
    const url = new URL(value.replace(/^(?:\/\/)?(?=[\w-]+\.)/, "https://"));
    const host = url.hostname.replace(/\.$/, "");
    return /(^|\.)(drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com|googledrive\.com|drive\.googleusercontent\.com)$/.test(host) ||
      (host.endsWith(".googleusercontent.com") && url.pathname.startsWith("/d/")) ||
      ((host === "googleapis.com" || host.endsWith(".googleapis.com")) && url.pathname.startsWith("/drive/"));
  } catch {
    return false;
  }
}
