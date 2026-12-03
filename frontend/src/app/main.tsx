import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './dashboard/DashboardPage';
import ProductsPage from './products/ProductsPage';
import { configurarAtalhos } from '../js/core/keyboard-shortcuts.js';
import '../css/tailwind.css';
import '../css/app.css';
import '../css/login.css';

const LEGACY_ROUTES = new Set([
  '/estoque',
  '/recebimentos',
  '/expedicoes',
  '/validade',
  '/relatorios',
  '/auditoria',
  '/usuarios',
  '/configuracoes',
  '/formulario-produto',
  '/redefinir-senha',
  '/erro404',
]);

function LegacyRouteBridge() {
  const { pathname, search, hash } = useLocation();
  const legacyPath = pathname.replace(/\.html$/u, '').replace(/\/+$/u, '') || '/';
  const isLegacyRoute = LEGACY_ROUTES.has(legacyPath);

  React.useEffect(() => {
    if (isLegacyRoute) {
      window.location.replace(`${pathname}${search}${hash}`);
    }
  }, [hash, isLegacyRoute, pathname, search]);

  if (isLegacyRoute) {
    return <p className="p-6 text-sm text-slate-600">Abrindo a página...</p>;
  }

  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold text-slate-900">Página não encontrada</h1>
      <a className="mt-4 inline-block text-blue-700 underline" href="/login">
        Voltar ao login
      </a>
    </main>
  );
}

function App() {
  React.useEffect(() => configurarAtalhos(), []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login.html" element={<LoginPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard.html" element={<DashboardPage />} />
        <Route path="/produtos" element={<ProductsPage />} />
        <Route path="/produtos.html" element={<ProductsPage />} />
        <Route path="*" element={<LegacyRouteBridge />} />
      </Routes>
    </BrowserRouter>
  );
}

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Elemento raiz da aplicação não encontrado.');
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
