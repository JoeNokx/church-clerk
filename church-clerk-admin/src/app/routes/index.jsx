import { Navigate, Route, Routes } from "react-router-dom";
import AuthLayout from "../layouts/AuthLayout.jsx";
import DashboardLayout from "../layouts/DashboardLayout.jsx";
import Login from "../../features/auth/pages/Login.jsx";
import ForgotPassword from "../../features/auth/pages/ForgotPassword.jsx";
import ResetPassword from "../../features/auth/pages/ResetPassword.jsx";
import DashboardHome from "../../features/dashboard/pages/DashboardHome.jsx";
import ProtectedRoute from "../../shared/components/ProtectedRoute.jsx";
import ChurchesPage from "../../features/systemAdmin/pages/ChurchesPage.jsx";
import UsersRolesPage from "../../features/systemAdmin/pages/UsersRolesPage.jsx";
import BillingLayout from "../../features/systemAdmin/pages/BillingLayout.jsx";
import BillingPlansPage from "../../features/systemAdmin/pages/BillingPlansPage.jsx";
import BillingSubscriptionsPage from "../../features/systemAdmin/pages/BillingSubscriptionsPage.jsx";
import BillingPaymentsPage from "../../features/systemAdmin/pages/BillingPaymentsPage.jsx";
import BillingRevenuePage from "../../features/systemAdmin/pages/BillingRevenuePage.jsx";
import BillingInvoicesPage from "../../features/systemAdmin/pages/BillingInvoicesPage.jsx";
import BillingWebhookLogsPage from "../../features/systemAdmin/pages/BillingWebhookLogsPage.jsx";
import ReferralsPage from "../../features/systemAdmin/pages/ReferralsPage.jsx";
import AuditLogPage from "../../features/systemAdmin/pages/AuditLogPage.jsx";
import SystemSettingsPage from "../../features/systemAdmin/pages/SystemSettingsPage.jsx";
import AnnouncementsPage from "../../features/systemAdmin/pages/AnnouncementsPage.jsx";

function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/forgot-password" element={<ForgotPassword />} />
        <Route path="/admin/reset-password" element={<ResetPassword />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardHome />} />
        <Route path="churches" element={<ChurchesPage />} />
        <Route path="users" element={<UsersRolesPage />} />
        <Route path="billing" element={<BillingLayout />}>
          <Route index element={<Navigate to="plans" replace />} />
          <Route path="plans" element={<BillingPlansPage />} />
          <Route path="subscriptions" element={<BillingSubscriptionsPage />} />
          <Route path="payments" element={<BillingPaymentsPage />} />
          <Route path="revenue" element={<BillingRevenuePage />} />
          <Route path="invoices" element={<BillingInvoicesPage />} />
          <Route path="webhooks" element={<BillingWebhookLogsPage />} />
        </Route>

        <Route path="plans" element={<Navigate to="../billing/plans" replace />} />
        <Route path="subscriptions" element={<Navigate to="../billing/subscriptions" replace />} />
        <Route path="billing-history" element={<Navigate to="../billing/payments" replace />} />
        <Route path="referrals" element={<ReferralsPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="audit" element={<AuditLogPage />} />
        <Route path="settings" element={<SystemSettingsPage />} />

        <Route path="users-roles" element={<Navigate to="../users" replace />} />
        <Route path="audit-log" element={<Navigate to="../audit" replace />} />
        <Route path="system-settings" element={<Navigate to="../settings" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

export default AppRoutes;
