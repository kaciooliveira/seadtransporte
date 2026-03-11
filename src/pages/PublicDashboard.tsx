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
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Users, Map, DollarSign, TrendingUp } from 'lucide-react';
import { useState } from 'react';

export default function PublicDashboard() {
  const [month] = useState(new Date().getMonth() + 1);
  const [year] = useState(new Date().getFullYear());

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats', month, year],
    queryFn: () => api.get(`/dashboard/stats?month=${month}&year=${year}`),
    refetchInterval: 5000
  });

  if (isLoading) return <div className="p-8 text-center text-slate-500">Carregando painel público...</div>;

  const activeRanking = [...(stats?.ranking || [])].sort((a, b) => {
    const aIsActiveAndTravels = a.status === 'Ativo' && !a.nao_viaja;
    const bIsActiveAndTravels = b.status === 'Ativo' && !b.nao_viaja;
    
    if (aIsActiveAndTravels && !bIsActiveAndTravels) return -1;
    if (!aIsActiveAndTravels && bIsActiveAndTravels) return 1;
    
    return b.total_rs - a.total_rs;
  });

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

  const media = stats?.mediaPorMotorista || 0;

  const getEquidadeColor = (valor: number) => {
    if (valor === 0) return '#94a3b8'; // slate-400
    if (media === 0) return '#10b981';
    const diff = (valor - media) / media;
    if (diff > 0.15) return '#ef4444';
    if (diff < -0.15) return '#10b981';
    return '#f59e0b';
  };

  const StatusIcon = ({ valor }: { valor: number }) => {
    const color = getEquidadeColor(valor);
    return <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color }} />;
  };

  return (
    <div className="p-8 space-y-6 bg-slate-50 min-h-screen">
      <h1 className="text-2xl font-bold text-slate-800">SEAD Transporte — Painel de Transparência</h1>
      
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Motoristas</p>
          <p className="text-2xl font-bold text-slate-800">{stats?.totalMotoristasAtivos}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Viagens</p>
          <p className="text-2xl font-bold text-slate-800">{stats?.totalViagens}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Total R$</p>
          <p className="text-2xl font-bold text-slate-800">{formatCurrency(stats?.totalRs || 0)}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Equidade</p>
          <p className="text-2xl font-bold text-red-600 uppercase">{stats?.equidade?.status ?? '—'}</p>
        </div>
      </div>

      {/* Ranking Chart */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <h3 className="text-lg font-semibold text-slate-800 mb-6">Ranking Mensal</h3>
        <div className="h-[600px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={activeRanking} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tickFormatter={(val) => `R$ ${val}`} />
              <YAxis 
                dataKey="nome" 
                type="category" 
                width={100} 
                tick={<CustomYAxisTick />} 
              />
              <Tooltip formatter={(value: number) => formatCurrency(value)} />
              <Bar dataKey="total_rs" radius={[0, 4, 4, 0]}>
                {activeRanking.map((entry: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={getEquidadeColor(entry.total_rs)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detalhamento Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800">Detalhamento</h3>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-500 uppercase bg-slate-50">
            <tr>
              <th className="px-6 py-3">#</th>
              <th className="px-6 py-3">Motorista</th>
              <th className="px-6 py-3">Total R$</th>
              <th className="px-6 py-3">Viagens</th>
              <th className="px-6 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {activeRanking.map((row: any, i: number) => {
              const isFerias = row.status === 'Férias';
              const naoViaja = !!row.nao_viaja;
              const isEligible = row.status === 'Ativo' && !naoViaja;

              return (
                <tr key={row.id} className={`border-b border-slate-100 ${isFerias ? 'bg-blue-50/30' : naoViaja ? 'bg-slate-50' : ''}`}>
                  <td className="px-6 py-4">{i + 1}</td>
                  <td className="px-6 py-4 font-medium">
                    {row.nome}
                    {isFerias && <span className="text-slate-400 font-normal text-xs"> | FÉRIAS</span>}
                    {naoViaja && <span className="text-slate-400 font-normal text-xs"> | NÃO VIAJA</span>}
                  </td>
                  <td className="px-6 py-4">{formatCurrency(row.total_rs)}</td>
                  <td className="px-6 py-4">{row.viagens}</td>
                  <td className="px-6 py-4">
                    {isEligible ? <StatusIcon valor={row.total_rs} /> : <span className="text-slate-300 italic text-[10px]">N/A</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
