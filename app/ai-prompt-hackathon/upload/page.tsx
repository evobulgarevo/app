"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Header from "@/components/hackathon/Header";
import SignIn from "@/components/hackathon/SignIn";
import { BuildFrame } from "@/components/hackathon/Builds";
import { Footer } from "@/components/hackathon/Chrome";
import { supabase } from "@/lib/supabase";
import { BASE } from "@/lib/hackathon/base";
import { errorText } from "@/lib/hackathon/format";
import { KIND_LABEL } from "@/lib/hackathon/types";
import { useMe } from "@/lib/hackathon/useMe";

const MAX_BYTES = 1_500_000;
const KINDS = ["landing", "website", "app", "game", "mockup"];

// Upload something built outside the app: a single HTML file (it runs in a
// sandbox, like every build here), a link to the live thing, or both.
export default function UploadPage() {
  const me = useMe();
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("app");
  const [tagline, setTagline] = useState("");
  const [html, setHtml] = useState("");
  const [fileName, setFileName] = useState("");
  const [url, setUrl] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function readFile(f: File | undefined) {
    setError("");
    if (!f) return;
    if (!/\.html?$/i.test(f.name) && f.type !== "text/html") {
      return setError(
        "Upload a single .html file. Inline your CSS and JavaScript.",
      );
    }
    if (f.size > MAX_BYTES) return setError("That file is over 1.5 MB.");
    const text = await f.text();
    setHtml(text);
    setFileName(f.name);
    if (!title) {
      const m = text.match(/<title>([^<]{3,160})<\/title>/i);
      setTitle(
        m
          ? m[1].trim()
          : f.name.replace(/\.html?$/i, "").replace(/[-_]+/g, " "),
      );
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data, error: err } = await supabase.rpc("hx_upload_build", {
      p_title: title,
      p_kind: kind,
      p_tagline: tagline,
      p_html: html,
      p_url: url,
    });
    if (err) {
      setBusy(false);
      return setError(errorText(err));
    }
    router.push(`${BASE}/b/${data as string}?story=1`);
  }

  return (
    <>
      <Header me={me} />
      <main className="hx-page hx-upload-page">
        <header className="hx-hub-head">
          <span className="hx-kicker">Your portfolio</span>
          <h1>Upload a build</h1>
          <p className="muted">
            Built something outside BOFFO_? Add it to your portfolio so people
            can vote, pump and pay $1 for it.
          </p>
        </header>

        {!me.loading && !me.signedIn ? (
          <div className="hx-empty">
            <h2>Sign in to upload</h2>
            <p className="muted">
              Your uploads live on your profile, next to the builds you make
              here.
            </p>
            <SignIn label="Sign in with Google" />
          </div>
        ) : (
          <form className="hx-upload" onSubmit={submit}>
            <div className="hx-upload-form">
              <label className="hx-field">
                <span>Name</span>
                <input
                  required
                  minLength={3}
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. RainCheck: an umbrella that predicts the weather"
                />
              </label>

              <div className="hx-field">
                <span>What is it?</span>
                <div className="hx-pick-row">
                  {KINDS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`hx-pick ${kind === k ? "on" : ""}`}
                      aria-pressed={kind === k}
                      onClick={() => setKind(k)}
                    >
                      {KIND_LABEL[k]}
                    </button>
                  ))}
                </div>
              </div>

              <label className="hx-field">
                <span>Tagline</span>
                <input
                  maxLength={160}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="One line that sells it"
                />
              </label>

              <div className="hx-field">
                <span>HTML file</span>
                <div
                  className={`hx-drop ${drag ? "is-over" : ""} ${fileName ? "has-file" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    readFile(e.dataTransfer.files[0]);
                  }}
                  onClick={() => file.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) =>
                    (e.key === "Enter" || e.key === " ") &&
                    file.current?.click()
                  }
                >
                  <input
                    ref={file}
                    type="file"
                    accept=".html,.htm,text/html"
                    hidden
                    onChange={(e) => readFile(e.target.files?.[0])}
                  />
                  {fileName ? (
                    <>
                      <strong>{fileName}</strong>
                      <span className="muted small">
                        {(html.length / 1024).toFixed(0)} KB · click to replace
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="hx-drop-icon" aria-hidden>
                        ⇪
                      </span>
                      <strong>
                        Drop an .html file here, or click to choose
                      </strong>
                      <span className="muted small">
                        One self-contained file, up to 1.5 MB. It runs in a
                        sandbox.
                      </span>
                    </>
                  )}
                </div>
              </div>

              <label className="hx-field">
                <span>Live link {html ? "(optional)" : ""}</span>
                <input
                  type="url"
                  inputMode="url"
                  maxLength={500}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://your-app.com"
                />
              </label>

              {error && <p className="hx-err">{error}</p>}
              <div className="hx-upload-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !title.trim() || (!html && !url.trim())}
                >
                  {busy ? "Uploading…" : "Upload to my portfolio →"}
                </button>
                <span className="muted small">
                  Next, you can add its story: problem, solution and features.
                </span>
              </div>
            </div>

            <div className="hx-upload-preview">
              <div className="hx-intro-bar" aria-hidden>
                <span className="hx-window-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="hx-intro-url">
                  {fileName || url.replace(/^https?:\/\//, "") || "Preview"}
                </span>
              </div>
              {html ? (
                <BuildFrame
                  html={html}
                  title="Preview of your upload"
                  className="hx-upload-frame"
                />
              ) : (
                <div className="hx-upload-empty">
                  <span aria-hidden>◱</span>
                  <p className="muted small">
                    Your HTML file shows up here, running live.
                  </p>
                </div>
              )}
            </div>
          </form>
        )}
        <Footer />
      </main>
    </>
  );
}
