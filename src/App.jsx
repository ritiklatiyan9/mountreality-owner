import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import RequireOwner from '@/components/RequireOwner';
import AppLayout from '@/components/layout/AppLayout';
import Login from '@/pages/Login';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Companies = lazy(() => import('@/pages/Companies'));
const CompanyDetail = lazy(() => import('@/pages/CompanyDetail'));
const RegisterCompany = lazy(() => import('@/pages/RegisterCompany'));
const Plans = lazy(() => import('@/pages/Plans'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const DocumentImprest = lazy(() => import('@/pages/DocumentImprest'));

const RouteFallback = () => (
  <div className="space-y-4 p-6" aria-label="Loading page">
    <div className="h-7 w-52 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
    <div className="h-40 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireOwner>
                <AppLayout />
              </RequireOwner>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/companies/:id" element={<CompanyDetail />} />
            <Route path="/register" element={<RegisterCompany />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/document-imprest" element={<DocumentImprest />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
