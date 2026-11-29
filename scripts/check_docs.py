#!/usr/bin/env python3
"""Check that the documentation still matches the checkout (LLD 9.1, harness guide 7.1).

Each finding names the file and says how to fix it:
- a relative Markdown link (inline or reference-style) that does not resolve to a visible file or
  directory, case-sensitively, relative to its document (or to the repository root after a leading
  "/"), or that leaves the repository;
- a repository path in an AGENTS.md code span that does not exist;
- an AGENTS.md repository-map entry that does not exist, a top-level directory or `src/*` module
  missing from the map, or a subdirectory missing under a mapped parent that lists its children;
- a `make <target>` named in a document that the Makefile does not define, or a Makefile target
  that AGENTS.md does not name; only code spans that start with `make ` are read as commands;
- a decision number used twice, or a decision record that docs/decisions/README.md does not link to.

Fenced code blocks, code spans (for links), footnotes, external and protocol-relative links, queries,
heading anchors and completed plans are not checked. A fence opener is accepted at any indentation, and
fences inside blockquotes ("> ```") are not recognised, so their contents are checked as prose. A code span
may wrap across lines but stops at a blank line and at a line that starts a list item, numbered item, heading,
blockquote or table row. Only ASCII punctuation is unescaped, before the query or fragment is removed. Files
git ignores are not counted; outside a git checkout (the self-test) the filesystem is used instead.
Python 3.9 or later, standard library only; run with `python3 -I`.
"""

import os
import posixpath
import re
import subprocess
import sys
from urllib.parse import unquote

FENCE_OPENER = re.compile(r"^\s*(`{3,}(?!.*`)|~{3,})")
# A code span may wrap across lines, but not across a blank line or into a line that starts a new block: a
# list item, numbered item, heading, blockquote or table row.
NEW_BLOCK = r"\n[ \t]*(?:\n|[-*+][ \t]|\d+[.)][ \t]|#{1,6}[ \t]|>|\|)"
CODE_SPAN = re.compile(r"(?<!`)(`+)(?!`)((?:(?!" + NEW_BLOCK + r")[\s\S])+?)(?<!`)\1(?!`)")
# A backslash escapes only ASCII punctuation (CommonMark); before any other character it is literal.
ESCAPE = re.compile(r"\\([!-/:-@\[-`{-~])")
# A destination is <...> (spaces allowed) or bare, with one level of balanced parentheses.
DESTINATION = r"(?:<([^<>\n]*)>|((?:[^\s()\\]|\\.|\((?:[^\s()\\]|\\.)*\))+))"
INLINE_LINK = re.compile(r"\]\(\s*" + DESTINATION + r"(?:\s+(?:\"[^\"]*\"|'[^']*'|\([^)]*\)))?\s*\)")
# A footnote definition ([^1]: ...) is not a link reference definition.
REFERENCE_DEFINITION = re.compile(r"^ {0,3}\[(?!\^)[^\]]+\]:[ \t]*" + DESTINATION, re.MULTILINE)
MAKE_COMMAND = re.compile(r"^make ([A-Za-z0-9_.-]+)")
MAKE_TARGET = re.compile(r"^([A-Za-z0-9_-][A-Za-z0-9_.-]*)\s*:(?!=)", re.MULTILINE)
DECISION_FILE = re.compile(r"^(\d{4})-.+\.md$")
MAP_SECTION = re.compile(r"^## Repository map\s*$(.*?)(?=^## |\Z)", re.MULTILINE | re.DOTALL)
MAP_BLOCK = re.compile(r"```[a-z]*\n(.*?)```", re.DOTALL)
EXTERNAL_PREFIXES = ("http://", "https://", "mailto:", "#", "//")
SKIPPED_DIRECTORIES = {".git", "node_modules", "dist", "coverage", ".terraform"}
COMPLETED_PLANS = "docs/plans/completed/"
MODULE_PARENTS = ("src/",)
GIT_TIMEOUT_SECONDS = 30
# A map line indented this far continues the description column of the line above it.
CONTINUATION_INDENT = 8


def read(root, path):
    """Return the text of the repository file at path, decoding bytes that are not UTF-8 as U+FFFD."""
    with open(os.path.join(root, path), encoding="utf-8", errors="replace") as handle:
        return handle.read()


def without_fences(text):
    """Return text with fenced code blocks blanked, keeping line numbers, so examples are not checked. A fence
    opens with 3+ backticks or tildes at any indent and closes at a line of 3+ of the same character, at least
    as long, with no info string; an unclosed fence runs to the end."""
    lines = text.split("\n")
    fence = None
    for number, line in enumerate(lines):
        if fence is None:
            opener = FENCE_OPENER.match(line)
            fence = opener and opener.group(1)
        elif re.fullmatch(r"\s*" + re.escape(fence[0]) + "{%d,}\\s*" % len(fence), line):
            fence = ""
        if fence is not None:
            lines[number] = ""
            fence = fence or None
    return "\n".join(lines)


def code_spans(text):
    """Yield (offset, content) for every inline code span in text, which must have no fences."""
    for match in CODE_SPAN.finditer(text):
        yield match.start(2), match.group(2).replace("\n", " ").strip()


def without_code_spans(text):
    """Return text with code spans blanked to spaces, keeping offsets and newlines, so `[a](b)` in code is not
    a link."""
    return CODE_SPAN.sub(lambda match: re.sub(r"[^\n]", " ", match.group(0)), text)


def link_targets(text):
    """Yield (offset, target) for every inline link and reference definition in prose text."""
    for pattern in (INLINE_LINK, REFERENCE_DEFINITION):
        for match in pattern.finditer(text):
            yield match.start(match.lastindex), match.group(match.lastindex)  # the destination form that matched


def line_of(text, offset):
    """Return the 1-based line number of a character offset in text."""
    return text.count("\n", 0, offset) + 1


def walk_files(root):
    """Return the repository-relative paths of every file under root, skipping build and VCS directories."""
    files = set()
    for directory, subdirectories, names in os.walk(root):
        subdirectories[:] = [name for name in subdirectories if name not in SKIPPED_DIRECTORIES]
        for name in names:
            files.add(os.path.relpath(os.path.join(directory, name), root).replace(os.sep, "/"))
    return files


def visible_files(root):
    """Return the files git does not ignore when root is a git work tree's top level, else every file."""
    try:
        top = subprocess.run(["git", "-C", root, "rev-parse", "--show-toplevel"], capture_output=True,
                             check=True, text=True, timeout=GIT_TIMEOUT_SECONDS).stdout.strip()
        if os.path.realpath(top) != os.path.realpath(root):
            return walk_files(root)
        listed = subprocess.run(["git", "-C", root, "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
                                capture_output=True, check=True, text=True, timeout=GIT_TIMEOUT_SECONDS).stdout
    except (OSError, subprocess.SubprocessError):
        return walk_files(root)
    # A tracked file deleted in the working tree no longer counts as present.
    return {path for path in listed.split("\0") if path and os.path.isfile(os.path.join(root, path))}


def path_exists(path, files):
    """Return whether a repository file or directory path matches at least one visible file."""
    path = path.rstrip("/")
    return path in files or any(name.startswith(path + "/") for name in files)


def subdirectories(parent, files):
    """Return the names of the directories directly under parent (ending in "/") among files."""
    return {name[len(parent):].split("/")[0] for name in files
            if name.startswith(parent) and "/" in name[len(parent):]}


def resolve(document, target):
    """Return the repository-relative path a link target in document names ("/" is the root), with backslash
    escapes undone first (so an escaped "#" still starts the fragment, as in CommonMark), then without its
    query or fragment and with percent-encoding undone."""
    target = unquote(re.split(r"[?#]", ESCAPE.sub(r"\1", target))[0])
    base = "" if target.startswith("/") else posixpath.dirname(document)
    return posixpath.normpath(posixpath.join(base, target.lstrip("/")))


def link_findings(root, path, files):
    """Return a finding for every relative link in the Markdown file at path that does not resolve."""
    text = without_code_spans(without_fences(read(root, path)))
    findings = []
    for offset, target in link_targets(text):
        if target.startswith(EXTERNAL_PREFIXES) or not target:
            continue
        resolved = resolve(path, target)
        where = f"{path}:{line_of(text, offset)}: link target {target}"
        if resolved == ".." or resolved.startswith("../"):
            findings.append(f"{where} leaves the repository. Link to the external copy by URL instead.")
        elif resolved != "." and not path_exists(resolved, files):
            findings.append(f"{where} does not exist. "
                            "Point the link at an existing file, relative to this document, or remove it.")
    return findings


def map_entries(text):
    """Return (parent, entry) pairs from the AGENTS.md repository map; parent is None for top-level entries.

    An entry line starts with its paths (comma-separated) and a description after two or more spaces; a line
    indented by two spaces lists a child of the last top-level directory.
    """
    section = MAP_SECTION.search(text)
    block = section and MAP_BLOCK.search(section.group(1))
    entries = []
    parent = None
    for line in (block.group(1).splitlines() if block else []):
        if not line.strip() or len(line) - len(line.lstrip()) >= CONTINUATION_INDENT:
            continue
        names = [name.strip() for name in re.split(r"\s{2,}", line.strip())[0].split(",")]
        if line.startswith(" "):
            entries += [(parent, name) for name in names if parent]
        else:
            parent = names[-1] if names[-1].endswith("/") else None
            entries += [(None, name) for name in names]
    return entries


def agents_findings(root, files):
    """Return problems with the backticked paths and the repository map in AGENTS.md."""
    if "AGENTS.md" not in files:
        return ["AGENTS.md is missing. Restore it; it is the entry point the documentation check reads."]
    text = without_fences(read(root, "AGENTS.md"))
    top_level = {name.split("/")[0] for name in files if "/" in name}
    findings = []
    tokens = {content for _, content in code_spans(text) if "/" in content and not re.search(r"\s", content)}
    for token in sorted(tokens):
        placeholder = any(character in token for character in "<>{}")
        if not placeholder and token.split("/")[0] in top_level and not path_exists(token, files):
            findings.append(f"AGENTS.md: `{token}` does not exist. Name an existing path, or restore the path.")

    entries = map_entries(read(root, "AGENTS.md"))
    listed = {}
    for parent, entry in entries:
        path = (parent or "") + entry
        listed.setdefault(parent, set()).add(entry.split("/")[0])
        if not path_exists(path, files):
            findings.append(f"AGENTS.md repository map: `{path}` does not exist. Remove or rename it in the map.")
    required = {directory + "/": None for directory in top_level}
    for parent in set(MODULE_PARENTS) | {parent for parent in listed if parent}:
        required.update({parent + directory + "/": parent for directory in subdirectories(parent, files)})
    for path, parent in sorted(required.items()):
        if path[len(parent or ""):].split("/")[0] not in listed.get(parent, set()):
            findings.append(f"AGENTS.md repository map: `{path}` exists but is not listed. "
                            "Add it to the map with a one-line description.")
    return findings


def make_commands(text):
    """Yield (offset, target) for every code span in fence-free text that starts with `make <target>`."""
    for offset, content in code_spans(text):
        command = MAKE_COMMAND.match(content)
        if command:
            yield offset, command.group(1)


def make_findings(root, files, markdown):
    """Return documents naming a `make` target the Makefile lacks, and Makefile targets AGENTS.md omits."""
    if "Makefile" not in files:
        return ["Makefile is missing. Restore it; every `make <target>` in the documents needs it."]
    targets = set(MAKE_TARGET.findall(read(root, "Makefile")))
    findings = []
    for path in markdown:
        if path.startswith(COMPLETED_PLANS):
            continue
        text = without_fences(read(root, path))
        for offset, target in make_commands(text):
            if target not in targets:
                findings.append(f"{path}:{line_of(text, offset)}: `make {target}` is not a Makefile "
                                "target. Fix the command, or add the target and list it in AGENTS.md.")
    agents = without_fences(read(root, "AGENTS.md")) if "AGENTS.md" in markdown else ""
    named = {target for _, target in make_commands(agents)}
    for target in sorted(targets - named):
        findings.append(f"Makefile: target `{target}` is not named in AGENTS.md. "
                        "Add `make " + target + "` to the AGENTS.md command contract.")
    return findings


def decision_findings(root, files):
    """Return duplicate decision numbers and decision records missing from the decisions index."""
    records = sorted(name.split("/")[-1] for name in files
                     if name.startswith("docs/decisions/") and DECISION_FILE.match(name.split("/")[-1]))
    index = "docs/decisions/README.md"
    text = without_code_spans(without_fences(read(root, index))) if index in files else ""
    linked = {resolve(index, target) for _, target in link_targets(text)}
    findings = []
    numbers = {}
    for name in records:
        numbers.setdefault(name[:4], []).append(name)
        if "docs/decisions/" + name not in linked:
            findings.append(f"docs/decisions/{name} is not listed in docs/decisions/README.md. "
                            f"Add a line: - [{name[:4]} — Title]({name})")
    for number, names in sorted(numbers.items()):
        if len(names) > 1:
            findings.append(f"docs/decisions: number {number} is used by {', '.join(names)}. "
                            "Give the newer record the next free number and update its links.")
    return findings


def find_problems(root):
    """Return every documentation finding for the repository at root, each with its fix."""
    files = visible_files(root)
    markdown = sorted(name for name in files if name.endswith(".md"))
    findings = [finding for path in markdown for finding in link_findings(root, path, files)]
    return findings + agents_findings(root, files) + make_findings(root, files, markdown) + decision_findings(root, files)


def main(argv):
    """Print every finding for the repository at argv[0] (default ".") and return 1 if any, else 0."""
    root = argv[0] if argv else "."
    findings = find_problems(root)
    for finding in findings:
        print(finding)
    if findings:
        print(f"check-docs: {len(findings)} problem(s) found.", file=sys.stderr)
        return 1
    print("check-docs: links, AGENTS.md paths and map, make targets and decision records match the checkout.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
