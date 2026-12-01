import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const email = "contactocupissa@gmail.com";
const origin = "https://app.cupissa.com";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req) => {
  if (req.headers.get("origin") !== origin) return response({ error: "Acceso no disponible." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return response({ error: "Acceso no disponible." }, 405);
  try {
    const body = await req.json();
    if (String(body?.email ?? "").trim().toLowerCase() !== email) {
      return response({ error: "Acceso no disponible." }, 403);
    }

    // Explicit server-side enrollment: never select an arbitrary user by input.
    const id = Deno.env.get("CUPISSA_REVIEW_USER_ID")?.trim();
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!id || !url || !key) return response({ error: "Acceso no disponible." }, 503);

    const admin = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: account, error: accountError } = await admin.auth.admin.getUserById(id);
    const user = account?.user;
    if (accountError || !user || user.email?.toLowerCase() !== email ||
        !user.email_confirmed_at || user.role !== "authenticated" ||
        user.app_metadata?.role === "admin" || user.app_metadata?.is_admin === true) {
      return response({ error: "Acceso no disponible." }, 403);
    }

    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error || data?.user?.id !== id || !data?.properties?.hashed_token) {
      return response({ error: "No fue posible iniciar sesión." }, 503);
    }
    return response({ token_hash: data.properties.hashed_token });
  } catch (_) {
    return response({ error: "No fue posible iniciar sesión." }, 503);
  }
});
