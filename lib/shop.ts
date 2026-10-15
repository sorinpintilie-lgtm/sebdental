// Single source of truth for company details and order pricing.
// Used by the UI (footer, contact, checkout) and by the payment API, so the
// amount shown to the customer is always the amount charged.

export const COMPANY = {
  brand: "SebDental",
  legalName: "SEBDENTAL STORE S.R.L.",
  cui: "RO4529355",
  regCom: "J2022000302353",
  address: "Str. Liviu Rebreanu, nr. 51, camera 1, Sat Dumbrăvița, Com. Dumbrăvița, Jud. Timiș, România",
  addressShort: "Dumbrăvița, jud. Timiș",
  email: "contact@sebdentalstore.ro",
  phone: "0737 523 888",
  phoneHref: "tel:+40737523888",
  hours: "Luni - Vineri, 08:00 - 18:00",
} as const;

// TODO(owner): confirm. These were not defined anywhere in the legal pages.
export const SHIPPING = {
  /** Flat courier fee in lei for orders below the free-shipping threshold. */
  feeLei: 25,
  /** Orders with a products subtotal at or above this ship free. */
  freeFromLei: 300,
} as const;

/** Standard Romanian VAT rate since 1 Aug 2025. Prices on the site include VAT. */
export const VAT_PERCENT = 21;

export function shippingFor(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= SHIPPING.freeFromLei ? 0 : SHIPPING.feeLei;
}

export function roundLei(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatLei(value: number): string {
  return `${value.toLocaleString("ro-RO", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} lei`;
}
