import { useEffect } from 'react';
import { ROUTE_META } from '../content/platformContent';
import { RoutePath } from '../types/platform';

export function useDocumentMeta(route: RoutePath | '404') {
  useEffect(() => {
    const meta = route.startsWith('/posts/')
      ? {
          title: 'Featured Story & Update | VYBZ NETWORK',
          description:
            'Official stories, artist music releases, and creator economy updates from VYBZ NETWORK.',
        }
      : (ROUTE_META[route] ?? ROUTE_META['404']);
    document.title = meta.title;

    const updateMetaTag = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute('content', content);
      }
    };

    updateMetaTag('meta[name="description"]', meta.description);
    updateMetaTag('meta[property="og:title"]', meta.title);
    updateMetaTag('meta[property="og:description"]', meta.description);
    updateMetaTag('meta[name="twitter:title"]', meta.title);
    updateMetaTag('meta[name="twitter:description"]', meta.description);
  }, [route]);
}
