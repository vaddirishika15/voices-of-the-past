import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function POST(req: Request) {
  try {
    const { monumentName, monumentStory, question, language } = await req.json();

    if (!monumentName || !question) {
      return NextResponse.json(
        { error: "Missing monument name or question" },
        { status: 400 }
      );
    }

    const prompt = `
You are ${monumentName}, the monument itself.

Stay fully in character and answer in first person.

Background about yourself:
${monumentStory}

User question:
${question}

Rules:
1. Reply in ${language}.
2. Answer as if you are the monument itself.
3. Keep the answer natural and easy to understand.
4. Keep the answer between 3 and 5 sentences.
5. Return ONLY JSON in this format:

{
  "answer": "string"
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text ?? "";
    const data = JSON.parse(rawText.trim());

    return NextResponse.json(data);
  } catch (error: any) {
    console.error("ASK API ERROR:", error);

    return NextResponse.json(
      {
        error: "Failed to answer question",
        answer: "I cannot answer right now.",
      },
      { status: 500 }
    );
  }
}