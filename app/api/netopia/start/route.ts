import { NextRequest, NextResponse } from "next/server";
import { products } from "@/data/products";
import { priceCart, toSnapshot, validateCustomer, type CartLine, type CheckoutCustomer } from "@/lib/checkout";
import { COMPANY, VAT_PERCENT, roundLei } from "@/lib/shop";
import {
  generateOrderId,
  isNetopiaConfigured,
  netopiaConfig,
  startPayment,
  type NetopiaAddress,
  type NetopiaProduct,
} from "@/lib/netopia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function siteOrigin(req: NextRequest): string {
  // In production pin this to the real domain so request headers can't redirect
  // Netopia's notify/redirect URLs elsewhere.
  const fixed = process.env.SITE_ORIGIN?.trim();
  if (fixed) return fixed.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  return host ? `${proto}://${host}` : req.nextUrl.origin;
}

export async function POST(req: NextRequest) {
  let body: { customer?: CheckoutCustomer; items?: CartLine[]; expectedTotal?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cerere invalidă." }, { status: 400 });
  }

  const customer = body.customer;
  if (!customer) return NextResponse.json({ error: "Lipsesc datele de facturare." }, { status: 400 });

  const errors = validateCustomer(customer);
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "Verifică datele din formular.", fields: errors }, { status: 422 });
  }

  let cart;
  try {
    cart = priceCart(body.items ?? [], products);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 422 });
  }

  // Never charge a total the customer did not see: if prices changed since the
  // products went into the cart, send back fresh snapshots instead.
  if (typeof body.expectedTotal === "number" && Math.abs(body.expectedTotal - cart.total) > 0.009) {
    return NextResponse.json(
      {
        error: "Prețurile unor produse s-au actualizat. Verifică noul total și apasă din nou pe plată.",
        priceUpdate: cart.lines.map((l) => toSnapshot(l.product)),
        total: cart.total,
      },
      { status: 409 },
    );
  }

  if (!isNetopiaConfigured()) {
    console.error("[netopia/start] NETOPIA_API_KEY / NETOPIA_POS_SIGNATURE are not configured");
    return NextResponse.json(
      { error: `Plata online nu este activă momentan. Te rugăm să ne contactezi la ${COMPANY.phone}.` },
      { status: 503 },
    );
  }

  const orderId = generateOrderId();
  const origin = siteOrigin(req);
  const { posSignature } = netopiaConfig();

  const address: NetopiaAddress = {
    email: customer.email.trim(),
    phone: customer.phone.trim(),
    firstName: customer.firstName.trim(),
    lastName: customer.lastName.trim(),
    city: customer.city.trim(),
    country: 642,
    countryName: "Romania",
    state: customer.county,
    postalCode: customer.postalCode.trim(),
    details: customer.address.trim(),
  };

  // The v2 product line has no quantity field, so each line carries its line total.
  const ntpProducts: NetopiaProduct[] = cart.lines.map(({ product, qty, lineTotal }) => ({
    name: `${product.name}${qty > 1 ? ` x${qty}` : ""}`.slice(0, 120),
    code: product.sku,
    category: product.category ?? product.brand,
    price: lineTotal,
    vat: VAT_PERCENT,
  }));
  if (cart.shipping > 0) {
    ntpProducts.push({ name: "Transport curier", code: "TRANSPORT", category: "Livrare", price: cart.shipping, vat: VAT_PERCENT });
  }

  const orderData: Record<string, string> = {
    tipClient: customer.type === "pj" ? "Persoană juridică" : "Persoană fizică",
  };
  if (customer.type === "pj") {
    orderData.firma = customer.company.trim();
    orderData.cui = customer.cui.trim().toUpperCase();
  }
  if (customer.notes.trim()) orderData.observatii = customer.notes.trim().slice(0, 500);

  try {
    const response = await startPayment({
      config: {
        emailTemplate: "",
        emailSubject: "",
        cancelUrl: `${origin}/plata/anulat?orderId=${orderId}`,
        notifyUrl: `${origin}/api/netopia/ipn`,
        redirectUrl: `${origin}/plata/rezultat?orderId=${orderId}`,
        language: "ro",
      },
      payment: { options: { installments: 0, bonus: 0 }, instrument: null, data: {} },
      order: {
        ntpID: null,
        posSignature,
        dateTime: new Date().toISOString(),
        orderID: orderId,
        description: `Comanda ${orderId} - ${COMPANY.brand}`,
        amount: roundLei(cart.total),
        currency: "RON",
        billing: address,
        shipping: address,
        products: ntpProducts,
        installments: { selected: 0, available: [0] },
        data: orderData,
      },
    });

    const paymentURL = response.payment?.paymentURL;
    if (!paymentURL) {
      console.error("[netopia/start] no paymentURL", JSON.stringify(response).slice(0, 800));
      return NextResponse.json(
        { error: response.error?.message || response.message || "Procesatorul de plăți nu a răspuns corect." },
        { status: 502 },
      );
    }

    console.info(
      `[order] ${orderId} ntpID=${response.payment?.ntpID} total=${cart.total} lei ` +
        `client=${customer.email} items=${cart.lines.map((l) => `${l.product.sku}x${l.qty}`).join(",")}`,
    );

    return NextResponse.json({
      orderId,
      ntpID: response.payment?.ntpID ?? null,
      paymentURL,
      total: cart.total,
    });
  } catch (err) {
    console.error("[netopia/start]", err);
    return NextResponse.json(
      { error: "Nu am putut iniția plata. Încearcă din nou în câteva momente." },
      { status: 502 },
    );
  }
}
