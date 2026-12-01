import { hgetall, hincr, get, set } from "./kv";
/** Every chain call the app makes is counted and kept, with the date counting began. */
export async function count(name: string) {
  if (!(await get("counters:since"))) await set("counters:since", new Date().toISOString());
  await hincr("counters", name);
}
export async function counters() {
  return { since: await get("counters:since"), counts: await hgetall("counters") };
}
