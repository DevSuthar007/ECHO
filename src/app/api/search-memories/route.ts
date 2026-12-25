
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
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

    const body = await request.json();
    const query = body.query;

    if (
      typeof query !== "string" ||
      !query.trim() ||
      query.length > 4000
    ) {
      return NextResponse.json(
        { error: "Enter a valid search query." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const result = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents: query.trim(),
      config: {
        outputDimensionality: 768,
      },
    });

    const embedding = result.embeddings?.[0]?.values;

    if (!embedding || embedding.length !== 768) {
      throw new Error("Invalid query embedding.");
    }

    const { data, error } = await supabase.rpc(
      "match_memories",
      {
        query_embedding: embedding,
        match_threshold: 0.35,
        match_count: 10,
      }
    );

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      query,
      results: data ?? [],
    });

  } catch (error) {
    console.error("Memory search error:", error);

    return NextResponse.json(
      { error: "Memory search failed." },
      { status: 500 }
    );
  }
}
