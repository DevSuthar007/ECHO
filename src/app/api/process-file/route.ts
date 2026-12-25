
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { extractText } from "unpdf";
import { createClient } from "@/lib/supabase/server";

const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 150;
const MAX_CHUNKS = 150;

function splitIntoChunks(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);

    if (end < text.length) {
      const boundary = text.lastIndexOf(" ", end);

      if (boundary > start + CHUNK_SIZE * 0.7) {
        end = boundary;
      }
    }

    const chunk = text.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= text.length) break;

    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }

  return chunks;
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate user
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

    // 2. Validate memory ID
    const body = await request.json();
    const memoryId = body.memoryId;

    if (typeof memoryId !== "string") {
      return NextResponse.json(
        { error: "Invalid memory ID." },
        { status: 400 }
      );
    }

    // 3. Fetch user's memory
    const { data: memory, error: memoryError } = await supabase
      .from("memories")
      .select("id, title, content, memory_type, source, metadata")
      .eq("id", memoryId)
      .eq("user_id", user.id)
      .single();

    if (memoryError || !memory) {
      return NextResponse.json(
        { error: "Memory not found." },
        { status: 404 }
      );
    }

    // 4. Validate uploaded file
    const metadata = (memory.metadata ?? {}) as Record<string, unknown>;

    const storagePath = metadata.storage_path;
    const fileName = String(
      metadata.file_name ?? memory.title
    ).toLowerCase();

    if (
      typeof storagePath !== "string" ||
      !storagePath.startsWith(`${user.id}/`)
    ) {
      return NextResponse.json(
        { error: "Valid uploaded file path not found." },
        { status: 400 }
      );
    }

    if (
      !fileName.endsWith(".pdf") &&
      !fileName.endsWith(".txt")
    ) {
      return NextResponse.json(
        { error: "Only PDF and TXT files are supported." },
        { status: 415 }
      );
    }

    // 5. Download from private storage
    const { data: file, error: downloadError } = await supabase.storage
      .from("echo-files")
      .download(storagePath);

    if (downloadError || !file) {
      throw new Error("Could not download uploaded file.");
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size must be under 15 MB." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 6. Extract text
    let extractedText = "";

    if (fileName.endsWith(".pdf")) {
      const result = await extractText(
        new Uint8Array(buffer),
        { mergePages: true }
      );

      extractedText = Array.isArray(result.text)
        ? result.text.join("\n")
        : result.text;
    } else {
      extractedText = buffer.toString("utf-8");
    }

    extractedText = extractedText.trim();

    if (!extractedText) {
      return NextResponse.json(
        { error: "No readable text found in this file." },
        { status: 422 }
      );
    }

    // 7. Split document into chunks
    const chunks = splitIntoChunks(extractedText);

    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "No text chunks could be generated." },
        { status: 422 }
      );
    }

    if (chunks.length > MAX_CHUNKS) {
      return NextResponse.json(
        {
          error: `Document is too large. Maximum supported size is ${MAX_CHUNKS} chunks.`,
        },
        { status: 413 }
      );
    }

    // 8. Initialize Gemini
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("Gemini API key is not configured.");
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    // 9. Generate one embedding per chunk
    const chunkRows: Array<Record<string, unknown>> = [];

    for (let i = 0; i < chunks.length; i++) {
      const result = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: `${memory.title}\n\n${chunks[i]}`,
        config: {
          outputDimensionality: 768,
        },
      });

      const embedding = result.embeddings?.[0]?.values;

      if (!embedding || embedding.length !== 768) {
        throw new Error(`Embedding failed for chunk ${i + 1}.`);
      }

      chunkRows.push({
        user_id: user.id,
        memory_id: memoryId,
        chunk_index: i,
        content: chunks[i],
        embedding,
      });
    }

    // 10. Generate document-level embedding
    const documentResult = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents: `${memory.title}\n\n${extractedText.slice(0, 20000)}`,
      config: {
        outputDimensionality: 768,
      },
    });

    const documentEmbedding =
      documentResult.embeddings?.[0]?.values;

    if (!documentEmbedding || documentEmbedding.length !== 768) {
      throw new Error("Document embedding generation failed.");
    }

    // 11. Remove previous chunks for this memory
    const { error: deleteError } = await supabase
      .from("memory_chunks")
      .delete()
      .eq("memory_id", memoryId)
      .eq("user_id", user.id);

    if (deleteError) throw deleteError;

    // 12. Insert new chunks in batches
    for (let i = 0; i < chunkRows.length; i += 50) {
      const batch = chunkRows.slice(i, i + 50);

      const { error: insertError } = await supabase
        .from("memory_chunks")
        .insert(batch);

      if (insertError) {
        await supabase
          .from("memory_chunks")
          .delete()
          .eq("memory_id", memoryId)
          .eq("user_id", user.id);

        throw insertError;
      }
    }

    // 13. Update original memory
    const { error: updateError } = await supabase
      .from("memories")
      .update({
        content: extractedText.slice(0, 20000),
        embedding: documentEmbedding,
        metadata: {
          ...metadata,
          extracted: true,
          extracted_at: new Date().toISOString(),
          extracted_characters: extractedText.length,
          chunk_count: chunks.length,
          chunked: true,
          upload_pending: false,
        },
      })
      .eq("id", memoryId)
      .eq("user_id", user.id);

    if (updateError) throw updateError;

    // 14. Return processing result
    return NextResponse.json({
      success: true,
      fileName,
      extractedCharacters: extractedText.length,
      chunksCreated: chunks.length,
      embeddingGenerated: true,
      chunkEmbeddingsGenerated: chunkRows.length,
    });

  } catch (error) {
    console.error("Process file error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to process file.",
      },
      { status: 500 }
    );
  }
}
