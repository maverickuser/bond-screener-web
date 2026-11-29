#!/usr/bin/env python3
"""U-WEB-19: self-test of check_docs.py. Each check gets a planted bad fixture and must report it with
its fix-it message; a clean tree passes. Standard library only; runs under `python3 -I`, so the module
under test is loaded by path rather than from sys.path."""

import contextlib
import importlib.util
import io
import os
import shutil
import subprocess
import tempfile
import unittest

SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "check_docs.py")
SPEC = importlib.util.spec_from_file_location("check_docs", SCRIPT)
check_docs = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(check_docs)

CLEAN_AGENTS = """# Agent instructions

Read `docs/README.md`, `docs/decisions/` and `src/app/main.ts`. Branch `docs/<slug>`; build output goes to `dist/`.

## Repository map

```text
AGENTS.md, Makefile       entry point and command contract
docs/                     documents
src/
  app/                    wiring
                          (a description continuation line)
```

## Commands

`make check` runs `make lint`; `make check-docs` is a stub.
"""

CLEAN_MAKEFILE = """BIN := node_modules/.bin
.PHONY: lint check check-docs
lint:
\t$(BIN)/eslint .
check: lint
check-docs:
\t@echo "make check-docs arrives in W3" >&2
\t@exit 1
"""

CLEAN_FILES = {
    "AGENTS.md": CLEAN_AGENTS,
    "Makefile": CLEAN_MAKEFILE,
    "src/app/main.ts": "export {};\n",
    "docs/README.md": "See [the record](decisions/0001-a.md#context), [x](https://example.com), [y](#top).\n"
                      "Run `make check`.\n\n```markdown\n[example](missing.md) and `make example`\n```\n\n"
                      "[ref]: decisions/README.md\n",
    "docs/decisions/README.md": "- [0001 — A](0001-a.md)\n",
    "docs/decisions/0001-a.md": "# 0001 — A\n",
}


class CheckDocsTest(unittest.TestCase):
    """Tests run in a temporary directory that is not a git checkout, unless a test runs git init."""

    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="check-docs-")
        self.addCleanup(shutil.rmtree, self.root, True)
        for name, text in CLEAN_FILES.items():
            self.write(name, text)

    def write(self, name, text):
        path = os.path.join(self.root, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)

    def replace(self, name, old, new):
        with open(os.path.join(self.root, name), encoding="utf-8") as handle:
            text = handle.read()
        self.assertIn(old, text)
        self.write(name, text.replace(old, new))

    def problems(self):
        return check_docs.find_problems(self.root)

    def assert_only(self, *expected):
        """Assert that the findings are exactly the expected ones, given as substrings in order."""
        found = self.problems()
        self.assertEqual(len(found), len(expected), found)
        for finding, text in zip(found, expected):
            self.assertIn(text, finding)

    def test_a_clean_tree_passes(self):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(check_docs.main([self.root]), 0)
        self.assertIn("match the checkout", output.getvalue())

    def test_a_broken_relative_link_is_reported_with_its_line(self):
        self.write("docs/guide.md", "Intro.\n\nSee [gone](specs/gone.md \"A title\").\n")
        self.assert_only("docs/guide.md:3: link target specs/gone.md does not exist. Point the link at an existing file")

    def test_a_broken_reference_link_is_reported(self):
        self.write("docs/guide.md", "[a][r]\n\n[r]: ../missing.md\n")
        self.assert_only("docs/guide.md:3: link target ../missing.md does not exist.")

    def test_a_backticked_agents_path_that_does_not_exist_is_reported(self):
        self.replace("AGENTS.md", "`src/app/main.ts`", "`src/state/url.ts`")
        self.assert_only("AGENTS.md: `src/state/url.ts` does not exist. Name an existing path, or restore the path.")

    def test_a_map_entry_that_is_gone_is_reported(self):
        self.replace("AGENTS.md", "  app/  ", "  api/  ")
        self.assert_only("AGENTS.md repository map: `src/api/` does not exist. Remove or rename it in the map.",
                         "AGENTS.md repository map: `src/app/` exists but is not listed. Add it to the map")

    def test_a_top_level_directory_missing_from_the_map_is_reported(self):
        self.write("scripts/check.py", "")
        self.assert_only("AGENTS.md repository map: `scripts/` exists but is not listed. Add it to the map")

    def test_a_src_module_missing_from_the_map_is_reported(self):
        self.write("src/domain/format.ts", "export {};\n")
        self.assert_only("AGENTS.md repository map: `src/domain/` exists but is not listed.")

    def test_a_src_module_is_required_even_when_the_map_lists_no_children_of_src(self):
        self.replace("AGENTS.md", "  app/                    wiring\n", "")
        self.assert_only("AGENTS.md repository map: `src/app/` exists but is not listed.")

    def test_a_make_target_the_makefile_lacks_is_reported_with_its_line(self):
        self.write("docs/plans/active/plan.md", "Run `make lint`, then\n`make check-everything`.\n")
        self.assert_only("docs/plans/active/plan.md:2: `make check-everything` is not a Makefile target. "
                         "Fix the command, or add the target and list it in AGENTS.md.")

    def test_completed_plans_are_history_and_are_not_checked(self):
        self.write("docs/plans/completed/old.md", "Ran `make retired-target`.\n")
        self.assert_only()

    def test_a_makefile_target_missing_from_agents_is_reported(self):
        self.replace("Makefile", "check: lint\n", "check: lint\nbuild:\n\t$(BIN)/vite build\n")
        self.assert_only("Makefile: target `build` is not named in AGENTS.md. Add `make build` to the AGENTS.md")

    def test_a_decision_record_missing_from_the_index_is_reported(self):
        self.write("docs/decisions/0002-b.md", "# 0002 — B\n")
        self.assert_only("docs/decisions/0002-b.md is not listed in docs/decisions/README.md. "
                         "Add a line: - [0002 — Title](0002-b.md)")

    def test_a_decision_number_used_twice_is_reported(self):
        self.write("docs/decisions/0001-b.md", "# 0001 — B\n")
        self.replace("docs/decisions/README.md", "\n", "\n- [0001 — B](0001-b.md)\n")
        self.assert_only("docs/decisions: number 0001 is used by 0001-a.md, 0001-b.md. Give the newer record the next")

    def test_a_missing_agents_file_is_reported(self):
        os.remove(os.path.join(self.root, "AGENTS.md"))
        self.assert_only("AGENTS.md is missing. Restore it", "Makefile: target `check` is not named in AGENTS.md",
                         "Makefile: target `check-docs` is not named", "Makefile: target `lint` is not named")

    def test_a_missing_makefile_is_reported(self):
        os.remove(os.path.join(self.root, "Makefile"))
        self.assert_only("AGENTS.md repository map: `Makefile` does not exist.", "Makefile is missing. Restore it")

    def test_main_prints_each_finding_and_exits_1(self):
        self.write("docs/guide.md", "[gone](gone.md)\n")
        output = io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(check_docs.main([self.root]), 1)
        self.assertIn("docs/guide.md:1: link target gone.md does not exist.", output.getvalue())

    def test_every_finding_says_how_to_fix_it(self):
        self.write("docs/guide.md", "[gone](gone.md) `make nope`\n")
        self.replace("AGENTS.md", "`src/app/main.ts`", "`src/gone.ts`")
        self.write("scripts/check.py", "")
        self.write("docs/decisions/0002-b.md", "# 0002\n")
        found = self.problems()
        self.assertEqual(len(found), 5, found)
        for finding in found:
            self.assertRegex(finding, r"\. (Point|Name|Add|Fix|Remove|Give|Restore) ")

    def test_a_four_backtick_fence_holding_a_three_backtick_line_hides_its_contents(self):
        self.write("docs/guide.md", "````markdown\n```\n[gone](gone.md) `make nope`\n```\n````\n[late](late.md)\n")
        self.assert_only("docs/guide.md:6: link target late.md does not exist.")

    def test_an_indented_fence_and_a_closer_with_an_info_string_do_not_end_early(self):
        self.write("docs/guide.md", "- item\n\n      ~~~\n      [gone](gone.md)\n      ~~~ text\n      ~~~~\n[late](late.md)\n")
        self.assert_only("docs/guide.md:7: link target late.md does not exist.")

    def test_an_unclosed_fence_runs_to_the_end_of_the_document(self):
        self.write("docs/guide.md", "```\n[gone](gone.md)\n")
        self.assert_only()

    def test_a_footnote_is_not_a_reference_definition(self):
        self.write("docs/guide.md", "Text.[^1]\n\n[^1]: gone/not-a-link.md explains it.\n")
        self.assert_only()

    def test_a_link_inside_a_code_span_is_not_checked(self):
        self.write("docs/guide.md", "Write `[a](gone.md)` or ``[b](gone.md)``.\n")
        self.assert_only()

    def test_angle_destinations_escapes_and_balanced_parentheses_resolve(self):
        self.write("docs/a b.md", "")
        self.write("docs/a(b).md", "")
        self.write("docs/guide.md", "[x](<a b.md>) [y](a%20b.md 'title') [z](a(b).md) [w](<a c.md>)\n"
                                    "[v](a\\(b\\).md) [u](a(c).md)\n")
        self.assert_only("docs/guide.md:1: link target a c.md does not exist.",
                         "docs/guide.md:2: link target a(c).md does not exist.")

    def test_queries_are_stripped_and_protocol_relative_links_are_external(self):
        self.write("docs/guide.md", "[q](decisions/0001-a.md?plain=1#context) [p](//example.com/gone.md)\n"
                                    "[bad](gone.md?plain=1)\n")
        self.assert_only("docs/guide.md:2: link target gone.md?plain=1 does not exist.")

    def test_a_code_span_wrapping_across_lines_is_paired_correctly(self):
        self.write("docs/guide.md", "A `code\nspan` then [gone](gone.md) and `x`.\n\n"
                                    "`a\n \t\nb [late](late.md)\nRun `make\nnope`.\n")
        self.assert_only("docs/guide.md:2: link target gone.md does not exist.",
                         "docs/guide.md:6: link target late.md does not exist.",
                         "docs/guide.md:7: `make nope` is not a Makefile target.")

    def test_a_code_span_does_not_wrap_into_a_list_item(self):
        self.write("docs/guide.md", "Text with `one\n- item [gone](gone.md) and `x`.\n")
        self.assert_only("docs/guide.md:2: link target gone.md does not exist.")

    def test_a_code_span_does_not_wrap_into_a_numbered_item(self):
        self.write("docs/guide.md", "Text with `one\n1. item [gone](gone.md) and `x`.\n")
        self.assert_only("docs/guide.md:2: link target gone.md does not exist.")

    def test_a_code_span_does_not_wrap_into_a_heading(self):
        self.write("docs/guide.md", "`one\n# Head [gone](gone.md) `x`\n")
        self.assert_only("docs/guide.md:2: link target gone.md does not exist.")

    def test_a_code_span_does_not_wrap_into_a_blockquote(self):
        self.write("docs/guide.md", "`one\n> [gone](gone.md) `x`\n")
        self.assert_only("docs/guide.md:2: link target gone.md does not exist.")

    def test_a_code_span_does_not_wrap_into_a_table_row(self):
        self.write("docs/guide.md", "| a | b |\n|---|---|\n| `x | y |\n| [gone](gone.md) | `z` |\n")
        self.assert_only("docs/guide.md:4: link target gone.md does not exist.")

    def test_only_ascii_punctuation_is_unescaped_before_the_fragment_is_removed(self):
        self.write("docs/a", "")
        self.write("docs/a\\b.md", "")
        self.write("docs/c#d.md", "")
        self.write("docs/guide.md", "[x](a\\#b.md) [y](a\\b.md) [z](c\\#d.md)\n")
        self.assert_only("docs/guide.md:1: link target c\\#d.md does not exist.")

    def test_a_tilde_line_does_not_close_a_backtick_fence(self):
        self.write("docs/guide.md", "```\n~~~\n[gone](gone.md)\n```\n[late](late.md)\n")
        self.assert_only("docs/guide.md:5: link target late.md does not exist.")

    def test_a_leading_slash_is_the_repository_root(self):
        self.write("docs/guide.md", "[root](/src/app/main.ts) [dir](/docs/decisions/) [bad](/docs/gone.md)\n")
        self.assert_only("docs/guide.md:1: link target /docs/gone.md does not exist.")

    def test_a_link_leaving_the_repository_is_reported(self):
        self.write("docs/guide.md", "[out](../../outside.md)\n")
        self.assert_only("docs/guide.md:1: link target ../../outside.md leaves the repository. Link to the external")

    def test_links_resolve_case_sensitively_against_visible_files(self):
        self.write("docs/guide.md", "[a](decisions/0001-A.md)\n")
        self.assert_only("docs/guide.md:1: link target decisions/0001-A.md does not exist.")

    def test_the_decision_index_counts_dot_relative_links_but_not_fenced_or_code_mentions(self):
        self.write("docs/decisions/0002-b.md", "# 0002\n")
        self.write("docs/decisions/0003-c.md", "# 0003\n")
        self.write("docs/decisions/README.md", "- [0001](./0001-a.md#context)\n- `[0003](0003-c.md)`\n"
                                               "\n```markdown\n- [0002](0002-b.md)\n```\n")
        self.assert_only("docs/decisions/0002-b.md is not listed", "docs/decisions/0003-c.md is not listed")

    def test_a_decision_record_named_only_in_plain_text_is_not_listed(self):
        self.write("docs/decisions/0002-b.md", "# 0002\n")
        self.replace("docs/decisions/README.md", "\n", "\n- 0002 — B, see 0002-b.md and docs/decisions/0002-b.md\n")
        self.assert_only("docs/decisions/0002-b.md is not listed in docs/decisions/README.md.")

    def test_only_code_spans_starting_with_make_are_commands(self):
        self.write("docs/guide.md", "Then make nope, `cd x && make nope`, and `make  lint`.\n")
        self.assert_only()

    @unittest.skipIf(shutil.which("git") is None, "git is not installed")
    def test_a_tracked_file_deleted_from_the_working_tree_is_gone(self):
        subprocess.run(["git", "init", "-q", self.root], check=True, timeout=30)
        self.write("docs/old.md", "old\n")
        subprocess.run(["git", "-C", self.root, "add", "-A"], check=True, timeout=30)
        os.remove(os.path.join(self.root, "docs/old.md"))
        self.write("docs/guide.md", "[old](old.md)\n")
        self.assert_only("docs/guide.md:1: link target old.md does not exist.")

    @unittest.skipIf(shutil.which("git") is None, "git is not installed")
    def test_files_git_ignores_are_not_counted_in_a_checkout(self):
        subprocess.run(["git", "init", "-q", self.root], check=True, timeout=30)
        self.write(".gitignore", "drafts/\n")
        self.write("drafts/notes.md", "[gone](gone.md) `make nope`\n")
        self.assert_only()
        self.write("scratch/notes.md", "[gone](gone.md)\n")
        self.assert_only("scratch/notes.md:1: link target gone.md does not exist.",
                         "AGENTS.md repository map: `scratch/` exists but is not listed.")


if __name__ == "__main__":
    unittest.main()
