# -*- coding: utf-8 -*-
import re
import socket
from urllib.parse import urlparse
import httpx
from bs4 import BeautifulSoup


class SafeScraperError(Exception):
    pass


def validate_url_safety(url: str) -> str:
    """Validate that the URL is HTTP/HTTPS and not pointing to localhost or private IPs."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise SafeScraperError("URL scheme must be http or https")

    hostname = parsed.hostname
    if not hostname:
        raise SafeScraperError("Invalid hostname in URL")

    # Block localhost & loopback
    if hostname.lower() in ("localhost", "127.0.0.1", "::1", "0.0.0.0"):
        raise SafeScraperError("Blocked access to local addresses")

    # Resolve IP to block internal network access (SSRF protection)
    try:
        ip = socket.gethostbyname(hostname)
        if (
            ip.startswith("127.")
            or ip.startswith("10.")
            or ip.startswith("192.168.")
            or (ip.startswith("172.") and 16 <= int(ip.split(".")[1]) <= 31)
        ):
            raise SafeScraperError("Blocked access to internal IP address")
    except socket.gaierror:
        pass  # Will fail at HTTP fetch level if domain doesn't resolve

    return url


def scrape_url_content(url: str) -> dict:
    validate_url_safety(url)
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    }
    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            response = client.get(url, headers=headers)
            if response.status_code != 200:
                raise SafeScraperError(f"HTTP fetch failed with status code {response.status_code}")
            
            html = response.text
            soup = BeautifulSoup(html, "html.parser")

            # Extract title
            title = ""
            if soup.title and soup.title.string:
                title = soup.title.string.strip()
            elif soup.h1:
                title = soup.h1.get_text().strip()

            # Remove noise tags
            for tag in soup(["script", "style", "nav", "footer", "header", "aside", "form"]):
                tag.decompose()

            # Main content extraction
            main_element = soup.find("article") or soup.find("main") or soup.body
            paragraphs = [p.get_text().strip() for p in main_element.find_all(["p", "h2", "h3"]) if len(p.get_text().strip()) > 20]
            clean_text = "\n\n".join(paragraphs)

            return {
                "url": url,
                "title": title or "Scraped Article Content",
                "clean_text": clean_text[:10000],  # cap at 10k chars for prompt safety
            }
    except Exception as e:
        raise SafeScraperError(f"Failed to scrape URL: {str(e)}")

