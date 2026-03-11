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
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, parseISO, isWeekend, isToday, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Flag } from 'lucide-react';
import { formatCurrency } from '../lib/utils';

interface EscalaMensalProps {
  currentDate: Date;
  motoristas: any[];
  viagens: any[];
  onCellClick: (motorista: any, date: Date) => void;
  onViagemClick: (motorista: any, viagem: any) => void;
}

export default function EscalaMensal({ currentDate, motoristas, viagens, onCellClick, onViagemClick }: EscalaMensalProps) {
  const start = startOfMonth(currentDate);
  const end = endOfMonth(currentDate);
  const days = eachDayOfInterval({ start, end });

  const getViagensForMotorista = (motoristaId: number) => {
    return viagens?.filter(v => Number(v.motorista_id) === Number(motoristaId) && !v.recusada) || [];
  };

  const [tooltip, setTooltip] = useState<{ x: number, y: number, data: any } | null>(null);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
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
        <div className="text-[10px] text-slate-400 italic">
          * Passe o mouse para detalhes | Clique para editar
        </div>
      </div>
      <div className="overflow-x-auto relative">
        <table className="w-full text-sm text-left border-collapse min-w-max">
          <thead className="text-[10px] text-slate-500 uppercase bg-slate-50 border-b border-slate-200 sticky top-0 z-20">
            <tr>
              <th className="px-4 py-3 border-r border-slate-200 w-40 sticky left-0 bg-slate-50 z-30 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">Motorista</th>
              {days.map((day, i) => (
                <th 
                  key={i} 
                  className={`px-0 py-2 text-center border-r border-slate-200 min-w-[36px] ${isWeekend(day) ? 'bg-[#F8FAFC]' : ''}`}
                >
                  <div className={`mb-1 ${isToday(day) ? 'text-blue-600 font-bold' : isWeekend(day) ? 'text-[#94A3B8] font-normal' : ''}`}>
                    {format(day, 'dd')}
                  </div>
                  <div className={`font-medium ${isWeekend(day) ? 'text-[#94A3B8] font-normal' : 'opacity-70'}`}>
                    {format(day, 'EEE', { locale: ptBR }).substring(0, 3)}
                  </div>
                  {isToday(day) && (
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-1 bg-blue-600 rounded-full mt-1" />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {motoristas?.map((motorista) => {
              const motoristaViagens = getViagensForMotorista(motorista.id);
              const isFerias = motorista.status === 'Férias';
              
              return (
                <tr key={motorista.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors h-12 ${isFerias ? 'bg-amber-50' : ''}`}>
                  <td className={`px-4 py-2 border-r border-slate-200 font-medium text-slate-700 sticky left-0 z-10 truncate max-w-[160px] shadow-[2px_0_5px_rgba(0,0,0,0.05)] ${isFerias ? 'bg-amber-50' : 'bg-white'}`}>
                    <div className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${motorista.status === 'Ativo' ? 'bg-emerald-500' : motorista.status === 'Férias' ? 'bg-amber-500' : 'bg-slate-400'}`} />
                      <span className="truncate" title={motorista.nome}>{motorista.nome}</span>
                    </div>
                  </td>
                  {days.map((day, i) => {
                    const dateStr = format(day, 'yyyy-MM-dd');
                    
                    // Check if a trip starts or continues on this day
                    const trip = motoristaViagens.find(v => dateStr >= v.data_saida && dateStr <= (v.data_retorno || v.data_saida));
                    
                    const isStart = trip && dateStr === trip.data_saida;
                    const isEnd = trip && dateStr === (trip.data_retorno || trip.data_saida);
                    const isMiddle = trip && !isStart && !isEnd;
                    const isSingleDay = isStart && isEnd;

                    return (
                      <td 
                        key={i} 
                        className={`p-0 border-r border-slate-200 relative group ${isWeekend(day) ? 'bg-[#F8FAFC]' : ''} ${motorista.status !== 'Ativo' ? 'bg-slate-100/30' : 'cursor-pointer hover:bg-blue-50/50'}`}
                        onClick={() => !trip && motorista.status === 'Ativo' && onCellClick(motorista, day)}
                      >
                        {trip ? (
                          <div 
                            className={`absolute inset-y-1 z-5 flex items-center px-1 cursor-pointer transition-all hover:brightness-95 ${
                              trip.cancelada ? 'bg-red-500' : (trip.tipo_servico === 'Intermunicipal' ? 'bg-blue-600' : 'bg-slate-500')
                            } ${isStart ? 'left-1 rounded-l-md' : 'left-0'} ${isEnd ? 'right-1 rounded-r-md' : 'right-0'} ${isSingleDay ? 'rounded-md' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onViagemClick(motorista, trip);
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setTooltip({
                                x: rect.left + rect.width / 2,
                                y: rect.top,
                                data: trip
                              });
                            }}
                            onMouseLeave={() => setTooltip(null)}
                          >
                            {isWeekend(day) && (
                              <div className="absolute -top-1 -right-1 w-[18px] h-[14px] bg-[#FEF3C7] text-[#92400E] text-[9px] flex items-center justify-center rounded-[3px] font-bold shadow-sm z-10">
                                FDS
                              </div>
                            )}
                            {(isStart || isSingleDay) && (
                              <span className="text-[9px] text-white font-bold truncate px-0.5 leading-none">
                                {trip.destinos?.[0]?.municipio_nome || trip.destino_cidade}
                              </span>
                            )}
                            {isEnd && !isSingleDay && (
                              <Flag className="w-2.5 h-2.5 text-white ml-auto shrink-0" />
                            )}
                          </div>
                        ) : (
                          motorista.status === 'Ativo' && (
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex justify-center items-center h-full">
                              <Plus className="w-3 h-3 text-blue-400" />
                            </div>
                          )
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Resumo do Mês */}
      <div className="p-4 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between text-slate-500 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-700">{format(currentDate, 'MMMM yyyy', { locale: ptBR })}</span>
          <span className="text-slate-300">|</span>
          <span>Resumo</span>
        </div>
        <div className="flex gap-6 font-mono">
          <div>
            <span className="font-bold text-slate-700">{viagens?.length || 0}</span> viagens lançadas
          </div>
          <div>
            <span className="font-bold text-slate-700">{formatCurrency(viagens?.reduce((acc, v) => acc + (v.valor_total || 0), 0) || 0)}</span> em diárias
          </div>
          <div>
            <span className="font-bold text-slate-700">{new Set(viagens?.map(v => v.motorista_id)).size}</span> de {motoristas?.length || 0} motoristas escalados
          </div>
        </div>
      </div>

      {/* Tooltip Customizado */}
      {tooltip && (
        <div 
          className="fixed z-[100] bg-white p-3 rounded-lg shadow-xl border border-slate-200 pointer-events-none -translate-x-1/2 -translate-y-full mt-[-8px]"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="text-xs space-y-1">
            <p className="font-bold text-slate-800 border-b border-slate-100 pb-1 mb-1">{tooltip.data.motorista_nome}</p>
            <p className="flex items-center gap-1 text-slate-600">
              <span className="text-blue-500">📍</span> 
              {tooltip.data.destinos?.map((d: any) => d.municipio_nome || d.municipio_manual).join(' → ') || tooltip.data.destino_cidade}
            </p>
            <p className="flex items-center gap-1 text-slate-600">
              <span className="text-blue-500">📅</span>
              {format(parseISO(tooltip.data.data_saida), 'dd/MM')} a {tooltip.data.data_retorno ? format(parseISO(tooltip.data.data_retorno), 'dd/MM') : format(parseISO(tooltip.data.data_saida), 'dd/MM')} 
              ({differenceInDays(parseISO(tooltip.data.data_retorno || tooltip.data.data_saida), parseISO(tooltip.data.data_saida)) + 1} dias)
            </p>
            <p className="flex items-center gap-1 font-bold text-emerald-600">
              <span className="text-emerald-500">💰</span>
              {formatCurrency(tooltip.data.valor_total)}
            </p>
            <p className="text-[9px] text-slate-400 pt-1 italic">Clique para editar ou excluir</p>
          </div>
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-white" />
        </div>
      )}
    </div>
  );
}
