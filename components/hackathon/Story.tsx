"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { errorText } from "@/lib/hackathon/format";
import type { Build, Story, StoryFeature } from "@/lib/hackathon/types";

const MAX_FEATURES = 6;

export function hasStory(s: Story | null | undefined): boolean {
  if (!s) return false;
  return Boolean(
    s.problem ||
    s.solution ||
    s.audience ||
    (s.features ?? []).some((f) => f.title) ||
    s.cta_url,
  );
}

// The landing-page sections under a build, in the builder's own words.
export function StorySections(props: {
  build: Build;
  mine: boolean;
  onEdit: () => void;
}) {
  const { build, mine, onEdit } = props;
  const s = build.story ?? {};
  const features = (s.features ?? []).filter((f) => f.title?.trim());

  if (!hasStory(s)) {
    if (!mine) return null;
    return (
      <section className="hx-story-empty">
        <div>
          <span className="hx-lp-kicker">Make it a landing page</span>
          <h2>Tell people what you built</h2>
          <p className="muted">
            Add the problem, your solution, who it&apos;s for and its best
            features. Builds with a story get more votes, more pumps and more $1
            backers.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onEdit}>
          Write the story
        </button>
      </section>
    );
  }

  return (
    <div className="hx-story">
      {mine && (
        <button type="button" className="hx-story-edit" onClick={onEdit}>
          ✎ Edit the story
        </button>
      )}

      {(s.problem || s.solution || s.audience) && (
        <section className="hx-story-block hx-story-idea">
          <div className="hx-story-head">
            <span className="hx-lp-kicker">1.0 The idea</span>
            <h2>{build.tagline || "Why this exists"}</h2>
          </div>
          <div className="hx-prd">
            <div className="hx-prd-bar">
              <span className="hx-window-dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <span>Brief</span>
            </div>
            {s.problem && (
              <div className="hx-prd-row">
                <span className="hx-prd-label">Problem</span>
                <p>{s.problem}</p>
              </div>
            )}
            {s.solution && (
              <div className="hx-prd-row">
                <span className="hx-prd-label">Solution</span>
                <p>{s.solution}</p>
              </div>
            )}
            {s.audience && (
              <div className="hx-prd-row">
                <span className="hx-prd-label">Built for</span>
                <p>{s.audience}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {features.length > 0 && (
        <section className="hx-story-block">
          <div className="hx-story-head">
            <span className="hx-lp-kicker">2.0 What it does</span>
            <h2>
              {features.length === 1
                ? "The key feature"
                : `${features.length} reasons to use it`}
            </h2>
          </div>
          <div className="hx-feature-grid">
            {features.map((f, i) => (
              <article key={i} className="hx-feature">
                <span className="hx-feature-n">{`${i + 1}.0`}</span>
                <h3>{f.title}</h3>
                {f.body && <p>{f.body}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      {s.cta_url && (
        <section className="hx-story-cta">
          <div>
            <span className="hx-lp-kicker">Try it</span>
            <h2>{build.tagline || build.objective || "See it for yourself"}</h2>
          </div>
          <a
            className="btn btn-primary"
            href={s.cta_url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
          >
            {s.cta_label || "Open it"} ↗
          </a>
        </section>
      )}
    </div>
  );
}

// The builder's editor for the story.
export function StoryEditor(props: {
  build: Build;
  onClose: () => void;
  onSaved: (b: Build) => void;
}) {
  const { build, onClose, onSaved } = props;
  const s = build.story ?? {};
  const [tagline, setTagline] = useState(build.tagline ?? "");
  const [problem, setProblem] = useState(s.problem ?? "");
  const [solution, setSolution] = useState(s.solution ?? "");
  const [audience, setAudience] = useState(s.audience ?? "");
  const [features, setFeatures] = useState<StoryFeature[]>(
    s.features?.length ? s.features : [{ title: "", body: "" }],
  );
  const [ctaLabel, setCtaLabel] = useState(s.cta_label ?? "");
  const [ctaUrl, setCtaUrl] = useState(s.cta_url ?? build.external_url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  function setFeature(i: number, patch: Partial<StoryFeature>) {
    setFeatures((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  }

  async function save() {
    setBusy(true);
    setError("");
    const story: Story = {
      problem: problem.trim() || undefined,
      solution: solution.trim() || undefined,
      audience: audience.trim() || undefined,
      features: features
        .map((f) => ({ title: f.title.trim(), body: f.body.trim() }))
        .filter((f) => f.title),
      cta_label: ctaLabel.trim() || undefined,
      cta_url: ctaUrl.trim() || undefined,
    };
    const { error: err } = await supabase.rpc("hx_update_story", {
      p_build: build.id,
      p_tagline: tagline,
      p_story: story,
    });
    setBusy(false);
    if (err) return setError(errorText(err));
    onSaved({ ...build, tagline: tagline.trim() || null, story });
  }

  return (
    <div className="hx-sheet-back" onClick={onClose}>
      <div
        className="hx-sheet"
        role="dialog"
        aria-modal
        aria-label="Edit the story"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hx-sheet-head">
          <div>
            <span className="hx-kicker">Landing page</span>
            <h2>Tell the story of your build</h2>
          </div>
          <button type="button" className="btn btn-small" onClick={onClose}>
            Close ✕
          </button>
        </div>

        <div className="hx-sheet-body">
          <label className="hx-field">
            <span>Tagline</span>
            <input
              value={tagline}
              maxLength={160}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="One line that sells it, e.g. Weather you can carry."
            />
          </label>
          <label className="hx-field">
            <span>The problem</span>
            <textarea
              rows={3}
              maxLength={600}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="What's broken or missing today?"
            />
          </label>
          <label className="hx-field">
            <span>Your solution</span>
            <textarea
              rows={3}
              maxLength={600}
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              placeholder="How does your build fix it?"
            />
          </label>
          <label className="hx-field">
            <span>Built for</span>
            <input
              value={audience}
              maxLength={200}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Who is it for? e.g. Commuters in rainy cities"
            />
          </label>

          <div className="hx-field">
            <span>Features</span>
            <div className="hx-feature-edit">
              {features.map((f, i) => (
                <div key={i} className="hx-feature-edit-row">
                  <b>{`${i + 1}.0`}</b>
                  <input
                    value={f.title}
                    maxLength={80}
                    onChange={(e) => setFeature(i, { title: e.target.value })}
                    placeholder="Feature name"
                  />
                  <input
                    value={f.body}
                    maxLength={240}
                    onChange={(e) => setFeature(i, { body: e.target.value })}
                    placeholder="One sentence on what it does"
                  />
                  <button
                    type="button"
                    className="hx-icon-btn"
                    aria-label="Remove this feature"
                    onClick={() =>
                      setFeatures((fs) =>
                        fs.length > 1
                          ? fs.filter((_, j) => j !== i)
                          : [{ title: "", body: "" }],
                      )
                    }
                  >
                    ✕
                  </button>
                </div>
              ))}
              {features.length < MAX_FEATURES && (
                <button
                  type="button"
                  className="btn btn-small btn-ghost"
                  onClick={() =>
                    setFeatures((fs) => [...fs, { title: "", body: "" }])
                  }
                >
                  + Add a feature
                </button>
              )}
            </div>
          </div>

          <div className="hx-field-row">
            <label className="hx-field">
              <span>Button label</span>
              <input
                value={ctaLabel}
                maxLength={40}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Try the live app"
              />
            </label>
            <label className="hx-field">
              <span>Button link</span>
              <input
                value={ctaUrl}
                maxLength={500}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://"
                inputMode="url"
              />
            </label>
          </div>
        </div>

        <div className="hx-sheet-foot">
          {error && <p className="hx-err">{error}</p>}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={save}
          >
            {busy ? "Saving…" : "Save the story"}
          </button>
        </div>
      </div>
    </div>
  );
}
