import { NextResponse } from "next/server";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const midtransConfigured = Boolean(
    process.env.MIDTRANS_SERVER_KEY?.trim() &&
      process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim(),
  );

  return NextResponse.json(
    {
      status: "ok",
      firebaseMode: "client-sdk",
      firebaseClientConfigured: isFirebaseClientConfigured(),
      midtransConfigured,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
