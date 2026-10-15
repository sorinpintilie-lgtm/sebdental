import { NextRequest, NextResponse } from "next/server";
import { NTP_STATUS, outcomeFor, verifyIpn } from "@/lib/netopia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Netopia expects { errorType, errorCode, errorMessage }. errorType 0 = accepted,
// 1 = temporary (Netopia retries), 2 = permanent (no retry).
function ack(errorType: 0 | 1 | 2, errorMessage = "", errorCode: number | null = null) {
  return NextResponse.json({ errorType, errorCode, errorMessage });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const result = verifyIpn(req.headers.get("verification-token"), rawBody);

  if (!result.ok) {
    console.error(`[IPN] rejected: ${result.reason}`);
    // A key problem on our side should be retried once fixed; a bad signature never.
    const temporary = result.reason.startsWith("Cheia publică");
    return ack(temporary ? 1 : 2, result.reason, 0x10000101);
  }

  const { payment, order } = result.payload;
  const status = payment?.status ?? -1;
  const orderId = order?.orderID ?? "necunoscut";
  const outcome = outcomeFor(status);

  console.info(
    `[IPN] order=${orderId} ntpID=${payment?.ntpID} status=${status} outcome=${outcome} amount=${payment?.amount} ${payment?.currency}`,
  );

  // Hook for fulfilment: this is the only trustworthy signal that money moved.
  // Connect order emails / invoicing here once a mail provider is configured.
  if (status === NTP_STATUS.PAID || status === NTP_STATUS.CONFIRMED) {
    console.info(`[IPN] PAYMENT CONFIRMED for ${orderId}: prepare the shipment.`);
  }

  return ack(0);
}
