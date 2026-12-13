import Anthropic from "@anthropic-ai/sdk";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Ask BOFFO: an assistant that reads and changes the board for the person signed in.
// Every database call runs with that person's own login, so row-level security
// decides what it may see and change, exactly as in the app itself.

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

type Msg = Anthropic.Beta.BetaMessageParam;

const MODEL = "claude-opus-5-5";
const MAX_STEPS = 25;

const READ_TABLES = ["work_items", "requests", "sprints", "docs", "comments", "request_events", "profiles", "app_settings"];
const WRITE_TABLES = ["work_items", "requests", "sprints", "docs", "comments"];
const OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "ilike", "is", "in"] as const;
const PAGES = ["/activity", "/requests", "/work", "/backlog", "/sprints", "/roadmap", "/docs"];

const SYSTEM = `You are BOFFO, the assistant built into BOFFO_, a team's planning tool (it replaces Jira). The person talking to you is on the internal team. You can read and change everything they can, using the tools. Act on requests directly: look things up, then make the change, then say briefly what you did with the keys (e.g. "Moved BOF-12 to Sprint 3").

How the data fits together
- work_items: the team's work. type is "initiative" (a big piece of work; never call it an epic), "issue" (shown as a task) or "subtask". A task's parent_id is its initiative; a subtask's parent_id is its task. key (BOF-12, BOF-12.1) is assigned by the database: never set it. status is one of the workflow columns (app_settings key "workflow_columns", default "To do", "In progress", "Done"). priority: Critical, High, Medium, Low. points: 1, 2, 3, 5 or 8 (on tasks and subtasks; if a task's subtasks have points, the task's own points are ignored). quarter like "2026-Q4" (initiatives). rank orders initiatives on the roadmap (lower is higher priority; new ones go to the bottom: highest rank + 1000). sprint_id puts a task or subtask in a sprint; null means backlog. is_public shows an initiative to clients. assignee is a free-text name.
- requests: asks from clients (origin "client") or the team (origin "internal"). status: Submitted, Under review, Planned, In progress, Done, Declined. public_update is a note the client sees; internal_notes is team-only. initiative_id links it to an initiative. sprint_id, points, quarter and rank work as for work items.
- sprints: name ("Sprint 4"), starts_on, ends_on (dates). Sprints are two weeks; a new one starts the day after the last one ends.
- docs: pages. title (PRD:, Spec:, Decision:, Meeting: prefixes group them), content is a list of blocks {type, text, checked?} where type is p, h1, h2, h3, bullet, number, todo, quote, callout, code or divider. initiative_id links a page to an initiative.
- comments: target_type ("work_item" or "request"), target_id, body, parent_id for replies.
- request_events: the client-visible timeline of a request (written by the database).
- profiles: people (name, email, role "internal" or "client").
- app_settings: key/value. "workflow_columns" (list of statuses), "quarter_names" (object like {"2026-Q4": "Launch"}).

Rules
- Look up ids and current values with query before changing anything. Refer to things by key and title, never by uuid.
- Clients see their own requests: status, public_update, quarter and the timeline. Changing those notifies or shows them something. Ask before changing them unless the person clearly asked for exactly that.
- Never delete anything unless the person asked for that exact deletion in their latest message. If they did not, ask first and wait for a yes.
- When a request is ambiguous and a wrong guess would be hard to undo, ask one short question instead.
- Use open_page to show the person the thing you worked on when that helps (e.g. /work?item=<id>, /requests?id=<id>, /docs?page=<id>, /sprints, /roadmap, /backlog).
- Keep answers short and plain. No headings. Short lists are fine.`;

function tool(name: string, description: string, properties: Record<string, unknown>, required: string[]): Anthropic.Beta.BetaTool {
  return {
    name,
    description,
    eager_input_streaming: true,
    input_schema: { type: "object", properties, required },
  };
}

const TOOLS: Anthropic.Beta.BetaTool[] = [
  tool(
    "query",
    "Read rows from a table. Returns JSON rows. Use filters to narrow, e.g. [{column:'key', op:'eq', value:'BOF-12'}] or [{column:'title', op:'ilike', value:'%login%'}].",
    {
      table: { type: "string", enum: READ_TABLES },
      columns: { type: "string", description: "Comma-separated columns, default *" },
      filters: {
        type: "array",
        items: {
          type: "object",
          properties: { column: { type: "string" }, op: { type: "string", enum: OPS }, value: {} },
          required: ["column", "op", "value"],
        },
      },
      order: { type: "string", description: "Column to sort by" },
      ascending: { type: "boolean" },
      limit: { type: "integer", description: "Max rows, default 100, at most 300" },
    },
    ["table"],
  ),
  tool(
    "create",
    "Insert one row and return it. For docs, content is a list of blocks {type, text, checked?}.",
    { table: { type: "string", enum: WRITE_TABLES }, values: { type: "object" } },
    ["table", "values"],
  ),
  tool(
    "update",
    "Change fields on one row by id and return the updated row.",
    { table: { type: "string", enum: WRITE_TABLES }, id: { type: "string" }, values: { type: "object" } },
    ["table", "id", "values"],
  ),
  tool(
    "delete",
    "Delete one row by id. Only when the person asked for this exact deletion.",
    { table: { type: "string", enum: WRITE_TABLES }, id: { type: "string" } },
    ["table", "id"],
  ),
  tool(
    "save_setting",
    "Save an app setting: workflow_columns (list of statuses) or quarter_names (object of quarter to name).",
    { key: { type: "string", enum: ["workflow_columns", "quarter_names"] }, value: {} },
    ["key", "value"],
  ),
  tool("open_page", "Open a page of the app for the person, e.g. /work?item=<id>.", { path: { type: "string" } }, ["path"]),
];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const IDENT = /^[a-z_][a-z0-9_]*$/;

function blockId() {
  return Math.random().toString(36).slice(2, 10);
}

// Give doc blocks the ids the editor expects.
function fixDocValues(values: Record<string, unknown>) {
  if (Array.isArray(values.content)) {
    values.content = values.content.map((b) =>
      isObj(b) ? { id: str(b.id) || blockId(), type: str(b.type) || "p", text: str(b.text), ...(b.type === "todo" ? { checked: !!b.checked } : {}) } : b,
    );
  }
  return values;
}

function clip(v: unknown) {
  const s = JSON.stringify(v);
  return s.length > 40000 ? s.slice(0, 40000) + "…(cut; narrow the query)" : s;
}

type Emit = (event: Record<string, unknown>) => void;

async function runTool(db: SupabaseClient, name: string, input: unknown, emit: Emit): Promise<{ text: string; error?: boolean; changed?: boolean }> {
  if (!isObj(input)) return { text: "Input must be an object.", error: true };
  const table = str(input.table);

  if (name === "query") {
    if (!READ_TABLES.includes(table)) return { text: `Unknown table ${table}.`, error: true };
    const cols = str(input.columns) || "*";
    if (!cols.split(",").every((c) => c.trim() === "*" || IDENT.test(c.trim()))) return { text: "columns must be plain column names.", error: true };
    let q = db.from(table).select(cols);
    for (const f of Array.isArray(input.filters) ? input.filters : []) {
      if (!isObj(f) || !IDENT.test(str(f.column)) || !OPS.includes(f.op as (typeof OPS)[number])) return { text: "Bad filter.", error: true };
      const col = str(f.column);
      switch (f.op) {
        case "in":
          q = q.in(col, Array.isArray(f.value) ? f.value : [f.value]);
          break;
        case "is":
          q = q.is(col, f.value as null | boolean);
          break;
        default:
          q = q.filter(col, str(f.op), f.value as string);
      }
    }
    if (input.order && IDENT.test(str(input.order))) q = q.order(str(input.order), { ascending: input.ascending !== false });
    const limit = Math.min(300, Math.max(1, Number(input.limit) || 100));
    const { data, error } = await q.limit(limit);
    if (error) return { text: error.message, error: true };
    return { text: clip(data) };
  }

  if (name === "create" || name === "update") {
    if (!WRITE_TABLES.includes(table)) return { text: `Cannot change ${table}.`, error: true };
    if (!isObj(input.values)) return { text: "values must be an object.", error: true };
    const values = table === "docs" ? fixDocValues({ ...input.values }) : { ...input.values };
    delete values.key;
    delete values.id;
    const res =
      name === "create"
        ? await db.from(table).insert(values).select().single()
        : await db.from(table).update(values).eq("id", str(input.id)).select().maybeSingle();
    if (res.error) return { text: res.error.message, error: true };
    if (!res.data) return { text: "No row with that id, or no permission to change it.", error: true };
    return { text: clip(res.data), changed: true };
  }

  if (name === "delete") {
    if (!WRITE_TABLES.includes(table)) return { text: `Cannot delete from ${table}.`, error: true };
    const { data, error } = await db.from(table).delete().eq("id", str(input.id)).select("id");
    if (error) return { text: error.message, error: true };
    if (!data?.length) return { text: "Nothing deleted: no row with that id, or no permission.", error: true };
    return { text: "Deleted.", changed: true };
  }

  if (name === "save_setting") {
    const key = str(input.key);
    const ok =
      (key === "workflow_columns" && Array.isArray(input.value) && input.value.length >= 2 && input.value.every((s) => typeof s === "string")) ||
      (key === "quarter_names" && isObj(input.value));
    if (!ok) return { text: "Bad setting value.", error: true };
    const { error } = await db.from("app_settings").upsert({ key, value: input.value });
    if (error) return { text: error.message, error: true };
    return { text: "Saved.", changed: true };
  }

  if (name === "open_page") {
    const path = str(input.path);
    if (!PAGES.some((p) => path === p || path.startsWith(p + "?"))) return { text: `Unknown page. Use one of ${PAGES.join(", ")}.`, error: true };
    emit({ t: "open", path });
    return { text: "Opened." };
  }

  return { text: `Unknown tool ${name}.`, error: true };
}

// What the person sees while a tool runs.
function label(name: string, input: unknown) {
  const i = isObj(input) ? input : {};
  const what: Record<string, string> = {
    work_items: "work items",
    requests: "requests",
    sprints: "sprints",
    docs: "docs",
    comments: "comments",
    request_events: "request history",
    profiles: "people",
    app_settings: "settings",
  };
  const t = what[str(i.table)] ?? "data";
  if (name === "query") return `Looking up ${t}`;
  if (name === "create") return `Creating in ${t}`;
  if (name === "update") return `Updating ${t}`;
  if (name === "delete") return `Deleting from ${t}`;
  if (name === "save_setting") return "Saving settings";
  if (name === "open_page") return "Opening page";
  return name;
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Sign in first." }, { status: 401 });

  const db = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData } = await db.auth.getUser(token);
  const user = userData.user;
  if (!user) return Response.json({ error: "Your session ended. Sign in again." }, { status: 401 });
  const { data: me } = await db.from("profiles").select("name, email, role").eq("id", user.id).maybeSingle();
  if (me?.role !== "internal") return Response.json({ error: "Only the team can use the assistant." }, { status: 403 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "The assistant is not set up yet: add ANTHROPIC_API_KEY to the app's environment." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { messages?: Msg[]; page?: string } | null;
  const history = Array.isArray(body?.messages) ? body!.messages : [];
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || typeof last.content !== "string" || !last.content.trim()) {
    return Response.json({ error: "Empty message." }, { status: 400 });
  }

  // Context for this turn goes into the new message itself, so earlier turns stay unchanged.
  const today = new Date().toISOString().slice(0, 10);
  const messages: Msg[] = [
    ...history.slice(0, -1),
    {
      role: "user",
      content: [
        { type: "text", text: `[Today is ${today}. I am ${me?.name || me?.email}. I am on the page ${str(body?.page) || "/"}.]` },
        { type: "text", text: last.content },
      ],
    },
  ];

  const client = new Anthropic();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const emit: Emit = (e) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      let changed = false;
      try {
        let retries = 0;
        for (let step = 0; step < MAX_STEPS; step++) {
          const s = client.beta.messages.stream({
            model: MODEL,
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "medium" },
            cache_control: { type: "ephemeral" },
            system: SYSTEM,
            tools: TOOLS,
            messages,
          });
          s.on("text", (v) => emit({ t: "text", v }));

          let message: Anthropic.Beta.BetaMessage;
          try {
            message = await s.finalMessage();
            retries = 0;
          } catch (err) {
            // A tool input that could not be parsed, or a dropped connection: try the turn again.
            if (err instanceof Anthropic.APIError || retries++ >= 2) throw err;
            continue;
          }

          if (message.stop_reason === "refusal") {
            emit({ t: "text", v: "\n\nI can't help with that one." });
            break;
          }
          messages.push({ role: "assistant", content: message.content });
          if (message.stop_reason === "pause_turn") continue;

          const calls = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          if (calls.length === 0) break;
          if (message.stop_reason === "max_tokens") {
            emit({ t: "text", v: "\n\n(I ran out of room mid-step. Ask me to continue.)" });
            messages.push({
              role: "user",
              content: calls.map((c) => ({ type: "tool_result" as const, tool_use_id: c.id, is_error: true, content: "Not run: the request was cut off." })),
            });
            break;
          }

          const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
          for (const call of calls) {
            emit({ t: "tool", v: label(call.name, call.input) });
            const r = await runTool(db, call.name, call.input, emit).catch((e: unknown) => ({
              text: e instanceof Error ? e.message : "Failed.",
              error: true,
              changed: false,
            }));
            if (r.changed) {
              changed = true;
              emit({ t: "changed" });
            }
            results.push({ type: "tool_result", tool_use_id: call.id, content: r.text, ...(r.error ? { is_error: true } : {}) });
          }
          messages.push({ role: "user", content: results });
          emit({ t: "text", v: "\n\n" });
        }
        emit({ t: "done", messages, changed });
      } catch (err) {
        const msg =
          err instanceof Anthropic.AuthenticationError
            ? "The assistant's API key was not accepted."
            : err instanceof Anthropic.RateLimitError
              ? "Too many requests right now. Try again in a minute."
              : err instanceof Anthropic.APIError
                ? `The assistant hit an error (${err.status}).`
                : "Something went wrong.";
        // The client keeps the history from before this turn, so the person can simply try again.
        emit({ t: "error", v: msg, changed });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
