
import { NextResponse, type NextRequest } from "next/server";
import {
  decodeJwtPayload,
  getBackendRoleFromToken,
  mapBackendRoleToAppRole,
  TOKEN_COOKIE_NAME,
} from "@/libs/api/backend";
import { canAccess, roleHome } from "@/libs/enums/role.enum";

// UX guard: someone in role X is not sent into role Y's routes.
// Real authorisation is enforced by the API (JWT + [Authorize]).

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get(TOKEN_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Reject expired cookies before redirecting users into protected pages.
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    redirect.cookies.delete(TOKEN_COOKIE_NAME);
    return redirect;
  }

  const backendRole = getBackendRoleFromToken(token);
  const appRole = backendRole ? mapBackendRoleToAppRole(backendRole) : null;
  if (!appRole) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!canAccess(appRole, pathname)) {
    return NextResponse.redirect(new URL(roleHome[appRole], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/profile/:path*",
    "/admin/:path*",
    "/hr/:path*",
    "/manager/:path*",
    "/finance/:path*",
    "/statistics/:path*",
    "/employee/:path*",
  ],
};
