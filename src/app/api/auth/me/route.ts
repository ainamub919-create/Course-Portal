import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null }, { status: 200 });
    }
    return NextResponse.json({ user });
  } catch (e) {
    console.error("[auth/me GET]", e);
    return NextResponse.json(
      { error: "Unable to verify session" },
      { status: 503 }
    );
  }
}
