import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/useAuth.js";
import LoadingSkeleton from "./LoadingSkeleton.jsx";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSkeleton label="Checking session..." />;
  }

  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  // Any active system account may enter the admin app. System accounts are
  // the ones with no church attached — the backend rejects anything else
  // on the admin endpoints anyway.
  if (user?.church) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
        You are logged in but do not have permission to access the admin portal.
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
