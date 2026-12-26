"use client";

import { useMemo, useState } from "react";
import { Controller, Control } from "react-hook-form";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { bulkTags } from "@/services/tag.service";
import { TAG_KEYS } from "@/hooks/tags/use-tags";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ContentSchema } from "@/schemas/content.schema";
import { TagStub } from "@/types/content";

interface PanelTagsProps {
  control: Control<ContentSchema>;
  /** Tags already attached to the content — keeps their chips labelled even
   *  when they're not part of the currently fetched page. */
  knownTags?: TagStub[];
}

export function PanelTags({ control, knownTags = [] }: PanelTagsProps) {
  const [newTags, setNewTags] = useState("");
  const [adding, setAdding] = useState(false);
  const queryClient = useQueryClient();

  // Remember every tag we've seen so selected chips never lose their name
  const [added, setAdded] = useState<TagStub[]>([]);
  const tagNames = useMemo(() => new Map([...knownTags, ...added].map((t) => [t.id, t] as const)), [knownTags, added]);

  // Split pasted/typed text on commas or newlines, resolve every name to a tag
  // (existing ones are reused, missing ones created) and select them all.
  const addTags = async (
    selectedIds: string[],
    onChange: (ids: string[]) => void
  ) => {
    const names = newTags
      .split(/[,\n]/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length === 0 || adding) return;

    setAdding(true);
    try {
      const { data } = await bulkTags(names);
      setAdded((prev) => [...prev, ...data.map((t) => ({ id: t.id, name: t.name, slug: t.slug }))]);
      const merged = [...selectedIds];
      for (const t of data) if (!merged.includes(t.id)) merged.push(t.id);
      onChange(merged);
      setNewTags("");
      queryClient.invalidateQueries({ queryKey: TAG_KEYS.all });
      const created = data.filter((t) => t.created).length;
      toast.success(
        `${data.length} tag${data.length !== 1 ? "s" : ""} added` +
          (created ? ` (${created} new)` : "")
      );
    } catch {
      toast.error("Failed to add tags. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Tags
      </Label>

      <Controller
        name="tagIds"
        control={control}
        render={({ field }) => {
          const selectedIds = field.value ?? [];

          const toggle = (id: string) => {
            const next = selectedIds.includes(id)
              ? selectedIds.filter((x) => x !== id)
              : [...selectedIds, id];
            field.onChange(next);
          };

          const selectedTags = selectedIds.map(
            (id) =>
              tagNames.get(id) ?? { id, name: id, slug: id }
          );

          return (
            <div className="space-y-2">
              {/* Selected tags chips */}
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedTags.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1 border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs text-primary font-medium"
                    >
                      #{t.name}
                      <button
                        type="button"
                        onClick={() => toggle(t.id)}
                        className="hover:text-destructive transition-colors"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Add tags (comma separated) */}
              <div className="space-y-1">
                <div className="flex gap-1">
                  <Input
                    placeholder="Add tags, separated by commas"
                    value={newTags}
                    disabled={adding}
                    onChange={(e) => setNewTags(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault(); // don't submit the post form
                        addTags(selectedIds, field.onChange);
                      }
                    }}
                    className="h-7 rounded-none text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={adding || !newTags.trim()}
                    onClick={() => addTags(selectedIds, field.onChange)}
                    className="h-7 rounded-none px-3 text-xs"
                  >
                    {adding ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      "Add"
                    )}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Paste a comma-separated list. Existing tags are reused, not duplicated. Press the x on a tag above to remove it.
                </p>
              </div>
            </div>
          );
        }}
      />
    </div>
  );
}
