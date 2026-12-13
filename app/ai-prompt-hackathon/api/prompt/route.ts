import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

// One prompt from one player. The database checks that the hackathon is live,
// the clock has not run out and the player has prompts left, and reserves the
// prompt. Claude then builds (or rebuilds) the player's page, streamed back so
// the player can watch it come together. The finished page is saved with the
// hackathon's own server key (HX_SERVER_SECRET; the database holds only its
// fingerprint), so a player can never save a page they wrote by hand.
// If the build fails, the prompt is given back.

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Haiku keeps each build well under a cent.
const MODEL = "claude-haiku-5-5";
const ERROR_MARK = "\n[[HX_ERROR]]";

type Reserved = {
  prompt_id: string;
  n: number;
  previous_html: string | null;
  objective: string | null;
  objective_kind: string | null;
  prompt_limit: number;
};

const SYSTEM = `You are the builder in a timed AI prompt hackathon. Players get a small number of prompts to build something; you turn each prompt into a working web page, and other players vote on the results.

Output rules
- Reply with one complete, self-contained HTML document and nothing else: start with <!DOCTYPE html>, no explanation, no Markdown code fences.
- Inline all CSS and JavaScript. No external files, fonts, CDNs, images or network requests. For pictures use inline SVG, CSS shapes or emoji.
- The page runs in a sandboxed iframe: scripts work, but localStorage, cookies, alert/confirm/prompt, pop-ups and form submission do not. Keep state in JavaScript variables.
- Make it polished, responsive and working: real interactions, not placeholders.

Fairness
- Build what the player's prompt asks for. The hackathon objective is context for what their prompt refers to, not a list of extras to add on their behalf: the skill being judged is the player's prompting.
- When a current page is given, change it as the new prompt asks and keep everything else, then return the whole updated document.`;

function extractHtml(text: string): string {
  let t = text.trim();
  t = t.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = t.search(/<!DOCTYPE html|<html/i);
  if (start > 0) t = t.slice(start);
  const end = t.toLowerCase().lastIndexOf("</html>");
  if (end >= 0) t = t.slice(0, end + "</html>".length);
  if (!/<html/i.test(t)) {
    t = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${t}</body></html>`;
  }
  return t;
}

function userMessage(r: Reserved, prompt: string): string {
  const parts = [
    `Hackathon objective: ${r.objective ?? "(none)"}`,
    `This is prompt ${r.n} of ${r.prompt_limit}.`,
  ];
  if (r.previous_html) {
    parts.push(`Current page:\n<current_page>\n${r.previous_html}\n</current_page>`);
  }
  parts.push(`Player's prompt:\n<prompt>\n${prompt}\n</prompt>`);
  parts.push(r.previous_html ? "Return the whole updated HTML document." : "Return the HTML document.");
  return parts.join("\n\n");
}

// Local development without an API key: a plain page so the game flow can be tested.
function standIn(r: Reserved, prompt: string): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const hue = Math.floor(Math.random() * 360);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:system-ui;background:hsl(${hue} 70% 96%);color:#222;display:grid;place-items:center;min-height:100vh}
.card{max-width:560px;padding:32px;border-radius:16px;background:#fff;box-shadow:0 10px 30px rgba(0,0,0,.08)}
h1{margin:0 0 8px;color:hsl(${hue} 60% 40%)}small{color:#777}</style></head>
<body><div class="card"><small>Local stand-in build · prompt ${r.n} of ${r.prompt_limit}</small>
<h1>${esc(prompt.slice(0, 80))}</h1><p>${esc(r.objective ?? "")}</p>
<p><small>Set ANTHROPIC_API_KEY to have Claude build real pages.</small></p></div></body></html>`;
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret = process.env.HX_SERVER_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!url || !anonKey || (!serviceKey && !secret)) {
    return Response.json({ error: "The hackathon server is not configured yet." }, { status: 500 });
  }
  if (!auth.startsWith("Bearer ")) {
    return Response.json({ error: "Sign in first." }, { status: 401 });
  }

  let body: { hackathonId?: string; prompt?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  const hackathonId = String(body.hackathonId ?? "");
  const prompt = String(body.prompt ?? "").trim();

  // Every call runs as the signed-in player.
  const db = createClient(url, anonKey, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await db.rpc("hx_reserve_prompt", { p_id: hackathonId, p_prompt: prompt });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  const reserved = (Array.isArray(data) ? data[0] : data) as Reserved | undefined;
  if (!reserved) return Response.json({ error: "Could not reserve a prompt." }, { status: 400 });

  // Saving a build needs the hackathon's server key; the Supabase service key is the fallback.
  const saver = secret
    ? db
    : createClient(url, serviceKey!, { auth: { persistSession: false, autoRefreshToken: false } });

  async function complete(html: string | null): Promise<boolean> {
    const { error: err } = await saver.rpc("hx_complete_prompt", {
      p_secret: secret ?? null,
      p_prompt_id: reserved!.prompt_id,
      p_html: html,
    });
    if (err) console.error("hx_complete_prompt", err.message);
    return !err;
  }

  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  if (!hasKey && process.env.NODE_ENV === "production") {
    await complete(null);
    return Response.json(
      { error: "The AI builder is not switched on yet (no Claude API key). Your prompt was not used." },
      { status: 503 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          /* the player closed the page; keep building and save anyway */
        }
      };

      try {
        let text = "";
        if (!hasKey) {
          text = standIn(reserved, prompt);
          for (let i = 0; i < text.length; i += 120) {
            send(text.slice(i, i + 120));
            await new Promise((r) => setTimeout(r, 40));
          }
        } else {
          const client = new Anthropic();
          const s = client.messages.stream({
            model: MODEL,
            max_tokens: 32000,
            output_config: { effort: "medium" },
            system: SYSTEM,
            messages: [{ role: "user", content: userMessage(reserved, prompt) }],
          });
          s.on("text", (delta) => {
            text += delta;
            send(delta);
          });
          const final = await s.finalMessage();
          if (final.stop_reason === "refusal") {
            throw new Error("Claude declined to build this prompt. Your prompt was given back.");
          }
          if (final.stop_reason === "max_tokens") {
            throw new Error("The page was too long to finish. Your prompt was given back.");
          }
        }

        const html = extractHtml(text);
        if (!(await complete(html))) {
          send(`${ERROR_MARK}Your build could not be saved. Your prompt will be given back within a few minutes.`);
        }
      } catch (e) {
        await complete(null);
        let msg = "The build failed. Your prompt was given back.";
        if (e instanceof Anthropic.RateLimitError) msg = "The builder is busy right now. Your prompt was given back; try again.";
        else if (e instanceof Anthropic.AuthenticationError) msg = "The AI builder's key is not valid. Your prompt was given back.";
        else if (e instanceof Error && e.message.includes("given back")) msg = e.message;
        console.error("hackathon build", e);
        send(`${ERROR_MARK}${msg}`);
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Prompt-Number": String(reserved.n),
    },
  });
}
