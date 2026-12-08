/** Runtime deployment checks shared by Next.js and the production entry point. */
export function validateDeploymentEnvironment(env) {
  const mode = env.EASYCV_DEPLOYMENT_MODE || (env.NODE_ENV === "production" ? "production" : "development");
  if (!["production", "development", "test"].includes(mode)) throw new Error("Invalid EASYCV_DEPLOYMENT_MODE");
  if (env.EASYCV_BUILD_PHASE === "1" || mode !== "production") return mode;
  const secret = env.BETTER_AUTH_SECRET || "";
  if (secret.length < 32 || /^(dev-only-|replace-with-|change-me)/i.test(secret)) {
    throw new Error("Production requires a strong, non-development BETTER_AUTH_SECRET (at least 32 characters)");
  }
  for (const field of ["BETTER_AUTH_URL", "NEXT_PUBLIC_APP_URL", "EMAIL_WEBHOOK_URL"]) {
    let url;
    try { url = new URL(env[field] || ""); } catch { throw new Error(`Production requires ${field}`); }
    if (url.protocol !== "https:" || url.username || url.password) throw new Error(`Production requires an HTTPS ${field} without URL credentials`);
  }
  if (!env.DATABASE_URL || /postgres(?:ql)?:\/\/easycv:easycv@/.test(env.DATABASE_URL)) {
    throw new Error("Production requires DATABASE_URL with non-default database credentials");
  }
  if (!env.WORKER_AUTH_SECRET || env.WORKER_AUTH_SECRET.length < 32 || /^(dev-only-|replace-with-|change-me)/i.test(env.WORKER_AUTH_SECRET) || env.WORKER_AUTH_SECRET === secret) throw new Error("Production requires a separate WORKER_AUTH_SECRET of at least 32 characters");
  if (!env.DOCUMENT_WORKER_URL) throw new Error("Production requires DOCUMENT_WORKER_URL");
  return mode;
}
