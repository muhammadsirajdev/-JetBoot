import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.NEXTAUTH_SECRET ?? "dev-secret");

const protectedPrefixes = ["/dashboard"];
const publicRoutes = ["/", "/login", "/register"];

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isProtected = protectedPrefixes.some((p) => pathname.startsWith(p));
  const isPublic = publicRoutes.includes(pathname);

  const token = req.cookies.get("session")?.value;
  let session = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, SECRET, { algorithms: ["HS256"] });
      session = payload;
    } catch {
      // invalid/expired — treat as logged out
    }
  }

  if (isProtected && !session) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  if (isPublic && session && !pathname.startsWith("/dashboard")) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }

  return NextResponse.next();
}
