from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parent.parent

package = json.loads(
    (ROOT / "package.json").read_text(encoding="utf-8")
)

VERSION = package["version"]
PACKAGE = package["name"]

REPO = "https://github.com/WebForgeDigital/widget-sdk"
RAW = "https://raw.githubusercontent.com/WebForgeDigital/widget-sdk/main"
WEBSITE = "https://webforge.am"

sections = {
    "Getting started": [
        ("Main README", "README.md", "Product overview and quick start."),
        ("Documentation index", "docs/README.md", "Complete documentation navigation."),
        ("Getting started", "docs/getting-started.md", "Integration requirements and first steps."),
        ("Installation", "docs/installation.md", "npm, ESM, CommonJS and TypeScript."),
        ("Quick start", "docs/quick-start.md", "Host and widget integration example."),
    ],
    "API reference": [
        ("Public API", "docs/api-reference.md", "Public exports, methods and types."),
        ("Configuration", "docs/configuration.md", "Widget options, defaults and validation."),
        ("Widget bridge", "docs/widget-bridge.md", "Iframe communication and callbacks."),
        ("Events", "docs/events.md", "Event subscriptions and payloads."),
        ("Lifecycle", "docs/lifecycle.md", "Mounting, updating, destruction and recovery."),
        ("Error handling", "docs/error-handling.md", "Structured errors and failure handling."),
    ],
    "Integration guides": [
        ("Automatic resizing", "docs/auto-resize.md", "Content-driven iframe resizing."),
        ("Theme and localization", "docs/theme-and-localization.md", "Theme, locale and direction synchronization."),
        ("Self-hosting", "docs/self-hosting.md", "Independent deployment and framing policies."),
        ("Security model", "docs/security.md", "Security controls and integration responsibilities."),
        ("Architecture", "docs/architecture/overview.md", "Design principles and SDK architecture."),
    ],
    "Examples": [
        ("Example applications", "examples/README.md", "Local demonstration applications."),
        ("Business calculator", "docs/examples/business-calculator.md", "Business calculator integration contract."),
    ],
    "Reference": [
        ("Browser compatibility", "docs/browser-compatibility.md", "Verified browser profiles and limitations."),
        ("Troubleshooting", "docs/troubleshooting.md", "Integration diagnostics."),
        ("FAQ", "docs/faq.md", "Frequently asked questions."),
        ("License", "LICENSE", "MIT software license."),
        ("Citation metadata", "CITATION.cff", "Software authorship and citation."),
    ],
}

optional = [
    ("Code of conduct", "CODE_OF_CONDUCT.md", "Community participation policy."),
    ("Changelog", "CHANGELOG.md", "Release history."),
    ("Contributing", "CONTRIBUTING.md", "Contribution guidelines."),
    ("Security policy", "SECURITY.md", "Vulnerability reporting policy."),
    ("Support", "SUPPORT.md", "Support channels."),
]

for item in optional:
    if (ROOT / item[1]).is_file():
        sections["Reference"].append(item)

for entries in sections.values():
    for title, path, description in entries:
        if not (ROOT / path).is_file():
            raise SystemExit(f"Missing source document: {path}")

header = f"""# WebForge Widget SDK

> Open-source, framework-agnostic TypeScript SDK for embedding and managing self-hosted cross-origin iframe widgets with zero runtime dependencies.

- Version: {VERSION}
- npm package identifier: {PACKAGE}
- Creator: Kirill Bereznev
- Organization: WebForge Digital
- Official website: {WEBSITE}
- Source repository: {REPO}
- License: MIT

WebForge Widget SDK provides a host-side widget controller and a widget-side communication bridge.

Core capabilities include lifecycle management, validated cross-origin messaging, configuration updates, automatic iframe resizing, independent widget instances, theme synchronization, locale synchronization and structured errors.

The SDK requires a compatible widget application on a separate trusted origin. It does not embed arbitrary websites without integration.

It is developer infrastructure, not a hosted widget marketplace, visual widget builder, authentication service or payment platform.

Refer to the documentation for current installation instructions, release status, browser compatibility and security limitations.
"""

index = [header.strip()]

for section, entries in sections.items():
    index.append(f"\n## {section}\n")

    for title, path, description in entries:
        index.append(
            f"- [{title}]({RAW}/{path}): {description}"
        )

index.append(
    f"\n## Full documentation\n\n"
    f"- [Complete documentation]({RAW}/llms-full.txt): "
    "Consolidated technical reference."
)

index.append(
    f"\n## Project links\n\n"
    f"- [WebForge Digital]({WEBSITE}): Official company website.\n"
    f"- [GitHub repository]({REPO}): Source code and documentation.\n"
    f"- [Issue tracker]({REPO}/issues): Bug reports and feature requests.\n"
    f"- [GitHub organization](https://github.com/WebForgeDigital): "
    "WebForge Digital open-source projects."
)

(ROOT / "llms.txt").write_text(
    "\n".join(index).strip() + "\n",
    encoding="utf-8",
)

def absolute_links(text, source):
    def replace(match):
        label, target = match.groups()

        if target.startswith(
            ("https://", "http://", "mailto:", "#")
        ):
            return match.group(0)

        path, separator, anchor = target.partition("#")

        if not path:
            return match.group(0)

        resolved = (source.parent / path).resolve()

        try:
            relative = resolved.relative_to(ROOT)
        except ValueError:
            return match.group(0)

        generated_files = {
            ROOT / "llms.txt",
            ROOT / "llms-full.txt",
        }

        if not resolved.exists() and resolved not in generated_files:
            return match.group(0)

        suffix = f"#{anchor}" if separator else ""

        return f"[{label}]({RAW}/{relative.as_posix()}{suffix})"

    return re.sub(
        r"\[([^\]\n]+)\]\(([^)\s]+)\)",
        replace,
        text,
    )

full = [
    header.strip(),
    "\nThis file is generated from the repository documentation.",
    "The individual source documents remain authoritative.",
]

seen = set()

for section, entries in sections.items():
    for title, path, description in entries:
        if path in seen:
            continue

        seen.add(path)

        source = ROOT / path

        content = source.read_text(encoding="utf-8").strip()

        if source.suffix == ".md":
            content = absolute_links(content, source)

        full.extend([
            "\n---\n",
            f"## Source document: {path}",
            f"Source: {RAW}/{path}\n",
            content,
        ])

(ROOT / "llms-full.txt").write_text(
    "\n\n".join(full).strip() + "\n",
    encoding="utf-8",
)

print(f"SDK version: {VERSION}")
print(f"Source documents: {len(seen)}")

for name in ("llms.txt", "llms-full.txt"):
    path = ROOT / name
    content = path.read_text(encoding="utf-8")

    print(
        f"{name}: "
        f"{len(content.splitlines())} lines, "
        f"{path.stat().st_size:,} bytes"
    )
