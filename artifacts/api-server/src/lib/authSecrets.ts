export function getJwtSecret(): string | null {
  for (const candidate of [process.env.JWT_SECRET, process.env.SESSION_SECRET]) {
    const secret = candidate?.trim() ?? "";
    if (secret.length >= 32) return secret;
  }
  return null;
}
