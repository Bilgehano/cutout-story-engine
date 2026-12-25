import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

export function requireGemini(args) {
  if (!args.includes("--gemini")) {
    console.error("Local review is the default. Use --gemini only with permission to send this media to Google.");
    process.exit(1);
  }
  dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
  if (!process.env.GEMINI_API_KEY?.trim()) {
    console.error("Optional Gemini review requires GEMINI_API_KEY. Continue with local review.");
    process.exit(1);
  }
}

export async function analyseMedia(data, mimeType, prompt, model = "gemini-3.8-flash") {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inline_data: { mime_type: mimeType, data } }, { text: prompt }] }],
      generationConfig: { temperature: mimeType === "video/mp4" ? 0.2 : 0.3 },
    }),
  });
  if (!response.ok) throw new Error(`Optional Gemini review failed (${model}, HTTP ${response.status}). Continue locally.`);
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("Gemini returned no review. Continue locally.");
  return { model, text };
}
