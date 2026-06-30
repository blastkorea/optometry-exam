import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { question, options, correctIndex, feedback } = await req.json();

    if (!question || !Array.isArray(options) || correctIndex == null) {
      return new Response(
        JSON.stringify({ error: "question, options, correctIndex are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");

    if (!apiKey) {
      const correctOption = options[correctIndex] ?? "";
      const placeholder =
        `[AI 해설] 정답: ${String.fromCharCode(65 + correctIndex)}번 — ${correctOption}\n` +
        (feedback ? `피드백 반영: ${feedback}\n` : "") +
        `GEMINI_API_KEY 환경변수를 설정하면 실제 AI 해설이 생성됩니다.`;
      return new Response(
        JSON.stringify({ explanation: placeholder }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const optionLines = options
      .map((o: string, i: number) => `${String.fromCharCode(65 + i)}. ${o}`)
      .join("\n");

    const systemInstruction =
      "당신은 안경사 국가고시 전문 해설 작성 AI입니다. " +
      "제시된 문항과 정답을 바탕으로 학생이 이해하기 쉬운 해설을 한국어로 작성하세요. " +
      "해설은 핵심 개념 → 오답 분석 → 정리 순서로 서술하세요.";

    const userPrompt =
      `문제: ${question}\n\n보기:\n${optionLines}\n\n정답: ${String.fromCharCode(65 + correctIndex)}번` +
      (feedback ? `\n\n교수 피드백: ${feedback}` : "");

    const aiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            maxOutputTokens: 800,
            temperature: 0.4,
          },
        }),
      },
    );

    if (!aiRes.ok) {
      const err = await aiRes.text();
      return new Response(
        JSON.stringify({ error: `Gemini API error: ${err}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const aiJson = await aiRes.json();
    const explanation =
      aiJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

    return new Response(
      JSON.stringify({ explanation }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
