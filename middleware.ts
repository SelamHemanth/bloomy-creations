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
    const isLogin = pathname === "/admin/login";
    if (!isAdmin && !isLogin) return redirectTo(request, "/admin/login", pathname === "/admin" ? undefined : pathname);
    if (isAdmin && isLogin) return redirectTo(request, "/admin/dashboard");
    return NextResponse.next();
  }

  const customer = await readCustomerToken(request.cookies.get(CUSTOMER_COOKIE)?.value);
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  if (!customer && !isAuthPage) return redirectTo(request, "/login", pathname + search);
  if (customer && isAuthPage) return redirectTo(request, safeNext(request.nextUrl.searchParams.get("next")));
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*", "/cart", "/login", "/signup"],
};
