import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';

/** ROOT_ELEMENT_ID is the id of the element in index.html that holds the app. */
export const ROOT_ELEMENT_ID = 'root';

/**
 * mountApp renders App, in StrictMode, into the element of `doc` whose id is ROOT_ELEMENT_ID and
 * returns the React root so a caller can unmount it. It throws an Error when the element is missing,
 * so a broken index.html fails loudly instead of showing an empty page.
 */
export function mountApp(doc: Document): Root {
  const container = doc.getElementById(ROOT_ELEMENT_ID);
  if (container === null) {
    throw new Error(`mountApp: index.html has no element with id "${ROOT_ELEMENT_ID}"`);
  }
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return root;
}
