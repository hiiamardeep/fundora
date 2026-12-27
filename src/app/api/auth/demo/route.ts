import { createSession, getClientKey } from "@/lib/auth";
import { isSameOrigin, jsonError, jsonOk } from "@/lib/api-helpers";
import { createDemoUser } from "@/lib/seed";

const globalForThrottle = globalThis as unknown as {
  __fundoraDemoThrottle?: Map<string, { count: number; resetAt: number }>;
};
const throttle = (globalForThrottle.__fundoraDemoThrottle ??= new Map<string, { count: number; resetAt: number }>());

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Request blocked for security reasons.", 403);

  // Simple throttle so the demo generator cannot be hammered.
  const key = `demo:${getClientKey(req)}`;
  const bucket = throttle.get(key);
  const now = Date.now();
  if (bucket && bucket.resetAt > now && bucket.count >= 8) {
    return jsonError("Too many demo sessions started. Please wait a moment.", 429);
  }
  if (!bucket || bucket.resetAt <= now) {
    throttle.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    bucket.count += 1;
  }

  const { userId } = await createDemoUser();
  await createSession(userId, req);
  return jsonOk({ demo: true });
}
