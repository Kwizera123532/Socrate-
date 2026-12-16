import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ForArtistsPage } from './pages/ForArtistsPage';
import { CreatorNetworkPage } from './pages/CreatorNetworkPage';
import { FeaturedCreatorsPage } from './pages/FeaturedCreatorsPage';
import { IndustryPartnersPage } from './pages/IndustryPartnersPage';
import { SponsorshipPage } from './pages/SponsorshipPage';
import { SupportCreatorsPage } from './pages/SupportCreatorsPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import { PublicCreatorProfile, RoutePath } from './types/platform';
import { SAMPLE_FEATURED_CREATORS } from './content/platformContent';

const VALID_ROUTES = new Set<RoutePath>([
  '/',
  '/artists',
  '/creator-network',
  '/featured-creators',
  '/industry-partners',
  '/sponsorship',
  '/support-african-creators',
  '/about',
  '/contact',
  '/admin',
]);

function resolveRoute(pathname: string): RoutePath | '404' {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return VALID_ROUTES.has(normalized as RoutePath) ? (normalized as RoutePath) : '404';
}

export default function App() {
  const [route, setRoute] = useState<RoutePath | '404'>(() =>
    resolveRoute(window.location.pathname),
  );
  const [sampleCreators, setSampleCreators] = useState<PublicCreatorProfile[]>(
    SAMPLE_FEATURED_CREATORS,
  );

  // Session Bearer tokens kept strictly in React memory (never persisted to localStorage)
  const [creatorToken, setCreatorToken] = useState<string | null>(null);
  const [artistToken, setArtistToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  useDocumentMeta(route);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    fetch('/api/creators/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.profiles)) {
          setSampleCreators(data.profiles as PublicCreatorProfile[]);
        }
      })
      .catch(() => {
        // Keep initial sample profiles if offline
      });
  }, []);

  const navigate = (path: RoutePath) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderPage = () => {
    switch (route) {
      case '/':
        return <HomePage onNavigate={navigate} sampleCreators={sampleCreators} />;
      case '/artists':
        return <ForArtistsPage token={artistToken} onAuthToken={setArtistToken} />;
      case '/creator-network':
        return <CreatorNetworkPage token={creatorToken} onAuthToken={setCreatorToken} />;
      case '/featured-creators':
        return <FeaturedCreatorsPage onNavigate={navigate} initialCreators={sampleCreators} />;
      case '/industry-partners':
        return <IndustryPartnersPage />;
      case '/sponsorship':
        return <SponsorshipPage />;
      case '/support-african-creators':
        return <SupportCreatorsPage onNavigate={navigate} />;
      case '/about':
        return <AboutPage onNavigate={navigate} />;
      case '/contact':
        return <ContactPage />;
      case '/admin':
        return <AdminPage token={adminToken} onAuthToken={setAdminToken} />;
      default:
        return <NotFoundPage onNavigate={navigate} />;
    }
  };

  return (
    <Layout currentPath={route} onNavigate={navigate}>
      {renderPage()}
    </Layout>
  );
}
