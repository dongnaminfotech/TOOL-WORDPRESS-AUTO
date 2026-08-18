# -*- coding: utf-8 -*-
import re
from bs4 import BeautifulSoup
from typing import Optional


def clean_and_format_article_html(content_html: str) -> str:
    """
    Polishes generated HTML content:
    1. Completely removes all <hr> tags.
    2. Auto-appends color: black; to style attributes containing background-color: #f8fafc;
    """
    if not content_html:
        return ""

    # 1. Remove all <hr> tags completely
    cleaned = re.sub(r"<hr\s*/?>", "", content_html, flags=re.IGNORECASE)

    # 2. Add color: black; to background-color: #f8fafc; style attributes
    def fix_style(match):
        style_val = match.group(1)
        if (
            "background-color: #f8fafc" in style_val
            or "background:#f8fafc" in style_val
            or "background-color:#f8fafc" in style_val
            or "background: #f8fafc" in style_val
        ):
            if not re.search(r"(?<!background-)\bcolor\s*:", style_val, flags=re.IGNORECASE):
                if not style_val.endswith(";"):
                    style_val += ";"
                style_val += "color: black;"
            else:
                style_val = re.sub(r"(?<!background-)\bcolor\s*:\s*[^;]+;", "color: black;", style_val, flags=re.IGNORECASE)
        return f'style="{style_val}"'

    cleaned = re.sub(r'style=["\']([^"\']+)["\']', fix_style, cleaned)
    return cleaned


class ContentFormatter:
    @staticmethod
    def format(html_content: str, schema_json: str = None, cta_template: str = None) -> str:
        return clean_and_format_article_html(html_content)

