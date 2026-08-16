import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import { ReauthProvider } from '@/context/ReauthContext';
import RequireOwner from '@/components/RequireOwner';
import AppLayout from '@/components/layout/AppLayout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Companies from '@/pages/Companies';
import CompanyDetail from '@/pages/CompanyDetail';
import RegisterCompany from '@/pages/RegisterCompany';
import Analytics from '@/pages/Analytics';
import OnboardingKyc from '@/pages/OnboardingKyc';
import AuditLogs from '@/pages/AuditLogs';
import OwnerTeam from '@/pages/OwnerTeam';
import Billing from '@/pages/Billing';
import Plans from '@/pages/Plans';
import Payments from '@/pages/Payments';
import Usage from '@/pages/Usage';
import Support from '@/pages/Support';
import Security from '@/pages/Security';
import Settings from '@/pages/Settings';
import Integrations from '@/pages/Integrations';
import Announcements from '@/pages/Announcements';
import Templates from '@/pages/Templates';
import FeatureFlags from '@/pages/FeatureFlags';
import DataBackups from '@/pages/DataBackups';
import SystemHealth from '@/pages/SystemHealth';
import Reports from '@/pages/Reports';
import DocumentImprest from '@/pages/DocumentImprest';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ReauthProvider>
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
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/kyc" element={<OnboardingKyc />} />
            <Route path="/audit" element={<AuditLogs />} />
            <Route path="/team" element={<OwnerTeam />} />
            <Route path="/billing" element={<Billing />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/usage" element={<Usage />} />
            <Route path="/support" element={<Support />} />
            <Route path="/security" element={<Security />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/flags" element={<FeatureFlags />} />
            <Route path="/data" element={<DataBackups />} />
            <Route path="/health" element={<SystemHealth />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/document-imprest" element={<DocumentImprest />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster position="top-right" richColors />
        </ReauthProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
