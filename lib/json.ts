/** JSON with bigint support so contract arguments can cross the relay boundary unchanged. */
export const stringify = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? { $bigint: x.toString() } : x));
export const parse = (s: string) => JSON.parse(s, (_k, x) => (x && typeof x === "object" && "$bigint" in x ? BigInt(x.$bigint) : x));
