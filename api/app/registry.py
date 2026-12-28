from dataclasses import dataclass

@dataclass(frozen=True)
class ToolSpec:
    slug: str
    name: str
    category: str
    accepted_types: tuple[str, ...]
    max_file_mb: int
    max_pages: int

TOOL_REGISTRY: dict[str, ToolSpec] = {
    "merge": ToolSpec("merge", "Merge PDF", "Organize", ("application/pdf",), 50, 500),
    "split": ToolSpec("split", "Split PDF", "Organize", ("application/pdf",), 50, 500),
    "remove-pages": ToolSpec("remove-pages", "Remove Pages", "Organize", ("application/pdf",), 50, 500),
    "extract-pages": ToolSpec("extract-pages", "Extract Pages", "Organize", ("application/pdf",), 50, 500),
    "organize": ToolSpec("organize", "Organize PDF", "Organize", ("application/pdf",), 50, 500),
    "rotate": ToolSpec("rotate", "Rotate PDF", "Organize", ("application/pdf",), 50, 500),
    "scan-to-pdf": ToolSpec("scan-to-pdf", "Scan to PDF", "Organize", ("image/jpeg", "image/png", "image/webp"), 25, 100),
    "compress": ToolSpec("compress", "Compress PDF", "Optimize", ("application/pdf",), 50, 500),
    "repair-pdf": ToolSpec("repair-pdf", "Repair PDF", "Optimize", ("application/pdf",), 50, 500),
    "ocr-pdf": ToolSpec("ocr-pdf", "OCR PDF", "Optimize", ("application/pdf",), 50, 300),
    "jpg-to-pdf": ToolSpec("jpg-to-pdf", "JPG to PDF", "Convert to PDF", ("image/jpeg", "image/png"), 25, 100),
    "word-to-pdf": ToolSpec("word-to-pdf", "Word to PDF", "Convert to PDF", ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"), 25, 200),
    "powerpoint-to-pdf": ToolSpec("powerpoint-to-pdf", "PowerPoint to PDF", "Convert to PDF", ("application/vnd.openxmlformats-officedocument.presentationml.presentation",), 50, 200),
    "excel-to-pdf": ToolSpec("excel-to-pdf", "Excel to PDF", "Convert to PDF", ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",), 25, 200),
    "html-to-pdf": ToolSpec("html-to-pdf", "HTML to PDF", "Convert to PDF", ("text/html", "application/xhtml+xml"), 10, 100),
    "pdf-to-jpg": ToolSpec("pdf-to-jpg", "PDF to JPG", "Convert from PDF", ("application/pdf",), 50, 300),
    "pdf-to-word": ToolSpec("pdf-to-word", "PDF to Word", "Convert from PDF", ("application/pdf",), 50, 200),
    "pdf-to-excel": ToolSpec("pdf-to-excel", "PDF to Excel", "Convert from PDF", ("application/pdf",), 50, 200),
    "pdf-to-powerpoint": ToolSpec("pdf-to-powerpoint", "PDF to PowerPoint", "Convert from PDF", ("application/pdf",), 50, 200),
    "pdf-to-pdfa": ToolSpec("pdf-to-pdfa", "PDF to PDF/A", "Convert from PDF", ("application/pdf",), 50, 500),
    "page-numbers": ToolSpec("page-numbers", "Page Numbers", "Edit", ("application/pdf",), 50, 500),
    "watermark": ToolSpec("watermark", "Watermark", "Edit", ("application/pdf",), 50, 500),
    "crop": ToolSpec("crop", "Crop PDF", "Edit", ("application/pdf",), 50, 500),
    "edit-pdf": ToolSpec("edit-pdf", "Edit PDF", "Edit", ("application/pdf",), 50, 500),
    "forms": ToolSpec("forms", "PDF Forms", "Edit", ("application/pdf",), 50, 500),
    "unlock": ToolSpec("unlock", "Unlock PDF", "Security", ("application/pdf",), 50, 500),
    "protect": ToolSpec("protect", "Protect PDF", "Security", ("application/pdf",), 50, 500),
    "sign": ToolSpec("sign", "Sign PDF", "Security", ("application/pdf",), 50, 500),
    "redact": ToolSpec("redact", "Redact PDF", "Security", ("application/pdf",), 50, 500),
    "compare": ToolSpec("compare", "Compare PDF", "Security", ("application/pdf",), 50, 500),
    "ai-summarize": ToolSpec("ai-summarize", "AI Summarize", "AI", ("application/pdf",), 25, 100),
    "ai-translate": ToolSpec("ai-translate", "AI Translate", "AI", ("application/pdf",), 25, 100),
    "pdf-to-markdown": ToolSpec("pdf-to-markdown", "PDF to Markdown", "AI", ("application/pdf",), 25, 150),
}

# Frontend slug aliases
_ALIASES = {
    "organize-pdf": "organize",
    "ppt-to-pdf": "powerpoint-to-pdf",
    "pdf-to-ppt": "pdf-to-powerpoint",
    "crop-pdf": "crop",
    "pdf-forms": "forms",
    "unlock-pdf": "unlock",
    "protect-pdf": "protect",
    "sign-pdf": "sign",
    "redact-pdf": "redact",
    "compare-pdf": "compare",
    "ai-markdown": "pdf-to-markdown",
    "png-to-pdf": "jpg-to-pdf",
    "pdf-to-png": "pdf-to-jpg",
    "pdf-to-html": "pdf-to-markdown",
}
for _alias, _target in _ALIASES.items():
    if _target in TOOL_REGISTRY and _alias not in TOOL_REGISTRY:
        TOOL_REGISTRY[_alias] = TOOL_REGISTRY[_target]
