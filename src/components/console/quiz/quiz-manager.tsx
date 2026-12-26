"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiErrorMessage } from "@/lib/error-handler";
import {
  createQuizQuestion,
  getQuizQuestions,
  getQuizSlots,
  removeQuizQuestion,
  saveQuizSlots,
  updateQuizQuestion,
  type QuizQuestion,
  type QuizQuestionInput,
} from "@/services/quiz.service";
import { PageHeader } from "../Pageheader";

const QUESTIONS = ["game-quiz", "questions"] as const;
const SLOTS = ["game-quiz", "slots"] as const;

const toTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const toMinute = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export function QuizManager() {
  const client = useQueryClient();
  const questions = useQuery({ queryKey: QUESTIONS, queryFn: getQuizQuestions });
  const slots = useQuery({ queryKey: SLOTS, queryFn: getQuizSlots });
  const [search, setSearch] = useState("");
  const [showOff, setShowOff] = useState(false);
  const [editing, setEditing] = useState<QuizQuestion | "new" | null>(null);
  const [times, setTimes] = useState<Record<number, string>>({});

  const refresh = () => client.invalidateQueries({ queryKey: QUESTIONS });
  const fail = (fallback: string) => (error: unknown) => toast.error(getApiErrorMessage(error, fallback));

  const save = useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: QuizQuestionInput }) => (id === null ? createQuizQuestion(input) : updateQuizQuestion(id, input)),
    onSuccess: () => {
      refresh();
      setEditing(null);
      toast.success("Question saved.");
    },
    onError: fail("Could not save the question."),
  });
  const switchOff = useMutation({
    mutationFn: (id: number) => removeQuizQuestion(id),
    onSuccess: () => {
      refresh();
      toast.success("Question switched off.");
    },
    onError: fail("Could not switch the question off."),
  });
  const switchOn = useMutation({
    mutationFn: (id: number) => updateQuizQuestion(id, { active: true }),
    onSuccess: () => {
      refresh();
      toast.success("Question is back on.");
    },
    onError: fail("Could not switch the question on."),
  });
  const saveTimes = useMutation({
    mutationFn: () => saveQuizSlots((slots.data ?? []).map((s) => ({ slot: s.slot, startMinute: toMinute(times[s.slot] ?? toTime(s.startMinute)) }))),
    onSuccess: (data) => {
      client.setQueryData(SLOTS, data);
      setTimes({});
      toast.success("Quiz times saved.");
    },
    onError: fail("Could not save the times."),
  });

  const all = useMemo(() => questions.data ?? [], [questions.data]);
  const active = all.filter((q) => q.active).length;
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return all.filter((q) => (showOff || q.active) && (!term || [q.text, q.right, ...q.wrong].some((x) => x.toLowerCase().includes(term))));
  }, [all, search, showOff]);

  return (
    <>
      <div className="flex justify-between items-center mb-8">
        <PageHeader title="Game quiz" description="Three quizzes a day, five questions each. Each opens at its time and stays open until midnight UTC." />
        <Button size="icon-sm" onClick={() => setEditing("new")} className="cursor-pointer" aria-label="Add a question">
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      <section className="mb-8 rounded-xl border border-border bg-card p-4">
        <h2 className="text-base font-semibold">When the quizzes open (UTC)</h2>
        <p className="text-xs text-muted-foreground mt-0.5 mb-4">Players see these in their own time zone. The day changes at 00:00 UTC.</p>
        <div className="flex flex-wrap items-end gap-4">
          {(slots.data ?? []).map((s) => (
            <div key={s.slot} className="space-y-1.5">
              <Label htmlFor={`slot-${s.slot}`}>Quiz {s.slot}</Label>
              <Input id={`slot-${s.slot}`} type="time" value={times[s.slot] ?? toTime(s.startMinute)} onChange={(e) => setTimes((t) => ({ ...t, [s.slot]: e.target.value }))} className="w-32" />
            </div>
          ))}
          <Button onClick={() => saveTimes.mutate()} disabled={saveTimes.isPending || Object.keys(times).length === 0} className="cursor-pointer">
            Save times
          </Button>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 mb-3">
        <Input placeholder="Search questions or answers" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={showOff} onChange={(e) => setShowOff(e.target.checked)} />
          Show switched-off questions
        </label>
        <span className="text-sm text-muted-foreground ml-auto">
          {active} active · {all.length - active} off{active < 15 ? " · need at least 15 active" : ""}
        </span>
      </div>

      <div className="rounded-xl border border-border bg-card divide-y divide-border">
        {questions.isLoading ? <p className="p-4 text-sm text-muted-foreground">Loading…</p> : null}
        {!questions.isLoading && shown.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No questions match.</p> : null}
        {shown.map((q) => (
          <div key={q.id} className={`flex items-start gap-3 p-4 ${q.active ? "" : "opacity-60"}`}>
            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="font-medium">{q.text}</p>
              <p className="text-sm">
                <span className="rounded bg-green-500/15 text-green-600 dark:text-green-400 px-2 py-0.5 mr-2">{q.right}</span>
                {q.wrong.map((w) => (
                  <span key={w} className="rounded bg-muted text-muted-foreground px-2 py-0.5 mr-2">
                    {w}
                  </span>
                ))}
              </p>
            </div>
            <div className="flex gap-1 shrink-0">
              <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" onClick={() => setEditing(q)} aria-label="Edit">
                <Pencil className="h-4 w-4" />
              </Button>
              {q.active ? (
                <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" onClick={() => switchOff.mutate(q.id)} aria-label="Switch off">
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : (
                <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" onClick={() => switchOn.mutate(q.id)} aria-label="Switch on">
                  <Undo2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {editing ? (
        <QuestionDialog
          key={editing === "new" ? "new" : editing.id}
          question={editing === "new" ? null : editing}
          pending={save.isPending}
          onClose={() => setEditing(null)}
          onSave={(input) => save.mutate({ id: editing === "new" ? null : editing.id, input })}
        />
      ) : null}
    </>
  );
}

function QuestionDialog({ question, pending, onClose, onSave }: { question: QuizQuestion | null; pending: boolean; onClose: () => void; onSave: (input: QuizQuestionInput) => void }) {
  const [text, setText] = useState(question?.text ?? "");
  const [right, setRight] = useState(question?.right ?? "");
  const [wrong, setWrong] = useState<string[]>(question?.wrong ?? ["", "", ""]);
  const ready = text.trim().length >= 5 && right.trim() && wrong.every((w) => w.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={!pending ? onClose : undefined} />
      <div className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-card shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold">{question ? "Edit question" : "New question"}</h2>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose} disabled={pending} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <form
          className="space-y-4 overflow-y-auto px-6 py-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) onSave({ text: text.trim(), right: right.trim(), wrong: wrong.map((w) => w.trim()) });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="q-text">Question</Label>
            <Input id="q-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={240} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-right">Right answer</Label>
            <Input id="q-right" value={right} onChange={(e) => setRight(e.target.value)} maxLength={120} />
          </div>
          {wrong.map((w, i) => (
            <div key={i} className="space-y-1.5">
              <Label htmlFor={`q-wrong-${i}`}>Wrong answer {i + 1}</Label>
              <Input id={`q-wrong-${i}`} value={w} onChange={(e) => setWrong((list) => list.map((x, j) => (j === i ? e.target.value : x)))} maxLength={120} />
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Players see the four answers in a shuffled order. Editing a question that is already in today&apos;s quiz changes it for players who have not answered it yet.</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
