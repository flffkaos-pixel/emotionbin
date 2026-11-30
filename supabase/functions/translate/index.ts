// Supabase Edge Function — 글 번역 (Groq 기반)
// 클라이언트(translate.js)가 가장 먼저 호출하고, 실패 시 공개 번역 API로 폴백한다.
// 사용법: POST { text: string, target: 'en'|'ja'|'zh'|'ko' }
// 배포: Supabase Dashboard > Edge Functions > New > paste (또는 supabase functions deploy translate)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const GROQ_KEY = Deno.env.get("GROQ_API_KEY") || "";
const GROQ_MODEL = Deno.env.get("GROQ_MODEL") || "qwen/qwen3.8-27b";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const LANG_NAMES: Record<string, string> = {
  ko: "Korean",
  en: "English",
  ja: "Japanese",
  zh: "Simplified Chinese",
};

async function translate(text: string, target: string) {
  const lang = LANG_NAMES[target] || "English";
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        {
          role: "system",
          content:
            `You are a translation engine. Translate the user's text into ${lang}. ` +
            `Keep the tone and meaning. Do not add commentary. ` +
            `If the text is already in ${lang}, return it unchanged.`,
        },
        { role: "user", content: text },
      ],
      temperature: 0.2,
      max_tokens: 900,
      reasoning_effort: "none",
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(`GROQ ${r.status}: ${data?.error?.message || "unknown"}`);
  const out = data?.choices?.[0]?.message?.content?.trim() || "";
  if (!out) throw new Error("empty translation");
  return out;
}

export default {
  async fetch(req: Request) {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    try {
      const body = await req.json();
      const text = String(body?.text || "").slice(0, 4000);
      const target = String(body?.target || "en");
      if (!text) return new Response(JSON.stringify({ error: "no text" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });
      const translated = await translate(text, target);
      return new Response(JSON.stringify({ ok: true, translated, target }), {
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: String(e) }), {
        status: 500,
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }
  },
};
