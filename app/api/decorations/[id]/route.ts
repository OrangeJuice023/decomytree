import { NextResponse } from "next/server";
import { deleteRow } from "@/lib/db";
import { isOwnerRequest } from "@/lib/owner";

export const dynamic = "force-dynamic";

/** Owner-only: remove a spammy or unkind wish straight from the tree. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isOwnerRequest(req)) {
    return NextResponse.json({ error: "Owner only." }, { status: 401 });
  }
  const { id } = await params;
  const ok = await deleteRow(id);
  if (!ok) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
