"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Build } from "./types";
import { errorText } from "./format";

export type FeedSort = "top" | "new" | "mine";

/** A page-by-page list of builds from the feed, with the signed-in player's votes. */
export function useBuilds(opts: {
  sort: FeedSort;
  pageSize: number;
  meId: string | null;
  kind?: string;
  q?: string;
  userId?: string;
}) {
  const { sort, pageSize, meId, kind, q: query, userId } = opts;
  // The list only depends on who is signed in for "mine" and for your own profile,
  // so everyone else's feed loads at once and never refetches when sign-in lands.
  const meKey =
    sort === "mine" ? meId : userId && meId === userId ? meId : null;
  const [builds, setBuilds] = useState<Build[]>([]);
  const [voted, setVoted] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");

  const fetchPage = useCallback(
    async (offset: number) => {
      let q = supabase.from("hx_builds").select("*");
      if (kind) q = q.eq("objective_kind", kind);
      // Search the challenge and the builder's name. Characters PostgREST treats as syntax are dropped.
      const term = (query ?? "").replace(/[,()%*\\:]/g, " ").trim();
      if (term)
        q = q.or(`objective.ilike.%${term}%,display_name.ilike.%${term}%`);
      if (userId) {
        q = q.eq("user_id", userId);
        if (userId !== meKey) q = q.eq("hidden", false);
        q =
          sort === "top"
            ? q
                .order("likes", { ascending: false })
                .order("created_at", { ascending: false })
            : q.order("created_at", { ascending: false });
      } else if (sort === "mine") {
        if (!meKey) return [] as Build[];
        q = q.eq("user_id", meKey).order("created_at", { ascending: false });
      } else {
        q = q.eq("hidden", false);
        q =
          sort === "top"
            ? q
                .order("likes", { ascending: false })
                .order("created_at", { ascending: false })
            : q.order("created_at", { ascending: false });
      }
      const { data, error: err } = await q.range(offset, offset + pageSize - 1);
      if (err) throw err;
      return (data ?? []) as Build[];
    },
    [sort, pageSize, meKey, kind, query, userId],
  );

  const addVotes = useCallback(
    async (list: Build[]) => {
      if (!meId || !list.length) return;
      const { data } = await supabase
        .from("hx_build_votes")
        .select("build_id")
        .in(
          "build_id",
          list.map((b) => b.id),
        );
      setVoted((prev) => {
        const next = new Set(prev);
        for (const v of (data ?? []) as { build_id: string }[])
          next.add(v.build_id);
        return next;
      });
    },
    [meId],
  );

  useEffect(() => {
    let stop = false;
    setLoading(true);
    setError("");
    fetchPage(0)
      .then(async (list) => {
        if (stop) return;
        setBuilds(list);
        setHasMore(list.length === pageSize);
      })
      .catch((e) => !stop && setError(errorText(e)))
      .finally(() => !stop && setLoading(false));
    return () => {
      stop = true;
    };
  }, [fetchPage, pageSize]);

  // Your votes are layered on once you're known, without reloading the list.
  useEffect(() => {
    addVotes(builds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addVotes, builds.length]);

  async function loadMore() {
    setLoading(true);
    try {
      const list = await fetchPage(builds.length);
      setBuilds((prev) => [
        ...prev,
        ...list.filter((b) => !prev.some((p) => p.id === b.id)),
      ]);
      setHasMore(list.length === pageSize);
      await addVotes(list);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }

  async function toggleVote(b: Build) {
    setError("");
    const { data, error: err } = await supabase.rpc("hx_toggle_build_vote", {
      p_build: b.id,
    });
    if (err) {
      setError(errorText(err));
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as {
      voted: boolean;
      likes: number;
    };
    setBuilds((prev) =>
      prev.map((x) => (x.id === b.id ? { ...x, likes: row.likes } : x)),
    );
    setVoted((prev) => {
      const next = new Set(prev);
      if (row.voted) next.add(b.id);
      else next.delete(b.id);
      return next;
    });
  }

  async function setHidden(b: Build, hidden: boolean) {
    setError("");
    const { error: err } = await supabase.rpc("hx_set_build_hidden", {
      p_build: b.id,
      p_hidden: hidden,
    });
    if (err) setError(errorText(err));
    else
      setBuilds((prev) =>
        prev.map((x) => (x.id === b.id ? { ...x, hidden } : x)),
      );
  }

  return {
    builds,
    voted,
    loading,
    hasMore,
    error,
    loadMore,
    toggleVote,
    setHidden,
  };
}
