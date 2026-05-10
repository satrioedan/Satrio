/**
 * Cron endpoint – called every minute by Vercel Cron or external scheduler.
 *
 * Vercel cron config (vercel.json):
 * {
 *   "crons": [{ "path": "/api/cron/process-queue", "schedule": "* * * * *" }]
 * }
 *
 * Secured with CRON_SECRET header.
 */

import { NextResponse }   from "next/server";
import { processQueue }   from "@/lib/posting/scheduler";

export async function GET(req: Request) {
  const secret = req.headers.get("x-cron-secret") ?? new URL(req.url).searchParams.get("secret");
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await processQueue();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Queue processing failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  return GET(req);
}
