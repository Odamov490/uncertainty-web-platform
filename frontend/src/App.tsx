import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { EquipmentPage } from "./pages/EquipmentPage";
import { LoginPage } from "./pages/LoginPage";
import { ProtocolWorkspacePage } from "./pages/ProtocolWorkspacePage";
import { ProtocolsListPage } from "./pages/ProtocolsListPage";
import { TemplatesPage } from "./pages/TemplatesPage";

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
          <Route
            path="/protocols"
            element={
              <Protected>
                <ProtocolsListPage />
              </Protected>
            }
          />
          <Route
            path="/protocols/:id"
            element={
              <Protected>
                <ProtocolWorkspacePage />
              </Protected>
            }
          />
          <Route
            path="/equipment"
            element={
              <Protected>
                <EquipmentPage />
              </Protected>
            }
          />
          <Route
            path="/templates"
            element={
              <Protected>
                <TemplatesPage />
              </Protected>
            }
          />
          <Route path="*" element={<Navigate to="/protocols" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
