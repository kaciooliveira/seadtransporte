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
import React, { useState, useEffect } from 'react';
import { 
  Lock, Bell, BarChart2, DollarSign, FileText, Database, 
  Eye, EyeOff, Save, Shield, User, Mail, Key, 
  AlertTriangle, CheckCircle2, XCircle, Download, Upload,
  Trash2, History, ChevronRight, Loader2, Plus, Edit2, X
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { cn } from '../lib/utils';
import { format, addDays } from 'date-fns';

type Section = 'conta' | 'alertas' | 'dashboard' | 'valores' | 'pdf' | 'dados' | 'usuarios' | 'logs';

interface Config {
  valor_diaria_cheia: number;
  valor_meia_diaria: number;
  alerta_cnh_dias: number;
  alerta_equidade_percent: number;
  alerta_sem_viagem_dias: number;
  dashboard_top_n: number;
  dashboard_metrica_padrao: 'valor_total' | 'total_viagens';
  pdf_nome_setor: string;
  pdf_nome_gestor: string;
  nome_sistema: string;
}

export default function Configuracoes() {
  const [activeSection, setActiveSection] = useState<Section>('conta');
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const [unsavedChanges, setUnsavedChanges] = useState<Record<Section, boolean>>({
    conta: false, alertas: false, dashboard: false, valores: false, pdf: false, dados: false, usuarios: false, logs: false
  });
  const [logo, setLogo] = useState<string | null>(null);
  const [historico, setHistorico] = useState<any[]>([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [userForm, setUserForm] = useState({
    email: '',
    nome: '',
    matricula: '',
    password: '',
    role: 'gestor'
  });
  
  const queryClient = useQueryClient();
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = currentUser.role === 'admin';
  const isGestor = currentUser.role === 'gestor';
  const isOperador = currentUser.role === 'operador';
  const isGestorOrAbove = isAdmin || isGestor;

  // Forms
  const [passwordForm, setPasswordForm] = useState({
    senhaAtual: '',
    novoLogin: currentUser.email || '',
    novaMatricula: currentUser.matricula || '',
    novaSenha: '',
    confirmarSenha: ''
  });

  const [configForm, setConfigForm] = useState<Config>({
    valor_diaria_cheia: 230,
    valor_meia_diaria: 115,
    alerta_cnh_dias: 60,
    alerta_equidade_percent: 30,
    alerta_sem_viagem_dias: 30,
    dashboard_top_n: 0,
    dashboard_metrica_padrao: 'valor_total',
    pdf_nome_setor: 'Setor de Transporte',
    pdf_nome_gestor: '',
    nome_sistema: 'SEAD Transporte'
  });

  const { data: configData, isLoading: loadingConfig } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes'),
  });

  useEffect(() => {
    if (configData) {
      setConfigForm(configData);
    }
  }, [configData]);

  useEffect(() => {
    api.get('/configuracoes/logo').then(res => setLogo(res.logo));
    api.get('/configuracoes/historico').then(res => setHistorico(res));
  }, []);

  const updateConfigMutation = useMutation({
    mutationFn: (data: Partial<Config>) => api.put('/configuracoes', data),
    onSuccess: async (res) => {
      console.log('Configurações salvas com sucesso no servidor:', res);
      // CRÍTICO: invalidar cache para forçar GET novo
      await queryClient.invalidateQueries({ queryKey: ['configuracoes'] });
      
      setUnsavedChanges(prev => ({ ...prev, [activeSection]: false }));
      alert('Configurações salvas com sucesso!');
      
      // Atualizar histórico
      api.get('/configuracoes/historico').then(res => setHistorico(res));
    },
    onError: (err: any) => {
      console.error('Erro ao salvar configurações:', err);
      alert(err.response?.data?.error || 'Erro ao salvar');
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (data: any) => api.put('/configuracoes/senha', data),
    onSuccess: (res) => {
      localStorage.setItem('token', res.token);
      alert('Login e senha atualizados com sucesso! Você será redirecionado.');
      setTimeout(() => window.location.href = '/login', 2000);
    },
    onError: (err: any) => alert(err.response?.data?.error || 'Erro ao atualizar senha'),
  });

  const { data: usersList, refetch: refetchUsers } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api.get('/usuarios'),
    enabled: currentUser.role === 'admin'
  });

  const { data: auditLogs } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => api.get('/configuracoes/logs'),
    enabled: currentUser.role === 'admin' && activeSection === 'logs'
  });

  const saveUserMutation = useMutation({
    mutationFn: (data: any) => {
      if (editingUser) return api.put(`/usuarios/${editingUser.id}`, data);
      return api.post('/usuarios', data);
    },
    onSuccess: () => {
      refetchUsers();
      setUserModalOpen(false);
      setEditingUser(null);
      setUserForm({ email: '', nome: '', matricula: '', password: '', role: 'operador' });
      alert('Usuário salvo com sucesso!');
    },
    onError: (err: any) => alert(err.response?.data?.error || 'Erro ao salvar usuário')
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/usuarios/${id}`),
    onSuccess: () => {
      refetchUsers();
      alert('Usuário excluído com sucesso!');
    },
    onError: (err: any) => alert(err.response?.data?.error || 'Erro ao excluir usuário')
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) return alert('Arquivo muito grande (máx 500KB)');

    const formData = new FormData();
    formData.append('logo', file);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/configuracoes/logo', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) throw new Error('Falha no upload');
      
      const res = await api.get('/configuracoes/logo');
      setLogo(res.logo);
      alert('Logo atualizado!');
    } catch (err) {
      alert('Erro ao enviar logo');
    }
  };

  const handleBackup = async () => {
    try {
      const blob = await api.download('/configuracoes/backup');
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `backup_sead_${format(new Date(), 'yyyyMMdd')}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Erro ao gerar backup');
    }
  };

  const menuItems = [
    { id: 'conta', label: 'Conta e Segurança', icon: Lock },
    ...(isAdmin ? [
      { id: 'usuarios', label: 'Gestão de Usuários', icon: User },
      { id: 'logs', label: 'Logs de Auditoria', icon: History }
    ] : []),
    ...(isGestorOrAbove ? [
      { id: 'alertas', label: 'Alertas e Notificações', icon: Bell },
      { id: 'dashboard', label: 'Dashboard', icon: BarChart2 },
      { id: 'valores', label: 'Valores e Regras', icon: DollarSign },
      { id: 'pdf', label: 'Relatórios PDF', icon: FileText },
      { id: 'dados', label: 'Dados do Sistema', icon: Database },
    ] : []),
  ];

  const passwordStrength = () => {
    const s = passwordForm.novaSenha;
    if (!s) return 0;
    let score = 0;
    if (s.length >= 8) score += 2;
    if (/[0-9]/.test(s)) score += 1;
    if (/[A-Z]/.test(s)) score += 1;
    if (/[^a-zA-Z0-9]/.test(s)) score += 2;
    return Math.min(score, 6);
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'conta':
        return (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-600" />
                Informações da Conta
              </h3>
              <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-xl">
                  {currentUser.nome?.[0]}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-800">{currentUser.nome}</p>
                    <span className={cn(
                    "px-2 py-0.5 text-[10px] font-bold uppercase rounded-full",
                    currentUser.role === 'admin' ? "bg-rose-100 text-rose-700" :
                    currentUser.role === 'gestor' ? "bg-amber-100 text-amber-700" :
                    "bg-emerald-100 text-emerald-700"
                  )}>
                    {currentUser.role === 'admin' ? '🔴 Admin' : 
                     currentUser.role === 'gestor' ? '🟡 Gestor' : 
                     '🟢 Operador'}
                  </span>
                  </div>
                  <p className="text-sm text-slate-500">{currentUser.email}</p>
                </div>
              </div>
            </div>

            {isOperador && (
              <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl flex gap-4 items-start">
                <Shield className="w-6 h-6 text-blue-600 shrink-0" />
                <div>
                  <h4 className="font-bold text-blue-800 text-sm">PERFIL OPERADOR</h4>
                  <p className="text-xs text-blue-700 mt-1 leading-relaxed">
                    Você possui acesso de Operador. Pode lançar viagens, editar motoristas e gerar relatórios, 
                    mas não possui permissão para cancelar viagens, alterar disponibilidade de motoristas ou acessar configurações globais do sistema.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                Alterar Login e Senha
              </h3>
              <form onSubmit={(e) => { e.preventDefault(); changePasswordMutation.mutate(passwordForm); }} className="space-y-4 max-w-md">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Senha Atual</label>
                  <div className="relative">
                    <input 
                      type={showPasswords.current ? "text" : "password"}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none pr-10"
                      value={passwordForm.senhaAtual}
                      onChange={e => setPasswordForm({...passwordForm, senhaAtual: e.target.value})}
                    />
                    <button type="button" onClick={() => setShowPasswords(p => ({...p, current: !p.current}))} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPasswords.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Novo Login (E-mail)</label>
                  <input 
                    type="text"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={passwordForm.novoLogin}
                    onChange={e => setPasswordForm({...passwordForm, novoLogin: e.target.value})}
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Mínimo 4 caracteres, sem espaços</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Matrícula</label>
                  <input 
                    type="text"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={passwordForm.novaMatricula}
                    onChange={e => setPasswordForm({...passwordForm, novaMatricula: e.target.value})}
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Sua matrícula funcional vinculada ao login</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nova Senha</label>
                  <div className="relative">
                    <input 
                      type={showPasswords.new ? "text" : "password"}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none pr-10"
                      value={passwordForm.novaSenha}
                      onChange={e => setPasswordForm({...passwordForm, novaSenha: e.target.value})}
                    />
                    <button type="button" onClick={() => setShowPasswords(p => ({...p, new: !p.new}))} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPasswords.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="mt-2 flex gap-1 h-1.5">
                    {[1,2,3,4,5,6].map(i => (
                      <div key={i} className={cn("flex-1 rounded-full", i <= passwordStrength() ? "bg-blue-500" : "bg-slate-100")} />
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {passwordStrength() < 3 ? 'Fraca' : passwordStrength() < 5 ? 'Média' : 'Forte'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Confirmar Nova Senha</label>
                  <div className="relative">
                    <input 
                      type={showPasswords.confirm ? "text" : "password"}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none pr-10"
                      value={passwordForm.confirmarSenha}
                      onChange={e => setPasswordForm({...passwordForm, confirmarSenha: e.target.value})}
                    />
                    <button type="button" onClick={() => setShowPasswords(p => ({...p, confirm: !p.confirm}))} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPasswords.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1 py-2">
                  <div className="flex items-center gap-2 text-[11px]">
                    {passwordForm.novaSenha.length >= 8 ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <XCircle className="w-3 h-3 text-rose-500" />}
                    <span className={passwordForm.novaSenha.length >= 8 ? "text-emerald-600" : "text-slate-500"}>Mínimo 8 caracteres</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {/[0-9]/.test(passwordForm.novaSenha) ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <XCircle className="w-3 h-3 text-rose-500" />}
                    <span className={/[0-9]/.test(passwordForm.novaSenha) ? "text-emerald-600" : "text-slate-500"}>Pelo menos 1 número</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {/[a-zA-Z]/.test(passwordForm.novaSenha) ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <XCircle className="w-3 h-3 text-rose-500" />}
                    <span className={/[a-zA-Z]/.test(passwordForm.novaSenha) ? "text-emerald-600" : "text-slate-500"}>Pelo menos 1 letra</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {(passwordForm.novaSenha && passwordForm.novaSenha === passwordForm.confirmarSenha) ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <XCircle className="w-3 h-3 text-rose-500" />}
                    <span className={(passwordForm.novaSenha && passwordForm.novaSenha === passwordForm.confirmarSenha) ? "text-emerald-600" : "text-slate-500"}>Senhas conferem</span>
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={changePasswordMutation.isPending || (passwordForm.novaSenha && (passwordForm.novaSenha.length < 8 || passwordForm.novaSenha !== passwordForm.confirmarSenha))}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg font-bold hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {changePasswordMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Salvar Alterações
                </button>
              </form>
            </div>
          </div>
        );

      case 'alertas':
        return (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Bell className="w-5 h-5 text-blue-600" />
                Alertas de CNH
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Alertar quando CNH vencer em</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="number" 
                      className="w-24 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      value={isNaN(configForm.alerta_cnh_dias) ? '' : configForm.alerta_cnh_dias}
                      onChange={e => { 
                        const val = parseInt(e.target.value);
                        setConfigForm({...configForm, alerta_cnh_dias: val}); 
                        setUnsavedChanges({...unsavedChanges, alertas: true}); 
                      }}
                    />
                    <span className="text-slate-600 font-medium">dias de antecedência</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2 italic">
                    Atualmente alertando para vencimentos até {format(addDays(new Date(), configForm.alerta_cnh_dias), 'dd/MM/yyyy')}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                Alertas de Equidade
              </h3>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Alertar quando motorista ultrapassar</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="number" 
                      className="w-24 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      value={isNaN(configForm.alerta_equidade_percent) ? '' : configForm.alerta_equidade_percent}
                      onChange={e => { 
                        const val = parseInt(e.target.value);
                        setConfigForm({...configForm, alerta_equidade_percent: val}); 
                        setUnsavedChanges({...unsavedChanges, alertas: true}); 
                      }}
                    />
                    <span className="text-slate-600 font-medium">% acima da média do grupo</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Ajuda a identificar motoristas com ganhos desproporcionais.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Alertar quando motorista ficar sem viagem por mais de</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="number" 
                      className="w-24 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      value={isNaN(configForm.alerta_sem_viagem_dias) ? '' : configForm.alerta_sem_viagem_dias}
                      onChange={e => { 
                        const val = parseInt(e.target.value);
                        setConfigForm({...configForm, alerta_sem_viagem_dias: val}); 
                        setUnsavedChanges({...unsavedChanges, alertas: true}); 
                      }}
                    />
                    <span className="text-slate-600 font-medium">dias</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Ajuda a identificar motoristas esquecidos na escala.
                  </p>
                </div>
              </div>
              <div className="mt-8 pt-6 border-t border-slate-100">
                <button 
                  onClick={() => updateConfigMutation.mutate(configForm)}
                  className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  Salvar Alertas
                </button>
              </div>
            </div>
          </div>
        );

      case 'dashboard':
        return (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-blue-600" />
              Exibição do Gráfico de Ranking
            </h3>
            <div className="space-y-8">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-3">Quantidade de motoristas no gráfico</label>
                <div className="flex flex-wrap gap-2">
                  {[5, 10, 15, 0].map(n => (
                    <button
                      key={n}
                      onClick={() => { setConfigForm({...configForm, dashboard_top_n: n}); setUnsavedChanges({...unsavedChanges, dashboard: true}); }}
                      className={cn(
                        "px-4 py-2 rounded-lg text-sm font-bold transition-all",
                        configForm.dashboard_top_n === n 
                          ? "bg-blue-600 text-white shadow-md shadow-blue-200" 
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      {n === 0 ? 'Todos' : `Top ${n}`}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Recomendado: Top 10 ou Top 15 para melhor visualização.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-3">Métrica principal do ranking</label>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="radio" 
                      name="metrica" 
                      className="w-4 h-4 text-blue-600"
                      checked={configForm.dashboard_metrica_padrao === 'valor_total'}
                      onChange={() => { setConfigForm({...configForm, dashboard_metrica_padrao: 'valor_total'}); setUnsavedChanges({...unsavedChanges, dashboard: true}); }}
                    />
                    <span className="text-sm text-slate-700 group-hover:text-slate-900">Valor total em R$ (recomendado)</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="radio" 
                      name="metrica" 
                      className="w-4 h-4 text-blue-600"
                      checked={configForm.dashboard_metrica_padrao === 'total_viagens'}
                      onChange={() => { setConfigForm({...configForm, dashboard_metrica_padrao: 'total_viagens'}); setUnsavedChanges({...unsavedChanges, dashboard: true}); }}
                    />
                    <span className="text-sm text-slate-700 group-hover:text-slate-900">Quantidade de viagens</span>
                  </label>
                </div>
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100">
              <button 
                onClick={() => updateConfigMutation.mutate(configForm)}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors"
              >
                <Save className="w-4 h-4" />
                Salvar Dashboard
              </button>
            </div>
          </div>
        );

      case 'valores':
        return (
          <div className="space-y-6">
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex gap-4 items-start">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <div>
                <h4 className="font-bold text-amber-800 text-sm">ATENÇÃO — IMPACTO FINANCEIRO</h4>
                <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                  Alterar estes valores afeta o cálculo de TODAS as novas viagens cadastradas a partir de hoje. 
                  Viagens já registradas NÃO são recalculadas. Faça isso apenas após decreto ou portaria oficial de reajuste.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-blue-600" />
                Valores e Regras Financeiras
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Valor da Diária Cheia (R$)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">R$</span>
                    <input 
                      type="number" 
                      step="0.01"
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                      value={isNaN(configForm.valor_diaria_cheia) ? '' : configForm.valor_diaria_cheia}
                      onChange={e => { 
                        const val = parseFloat(e.target.value);
                        setConfigForm({...configForm, valor_diaria_cheia: val}); 
                        setUnsavedChanges({...unsavedChanges, valores: true}); 
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">Aplicado em: todos os dias da viagem exceto o último</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Valor da Meia Diária — Retorno (R$)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">R$</span>
                    <input 
                      type="number" 
                      step="0.01"
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                      value={isNaN(configForm.valor_meia_diaria) ? '' : configForm.valor_meia_diaria}
                      onChange={e => { 
                        const val = parseFloat(e.target.value);
                        setConfigForm({...configForm, valor_meia_diaria: val}); 
                        setUnsavedChanges({...unsavedChanges, valores: true}); 
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">Aplicado em: sempre no último dia (dia de retorno)</p>
                </div>
              </div>

              <div className="mt-8 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Simulação com os novos valores:</h4>
                <div className="space-y-2 font-mono text-sm text-slate-600">
                  <div className="flex justify-between">
                    <span>Viagem de 1 dia:</span>
                    <span className="font-bold text-blue-700">R$ {configForm.valor_meia_diaria.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Viagem de 2 dias:</span>
                    <span className="font-bold text-blue-700">R$ {(configForm.valor_diaria_cheia + configForm.valor_meia_diaria).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Viagem de 3 dias:</span>
                    <span className="font-bold text-blue-700">R$ {(2 * configForm.valor_diaria_cheia + configForm.valor_meia_diaria).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Viagem de 5 dias:</span>
                    <span className="font-bold text-blue-700">R$ {(4 * configForm.valor_diaria_cheia + configForm.valor_meia_diaria).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100">
                <button 
                  onClick={() => {
                    if (confirm(`Tem certeza? Os novos valores serão:\nDiária cheia: R$ ${configForm.valor_diaria_cheia.toFixed(2)}\nMeia diária: R$ ${configForm.valor_meia_diaria.toFixed(2)}\nEsta ação não recalcula viagens já registradas.`)) {
                      updateConfigMutation.mutate(configForm);
                    }
                  }}
                  className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  Salvar Valores
                </button>
              </div>
            </div>
          </div>
        );

      case 'pdf':
        return (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Identidade do Sistema e Relatórios
            </h3>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Nome do Sistema (Ex: SEAD Transporte)</label>
                <input 
                  type="text" 
                  maxLength={100}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={configForm.nome_sistema}
                  onChange={e => { setConfigForm({...configForm, nome_sistema: e.target.value}); setUnsavedChanges({...unsavedChanges, pdf: true}); }}
                />
                <p className="text-[10px] text-slate-400 mt-1">Este nome aparecerá no login, sidebar e títulos de relatórios.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Nome do Setor (cabeçalho PDF)</label>
                <input 
                  type="text" 
                  maxLength={150}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={configForm.pdf_nome_setor}
                  onChange={e => { setConfigForm({...configForm, pdf_nome_setor: e.target.value}); setUnsavedChanges({...unsavedChanges, pdf: true}); }}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Nome do Gestor Responsável (rodapé)</label>
                <input 
                  type="text" 
                  maxLength={150}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={configForm.pdf_nome_gestor}
                  onChange={e => { setConfigForm({...configForm, pdf_nome_gestor: e.target.value}); setUnsavedChanges({...unsavedChanges, pdf: true}); }}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Logo do Órgão</label>
                {logo ? (
                  <div className="flex items-center gap-4 p-4 border border-slate-200 rounded-xl">
                    <img src={logo} alt="Logo" className="h-10 object-contain" />
                    <div className="flex-1">
                      <p className="text-xs font-bold text-slate-700">Logo Atual</p>
                      <p className="text-[10px] text-slate-400">PNG/JPG · Máx 500KB</p>
                    </div>
                    <button 
                      onClick={async () => { if(confirm('Remover logo?')) { await api.delete('/configuracoes/logo'); setLogo(null); } }}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-200 rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-all cursor-pointer group">
                    <Upload className="w-8 h-8 text-slate-300 group-hover:text-blue-500 mb-2" />
                    <p className="text-sm font-bold text-slate-500 group-hover:text-blue-700">Clique para enviar logo</p>
                    <p className="text-[10px] text-slate-400">PNG ou JPG · máximo 500KB</p>
                    <input type="file" className="hidden" accept="image/png,image/jpeg" onChange={handleLogoUpload} />
                  </label>
                )}
              </div>

              <div className="mt-8 p-6 bg-slate-900 rounded-xl">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase mb-4">Preview do Cabeçalho do PDF:</h4>
                <div className="bg-white p-4 rounded shadow-lg flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {logo ? <img src={logo} className="h-8" /> : <div className="w-12 h-8 bg-slate-100 rounded border border-dashed border-slate-300" />}
                    <div className="border-l border-slate-200 pl-3">
                      <p className="text-[10px] font-bold text-slate-800 leading-tight">GOVERNO DE GOIÁS</p>
                      <p className="text-[9px] text-slate-600 leading-tight uppercase">{configForm.pdf_nome_setor || 'NOME DO SETOR'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[8px] text-slate-400">Relatório Gerencial</p>
                    <p className="text-[9px] font-bold text-slate-800">{format(new Date(), 'dd/MM/yyyy')}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100">
              <button 
                onClick={() => updateConfigMutation.mutate(configForm)}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors"
              >
                <Save className="w-4 h-4" />
                Salvar Configurações do PDF
              </button>
            </div>
          </div>
        );

      case 'usuarios':
        return (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-600" />
                  Gestão de Usuários
                </h3>
                <button 
                  onClick={() => { setEditingUser(null); setUserForm({ email: '', nome: '', matricula: '', password: '', role: 'operador' }); setUserModalOpen(true); }}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> Novo Usuário
                </button>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase text-xs">Nome</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase text-xs">E-mail / Login</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase text-xs">Matrícula</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase text-xs">Perfil</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase text-xs text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersList?.map((u: any) => (
                      <tr key={u.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-medium text-slate-800">{u.nome}</td>
                        <td className="py-3 px-4 text-slate-600">{u.email}</td>
                        <td className="py-3 px-4 text-slate-600 font-mono">{u.matricula || '-'}</td>
                        <td className="py-3 px-4">
                          <span className={cn(
                            "px-2 py-1 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 w-fit",
                            u.role === 'admin' ? "bg-rose-100 text-rose-700" : 
                            u.role === 'gestor' ? "bg-amber-100 text-amber-700" :
                            "bg-emerald-100 text-emerald-700"
                          )}>
                            {u.role === 'admin' ? '🔴 Admin' : 
                             u.role === 'gestor' ? '🟡 Gestor' : 
                             '🟢 Operador'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => { setEditingUser(u); setUserForm({ email: u.email, nome: u.nome, matricula: u.matricula || '', password: '', role: u.role }); setUserModalOpen(true); }}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {u.id !== currentUser.id && (
                              <button 
                                onClick={() => { if(confirm(`Excluir usuário ${u.nome}?`)) deleteUserMutation.mutate(u.id); }}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'logs':
        return (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <History className="w-5 h-5 text-blue-600" />
                Logs de Auditoria do Sistema
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase">Data/Hora</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase">Usuário</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase">Módulo</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase">Ação</th>
                      <th className="py-3 px-4 font-bold text-slate-500 uppercase">Detalhes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs?.map((log: any) => (
                      <tr key={log.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {format(new Date(log.timestamp), 'dd/MM/yy HH:mm:ss')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-700">{log.usuario_nome || 'Sistema'}</span>
                            <span className="text-[10px] text-slate-400">{log.usuario_matricula || '-'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold uppercase">
                            {log.tabela}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                            log.acao === 'CREATE' ? "bg-emerald-100 text-emerald-700" :
                            log.acao === 'DELETE' ? "bg-rose-100 text-rose-700" :
                            log.acao === 'CANCEL' ? "bg-amber-100 text-amber-700" :
                            "bg-blue-100 text-blue-700"
                          )}>
                            {log.acao}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="max-w-xs truncate text-slate-500" title={log.dados_novos || log.dados_anteriores}>
                            ID: {log.registro_id} {log.dados_novos ? `| Novos: ${log.dados_novos}` : ''}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'dados':
        return (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Download className="w-5 h-5 text-blue-600" />
                Exportar Backup
              </h3>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Gere um arquivo JSON com todos os dados do sistema. Use para guardar um backup antes de atualizações. 
                O arquivo inclui: motoristas, viagens, destinos e configurações. Senhas NÃO são incluídas.
              </p>
              <button 
                onClick={handleBackup}
                className="flex items-center gap-2 bg-slate-800 text-white px-6 py-2.5 rounded-lg font-bold hover:bg-slate-900 transition-colors"
              >
                <Download className="w-4 h-4" />
                Baixar Backup JSON
              </button>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                Importar Dados do Excel
              </h3>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Migre dados de planilhas Excel existentes para o sistema. 
                Formato esperado: Aba "Motoristas" (Nome, Matrícula, Status) e Aba "Viagens" (Motorista, Destino, Saída, Retorno).
              </p>
              <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-200 rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-all cursor-pointer group">
                <Upload className="w-8 h-8 text-slate-300 group-hover:text-blue-500 mb-2" />
                <p className="text-sm font-bold text-slate-500 group-hover:text-blue-700">Selecionar arquivo .xlsx</p>
                <input type="file" className="hidden" accept=".xlsx" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const formData = new FormData();
                    formData.append('file', file);
                    api.post('/configuracoes/importar', formData).then(res => {
                      alert(`Importação concluída!\nMotoristas: ${res.importados_motoristas}\nViagens: ${res.importados_viagens}\nErros: ${res.erros}`);
                    }).catch(err => alert('Erro na importação'));
                  }
                }} />
              </label>
              <div className="mt-4 bg-amber-50 p-3 rounded-lg border border-amber-100">
                <p className="text-[10px] text-amber-700 flex items-center gap-2">
                  <AlertTriangle className="w-3 h-3" />
                  A importação não apaga dados existentes. Registros duplicados serão ignorados.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                <History className="w-5 h-5 text-blue-600" />
                Histórico de Alterações
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="py-2 px-3 font-bold text-slate-500 uppercase">Data/Hora</th>
                      <th className="py-2 px-3 font-bold text-slate-500 uppercase">Campo</th>
                      <th className="py-2 px-3 font-bold text-slate-500 uppercase">Anterior</th>
                      <th className="py-2 px-3 font-bold text-slate-500 uppercase">Novo</th>
                      <th className="py-2 px-3 font-bold text-slate-500 uppercase">Usuário</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historico.map((h, i) => (
                      <tr key={i} className="border-b border-slate-50 hover:bg-slate-50">
                        <td className="py-2 px-3 text-slate-500">{format(new Date(h.alterado_em), 'dd/MM/yy HH:mm')}</td>
                        <td className="py-2 px-3 font-bold text-slate-700">{h.campo}</td>
                        <td className="py-2 px-3 text-slate-400 line-through">{h.valor_antigo}</td>
                        <td className="py-2 px-3 text-blue-600 font-bold">{h.valor_novo}</td>
                        <td className="py-2 px-3 text-slate-600">{h.usuario_nome}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-800">Configurações</h1>
        <p className="text-slate-500 mt-1">Personalize o comportamento do sistema e gerencie dados</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Menu */}
        <div className="w-full lg:w-64 shrink-0">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden sticky top-8">
            <nav className="p-2 space-y-1">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id as Section)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all",
                    activeSection === item.id 
                      ? "bg-blue-50 text-blue-700 border-l-4 border-blue-600" 
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                  )}
                >
                  <item.icon className={cn("w-4 h-4", activeSection === item.id ? "text-blue-600" : "text-slate-400")} />
                  {item.label}
                  {unsavedChanges[item.id as Section] && (
                    <div className="ml-auto w-2 h-2 bg-orange-500 rounded-full" />
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          {loadingConfig ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
          ) : renderSection()}
        </div>
      </div>
      {/* User Management Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">
                {editingUser ? 'Editar Usuário' : 'Novo Usuário'}
              </h3>
              <button onClick={() => setUserModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); saveUserMutation.mutate(userForm); }} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome Completo</label>
                <input 
                  required
                  type="text"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={userForm.nome}
                  onChange={e => setUserForm({...userForm, nome: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">E-mail / Login</label>
                <input 
                  required
                  type="text"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={userForm.email}
                  onChange={e => setUserForm({...userForm, email: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Matrícula</label>
                <input 
                  required
                  type="text"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={userForm.matricula}
                  onChange={e => setUserForm({...userForm, matricula: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  {editingUser ? 'Nova Senha (deixe em branco para manter)' : 'Senha'}
                </label>
                <input 
                  required={!editingUser}
                  type="password"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={userForm.password}
                  onChange={e => setUserForm({...userForm, password: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Perfil de Acesso</label>
                <select 
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  value={userForm.role}
                  onChange={e => setUserForm({...userForm, role: e.target.value})}
                >
                  <option value="operador">Operador (Acesso Básico)</option>
                  <option value="gestor">Gestor (Operacional Completo)</option>
                  <option value="admin">Administrador (Acesso Total)</option>
                </select>
              </div>
              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="flex-1 px-4 py-2 border border-slate-200 rounded-lg font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={saveUserMutation.isPending}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saveUserMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
