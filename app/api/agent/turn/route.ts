import { NextRequest, NextResponse } from "next/server";
import { ensureDemoUser } from "@/lib/db";
import { runAgent } from "@/lib/agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const userId = await ensureDemoUser();
    const body = await req.json();
    const result = await runAgent({
      userId,
      visibleHistory: Array.isArray(body.visibleHistory) ? body.visibleHistory : [],
      userInput: typeof body.userInput === "string" ? body.userInput : undefined,
      systemEvent: body.systemEvent ?? undefined,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[agent/turn]", err);
    const e = err as { status?: number; code?: string; message?: string };
    let friendly = "Something went wrong on my side. Try refreshing the page.";
    if (e?.code === "insufficient_quota") {
      friendly =
        "Your Groq account is out of quota. Check usage at https://console.groq.com/settings/billing or switch to a smaller model.";
    } else if (e?.status === 401 || e?.code === "invalid_api_key") {
      friendly =
        "Groq rejected the API key. Check GROQ_API_KEY in .env (must be a valid gsk_... key from https://console.groq.com/keys).";
    } else if (e?.status === 429) {
      friendly = "Groq rate-limited the request. Try again in a moment.";
    } else if (e?.message) {
      friendly = `LLM error: ${e.message.slice(0, 200)}`;
    }
    return NextResponse.json(
      {
        error: e?.message ?? "agent_failed",
        assistantText: friendly,
        uiCommands: [],
        toolCalls: [],
      },
      { status: 500 }
    );
  }
}
