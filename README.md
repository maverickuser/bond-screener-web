# bond-screener-web

Public Bond Screener web app for Indian corporate bonds and NCDs. Reads the data-processing-service screener API.

Documentation: [docs/README.md](docs/README.md). Design: [docs/specs/bond-screener-web-lld.md](docs/specs/bond-screener-web-lld.md). Only the toolchain, quality gates, CI, a placeholder page and the site part of the Terraform root are built; nothing is deployed. Agents start at [AGENTS.md](AGENTS.md); `make check` runs every real gate.
