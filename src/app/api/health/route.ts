import { NextResponse } from "next/server";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      firebaseMode: "client-sdk",
      firebaseClientConfigured: isFirebaseClientConfigured(),
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
