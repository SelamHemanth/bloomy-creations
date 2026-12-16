import { customerOrLogin } from "@/lib/auth/customer";
import { savedAddresses } from "@/lib/addresses";
import { AddressBook } from "@/components/account/address-book";

export default async function AddressesPage() {
  const customer = await customerOrLogin("/account/addresses");
  return (
    <div className="space-y-3">
      <h1 className="px-1 text-xl font-bold">Saved addresses</h1>
      <AddressBook addresses={savedAddresses(customer)} customer={customer} />
    </div>
  );
}
