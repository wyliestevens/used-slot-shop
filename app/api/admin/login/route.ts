import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  cookieConfig,
  loadAllCredentials,
  findUserByEmail,
  signSession,
  verifyPassword,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!process.env.ADMIN_SESSION_SECRET) {
    return NextResponse.json(
      { ok: false, error: "ADMIN_SESSION_SECRET is missing in Vercel env vars." },
      { status: 503 }
    );
  }

  let email = "";
  let password = "";
  try {
    const body = await req.json();
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Email and password required" },
      { status: 400 }
    );
  }

  let users;
  try {
    ({ users } = await loadAllCredentials());
  } catch (err) {
    console.error("[login] Failed to load credentials:", err);
    return NextResponse.json(
      { ok: false, error: "Admin credentials not configured. Contact support." },
      { status: 503 }
    );
  }

  console.log(`[login] attempt: email=${email}, users=${users.length}, emails=${users.map(u => u.email).join(",")}`);

  const user = findUserByEmail(users, email);
  if (!user) {
    console.log(`[login] no user found for: ${email}`);
    return NextResponse.json(
      { ok: false, error: "Wrong email or password" },
      { status: 401 }
    );
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);
  if (!passwordMatches) {
    console.log(`[login] password mismatch for: ${email}`);
    return NextResponse.json(
      { ok: false, error: "Wrong email or password" },
      { status: 401 }
    );
  }

  console.log(`[login] success: ${email}`);

  const token = signSession(user.email, user.mustChangePassword === true);
  const jar = await cookies();
  jar.set(cookieConfig.name, token, cookieConfig);
  return NextResponse.json({
    ok: true,
    mustChangePassword: user.mustChangePassword === true,
  });
}
