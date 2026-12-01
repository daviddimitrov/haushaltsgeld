/** Login über die Cognito Hosted UI (Authorization Code + PKCE). */

export interface AppConfig {
  region: string;
  userPoolClientId: string;
  authDomain: string;
}

interface Tokens {
  access_token: string;
  id_token: string;
  refresh_token?: string;
  expires_at: number;
}

const TOKEN_KEY = "hh.tokens";
const VERIFIER_KEY = "hh.pkce";

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readTokens(): Tokens | null {
  try {
    const raw = storage()?.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

function writeTokens(tokens: Tokens | null): void {
  try {
    if (tokens) storage()?.setItem(TOKEN_KEY, JSON.stringify(tokens));
    else storage()?.removeItem(TOKEN_KEY);
  } catch {
    /* Speicher nicht verfügbar: Login gilt nur für diese Seite */
  }
}

function base64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text = "";
  arr.forEach((b) => (text += String.fromCharCode(b)));
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

const redirectUri = () => `${window.location.origin}/`;

const COGNITO_DOMAIN = /^[a-z0-9-]{1,63}\.auth\.[a-z]{2}-[a-z]+-\d\.amazoncognito\.com$/;

/** Nur echte Cognito-Hosted-UI-Domains zulassen, egal was in config.json steht. */
export function authUrl(config: AppConfig, path: "/oauth2/authorize" | "/oauth2/token" | "/logout"): URL {
  if (!COGNITO_DOMAIN.test(config.authDomain)) throw new Error("Ungültige Login-Domain in config.json");
  const url = new URL("https://amazoncognito.com");
  url.hostname = config.authDomain;
  url.pathname = path;
  return url;
}

export async function login(config: AppConfig): Promise<void> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  storage()?.setItem(VERIFIER_KEY, verifier);
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.userPoolClientId,
    redirect_uri: redirectUri(),
    scope: "openid email",
    code_challenge_method: "S256",
    code_challenge: challenge,
  });
  const url = authUrl(config, "/oauth2/authorize");
  url.search = params.toString();
  window.location.assign(url.href);
}

export function logout(config: AppConfig): void {
  writeTokens(null);
  const params = new URLSearchParams({ client_id: config.userPoolClientId, logout_uri: redirectUri() });
  const url = authUrl(config, "/logout");
  url.search = params.toString();
  window.location.assign(url.href);
}

async function tokenRequest(config: AppConfig, body: Record<string, string>): Promise<Tokens> {
  const res = await fetch(authUrl(config, "/oauth2/token"), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.userPoolClientId, ...body }),
  });
  if (!res.ok) throw new Error(`Login fehlgeschlagen (${res.status})`);
  const data = await res.json();
  return { ...data, expires_at: Date.now() + data.expires_in * 1000 };
}

/** Nach dem Redirect: Code gegen Tokens tauschen. */
export async function handleRedirect(config: AppConfig): Promise<void> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  if (!code) return;
  const verifier = storage()?.getItem(VERIFIER_KEY) ?? "";
  window.history.replaceState({}, "", url.pathname);
  const tokens = await tokenRequest(config, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
  });
  writeTokens(tokens);
}

export async function accessToken(config: AppConfig): Promise<string | null> {
  const tokens = readTokens();
  if (!tokens) return null;
  if (tokens.expires_at - Date.now() > 60_000) return tokens.access_token;
  if (!tokens.refresh_token) return null;
  try {
    const fresh = await tokenRequest(config, { grant_type: "refresh_token", refresh_token: tokens.refresh_token });
    writeTokens({ ...fresh, refresh_token: tokens.refresh_token });
    return fresh.access_token;
  } catch {
    writeTokens(null);
    return null;
  }
}

export function userEmail(): string | null {
  const tokens = readTokens();
  if (!tokens) return null;
  try {
    const payload = JSON.parse(atob(tokens.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.email ?? null;
  } catch {
    return null;
  }
}
