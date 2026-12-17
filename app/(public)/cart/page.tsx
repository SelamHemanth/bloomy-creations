import type { Metadata } from "next";
import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { buildCart, cartTotals, couponOffers } from "@/lib/cart";
import { instagramDmUrl, whatsappUrl } from "@/lib/instagram";
import { canPayOnSite } from "@/lib/upi";
import { CartView } from "@/components/account/cart-view";
import { savedAddresses } from "@/lib/addresses";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const customer = await customerOrLogin("/cart");
  const [db, settings] = await Promise.all([getStore().read({ fresh: true }), getSettings()]);
  const lines = buildCart(db, customer.id);
  const { subtotal } = cartTotals(lines);
  const offers = couponOffers(db, customer.id, subtotal, settings.currency_symbol);

  return (
    <CartView
      lines={lines}
      offers={offers}
      savedAddresses={savedAddresses(customer)}
      customer={{ name: customer.name, phone: customer.phone }}
      settings={{
        currency: settings.currency_symbol,
        instagramUsername: settings.instagram_username,
        instagramUrl: instagramDmUrl(settings.instagram_username),
        whatsappBase: settings.show_whatsapp && settings.whatsapp_number ? whatsappUrl(settings.whatsapp_number) : "",
        freeDeliveryEnabled: settings.free_delivery_enabled,
        freeDeliveryAbove: settings.free_delivery_above,
        deliveryNote: settings.delivery_note,
        upiEnabled: canPayOnSite(settings),
      }}
    />
  );
}
