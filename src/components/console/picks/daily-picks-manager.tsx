"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/error-handler";
import { getPicksDay, savePicks, type DailyPick, type PickMatch } from "@/services/picks.service";
import { PageHeader } from "../Pageheader";

const todayUtc = () => new Date().toISOString().slice(0, 10);
const shift = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

function MatchLine({ match }: { match: PickMatch }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="font-medium truncate">
        {match.home.name} <span className="text-muted-foreground">v</span> {match.away.name}
      </p>
      <p className="text-xs text-muted-foreground truncate">
        {match.leagueName ?? "League"} · {time(match.kickoff)} UTC
      </p>
    </div>
  );
}

export function DailyPicksManager() {
  const client = useQueryClient();
  const [day, setDay] = useState(todayUtc);
  const query = useQuery({ queryKey: ["game-picks", day], queryFn: () => getPicksDay(day) });
  // The order being built. Until something is changed here, the list is what the server has.
  const [draft, setDraft] = useState<{ day: string; ids: number[] } | null>(null);

  const data = query.data;
  const serverIds = data?.picks.map((p) => p.fixtureId) ?? [];
  const ids = draft && draft.day === day ? draft.ids : serverIds;
  const changed = draft !== null && draft.day === day && draft.ids.join() !== serverIds.join();
  const past = day < todayUtc();
  const max = data?.max ?? 5;

  const known = new Map<number, PickMatch & { guesses: number; source?: string }>();
  for (const c of data?.candidates ?? []) known.set(c.fixtureId, { ...c, guesses: 0 });
  for (const p of data?.picks ?? []) known.set(p.fixtureId, p);

  const save = useMutation({
    mutationFn: () => savePicks(day, ids),
    onSuccess: (fresh) => {
      client.setQueryData(["game-picks", day], fresh);
      setDraft(null);
      toast.success("Today's picks saved.");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not save the picks.")),
  });

  const set = (next: number[]) => setDraft({ day, ids: next });
  const move = (i: number, by: number) => {
    const next = [...ids];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    set(next);
  };
  const guesses = (id: number) => (data?.picks.find((p) => p.fixtureId === id) as DailyPick | undefined)?.guesses ?? 0;
  const auto = !changed && (data?.picks.length ?? 0) > 0 && data?.picks.every((p) => p.source === "AUTO");

  return (
    <>
      <div className="mb-6">
        <PageHeader
          title="Daily picks"
          description={`Choose up to ${max} matches for each day. Every player picks one of them and makes their calls on it. Days change at 00:00 UTC.`}
        />
      </div>

      <div className="flex items-center gap-2 mb-6">
        <Button variant="outline" size="icon" className="h-9 w-9 cursor-pointer" onClick={() => setDay(shift(day, -1))} aria-label="Previous day">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="w-44" />
        <Button variant="outline" size="icon" className="h-9 w-9 cursor-pointer" onClick={() => setDay(shift(day, 1))} aria-label="Next day">
          <ChevronRight className="h-4 w-4" />
        </Button>
        {day !== todayUtc() ? (
          <Button variant="ghost" className="cursor-pointer" onClick={() => setDay(todayUtc())}>
            Today
          </Button>
        ) : null}
      </div>

      {query.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {query.isError ? <p className="text-sm text-red-500">Could not load that day.</p> : null}

      {data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-base font-semibold">
                Picked ({ids.length}/{max})
              </h2>
              <Button onClick={() => save.mutate()} disabled={!changed || save.isPending || past} className="cursor-pointer">
                {save.isPending ? "Saving…" : "Save picks"}
              </Button>
            </div>
            {auto ? <p className="px-4 pt-3 text-xs text-muted-foreground">Nobody chose these: the server picked the biggest leagues. Save to make them yours, or change them.</p> : null}
            {ids.length === 0 ? <p className="p-4 text-sm text-muted-foreground">{past ? "No picks were made for this day." : "Nothing picked yet. Add matches from the list."}</p> : null}
            <div className="divide-y divide-border">
              {ids.map((id, i) => {
                const m = known.get(id);
                if (!m) return null;
                const locked = guesses(id) > 0;
                return (
                  <div key={id} className="flex items-center gap-3 p-4">
                    <span className="text-sm font-semibold text-muted-foreground w-5">{i + 1}</span>
                    <MatchLine match={m} />
                    {locked ? <span className="text-xs rounded bg-muted px-2 py-0.5 text-muted-foreground">{guesses(id)} chose it</span> : null}
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" disabled={i === 0 || past} onClick={() => move(i, -1)} aria-label="Move up">
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" disabled={i === ids.length - 1 || past} onClick={() => move(i, 1)} aria-label="Move down">
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 cursor-pointer"
                        disabled={locked || past}
                        title={locked ? "Players have already chosen this match" : "Remove"}
                        onClick={() => set(ids.filter((x) => x !== id))}
                        aria-label="Remove"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-base font-semibold">Scheduled that day ({data.candidates.length})</h2>
            </div>
            {data.candidates.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No matches are scheduled for this day yet.</p> : null}
            <div className="divide-y divide-border max-h-[32rem] overflow-y-auto">
              {data.candidates.map((m) => {
                const picked = ids.includes(m.fixtureId);
                return (
                  <div key={m.fixtureId} className="flex items-center gap-3 p-4">
                    <MatchLine match={m} />
                    <Button
                      variant={picked ? "ghost" : "outline"}
                      size="sm"
                      className="cursor-pointer shrink-0"
                      disabled={picked || ids.length >= max || past}
                      onClick={() => set([...ids, m.fixtureId])}
                    >
                      {picked ? (
                        "Picked"
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5 mr-1" /> Add
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
