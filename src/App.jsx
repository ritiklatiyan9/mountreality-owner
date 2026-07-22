import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/AuthContext';
import RequireOwner from '@/components/RequireOwner';
import AppLayout from '@/components/layout/AppLayout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Companies from '@/pages/Companies';
import CompanyDetail from '@/pages/CompanyDetail';
import RegisterCompany from '@/pages/RegisterCompany';
import Analytics from '@/pages/Analytics';
import DocumentImprest from '@/pages/DocumentImprest';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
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
            <Route path="/document-imprest" element={<DocumentImprest />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
