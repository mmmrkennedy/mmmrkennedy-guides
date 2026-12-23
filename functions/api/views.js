// Per-page view counter on the D1 `DB` binding (wrangler.toml). Response shape is
// read by src/ts/ui/footer.ts.

import { normalizePath, json, isProductionHost } from "./_shared.js";

async function readCount(env, path) {
    const row = await env.DB.prepare("SELECT count FROM views WHERE path = ?1").bind(path).first();
    const n = row && row.count;
    return Number.isFinite(n) && n >= 0 ? n : 0;
}

export async function onRequestGet({ request, env }) {
    if (!env.DB) return json({ error: "D1 binding 'DB' is not configured" }, 500);
    const path = normalizePath(new URL(request.url).searchParams.get("path"));
    if (!path) return json({ error: "invalid or missing 'path'" }, 400);
    return json({ path, count: await readCount(env, path) });
}

export async function onRequestPost({ request, env }) {
    if (!env.DB) return json({ error: "D1 binding 'DB' is not configured" }, 500);
    const url = new URL(request.url);
    const path = normalizePath(url.searchParams.get("path"));
    if (!path) return json({ error: "invalid or missing 'path'" }, 400);

    // Previews show the real count without adding to it. footer.ts ignores `counted`.
    if (!isProductionHost(url)) {
        return json({ path, count: await readCount(env, path), counted: false });
    }

    // One round trip for the running total and the per-day row trending.js reads.
    const day = new Date().toISOString().slice(0, 10); // UTC
    const [total] = await env.DB.batch([
        env.DB.prepare(
            "INSERT INTO views (path, count) VALUES (?1, 1) " +
                "ON CONFLICT(path) DO UPDATE SET count = count + 1 " +
                "RETURNING count",
        ).bind(path),
        env.DB.prepare(
            "INSERT INTO view_days (path, day, count) VALUES (?1, ?2, 1) " +
                "ON CONFLICT(path, day) DO UPDATE SET count = count + 1",
        ).bind(path, day),
    ]);

    const count = total.results?.[0]?.count;
    return json({ path, count: Number.isFinite(count) ? count : 1 });
}
