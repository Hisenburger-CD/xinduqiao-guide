/**
 * Cloudflare Pages Function: /api/chat
 * 在 Cloudflare Pages 后台配置环境变量 DEEPSEEK_API_KEY 后自动生效，
 * 全站微信游客均可直接使用 DeepSeek 实时推荐，密钥不暴露在浏览器端。
 */
export async function onRequestPost(context) {
  const { request, env } = context;
  const apiKey = env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ configured: false, error: "DEEPSEEK_API_KEY not set" }), {
      status: 503,
      headers: { "Content-Type": "application/json" }
    });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 });
  }

  const baseUrl = (env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
  const model = env.DEEPSEEK_MODEL || "deepseek-chat";

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: Array.isArray(body.messages) ? body.messages.slice(-10) : [],
      temperature: 0.7,
      max_tokens: 700,
      stream: true
    })
  });

  if (!upstream.ok) {
    const errText = await upstream.text();
    return new Response(errText, { status: upstream.status, headers: { "Content-Type": "application/json" } });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache"
    }
  });
}
