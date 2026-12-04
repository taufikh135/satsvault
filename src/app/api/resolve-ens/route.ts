import { NextResponse } from "next/server";
import { resolveEnsOrAddress } from "@/lib/evm-reader";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const input = searchParams.get("input") ?? "";
  const address = await resolveEnsOrAddress(input);
  if (!address) {
    return NextResponse.json(
      { error: "Alamat EVM atau ENS tidak valid" },
      { status: 400 }
    );
  }
  return NextResponse.json({ address });
}
