import { NextResponse } from "next/server";
import { isOwnerRequest } from "@/lib/owner";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return NextResponse.json({ isOwner: isOwnerRequest(req) });
}
