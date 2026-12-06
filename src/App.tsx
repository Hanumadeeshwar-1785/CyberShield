import React from 'react';
import { AppShell } from './components/AppShell';
import { CyberShieldLogo } from './components/CyberShieldLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { DecryptPage } from './pages/DecryptPage';
import { EncryptPage } from './pages/EncryptPage';
import { PasswordSecurityPage } from './pages/PasswordSecurityPage';
import { SettingsPage } from './pages/SettingsPage';
import { VaultStoragePage } from './pages/VaultStoragePage';

const CyberShieldRouter: React.FC = () => {
  const { isAuthenticated, authLoading, activeRoute } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen cybershield-grid-bg flex flex-col items-center justify-center gap-4">
        <CyberShieldLogo size={42} />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Initializing cryptographic workspace...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return (
    <AppShell>
      {activeRoute === 'dashboard' && <DashboardPage />}
      {activeRoute === 'encrypt' && <EncryptPage />}
      {activeRoute === 'decrypt' && <DecryptPage />}
      {activeRoute === 'storage' && <VaultStoragePage />}
      {activeRoute === 'passwords' && <PasswordSecurityPage />}
      {activeRoute === 'settings' && <SettingsPage />}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CyberShieldRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
