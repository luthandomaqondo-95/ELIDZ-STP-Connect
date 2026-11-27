import { NextResponse } from "next/server";

// Liveness probe for Docker / load balancers. Deliberately does not touch the database,
// so a Supabase blip doesn't get the container restarted.
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { status: "ok", uptime: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
