"use client";

import Link from "next/link";
import FeedbackWidget from "@/components/FeedbackWidget";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Layers, Scissors, Trash2, FileOutput, LayoutGrid, ScanLine, Minimize2, Wrench, ScanSearch, Image as ImageIcon, FileType2, Presentation, Sheet, Code2, FileArchive, RotateCw, Hash, Stamp, Crop, PencilLine, ClipboardList, Unlock, Lock, PenTool, EyeOff, GitCompareArrows, Sparkles, Languages, FileCode2, GripVertical, X, Clock, ShieldCheck, CheckCircle2, AlertCircle, Download, ChevronDown, Upload, ArrowUpRight, FileCheck2, Globe, Gauge, Cpu, Search, Command, Menu, Home, ScanText, Shield, MessageSquare, FolderKanban, ImagePlus, FileImage, FileSpreadsheet, Droplets, GitCompare, Eye, Eraser, Archive } from "lucide-react";
import { AiConsentPanel, type AiMode } from "../components/AiConsentPanel";
import { PdfEditorCanvas } from "../components/PdfEditorCanvas";
import { PdfPreviewSuite, type PreviewPageMeta } from "../components/PdfPreviewSuite";
import { MergePreviewRail } from "../components/MergePreviewRail";
import { mergePdfFiles, splitPdfByRanges, removePdfPages, rotatePdfPages, reorderPdfPages, imagesToPdf, parsePageRanges, compressPdfStructural, compressPdfRasterized, compressPdfToTarget, getPdfPageCount, downloadPdfBytes } from "../lib/pdfClient";
import { StatusDotButton, type EngineStatus } from "@/components/StatusDotButton";
import { PortalAuditCard } from "@/components/PortalAuditCard";
import { FaqSection } from "@/components/FaqSection";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  (process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000");

type ToolId =
  | "merge"
  | "split"
  | "remove-pages"
  | "extract-pages"
  | "organize-pdf"
  | "scan-to-pdf"
  | "compress"
  | "repair-pdf"
  | "ocr-pdf"
  | "jpg-to-pdf"
  | "word-to-pdf"
  | "ppt-to-pdf"
  | "excel-to-pdf"
  | "html-to-pdf"
  | "pdf-to-jpg"
  | "pdf-to-word"
  | "pdf-to-ppt"
  | "pdf-to-excel"
  | "pdf-to-pdfa"
  | "rotate"
  | "page-numbers"
  | "watermark"
  | "crop-pdf"
  | "edit-pdf"
  | "pdf-forms"
  | "unlock-pdf"
  | "protect-pdf"
  | "sign-pdf"
  | "redact-pdf"
  | "compare-pdf"
  | "ai-summarize"
  | "ai-translate"
  | "ai-markdown";

type MenuKey =
  | "Organize"
  | "Optimize"
  | "Convert To"
  | "Convert From"
  | "Edit"
  | "Security"
  | "AI";

interface ToolItem {
  id: ToolId;
  label: string;
  menu: MenuKey;
  icon: React.ComponentType<{ className?: string }>;
  accept: string;
  multiple?: boolean;
  aiMode?: AiMode;
  summary: string;
  popular?: boolean;
}

interface RecentJob {
  id: string;
  toolId: ToolId;
  toolLabel: string;
  fileCount: number;
  totalBytes: number;
  elapsedMs: number;
  completedAt: string;
}

interface ToastState {
  type: "success" | "error" | "info";
  message: string;
}

const MENUS: { key: MenuKey; short: string; iconBg: string }[] = [
  { key: "Organize", short: "Organize", iconBg: "bg-red-50 text-red-600 border-red-200/80" },
  { key: "Optimize", short: "Optimize", iconBg: "bg-amber-50 text-amber-700 border-amber-200/80" },
  { key: "Convert To", short: "To PDF", iconBg: "bg-sky-50 text-sky-700 border-sky-200/80" },
  { key: "Convert From", short: "From PDF", iconBg: "bg-indigo-50 text-indigo-700 border-indigo-200/80" },
  { key: "Edit", short: "Edit", iconBg: "bg-zinc-100 text-zinc-800 border-zinc-200" },
  { key: "Security", short: "Security", iconBg: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  { key: "AI", short: "AI", iconBg: "bg-violet-50 text-violet-700 border-violet-200/80" },
];

const MENU_BADGE_MAP = Object.fromEntries(MENUS.map((m) => [m.key, m.iconBg])) as Record<MenuKey, string>;

const BACKEND_COMING_SOON_IDS = new Set<string>([]);

const ALL_TOOLS: ToolItem[] = [
  { id: "merge", label: "Merge PDF", menu: "Organize", icon: Layers, accept: "application/pdf", multiple: true, popular: true, summary: "Combine multiple PDFs in custom order." },
  { id: "split", label: "Split PDF", menu: "Organize", icon: Scissors, accept: "application/pdf", summary: "Split by ranges or extract sections." },
  { id: "remove-pages", label: "Remove pages", menu: "Organize", icon: Trash2, accept: "application/pdf", summary: "Delete unwanted pages visually." },
  { id: "extract-pages", label: "Extract pages", menu: "Organize", icon: FileOutput, accept: "application/pdf", summary: "Save selected pages as a new PDF." },
  { id: "organize-pdf", label: "Organize PDF", menu: "Organize", icon: LayoutGrid, accept: "application/pdf", summary: "Reorder, rotate, and curate pages." },
  { id: "scan-to-pdf", label: "Scan to PDF", menu: "Organize", icon: ScanLine, accept: "image/*,application/pdf", multiple: true, summary: "Turn captures or scans into PDF." },

  { id: "compress", label: "Compress PDF", menu: "Optimize", icon: Minimize2, accept: "application/pdf", popular: true, summary: "Reduce file size with balanced presets." },
  { id: "repair-pdf", label: "Repair PDF", menu: "Optimize", icon: Wrench, accept: "application/pdf", summary: "Rebuild damaged cross-references." },
  { id: "ocr-pdf", label: "OCR PDF", menu: "Optimize", icon: ScanSearch, accept: "application/pdf", summary: "Make scanned pages searchable." },

  { id: "jpg-to-pdf", label: "JPG to PDF", menu: "Convert To", icon: ImageIcon, accept: "image/*", multiple: true, popular: true, summary: "Pack images into clean PDF pages." },
  { id: "word-to-pdf", label: "Word to PDF", menu: "Convert To", icon: FileType2, accept: ".doc,.docx,application/msword", summary: "Convert Word documents to PDF." },
  { id: "ppt-to-pdf", label: "PowerPoint to PDF", menu: "Convert To", icon: Presentation, accept: ".ppt,.pptx", summary: "Export slide decks as PDF." },
  { id: "excel-to-pdf", label: "Excel to PDF", menu: "Convert To", icon: Sheet, accept: ".xls,.xlsx,.csv", summary: "Render spreadsheets to PDF." },
  { id: "html-to-pdf", label: "HTML to PDF", menu: "Convert To", icon: Code2, accept: ".html,.htm,text/html", summary: "Snapshot markup into PDF." },

  { id: "pdf-to-jpg", label: "PDF to JPG", menu: "Convert From", icon: ImageIcon, accept: "application/pdf", summary: "Render PDF pages into images." },
  { id: "pdf-to-word", label: "PDF to Word", menu: "Convert From", icon: FileType2, accept: "application/pdf", popular: true, summary: "Extract editable document text." },
  { id: "pdf-to-ppt", label: "PDF to PowerPoint", menu: "Convert From", icon: Presentation, accept: "application/pdf", summary: "Turn pages into presentation slides." },
  { id: "pdf-to-excel", label: "PDF to Excel", menu: "Convert From", icon: Sheet, accept: "application/pdf", summary: "Pull tables into sheets." },
  { id: "pdf-to-pdfa", label: "PDF to PDF/A", menu: "Convert From", icon: FileArchive, accept: "application/pdf", summary: "Archive-ready PDF/A normalization." },

  { id: "rotate", label: "Rotate PDF", menu: "Edit", icon: RotateCw, accept: "application/pdf", summary: "Rotate individual or all pages." },
  { id: "page-numbers", label: "Page numbers", menu: "Edit", icon: Hash, accept: "application/pdf", summary: "Stamp live footer numbering." },
  { id: "watermark", label: "Watermark", menu: "Edit", icon: Stamp, accept: "application/pdf", summary: "Overlay diagonal text or labels." },
  { id: "crop-pdf", label: "Crop PDF", menu: "Edit", icon: Crop, accept: "application/pdf", summary: "Trim page margins cleanly." },
  { id: "edit-pdf", label: "Edit PDF", menu: "Edit", icon: PencilLine, accept: "application/pdf", popular: true, summary: "Annotate, highlight & undo actions." },
  { id: "pdf-forms", label: "PDF Forms", menu: "Edit", icon: ClipboardList, accept: "application/pdf", summary: "Inspect & flatten form fields." },

  { id: "unlock-pdf", label: "Unlock PDF", menu: "Security", icon: Unlock, accept: "application/pdf", summary: "Remove owner restrictions." },
  { id: "protect-pdf", label: "Protect PDF", menu: "Security", icon: Lock, accept: "application/pdf", summary: "Encrypt with a password." },
  { id: "sign-pdf", label: "Sign PDF", menu: "Security", icon: PenTool, accept: "application/pdf", popular: true, summary: "Place signature stamps." },
  { id: "redact-pdf", label: "Redact PDF", menu: "Security", icon: EyeOff, accept: "application/pdf", summary: "Mask sensitive regions." },
  { id: "compare-pdf", label: "Compare PDF", menu: "Security", icon: GitCompareArrows, accept: "application/pdf", multiple: true, summary: "Diff two PDF revisions." },

  { id: "ai-summarize", label: "AI Summarizer", menu: "AI", icon: Sparkles, accept: "application/pdf", aiMode: "summarize", summary: "Concise executive summary." },
  { id: "ai-translate", label: "Translate PDF", menu: "AI", icon: Languages, accept: "application/pdf", aiMode: "translate", summary: "Translate document content." },
  { id: "ai-markdown", label: "PDF to Markdown", menu: "AI", icon: FileCode2, accept: "application/pdf", aiMode: "pdf-to-markdown", summary: "Structured Markdown export." },
];

const RECENT_KEY = "docnivo_recent_jobs_v1";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getDrawerToolIcon(toolIdOrLabel: string) {
  const k = toolIdOrLabel.toLowerCase();

  // Core PDF actions
  if (k.includes("merge")) return <Layers className="w-4 h-4 text-red-600 shrink-0" />;
  if (k.includes("split")) return <Scissors className="w-4 h-4 text-amber-600 shrink-0" />;
  if (k.includes("compress")) return <Minimize2 className="w-4 h-4 text-emerald-600 shrink-0" />;

  // Page management & editing
  if (k.includes("remove") || k.includes("delete")) return <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />;
  if (k.includes("extract")) return <FileOutput className="w-4 h-4 text-sky-600 shrink-0" />;
  if (k.includes("organize") || k.includes("reorder") || k.includes("sort")) return <LayoutGrid className="w-4 h-4 text-indigo-600 shrink-0" />;
  if (k.includes("rotate")) return <RotateCw className="w-4 h-4 text-cyan-600 shrink-0" />;
  if (k.includes("crop")) return <Crop className="w-4 h-4 text-teal-600 shrink-0" />;
  if (k.includes("page-number") || k.includes("page number") || k.includes("bates")) return <Hash className="w-4 h-4 text-violet-600 shrink-0" />;
  if (k.includes("watermark")) return <Droplets className="w-4 h-4 text-sky-500 shrink-0" />;
  if (k.includes("stamp") || k.includes("header")) return <Stamp className="w-4 h-4 text-amber-700 shrink-0" />;
  if (k.includes("edit") || k.includes("annotate") || k.includes("sign")) return <PenTool className="w-4 h-4 text-red-500 shrink-0" />;
  if (k.includes("redact") || k.includes("erase")) return <Eraser className="w-4 h-4 text-zinc-700 shrink-0" />;
  if (k.includes("compare")) return <GitCompare className="w-4 h-4 text-purple-600 shrink-0" />;

  // OCR & repair
  if (k.includes("scan") || k.includes("ocr")) return <ScanLine className="w-4 h-4 text-emerald-600 shrink-0" />;
  if (k.includes("repair") || k.includes("fix")) return <FileCheck2 className="w-4 h-4 text-orange-600 shrink-0" />;

  // Security
  if (k.includes("unlock") || k.includes("decrypt")) return <Unlock className="w-4 h-4 text-lime-600 shrink-0" />;
  if (k.includes("protect") || k.includes("lock") || k.includes("encrypt")) return <Lock className="w-4 h-4 text-slate-700 shrink-0" />;

  // Conversions
  if (k.includes("jpg-to-pdf") || k.includes("png-to-pdf") || k.includes("jpg to pdf") || k.includes("image-to-pdf") || k.includes("images-to-pdf")) {
    return <ImagePlus className="w-4 h-4 text-sky-600 shrink-0" />;
  }
  if (k.includes("pdf-to-jpg") || k.includes("pdf-to-png") || k.includes("pdf to jpg") || k.includes("pdf to png")) {
    return <FileImage className="w-4 h-4 text-purple-600 shrink-0" />;
  }
  if (k.includes("word") || k.includes("doc")) return <FileText className="w-4 h-4 text-blue-600 shrink-0" />;
  if (k.includes("powerpoint") || k.includes("ppt")) return <Presentation className="w-4 h-4 text-orange-600 shrink-0" />;
  if (k.includes("excel") || k.includes("xls") || k.includes("csv")) return <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />;
  if (k.includes("html") || k.includes("url")) return <Globe className="w-4 h-4 text-indigo-600 shrink-0" />;
  if (k.includes("pdf/a") || k.includes("archive")) return <ShieldCheck className="w-4 h-4 text-zinc-700 shrink-0" />;
  if (k.includes("markdown") || k.includes("json") || k.includes("xml") || k.includes("text") || k.includes("txt")) {
    return <FileCode2 className="w-4 h-4 text-zinc-700 shrink-0" />;
  }
  if (k.includes("ai") || k.includes("summarize") || k.includes("chat")) return <Sparkles className="w-4 h-4 text-fuchsia-600 shrink-0" />;
  if (k.includes("preview") || k.includes("viewer") || k.includes("inspect")) return <Eye className="w-4 h-4 text-zinc-600 shrink-0" />;
  if (k.includes("zip")) return <Archive className="w-4 h-4 text-amber-600 shrink-0" />;

  return <FileType2 className="w-4 h-4 text-red-500 shrink-0" />;
}
export default function HomePage() {
  const [activeToolId, setActiveToolId] = useState<ToolId>("merge");
  const [scanCompress, setScanCompress] = useState(false);
  const [compressMode, setCompressMode] = useState<"auto" | "structural" | "scan">("auto");
  const [targetUnit, setTargetUnit] = useState<"KB" | "MB">("KB");
  const [targetSizeValue, setTargetSizeValue] = useState<string>("");
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [removedPagesSet, setRemovedPagesSet] = useState<Set<number>>(new Set());
  const [pageEditorModal, setPageEditorModal] = useState<"remove-pages" | "crop-pdf" | null>(null);
  const [draftRemovedPages, setDraftRemovedPages] = useState<Set<number>>(new Set());
  const [cropScope, setCropScope] = useState<"all" | "selected">("all");
  const [cropSelectedPages, setCropSelectedPages] = useState<Set<number>>(new Set());
  const [draftCropScope, setDraftCropScope] = useState<"all" | "selected">("all");
  const [draftCropPages, setDraftCropPages] = useState<Set<number>>(new Set());
  const [cropMarginsPt, setCropMarginsPt] = useState<{ top: number; bottom: number; left: number; right: number }>({
    top: 18,
    bottom: 18,
    left: 18,
    right: 18,
  });
  const [draftCropMargins, setDraftCropMargins] = useState<{ top: number; bottom: number; left: number; right: number }>({
    top: 18,
    bottom: 18,
    left: 18,
    right: 18,
  });
  const autoOpenedEditorKeyRef = React.useRef<string>("");
  const [lastSizeSummary, setLastSizeSummary] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const toolParam = params.get("tool");
    if (!toolParam) return;
    const validIds = new Set<ToolId>(ALL_TOOLS.map((t) => t.id));
    if (validIds.has(toolParam as ToolId)) {
      setActiveToolId(toolParam as ToolId);
    }
  }, []);

  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<MenuKey | "All">("All");
  const [quickFilter, setQuickFilter] = useState<string>("");
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(true);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const [files, setFiles] = useState<File[]>([]);

  useEffect(() => {
    const firstPdf = files.find((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!firstPdf) {
      setPdfPageCount(0);
      setRemovedPagesSet(new Set());
      return;
    }
    let cancelled = false;
    getPdfPageCount(firstPdf)
      .then((count) => {
        if (cancelled) return;
        setPdfPageCount(count);
        setRemovedPagesSet(new Set());
      })
      .catch(() => {
        if (!cancelled) setPdfPageCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [files]);
  const [activeFileIndex, setActiveFileIndex] = useState<number>(0);
  const [filePageCounts, setFilePageCounts] = useState<Record<string, number>>({});
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const [pagePlan, setPagePlan] = useState<PreviewPageMeta[]>([]);
  const [pageRanges, setPageRanges] = useState<string>("1-end");
  const [compressionLevel, setCompressionLevel] = useState<"less" | "recommended" | "extreme">("recommended");
  const [watermarkText, setWatermarkText] = useState<string>("DRAFT");
  const [showPageNumbers, setShowPageNumbers] = useState<boolean>(true);
  const [password, setPassword] = useState<string>("");
  const [aiMode, setAiMode] = useState<AiMode>("summarize");

  const [status, setStatus] = useState<string>("");
  const [progress, setProgress] = useState<number>(0);
  const [jobId, setJobId] = useState<string>("");
  const [ready, setReady] = useState<boolean>(false);
  const [lastLocalOutput, setLastLocalOutput] = useState<{ bytes: Uint8Array; filename: string } | null>(null);
  const [error, setError] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [lastElapsedMs, setLastElapsedMs] = useState<number | null>(null);

  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);
  const [mobileSideMenuOpen, setMobileSideMenuOpen] = useState(false);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );

  useEffect(() => {
    const syncOnline = () => setBrowserOnline(navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);
  const engineStatus: EngineStatus = process.env.NEXT_PUBLIC_ENGINE_STATUS === "maintenance" ? "maintenance" : (browserOnline ? "online" : "offline");
  const [customOutputName, setCustomOutputName] = useState<string>("");
  const [auditBytes, setAuditBytes] = useState<Uint8Array | null>(null);
  const [auditFileName, setAuditFileName] = useState<string>("docnivo-output.pdf");

  useEffect(() => {
    const onAuditReady = (e: Event) => {
      const custom = e as CustomEvent<{ bytes?: Uint8Array; fileName?: string }>;
      if (custom.detail?.bytes && custom.detail.bytes.length > 0) {
        setAuditBytes(custom.detail.bytes);
        if (custom.detail.fileName) setAuditFileName(custom.detail.fileName);
      }
    };
    window.addEventListener("docnivo:audit-ready", onAuditReady);
    return () => window.removeEventListener("docnivo:audit-ready", onAuditReady);
  }, []);
  const [compressTargetKb, setCompressTargetKb] = useState<number>(200);
  const applyCompressPreset = (kb: number, slug?: string) => {
    setCompressTargetKb(kb);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("docnivo:compress-target", { detail: { kb } }));
      if (slug) {
        const url = new URL(window.location.href);
        url.searchParams.set("target", slug);
        window.history.replaceState({}, "", url.toString());
      }
    }
  };
  const COMPRESS_PRESETS = [
    { label: "100 KB", kb: 100, slug: "100kb" },
    { label: "200 KB", kb: 200, slug: "200kb" },
    { label: "300 KB", kb: 300, slug: "300kb" },
    { label: "500 KB", kb: 500, slug: "500kb" },
    { label: "1 MB", kb: 1024, slug: "1mb" },
    { label: "2 MB", kb: 2048, slug: "2mb" },
  ] as const;
  const [contactOpen, setContactOpen] = useState(false);
  const headerHoverTimerRef = useRef<number | null>(null);
  const [mobileContactOpen, setMobileContactOpen] = useState(false);
  const drawerLeaveTimerRef = useRef<number | null>(null);
  const subLeaveTimerRef = useRef<number | null>(null);
  const [mobileConvertOpen, setMobileConvertOpen] = useState(false);
  const [mobileAllToolsOpen, setMobileAllToolsOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);
  const [cmdQuery, setCmdQuery] = useState<string>("");
  const [toast, setToast] = useState<ToastState | null>(null);

  const headerRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);

  const showToast = (type: ToastState["type"], message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      if (saved) setRecentJobs(JSON.parse(saved));
    } catch {
      // ignore invalid localStorage
    }
  }, []);

  useEffect(() => {
    setApiOnline(true);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setHistoryOpen(false);
      }
    };
    window.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Load page counts via pdfjs-dist for uploaded PDFs
  useEffect(() => {
    let cancelled = false;
    async function inspectCounts() {
      const pdfFiles = files.filter(
        (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
      );
      if (pdfFiles.length === 0) return;
      try {
        const pdfjsLib = await import("pdfjs-dist");
        if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/build/pdf.worker.min.mjs",
            import.meta.url
          ).toString();
        }
        const updates: Record<string, number> = {};
        for (const f of pdfFiles) {
          const key = `${f.name}-${f.size}`;
          if (filePageCounts[key] !== undefined) continue;
          const bytes = new Uint8Array(await f.arrayBuffer());
          const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
          updates[key] = doc.numPages;
        }
        if (!cancelled && Object.keys(updates).length > 0) {
          setFilePageCounts((prev) => ({ ...prev, ...updates }));
        }
      } catch {
        // non-blocking
      }
    }
    inspectCounts();
    return () => {
      cancelled = true;
    };
  }, [files, filePageCounts]);

  const currentTool = useMemo(
    () => ALL_TOOLS.find((t) => t.id === activeToolId) || ALL_TOOLS[0],
    [activeToolId]
  );
  const CurrentIcon = currentTool.icon;

  const gridTools = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    return ALL_TOOLS.filter((t) => {
      const matchesCat = categoryFilter === "All" || t.menu === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        t.menu.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, quickFilter]);

  const primaryPdf =
    files.find((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) || null;
  const isAiTool = Boolean(currentTool.aiMode);
  const totalBytes = files.reduce((acc, f) => acc + f.size, 0);

  const selectTool = (tool: ToolItem, scroll = false) => {
    if (BACKEND_COMING_SOON_IDS.has(tool.id)) return;
    setActiveToolId(tool.id);
    if (tool.aiMode) setAiMode(tool.aiMode);
    setOpenMenu(null);
    setError("");
    setReady(false);
    setLastLocalOutput(null);
    setStatus("");
    setProgress(0);
    setLastElapsedMs(null);
    if (scroll) {
      workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const acceptFiles = (picked: File[]) => {
    if (picked.length === 0) return;
    setFiles(picked);
    setShowPreview(true);
    setError("");
    setReady(false);
    setLastLocalOutput(null);
    setProgress(0);
    setLastElapsedMs(null);
    showToast("info", `Loaded ${picked.length} file${picked.length > 1 ? "s" : ""}`);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const reorderByDrag = (from: number, to: number) => {
    if (from === to) return;
    setFiles((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  };

  const saveRecentJob = (entry: RecentJob) => {
    setRecentJobs((prev) => {
      const next = [entry, ...prev.filter((j) => j.id !== entry.id)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore quota issues
      }
      return next;
    });
  };

  const clearHistory = () => {
    setRecentJobs([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // ignore
    }
    showToast("info", "Recent job history cleared");
  };

  const runJob = async () => {
    setError("");
    setReady(false);
    setLastLocalOutput(null);
    setJobId("");
    setLastElapsedMs(null);

    if (files.length === 0) {
      const msg = "Choose at least one file to continue.";
      setError(msg);
      showToast("error", msg);
      return;
    }
    if (currentTool.multiple && currentTool.id === "merge" && files.length < 2) {
      const msg = "Select at least 2 PDF files to merge.";
      setError(msg);
      showToast("error", msg);
      return;
    }

    const startedAt = performance.now();
    const form = new FormData();
    form.append("tool", currentTool.id);
    form.append(
      "options",
      JSON.stringify({
        pageRanges,
        compressionLevel,
        watermarkText,
        showPageNumbers,
        hasPassword: Boolean(password),
        pagePlan,
      })
    );
    files.forEach((f) => form.append("files", f));
    if (removedPagesSet.size > 0) {
      form.append("removed_pages", JSON.stringify(Array.from(removedPagesSet).sort((a, b) => a - b)));
    }
    if (currentTool.id === "crop-pdf") {
      form.append("crop_scope", cropScope);
      form.append("crop_pages", JSON.stringify(Array.from(cropSelectedPages).sort((a, b) => a - b)));
      form.append("crop_margins", JSON.stringify(cropMarginsPt));
    }

    setBusy(true);
    setStatus("Processing locally...");
    setProgress(25);
    try {
      const clientTools = new Set([
        "merge",
        "split",
        "extract-pages",
        "remove-pages",
        "organize-pdf",
        "compress",
        "rotate",
        "jpg-to-pdf",
        "scan-to-pdf",
      ]);

      if (clientTools.has(currentTool.id)) {
        setProgress(55);
        let outBytes: Uint8Array;
        let outName = `${currentTool.id}-docnivo.pdf`;
        const primaryFile = files[0];

        if (currentTool.id === "compress") {
          {
            const parsedNum = Number(targetSizeValue);
            const targetBytes =
              Number.isFinite(parsedNum) && parsedNum > 0
                ? targetUnit === "MB"
                  ? parsedNum * 1024 * 1024
                  : parsedNum * 1024
                : null;
            const effectiveMode = scanCompress ? "scan" : compressMode;
            const res = await compressPdfToTarget(primaryFile, {
              mode: effectiveMode,
              targetBytes,
            });
            outBytes = res.bytes;
            const origLabel =
              res.originalBytes >= 1024 * 1024
                ? `${(res.originalBytes / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.round(res.originalBytes / 1024)} KB`;
            const outLabel =
              res.outputBytes >= 1024 * 1024
                ? `${(res.outputBytes / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.round(res.outputBytes / 1024)} KB`;
            const pct =
              res.originalBytes > 0
                ? Math.max(0, Math.round(((res.originalBytes - res.outputBytes) / res.originalBytes) * 100))
                : 0;
            setLastSizeSummary(`${origLabel} -> ${outLabel} (${pct}% smaller  ·  ${res.modeUsed}${res.note ? `  ·  ${res.note}` : ""})`);
          }
          outName = "compressed-docnivo.pdf";
        } else if (currentTool.id === "merge") {
          outBytes = await mergePdfFiles(files);
          outName = "merged-docnivo.pdf";
        } else if (currentTool.id === "jpg-to-pdf" || currentTool.id === "scan-to-pdf") {
          outBytes = await imagesToPdf(files);
          outName = "images-docnivo.pdf";
        } else {
          const { PDFDocument } = await import("pdf-lib");
          const srcDoc = await PDFDocument.load(new Uint8Array(await primaryFile.arrayBuffer()));
          const totalPages = srcDoc.getPageCount();
          const normalizedRange = pageRanges.replace(/\bend\b/gi, String(totalPages));
          const parsedPages = parsePageRanges(normalizedRange, totalPages);

          if (currentTool.id === "split" || currentTool.id === "extract-pages") {
            outBytes = await splitPdfByRanges(primaryFile, parsedPages);
            outName = "extracted-docnivo.pdf";
          } else if (currentTool.id === "remove-pages") {
            const remList =
              removedPagesSet.size > 0
                ? Array.from(removedPagesSet).sort((a, b) => a - b)
                : parsedPages;
            outBytes = await removePdfPages(primaryFile, remList);
            outName = "trimmed-docnivo.pdf";
          } else if (currentTool.id === "rotate") {
            const angleMatch = pageRanges.match(/\b(90|180|270)\b/);
            const angle: 90 | 180 | 270 =
              angleMatch?.[1] === "180" ? 180 : angleMatch?.[1] === "270" ? 270 : 90;
            outBytes = await rotatePdfPages(primaryFile, angle);
            outName = "rotated-docnivo.pdf";
          } else {
            const hasCustomOrder =
              Array.isArray(pagePlan) &&
              pagePlan.length === totalPages &&
              pagePlan.some((p, i) => (p.pageNumber ?? i + 1) !== i + 1);

            if (hasCustomOrder) {
              const order = pagePlan.map((p, i) => p.pageNumber ?? i + 1);
              outBytes = await reorderPdfPages(primaryFile, order);
            } else {
              outBytes = await rotatePdfPages(primaryFile, 90);
            }
            outName = "organized-docnivo.pdf";
          }
        }

        const elapsed = Math.round(performance.now() - startedAt);
        const localId = `local-${Date.now()}`;
        setJobId(localId);
        setProgress(100);
        setLastElapsedMs(elapsed);
        setStatus("completed");
        setReady(true);
        setBusy(false);
        setLastLocalOutput({ bytes: outBytes, filename: outName });
        downloadPdfBytes(outBytes, outName);
        saveRecentJob({
          id: localId,
          toolId: currentTool.id,
          toolLabel: currentTool.label,
          fileCount: files.length,
          totalBytes,
          elapsedMs: elapsed,
          completedAt: new Date().toISOString(),
        });
        showToast("success", `${currentTool.label} completed locally!`);
        return;
      }
      setStatus("Uploading...");
      const res = await fetch(`${API_URL}/api/jobs/upload`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.detail || `Backend does not support '${currentTool.id}' yet.`;
        setError(msg);
        setStatus("");
        setProgress(0);
        setBusy(false);
        showToast("error", msg);
        return;
      }
      setJobId(data.job_id);
      setStatus("Queued...");
      setProgress(55);

      const poll = setInterval(async () => {
        try {
          const r = await fetch(`${API_URL}/api/jobs/${data.job_id}`);
          const j = await r.json();
          setStatus(j.status);
          if (j.status === "processing") { setProgress((p) => (p < 80 ? 80 : Math.min(95, p + 2))); } else if (j.status === "completed") {
            clearInterval(poll);
            const elapsed = Math.round(performance.now() - startedAt);
            setProgress(100);
            setLastElapsedMs(elapsed);
            setReady(true);
            setBusy(false);
            saveRecentJob({
              id: data.job_id,
              toolId: currentTool.id,
              toolLabel: currentTool.label,
              fileCount: files.length,
              totalBytes,
              elapsedMs: elapsed,
              completedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            });
            showToast("success", `${currentTool.label} completed in ${(elapsed / 1000).toFixed(1)}s`);
            try {
              const dlUrl = `${API_URL}/api/jobs/${data.job_id}/download`;
              const dlRes = await fetch(dlUrl);
              if (!dlRes.ok) throw new Error(`HTTP ${dlRes.status}`);
              const blob = await dlRes.blob();
              const disp = dlRes.headers.get("Content-Disposition") || "";
              const match = disp.match(/filename="?([^"]+)"?/i);
              const extMap: Record<string, string> = {
                "pdf-to-word": ".docx",
                "pdf-to-excel": ".xlsx",
                "pdf-to-ppt": ".pptx",
                "pdf-to-jpg": ".zip",
                "split": ".zip",
              };
              const filename = match ? match[1] : `docnivo-${currentTool.id}${extMap[currentTool.id] || ".pdf"}`;
              const blobUrl = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = blobUrl;
              a.download = filename;
              a.style.display = "none";
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
            } catch {
              window.location.assign(`${API_URL}/api/jobs/${data.job_id}/download`);
            }
          } else if (j.status === "failed") {
            clearInterval(poll);
            const msg = j.error || "Job failed on server.";
            setError(msg);
            setProgress(0);
            setBusy(false);
            showToast("error", msg);
          }
        } catch {
          clearInterval(poll);
          const msg = "Lost connection while polling.";
          setError(msg);
          setProgress(0);
          setBusy(false);
          showToast("error", msg);
        }
      }, 1200);
    } catch (err) {
      const isClientTool = [
        "merge",
        "split",
        "extract-pages",
        "remove-pages",
        "organize-pdf",
        "rotate",
        "compress",
        "jpg-to-pdf",
        "scan-to-pdf",
      ].includes(currentTool.id);
      const detail = err instanceof Error ? err.message : String(err);
      const msg = isClientTool
        ? `Local PDF processing failed: ${detail}`
        : `Backend error (${API_URL}): ${detail}`;
      setError(msg);
      setStatus("");
      setProgress(0);
      setBusy(false);
      showToast("error", msg);
    }
  };

  return (
      <>
{/* Anchored Popover Header */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/90"
      >
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setActiveToolId("merge");
              setOpenMenu(null);
            }}
            className="flex items-center gap-2.5 shrink-0 group"
          >
            <img
              src="/logo.png"
              alt="Docnivo"
              className="h-8 w-8 rounded-lg object-cover shadow-xs transition-transform duration-200 group-hover:scale-105 shrink-0"
            />
            <span className="font-semibold tracking-tight text-zinc-950 text-[15px]">
              Docnivo
            </span>
          </button>

          <nav
            aria-label="Primary"
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return;
              if (headerHoverTimerRef.current) {
                window.clearTimeout(headerHoverTimerRef.current);
                headerHoverTimerRef.current = null;
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "mouse") return;
              if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
              headerHoverTimerRef.current = window.setTimeout(() => {
                setOpenMenu(null);
                setContactOpen(false);
              }, 180);
            }}
            className="hidden md:flex items-center gap-1"
          >
            {(
              [
                ["merge", "MERGE PDF"],
                ["split", "SPLIT PDF"],
                ["compress", "COMPRESS PDF"],
              ] as const
            ).map(([id, label]) => {
              const active = activeToolId === id && !openMenu && !contactOpen;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    const found = ALL_TOOLS.find((t) => t.id === id);
                    if (found) selectTool(found, false);
                    setOpenMenu(null);
                    setContactOpen(false);
                  }}
                  className={`relative px-3 py-2 text-[12px] font-semibold tracking-wide transition-colors ${
                    active ? "text-red-600" : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  {label}
                  <span
                    className={`absolute left-3 right-3 -bottom-[1px] h-[2px] bg-red-600 rounded-full transition-transform duration-200 origin-left ${
                      active ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </button>
              );
            })}

            {/* CONVERT PDF Popover */}
            <div
              className="relative"
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
                setContactOpen(false);
                setOpenMenu("Convert To");
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return;
                if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
                headerHoverTimerRef.current = window.setTimeout(() => {
                  setOpenMenu((cur) => (cur === "Convert To" ? null : cur));
                }, 160);
              }}
            >
              <button
                type="button"
                aria-expanded={openMenu === "Convert To"}
                onClick={() => {
                  setContactOpen(false);
                  setOpenMenu(openMenu === "Convert To" ? null : "Convert To");
                }}
                className={`px-3 py-2 rounded-lg text-[12px] font-semibold tracking-wide inline-flex items-center gap-1 transition-colors ${
                  openMenu === "Convert To"
                    ? "bg-red-600 text-white"
                    : "text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                <span>CONVERT PDF</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openMenu === "Convert To" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "Convert To" && (
                <div className="dn-popover absolute left-1/2 -translate-x-1/2 mt-3 w-[min(460px,calc(100vw-2rem))] rounded-2xl bg-white border border-zinc-200 shadow-[0_24px_60px_-20px_rgba(9,9,11,0.28)] p-5 z-50">
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-white border-l border-t border-zinc-200"
                  />
                  <div className="grid grid-cols-2 gap-5">
                    {(["Convert To", "Convert From"] as const).map((group) => (
                      <div key={group} className="space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-2">
                          {group === "Convert To" ? "Convert to PDF" : "Convert from PDF"}
                        </div>
                        <ul className="space-y-0.5">
                          {ALL_TOOLS.filter((t) => t.menu === group).map((tool) => {
                            const Icon = tool.icon;
                            const sel = activeToolId === tool.id;
                            return (
                              <li key={tool.id}>
                                <button disabled={BACKEND_COMING_SOON_IDS.has(tool.id)}
                                  type="button"
                                  onClick={() => {
                                    selectTool(tool, true);
                                    setOpenMenu(null);
                                  }}
                                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition ${
                                    sel
                                      ? "bg-red-600 text-white font-semibold"
                                      : "text-zinc-800 hover:bg-zinc-100 hover:translate-x-0.5"
                                  }`}
                                >
                                  <span
                                    className={`h-6 w-6 shrink-0 rounded-md flex items-center justify-center border ${
                                      sel ? "bg-red-700 border-red-500 text-white" : MENU_BADGE_MAP[tool.menu]
                                    }`}
                                  >
                                    <Icon className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="truncate">{tool.label}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ALL PDF TOOLS Popover */}
            <div
              className="relative"
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
                setContactOpen(false);
                setOpenMenu("Organize");
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return;
                if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
                headerHoverTimerRef.current = window.setTimeout(() => {
                  setOpenMenu((cur) => (cur === "Organize" ? null : cur));
                }, 160);
              }}
            >
              <button
                type="button"
                aria-expanded={openMenu === "Organize"}
                onClick={() => {
                  setContactOpen(false);
                  setOpenMenu(openMenu === "Organize" ? null : "Organize");
                }}
                className={`px-3 py-2 rounded-lg text-[12px] font-semibold tracking-wide inline-flex items-center gap-1 transition-colors ${
                  openMenu === "Organize"
                    ? "bg-red-600 text-white"
                    : "text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                <span>ALL PDF TOOLS</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openMenu === "Organize" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openMenu === "Organize" && (
                <div className="fixed inset-x-4 top-[72px] mx-auto w-full max-w-6xl z-50">
                  <div className="dn-popover relative w-full rounded-2xl bg-white border border-zinc-200 shadow-[0_28px_70px_-24px_rgba(9,9,11,0.32)] p-6 max-h-[calc(100vh-96px)] overflow-y-auto">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                      {MENUS.map((m) => (
                        <div key={m.key} className="space-y-2">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-2">
                            {m.key}
                          </div>
                          <ul className="space-y-0.5">
                            {ALL_TOOLS.filter((t) => t.menu === m.key).map((tool) => {
                              const Icon = tool.icon;
                              const sel = activeToolId === tool.id;
                              return (
                                <li key={tool.id}>
                                  <button disabled={BACKEND_COMING_SOON_IDS.has(tool.id)}
                                    type="button"
                                    onClick={() => {
                                      selectTool(tool, true);
                                      setOpenMenu(null);
                                    }}
                                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition ${
                                      sel
                                        ? "bg-red-600 text-white font-semibold"
                                        : "text-zinc-800 hover:bg-zinc-100 hover:translate-x-0.5"
                                    }`}
                                  >
                                    <span
                                      className={`h-5 w-5 shrink-0 rounded flex items-center justify-center border ${
                                        sel ? "bg-red-700 border-red-500 text-white" : m.iconBg
                                      }`}
                                    >
                                      <Icon className="w-3 h-3" />
                                    </span>
                                    <span className="truncate">{tool.label}</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* CONTACT US Popover */}
            <div
              className="relative"
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
                setOpenMenu(null);
                setContactOpen(true);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return;
                if (headerHoverTimerRef.current) window.clearTimeout(headerHoverTimerRef.current);
                headerHoverTimerRef.current = window.setTimeout(() => setContactOpen(false), 160);
              }}
            >
              <button
                type="button"
                aria-expanded={contactOpen}
                onClick={() => {
                  setOpenMenu(null);
                  setContactOpen((v) => !v);
                }}
                className={`px-3 py-2 rounded-lg text-[12px] font-semibold tracking-wide inline-flex items-center gap-1 transition-colors ${
                  contactOpen
                    ? "bg-red-600 text-white"
                    : "text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                <span>CONTACT US</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    contactOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {contactOpen && (
                <div className="dn-popover absolute right-0 mt-3 w-72 rounded-2xl bg-white border border-zinc-200 shadow-[0_24px_60px_-20px_rgba(9,9,11,0.28)] p-3 z-50 space-y-2">
                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Support Email</div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <a href="mailto:docniv.app@gmail.com" className="truncate text-xs font-semibold text-red-600 hover:underline">
                        docniv.app@gmail.com
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText("docniv.app@gmail.com");
                          setCopiedEmail(true);
                          setTimeout(() => setCopiedEmail(false), 1800);
                        }}
                        className="shrink-0 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100"
                      >
                        {copiedEmail ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                  <Link href="/about" onClick={() => setContactOpen(false)} className="block rounded-xl border border-zinc-200/80 p-2.5 hover:border-red-200 hover:bg-red-50/40">
                    <div className="text-xs font-semibold text-zinc-950">About Us</div>
                    <div className="text-[11px] text-zinc-500">Zero-backend local PDF architecture</div>
                  </Link>
                  <Link href="/privacy-policy" onClick={() => setContactOpen(false)} className="block rounded-xl border border-zinc-200/80 p-2.5 hover:border-red-200 hover:bg-red-50/40">
                    <div className="text-xs font-semibold text-zinc-950">Privacy Policy</div>
                    <div className="text-[11px] text-zinc-500">In-browser processing &amp; no uploads</div>
                  </Link>
                  <Link href="/terms" onClick={() => setContactOpen(false)} className="block rounded-xl border border-zinc-200/80 p-2.5 hover:border-red-200 hover:bg-red-50/40">
                    <div className="text-xs font-semibold text-zinc-950">Terms &amp; Conditions</div>
                    <div className="text-[11px] text-zinc-500">Usage terms  ·  Surat, Gujarat</div>
                  </Link>
                </div>
              )}
            </div>
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-2.5 py-1.5 text-xs text-zinc-500 hover:border-zinc-300 hover:text-zinc-800 transition-colors"
              aria-label="Search tools"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick jump</span>
              <kbd className="inline-flex items-center gap-0.5 rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="hidden md:inline-flex inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-800 transition"
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Recent</span>
              {recentJobs.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-semibold">
                  {recentJobs.length}
                </span>
              )}
            </button>

          </div>
                    <div className="flex md:hidden items-center gap-1.5 shrink-0">
<div className="flex md:hidden items-center gap-1.5 shrink-0">
              <button
              type="button"
              onClick={() => setMobileSideMenuOpen(true)}
              aria-label="Open mobile menu"
              className="md:hidden inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 transition"
            >
              <Menu className="h-5 w-5" />
            </button>
            </div>
            </div>
</div>
      </header>
      {mobileSideMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileSideMenuOpen(false)}
          />
          <aside
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return;
              if (drawerLeaveTimerRef.current) {
                window.clearTimeout(drawerLeaveTimerRef.current);
                drawerLeaveTimerRef.current = null;
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "mouse") return;
              if (drawerLeaveTimerRef.current) window.clearTimeout(drawerLeaveTimerRef.current);
              drawerLeaveTimerRef.current = window.setTimeout(() => {
                setMobileConvertOpen(false);
                setMobileAllToolsOpen(false);
                setMobileContactOpen(false);
                setMobileSideMenuOpen(false);
              }, 220);
            }}
            className="fixed right-0 top-0 bottom-0 flex w-80 max-w-[88vw] flex-col bg-white shadow-2xl border-l border-zinc-200"
          >
            <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-4">
              <div className="flex items-center gap-2.5">
                <img src="/logo.png" alt="Docnivo" className="h-7 w-7 rounded-md object-contain" />
                <span className="text-base font-bold tracking-tight text-zinc-950">Docnivo</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileSideMenuOpen(false)}
                aria-label="Close mobile menu"
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="flex flex-col gap-1 text-sm font-medium text-zinc-700">
                <Link href="/merge-pdf" onClick={() => setMobileSideMenuOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-red-50 hover:text-red-700">{getDrawerToolIcon("merge")}<span>Merge PDF</span></Link>
                <Link href="/split-pdf" onClick={() => setMobileSideMenuOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-red-50 hover:text-red-700">{getDrawerToolIcon("split")}<span>Split PDF</span></Link>
                <Link href="/compress-pdf" onClick={() => setMobileSideMenuOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-red-50 hover:text-red-700">{getDrawerToolIcon("compress")}<span>Compress PDF</span></Link>
                <Link href="/jpg-to-pdf" onClick={() => setMobileSideMenuOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-red-50 hover:text-red-700">{getDrawerToolIcon("jpg-to-pdf")}<span>JPG to PDF</span></Link>
              </div>

              <div
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  if (subLeaveTimerRef.current) window.clearTimeout(subLeaveTimerRef.current);
                  setMobileAllToolsOpen(false);
                  setMobileContactOpen(false);
                  setMobileConvertOpen(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== "mouse") return;
                  if (subLeaveTimerRef.current) window.clearTimeout(subLeaveTimerRef.current);
                  subLeaveTimerRef.current = window.setTimeout(() => setMobileConvertOpen(false), 160);
                }}
                className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setMobileConvertOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-zinc-900"
                >
                  <span className="inline-flex items-center gap-2"><FileText className="w-4 h-4 text-red-600 shrink-0" /><span>Convert PDF</span></span>
                  <ChevronDown className={`h-4 w-4 text-zinc-500 transition-transform ${mobileConvertOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileConvertOpen && (
                  <div className="flex flex-col gap-0.5 border-t border-zinc-200/70 bg-white p-2 text-xs text-zinc-700">
                    {ALL_TOOLS.filter((t) => t.menu === "Convert To" || t.menu === "Convert From").map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          selectTool(tool, true);
                          setMobileSideMenuOpen(false);
                        }}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-red-50 hover:text-red-700"
                      >
                        {getDrawerToolIcon(tool.id)}
                        <span className="truncate">{tool.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  if (subLeaveTimerRef.current) window.clearTimeout(subLeaveTimerRef.current);
                  setMobileConvertOpen(false);
                  setMobileContactOpen(false);
                  setMobileAllToolsOpen(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== "mouse") return;
                  if (subLeaveTimerRef.current) window.clearTimeout(subLeaveTimerRef.current);
                  subLeaveTimerRef.current = window.setTimeout(() => setMobileAllToolsOpen(false), 160);
                }}
                className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setMobileAllToolsOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-zinc-900"
                >
                  <span className="inline-flex items-center gap-2"><Sparkles className="w-4 h-4 text-red-600 shrink-0" /><span>All PDF Tools</span></span>
                  <ChevronDown className={`h-4 w-4 text-zinc-500 transition-transform ${mobileAllToolsOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileAllToolsOpen && (
                  <div className="max-h-60 overflow-y-auto flex flex-col gap-0.5 border-t border-zinc-200/70 bg-white p-2 text-xs text-zinc-700">
                    {ALL_TOOLS.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          selectTool(tool, true);
                          setMobileSideMenuOpen(false);
                        }}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-red-50 hover:text-red-700"
                      >
                        {getDrawerToolIcon(tool.id)}
                        <span className="truncate">{tool.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileSideMenuOpen(false);
                  setHistoryOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3.5 py-2.5 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <Clock className="w-4 h-4 text-zinc-600 shrink-0" />
                <span>Recent Jobs {recentJobs.length > 0 ? `(${recentJobs.length})` : ""}</span>
              </button>

              <div
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  if (subLeaveTimerRef.current) window.clearTimeout(subLeaveTimerRef.current);
                  setMobileConvertOpen(false);
                  setMobileAllToolsOpen(false);
                  setMobileContactOpen(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== "mouse") return;
                  if (subLeaveTimerRef.current) window.clearTimeout(subLeaveTimerRef.current);
                  subLeaveTimerRef.current = window.setTimeout(() => setMobileContactOpen(false), 160);
                }}
                className="rounded-2xl border border-zinc-200 bg-zinc-50/80 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setMobileContactOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-zinc-900"
                >
                  <span className="inline-flex items-center gap-2"><MessageSquare className="w-4 h-4 text-zinc-600 shrink-0" /><span>Contact Us</span></span>
                  <ChevronDown className={`h-4 w-4 text-zinc-500 transition-transform ${mobileContactOpen ? "rotate-180" : ""}`} />
                </button>
                {mobileContactOpen && (
                  <div className="space-y-2 border-t border-zinc-200/80 bg-white p-2.5">
                    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Support Email</div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <a href="mailto:docniv.app@gmail.com" className="truncate text-xs font-semibold text-red-600 hover:underline">
                          docniv.app@gmail.com
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText("docniv.app@gmail.com");
                            setCopiedEmail(true);
                            setTimeout(() => setCopiedEmail(false), 1800);
                          }}
                          className="shrink-0 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100"
                        >
                          {copiedEmail ? "Copied" : "Copy"}
                        </button>
                      </div>
                    </div>

                    <Link href="/about" onClick={() => setMobileSideMenuOpen(false)} className="block rounded-xl border border-zinc-200/80 p-2.5 hover:border-red-200 hover:bg-red-50/40">
                      <div className="text-xs font-semibold text-zinc-950">About Us</div>
                      <div className="text-[11px] text-zinc-500">Zero-backend local PDF architecture</div>
                    </Link>
                    <Link href="/privacy-policy" onClick={() => setMobileSideMenuOpen(false)} className="block rounded-xl border border-zinc-200/80 p-2.5 hover:border-red-200 hover:bg-red-50/40">
                      <div className="text-xs font-semibold text-zinc-950">Privacy Policy</div>
                      <div className="text-[11px] text-zinc-500">In-browser processing &amp; no uploads</div>
                    </Link>
                    <Link href="/terms" onClick={() => setMobileSideMenuOpen(false)} className="block rounded-xl border border-zinc-200/80 p-2.5 hover:border-red-200 hover:bg-red-50/40">
                      <div className="text-xs font-semibold text-zinc-950">Terms &amp; Conditions</div>
                      <div className="text-[11px] text-zinc-500">Usage terms  ·  Surat, Gujarat</div>
                    </Link>
                  </div>
                )}
              </div>
            </nav>

            <div className="border-t border-zinc-200 px-4 py-3 text-[11px] text-zinc-500">
              Docnivo  ·  Surat, Gujarat, India
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="dn-hero-glow max-w-7xl mx-auto px-5 py-16 space-y-16">
        {/* Hero with subtle dot-grid backdrop */}
        <section ref={workspaceRef} className="dn-fade-up relative rounded-3xl dn-dot-grid py-10 px-4 sm:px-8 border border-zinc-200/60">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-zinc-200 text-[11px] font-medium text-zinc-600 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>100% Local Processing</span>
                <span className="text-zinc-300"> · </span>
                <span className="text-red-600 font-semibold">{currentTool.label}</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 flex items-center justify-center gap-3">
                <span className={`h-11 w-11 sm:h-12 sm:w-12 rounded-2xl border flex items-center justify-center shadow-2xs ${MENU_BADGE_MAP[currentTool.menu]}`}>
                  <CurrentIcon className="w-6 h-6" />
                </span>
                <span>{currentTool.label}</span>
              </h1>
              <p className="text-sm sm:text-base text-zinc-600 max-w-xl mx-auto">
                {currentTool.summary}
              </p>
              {currentTool.id === "compress" && (
                <div className="dn-compress-presets flex flex-wrap items-center gap-1.5 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-2.5">
                  <span className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Portal Presets
                  </span>
                  {COMPRESS_PRESETS.map((preset) => (
                    <button
                      key={preset.slug}
                      type="button"
                      onClick={() => {
                        applyCompressPreset(preset.kb, preset.slug);
                      }}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className={`grid grid-cols-1 ${!isAiTool && showPreview && files.length > 0 ? "lg:grid-cols-12 gap-5 items-start" : ""}`}>
          <div className={`${!isAiTool && showPreview && files.length > 0 ? "lg:col-span-7" : ""} rounded-3xl bg-white border border-zinc-200/90 shadow-[0_20px_55px_-28px_rgba(9,9,11,0.22)] p-6 sm:p-7 text-left space-y-5`}>
              {isAiTool ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(["summarize", "translate", "pdf-to-markdown"] as AiMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAiMode(m)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border ${
                          aiMode === m
                            ? "bg-red-600 text-white border-red-600"
                            : "bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <AiConsentPanel mode={aiMode} apiBaseUrl={API_URL} />
                </div>
              ) : (
                <>
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      acceptFiles(Array.from(e.dataTransfer.files || []));
                    }}
                    className={`block rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition ${
                      dragActive
                        ? "border-red-600 bg-red-50/40"
                        : "border-zinc-300 hover:border-red-500 bg-zinc-50/60"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 justify-center px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm transition">
                      <Upload className="w-4 h-4" />
                      <span>Choose file{currentTool.multiple ? "s" : ""}</span>
                    </span>
                    <span className="block text-xs text-zinc-500 mt-3">
                      or drag and drop PDF/document files here
                    </span>
                    <input
                      type="file"
                      accept={currentTool.accept}
                      multiple={Boolean(currentTool.multiple)}
                      className="hidden"
                      onChange={(e) => acceptFiles(Array.from(e.target.files || []))}
                    />
                  </label>

                  {/* #2 Visual Drag-to-Reorder File Cards */}
                  {files.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-zinc-500">
                        <span>
                          {files.length} file{files.length > 1 ? "s" : ""}  ·  {formatBytes(totalBytes)}
                          {currentTool.multiple && files.length > 1 ? "  ·  Drag cards to reorder" : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFiles([]);
                            setReady(false);
    setLastLocalOutput(null);
                            setStatus("");
                            setProgress(0);
                          }}
                          className="underline hover:text-red-600"
                        >
                          Clear all
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {files.map((f, i) => {
                          const pCount = filePageCounts[`${f.name}-${f.size}`];
                          return (
                            <div
                              key={`${f.name}-${f.size}-${i}`}
                              draggable={Boolean(currentTool.multiple && files.length > 1)}
                              onDragStart={() => setDragIdx(i)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => {
                                if (dragIdx !== null) reorderByDrag(dragIdx, i);
                                setDragIdx(null);
                              }}
                              onDragEnd={() => setDragIdx(null)}
                              className={`group flex items-center gap-3 p-3 rounded-xl border bg-zinc-50/70 transition ${
                                dragIdx === i
                                  ? "border-red-500 opacity-60 scale-[0.98]"
                                  : "border-zinc-200 hover:border-zinc-300 hover:bg-white"
                              }`}
                            >
                              {currentTool.multiple && files.length > 1 && (
                                <GripVertical className="w-4 h-4 text-zinc-400 cursor-grab shrink-0" />
                              )}
                              <div className="h-9 w-9 shrink-0 rounded-lg bg-red-50 border border-red-200/80 text-red-600 flex items-center justify-center">
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-zinc-900 truncate">
                                  {i + 1}. {f.name}
                                </div>
                                <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                                  <span>{formatBytes(f.size)}</span>
                                  {pCount !== undefined && (
                                    <>
                                      <span> · </span>
                                      <span className="text-zinc-700 font-medium">
                                        {pCount} {pCount === 1 ? "page" : "pages"}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${f.name}`}
                                onClick={() => removeFile(i)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Tool-specific controls */}
                  {(activeToolId === "split" || activeToolId === "extract-pages" || activeToolId === "remove-pages") && (
                    <div className="space-y-3">
                      <input
                        value={pageRanges}
                        onChange={(e) => {
                          setPageRanges(e.target.value);
                          if (activeToolId === "remove-pages") {
                            const nums = e.target.value
                              .split(",")
                              .map((s) => Number(s.trim()))
                              .filter((n) => Number.isInteger(n) && n >= 1 && (pdfPageCount === 0 || n <= pdfPageCount));
                            setRemovedPagesSet(new Set(nums));
                          }
                        }}
                        placeholder="Page ranges (e.g. 1-3, 5, 8-end)"
                        className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-red-600"
                      />
                      {activeToolId === "remove-pages" && pdfPageCount > 0 && (
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-zinc-600">
                            <span>Tap pages to remove ({removedPagesSet.size} of {pdfPageCount})</span>
                            {removedPagesSet.size > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRemovedPagesSet(new Set());
                                  setPageRanges("");
                                }}
                                className="text-red-600 font-semibold hover:underline"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 max-h-40 overflow-y-auto">
                            {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map((p) => {
                              const marked = removedPagesSet.has(p);
                              return (
                                <button
                                  key={p}
                                  type="button"
                                  onClick={() => {
                                    const next = new Set(removedPagesSet);
                                    if (next.has(p)) next.delete(p);
                                    else next.add(p);
                                    setRemovedPagesSet(next);
                                    const sorted = Array.from(next).sort((a, b) => a - b);
                                    setPageRanges(sorted.join(", "));
                                  }}
                                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                                    marked
                                      ? "bg-red-600 text-white border-red-600"
                                      : "bg-white text-zinc-800 border-zinc-200 hover:border-red-300"
                                  }`}
                                >
                                  {p}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {pdfPageCount > 0 && (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-zinc-600">
                            Saved to remove: <strong>{removedPagesSet.size}</strong> page(s)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDraftRemovedPages(new Set(removedPagesSet));
                              setPageEditorModal("remove-pages");
                            }}
                            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-zinc-800 hover:border-red-500"
                          >
                            Open Page Popup
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {activeToolId === "crop-pdf" && pdfPageCount > 0 && (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="text-zinc-700">
                        Crop scope: <strong>{cropScope === "all" ? `All ${pdfPageCount} pages` : `${cropSelectedPages.size} selected page(s)`}</strong>{" "}
                        ? Margins (pt): T {cropMarginsPt.top}, B {cropMarginsPt.bottom}, L {cropMarginsPt.left}, R {cropMarginsPt.right}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftCropScope(cropScope);
                          setDraftCropPages(new Set(cropSelectedPages));
                          setDraftCropMargins({ ...cropMarginsPt });
                          setPageEditorModal("crop-pdf");
                        }}
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-zinc-800 hover:border-red-500"
                      >
                        Select Pages &amp; Crop
                      </button>
                    </div>
                  )}

                  {activeToolId === "compress" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {(["less", "recommended", "extreme"] as const).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setCompressionLevel(preset);
                              if (preset === "less") {
                                setCompressMode("structural");
                                setScanCompress(false);
                              } else if (preset === "recommended") {
                                setCompressMode("auto");
                                setScanCompress(false);
                              } else {
                                setCompressMode("scan");
                                setScanCompress(true);
                              }
                            }}
                            className={`px-4 py-2 rounded-xl text-xs font-medium border capitalize ${
                              compressionLevel === preset
                                ? "bg-red-600 text-white border-red-600"
                                : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <input
                              type="number"
                              min="10"
                              step="1"
                              value={targetSizeValue}
                              onChange={(e) => setTargetSizeValue(e.target.value)}
                              placeholder="Target size (optional)"
                              className="w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                            />
                            <select
                              value={targetUnit}
                              onChange={(e) => setTargetUnit(e.target.value as "KB" | "MB")}
                              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 shrink-0"
                            >
                              <option value="KB">KB</option>
                              <option value="MB">MB</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const baseFile = files[0];
                              if (!baseFile) return;
                              const recommendedKb = Math.max(80, Math.round((baseFile.size / 1024) * 0.45));
                              setTargetUnit("KB");
                              setTargetSizeValue(String(recommendedKb));
                              setCompressionLevel("recommended");
                              setCompressMode("auto");
                              setScanCompress(baseFile.size > 600 * 1024);
                            }}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0"
                          >
                            Recommend Auto
                          </button>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={scanCompress}
                            onChange={(e) => {
                              setScanCompress(e.target.checked);
                              setCompressMode(e.target.checked ? "scan" : "auto");
                            }}
                            className="rounded border-zinc-300 text-red-600 focus:ring-red-500"
                          />
                          <span>Scan / photo mode (re-renders pages as JPEG for heavier size reduction)</span>
                        </label>
                        {lastSizeSummary && (
                          <p className="text-[11px] font-medium text-emerald-700">{lastSizeSummary}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {activeToolId === "watermark" && (
                    <input
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      placeholder="Watermark text (live preview)"
                      className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-red-600"
                    />
                  )}

                  {activeToolId === "page-numbers" && (
                    <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                      <input
                        type="checkbox"
                        checked={showPageNumbers}
                        onChange={(e) => setShowPageNumbers(e.target.checked)}
                      />
                      Show footer page numbers in live preview
                    </label>
                  )}

                  {(activeToolId === "protect-pdf" || activeToolId === "unlock-pdf") && (
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={activeToolId === "protect-pdf" ? "Set PDF password" : "Enter PDF password"}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-red-600"
                    />
                  )}

                  {/* #3 Progress Bar */}
                  {progress > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-medium text-zinc-500">
                        <span className="capitalize">{status || "Working"}</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            ready ? "bg-emerald-600" : "bg-red-600"
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* #3 Completion Metrics Strip */}
                  {ready && jobId && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-emerald-950">
                            Ready to download
                          </div>
                          <div className="text-[11px] text-emerald-800">
                            {files.length} input file{files.length > 1 ? "s" : ""} ({formatBytes(totalBytes)})
                            {lastElapsedMs !== null ? `  ·  ${(lastElapsedMs / 1000).toFixed(1)}s` : ""}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (lastLocalOutput) {
                            downloadPdfBytes(lastLocalOutput.bytes, lastLocalOutput.filename);
                          } else if (jobId) {
                            window.open(`${API_URL}/api/jobs/${jobId}/download`, "_blank", "noopener,noreferrer");
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900 underline underline-offset-4 hover:text-emerald-700 transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>If not auto-downloaded, click here to redownload</span>
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={runJob}
                      className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition"
                    >
                      {busy ? "Processing..." : `Run ${currentTool.label}`}
                    </button>
                    {primaryPdf && (
                      <button
                        type="button"
                        onClick={() => setShowPreview((v) => !v)}
                        className="px-4 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-sm font-medium transition"
                      >
                        {showPreview ? "Hide Preview" : "Show Preview"}
                      </button>
                    )}
                  </div>

                  {error && <p className="text-sm text-red-600 font-medium">{error}</p>}
                </>
              )}
            </div>

            {!isAiTool && showPreview && files.length > 0 && (
              <div className="lg:col-span-5">
                <MergePreviewRail
                  files={files}
                  activeFileIndex={activeFileIndex}
                  onSelectFile={setActiveFileIndex}
                  onRemoveFile={(idx) => {
                    removeFile(idx);
                    setActiveFileIndex((prev) => Math.max(0, prev >= idx ? prev - 1 : prev));
                  }}
                  watermarkText={activeToolId === "watermark" ? watermarkText : ""}
                  showPageNumbers={activeToolId === "page-numbers" ? showPageNumbers : false}
                  onPagesChange={setPagePlan}
                />
              </div>
            )}
          </div>
          </div>
        </section>

        {activeToolId === "edit-pdf" && (
          <section className="rounded-3xl bg-white border border-zinc-200 p-6 space-y-3 shadow-xs">
            <h2 className="text-base font-semibold text-zinc-950">Annotation &amp; Action Stack</h2>
            <PdfEditorCanvas />
          </section>
        )}

        {/* Scannable Tool Cards with Lucide Icons */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-zinc-950">All PDF &amp; AI Tools</h2>
              <p className="text-xs text-zinc-500">33 tools in one clean local workspace.</p>
            </div>
            <input
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder="Filter tools..."
              className="w-full sm:w-64 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-red-600"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["All", ...MENUS.map((m) => m.key)] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                  categoryFilter === cat
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-white text-zinc-600 border-zinc-200 hover:text-zinc-950"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {gridTools.map((tool) => {
              const Icon = tool.icon;
              const active = tool.id === activeToolId;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => selectTool(tool, true)}
                  className={`group text-left rounded-2xl border p-5 transition flex flex-col gap-3 ${
                    active
                      ? "bg-white border-red-600 ring-2 ring-red-600/15 shadow-sm"
                      : "bg-white border-zinc-200/90 hover:border-red-500/60 hover:-translate-y-0.5 hover:shadow-md"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`h-10 w-10 rounded-xl border flex items-center justify-center ${MENU_BADGE_MAP[tool.menu]}`}>
                      <Icon className="w-5 h-5" />
                    </span>
                    {tool.popular && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                        Popular
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-950 group-hover:text-red-600 transition-colors">
                      {tool.label}
                    </div>
                    <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{tool.summary}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Original 3-Card Bento Showcase */}
        <section className="pt-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-red-600">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Docnivo Architecture</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
                Built like a studio, not a file dump
              </h2>
            </div>
            <p className="text-sm text-zinc-500 max-w-md">
              Visual page inspection, deterministic compression, and instant local job history - without leaving your flow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <button
              type="button"
              onClick={() => {
                setActiveToolId("merge");
                setOpenMenu(null);
                workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="group relative text-left rounded-3xl bg-zinc-950 text-white p-6 overflow-hidden border border-zinc-800 hover:border-red-500/60 transition-all duration-300 flex flex-col justify-between min-h-[330px]"
            >
              <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-red-600/20 blur-2xl transition-opacity group-hover:opacity-100 opacity-70" />
              <div className="relative h-40 rounded-2xl bg-zinc-900/90 border border-white/10 p-4 flex items-center justify-center overflow-hidden">
                <div className="dn-sheet-float w-28 h-32 rounded-xl bg-white text-zinc-900 shadow-xl p-3 flex flex-col justify-between border border-zinc-200">
                  <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400">
                    <span>PDF 01</span>
                    <span className="text-red-600 font-semibold">4p</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full rounded bg-zinc-200" />
                    <div className="h-1.5 w-4/5 rounded bg-zinc-200" />
                    <div className="h-1.5 w-3/5 rounded bg-red-100" />
                  </div>
                </div>
                <div className="w-28 h-32 rounded-xl bg-zinc-800/95 border border-white/15 -ml-10 mt-5 shadow-lg p-3 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-2 group-hover:-translate-y-1">
                  <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400">
                    <span>PDF 02</span>
                    <span className="text-emerald-400">+MERGE</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-5/6 rounded bg-zinc-700" />
                    <div className="h-1.5 w-2/3 rounded bg-zinc-700" />
                  </div>
                </div>
              </div>
              <div className="relative pt-6 flex items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                    <Layers className="w-3.5 h-3.5 text-red-400" />
                    <span>Visual Assembly</span>
                  </div>
                  <h3 className="text-lg font-semibold tracking-tight">Reorder &amp; stitch sheets</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Preview thumbnails in the rail, drop extra PDFs, and export a clean single deck.
                  </p>
                </div>
                <span className="h-9 w-9 shrink-0 rounded-full bg-white/10 group-hover:bg-red-600 flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-4 h-4 text-white" />
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveToolId("compress");
                setOpenMenu(null);
                workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="group relative text-left rounded-3xl bg-gradient-to-b from-[#faf6f2] to-white text-zinc-900 p-6 overflow-hidden border border-zinc-200/90 hover:border-zinc-300 shadow-xs transition-all duration-300 flex flex-col justify-between min-h-[330px]"
            >
              <div className="relative h-40 rounded-2xl bg-white border border-zinc-200/80 p-4 flex flex-col justify-between shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-zinc-500">Target Footprint</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">-64%</span>
                </div>
                <div className="space-y-2">
                  <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                    <div className="dn-bar-pulse h-full rounded-full bg-zinc-900 group-hover:bg-red-600 transition-colors" />
                  </div>
                  <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
                    <span>18.4 MB</span>
                    <span>6.6 MB</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-medium text-center">
                  <span className="py-1 rounded-md bg-zinc-100 text-zinc-600">Draft</span>
                  <span className="py-1 rounded-md bg-zinc-900 text-white">Balanced</span>
                  <span className="py-1 rounded-md bg-zinc-100 text-zinc-600">Archival</span>
                </div>
              </div>
              <div className="relative pt-6 flex items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                    <Gauge className="w-3.5 h-3.5 text-zinc-800" />
                    <span>Weight Control</span>
                  </div>
                  <h3 className="text-lg font-semibold tracking-tight text-zinc-950">Trim heavy decks</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Keep typography crisp while shrinking scans and presentations for mail or upload.
                  </p>
                </div>
                <span className="h-9 w-9 shrink-0 rounded-full border border-zinc-200 group-hover:border-zinc-900 group-hover:bg-zinc-900 group-hover:text-white flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="group relative text-left rounded-3xl bg-[#14171f] text-white p-6 overflow-hidden border border-zinc-800 hover:border-amber-400/50 transition-all duration-300 flex flex-col justify-between min-h-[330px]"
            >
              <div className="relative h-40 rounded-2xl bg-[#0c0e13] border border-white/10 p-4 font-mono text-[11px] flex flex-col justify-between">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    100% Local Engine
                  </span>
                  <span className="text-[10px] text-amber-300/90">ENGINE</span>
                </div>
                <div className="space-y-1 text-[10px] text-zinc-300">
                  <div className="text-zinc-500">$ pdf-lib + pdfjs-dist + fflate (In-Browser)</div>
                  <div>200 OK  ·  142ms  ·  SHA256 verified</div>
                </div>
                <div className="text-[10px] text-zinc-400 group-hover:text-white transition-colors">
                  Open recent runs drawer
                </div>
              </div>
              <div className="relative pt-6 flex items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300/90">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Local Engine</span>
                  </div>
                  <h3 className="text-lg font-semibold tracking-tight">Audit every run</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Track completed merges, re-download artifacts, and keep processing on your machine.
                  </p>
                </div>
                <span className="h-9 w-9 shrink-0 rounded-full bg-white/10 group-hover:bg-amber-400 group-hover:text-zinc-950 flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          </div>
        </section>

        {/* Quiet Trust Strip */}
        

      </main>
      

      
      {/* Premium Studio Footer */}
      <FaqSection />

<section data-docnivo-trust-strip className="max-w-6xl mx-auto px-4 sm:px-6 my-12">
          <div className="rounded-3xl border border-zinc-200/90 bg-gradient-to-b from-white to-zinc-50/90 p-5 sm:p-7 shadow-[0_10px_30px_-15px_rgba(15,23,42,0.12)]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 mb-5 border-b border-zinc-200/80">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-red-600">Privacy &amp; Security</p>
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900 mt-1">Built for sensitive files</h2>
              </div>
              <p className="text-xs text-zinc-500">Zero-retention architecture across local and worker pipelines</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              <div className="group relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300/80 hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 text-xs font-bold tracking-wide">SSL</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">TLS 1.3</span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900">256-bit Encrypted Transport</h3>
                <p className="text-xs leading-relaxed text-zinc-600 mt-1.5">Uploads travel over encrypted connections, while browser-native tools stay completely local.</p>
              </div>

              <div className="group relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-red-300/80 hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700 ring-1 ring-red-200/70 text-xs font-bold tracking-wide">TTL</span>
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-700">Auto-Purge</span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900">Auto-Delete After Processing</h3>
                <p className="text-xs leading-relaxed text-zinc-600 mt-1.5">Temporary worker artifacts are wiped on a strict schedule so nothing lingers on disk.</p>
              </div>

              <div className="group relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-400/80 hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white text-xs font-bold tracking-wide">0%</span>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-700">Private</span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-900">No AI Training on Your Files</h3>
                <p className="text-xs leading-relaxed text-zinc-600 mt-1.5">Your documents are never sold, indexed, shared with third parties, or used to train models.</p>
              </div>
            </div>
          </div>
        </section>
        <footer className="bg-[#111216] text-zinc-300 border-t border-zinc-800/90">
        <div className="max-w-7xl mx-auto px-6 py-16 space-y-12">
          <div className="border-b border-white/10 pb-8 mb-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="max-w-xl">
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-white">
                Engineered for verifiable document pipelines
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                No mandatory cloud lock-in - built for instant browser previews and scalable processing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300 whitespace-nowrap">
                ISO-aligned hygiene
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-zinc-200 whitespace-nowrap">
                Encrypted transport
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1.5 text-xs font-medium text-red-300 whitespace-nowrap">
                Deterministic output
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2.5">
                <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-white"><img src="/logo.png" alt="Docnivo" className="w-7 h-7 rounded-lg object-cover shrink-0" /><span>Docnivo</span></span>
                <span className="ml-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-mono text-emerald-300">
                  v1 Studio
                </span>
              </div>
              <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
                A focused PDF studio combining client-side inspection rails with zero-backend browser execution and no file uploads.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Workspace</div>
                <ul className="space-y-2.5 text-zinc-300">
                  <li><button type="button" onClick={() => { setActiveToolId("merge"); workspaceRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-white transition-colors">Merge PDF</button></li>
                  <li><button type="button" onClick={() => { setActiveToolId("split"); workspaceRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-white transition-colors">Split PDF</button></li>
                  <li><button type="button" onClick={() => { setActiveToolId("compress"); workspaceRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="hover:text-white transition-colors">Compress PDF</button></li>
                </ul>
              </div>
              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Pipelines</div>
                <ul className="space-y-2.5 text-zinc-300">
                  <li><button type="button" onClick={() => setHistoryOpen(true)} className="hover:text-white transition-colors">Recent Jobs</button></li>
                  <li><span className="text-zinc-500">OCR &amp; Conversion</span></li>
                  <li><span className="text-zinc-500">JPG to PDF</span></li>
                </ul>
              </div>
              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Governance</div>
                <ul className="space-y-2.5 text-zinc-300">
                  <li><Link href="/about" className="text-zinc-400 hover:text-white transition-colors">About Docnivo</Link></li>
                  <li><Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                  <li><Link href="/terms" className="hover:text-white transition-colors">Terms and Conditions</Link></li>
                </ul>
              
              {!isAiTool && files.length > 0 && (
                <div className="space-y-4">
                <div className="dn-output-filename flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5">
                  <label htmlFor="docnivo-output-name" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Output Filename
                  </label>
                  <input
                    id="docnivo-output-name"
                    type="text"
                    value={customOutputName}
                    onChange={(e) => setCustomOutputName(e.target.value)}
                    placeholder={`docnivo-${currentTool.id}`}
                    className="w-full sm:w-64 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 focus:border-red-400 focus:outline-none"
                  />
                </div>

              <div className="mt-4">
                <PortalAuditCard fileName={auditFileName} bytes={auditBytes} />
              </div>
              </div>
)}</div>
            </div>
          </div>

          <div className="pt-8 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3.5 py-1.5 text-zinc-300">
              <Globe className="w-3.5 h-3.5 text-zinc-400" />
              <span>English  ·  EN</span>
            </div>
            <div>&copy; 2026 Docnivo - PDF work, made simple</div>
          </div>
        </div>
      
      
    </footer>
                                <div
          data-docnivo-fab-stack
          className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 pointer-events-none"
        >

          <div className="pointer-events-auto self-end">
            <FeedbackWidget activeTool={currentTool?.id} />
          </div>
        </div>


      {/* #5 Recent Jobs Slide-Over Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/25 backdrop-blur-[1px]" onClick={() => setHistoryOpen(false)}>
          <div
            className="w-full max-w-sm h-full bg-white border-l border-zinc-200 shadow-2xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-950">Recent Jobs</h3>
                <p className="text-[11px] text-zinc-500">Stored locally in your browser</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recentJobs.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-zinc-400 px-6">
                Completed jobs will appear here for quick re-download.
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto space-y-2.5">
                {recentJobs.map((j) => (
                  <li key={j.id} className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-900">{j.toolLabel}</span>
                      <span className="text-[10px] text-zinc-400">{j.completedAt}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {j.fileCount} file{j.fileCount > 1 ? "s" : ""}  ·  {formatBytes(j.totalBytes)}  ·  {(j.elapsedMs / 1000).toFixed(1)}s
                    </div>
                    <a
                      href={`${API_URL}/api/jobs/${j.id}/download`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download again</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {recentJobs.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="w-full py-2 rounded-xl border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
              >
                Clear history
              </button>
            )}
        </div>
        </div>
      )}

      {/* #4 Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`dn-toast relative pointer-events-auto self-end z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
            toast.type === "success"
              ? "bg-white border-emerald-200 text-emerald-800"
              : toast.type === "error"
              ? "bg-white border-red-200 text-red-700"
              : "bg-zinc-950 border-zinc-800 text-white"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
      {/* Command Palette (Ctrl/Cmd + K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-zinc-950/35 backdrop-blur-[2px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-100">
              <Search className="w-4 h-4 text-zinc-400" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to any PDF or AI tool..."
                className="flex-1 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 divide-y divide-zinc-50">
              {ALL_TOOLS.filter((t) => {
                const rec = t as unknown as Record<string, unknown>;
                const hay = [t.id, rec.label, rec.name, rec.title, rec.category, rec.group, rec.description, rec.desc]
                  .filter((v): v is string => typeof v === "string")
                  .join(" ")
                  .toLowerCase();
                return hay.includes(cmdQuery.trim().toLowerCase());
              })
                .slice(0, 12)
                .map((tool) => {
                  const rec = tool as unknown as Record<string, unknown>;
                  const labelText = String(rec.label ?? rec.label ?? rec.name ?? tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setActiveToolId(tool.id);
                        setOpenMenu(null);
                        setCmdOpen(false);
                        setCmdQuery("");
                        workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left rounded-xl hover:bg-zinc-50 transition-colors"
                    >
                      <div>
                        <div className="text-sm font-medium text-zinc-900">{labelText}</div>
                        
                      </div>
                      
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}
      {/* #5 Recent Jobs Slide-Over Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/25 backdrop-blur-[1px]" onClick={() => setHistoryOpen(false)}>
          <div
            className="w-full max-w-sm h-full bg-white border-l border-zinc-200 shadow-2xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-950">Recent Jobs</h3>
                <p className="text-[11px] text-zinc-500">Stored locally in your browser</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recentJobs.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-zinc-400 px-6">
                Completed jobs will appear here for quick re-download.
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto space-y-2.5">
                {recentJobs.map((j) => (
                  <li key={j.id} className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-900">{j.toolLabel}</span>
                      <span className="text-[10px] text-zinc-400">{j.completedAt}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {j.fileCount} file{j.fileCount > 1 ? "s" : ""}  ·  {formatBytes(j.totalBytes)}  ·  {(j.elapsedMs / 1000).toFixed(1)}s
                    </div>
                    <a
                      href={`${API_URL}/api/jobs/${j.id}/download`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download again</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {recentJobs.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="w-full py-2 rounded-xl border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
              >
                Clear history
              </button>
            )}
        </div>
        </div>
      )}

      {/* #4 Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`dn-toast relative pointer-events-auto self-end z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
            toast.type === "success"
              ? "bg-white border-emerald-200 text-emerald-800"
              : toast.type === "error"
              ? "bg-white border-red-200 text-red-700"
              : "bg-zinc-950 border-zinc-800 text-white"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : toast.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
      {/* Command Palette (Ctrl/Cmd + K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-zinc-950/35 backdrop-blur-[2px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-100">
              <Search className="w-4 h-4 text-zinc-400" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to any PDF or AI tool..."
                className="flex-1 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 divide-y divide-zinc-50">
              {ALL_TOOLS.filter((t) =>
                String((t as unknown as Record<string, unknown>).label ?? t.id).toLowerCase()
                  .includes(cmdQuery.trim().toLowerCase())
              )
                .slice(0, 12)
                .map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveToolId(tool.id);
                      setOpenMenu(null);
                      setCmdOpen(false);
                      setCmdQuery("");
                      workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left rounded-xl hover:bg-zinc-50 transition-colors"
                  >
                    <div>
                      <div className="text-sm font-medium text-zinc-900">{String((tool as unknown as Record<string, unknown>).label ?? tool.id)}</div>
                      <div className="text-xs text-zinc-500">{String((tool as unknown as Record<string, unknown>).description ?? "")}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-medium text-zinc-600">
                      {String((tool as unknown as Record<string, unknown>).category ?? "")}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        
      {pageEditorModal && pdfPageCount > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-zinc-200 overflow-hidden flex flex-col max-h-[88vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  {pageEditorModal === "remove-pages" ? "Remove Pages ? Select & Save" : "Crop PDF ? Choose Pages & Margins"}
                </h3>
                <p className="text-xs text-zinc-500">
                  {pageEditorModal === "remove-pages"
                    ? "Tap ? on pages to mark for removal, then click Save Removed Pages."
                    : "Choose All Pages or specific pages, set margins (pt), then click Save Crop."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPageEditorModal(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold text-zinc-600 hover:bg-zinc-100"
              >
                ?
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {pageEditorModal === "crop-pdf" && (
                <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setDraftCropScope("all")}
                      className={`px-3 py-1.5 rounded-lg font-semibold border ${
                        draftCropScope === "all"
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-white text-zinc-700 border-zinc-300"
                      }`}
                    >
                      All Pages ({pdfPageCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftCropScope("selected")}
                      className={`px-3 py-1.5 rounded-lg font-semibold border ${
                        draftCropScope === "selected"
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-white text-zinc-700 border-zinc-300"
                      }`}
                    >
                      Selected Pages ({draftCropPages.size})
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {(["top", "bottom", "left", "right"] as const).map((side) => (
                      <label key={side} className="flex flex-col gap-1 font-medium text-zinc-700 capitalize">
                        {side} (pt)
                        <input
                          type="number"
                          min={0}
                          max={250}
                          value={draftCropMargins[side]}
                          onChange={(e) =>
                            setDraftCropMargins((prev) => ({
                              ...prev,
                              [side]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                {Array.from({ length: pdfPageCount }, (_, i) => i + 1).map((pageNum) => {
                  if (pageEditorModal === "remove-pages") {
                    const marked = draftRemovedPages.has(pageNum);
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => {
                          const next = new Set(draftRemovedPages);
                          if (next.has(pageNum)) next.delete(pageNum);
                          else next.add(pageNum);
                          setDraftRemovedPages(next);
                        }}
                        className={`relative rounded-xl border p-3 text-left transition ${
                          marked
                            ? "border-red-500 bg-red-50 text-red-700 opacity-80"
                            : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400"
                        }`}
                      >
                        <span className="absolute top-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white">
                          ?
                        </span>
                        <div className="text-xs font-bold">Page {pageNum}</div>
                        <div className="text-[10px] mt-1">{marked ? "Marked to remove" : "Keep"}</div>
                      </button>
                    );
                  }

                  const selected = draftCropScope === "all" || draftCropPages.has(pageNum);
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => {
                        setDraftCropScope("selected");
                        const next = new Set(draftCropPages);
                        if (next.has(pageNum)) next.delete(pageNum);
                        else next.add(pageNum);
                        setDraftCropPages(next);
                      }}
                      className={`rounded-xl border p-3 text-left transition ${
                        selected
                          ? "border-blue-600 bg-blue-50 text-blue-900"
                          : "border-zinc-200 bg-white text-zinc-500"
                      }`}
                    >
                      <div className="text-xs font-bold">Page {pageNum}</div>
                      <div className="text-[10px] mt-1">{selected ? "Will crop" : "Skip"}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-zinc-200 bg-zinc-50">
              {pageEditorModal === "remove-pages" ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDraftRemovedPages(new Set())}
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                  >
                    Restore All
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPageEditorModal(null)}
                      className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sorted = Array.from(draftRemovedPages).sort((a, b) => a - b);
                        setRemovedPagesSet(new Set(sorted));
                        setPageRanges(sorted.join(", "));
                        setPageEditorModal(null);
                      }}
                      className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Save Removed Pages ({draftRemovedPages.size})
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCropScope("all");
                      setDraftCropPages(new Set());
                    }}
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                  >
                    Select All Pages
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPageEditorModal(null)}
                      className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCropScope(draftCropScope);
                        setCropSelectedPages(new Set(draftCropPages));
                        setCropMarginsPt({ ...draftCropMargins });
                        setPageEditorModal(null);
                      }}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Save Crop
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

</div>
      )}

      </>
  );
}