import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { SectionPostsStrip } from './components/SectionPostsStrip';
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
import { PostDetailPage } from './pages/PostDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SocialAppPage } from './pages/SocialAppPage';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import { initializeNativeShell, isNativeAndroidApp } from './lib/nativeBridge';
import {
  AdminSectionPost,
  CategoryItem,
  HomepageBannerItem,
  PublicCreatorProfile,
  RoutePath,
  SectionTarget,
  SiteContentConfig,
} from './types/platform';
import { DEFAULT_SITE_CONFIG, SAMPLE_FEATURED_CREATORS } from './content/platformContent';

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
  '/app',
]);

const ROUTE_TO_SECTION: Partial<Record<RoutePath, SectionTarget>> = {
  '/artists': 'artists',
  '/creator-network': 'creator-network',
  '/featured-creators': 'featured-creators',
  '/industry-partners': 'industry-partners',
  '/sponsorship': 'sponsorship',
  '/support-african-creators': 'support-african-creators',
  '/about': 'about',
  '/contact': 'contact',
};

function resolveRoute(pathname: string): RoutePath | '404' {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (normalized.startsWith('/posts/') && normalized.length > '/posts/'.length) {
    return normalized as RoutePath;
  }
  return VALID_ROUTES.has(normalized as RoutePath) ? (normalized as RoutePath) : '404';
}

export default function App() {
  const [route, setRoute] = useState<RoutePath | '404'>(() => {
    const initial = resolveRoute(window.location.pathname);
    if (initial === '/' && isNativeAndroidApp()) {
      return '/app';
    }
    return initial;
  });
  const [sampleCreators, setSampleCreators] = useState<PublicCreatorProfile[]>(
    SAMPLE_FEATURED_CREATORS,
  );
  const [siteConfig, setSiteConfig] = useState<SiteContentConfig>(DEFAULT_SITE_CONFIG);
  const [sectionPosts, setSectionPosts] = useState<AdminSectionPost[]>([]);
  const [homepageBanners, setHomepageBanners] = useState<HomepageBannerItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  // Session Bearer tokens kept strictly in React memory (never persisted to localStorage)
  const [creatorToken, setCreatorToken] = useState<string | null>(null);
  const [artistToken, setArtistToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [socialToken, setSocialToken] = useState<string | null>(null);

  useEffect(() => {
    initializeNativeShell();
  }, []);

  useDocumentMeta(route);

  useEffect(() => {
    const captureRefFromUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const ref = params.get('ref')?.trim();
        if (ref) {
          sessionStorage.setItem('vybz_referral_code', ref.toUpperCase());
        }
      } catch {
        // Ignore storage errors in restricted iframes
      }
    };
    captureRefFromUrl();
    const onPopState = () => {
      captureRefFromUrl();
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadSiteContent = useCallback(() => {
    fetch('/api/site-content', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.siteConfig) {
          setSiteConfig(data.siteConfig as SiteContentConfig);
        }
        if (Array.isArray(data?.sectionPosts)) {
          setSectionPosts(data.sectionPosts as AdminSectionPost[]);
        }
        if (Array.isArray(data?.homepageBanners)) {
          setHomepageBanners(data.homepageBanners as HomepageBannerItem[]);
        }
        if (Array.isArray(data?.categories)) {
          setCategories(data.categories as CategoryItem[]);
        }
      })
      .catch(() => {
        // Keep defaults if offline
      });
  }, []);

  const loadPublicCreators = useCallback(() => {
    fetch('/api/creators/public', { cache: 'no-store' })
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

  useEffect(() => {
    loadSiteContent();
    loadPublicCreators();
  }, [loadSiteContent, loadPublicCreators]);

  const handleSiteUpdated = useCallback(() => {
    loadSiteContent();
    loadPublicCreators();
  }, [loadSiteContent, loadPublicCreators]);

  const navigate = (path: RoutePath) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    if (path === '/' || path === '/featured-creators') {
      loadPublicCreators();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderPage = () => {
    if (route.startsWith('/posts/')) {
      const slugOrId = decodeURIComponent(route.slice('/posts/'.length));
      return (
        <PostDetailPage
          slugOrId={slugOrId}
          initialPosts={sectionPosts}
          onNavigate={navigate}
        />
      );
    }

    switch (route) {
      case '/':
        return (
          <HomePage
            onNavigate={navigate}
            sampleCreators={sampleCreators}
            siteConfig={siteConfig}
            sectionPosts={sectionPosts}
            homepageBanners={homepageBanners}
            categories={categories}
          />
        );
      case '/artists':
        return (
          <ForArtistsPage
            token={artistToken}
            onAuthToken={setArtistToken}
            siteConfig={siteConfig}
          />
        );
      case '/creator-network':
        return (
          <CreatorNetworkPage
            token={creatorToken}
            onAuthToken={setCreatorToken}
            siteConfig={siteConfig}
            onProfileUpdated={loadPublicCreators}
            onNavigate={navigate}
          />
        );
      case '/featured-creators':
        return (
          <FeaturedCreatorsPage
            onNavigate={navigate}
            initialCreators={sampleCreators}
            siteConfig={siteConfig}
          />
        );
      case '/industry-partners':
        return <IndustryPartnersPage siteConfig={siteConfig} />;
      case '/sponsorship':
        return <SponsorshipPage siteConfig={siteConfig} />;
      case '/support-african-creators':
        return <SupportCreatorsPage onNavigate={navigate} siteConfig={siteConfig} />;
      case '/about':
        return <AboutPage onNavigate={navigate} siteConfig={siteConfig} />;
      case '/contact':
        return <ContactPage siteConfig={siteConfig} />;
      case '/admin':
        return (
          <AdminPage
            token={adminToken}
            onAuthToken={setAdminToken}
            onSiteContentUpdated={handleSiteUpdated}
          />
        );
      default:
        return <NotFoundPage onNavigate={navigate} />;
    }
  };

  const mappedSection = route !== '404' ? ROUTE_TO_SECTION[route] : undefined;
  const activePageSectionPosts = mappedSection
    ? sectionPosts.filter((p) => p.section === mappedSection)
    : [];

  if (route === '/app') {
    return (
      <SocialAppPage
        token={socialToken}
        onAuthToken={setSocialToken}
        onNavigateWebsite={navigate}
      />
    );
  }

  return (
    <Layout currentPath={route} onNavigate={navigate} siteConfig={siteConfig}>
      {renderPage()}
      {activePageSectionPosts.length > 0 && (
        <SectionPostsStrip
          posts={activePageSectionPosts}
          onNavigate={navigate}
          heading="Featured Updates & Announcements"
        />
      )}
    </Layout>
  );
}
