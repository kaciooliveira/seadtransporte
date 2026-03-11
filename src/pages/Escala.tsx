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
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { format, addDays, startOfWeek, endOfWeek, isSameDay, parseISO, differenceInDays, startOfMonth, endOfMonth, isWeekend } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, X, Search, Trash2, GripVertical, AlertCircle, Info, LayoutGrid, CalendarDays } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import EscalaMensal from '../components/EscalaMensal';

export default function Escala() {
  const queryClient = useQueryClient();
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const isOperador = currentUser.role === 'operador';
  const [viewMode, setViewMode] = useState<'semana' | 'mes'>(() => {
    return (localStorage.getItem('escalaViewMode') as 'semana' | 'mes') || 'semana';
  });
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedMotorista, setSelectedMotorista] = useState<any>(null);
  const [selectedViagem, setSelectedViagem] = useState<any>(null);

  const startDate = viewMode === 'semana' 
    ? startOfWeek(currentDate, { weekStartsOn: 1 })
    : startOfMonth(currentDate);
  const endDate = viewMode === 'semana'
    ? endOfWeek(currentDate, { weekStartsOn: 1 })
    : endOfMonth(currentDate);
  const daysInWeek = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));

  const { data: motoristas } = useQuery({
    queryKey: ['motoristas'],
    queryFn: () => api.get('/motoristas')
  });

  const { data: destinos } = useQuery({
    queryKey: ['destinos'],
    queryFn: () => api.get('/destinos')
  });

  const { data: viagens, isLoading } = useQuery({
    queryKey: ['viagens', format(startDate, 'yyyy-MM-dd'), format(endDate, 'yyyy-MM-dd')],
    queryFn: () => api.get(`/viagens?dataInicio=${format(startDate, 'yyyy-MM-dd')}&dataFim=${format(endDate, 'yyyy-MM-dd')}`)
  });

  const { data: config } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes').then(res => res.data)
  });

  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats', currentDate.getMonth() + 1, currentDate.getFullYear()],
    queryFn: () => api.get(`/dashboard/stats?month=${currentDate.getMonth() + 1}&year=${currentDate.getFullYear()}`)
  });

  const [saveError, setSaveError] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: (data: any) => {
      console.log('Mutating trip data:', data);
      return api.post('/viagens', data);
    },
    onSuccess: (data) => {
      console.log('Trip saved successfully:', data);
      queryClient.invalidateQueries({ queryKey: ['viagens'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setIsModalOpen(false);
      setSelectedViagem(null);
      setSaveError(null);
    },
    onError: (error: any) => {
      console.error('Error saving trip:', error);
      let message = 'Erro ao salvar viagem';
      try {
        const parsed = JSON.parse(error.message);
        message = parsed.error || message;
      } catch (e) {
        message = error.message || message;
      }
      setSaveError(message);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/viagens/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['viagens'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setIsModalOpen(false);
      setSelectedViagem(null);
      setSaveError(null);
    },
    onError: (error: any) => {
      let message = 'Erro ao excluir viagem';
      try {
        const parsed = JSON.parse(error.message);
        message = parsed.error || message;
      } catch (e) {
        message = error.message || message;
      }
      setSaveError(message);
    }
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/viagens/${id}/cancelar`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['viagens'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setIsModalOpen(false);
      setSelectedViagem(null);
      setSaveError(null);
    },
    onError: (error: any) => {
      let message = 'Erro ao cancelar viagem';
      try {
        const parsed = JSON.parse(error.message);
        message = parsed.error || message;
      } catch (e) {
        message = error.message || message;
      }
      setSaveError(message);
    }
  });

  const handlePrev = () => {
    if (viewMode === 'semana') {
      setCurrentDate(addDays(currentDate, -7));
    } else {
      const prev = new Date(currentDate);
      prev.setMonth(prev.getMonth() - 1);
      setCurrentDate(prev);
    }
  };

  const handleNext = () => {
    if (viewMode === 'semana') {
      setCurrentDate(addDays(currentDate, 7));
    } else {
      const next = new Date(currentDate);
      next.setMonth(next.getMonth() + 1);
      setCurrentDate(next);
    }
  };

  const toggleViewMode = (mode: 'semana' | 'mes') => {
    setViewMode(mode);
    localStorage.setItem('escalaViewMode', mode);
  };

  const handleCellClick = (motorista: any, date: Date) => {
    if (motorista.status !== 'Ativo') return;
    const viagem = getViagemForCell(motorista.id, date);
    setSelectedMotorista(motorista);
    setSelectedDate(date);
    setSelectedViagem(viagem || null);
    setIsModalOpen(true);
    setSaveError(null);
  };

  const getViagemForCell = (motoristaId: number, date: Date) => {
    if (!viagens) return null;
    const dateStr = format(date, 'yyyy-MM-dd');
    const dayViagens = viagens.filter((v: any) => {
      if (Number(v.motorista_id) !== Number(motoristaId) || v.recusada) return false;
      const start = v.data_saida;
      const end = v.data_retorno || start;
      return dateStr >= start && dateStr <= end;
    });
    
    // Prioritize active trips over cancelled ones
    return dayViagens.find((v: any) => !v.cancelada) || dayViagens[0] || null;
  };

  const calcularDiarias = (tipo: string, dataSaida: string, dataRetorno: string) => {
    if (tipo.includes('Metropolitano')) return { total_dias: 1, dias_cheios: 0, meias_diarias: 0, valor_total: 0 };
    
    const valorCheia = Number(config?.valor_diaria_cheia || 230);
    const valorMeia = Number(config?.valor_meia_diaria || 115);

    const start = parseISO(dataSaida);
    const end = dataRetorno ? parseISO(dataRetorno) : start;
    const dias = differenceInDays(end, start) + 1;
    
    if (dias === 1) return { total_dias: 1, dias_cheios: 0, meias_diarias: 1, valor_total: valorMeia };
    
    const diasCheios = dias - 1;
    const meiasDiarias = 1;
    const valor = (diasCheios * valorCheia) + (meiasDiarias * valorMeia);
    
    return { total_dias: dias, dias_cheios: diasCheios, meias_diarias: meiasDiarias, valor_total: valor };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h1 className="text-2xl font-bold text-slate-800">
          {viewMode === 'semana' ? 'Escala Semanal' : 'Escala Mensal'}
        </h1>
        
        <div className="flex flex-wrap items-center gap-4">
          {/* Toggle View Mode */}
          <div className="flex bg-white rounded-lg shadow-sm border border-slate-200 p-1">
            <button 
              onClick={() => toggleViewMode('semana')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-semibold transition-all ${
                viewMode === 'semana' 
                  ? "bg-blue-600 text-white shadow-sm" 
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Semana
            </button>
            <button 
              onClick={() => toggleViewMode('mes')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-semibold transition-all ${
                viewMode === 'mes' 
                  ? "bg-blue-600 text-white shadow-sm" 
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              Mês
            </button>
          </div>

          <div className="flex items-center gap-4 bg-white px-4 py-2 rounded-lg shadow-sm border border-slate-200">
            <button onClick={handlePrev} className="p-1 hover:bg-slate-100 rounded-md transition-colors">
              <ChevronLeft className="w-5 h-5 text-slate-600" />
            </button>
            <div className="flex items-center gap-2 font-medium text-slate-700 min-w-[200px] justify-center relative">
              <CalendarIcon className="w-4 h-4 text-slate-400" />
              {viewMode === 'semana' ? (
                <>
                  {format(startDate, "dd 'de' MMM", { locale: ptBR })} - {format(endDate, "dd 'de' MMM", { locale: ptBR })}
                </>
              ) : (
                <div className="relative group cursor-pointer">
                  <span className="capitalize hover:text-blue-600 transition-colors">
                    {format(currentDate, "MMMM yyyy", { locale: ptBR })}
                  </span>
                  <input 
                    type="month" 
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    value={format(currentDate, 'yyyy-MM')}
                    onChange={(e) => {
                      const [y, m] = e.target.value.split('-');
                      const newDate = new Date(parseInt(y), parseInt(m) - 1, 1);
                      setCurrentDate(newDate);
                    }}
                  />
                </div>
              )}
            </div>
            <button onClick={handleNext} className="p-1 hover:bg-slate-100 rounded-md transition-colors">
              <ChevronRight className="w-5 h-5 text-slate-600" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'semana' ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div className="flex gap-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-blue-600 rounded"></div>
                <span>Intermunicipal</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-slate-500 rounded"></div>
                <span>Metropolitano</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-red-500 rounded"></div>
                <span>Cancelada</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-3 bg-[#FEF3C7] border border-[#FDE68A] rounded text-[#92400E] flex items-center justify-center text-[8px]">FDS</div>
                <span>Fim de Semana</span>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 border-r border-slate-200 w-48 sticky left-0 bg-slate-50 z-10">Motorista</th>
                  {daysInWeek.map((day, i) => (
                    <th key={i} className={`px-4 py-4 text-center border-r border-slate-200 min-w-[120px] ${isWeekend(day) ? 'bg-[#F8FAFC]' : ''}`}>
                      <div className={`${isWeekend(day) ? 'font-normal text-[#94A3B8]' : 'font-bold text-slate-700'}`}>{format(day, 'EEEEEE', { locale: ptBR })}</div>
                      <div className="text-slate-400 mt-1">{format(day, 'dd/MM')}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {motoristas?.map((motorista: any) => (
                  <tr key={motorista.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 border-r border-slate-200 font-medium text-slate-900 sticky left-0 bg-white z-10">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${motorista.status === 'Ativo' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                        {motorista.nome}
                      </div>
                    </td>
                    {daysInWeek.map((day, i) => {
                      const viagem = getViagemForCell(motorista.id, day);
                      const isFato = motorista.status !== 'Ativo';
                      
                      return (
                    <td 
                      key={i} 
                      className={`p-0 border-r border-slate-200 relative group ${
                        isFato ? 'bg-slate-100 cursor-not-allowed' : isWeekend(day) ? 'bg-[#F8FAFC]' : ''
                      }`}
                      onClick={() => !isFato && !viagem && handleCellClick(motorista, day)}
                    >
                      {isFato ? (
                        <div className="flex items-center justify-center h-full">
                          <span className="text-[10px] text-slate-400 font-bold uppercase">{motorista.status}</span>
                        </div>
                      ) : viagem ? (
                        <div 
                          onClick={(e) => { e.stopPropagation(); handleCellClick(motorista, parseISO(viagem.data_saida)); }}
                          className={`absolute inset-y-1 z-5 flex items-center px-2 cursor-pointer transition-all hover:brightness-95 text-[10px] font-bold text-white ${
                            viagem.cancelada ? 'bg-red-500' : (viagem.tipo_servico === 'Intermunicipal' ? 'bg-blue-600' : 'bg-slate-500')
                          } ${format(day, 'yyyy-MM-dd') === viagem.data_saida ? 'left-1 rounded-l-md' : 'left-0'} ${format(day, 'yyyy-MM-dd') === (viagem.data_retorno || viagem.data_saida) ? 'right-1 rounded-r-md' : 'right-0'} ${viagem.data_saida === (viagem.data_retorno || viagem.data_saida) ? 'rounded-md' : ''}`}
                        >
                          {isWeekend(day) && (
                            <div className="absolute -top-1 -right-1 w-[18px] h-[14px] bg-[#FEF3C7] text-[#92400E] text-[9px] flex items-center justify-center rounded-[3px] font-bold shadow-sm z-10">
                              FDS
                            </div>
                          )}
                          {(format(day, 'yyyy-MM-dd') === viagem.data_saida || viagem.data_saida === (viagem.data_retorno || viagem.data_saida)) && (
                            <div className="truncate" title={viagem.destinos?.map((d: any) => d.municipio_nome || d.municipio_manual).join(', ')}>
                              {viagem.destinos && viagem.destinos.length > 0 
                                ? (viagem.destinos.length > 2 
                                    ? `${viagem.destinos[0].municipio_nome || viagem.destinos[0].municipio_manual} (+${viagem.destinos.length - 1})`
                                    : viagem.destinos.map((d: any) => d.municipio_nome || d.municipio_manual).join(', '))
                                : viagem.destino_cidade}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex justify-center items-center h-full">
                          <Plus className="w-5 h-5 text-blue-400" />
                        </div>
                      )}
                    </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EscalaMensal 
          currentDate={currentDate}
          motoristas={motoristas || []}
          viagens={viagens || []}
          onCellClick={handleCellClick}
          onViagemClick={(motorista, viagem) => {
            setSelectedMotorista(motorista);
            setSelectedDate(parseISO(viagem.data_saida));
            setSelectedViagem(viagem);
            setIsModalOpen(true);
            setSaveError(null);
          }}
        />
      )}

      {isModalOpen && selectedDate && selectedMotorista && (
        <ViagemModal 
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedViagem(null);
          }}
          currentUser={currentUser}
          motorista={selectedMotorista}
          motoristas={motoristas}
          ranking={stats?.ranking || []}
          initialDate={selectedDate}
          viagem={selectedViagem}
          destinos={destinos}
          config={config}
          error={saveError}
          onSave={(data) => {
            setSaveError(null);
            const calc = calcularDiarias(data.tipo_servico, data.data_saida, data.data_retorno);
            saveMutation.mutate({ ...data, ...calc });
          }}
          onDelete={(id) => {
            deleteMutation.mutate(id);
          }}
          onCancel={(id) => {
            cancelMutation.mutate(id);
          }}
          isSaving={saveMutation.isPending || deleteMutation.isPending || cancelMutation.isPending}
        />
      )}
    </div>
  );
}

function ViagemModal({ isOpen, onClose, motorista, motoristas, ranking, initialDate, viagem, destinos: oldDestinos, onSave, onDelete, onCancel, isSaving, error, config, currentUser }: any) {
  const isOperador = currentUser?.role === 'operador';
  const [tipoServico, setTipoServico] = useState(viagem?.tipo_servico || 'Intermunicipal (Gera Diária)');
  const [dataSaida, setDataSaida] = useState(viagem?.data_saida || format(initialDate, 'yyyy-MM-dd'));
  const [dataRetorno, setDataRetorno] = useState(viagem?.data_retorno || format(initialDate, 'yyyy-MM-dd'));
  const [selectedDestinos, setSelectedDestinos] = useState<any[]>(viagem?.destinos || []);
  const [observacoes, setObservacoes] = useState(viagem?.observacoes || '');
  const [recusada, setRecusada] = useState(viagem?.recusada || false);
  const [motivoRecusa, setMotivoRecusa] = useState(viagem?.motivo_recusa || '');
  
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualCity, setManualCity] = useState('');

  // Auto-suggest service type
  React.useEffect(() => {
    if (selectedDestinos.length > 0) {
      const allMetropolitan = selectedDestinos.every(d => d.regiao_metropolitana === 1 || d.regiao_metropolitana === true);
      if (allMetropolitan) {
        setTipoServico('Metropolitano (Sem Diária)');
        setDataRetorno(dataSaida);
      } else {
        setTipoServico('Intermunicipal (Gera Diária)');
      }
    }
  }, [selectedDestinos, dataSaida]);

  const searchMunicipios = async (term: string) => {
    if (term.length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const results = await api.get(`/municipios?search=${term}`);
      setSearchResults(results);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const addDestino = (municipio: any) => {
    if (selectedDestinos.some(d => d.municipio_id === municipio.id)) return;
    setSelectedDestinos([...selectedDestinos, { 
      municipio_id: municipio.id, 
      municipio_nome: municipio.nome, 
      municipio_estado: municipio.estado,
      regiao_metropolitana: municipio.regiao_metropolitana
    }]);
    setSearchTerm('');
    setSearchResults([]);
  };

  const addManualDestino = () => {
    if (!manualCity.trim()) return;
    setSelectedDestinos([...selectedDestinos, { 
      municipio_manual: manualCity.trim(),
      regiao_metropolitana: 0 
    }]);
    setManualCity('');
    setShowManualInput(false);
  };

  const removeDestino = (index: number) => {
    setSelectedDestinos(selectedDestinos.filter((_, i) => i !== index));
  };

  const [confirmAction, setConfirmAction] = useState<'delete' | 'cancel' | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDestinos.length === 0) {
      alert('Adicione pelo menos um destino.');
      return;
    }
    onSave({
      id: viagem?.id,
      motorista_id: Number(motorista.id),
      destinos: selectedDestinos.map((d, i) => ({
        municipio_id: d.municipio_id,
        municipio_manual: d.municipio_manual,
        ordem: i
      })),
      tipo_servico: tipoServico,
      data_saida: dataSaida,
      data_retorno: tipoServico.includes('Metropolitano') ? dataSaida : dataRetorno,
      observacoes,
      recusada,
      motivo_recusa: motivoRecusa
    });
  };

  // Preview calculation
  let preview = { dias_cheios: 0, meias_diarias: 0, valor: 0 };
  const valorCheia = Number(config?.valor_diaria_cheia || 230);
  const valorMeia = Number(config?.valor_meia_diaria || 115);

  if (tipoServico.includes('Intermunicipal') && dataSaida && dataRetorno) {
    const start = parseISO(dataSaida);
    const end = parseISO(dataRetorno);
    if (end >= start) {
      const dias = differenceInDays(end, start) + 1;
      if (dias === 1) {
        preview = { dias_cheios: 0, meias_diarias: 1, valor: valorMeia };
      } else {
        preview = { dias_cheios: dias - 1, meias_diarias: 1, valor: ((dias - 1) * valorCheia) + valorMeia };
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-6 border-b border-slate-200 shrink-0">
          <h2 className="text-xl font-bold text-slate-800">Lançar Viagem</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="bg-red-50 border border-red-200 p-3 rounded-lg text-red-600 text-sm font-medium">
              {error}
            </div>
          )}
          
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-200 rounded-full flex items-center justify-center text-blue-700 font-bold text-lg">
              {motorista.nome.charAt(0)}
            </div>
            <div>
              <p className="font-semibold text-slate-800">{motorista.nome}</p>
              <p className="text-sm text-slate-500">{motorista.matricula}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Destinos da Viagem</label>
              <div className="relative">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text"
                      placeholder="Buscar município (ex: Anápolis)..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        searchMunicipios(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && searchResults.length > 0) {
                          e.preventDefault();
                          addDestino(searchResults[0]);
                        }
                      }}
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {searchResults.length > 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                    {searchResults.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => addDestino(m)}
                        disabled={selectedDestinos.some(d => d.municipio_id === m.id)}
                        className="w-full px-4 py-2 text-left hover:bg-slate-50 text-sm flex justify-between items-center disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <span>{m.nome} - {m.estado}</span>
                        {m.regiao_metropolitana === 1 && <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">RM</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 space-y-2">
                {selectedDestinos.map((d, index) => (
                  <div key={index} className="flex items-center gap-3 p-2 bg-slate-50 rounded-md border border-slate-200 group">
                    <div className="text-slate-400">
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-slate-700 flex-1 flex items-center gap-1">
                      {index + 1}. {d.municipio_nome || d.municipio_manual} {d.municipio_estado ? `- ${d.municipio_estado}` : ''}
                      {d.regiao_metropolitana && (
                        <span title="Região Metropolitana" className="text-blue-500">🏙️</span>
                      )}
                    </span>
                    <button 
                      type="button"
                      onClick={() => removeDestino(index)}
                      className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {!showManualInput ? (
                <button 
                  type="button"
                  onClick={() => setShowManualInput(true)}
                  className="mt-2 text-xs text-blue-600 hover:underline font-medium"
                >
                  + Adicionar cidade não listada
                </button>
              ) : (
                <div className="mt-2 flex gap-2">
                  <input 
                    type="text"
                    placeholder="Cidade - UF (ex: Brasília - DF)"
                    value={manualCity}
                    onChange={(e) => setManualCity(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button 
                    type="button"
                    onClick={addManualDestino}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-bold"
                  >
                    Add
                  </button>
                  <button 
                    type="button"
                    onClick={() => setShowManualInput(false)}
                    className="px-3 py-1.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Serviço</label>
              <select 
                value={tipoServico}
                onChange={(e) => {
                  setTipoServico(e.target.value);
                  if (e.target.value.includes('Metropolitano')) setDataRetorno(dataSaida);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Intermunicipal (Gera Diária)">Intermunicipal (Gera Diária)</option>
                <option value="Metropolitano (Sem Diária)">Metropolitano (Sem Diária)</option>
              </select>
              
              {selectedDestinos.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  {selectedDestinos.every(d => d.regiao_metropolitana === 1 || d.regiao_metropolitana === true) ? (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                      <Info className="w-3.5 h-3.5" />
                      Todos os destinos são na Região Metropolitana. Diária não será gerada.
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded border border-emerald-100">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Viagem Intermunicipal detectada. Diárias serão calculadas automaticamente.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data de Saída</label>
              <input 
                type="date"
                value={dataSaida}
                onChange={(e) => {
                  setDataSaida(e.target.value);
                  if (tipoServico.includes('Metropolitano') || dataRetorno < e.target.value) {
                    setDataRetorno(e.target.value);
                  }
                }}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data de Retorno</label>
              <input 
                type="date"
                value={dataRetorno}
                onChange={(e) => setDataRetorno(e.target.value)}
                required
                min={dataSaida}
                disabled={tipoServico.includes('Metropolitano')}
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
          </div>

          {!recusada && tipoServico.includes('Intermunicipal') && preview.valor > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-lg">
                <p className="text-sm font-medium text-emerald-800 mb-2">Resumo de Diárias:</p>
                <ul className="text-sm text-emerald-700 space-y-1">
                  <li>• {preview.dias_cheios} Diária(s) Cheia(s) ({formatCurrency(valorCheia)})</li>
                  <li>• {preview.meias_diarias} Meia Diária ({formatCurrency(valorMeia)})</li>
                  <li className="font-bold pt-2 mt-2 border-t border-emerald-200">
                    Total a receber: {formatCurrency(preview.valor)}
                  </li>
                </ul>
              </div>
              
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg">
                <p className="text-sm font-medium text-slate-800 mb-2">Impacto no Ranking:</p>
                <div className="flex items-center justify-around h-16">
                  <div className="text-center">
                    <p className="text-[10px] text-slate-400 uppercase">Atual</p>
                    <p className="text-xl font-black text-slate-400">
                      #{ranking?.find((r: any) => r.id === motorista.id)?.posicao || ranking?.findIndex((r: any) => r.id === motorista.id) + 1 || '-'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                  <div className="text-center">
                    <p className="text-[10px] text-blue-500 uppercase font-bold">Projeção</p>
                    <p className="text-2xl font-black text-blue-600">
                      #{(() => {
                        const currentRankData = ranking?.find((r: any) => r.id === motorista.id);
                        const currentTotal = currentRankData?.total_rs || 0;
                        const novoTotal = currentTotal + preview.valor;
                        
                        // Pegamos todos os outros motoristas do ranking
                        const outros = ranking?.filter((r: any) => r.id !== motorista.id) || [];
                        
                        // A nova posição é a quantidade de motoristas que têm mais que o novo total + 1
                        return outros.filter((r: any) => (r.total_rs || 0) > novoTotal).length + 1;
                      })()}
                    </p>
                  </div>
                </div>
                <p className="text-[9px] text-slate-400 text-center mt-1 italic">Considerando diárias deste mês</p>
              </div>
            </div>
          )}

          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Observações</label>
            <textarea 
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="border-t border-slate-200 pt-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox"
                checked={recusada}
                onChange={(e) => setRecusada(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-slate-700">Motorista recusou a viagem</span>
            </label>
            
            {recusada && (
              <div className="mt-3">
                <label className="block text-sm font-medium text-slate-700 mb-1">Motivo da Recusa *</label>
                <input 
                  type="text"
                  value={motivoRecusa}
                  onChange={(e) => setMotivoRecusa(e.target.value)}
                  required={recusada}
                  placeholder="Ex: Problemas de saúde, veículo indisponível..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </div>

          <div className="pt-4 flex justify-between gap-3 shrink-0">
            {confirmAction ? (
              <div className="flex-1 flex items-center justify-between bg-red-50 p-3 rounded-lg border border-red-100">
                <span className="text-sm font-medium text-red-800">
                  {confirmAction === 'delete' ? 'Confirmar exclusão?' : 'Confirmar cancelamento?'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="px-3 py-1.5 bg-white text-slate-600 hover:bg-slate-50 rounded-md text-sm font-medium border border-slate-200"
                  >
                    Não
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmAction === 'delete') onDelete(viagem.id);
                      if (confirmAction === 'cancel') onCancel(viagem.id);
                      setConfirmAction(null);
                    }}
                    className="px-3 py-1.5 bg-red-600 text-white hover:bg-red-700 rounded-md text-sm font-medium"
                  >
                    Sim
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  {viagem && !isOperador && (
                    <>
                      <button 
                        type="button"
                        onClick={() => setConfirmAction('delete')}
                        className="px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-md font-medium transition-colors"
                      >
                        Excluir
                      </button>
                      {!viagem.cancelada && (
                        <button 
                          type="button"
                          onClick={() => setConfirmAction('cancel')}
                          className="px-4 py-2 bg-amber-50 text-amber-600 hover:bg-amber-100 rounded-md font-medium transition-colors"
                        >
                          Cancelar Viagem
                        </button>
                      )}
                    </>
                  )}
                </div>
                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-md font-medium transition-colors"
                  >
                    Fechar
                  </button>
                  {!viagem?.cancelada && (
                    <button 
                      type="submit"
                      disabled={isSaving}
                      className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition-colors disabled:opacity-50"
                    >
                      {isSaving ? 'Salvando...' : (viagem ? 'Atualizar' : 'Confirmar Viagem')}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
