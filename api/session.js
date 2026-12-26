import { extractNeonAuthCookies } from "@neon/auth/server";

const routes = new Map([
  ["get-session", "GET"],
  ["sign-in/email", "POST"],
  ["sign-up/email", "POST"],
  ["sign-out", "POST"],
  ["email-otp/verify-email", "POST"],
  ["email-otp/send-verification-otp", "POST"],
]);

export default async function session(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  const route = req.query.route;
  if (!routes.has(route) || routes.get(route) !== req.method) {
    return res.status(404).end();
  }

  const origin = "https://knowflow-ai-pi.vercel.app";
  const post = req.method === "POST";

  if ((post || req.headers.origin) && req.headers.origin !== origin) {
    return res.status(403).json({ message: "Unexpected sign-in origin." });
  }

  const headers = { Origin: origin };
  const cookies = extractNeonAuthCookies(
    new Headers({ cookie: req.headers.cookie || "" }),
  );
  if (cookies) headers.Cookie = cookies;

  let body;
  if (post) {
    if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) {
      return res.status(415).end();
    }

    headers["Content-Type"] = "application/json";
    body = JSON.stringify(req.body ?? {});
    if (body.length > 16384) return res.status(413).end();
  }

  try {
    const base = process.env.VITE_NEON_AUTH_URL.replace(/\/+$/, "");
    const upstream = await fetch(base + "/" + route, {
      method: req.method,
      headers,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

    const data = await upstream.text();
    const jwt = upstream.headers.get("set-auth-jwt");
    if (jwt) res.setHeader("set-auth-jwt", jwt);

    // Keep session cookies on this host and preserve upstream expiration.
    const issued = upstream.headers
      .getSetCookie()
      .filter((value) => value.startsWith("__Secure-neon-auth."))
      .map(
        (value) =>
          value.replace(
            /;\s*(domain|path|samesite|secure|httponly|partitioned)(=[^;]*)?/gi,
            "",
          ) + "; Path=/; HttpOnly; Secure; SameSite=Lax",
      );

    if (issued.length) res.setHeader("Set-Cookie", issued);
    res.setHeader("Content-Type", "application/json");
    return res.status(upstream.status).end(data);
  } catch {
    return res
      .status(502)
      .json({ message: "Sign-in service unavailable. Please retry." });
  }
}
