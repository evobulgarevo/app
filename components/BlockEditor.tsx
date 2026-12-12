"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BLOCK_MENU, Block, BlockType, PLACEHOLDER, block } from "@/lib/docs";

/* Caret helpers for plain-text contentEditable blocks. */

function caretOffset(el: HTMLElement): number {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return 0;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return 0;
  const pre = range.cloneRange();
  pre.selectNodeContents(el);
  pre.setEnd(range.startContainer, range.startOffset);
  return pre.toString().length;
}

function selectionIsCollapsed() {
  const sel = window.getSelection();
  return !sel || sel.isCollapsed;
}

function placeCaret(el: HTMLElement, offset: number) {
  el.focus();
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = offset;
  let node = walker.nextNode();
  while (node) {
    const len = node.textContent?.length ?? 0;
    if (left <= len) {
      range.setStart(node, left);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    left -= len;
    node = walker.nextNode();
  }
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

const LISTS: BlockType[] = ["bullet", "number", "todo"];
const CONTINUES: BlockType[] = ["bullet", "number", "todo"];

const SHORTCUTS: [RegExp, BlockType][] = [
  [/^### /, "h3"],
  [/^## /, "h2"],
  [/^# /, "h1"],
  [/^[-*] /, "bullet"],
  [/^1[.)] /, "number"],
  [/^\[ ?\] /, "todo"],
  [/^> /, "quote"],
  [/^! /, "callout"],
];

type Menu = { id: string; query: string; index: number; top: number; left: number };

// A Notion-style editor: one plain-text block per line, "/" for commands,
// Markdown shortcuts, Enter to split, Backspace to merge, drag to reorder.
export default function BlockEditor({ initial, onChange }: { initial: Block[]; onChange: (blocks: Block[]) => void }) {
  const [blocks, setBlocks] = useState<Block[]>(() => (initial.length ? initial : [block("p")]));
  const els = useRef(new Map<string, HTMLElement>());
  const focusNext = useRef<{ id: string; offset: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [handleMenu, setHandleMenu] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; over: string | null; after: boolean } | null>(null);
  const initialJson = useRef<string | null>(null);
  if (initialJson.current === null) initialJson.current = JSON.stringify(blocks);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => {
    // Only report real edits, not the first render.
    const json = JSON.stringify(blocks);
    if (json === initialJson.current) return;
    initialJson.current = json;
    changeRef.current(blocks);
  }, [blocks]);

  useLayoutEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    focusNext.current = null;
    const el = els.current.get(f.id);
    if (el) placeCaret(el, f.offset);
  });

  // One stable ref function per block, so React never re-attaches it while you
  // type. The text is written into the element only when it first appears.
  const latest = useRef(blocks);
  latest.current = blocks;
  const refFns = useRef(new Map<string, (el: HTMLElement | null) => void>());
  const setRef = useCallback((b: Block) => {
    let fn = refFns.current.get(b.id);
    if (!fn) {
      const id = b.id;
      fn = (el: HTMLElement | null) => {
        if (el) {
          if (els.current.get(id) !== el) el.textContent = latest.current.find((x) => x.id === id)?.text ?? "";
          els.current.set(id, el);
        } else {
          els.current.delete(id);
        }
      };
      refFns.current.set(id, fn);
    }
    return fn;
  }, []);

  function update(id: string, patch: Partial<Block>) {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  function setText(id: string, text: string) {
    const el = els.current.get(id);
    if (el) el.textContent = text;
  }

  function insertAfter(id: string, nb: Block, focusOffset = 0) {
    focusNext.current = { id: nb.id, offset: focusOffset };
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      const next = [...prev];
      next.splice(i + 1, 0, nb);
      return next;
    });
  }

  function turnInto(id: string, type: BlockType, clearText = false, caret?: number) {
    setMenu(null);
    setHandleMenu(null);
    if (type === "divider") {
      const nb = block("p");
      focusNext.current = { id: nb.id, offset: 0 };
      setBlocks((prev) => {
        const i = prev.findIndex((b) => b.id === id);
        const next = [...prev];
        next.splice(i, 1, { ...prev[i], type: "divider", text: "" }, nb);
        return next;
      });
      return;
    }
    if (clearText) setText(id, "");
    const el = els.current.get(id);
    const text = el?.textContent ?? "";
    focusNext.current = { id, offset: caret ?? text.length };
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, type, text, ...(type === "todo" ? { checked: !!b.checked } : {}) } : b)));
  }

  function remove(id: string) {
    setHandleMenu(null);
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      const next = prev.filter((b) => b.id !== id);
      if (next.length === 0) {
        const nb = block("p");
        focusNext.current = { id: nb.id, offset: 0 };
        return [nb];
      }
      const target = next[Math.max(0, i - 1)];
      focusNext.current = { id: target.id, offset: target.text.length };
      return next;
    });
  }

  function duplicate(id: string) {
    setHandleMenu(null);
    const b = blocks.find((x) => x.id === id);
    if (!b) return;
    insertAfter(id, { ...b, id: block("p").id }, b.text.length);
  }

  function openMenuFor(id: string, query: string) {
    const el = els.current.get(id);
    const box = wrap.current?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    if (!el || !box || !r) return;
    setMenu((m) => ({ id, query, index: m && m.id === id ? Math.min(m.index, 99) : 0, top: r.bottom - box.top + 4, left: r.left - box.left }));
  }

  const filtered = menu
    ? BLOCK_MENU.filter((c) => !menu.query || c.label.toLowerCase().includes(menu.query.toLowerCase()) || c.keys.includes(menu.query.toLowerCase()))
    : [];

  function onInput(b: Block, el: HTMLElement) {
    const text = el.textContent ?? "";

    // Markdown shortcuts at the start of a paragraph.
    if (b.type === "p") {
      if (text === "---") return turnInto(b.id, "divider");
      if (text === "```") return turnInto(b.id, "code", true);
      for (const [re, type] of SHORTCUTS) {
        const m = re.exec(text);
        if (m) {
          const off = caretOffset(el);
          const rest = text.slice(m[0].length);
          el.textContent = rest;
          focusNext.current = { id: b.id, offset: Math.max(0, off - m[0].length) };
          setBlocks((prev) => prev.map((x) => (x.id === b.id ? { ...x, type, text: rest, ...(type === "todo" ? { checked: false } : {}) } : x)));
          return;
        }
      }
    }

    // "/" opens the command menu; the words after it filter it.
    const slash = /^\/([\w -]*)$/.exec(text);
    if (slash && b.type !== "code") openMenuFor(b.id, slash[1]);
    else if (menu?.id === b.id) setMenu(null);

    update(b.id, { text });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLElement>, b: Block, index: number) {
    const el = e.currentTarget;

    if (menu && menu.id === b.id) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMenu({ ...menu, index: (menu.index + 1) % Math.max(filtered.length, 1) });
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMenu({ ...menu, index: (menu.index - 1 + filtered.length) % Math.max(filtered.length, 1) });
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const pick = filtered[menu.index];
        if (pick) turnInto(b.id, pick.type, true);
        else setMenu(null);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setMenu(null);
        return;
      }
    }

    const text = el.textContent ?? "";

    if (e.key === "Enter" && !e.shiftKey) {
      if (b.type === "code" && !(e.metaKey || e.ctrlKey)) return; // newline inside code
      e.preventDefault();
      if (!text && (LISTS.includes(b.type) || b.type === "quote" || b.type === "callout")) {
        turnInto(b.id, "p");
        return;
      }
      const off = b.type === "code" ? text.length : caretOffset(el);
      const before = text.slice(0, off);
      const after = text.slice(off);
      el.textContent = before;
      update(b.id, { text: before });
      const type: BlockType = CONTINUES.includes(b.type) ? b.type : "p";
      insertAfter(b.id, block(type, after));
      return;
    }

    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      document.execCommand("insertText", false, "\n");
      return;
    }

    if (e.key === "Backspace" && selectionIsCollapsed() && caretOffset(el) === 0) {
      if (b.type !== "p") {
        e.preventDefault();
        turnInto(b.id, "p", false, 0);
        return;
      }
      if (index === 0) return;
      e.preventDefault();
      const prev = blocks[index - 1];
      if (prev.type === "divider") {
        setBlocks((list) => list.filter((x) => x.id !== prev.id));
        focusNext.current = { id: b.id, offset: 0 };
        return;
      }
      const prevEl = els.current.get(prev.id);
      const prevText = prevEl?.textContent ?? prev.text;
      const merged = prevText + text;
      if (prevEl) prevEl.textContent = merged;
      focusNext.current = { id: prev.id, offset: prevText.length };
      setBlocks((list) => list.filter((x) => x.id !== b.id).map((x) => (x.id === prev.id ? { ...x, text: merged } : x)));
      return;
    }

    if (e.key === "ArrowUp" && caretOffset(el) === 0 && index > 0) {
      const prev = blocks.slice(0, index).reverse().find((x) => x.type !== "divider");
      const prevEl = prev && els.current.get(prev.id);
      if (prevEl) {
        e.preventDefault();
        placeCaret(prevEl, (prevEl.textContent ?? "").length);
      }
      return;
    }

    if (e.key === "ArrowDown" && caretOffset(el) === text.length) {
      const next = blocks.slice(index + 1).find((x) => x.type !== "divider");
      const nextEl = next && els.current.get(next.id);
      if (nextEl) {
        e.preventDefault();
        placeCaret(nextEl, 0);
      }
    }
  }

  // Paste as plain text; several lines become several blocks.
  function onPaste(e: React.ClipboardEvent<HTMLElement>, b: Block) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text/plain").replace(/\r\n/g, "\n");
    const lines = pasted.split("\n");
    if (b.type === "code" || lines.length === 1) {
      document.execCommand("insertText", false, pasted);
      return;
    }
    const el = e.currentTarget;
    const text = el.textContent ?? "";
    const off = caretOffset(el);
    const head = text.slice(0, off) + lines[0];
    const tail = text.slice(off);
    el.textContent = head;
    const extra = lines.slice(1).map((l, i, arr) => {
      const t = i === arr.length - 1 ? l + tail : l;
      const m = SHORTCUTS.find(([re]) => re.test(t));
      return m ? block(m[1], t.replace(m[0], "")) : block("p", t);
    });
    const last = extra[extra.length - 1];
    focusNext.current = { id: last.id, offset: last.text.length - tail.length };
    setBlocks((prev) => {
      const i = prev.findIndex((x) => x.id === b.id);
      const next = [...prev];
      next.splice(i, 1, { ...b, text: head }, ...extra);
      return next;
    });
  }

  // Clicking the empty space below the last block keeps writing there.
  function onTailClick() {
    const last = blocks[blocks.length - 1];
    if (last && last.type === "p" && !last.text) {
      const el = els.current.get(last.id);
      if (el) placeCaret(el, 0);
      return;
    }
    insertAfter(last.id, block("p"));
  }

  useEffect(() => {
    if (!handleMenu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".block-menu, .block-handle")) setHandleMenu(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [handleMenu]);

  function onDrop() {
    if (!drag || !drag.over || drag.over === drag.id) return setDrag(null);
    setBlocks((prev) => {
      const moving = prev.find((x) => x.id === drag.id);
      if (!moving) return prev;
      const rest = prev.filter((x) => x.id !== drag.id);
      const i = rest.findIndex((x) => x.id === drag.over);
      rest.splice(drag.after ? i + 1 : i, 0, moving);
      return rest;
    });
    setDrag(null);
  }

  let number = 0;

  return (
    <div className="editor" ref={wrap}>
      {blocks.map((b, index) => {
        number = b.type === "number" ? number + 1 : 0;
        const dropClass = drag && drag.over === b.id && drag.id !== b.id ? (drag.after ? "drop-after" : "drop-before") : "";
        return (
          <div
            key={b.id}
            className={`blk blk-${b.type} ${b.checked ? "is-checked" : ""} ${dropClass} ${drag?.id === b.id ? "is-dragging" : ""}`}
            onDragOver={(e) => {
              if (!drag) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              const after = e.clientY > r.top + r.height / 2;
              if (drag.over !== b.id || drag.after !== after) setDrag({ ...drag, over: b.id, after });
            }}
            onDrop={(e) => {
              e.preventDefault();
              onDrop();
            }}
          >
            <div className="blk-gutter">
              <button
                type="button"
                className="block-handle"
                aria-label="Add a block below"
                title="Add below"
                onClick={() => insertAfter(b.id, block("p"))}
              >
                +
              </button>
              <button
                type="button"
                className="block-handle"
                draggable
                aria-label="Drag to move, click for options"
                title="Drag to move · click for options"
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", b.id);
                  setDrag({ id: b.id, over: null, after: false });
                }}
                onDragEnd={() => setDrag(null)}
                onClick={() => setHandleMenu(handleMenu === b.id ? null : b.id)}
              >
                ⋮⋮
              </button>
              {handleMenu === b.id && (
                <div className="block-menu" role="menu">
                  <div className="block-menu-label">Turn into</div>
                  {BLOCK_MENU.filter((c) => c.type !== "divider").map((c) => (
                    <button key={c.type} type="button" role="menuitem" className={c.type === b.type ? "active" : ""} onClick={() => turnInto(b.id, c.type)}>
                      <span className="block-menu-icon">{c.icon}</span>
                      {c.label}
                    </button>
                  ))}
                  <div className="block-menu-sep" />
                  <button type="button" role="menuitem" onClick={() => duplicate(b.id)}>
                    <span className="block-menu-icon">⧉</span>Duplicate
                  </button>
                  <button type="button" role="menuitem" className="danger" onClick={() => remove(b.id)}>
                    <span className="block-menu-icon">×</span>Delete
                  </button>
                </div>
              )}
            </div>

            {b.type === "divider" ? (
              <hr className="blk-hr" />
            ) : (
              <>
                {b.type === "bullet" && <span key="marker-bullet" className="blk-marker">•</span>}
                {b.type === "number" && <span key="marker-number" className="blk-marker blk-num">{number}.</span>}
                {b.type === "todo" && (
                  <button
                    key="marker-todo"
                    type="button"
                    className={`blk-check ${b.checked ? "on" : ""}`}
                    aria-label={b.checked ? "Mark not done" : "Mark done"}
                    onClick={() => update(b.id, { checked: !b.checked })}
                  >
                    {b.checked ? "✓" : ""}
                  </button>
                )}
                {b.type === "callout" && <span key="marker-callout" className="blk-callout-icon">💡</span>}
                <div
                  key="text"
                  ref={setRef(b)}
                  className="blk-text"
                  contentEditable
                  suppressContentEditableWarning
                  role="textbox"
                  aria-multiline={b.type === "code"}
                  aria-label={PLACEHOLDER[b.type]}
                  data-placeholder={PLACEHOLDER[b.type]}
                  spellCheck={b.type !== "code"}
                  onInput={(e) => onInput(b, e.currentTarget)}
                  onKeyDown={(e) => onKeyDown(e, b, index)}
                  onPaste={(e) => onPaste(e, b)}
                  onBlur={() => {
                    if (menu?.id === b.id) window.setTimeout(() => setMenu((m) => (m?.id === b.id ? null : m)), 150);
                  }}
                />
              </>
            )}
          </div>
        );
      })}

      <div className="editor-tail" onClick={onTailClick} aria-hidden="true" />

      {menu && filtered.length > 0 && (
        <div className="slash-menu" style={{ top: menu.top, left: menu.left }} role="listbox" aria-label="Block types">
          <div className="block-menu-label">Basic blocks</div>
          {filtered.map((c, i) => (
            <button
              key={c.type}
              type="button"
              role="option"
              aria-selected={i === menu.index}
              className={i === menu.index ? "active" : ""}
              onMouseEnter={() => setMenu({ ...menu, index: i })}
              onMouseDown={(e) => {
                e.preventDefault();
                turnInto(menu.id, c.type, true);
              }}
            >
              <span className="slash-icon">{c.icon}</span>
              <span className="slash-text">
                <span className="slash-label">{c.label}</span>
                <span className="slash-hint">{c.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
