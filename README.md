# bond-screener-web

Public Bond Screener web app for Indian corporate bonds and NCDs. Reads the data-processing-service screener API.

Documentation: [docs/README.md](docs/README.md). Design: [docs/specs/bond-screener-web-lld.md](docs/specs/bond-screener-web-lld.md). The site, its quality gates, CI, the Terraform root and a deploy workflow that stays inactive until the owner sets its secrets are built; nothing is deployed. Agents start at [AGENTS.md](AGENTS.md); `make check` runs every real gate.
