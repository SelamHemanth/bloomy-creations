export function cleanInstagramUsername(username: string) {
  return username.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");
}

/** Opens a direct-message thread with the account (app on phones, web on desktop). */
export function instagramDmUrl(username: string) {
  return `https://ig.me/m/${encodeURIComponent(cleanInstagramUsername(username))}`;
}

export function instagramProfileUrl(username: string) {
  return `https://www.instagram.com/${encodeURIComponent(cleanInstagramUsername(username))}/`;
}

export function whatsappUrl(number: string, text?: string) {
  const digits = number.replace(/\D/g, "");
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
