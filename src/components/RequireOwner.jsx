import { Navigate } from 'react-router-dom';
import { Crown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const RequireOwner = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Crown className="h-8 w-8 animate-pulse text-primary" />
          <p className="text-sm">Loading owner panel…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return children;
};

export default RequireOwner;
