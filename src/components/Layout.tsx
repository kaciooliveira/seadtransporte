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
import { LayoutDashboard, Users, Calendar, LogOut, FileText, QrCode as QrCodeIcon, Settings } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { cn } from '../lib/utils';

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();

  const { data: config } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes'),
    staleTime: 1000 * 60 * 5, // 5 minutes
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
    { icon: Settings, label: 'Configurações', path: '/configuracoes' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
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
            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider text-center">
              Powered by
            </p>
            <p className="text-[11px] font-bold text-slate-600 text-center">
              KEST DIGITAL
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-8 shadow-sm z-10">
          <h2 className="text-lg font-semibold text-slate-800">
            {navItems.find(i => i.path === location.pathname)?.label || nomeSistema}
          </h2>
        </header>
        <div className="flex-1 overflow-auto p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
