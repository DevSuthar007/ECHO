
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Gemini API key is missing." },
        { status: 500 }
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      );
    }

    const { data: memories, error } = await supabase
      .from("memories")
      .select("id, title, content, memory_type")
      .eq("user_id", user.id)
      .is("embedding", null)
      .limit(5);

    if (error) throw error;

    if (!memories || memories.length === 0) {
      return NextResponse.json({
        success: true,
        processed: 0,
        pending: 0,
        message: "All memories are already embedded.",
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    let processed = 0;
    const failed: string[] = [];

    for (const memory of memories) {
      try {
        const content = [
          memory.title,
          memory.memory_type,
          memory.content,
        ]
          .filter(Boolean)
          .join("\n\n")
          .slice(0, 20000);

        if (!content.trim()) {
          failed.push(memory.id);
          continue;
        }

        const result = await ai.models.embedContent({
          model: "gemini-embedding-2",
          contents: content,
          config: { outputDimensionality: 768 },
        });

        const embedding = result.embeddings?.[0]?.values;

        if (!embedding || embedding.length !== 768) {
          failed.push(memory.id);
          continue;
        }

        const { error: updateError } = await supabase
          .from("memories")
          .update({ embedding })
          .eq("id", memory.id)
          .eq("user_id", user.id);

        if (updateError) {
          failed.push(memory.id);
          continue;
        }

        processed++;
      } catch {
        failed.push(memory.id);
      }
    }

    const { count, error: countError } = await supabase
      .from("memories")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("embedding", null);

    if (countError) throw countError;

    return NextResponse.json({
      success: true,
      processed,
      failed,
      pending: count ?? 0,
    });
  } catch (error) {
    console.error("Bulk embedding error:", error);

    return NextResponse.json(
      { error: "Bulk embedding failed." },
      { status: 500 }
    );
  }
}
