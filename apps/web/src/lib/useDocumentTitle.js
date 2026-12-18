import { useEffect } from 'react';

const SUFFIX = 'ZetMart Industrial Supply';

/** Set the browser tab title for the current page. */
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${SUFFIX}` : SUFFIX;
  }, [title]);
}
