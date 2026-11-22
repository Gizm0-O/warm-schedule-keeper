// Extracts og:image (or twitter:image / first <img>) from a given URL
// Requires authentication; blocks SSRF to private/loopback/link-local hosts.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { isBlockedHost as isBlockedImageHost, isBlockedAddress, readImage } from "./imageSafety.ts";

const legacyCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Block private/loopback/link-local/CGNAT/multicast ranges
const isBlockedIPv4 = (ip: string) => {
  const parts = ip.split(".").map((n) => parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true; // link-local (incl. cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast/reserved
  return false;
};

const isBlockedHost = (host: string) => {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return isBlockedIPv4(h);
  if (h.includes(":")) return true; // reject raw IPv6 to be safe
  return false;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Použij POST" }, 405);

  try {
    // Require authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const projectUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!projectUrl || !anonKey) return json({ error: "Služba není dostupná" }, 500);
    const supabase = createClient(
      projectUrl,
      anonKey,
      { global: { headers: { Authorization: authHeader } } },
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: authErr } = await supabase.auth.getClaims(token);
    if (authErr || !claims?.claims) return json({ error: "Unauthorized" }, 401);

    let body;
    try { body = await req.json(); } catch { return json({ error: "Neplatný požadavek" }, 400); }
    const { url, mode } = body ?? {};
    if (mode !== undefined && mode !== "image") return json({ error: "Neplatný režim" }, 400);
    if (!url || typeof url !== "string") return json({ error: "Missing url" }, 400);
    if (url.length > 8192) return json({ error: "URL je příliš dlouhá" }, 400);

    let parsed: URL;
    try { parsed = new URL(url); } catch { return json({ error: "Invalid URL" }, 400); }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return json({ error: "Only http(s) URLs are allowed" }, 400);
    }
    if (parsed.username || parsed.password || isBlockedHost(parsed.hostname) || isBlockedImageHost(parsed.hostname)) {
      return json({ error: "URL host is not allowed" }, 400);
    }
    // Reject domains resolving to internal addresses as well as literal IPs.
    if (mode === "image" && !/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)) {
      const addresses = await Promise.all([
        Deno.resolveDns(parsed.hostname, "A").catch(() => [] as string[]),
        Deno.resolveDns(parsed.hostname, "AAAA").catch(() => [] as string[]),
      ]);
      const resolved = addresses.flat();
      if (!resolved.length || resolved.some(isBlockedAddress)) {
        return json({ error: "URL host is not allowed" }, 400);
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(parsed.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; GiftBot/1.0; +https://lovable.app) Chrome/120 Safari/537.36",
        "Accept": mode === "image" ? "image/*" : "text/html,application/xhtml+xml",
      },
      redirect: "manual",
      signal: controller.signal,
    });

    try {
    // Reject redirects (could point to private hosts)
    if (res.status >= 300 && res.status < 400) {
      return json({ error: "Redirects are not allowed" }, 400);
    }
    if (mode === "image") {
      try {
        const bytes = await readImage(res);
        return new Response(bytes, { headers: { ...corsHeaders, "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : "Obrázek nelze načíst" }, 400);
      }
    }

    const html = (await res.text()).slice(0, 1_000_000);

    const pick = (re: RegExp) => {
      const m = html.match(re);
      return m?.[1]?.trim();
    };

    let img =
      pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      pick(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i) ||
      pick(/<img[^>]+src=["']([^"']+)["']/i);

    const title =
      pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<title>([^<]+)<\/title>/i);

    if (img && !/^https?:\/\//i.test(img)) {
      try { img = new URL(img, parsed).toString(); } catch (_) {}
    }
    if (img) {
      try {
        const imgUrl = new URL(img);
        if (
          (imgUrl.protocol !== "http:" && imgUrl.protocol !== "https:") ||
          isBlockedHost(imgUrl.hostname)
        ) img = undefined;
      } catch { img = undefined; }
    }

    return json({ image: img ?? null, title: title ?? null });
    } finally { clearTimeout(timeout); }
  } catch (e) {
    return json({ error: "Request failed" }, 500);
  }
});
