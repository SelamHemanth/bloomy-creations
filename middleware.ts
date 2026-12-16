import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, CUSTOMER_COOKIE, readCustomerToken, verifyAdminToken } from "@/lib/auth/session";

/** Only same-site paths; `//host` would leave the site. */
const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/account");

function redirectTo(request: NextRequest, pathname: string, next?: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = next ? `?next=${encodeURIComponent(next)}` : "";
  return NextResponse.redirect(url);
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    const isAdmin = await verifyAdminToken(request.cookies.get(ADMIN_COOKIE)?.value);
    if (pathname === "/admin/login") return redirectTo(request, isAdmin ? "/admin/dashboard" : "/login", isAdmin ? undefined : "/admin/dashboard");
    if (!isAdmin) return redirectTo(request, "/login", pathname === "/admin" ? "/admin/dashboard" : pathname);
    return NextResponse.next();
  }

  const customer = await readCustomerToken(request.cookies.get(CUSTOMER_COOKIE)?.value);
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const next = request.nextUrl.searchParams.get("next");
  if (!customer && !isAuthPage) return redirectTo(request, "/login", pathname + search);
  // The account page found the cookie stale (password changed / account deleted): drop it instead of looping.
  if (customer && isAuthPage && request.nextUrl.searchParams.has("expired")) {
    const res = NextResponse.next();
    res.cookies.delete(CUSTOMER_COOKIE);
    return res;
  }
  // A signed-in customer may still open /login to sign in as admin.
  if (customer && isAuthPage && !next?.startsWith("/admin")) return redirectTo(request, safeNext(next));
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*", "/cart", "/login", "/signup"],
};
