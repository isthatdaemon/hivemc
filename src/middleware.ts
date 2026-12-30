import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Redirect legacy Russian-language URLs (/ru or /ru/*) to English equivalents
  if (pathname === "/ru" || pathname.startsWith("/ru/")) {
    const redirectUrl = request.nextUrl.clone();
    const stripped = pathname.replace(/^\/ru(?=\/|$)/, "");
    redirectUrl.pathname = stripped || "/";
    redirectUrl.searchParams.set("lang", "en");
    return NextResponse.redirect(redirectUrl, 308);
  }

  const { supabaseUrl, supabasePublishableKey, isSupabaseConfigured } = getPublicEnv();
  let response = NextResponse.next({ request });

  if (!isSupabaseConfigured) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (pathname.startsWith("/dashboard") && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    redirectUrl.searchParams.set("auth", "login");
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|api/v1/launcher/config).*)",
  ],
};
