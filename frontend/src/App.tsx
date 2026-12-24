import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuditPage } from "./pages/AuditPage";
import { ControlChartsPage } from "./pages/ControlChartsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EquipmentPage } from "./pages/EquipmentPage";
import { EquipmentVerificationsPage } from "./pages/EquipmentVerificationsPage";
import { LoginPage } from "./pages/LoginPage";
import { MethodVerificationsPage } from "./pages/MethodVerificationsPage";
import { ProtocolWorkspacePage } from "./pages/ProtocolWorkspacePage";
import { ProtocolsListPage } from "./pages/ProtocolsListPage";
import { PublicVerifyPage } from "./pages/PublicVerifyPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TemplatesPage } from "./pages/TemplatesPage";
import { UsersPage } from "./pages/UsersPage";

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Yuklanmoqda...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify/:token" element={<PublicVerifyPage />} />
          <Route path="/dashboard" element={<Protected><DashboardPage /></Protected>} />
          <Route path="/protocols" element={<Protected><ProtocolsListPage /></Protected>} />
          <Route path="/protocols/:id" element={<Protected><ProtocolWorkspacePage /></Protected>} />
          <Route path="/verification/equipment" element={<Protected><EquipmentVerificationsPage /></Protected>} />
          <Route path="/verification/method" element={<Protected><MethodVerificationsPage /></Protected>} />
          <Route path="/verification/control-charts" element={<Protected><ControlChartsPage /></Protected>} />
          <Route path="/equipment" element={<Protected><EquipmentPage /></Protected>} />
          <Route path="/templates" element={<Protected><TemplatesPage /></Protected>} />
          <Route path="/users" element={<Protected><UsersPage /></Protected>} />
          <Route path="/audit" element={<Protected><AuditPage /></Protected>} />
          <Route path="/settings" element={<Protected><SettingsPage /></Protected>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
