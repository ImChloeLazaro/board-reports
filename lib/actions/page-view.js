"use server"

import { auth } from "@/lib/auth"
import { recordView, actorFrom } from "@/lib/audit"

// Log a page visit. Fired from the client PageViewLogger after navigation, so
// it never blocks rendering; the DB write itself is deferred via after().
export async function logPageView(path) {
  const session = await auth()
  if (!session?.user) return
  recordView({ path, actor: actorFrom(session.user) })
}
