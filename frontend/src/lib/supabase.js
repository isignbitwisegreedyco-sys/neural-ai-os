import { createClient } from "@supabase/supabase-js";

const ENV_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const ENV_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

function buildClient(url, anonKey) {
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export let isSupabaseConfigured = Boolean(ENV_URL && ENV_ANON_KEY);
export let supabase = buildClient(ENV_URL, ENV_ANON_KEY);
let activeSupabaseUrl = ENV_URL;
let activeSupabaseAnonKey = ENV_ANON_KEY;

let initPromise = null;
const configListeners = new Set();

export function getSupabaseProjectRef() {
  try {
    const host = new URL(activeSupabaseUrl).hostname;
    return host.split(".")[0] || "";
  } catch {
    return "";
  }
}

export function onSupabaseConfigured(listener) {
  configListeners.add(listener);
  return () => configListeners.delete(listener);
}

export function getIsSupabaseConfigured() {
  return isSupabaseConfigured;
}

export function getSupabaseClient() {
  return supabase;
}

export async function ensureSupabaseReady(apiBase = "") {
  if (supabase && isSupabaseConfigured) {
    return { configured: true, client: supabase };
  }
  if (!initPromise) {
    const base = (apiBase || import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
    initPromise = (async () => {
      try {
        const res = await fetch(`${base}/api/cloud/public-config`);
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || !contentType.includes("application/json")) {
          return { configured: false, client: null };
        }
        const cfg = await res.json();
        if (cfg?.configured && cfg?.supabase_url && cfg?.supabase_anon_key) {
          activeSupabaseUrl = String(cfg.supabase_url).trim();
          activeSupabaseAnonKey = String(cfg.supabase_anon_key).trim();
          supabase = buildClient(activeSupabaseUrl, activeSupabaseAnonKey);
          isSupabaseConfigured = Boolean(supabase);
          if (isSupabaseConfigured) {
            configListeners.forEach((fn) => {
              try {
                fn(supabase);
              } catch {
                // Ignore listener cleanup errors.
              }
            });
          }
          return { configured: isSupabaseConfigured, client: supabase };
        }
      } catch {
        // Static-only host without backend keeps zero-cost browser mode.
      }
      return { configured: false, client: null };
    })();
  }
  return initPromise;
}

export async function getAccessToken() {
  if (!supabase) await ensureSupabaseReady();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

export async function signUpWithEmail({ email, password, name, targetRole, targetLocation }) {
  if (!supabase) await ensureSupabaseReady();
  if (!supabase) {
    throw new Error("Cloud account sync is unavailable on this host. Use Free Workspace (No Sign-Up) instead.");
  }
  const redirectUrl = typeof window !== "undefined" ? window.location.origin : undefined;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      ...(redirectUrl ? { emailRedirectTo: redirectUrl } : {}),
      data: {
        full_name: name,
        target_role: targetRole || "Any suitable role",
        target_location: targetLocation || "Any location",
      },
    },
  });
  if (error) throw error;
  return data;
}

export async function signInWithEmail({ email, password }) {
  if (!supabase) await ensureSupabaseReady();
  if (!supabase) {
    throw new Error("Cloud account sync is unavailable on this host. Use Free Workspace (No Sign-Up) instead.");
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function fetchAuthProviderSettings() {
  await ensureSupabaseReady();
  if (!activeSupabaseUrl || !activeSupabaseAnonKey) return null;
  try {
    const res = await fetch(`${activeSupabaseUrl}/auth/v1/settings`, {
      headers: { apikey: activeSupabaseAnonKey },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.external || null;
  } catch {
    return null;
  }
}

export async function signInWithMagicLink({ email }) {
  if (!supabase) await ensureSupabaseReady();
  if (!supabase) {
    throw new Error("Cloud account sync is unavailable on this host. Use Free Workspace (No Sign-Up) instead.");
  }
  const redirectUrl = typeof window !== "undefined" ? window.location.origin : undefined;
  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      ...(redirectUrl ? { emailRedirectTo: redirectUrl } : {}),
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
  return data;
}

export async function signInWithOAuthProvider(provider) {
  if (!supabase) await ensureSupabaseReady();
  if (!supabase) {
    throw new Error("Cloud account sync is unavailable on this host. Use Free Workspace (No Sign-Up) instead.");
  }
  const redirectUrl = typeof window !== "undefined" ? window.location.origin : undefined;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      ...(redirectUrl ? { redirectTo: redirectUrl } : {}),
    },
  });
  if (error) throw error;
  return data;
}

export async function signOutSupabase() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
