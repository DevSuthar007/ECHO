
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/lib/supabase/server";

const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 150;
const MAX_CHUNKS = 150;

function splitIntoChunks(text: string) {
  const chunks: string[] = [];
  const step = CHUNK_SIZE - CHUNK_OVERLAP;

  for (
    let start = 0;
    start < text.length && chunks.length < MAX_CHUNKS;
    start += step
  ) {
    const chunk = text.slice(start, start + CHUNK_SIZE).trim();

    if (chunk) chunks.push(chunk);
  }

  return chunks;
}

export async function POST(request: Request) {
  try {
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

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const content =
      typeof body.content === "string" ? body.content.trim() : "";

    const allowedTypes = [
      "note",
      "document",
      "photo",
      "voice",
      "link",
      "other",
    ];

    const memoryType = allowedTypes.includes(body.memory_type)
      ? body.memory_type
      : "note";

    if (!title || !content) {
      return NextResponse.json(
        { error: "Title and content are required." },
        { status: 400 }
      );
    }

    const { data: memory, error: insertError } = await supabase
      .from("memories")
      .insert({
        user_id: user.id,
        title,
        content,
        memory_type: memoryType,
        source: body.source ?? null,
        metadata: body.metadata ?? {},
      })
      .select("id, title, content, memory_type")
      .single();

    if (insertError) throw insertError;

    let embeddingGenerated = false;
    let chunksCreated = 0;

    if (process.env.GEMINI_API_KEY) {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
      });

      // Generate the main memory embedding.
      try {
        const result = await ai.models.embedContent({
          model: "gemini-embedding-2",
          contents: [
            memory.title,
            memory.memory_type,
            memory.content,
          ].join("\n\n").slice(0, 20000),
          config: { outputDimensionality: 768 },
        });

        const embedding = result.embeddings?.[0]?.values;

        if (embedding && embedding.length === 768) {
          const { error: updateError } = await supabase
            .from("memories")
            .update({ embedding })
            .eq("id", memory.id)
            .eq("user_id", user.id);

          if (!updateError) embeddingGenerated = true;
          else throw updateError;
        }
      } catch (embeddingError) {
        console.error(
          "Main embedding generation error:",
          embeddingError
        );
      }

      // Generate searchable chunks for Ask ECHO.
      try {
        const fullText = `${memory.title}\n\n${memory.content}`;
        const chunks = splitIntoChunks(fullText);

        const chunkRows = [];

        for (let i = 0; i < chunks.length; i++) {
          const result = await ai.models.embedContent({
            model: "gemini-embedding-2",
            contents: chunks[i],
            config: { outputDimensionality: 768 },
          });

          const embedding = result.embeddings?.[0]?.values;

          if (!embedding || embedding.length !== 768) {
            throw new Error(`Invalid embedding for chunk ${i}`);
          }

          chunkRows.push({
            user_id: user.id,
            memory_id: memory.id,
            chunk_index: i,
            content: chunks[i],
            embedding,
          });
        }

        // Insert in batches of 50.
        for (let i = 0; i < chunkRows.length; i += 50) {
          const batch = chunkRows.slice(i, i + 50);

          const { error: chunkInsertError } = await supabase
            .from("memory_chunks")
            .insert(batch);

          if (chunkInsertError) throw chunkInsertError;

          chunksCreated += batch.length;
        }
      } catch (chunkError) {
        console.error("Memory chunk creation error:", chunkError);

        // Remove partial chunks if processing failed.
        await supabase
          .from("memory_chunks")
          .delete()
          .eq("memory_id", memory.id)
          .eq("user_id", user.id);

        chunksCreated = 0;
      }
    }

    return NextResponse.json({
      success: true,
      memory,
      embeddingGenerated,
      chunksCreated,
    });
  } catch (error) {
    console.error("Save memory error:", error);

    return NextResponse.json(
      { error: "Failed to save memory." },
      { status: 500 }
    );
  }
}
