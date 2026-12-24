/** Optional free Cloudflare Turnstile check. Skipped entirely when no secret is configured. */
export async function verifyTurnstile(
  secret: string,
  token: string | undefined,
  forwardedFor: string | null,
): Promise<boolean> {
  if (!token) return false;
  try {
    const params = new URLSearchParams({ secret, response: token });
    if (forwardedFor) params.set("remoteip", forwardedFor.split(",")[0].trim());
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: params,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
