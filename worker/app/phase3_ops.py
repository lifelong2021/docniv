import ipaddress
import os
import shutil
import socket
import subprocess
import tempfile
from typing import Iterable, Tuple
from urllib.parse import urlparse

BLOCKED_HOSTS = {"localhost", "metadata.google.internal", "metadata.goog"}

def is_blocked_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )

def validate_public_url(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only http and https URLs are allowed.")
    host = (parsed.hostname or "").lower().strip(".")
    if not host or host in BLOCKED_HOSTS:
        raise ValueError("Internal or blocked URL host refused.")
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror as exc:
        raise ValueError("Unable to resolve host.") from exc
    for info in infos:
        addr = info[4][0].split("%")[0]
        if is_blocked_ip(addr):
            raise ValueError("Private, loopback, or metadata IP refused.")
    return url

def jpg_to_pdf_bytes(
    image_paths: Iterable[str],
    page_size: str = "A4",
    margin_pt: float = 18.0,
    landscape: bool = False,
) -> bytes:
    import img2pdf

    sizes = {
        "A4": (img2pdf.mm_to_pt(210), img2pdf.mm_to_pt(297)),
        "LETTER": (img2pdf.in_to_pt(8.5), img2pdf.in_to_pt(11.0)),
    }
    w, h = sizes.get(page_size.upper(), sizes["A4"])
    if landscape:
        w, h = h, w
    usable_w = max(72.0, w - 2 * margin_pt)
    usable_h = max(72.0, h - 2 * margin_pt)
    layout_fun = img2pdf.get_layout_fun((usable_w, usable_h))
    return img2pdf.convert(list(image_paths), layout_fun=layout_fun)

def libreoffice_to_pdf(input_path: str, output_dir: str, timeout_sec: int = 90) -> str:
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        raise RuntimeError("LibreOffice (soffice) not found in PATH.")
    os.makedirs(output_dir, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="lo_profile_") as profile_dir:
        profile_uri = "file:///" + profile_dir.replace("\\", "/").lstrip("/")
        cmd = [
            soffice,
            f"-env:UserInstallation={profile_uri}",
            "--headless",
            "--norestore",
            "--nofirststartwizard",
            "--invisible",
            "--convert-to",
            "pdf",
            "--outdir",
            output_dir,
            input_path,
        ]
        env = os.environ.copy()
        env["SAL_DISABLE_OPENCL"] = "1"
        subprocess.run(cmd, check=True, timeout=timeout_sec, env=env)
    base = os.path.splitext(os.path.basename(input_path))[0]
    out_pdf = os.path.join(output_dir, f"{base}.pdf")
    if not os.path.exists(out_pdf):
        raise RuntimeError("LibreOffice did not produce a PDF.")
    return out_pdf

def html_url_to_pdf_bytes(url: str, timeout_ms: int = 20000) -> bytes:
    safe_url = validate_public_url(url)
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            context = browser.new_context()
            page = context.new_page()

            def handle_route(route):
                req_url = route.request.url
                parsed = urlparse(req_url)
                if parsed.scheme not in ("http", "https"):
                    return route.abort()
                try:
                    validate_public_url(req_url)
                except ValueError:
                    return route.abort()
                return route.continue_()

            page.route("**/*", handle_route)
            resp = page.goto(safe_url, wait_until="networkidle", timeout=timeout_ms)
            if resp:
                validate_public_url(resp.url)
            return page.pdf(format="A4", print_background=True)
        finally:
            browser.close()
