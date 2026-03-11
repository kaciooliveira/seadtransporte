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
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine, PieChart, Pie } from 'recharts';
import { Users, Map, DollarSign, TrendingUp, AlertTriangle, Download } from 'lucide-react';
import { useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function Dashboard() {
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());

  const { data: stats, isLoading, isFetching } = useQuery({
    queryKey: ['dashboard-stats', month, year],
    queryFn: () => api.get(`/dashboard/stats?month=${month}&year=${year}`),
    placeholderData: keepPreviousData
  });

  const { data: config } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes').then(res => res.data)
  });

  const { data: motoristasList } = useQuery({
    queryKey: ['motoristas'],
    queryFn: () => api.get('/motoristas').then(res => res.data)
  });

  if (isLoading) return <div className="p-8 text-center text-slate-500">Carregando dashboard...</div>;

  const cnhVencidas = motoristasList?.filter((m: any) => {
    if (!m.cnh_vencimento) return false;
    const vencimento = new Date(m.cnh_vencimento);
    return vencimento < new Date();
  }) || [];

  const cnhAVencer = motoristasList?.filter((m: any) => {
    if (!m.cnh_vencimento) return false;
    const vencimento = new Date(m.cnh_vencimento);
    const hoje = new Date();
    const trintaDias = new Date();
    trintaDias.setDate(hoje.getDate() + 30);
    return vencimento >= hoje && vencimento <= trintaDias;
  }) || [];

  const equidadeThreshold = (config?.alerta_equidade_percent || 30) / 100;

  const getEquidadeColor = (valor: number, media: number) => {
    if (valor === 0) return '#94a3b8'; // slate-400
    if (media === 0) return '#10b981'; // green
    const diff = (valor - media) / media;
    if (diff > equidadeThreshold) return '#ef4444'; // red
    if (diff < -equidadeThreshold) return '#10b981'; // green
    return '#f59e0b'; // yellow
  };

  const getEquidadeStatus = (valor: number, media: number) => {
    if (valor === 0) return 'Ainda não possui valor';
    if (media === 0) return 'Abaixo da média';
    const diff = (valor - media) / media;
    if (diff > equidadeThreshold) return 'Acima da média (Poupar)';
    if (diff < -equidadeThreshold) return 'Abaixo da média (Priorizar)';
    return 'Equilibrado';
  };

  let activeRanking = stats?.ranking || [];
  
  // Sort: Active and Travels first, then others (Vacation, Inactive, Doesn't Travel)
  activeRanking = [...activeRanking].sort((a, b) => {
    const aIsActiveAndTravels = a.status === 'Ativo' && !a.nao_viaja;
    const bIsActiveAndTravels = b.status === 'Ativo' && !b.nao_viaja;
    
    if (aIsActiveAndTravels && !bIsActiveAndTravels) return -1;
    if (!aIsActiveAndTravels && bIsActiveAndTravels) return 1;
    
    const metric = config?.dashboard_metrica_padrao === 'total_viagens' ? 'viagens' : 'total_rs';
    return b[metric] - a[metric];
  });

  if (config?.dashboard_top_n > 0) {
    activeRanking = activeRanking.slice(0, config.dashboard_top_n);
  }

  const CustomYAxisTick = (props: any) => {
    const { x, y, payload } = props;
    const motorista = activeRanking.find((m: any) => m.nome === payload.value);
    
    let label = payload.value;
    if (motorista?.status === 'Férias') label += ' | FÉRIAS';
    else if (motorista?.nao_viaja) label += ' | NÃO VIAJA';
    
    return (
      <g transform={`translate(${x},${y})`}>
        <text 
          x={-10} 
          y={0} 
          dy={4} 
          textAnchor="end" 
          fill="#334155" 
          fontSize={11} 
          fontWeight={motorista?.status === 'Férias' || motorista?.nao_viaja ? 'bold' : 'normal'}
        >
          {label}
        </text>
      </g>
    );
  };

  const motoristasAcimaMedia = activeRanking.filter((r: any) => {
    if (!stats?.mediaPorMotorista || stats.mediaPorMotorista === 0 || r.status !== 'Ativo' || r.nao_viaja) return false;
    const diff = (r.total_rs - stats.mediaPorMotorista) / stats.mediaPorMotorista;
    return diff > equidadeThreshold;
  });

  const prioridades = [...activeRanking]
    .filter((r: any) => r.status === 'Ativo' && !r.nao_viaja)
    .sort((a, b) => a.total_rs - b.total_rs)
    .slice(0, 3);

  const pieData = activeRanking.map((r: any) => ({
    name: r.nome,
    value: r.viagens
  })).filter((d: any) => d.value > 0);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658'];

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text('Relatório de Diárias', 14, 15);
    
    autoTable(doc, {
      head: [['Motorista', 'Viagens', 'D. Cheias', 'Meias D.', 'Total R$']],
      body: activeRanking.map((r: any) => [
        r.nome,
        r.viagens,
        r.dias_cheios,
        r.meias_diarias,
        formatCurrency(r.total_rs)
      ]),
      startY: 20,
    });
    
    doc.save('dashboard.pdf');
  };

  return (
    <div className="space-y-6">
      {/* Notification Bar */}
      <div className="space-y-3">
        {motoristasAcimaMedia.length > 0 && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-center gap-3 text-red-700">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">
              <span className="font-bold">Alerta de Equidade:</span> {motoristasAcimaMedia.map(m => m.nome).join(', ')} {motoristasAcimaMedia.length > 1 ? 'estão' : 'está'} significativamente acima da média. Considere priorizar outros motoristas nas próximas escalas para equilibrar as diárias.
            </p>
          </div>
        )}

        {cnhVencidas.length > 0 && (
          <div className="bg-red-100 border border-red-300 p-4 rounded-xl flex items-center gap-3 text-red-800">
            <AlertTriangle className="w-5 h-5" />
            <p className="text-sm font-medium">
              <span className="font-bold">CNH Vencida:</span> {cnhVencidas.map((m: any) => m.nome).join(', ')}. Regularização necessária imediata.
            </p>
          </div>
        )}

        {cnhAVencer.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex items-center gap-3 text-amber-700">
            <AlertTriangle className="w-5 h-5" />
            <p className="text-sm font-medium">
              <span className="font-bold">CNH a Vencer (30 dias):</span> {cnhAVencer.map((m: any) => m.nome).join(', ')}.
            </p>
          </div>
        )}
      </div>

      {/* Header & Filters */}
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="flex gap-4 items-center">
          <select 
            value={month} 
            onChange={(e) => setMonth(Number(e.target.value))}
            className="border-slate-300 rounded-md text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {format(new Date(2024, i, 1), 'MMMM', { locale: ptBR })}
              </option>
            ))}
          </select>
          <select 
            value={year} 
            onChange={(e) => setYear(Number(e.target.value))}
            className="border-slate-300 rounded-md text-sm"
          >
            {[2023, 2024, 2025, 2026].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <button onClick={exportPDF} className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-sm font-medium transition-colors">
          <Download className="w-4 h-4" />
          Exportar PDF
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Motoristas Ativos</p>
            <p className="text-2xl font-bold text-slate-800">{stats?.totalMotoristasAtivos}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-lg">
            <Map className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Viagens no Mês</p>
            <p className="text-2xl font-bold text-slate-800">{stats?.totalViagens}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Total em Diárias</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(stats?.totalRs || 0)}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
          <div className="p-3 bg-amber-100 text-amber-600 rounded-lg">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Média por Motorista</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(stats?.mediaPorMotorista || 0)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ranking Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">
            Ranking de Motoristas ({config?.dashboard_metrica_padrao === 'total_viagens' ? 'Viagens' : 'R$'})
          </h3>
          <div className="h-[600px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeRanking} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={(val) => config?.dashboard_metrica_padrao === 'total_viagens' ? val.toString() : `R$ ${val}`} />
                <YAxis 
                  dataKey="nome" 
                  type="category" 
                  width={100} 
                  tick={<CustomYAxisTick />} 
                />
                <Tooltip 
                  formatter={(value: number) => config?.dashboard_metrica_padrao === 'total_viagens' ? value : formatCurrency(value)}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                {config?.dashboard_metrica_padrao !== 'total_viagens' && (
                  <ReferenceLine x={stats?.mediaPorMotorista} stroke="#64748b" strokeDasharray="3 3" label={{ position: 'top', value: 'Média', fill: '#64748b', fontSize: 12 }} />
                )}
                <Bar dataKey={config?.dashboard_metrica_padrao === 'total_viagens' ? 'viagens' : 'total_rs'} radius={[0, 4, 4, 0]}>
                  {activeRanking.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={getEquidadeColor(entry.total_rs, stats?.mediaPorMotorista || 0)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Proporção de Viagens & Índice de Equidade */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Proporção de Viagens</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5}>
                    {pieData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Próxima Escala (Prioridades)</h3>
            <div className="space-y-3">
              {prioridades.map((p: any, idx: number) => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-700">{p.nome}</p>
                      <p className="text-[10px] text-slate-500 uppercase">Acumulado: {formatCurrency(p.total_rs)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                      PRIORIDADE
                    </span>
                  </div>
                </div>
              ))}
              <p className="text-[10px] text-slate-400 italic text-center mt-2">
                Sugestão baseada nos menores valores acumulados no mês.
              </p>
            </div>
          </div>
          
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Índice de Equidade</h3>
            <div className="w-full bg-slate-200 rounded-full h-4 mb-2">
              <div 
                className={`h-4 rounded-full transition-all duration-500 ${
                  stats?.equidade?.status.includes('ÓTIMA') ? 'bg-emerald-500' : 
                  stats?.equidade?.status === 'REGULAR' ? 'bg-amber-500' : 'bg-red-500'
                }`} 
                style={{ 
                  width: stats?.equidade?.status.includes('ÓTIMA') ? '100%' : 
                         stats?.equidade?.status === 'REGULAR' ? '60%' : '30%' 
                }}
              ></div>
            </div>
            <p className="text-sm font-medium" style={{ 
              color: stats?.equidade?.status.includes('ÓTIMA') ? '#10b981' : 
                     stats?.equidade?.status === 'REGULAR' ? '#f59e0b' : '#ef4444'
            }}>
              {stats?.equidade?.status || 'Calculando...'}
            </p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800">Resumo de Motoristas</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Motorista</th>
                <th className="px-6 py-3 text-center">Viagens</th>
                <th className="px-6 py-3 text-center">Diárias Cheias</th>
                <th className="px-6 py-3 text-center">Meias Diárias</th>
                <th className="px-6 py-3 text-right">Total R$</th>
                <th className="px-6 py-3 text-center">Status Equidade</th>
              </tr>
            </thead>
            <tbody>
              {activeRanking.map((row: any) => {
                const isFerias = row.status === 'Férias';
                const naoViaja = !!row.nao_viaja;
                const isEligible = row.status === 'Ativo' && !naoViaja;

                return (
                  <tr key={row.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${isFerias ? 'bg-blue-50/30' : naoViaja ? 'bg-slate-50' : 'bg-white'}`}>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-700">
                          {row.nome}
                          {isFerias && <span className="text-slate-400 font-normal"> | FÉRIAS</span>}
                          {naoViaja && <span className="text-slate-400 font-normal"> | NÃO VIAJA</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">{row.viagens}</td>
                    <td className="px-6 py-4 text-center">{row.dias_cheios}</td>
                    <td className="px-6 py-4 text-center">{row.meias_diarias}</td>
                    <td className="px-6 py-4 text-right font-semibold text-slate-700">{formatCurrency(row.total_rs)}</td>
                    <td className="px-6 py-4 text-center">
                      {isEligible ? (
                        <span 
                          className="px-2.5 py-1 rounded-full text-xs font-medium"
                          style={{
                            backgroundColor: `${getEquidadeColor(row.total_rs, stats?.mediaPorMotorista || 0)}20`,
                            color: getEquidadeColor(row.total_rs, stats?.mediaPorMotorista || 0)
                          }}
                        >
                          {getEquidadeStatus(row.total_rs, stats?.mediaPorMotorista || 0)}
                        </span>
                      ) : (
                        <span className="text-slate-300 italic text-[10px] uppercase">N/A</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
