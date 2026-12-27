// The page layout (LLD 4.2, AC-19, AC-20): the rail beside the results, or behind a Filters button
// that opens the drawer at 900 px or less, and the footer. Presentational: app decides `narrow` from
// DRAWER_MEDIA_QUERY and passes the header, toolbar, rail and results as elements.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FilterDrawer } from './FilterDrawer';
import { GLOSSARY_BUTTON_LABEL, GlossaryDialog } from './Glossary';
import { Notice } from './Notice';

/** DRAWER_MEDIA_QUERY matches the widths at which the rail becomes a bottom drawer (AC-19). */
export const DRAWER_MEDIA_QUERY = '(max-width: 900px)';

/** CARDS_MEDIA_QUERY matches the widths at which rows render as cards (`layout="cards"`, AC-19). */
export const CARDS_MEDIA_QUERY = '(max-width: 700px)';

/**
 * FOOTER_NOTE is the footer's risk and data note (AC-20, decision 0003). It names no data source:
 * ratings come from the depository dataset, not from the agencies directly.
 */
export const FOOTER_NOTE =
  'Ratings are the opinions of rating agencies. Prices and volumes are shown as recorded and may be incomplete or out of date. Bonds carry risk, including the loss of some or all of your money. Check current prices and the offer documents, and speak to a SEBI-registered adviser if you are unsure.';

/** START_NOTE_TITLE and START_NOTE are the note that one bond is enough to start (decision 0003, 0010). */
export const START_NOTE_TITLE = 'Start with 1 bond.';
export const START_NOTE = 'Most can be bought one at a time.';

/** StartNote renders the dismissible note that the minimum purchase on the exchange is one bond. */
export function StartNote({ onDismiss }: { readonly onDismiss: () => void }) {
  return (
    <Notice tone="info" label="Tip" onDismiss={onDismiss}>
      <strong>{START_NOTE_TITLE}</strong> {START_NOTE}
    </Notice>
  );
}

/**
 * ScreenerLayoutProps describe the layout: `narrow` while DRAWER_MEDIA_QUERY matches,
 * `filtersHidden` from the toolbar's Hide filters, `matching` (`totals.matching`, null before facets
 * load) and the page's parts.
 */
export interface ScreenerLayoutProps {
  readonly narrow: boolean;
  readonly filtersHidden: boolean;
  readonly matching: number | null;
  readonly header: ReactNode;
  /** search renders beside the title, and notices under them, across the whole page. */
  readonly search?: ReactNode;
  readonly notices?: ReactNode;
  /** dialog is a modal over the page, which is inert while it is shown. */
  readonly dialog?: ReactNode;
  /** toolbar renders after the header; App passes it to the header's results bar instead. */
  readonly toolbar?: ReactNode;
  readonly rail: ReactNode;
  readonly results: ReactNode;
}

/** Footer says "Not investment advice." with the risk and data note (AC-20). */
export function Footer() {
  return (
    <footer className="site-footer">
      <p>
        <strong>Not investment advice.</strong> {FOOTER_NOTE}
      </p>
    </footer>
  );
}

/**
 * ScreenerLayout renders, in `main`, the title row ("Bond Screener" and the "New to bonds? Learn the
 * terms" button, which opens the modal glossary with the rest of the page inert and returns focus
 * to the button on close), then the header, toolbar and results, with the rail beside them in an
 * aside labelled "Filters" (left out while `filtersHidden`), then the footer. While `narrow`, a
 * Filters button beside the search replaces the aside and opens the rail in the drawer; the rest of the page is inert
 * while it is open, and closing it returns focus to the button. Widening the page closes it and, when
 * focus was in the drawer, moves focus to the rail's aside.
 */
export function ScreenerLayout(props: ScreenerLayoutProps) {
  const { narrow, filtersHidden, matching, header, toolbar, rail, results } = props;
  const { search, notices, dialog } = props;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef(false);
  const open = narrow && drawerOpen;
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const glossaryButtonRef = useRef<HTMLButtonElement>(null);
  const returnGlossaryFocusRef = useRef(false);

  useEffect(() => {
    if (narrow || !drawerOpen) {
      return;
    }
    setDrawerOpen(false);
    // The drawer unmounted with focus inside it, leaving focus on the body: hand it to the rail.
    const doc = asideRef.current?.ownerDocument;
    if (doc !== undefined && (doc.activeElement === null || doc.activeElement === doc.body)) {
      asideRef.current?.focus();
    }
  }, [narrow, drawerOpen]);

  // Focus returns once the page is no longer inert: an inert button cannot take focus.
  useEffect(() => {
    if (!open && returnFocusRef.current) {
      returnFocusRef.current = false;
      filtersButtonRef.current?.focus();
    }
  }, [open]);

  // The glossary returns focus to its button once the page is no longer inert, as the drawer does.
  useEffect(() => {
    if (!glossaryOpen && returnGlossaryFocusRef.current) {
      returnGlossaryFocusRef.current = false;
      glossaryButtonRef.current?.focus();
    }
  }, [glossaryOpen]);

  /** closeGlossary closes the glossary and asks for focus to return to its button. */
  function closeGlossary(): void {
    returnGlossaryFocusRef.current = true;
    setGlossaryOpen(false);
  }

  /** closeDrawer closes the drawer and asks for focus to return to the Filters button. */
  function closeDrawer(): void {
    returnFocusRef.current = true;
    setDrawerOpen(false);
  }

  const glossaryButton = (
    <button
      type="button"
      className="glossary-button"
      ref={glossaryButtonRef}
      aria-haspopup="dialog"
      aria-expanded={glossaryOpen}
      onClick={() => {
        setGlossaryOpen(true);
      }}
    >
      {GLOSSARY_BUTTON_LABEL}
    </button>
  );

  return (
    <div className="screener">
      <div className="screener-page" inert={open || glossaryOpen || Boolean(dialog)}>
        <header className="site-top">
          <div className="site-title">
            <h1>Bond Screener</h1>
            {narrow ? (
              <>
                {glossaryButton}
                <button
                  type="button"
                  className="filters-button"
                  ref={filtersButtonRef}
                  aria-haspopup="dialog"
                  aria-expanded={open}
                  onClick={() => {
                    setDrawerOpen(true);
                  }}
                >
                  Filters
                </button>
                {search}
              </>
            ) : (
              <>
                {search}
                {glossaryButton}
              </>
            )}
          </div>
          {notices !== undefined && <div className="site-notices">{notices}</div>}
        </header>
        <div className="screener-body">
          {!narrow && !filtersHidden && (
            <aside className="rail-column" aria-label="Filters" ref={asideRef} tabIndex={-1}>
              {rail}
            </aside>
          )}
          <main className="results-column">
            {header}
            {toolbar}
            {results}
          </main>
        </div>
        <Footer />
      </div>
      {glossaryOpen && <GlossaryDialog onClose={closeGlossary} />}
      {dialog}
      {open && (
        <FilterDrawer matching={matching} onClose={closeDrawer}>
          {rail}
        </FilterDrawer>
      )}
    </div>
  );
}
