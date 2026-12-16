import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/local/session";

export async function middleware(request: NextRequest) {
  const { response, user } = isSupabaseConfigured
    ? await updateSession(request)
    : {
        response: NextResponse.next({ request }),
        user: (await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) ? { id: "local" } : null,
      };
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/admin/login";

  if (!user && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = pathname === "/admin" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
