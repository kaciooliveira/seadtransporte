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
import { useQuery } from '@tanstack/react-query';
import { 
  Download, FileText, Calendar, Users, MapPin, 
  TrendingUp, BarChart3, LineChart as LineChartIcon, 
  Filter, ChevronDown, ChevronUp, Search, Info, AlertCircle 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, LineChart, Line, Legend, ReferenceLine 
} from 'recharts';
import { format, startOfMonth, endOfMonth, subMonths, getYear, getMonth, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/utils';
import { gerarPDFRelatorio } from '../utils/pdfGenerator';
import { motion, AnimatePresence } from 'motion/react';

// Componente de Card KPI com animação
const KPICard = ({ title, value, icon: Icon, color, borderTopColor }: any) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className={`bg-white p-6 rounded-xl shadow-sm border border-slate-200 border-t-4 ${borderTopColor}`}
  >
    <div className="flex justify-between items-start mb-4">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
    </div>
    <div>
      <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
      <h3 className="text-2xl font-bold text-slate-800 font-mono">{value}</h3>
    </div>
  </motion.div>
);

// Componente de Tabela de Motoristas
const TabelaMotoristas = ({ dados, detalhada, onSort, sortConfig }: any) => {
  const renderSortIcon = (field: string) => {
    if (sortConfig?.field !== field) return <ChevronDown className="w-3 h-3 opacity-20" />;
    return sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-semibold">#</th>
              <th className="px-6 py-4 font-semibold cursor-pointer" onClick={() => onSort('nome')}>
                <div className="flex items-center gap-1">Motorista {renderSortIcon('nome')}</div>
              </th>
              <th className="px-6 py-4 font-semibold text-center cursor-pointer" onClick={() => onSort('total_viagens')}>
                <div className="flex items-center justify-center gap-1">Viagens {renderSortIcon('total_viagens')}</div>
              </th>
              <th className="px-6 py-4 font-semibold text-center">D. Cheias</th>
              <th className="px-6 py-4 font-semibold text-center">Meias</th>
              <th className="px-6 py-4 font-semibold text-right cursor-pointer" onClick={() => onSort('total_reais')}>
                <div className="flex items-center justify-end gap-1">Total R$ {renderSortIcon('total_reais')}</div>
              </th>
              {detalhada && <th className="px-6 py-4 font-semibold text-center">Recusas</th>}
              <th className="px-6 py-4 font-semibold text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dados?.map((r: any, i: number) => (
              <tr 
                key={r.id} 
                className={`hover:bg-slate-50 transition-colors ${
                  r.status_equidade === 'acima' ? 'bg-red-50/30' : 
                  r.status_equidade === 'abaixo' ? 'bg-emerald-50/30' : 
                  r.status_equidade === 'sem valor' ? 'bg-slate-50/50' : ''
                }`}
              >
                <td className="px-6 py-4 text-slate-500">{r.posicao_ranking || i + 1}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs">
                      {r.nome.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">
                        {r.nome}
                        {r.status === 'Férias' && <span className="ml-2 text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">| FÉRIAS</span>}
                        {r.nao_viaja === 1 && <span className="ml-2 text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">| NÃO VIAJA</span>}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono uppercase">{r.matricula}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 text-center font-medium">{r.total_viagens}</td>
                <td className="px-6 py-4 text-center text-slate-600">{r.total_dias_cheios}</td>
                <td className="px-6 py-4 text-center text-slate-600">{r.total_meias_diarias}</td>
                <td className="px-6 py-4 text-right font-mono font-bold text-slate-700">{formatCurrency(r.total_reais)}</td>
                {detalhada && <td className="px-6 py-4 text-center text-slate-500">{r.total_recusas}</td>}
                <td className="px-6 py-4 text-center">
                  <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                    r.status_equidade === 'acima' ? 'bg-red-100 text-red-700' : 
                    r.status_equidade === 'abaixo' ? 'bg-emerald-100 text-emerald-700' : 
                    r.status_equidade === 'sem valor' ? 'bg-slate-100 text-slate-500' :
                    'bg-amber-100 text-amber-700'
                  }`}>
                    {r.status_equidade === 'sem valor' ? 'Ainda não possui valor' : r.status_equidade}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-bold text-slate-700 border-t border-slate-200">
            <tr>
              <td colSpan={2} className="px-6 py-4">TOTAIS GERAIS</td>
              <td className="px-6 py-4 text-center">{dados?.reduce((acc: number, r: any) => acc + r.total_viagens, 0)}</td>
              <td className="px-6 py-4 text-center">{dados?.reduce((acc: number, r: any) => acc + r.total_dias_cheios, 0)}</td>
              <td className="px-6 py-4 text-center">{dados?.reduce((acc: number, r: any) => acc + r.total_meias_diarias, 0)}</td>
              <td className="px-6 py-4 text-right font-mono">{formatCurrency(dados?.reduce((acc: number, r: any) => acc + r.total_reais, 0))}</td>
              {detalhada && <td className="px-6 py-4 text-center">{dados?.reduce((acc: number, r: any) => acc + r.total_recusas, 0)}</td>}
              <td className="px-6 py-4"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default function Relatorios() {
  const [activeTab, setActiveTab] = useState('visao-geral');
  const [tipoPeriodo, setTipoPeriodo] = useState('mensal');
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [dataInicio, setDataInicio] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [dataFim, setDataFim] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  
  // Filtros avançados
  const [selectedMotoristas, setSelectedMotoristas] = useState<string[]>([]);
  const [topN, setTopN] = useState('Todos');
  const [faixaMin, setFaixaMin] = useState('');
  const [faixaMax, setFaixaMax] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('total_reais');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const { data: config } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes').then(res => res.data)
  });

  // Queries
  const { data: resumen, isLoading: isLoadingResumo } = useQuery({
    queryKey: ['relatorios-resumo', tipoPeriodo, month, year, dataInicio, dataFim],
    queryFn: () => api.get(`/relatorios/resumo?tipoPeriodo=${tipoPeriodo}&month=${month}&year=${year}&dataInicio=${dataInicio}&dataFim=${dataFim}`)
  });

  const { data: motoristasStats, isLoading: isLoadingMotoristas } = useQuery({
    queryKey: ['relatorios-motoristas', tipoPeriodo, month, year, dataInicio, dataFim, selectedMotoristas, topN, faixaMin, faixaMax, ordenarPor],
    queryFn: () => {
      const params = new URLSearchParams({
        tipoPeriodo, month: month.toString(), year: year.toString(),
        dataInicio, dataFim, topN, ordenarPor
      });
      if (selectedMotoristas.length > 0) selectedMotoristas.forEach(id => params.append('motoristaIds', id));
      if (faixaMin) params.append('faixaMinReais', faixaMin);
      if (faixaMax) params.append('faixaMaxReais', faixaMax);
      return api.get(`/relatorios/por-motorista?${params.toString()}`);
    }
  });

  const { data: motoristasList } = useQuery({
    queryKey: ['motoristas-list'],
    queryFn: () => api.get('/motoristas')
  });

  const { data: projecao } = useQuery({
    queryKey: ['relatorios-projecao'],
    queryFn: () => api.get('/relatorios/projecao-mensal')
  });

  const { data: cidadesStats } = useQuery({
    queryKey: ['relatorios-cidades', tipoPeriodo, month, year, dataInicio, dataFim],
    queryFn: () => api.get(`/relatorios/por-cidade?tipoPeriodo=${tipoPeriodo}&month=${month}&year=${year}&dataInicio=${dataInicio}&dataFim=${dataFim}`),
    enabled: activeTab === 'por-cidade'
  });

  const { data: equidadeHistorica } = useQuery({
    queryKey: ['relatorios-equidade', year],
    queryFn: () => api.get(`/relatorios/equidade-historica?ano=${year}`),
    enabled: activeTab === 'equidade'
  });

  // Individual Driver State
  const [selectedIndividual, setSelectedIndividual] = useState('');
  const { data: individualData } = useQuery({
    queryKey: ['relatorios-individual', selectedIndividual, tipoPeriodo, month, year],
    queryFn: () => api.get(`/relatorios/individual/${selectedIndividual}?tipoPeriodo=${tipoPeriodo}&month=${month}&year=${year}`),
    enabled: !!selectedIndividual && activeTab === 'ficha-individual'
  });

  // Comparativo Anual State
  const [ano1, setAno1] = useState(new Date().getFullYear());
  const [ano2, setAno2] = useState(new Date().getFullYear() - 1);
  const { data: comparativoData } = useQuery({
    queryKey: ['relatorios-comparativo', ano1, ano2],
    queryFn: () => api.get(`/relatorios/comparativo-anual?ano1=${ano1}&ano2=${ano2}`),
    enabled: activeTab === 'comparativo'
  });

  const handleExportPDF = () => {
    let tipo = 'Visão Geral';
    let tableHeaders = ['#', 'Motorista', 'Viagens', 'D. Cheias', 'Meias', 'Total R$', 'Status'];
    let tableData = [];

    if (activeTab === 'por-motorista') {
      tipo = 'Relatório por Motorista';
      tableData = motoristasStats?.ranking.map((r: any) => [
        r.posicao_ranking, r.nome, r.total_viagens, r.total_dias_cheios, r.total_meias_diarias, 
        formatCurrency(r.total_reais), r.status_equidade
      ]);
    } else if (activeTab === 'por-cidade') {
      tipo = 'Relatório por Cidade';
      tableHeaders = ['#', 'Cidade', 'Estado', 'Viagens', 'Motoristas', 'Dias Acum.', 'Total R$'];
      tableData = cidadesStats?.map((c: any, i: number) => [
        i + 1, c.cidade, c.estado, c.total_viagens, c.motoristas_distintos, c.total_dias_acumulados, formatCurrency(c.total_reais_gerados)
      ]);
    } else {
      tableData = motoristasStats?.ranking.map((r: any) => [
        r.posicao_ranking, r.nome, r.total_viagens, r.total_dias_cheios, r.total_meias_diarias, 
        formatCurrency(r.total_reais), r.status_equidade
      ]);
    }

    gerarPDFRelatorio({
      tipo,
      periodo: resumen?.periodo,
      dados: {
        summary: resumen,
        tableHeaders,
        tableData
      },
      config
    });
  };

  const tabs = [
    { id: 'visao-geral', label: 'Visão Geral', icon: BarChart3 },
    { id: 'por-motorista', label: 'Por Motorista', icon: Users },
    { id: 'ficha-individual', label: 'Ficha Individual', icon: FileText },
    { id: 'por-cidade', label: 'Por Cidade', icon: MapPin },
    { id: 'equidade', label: 'Equidade', icon: TrendingUp },
    { id: 'comparativo', label: 'Comparativo Anual', icon: LineChartIcon },
  ];

  const periodos = [
    { id: 'semanal', label: 'Semanal' },
    { id: 'quinzenal', label: 'Quinzenal' },
    { id: 'mensal', label: 'Mensal' },
    { id: 'trimestral', label: 'Trimestral' },
    { id: 'semestral', label: 'Semestral' },
    { id: 'anual', label: 'Anual' },
    { id: 'personalizado', label: 'Personalizado' },
  ];

  return (
    <div className="space-y-6 min-h-screen bg-[#F5F7FA] -m-8 p-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Relatórios</h1>
          <p className="text-slate-500 text-sm">Gestão de diárias e equidade de equipe</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Filtros de Período */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap items-center gap-4">
        <div className="flex bg-slate-100 p-1 rounded-lg">
          {periodos.map((p) => (
            <button
              key={p.id}
              onClick={() => setTipoPeriodo(p.id)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
                tipoPeriodo === p.id 
                  ? "bg-white text-blue-700 shadow-sm" 
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {tipoPeriodo === 'mensal' && (
          <div className="flex gap-2">
            <select 
              value={month} 
              onChange={(e) => setMonth(parseInt(e.target.value))}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {format(new Date(2024, i, 1), 'MMMM', { locale: ptBR })}
                </option>
              ))}
            </select>
            <select 
              value={year} 
              onChange={(e) => setYear(parseInt(e.target.value))}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        )}

        {tipoPeriodo === 'personalizado' && (
          <div className="flex items-center gap-2">
            <input 
              type="date" 
              value={dataInicio} 
              onChange={(e) => setDataInicio(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-slate-400">até</span>
            <input 
              type="date" 
              value={dataFim} 
              onChange={(e) => setDataFim(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard 
          title="Total de Viagens" 
          value={resumen?.total_viagens || 0} 
          icon={Calendar} 
          color="bg-blue-500" 
          borderTopColor="border-t-blue-500"
        />
        <KPICard 
          title="Diárias Cheias" 
          value={resumen?.total_dias_cheios || 0} 
          icon={TrendingUp} 
          color="bg-purple-500" 
          borderTopColor="border-t-purple-500"
        />
        <KPICard 
          title="Total em Diárias R$" 
          value={formatCurrency(resumen?.total_geral_reais || 0)} 
          icon={BarChart3} 
          color="bg-emerald-500" 
          borderTopColor="border-t-emerald-500"
        />
        <KPICard 
          title="Projeção do Mês" 
          value={formatCurrency(projecao?.projecao_reais_mes || 0)} 
          icon={TrendingUp} 
          color="bg-amber-500" 
          borderTopColor="border-t-amber-500"
        />
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <div className="flex gap-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 py-4 text-sm font-semibold transition-all relative ${
                activeTab === tab.id ? "text-blue-600" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="py-4">
        <AnimatePresence mode="wait">
          {activeTab === 'visao-geral' && (
            <motion.div 
              key="visao-geral"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-6">Distribuição de Diárias por Motorista</h3>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={motoristasStats?.ranking} layout="vertical" margin={{ left: 40, right: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" hide />
                        <YAxis 
                          dataKey="nome" 
                          type="category" 
                          width={100} 
                          tick={{ fontSize: 10, fill: '#64748b' }}
                        />
                        <Tooltip 
                          cursor={{ fill: '#f8fafc' }}
                          content={({ active, payload }: any) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg">
                                  <p className="font-bold text-slate-800 mb-1">{data.nome}</p>
                                  <p className="text-xs text-slate-500">Total: <span className="font-mono font-bold text-blue-600">{formatCurrency(data.total_reais)}</span></p>
                                  <p className="text-xs text-slate-500">Viagens: {data.total_viagens}</p>
                                  <p className="text-xs text-slate-500">% vs Média: {data.percentual_vs_media.toFixed(1)}%</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <ReferenceLine x={motoristasStats?.stats.media_equipe} stroke="#94a3b8" strokeDasharray="5 5" label={{ position: 'top', value: 'Média', fill: '#94a3b8', fontSize: 10 }} />
                        <Bar 
                          dataKey="total_reais" 
                          radius={[0, 4, 4, 0]}
                          fill={(entry: any) => 
                            entry.status_equidade === 'acima' ? '#ef4444' : 
                            entry.status_equidade === 'abaixo' ? '#10b981' : '#f59e0b'
                          }
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-4">Índice de Equidade</h3>
                  <div className="flex flex-col items-center justify-center h-full py-8 text-center">
                    <div className={`w-32 h-32 rounded-full border-8 flex items-center justify-center mb-6 ${
                      motoristasStats?.stats.classificacao_equidade === 'ÓTIMA' ? 'border-emerald-500 text-emerald-600' :
                      motoristasStats?.stats.classificacao_equidade === 'BOA' ? 'border-blue-500 text-blue-600' :
                      motoristasStats?.stats.classificacao_equidade === 'REGULAR' ? 'border-amber-500 text-amber-600' :
                      'border-red-500 text-red-600'
                    }`}>
                      <span className="text-xl font-black">{motoristasStats?.stats.classificacao_equidade}</span>
                    </div>
                    <p className="text-sm text-slate-500 mb-2">Coeficiente de Variação (CV)</p>
                    <p className="text-3xl font-bold text-slate-800 font-mono">{motoristasStats?.stats.coeficiente_variacao.toFixed(1)}%</p>
                    <div className="mt-6 text-xs text-slate-400 flex items-center gap-1">
                      <Info className="w-3 h-3" />
                      Calculado sobre o desvio padrão das diárias
                    </div>
                  </div>
                </div>
              </div>

              <TabelaMotoristas dados={motoristasStats?.ranking} />
            </motion.div>
          )}

          {activeTab === 'por-motorista' && (
            <motion.div 
              key="por-motorista"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Selecionar Motoristas</label>
                  <select 
                    multiple
                    value={selectedMotoristas}
                    onChange={(e) => setSelectedMotoristas(Array.from(e.target.selectedOptions, (option: any) => option.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm h-24 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    {motoristasList?.map((m: any) => (
                      <option key={m.id} value={m.id}>{m.nome}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">Ctrl + clique para selecionar múltiplos</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Top N</label>
                    <select 
                      value={topN}
                      onChange={(e) => setTopN(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="Todos">Todos</option>
                      <option value="3">Top 3</option>
                      <option value="5">Top 5</option>
                      <option value="10">Top 10</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Ordenação</label>
                    <select 
                      value={ordenarPor}
                      onChange={(e) => setOrdenarPor(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="total_reais">Total R$</option>
                      <option value="total_viagens">Total Viagens</option>
                      <option value="nome">Nome</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Faixa de Valor (Min)</label>
                    <input 
                      type="number" 
                      placeholder="R$ 0,00"
                      value={faixaMin}
                      onChange={(e) => setFaixaMin(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Faixa de Valor (Max)</label>
                    <input 
                      type="number" 
                      placeholder="R$ 10.000,00"
                      value={faixaMax}
                      onChange={(e) => setFaixaMax(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-end">
                  <button 
                    onClick={() => {
                      setSelectedMotoristas([]);
                      setTopN('Todos');
                      setFaixaMin('');
                      setFaixaMax('');
                      setOrdenarPor('total_reais');
                    }}
                    className="w-full py-2 text-slate-500 hover:text-slate-700 text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <Filter className="w-4 h-4" />
                    Limpar Filtros
                  </button>
                </div>
              </div>

              <TabelaMotoristas dados={motoristasStats?.ranking} detalhada={true} />
            </motion.div>
          )}

          {activeTab === 'ficha-individual' && (
            <motion.div 
              key="ficha-individual"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="flex items-center gap-4 mb-6">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Selecionar Motorista</label>
                    <select 
                      value={selectedIndividual}
                      onChange={(e) => setSelectedIndividual(e.target.value)}
                      className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="">Selecione um motorista...</option>
                      {motoristasList?.map((m: any) => (
                        <option key={m.id} value={m.id}>{m.nome}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {individualData && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="space-y-6">
                      <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 relative overflow-hidden">
                        <div className="absolute top-4 right-4 text-4xl font-black text-slate-200 font-mono">
                          #{individualData.posicaoRanking}
                        </div>
                        <div className="flex items-center gap-4 mb-4">
                          <div className="w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center text-white text-2xl font-bold">
                            {individualData.motorista.nome.charAt(0)}
                          </div>
                          <div>
                            <h4 className="text-xl font-bold text-slate-800">{individualData.motorista.nome}</h4>
                            <p className="text-sm text-slate-500 font-mono">{individualData.motorista.matricula}</p>
                          </div>
                        </div>
                        <div className="space-y-2 text-sm">
                          <p className="flex justify-between"><span className="text-slate-500">CNH:</span> <span className="font-medium">{individualData.motorista.cnh_numero} ({individualData.motorista.cnh_categoria})</span></p>
                          <p className="flex justify-between"><span className="text-slate-500">Veículo:</span> <span className="font-medium">{individualData.motorista.veiculo_marca_modelo}</span></p>
                          <p className="flex justify-between"><span className="text-slate-500">Placa:</span> <span className="font-medium font-mono">{individualData.motorista.veiculo_placa}</span></p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white p-4 rounded-lg border border-slate-100 shadow-sm">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Viagens</p>
                          <p className="text-xl font-bold text-slate-800">{individualData.totais.total_viagens}</p>
                        </div>
                        <div className="bg-white p-4 rounded-lg border border-slate-100 shadow-sm">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Dias Fora</p>
                          <p className="text-xl font-bold text-slate-800">{individualData.totais.total_dias}</p>
                        </div>
                        <div className="bg-white p-4 rounded-lg border border-slate-100 shadow-sm">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Total R$</p>
                          <p className="text-xl font-bold text-emerald-600 font-mono">{formatCurrency(individualData.totais.total_reais)}</p>
                        </div>
                        <div className="bg-white p-4 rounded-lg border border-slate-100 shadow-sm">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Recusas</p>
                          <p className="text-xl font-bold text-red-600">{individualData.totais.total_recusas}</p>
                        </div>
                      </div>

                      <div>
                        <h5 className="text-sm font-bold text-slate-800 mb-3">Top 5 Cidades</h5>
                        <div className="space-y-2">
                          {individualData.topCidades.map((c: any, i: number) => (
                            <div key={i} className="flex justify-between items-center p-2 bg-slate-50 rounded border border-slate-100">
                              <span className="text-sm text-slate-700">{c.cidade}</span>
                              <span className="text-xs font-bold bg-slate-200 px-2 py-0.5 rounded-full">{c.total}x</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-8">
                      <div className="h-64">
                        <h5 className="text-sm font-bold text-slate-800 mb-4">Evolução Mensal (Diárias R$)</h5>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={individualData.evolucaoMensal}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="mes_ano" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Line type="monotone" dataKey="total_reais" stroke="#1C6DD0" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      <div>
                        <h5 className="text-sm font-bold text-slate-800 mb-4">Histórico de Viagens</h5>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 text-slate-500 uppercase">
                              <tr>
                                <th className="px-4 py-2">Saída</th>
                                <th className="px-4 py-2">Retorno</th>
                                <th className="px-4 py-2">Destinos</th>
                                <th className="px-4 py-2 text-center">Dias</th>
                                <th className="px-4 py-2 text-right">Total</th>
                                <th className="px-4 py-2 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {individualData.viagens.map((v: any) => (
                                <tr key={v.id} className={v.recusada ? 'bg-red-50/50' : ''}>
                                  <td className="px-4 py-3">{format(parseISO(v.data_saida), 'dd/MM/yy')}</td>
                                  <td className="px-4 py-3">{v.data_retorno ? format(parseISO(v.data_retorno), 'dd/MM/yy') : '-'}</td>
                                  <td className="px-4 py-3 max-w-xs truncate" title={v.rota_completa}>{v.rota_completa}</td>
                                  <td className="px-4 py-3 text-center">{v.total_dias}</td>
                                  <td className="px-4 py-3 text-right font-mono font-bold">{formatCurrency(v.valor_total)}</td>
                                  <td className="px-4 py-3 text-center">
                                    {v.recusada ? (
                                      <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-[9px] font-bold">RECUSADA</span>
                                    ) : v.cancelada ? (
                                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[9px] font-bold">CANCELADA</span>
                                    ) : (
                                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[9px] font-bold">OK</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'por-cidade' && (
            <motion.div 
              key="por-cidade"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="flex items-center gap-4 mb-6">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="Buscar cidade..."
                      className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4">#</th>
                        <th className="px-6 py-4">Cidade</th>
                        <th className="px-6 py-4">Estado</th>
                        <th className="px-6 py-4 text-center">Viagens</th>
                        <th className="px-6 py-4 text-center">Motoristas</th>
                        <th className="px-6 py-4 text-center">Dias Acum.</th>
                        <th className="px-6 py-4 text-right">Total R$</th>
                        <th className="px-6 py-4 text-center">Última Visita</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cidadesStats?.map((c: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 text-slate-500">{i + 1}</td>
                          <td className="px-6 py-4 font-medium text-slate-800">{c.cidade}</td>
                          <td className="px-6 py-4">
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-mono text-[10px]">{c.estado}</span>
                          </td>
                          <td className="px-6 py-4 text-center">{c.total_viagens}</td>
                          <td className="px-6 py-4 text-center">{c.motoristas_distintos}</td>
                          <td className="px-6 py-4 text-center">{c.total_dias_acumulados}</td>
                          <td className="px-6 py-4 text-right font-mono font-bold text-slate-700">{formatCurrency(c.total_reais_gerados)}</td>
                          <td className="px-6 py-4 text-center text-slate-500">{format(parseISO(c.ultima_visita), 'dd/MM/yy')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'equidade' && (
            <motion.div 
              key="equidade"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-sm text-blue-800">
                  Este relatório analisa a distribuição de diárias ao longo do ano de {year}. 
                  Alertas são gerados para motoristas que permanecem fora da faixa de equilíbrio (85% - 115% da média) por 3 ou mais meses consecutivos.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {equidadeHistorica?.map((m: any) => (
                  <div key={m.id} className={`p-6 rounded-xl border-2 transition-all ${
                    m.alerta?.includes('acima') ? 'border-red-200 bg-red-50/30' : 
                    m.alerta?.includes('abaixo') ? 'border-emerald-200 bg-emerald-50/30' : 
                    'border-slate-200 bg-white'
                  }`}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h4 className="font-bold text-slate-800">{m.nome}</h4>
                        {m.alerta && (
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            m.alerta.includes('acima') ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                          }`}>
                            ALERTA: {m.alerta}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-6 text-center">
                      <div className="p-2 bg-emerald-100/50 rounded">
                        <p className="text-[9px] font-bold text-emerald-700 uppercase">Abaixo</p>
                        <p className="text-lg font-bold text-emerald-800">{m.abaixo}</p>
                      </div>
                      <div className="p-2 bg-amber-100/50 rounded">
                        <p className="text-[9px] font-bold text-amber-700 uppercase">Equil.</p>
                        <p className="text-lg font-bold text-amber-800">{m.equilibrado}</p>
                      </div>
                      <div className="p-2 bg-red-100/50 rounded">
                        <p className="text-[9px] font-bold text-red-700 uppercase">Acima</p>
                        <p className="text-lg font-bold text-red-800">{m.acima}</p>
                      </div>
                    </div>

                    <div className="flex gap-1">
                      {m.statusMensal.map((s: any) => (
                        <div 
                          key={s.mes} 
                          title={`${format(new Date(2024, s.mes - 1, 1), 'MMMM')}: ${s.status}`}
                          className={`flex-1 h-3 rounded-sm ${
                            s.status === 'acima' ? 'bg-red-500' : 
                            s.status === 'abaixo' ? 'bg-emerald-500' : 
                            s.status === 'equilibrado' ? 'bg-amber-400' : 'bg-slate-100'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between mt-1 text-[8px] text-slate-400 uppercase font-bold">
                      <span>Jan</span>
                      <span>Dez</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'comparativo' && (
            <motion.div 
              key="comparativo"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="flex items-center gap-4 mb-8">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-bold text-slate-500">Ano 1:</label>
                    <select value={ano1} onChange={(e) => setAno1(parseInt(e.target.value))} className="px-3 py-1.5 border rounded-md text-sm">
                      {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-bold text-slate-500">Ano 2:</label>
                    <select value={ano2} onChange={(e) => setAno2(parseInt(e.target.value))} className="px-3 py-1.5 border rounded-md text-sm">
                      {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                </div>

                <div className="h-96">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={Array.from({ length: 12 }, (_, i) => {
                      const mes = (i + 1).toString().padStart(2, '0');
                      const d1 = comparativoData?.find((d: any) => d.ano === ano1.toString() && d.mes === mes);
                      const d2 = comparativoData?.find((d: any) => d.ano === ano2.toString() && d.mes === mes);
                      return {
                        mes: format(new Date(2024, i, 1), 'MMM', { locale: ptBR }),
                        [ano1]: d1?.total_reais || 0,
                        [ano2]: d2?.total_reais || 0
                      };
                    })}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="mes" />
                      <YAxis tickFormatter={(value: number) => `R$ ${value/1000}k`} />
                      <Tooltip formatter={(value: any) => formatCurrency(value)} />
                      <Legend />
                      <Line type="monotone" dataKey={ano1} stroke="#1C6DD0" strokeWidth={3} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey={ano2} stroke="#f59e0b" strokeWidth={3} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
