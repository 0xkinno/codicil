/** Upstash Redis over REST (KV_REST_API_URL / KV_REST_API_TOKEN) with an in-memory fallback for local runs. */
const pick = (...names: string[]) => names.map((n) => process.env[n]).find(Boolean);
// the Vercel Upstash integration names these KV_REST_API_*, or <PREFIX>_REST_API_* when a prefix is set at connect time
const url = pick("KV_REST_API_URL", "STORAGE_REST_API_URL", "STORAGE_KV_REST_API_URL", "UPSTASH_REDIS_REST_URL");
const token = pick("KV_REST_API_TOKEN", "STORAGE_REST_API_TOKEN", "STORAGE_KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN");
// the database may be shared with other projects: every key is namespaced
const NS = "codicil:";
const mem = new Map<string, string>();
export const kvConfigured = Boolean(url && token);

async function cmd(...rawArgs: (string | number)[]): Promise<any> {
  const args = rawArgs.map((a, i) => (i === 1 && typeof a === "string" ? NS + a : a)); // key is always the second token
  const r = await fetch(`${url}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(args) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

export async function incr(key: string, by = 1): Promise<number> {
  if (kvConfigured) return Number(await cmd("INCRBY", key, by));
  const n = Number(mem.get(key) ?? 0) + by; mem.set(key, String(n)); return n;
}
export async function get(key: string): Promise<string | null> {
  if (kvConfigured) return (await cmd("GET", key)) ?? null;
  return mem.get(key) ?? null;
}
export async function set(key: string, value: string, exSeconds?: number): Promise<void> {
  if (kvConfigured) { await (exSeconds ? cmd("SET", key, value, "EX", exSeconds) : cmd("SET", key, value)); return; }
  mem.set(key, value);
}
/** Returns true when the key was newly set (a lock or a one-per-window claim). */
export async function setNx(key: string, value: string, exSeconds: number): Promise<boolean> {
  if (kvConfigured) return (await cmd("SET", key, value, "NX", "EX", exSeconds)) === "OK";
  if (mem.has(key)) return false; mem.set(key, value); setTimeout(() => mem.delete(key), exSeconds * 1000); return true;
}
export async function hgetall(key: string): Promise<Record<string, number>> {
  if (kvConfigured) { const a: string[] = (await cmd("HGETALL", key)) ?? []; const o: Record<string, number> = {}; for (let i = 0; i < a.length; i += 2) o[a[i]] = Number(a[i + 1]); return o; }
  const o: Record<string, number> = {}; for (const [k, v] of mem) if (k.startsWith(key + ":")) o[k.slice(key.length + 1)] = Number(v); return o;
}
export async function hincr(key: string, field: string, by = 1) {
  if (kvConfigured) return Number(await cmd("HINCRBY", key, field, by));
  return incr(`${key}:${field}`, by);
}
