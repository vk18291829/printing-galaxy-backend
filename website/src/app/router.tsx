import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { MainLayout } from '@/components/layout/main-layout';
import { PageLoader } from '@/components/common/states';
import { GuestOnly, InstitutionLoginRedirect, RequireAuth } from '@/features/auth/guards';
import HomePage from '@/pages/home-page';
import { RouteError } from '@/lib/stale-build';

const ProductsPage = lazy(() => import('@/pages/products-page'));
const ProductPage = lazy(() => import('@/pages/product-page'));
const SearchPage = lazy(() => import('@/pages/search-page'));
const InstitutionsPage = lazy(() => import('@/pages/institutions-page'));
const ContactPage = lazy(() => import('@/pages/contact-page'));
const LoginPage = lazy(() => import('@/pages/auth/login-page'));
const InstitutionRegisterPage = lazy(() => import('@/pages/auth/institution-register-page'));
const CartPage = lazy(() => import('@/pages/cart-page'));
const CheckoutPage = lazy(() => import('@/pages/checkout-page'));
const OrdersPage = lazy(() => import('@/pages/account/orders-page'));
const OrderDetailPage = lazy(() => import('@/pages/account/order-detail-page'));
const ProfilePage = lazy(() => import('@/pages/account/profile-page'));
const UpdatesPage = lazy(() => import('@/pages/account/updates-page'));
const InstitutionDashboardPage = lazy(() => import('@/pages/institution/dashboard-page'));
const NewOrderPage = lazy(() => import('@/pages/institution/new-order-page'));
const StudentsPage = lazy(() => import('@/pages/institution/students-page'));
const PhotoLinkPage = lazy(() => import('@/pages/photo-link-page'));
const ClassesPage = lazy(() => import('@/pages/institution/classes-page'));
const SectionPage = lazy(() => import('@/pages/institution/section-page'));
const FormPage = lazy(() => import('@/pages/institution/form-page'));
const NotFoundPage = lazy(() => import('@/pages/not-found-page'));
const TrackPage = lazy(() => import('@/pages/track-page'));
const UnsubscribePage = lazy(() => import('@/pages/unsubscribe-page'));
const LegalPage = lazy(() => import('@/pages/legal-page'));
const InstitutionPasswordPage = lazy(() => import('@/pages/auth/institution-password-page'));

const page = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>;

// Every top-level route shows the same error screen (and recovers from a release made while open).
const routes: RouteObject[] = [
  {
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'products', element: page(<ProductsPage />) },
      { path: 'products/:slug', element: page(<ProductPage />) },
      { path: 'search', element: page(<SearchPage />) },
      // Prices now live on each product as quantity offers; keep old links working.
      { path: 'pricing', element: <Navigate to="/products" replace /> },
      { path: 'institutions', element: page(<InstitutionsPage />) },
      // Business and wedding printing are now rows of the Products page; keep old links working.
      { path: 'business-printing', element: <Navigate to="/products?category=business-works" replace /> },
      { path: 'wedding-cards', element: <Navigate to="/products?category=wedding-invitations" replace /> },
      { path: 'contact', element: page(<ContactPage />) },
      { path: 'track', element: page(<TrackPage />) },
      { path: 'unsubscribe', element: page(<UnsubscribePage />) },
      { path: 'terms', element: page(<LegalPage kind="terms" />) },
      { path: 'privacy', element: page(<LegalPage kind="privacy" />) },
      { path: 'refund-policy', element: page(<LegalPage kind="refund" />) },
      { path: 'shipping-policy', element: page(<LegalPage kind="shipping" />) },
      { path: 'content-policy', element: page(<LegalPage kind="content" />) },
      { path: 'institution-terms', element: page(<LegalPage kind="institution" />) },
      { path: 'cart', element: page(<CartPage />) },

      { path: 'login', element: page(<GuestOnly><LoginPage /></GuestOnly>) },
      // Old institution sign-in URL; it is now a tab of /login.
      { path: 'institutions/login', element: <InstitutionLoginRedirect /> },
      { path: 'institutions/register', element: page(<GuestOnly><InstitutionRegisterPage /></GuestOnly>) },
      { path: 'institutions/forgot-password', element: page(<GuestOnly><InstitutionPasswordPage /></GuestOnly>) },

      { path: 'checkout', element: page(<RequireAuth><CheckoutPage /></RequireAuth>) },
      { path: 'account/orders', element: page(<RequireAuth><OrdersPage /></RequireAuth>) },
      { path: 'account/orders/:id', element: page(<RequireAuth><OrderDetailPage /></RequireAuth>) },
      { path: 'account/profile', element: page(<RequireAuth><ProfilePage /></RequireAuth>) },
      { path: 'account/updates', element: page(<RequireAuth><UpdatesPage /></RequireAuth>) },
      { path: 'institution', element: page(<RequireAuth kind="institution"><InstitutionDashboardPage /></RequireAuth>) },
      { path: 'institution/orders/new', element: page(<RequireAuth kind="institution"><NewOrderPage /></RequireAuth>) },
      { path: 'institution/students', element: page(<RequireAuth kind="institution"><StudentsPage /></RequireAuth>) },
      { path: 'institution/students/form', element: page(<RequireAuth kind="institution"><FormPage /></RequireAuth>) },
      { path: 'institution/students/classes', element: page(<RequireAuth kind="institution"><ClassesPage /></RequireAuth>) },
      { path: 'institution/students/classes/:classId/:section', element: page(<RequireAuth kind="institution"><SectionPage /></RequireAuth>) },
      // A class teacher's photo link: no sign-in.
      { path: 'p/:token', element: page(<PhotoLinkPage />) },

      { path: '*', element: page(<NotFoundPage />) },
    ],
  },
];

export const router = createBrowserRouter(routes.map((route) => ({ errorElement: <RouteError />, ...route })));
