import { MotionConfig } from "framer-motion";
import React, { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AppShell } from "./components/shell/AppShell";
import { Button, ConfirmHost, EmptyState, SkeletonRows, TooltipProvider } from "./components/ui/index";
import { AuthProvider, useAuth, useCan } from "./context/AuthContext";
import { t } from "./i18n/uz";

const Landing = lazy(() => import("./pages/LandingPage"));
const Login = lazy(() => import("./pages/LoginPage"));
const PublicVerify = lazy(() => import("./pages/PublicVerifyPage"));
const Dashboard = lazy(() => import("./pages/DashboardPage"));
const Protocols = lazy(() => import("./pages/ProtocolsListPage"));
const NewProtocol = lazy(() => import("./pages/NewProtocolPage"));
const Protocol = lazy(() => import("./pages/ProtocolWorkspacePage"));
const EqVerifications = lazy(() => import("./pages/EquipmentVerificationsPage"));
const EqVerificationEditor = lazy(() => import("./pages/EquipmentVerificationEditor"));
const EqVerificationReport = lazy(() => import("./pages/EquipmentVerificationReport"));
const MeVerifications = lazy(() => import("./pages/MethodVerificationsPage"));
const MeVerificationEditor = lazy(() => import("./pages/MethodVerificationEditor"));
const MeVerificationReport = lazy(() => import("./pages/MethodVerificationReport"));
const ControlCharts = lazy(() => import("./pages/ControlChartsPage"));
const Equipment = lazy(() => import("./pages/EquipmentPage"));
const EquipmentDetail = lazy(() => import("./pages/EquipmentDetailPage"));
const Confirmations = lazy(() => import("./pages/ConfirmationsPage"));
const Calendar = lazy(() => import("./pages/CalendarPage"));
const Materials = lazy(() => import("./pages/ReferenceMaterialsPage"));
const Methods = lazy(() => import("./pages/MethodsPage"));
const Budgets = lazy(() => import("./pages/BudgetsPage"));
const Scope = lazy(() => import("./pages/ScopePage"));
const QcPlan = lazy(() => import("./pages/QcPlanPage"));
const Proficiency = lazy(() => import("./pages/ProficiencyPage"));
const Environment = lazy(() => import("./pages/EnvironmentPage"));
const Cases = lazy(() => import("./pages/NonconformitiesPage"));
const Case = lazy(() => import("./pages/NonconformityPage"));
const Authorizations = lazy(() => import("./pages/AuthorizationsPage"));
const Documents = lazy(() => import("./pages/NormativeDocumentsPage"));
const Reports = lazy(() => import("./pages/ReportsPage"));
const Settings = lazy(() => import("./pages/SettingsPage"));
const Profile = lazy(() => import("./pages/ProfilePage"));
const Platform = lazy(() => import("./pages/PlatformPage"));

const Loading = () => <div className="mx-auto max-w-xl px-4 py-24"><SkeletonRows rows={3} /></div>;

/** A failed screen must not leave a blank page; a new deploy also lands here when an old chunk is gone. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return <EmptyState title={t.common.error} hint={t.common.errorHint} action={<Button variant="primary" onClick={() => window.location.reload()}>{t.common.reload}</Button>} />;
  }
}
/** Moving to another page clears the error. */
const Guarded = () => <ErrorBoundary key={useLocation().pathname}><Outlet /></ErrorBoundary>;

function Protected() {
  const { user, loading } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return <AppShell><Guarded /></AppShell>;
}
function Need({ level }: { level: "review" | "platform" }) {
  const can = useCan();
  const { user } = useAuth();
  return (level === "platform" ? user?.isPlatformAdmin : can[level]) ? <Outlet /> : <EmptyState title={t.common.noAccess} hint={t.common.noAccessHint} />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route element={<Guarded />}>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login key="login" mode="login" />} />
                  <Route path="/register" element={<Login key="register" mode="register" />} />
                  <Route path="/verify/:token" element={<PublicVerify />} />
                </Route>
                <Route element={<Protected />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/protocols" element={<Protocols />} />
                  <Route path="/protocols/new" element={<NewProtocol />} />
                  <Route path="/protocols/:id" element={<Protocol />} />
                  <Route path="/verification/equipment" element={<EqVerifications />} />
                  <Route path="/verification/equipment/new" element={<EqVerificationEditor key="new" />} />
                  <Route path="/verification/equipment/:id" element={<EqVerificationReport />} />
                  <Route path="/verification/equipment/:id/edit" element={<EqVerificationEditor />} />
                  <Route path="/verification/method" element={<MeVerifications />} />
                  <Route path="/verification/method/new" element={<MeVerificationEditor key="new" />} />
                  <Route path="/verification/method/:id" element={<MeVerificationReport />} />
                  <Route path="/verification/method/:id/edit" element={<MeVerificationEditor />} />
                  <Route path="/verification/control-charts" element={<ControlCharts />} />
                  <Route path="/equipment" element={<Equipment />} />
                  <Route path="/equipment/:id" element={<EquipmentDetail />} />
                  <Route path="/confirmations" element={<Confirmations />} />
                  <Route path="/calendar" element={<Calendar />} />
                  <Route path="/reference-materials" element={<Materials />} />
                  <Route path="/methods" element={<Methods />} />
                  <Route path="/budgets" element={<Budgets />} />
                  <Route path="/scope" element={<Scope />} />
                  <Route path="/qc-plan" element={<QcPlan />} />
                  <Route path="/proficiency" element={<Proficiency />} />
                  <Route path="/environment" element={<Environment />} />
                  <Route path="/nonconformities" element={<Cases />} />
                  <Route path="/nonconformities/:id" element={<Case />} />
                  <Route path="/authorizations" element={<Authorizations />} />
                  <Route path="/normative-documents" element={<Documents />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route element={<Need level="review" />}>
                    <Route path="/settings/:tab?" element={<Settings />} />
                  </Route>
                  <Route element={<Need level="platform" />}><Route path="/platform" element={<Platform />} /></Route>
                  <Route path="/templates" element={<Navigate to="/methods" replace />} />
                  <Route path="/laboratory" element={<Navigate to="/settings/laboratory" replace />} />
                  <Route path="/users" element={<Navigate to="/settings/users" replace />} />
                  <Route path="/audit" element={<Navigate to="/settings/audit" replace />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Route>
              </Routes>
            </Suspense>
            <ConfirmHost />
            <Toaster position="top-center" richColors toastOptions={{ className: "print:hidden" }} />
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </MotionConfig>
  );
}
