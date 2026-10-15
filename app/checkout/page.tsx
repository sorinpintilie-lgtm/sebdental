import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { isNetopiaConfigured } from "@/lib/netopia";

// Read the payment configuration per request, so adding the Netopia API key
// in the hosting environment switches checkout to card payment on the next deploy.
export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  return <CheckoutForm paymentsEnabled={isNetopiaConfigured()} />;
}
