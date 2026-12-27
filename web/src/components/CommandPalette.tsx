"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Command, Download, Link2, Search, Upload, X } from "lucide-react";
import {
  DEFAULT_RECIPE,
  encodeRecipeToParam,
  exportRecipeJson,
  importRecipeJson,
  type DocnivoPipelineRecipe,
} from "@/lib/pipelineRecipes";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  action: () => void;
}

interface CommandPaletteProps {
  onSelectTool?: (toolId: string, targetSlug?: string) => void;
  activeRecipe?: DocnivoPipelineRecipe;
  onImportRecipe?: (recipe: DocnivoPipelineRecipe) => void;
}

export function CommandPalette({
  onSelectTool,
  activeRecipe = DEFAULT_RECIPE,
  onImportRecipe,
}: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const items = useMemo<CommandItem[]>(() => {
    const go = (toolId: string, slug?: string) => {
      if (onSelectTool) {
        onSelectTool(toolId, slug);
      } else if (typeof window !== "undefined") {
        const dest = slug ? `/compress-pdf?target=${slug}` : `/?tool=${toolId}`;
        window.location.href = dest;
      }
      setOpen(false);
    };

    const copyRecipeLink = async () => {
      if (typeof window === "undefined") return;
      const encoded = encodeRecipeToParam(activeRecipe);
      const url = `${window.location.origin}/?recipe=${encoded}`;
      try {
        await navigator.clipboard.writeText(url);
        setNotice("Shareable recipe URL copied.");
      } catch {
        setNotice(url);
      }
    };

    const downloadRecipe = () => {
      const json = exportRecipeJson(activeRecipe);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeRecipe.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "recipe"}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Recipe JSON exported.");
    };

    return [
      { id: "merge", label: "Merge PDF", hint: "Tool", action: () => go("merge") },
      { id: "split", label: "Split PDF", hint: "Tool", action: () => go("split") },
      { id: "compress-50", label: "Compress PDF to 50 KB", hint: "Preset", action: () => go("compress", "50kb") },
      { id: "compress-100", label: "Compress PDF to 100 KB", hint: "Preset", action: () => go("compress", "100kb") },
      { id: "compress-200", label: "Compress PDF to 200 KB", hint: "Preset", action: () => go("compress", "200kb") },
      { id: "compress-500", label: "Compress PDF to 500 KB", hint: "Preset", action: () => go("compress", "500kb") },
      { id: "compress-1m", label: "Compress PDF to 1 MB", hint: "Preset", action: () => go("compress", "1mb") },
      { id: "jpg-pdf", label: "Images to PDF", hint: "Tool", action: () => go("jpg-to-pdf") },
      { id: "share-recipe", label: "Copy Shareable Recipe Link", hint: "Pipeline", action: copyRecipeLink },
      { id: "export-recipe", label: "Export Recipe JSON", hint: "Pipeline", action: downloadRecipe },
      {
        id: "import-recipe",
        label: "Import Recipe JSON",
        hint: "Pipeline",
        action: () => fileInputRef.current?.click(),
      },
    ];
  }, [activeRecipe, onSelectTool]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => `${it.label} ${it.hint}`.toLowerCase().includes(q));
  }, [items, query]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = importRecipeJson(text);
    if (parsed) {
      onImportRecipe?.(parsed);
      setNotice(`Loaded recipe: ${parsed.name}`);
    } else {
      setNotice("Invalid recipe JSON file.");
    }
    e.target.value = "";
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/40 p-4 pt-20 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-200 px-3.5 py-2.5">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tool, preset (200kb), or recipe..."
            className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-zinc-100 transition"
            >
              <span className="font-semibold text-zinc-900">{item.label}</span>
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-500">
                {item.hint}
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-zinc-500">No matching commands.</div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50 px-3.5 py-2 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Command className="h-3 w-3" />
            {notice ?? "Ctrl/Cmd + K · Esc to close"}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-zinc-950"
            >
              <Upload className="h-3 w-3" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const json = exportRecipeJson(activeRecipe);
                const blob = new Blob([json], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "docnivo-recipe.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-zinc-950"
            >
              <Download className="h-3 w-3" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window === "undefined") return;
                const url = `${window.location.origin}/?recipe=${encodeRecipeToParam(activeRecipe)}`;
                navigator.clipboard?.writeText(url).catch(() => {});
                setNotice("Recipe link copied.");
              }}
              className="inline-flex items-center gap-1 font-semibold text-red-600 hover:text-red-700"
            >
              <Link2 className="h-3 w-3" />
              <span>Share</span>
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </div>
  );
}