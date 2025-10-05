import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// ScrollToTop resets window scroll to top on route changes.
export default function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    // Always scroll to top on pathname or search change
    // Use immediate scroll to avoid jumpy UX when pages mount
    try {
      window.scrollTo(0, 0);
    } catch (e) {
      // ignore in non-browser environments
    }
  }, [location.pathname, location.search]);

  return null;
}
