/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║         KEST DIGITAL — Soluções Inteligentes                    ║
 * ║   Sistema de Gestão de Logística e Escala de Motoristas         ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  Copyright (c) 2025 Raimundo Kácio de Oliveira                  ║
 * ║  Goiânia, Goiás, Brasil — Todos os direitos reservados.         ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  É proibida a reprodução, cópia, distribuição ou uso comercial  ║
 * ║  deste software sem autorização expressa por escrito do autor.  ║
 * ║  Registro de Software — INPI/Brasil                             ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Calendar, LogOut, FileText, QrCode as QrCodeIcon, Settings, Menu, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { cn } from '../lib/utils';
import { useState } from 'react';

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: config } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes'),
    staleTime: 1000 * 60 * 5,
  });

  const nomeSistema = config?.nome_sistema || 'SEAD Transporte';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
    { icon: Calendar, label: 'Viagens', path: '/escala' },
    { icon: Users, label: 'Motoristas', path: '/motoristas' },
    { icon: FileText, label: 'Relatórios', path: '/relatorios' },
    { icon: QrCodeIcon, label: 'QR Code', path: '/qrcode' },
    { icon: Settings, label: 'Config', path: '/configuracoes' },
  ];

  // Itens que aparecem na barra inferior mobile (máx 5)
  const mobileNavItems = navItems.slice(0, 5);

  return (
    <div className="min-h-screen bg-slate-50 flex">

      {/* ── SIDEBAR DESKTOP (oculto no mobile) ── */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200 flex-col">
        <div className="h-16 flex items-center px-6 border-b border-slate-200">
          <h1 className="text-xl font-bold text-blue-700 truncate" title={nomeSistema}>
            {nomeSistema}
          </h1>
        </div>
        <nav className="flex-1 py-4">
          <ul className="space-y-1 px-3">
            {navItems.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                    location.pathname === item.path
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="p-4 border-t border-slate-200 space-y-4">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2 w-full rounded-md text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Sair
          </button>
          <div className="pt-2 border-t border-slate-100">
            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider text-center">Powered by</p>
            <p className="text-[11px] font-bold text-slate-600 text-center">KEST DIGITAL</p>
          </div>
        </div>
      </aside>

      {/* ── CONTEÚDO PRINCIPAL ── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Header */}
        <header className="h-14 md:h-16 bg-white border-b border-slate-200 flex items-center px-4 md:px-8 shadow-sm z-10">
          {/* Botão menu mobile */}
          <button
            className="md:hidden mr-3 p-1 rounded-md text-slate-600 hover:bg-slate-100"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="w-6 h-6" />
          </button>
          <h2 className="text-base md:text-lg font-semibold text-slate-800 truncate">
            {navItems.find(i => i.path === location.pathname)?.label || nomeSistema}
          </h2>
        </header>

        {/* Conteúdo — padding menor no mobile */}
        <div className="flex-1 overflow-auto p-4 md:p-8 pb-24 md:pb-8">
          <Outlet />
        </div>
      </main>

      {/* ── MENU DRAWER MOBILE (abre pelo botão ☰) ── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Fundo escuro */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          {/* Drawer */}
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-white flex flex-col shadow-xl">
            <div className="h-14 flex items-center justify-between px-5 border-b border-slate-200">
              <h1 className="text-lg font-bold text-blue-700 truncate">{nomeSistema}</h1>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1 rounded-md text-slate-500 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 overflow-y-auto">
              <ul className="space-y-1 px-3">
                {navItems.map((item) => (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-colors",
                        location.pathname === item.path
                          ? "bg-blue-50 text-blue-700"
                          : "text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      <item.icon className="w-5 h-5" />
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-4 py-3 w-full rounded-md text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                Sair
              </button>
              <p className="text-[10px] text-slate-400 text-center mt-3">KEST DIGITAL — Soluções Inteligentes</p>
            </div>
          </div>
        </div>
      )}

      {/* ── BARRA DE NAVEGAÇÃO INFERIOR MOBILE ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40">
        <ul className="flex items-center justify-around h-16">
          {mobileNavItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <li key={item.path} className="flex-1">
                <Link
                  to={item.path}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 py-2 w-full transition-colors",
                    isActive ? "text-blue-700" : "text-slate-400"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

    </div>
  );
}
