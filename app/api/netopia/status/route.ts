import { NextRequest, NextResponse } from "next/server";
import { getPaymentStatus, isNetopiaConfigured, outcomeFor } from "@/lib/netopia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9._-]{4,80}$/;

export async function GET(req: NextRequest) {
  const orderId = req.nextUrl.searchParams.get("orderId") ?? "";
  const ntpID = req.nextUrl.searchParams.get("ntpID") ?? "";

  if (!ID.test(orderId) || !ID.test(ntpID)) {
    return NextResponse.json({ outcome: "unknown" }, { status: 400 });
  }
  if (!isNetopiaConfigured()) {
    return NextResponse.json({ outcome: "unknown" }, { status: 503 });
  }

  try {
    const res = await getPaymentStatus(ntpID, orderId);
    const status = res.payment?.status ?? null;
    return NextResponse.json({
      outcome: outcomeFor(status),
      status,
      amount: res.payment?.amount ?? null,
    });
  } catch (err) {
    console.error("[netopia/status]", err);
    return NextResponse.json({ outcome: "unknown" }, { status: 502 });
  }
}
