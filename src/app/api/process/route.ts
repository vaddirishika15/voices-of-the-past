import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function POST(req: Request) {
  try {
    const { image, language, mimeType } = await req.json();

    if (!image) {
      return NextResponse.json(
        { error: "No image received" },
        { status: 400 }
      );
    }

    const base64Data = image.includes(",") ? image.split(",")[1] : image;
    const safeMimeType = mimeType || "image/jpeg";

    const prompt = `
You are analyzing a monument image.

Tasks:
1. Identify the monument in the image correctly.
2. Return the monument name.
3. Write a short history in first person, as if the monument is speaking.
4. The story must start with "I am..."
5. Use 3 to 5 sentences.
6. Suggest 2 nearby or historically connected famous places.
7. Everything must be in ${language}.

Return ONLY valid JSON in this exact format:
{
  "name": "string",
  "story": "string",
  "suggestions": ["string", "string"]
}
`.trim();

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-lite",
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: safeMimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text ?? "";
    console.log("Gemini raw response:", rawText);

    let data: {
      name: string;
      story: string;
      suggestions: string[];
    };

    try {
      data = JSON.parse(rawText.trim());
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      return NextResponse.json(
        {
          error: "Gemini returned invalid JSON",
          name: "Unknown Monument",
          story: "I am hidden in history.",
          suggestions: [],
        },
        { status: 500 }
      );
    }

    if (
      !data ||
      typeof data.name !== "string" ||
      typeof data.story !== "string" ||
      !Array.isArray(data.suggestions)
    ) {
      return NextResponse.json(
        {
          error: "Gemini returned incomplete monument data",
          name: "Unknown Monument",
          story: "I am hidden in history.",
          suggestions: [],
        },
        { status: 500 }
      );
    }

    try {
      const client = await clientPromise;
      const db = client.db("voices_db");

      await db.collection("encounters").insertOne({
        ...data,
        language,
        createdAt: new Date(),
      });
    } catch (dbError) {
      console.error("MongoDB save error:", dbError);
    }

    return NextResponse.json(data);
  } catch (error: any) {
    console.error("PROCESS API ERROR:", error);

    return NextResponse.json(
      {
        error: error?.message || "Failed to process monument",
        name: "Unknown Monument",
        story: "I am hidden in history.",
        suggestions: [],
      },
      { status: 500 }
    );
  }
}