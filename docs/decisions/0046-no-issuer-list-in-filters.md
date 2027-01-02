# 0046 — No issuer list in the filter panel

Date: 2027-01-02
Status: accepted (owner)

## Context

The filter panel listed the top 40 issuers with their counts and had its own "Find an issuer" box. The search box at the top already matches issuer names and suggests issuers, so the panel repeated it and took most of the panel's height.

## Decision

- The panel has no list of issuer names and no issuer search. "Issuer type" and "Issuer's shares" stay.
- An issuer is picked from the top search's suggestions, or from an issuer link on a bond page. It shows as a removable tag, as before.
- The site no longer sends `issuerSearch`. The API keeps the parameter.

## Consequences

- Readers can no longer browse issuers by name or count in the panel.
- The top search covers issuers outside the top 40, because the typed text narrows the counted bonds.
