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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useState } from 'react';
import { Plus, Edit2, Search, X } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Motoristas() {
  const queryClient = useQueryClient();
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const isOperador = currentUser.role === 'operador';
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMotorista, setEditingMotorista] = useState<any>(null);

  const { data: config } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => api.get('/configuracoes').then(res => res.data)
  });

  const { data: motoristas, isLoading } = useQuery({
    queryKey: ['motoristas'],
    queryFn: () => api.get('/motoristas')
  });

  const toggleDisponibilidadeMutation = useMutation({
    mutationFn: ({ id, disponivel_hoje }: { id: number, disponivel_hoje: boolean }) => 
      api.patch(`/motoristas/${id}/disponibilidade`, { disponivel_hoje }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['motoristas'] });
    }
  });

  const saveMutation = useMutation({
    mutationFn: (data: any) => {
      if (editingMotorista) {
        return api.put(`/motoristas/${editingMotorista.id}`, data);
      }
      return api.post('/motoristas', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['motoristas'] });
      setIsModalOpen(false);
      setEditingMotorista(null);
    },
    onError: (error: any) => {
      console.error('Error saving motorista:', error);
      let mensagem = 'Erro ao salvar motorista.';
      try {
        const parsed = JSON.parse(error.message);
        mensagem = parsed.error || mensagem;
      } catch {
        mensagem = error.message || mensagem;
      }
      if (mensagem.includes('UNIQUE') && mensagem.includes('login_usuario')) {
        mensagem = 'Erro: este Login já está sendo usado por outro motorista. Use um login diferente ou deixe o campo em branco.';
      }
      if (mensagem.includes('UNIQUE') && mensagem.includes('matricula')) {
        mensagem = 'Erro: esta Matrícula já está cadastrada para outro motorista.';
      }
      alert(mensagem);
    }
  });

  const filteredMotoristas = motoristas?.filter((m: any) => 
    m.nome.toLowerCase().includes(search.toLowerCase()) ||
    m.matricula.toLowerCase().includes(search.toLowerCase())
  );

  const handleEdit = (motorista: any) => {
    setEditingMotorista(motorista);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingMotorista(null);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Motoristas</h1>
        <button 
          onClick={handleAddNew}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Novo Motorista
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input 
              type="text"
              placeholder="Buscar por nome ou matrícula..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-slate-500">Carregando motoristas...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Nome</th>
                  <th className="px-6 py-3">Matrícula</th>
                  <th className="px-6 py-3">CNH</th>
                  <th className="px-6 py-3">Validade CNH</th>
                  <th className="px-6 py-3">Veículo</th>
                  <th className="px-6 py-3">Placa</th>
                  <th className="px-6 py-3">Não Viaja</th>
                  <th className="px-6 py-3">Disponível</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredMotoristas?.map((motorista: any) => {
                  const hoje = new Date();
                  const validade = new Date(motorista.cnh_validade);
                  const diasParaVencer = Math.ceil((validade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                  const isVencida = validade < hoje;
                  const alertaDias = config?.alerta_cnh_dias || 60;
                  const isVencendo = diasParaVencer <= alertaDias && diasParaVencer >= 0;

                  return (
                    <tr key={motorista.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${isVencida ? 'bg-red-50' : ''}`}>
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {motorista.nome}
                        {new Date(motorista.data_nascimento).getDate() === hoje.getDate() && 
                         new Date(motorista.data_nascimento).getMonth() === hoje.getMonth() && ' 🎂'}
                      </td>
                      <td className="px-6 py-4 text-slate-600">{motorista.matricula}</td>
                      <td className="px-6 py-4 text-slate-600">{motorista.cnh_numero} ({motorista.cnh_categoria})</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          isVencida ? 'bg-red-100 text-red-700' :
                          isVencendo ? 'bg-amber-100 text-amber-700' :
                          'bg-emerald-100 text-emerald-700'
                        }`}>
                          {new Date(motorista.cnh_validade).toLocaleDateString('pt-BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{motorista.veiculo_marca_modelo}</td>
                      <td className="px-6 py-4 text-slate-600">{motorista.veiculo_placa}</td>
                      <td className="px-6 py-4 text-center">
                        {motorista.nao_viaja ? (
                          <span className="text-red-500 font-bold text-xs uppercase">Sim</span>
                        ) : (
                          <span className="text-slate-300 text-xs uppercase">Não</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <input 
                          type="checkbox"
                          disabled={isOperador}
                          checked={!!motorista.disponivel_hoje}
                          onChange={(e) => toggleDisponibilidadeMutation.mutate({ id: motorista.id, disponivel_hoje: e.target.checked })}
                          className={cn(
                            "w-4 h-4 text-blue-600 rounded focus:ring-blue-500",
                            isOperador && "opacity-50 cursor-not-allowed"
                          )}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          motorista.status === 'Ativo' ? 'bg-emerald-100 text-emerald-700' :
                          motorista.status === 'Férias' ? 'bg-amber-100 text-amber-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {motorista.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => handleEdit(motorista)}
                          className="text-blue-600 hover:text-blue-800 p-2 rounded-full hover:bg-blue-50 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-800">
                {editingMotorista ? 'Editar Motorista' : 'Novo Motorista'}
              </h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                saveMutation.mutate({
                  nome: formData.get('nome'),
                  matricula: formData.get('matricula'),
                  status: formData.get('status'),
                  data_nascimento: formData.get('data_nascimento'),
                  cnh_numero: formData.get('cnh_numero') || null,
                  cnh_categoria: formData.get('cnh_categoria'),
                  cnh_validade: formData.get('cnh_validade') || null,
                  veiculo_marca_modelo: formData.get('veiculo_marca_modelo') || null,
                  veiculo_placa: formData.get('veiculo_placa') || null,
                  login_usuario: formData.get('login_usuario') || null,
                  ...(formData.get('senha_hash') !== '********' && formData.get('senha_hash') !== '' && { senha_hash: formData.get('senha_hash') }),
                  disponivel_hoje: formData.get('disponivel_hoje') === 'on',
                  observacoes_internas: formData.get('observacoes_internas'),
                  curso_passageiro: formData.get('curso_passageiro') === 'on',
                  nao_viaja: formData.get('nao_viaja') === 'on',
                });
              }}
              className="p-5 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Seção 1: Dados Pessoais */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-500 uppercase border-b pb-1">👤 DADOS PESSOAIS</h3>
                  <div>
                    <label className="text-xs text-slate-500">Nome Completo</label>
                    <input name="nome" defaultValue={editingMotorista?.nome} required className="w-full h-10 px-3 text-sm border rounded-md" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-500">Matrícula</label>
                      <input name="matricula" defaultValue={editingMotorista?.matricula} required className="w-full h-10 px-3 text-sm border rounded-md" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500">Status do Motorista</label>
                      {isOperador ? (
                        <div className="w-full h-10 px-3 text-sm border rounded-md bg-slate-50 flex items-center text-slate-600 font-bold">
                          {editingMotorista?.status || 'Ativo'}
                          <input type="hidden" name="status" value={editingMotorista?.status || 'Ativo'} />
                        </div>
                      ) : (
                        <select name="status" defaultValue={editingMotorista?.status || 'Ativo'} className="w-full h-10 px-3 text-sm border rounded-md">
                          <option value="Ativo">Ativo</option>
                          <option value="Férias">Férias</option>
                          <option value="Licença Médica">Licença Médica</option>
                          <option value="Suspenso">Suspenso</option>
                        </select>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Aniversário</label>
                    <input type="date" name="data_nascimento" defaultValue={editingMotorista?.data_nascimento} required className="w-full h-10 px-3 text-sm border rounded-md" />
                  </div>
                </div>

                {/* Seção 2: CNH */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-500 uppercase border-b pb-1">🪪 CNH</h3>
                  <div>
                    <label className="text-xs text-slate-500">Número da CNH</label>
                    <input name="cnh_numero" defaultValue={editingMotorista?.cnh_numero} className="w-full h-10 px-3 text-sm border rounded-md" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-500">Categoria</label>
                      <select name="cnh_categoria" defaultValue={editingMotorista?.cnh_categoria} className="w-full h-10 px-3 text-sm border rounded-md">
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                        <option value="E">E</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-500">Validade</label>
                      <input type="date" name="cnh_validade" defaultValue={editingMotorista?.cnh_validade} className="w-full h-10 px-3 text-sm border rounded-md" />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-sm mt-2">
                    <input type="checkbox" name="curso_passageiro" defaultChecked={editingMotorista?.curso_passageiro} className="w-4 h-4" />
                    Possui curso de passageiro?
                  </label>
                </div>

                {/* Seção 3: Veículo */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-500 uppercase border-b pb-1">🚗 VEÍCULO</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-500">Marca/Modelo</label>
                      <input name="veiculo_marca_modelo" defaultValue={editingMotorista?.veiculo_marca_modelo} className="w-full h-10 px-3 text-sm border rounded-md" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500">Placa</label>
                      <input name="veiculo_placa" defaultValue={editingMotorista?.veiculo_placa} className="w-full h-10 px-3 text-sm border rounded-md" />
                    </div>
                  </div>
                </div>

                {/* Seção 4: Acesso */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-500 uppercase border-b pb-1">🔐 ACESSO</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-500">Login</label>
                      <input name="login_usuario" defaultValue={editingMotorista?.login_usuario} className="w-full h-10 px-3 text-sm border rounded-md" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500">Senha</label>
                      <input type="text" name="senha_hash" defaultValue={editingMotorista?.senha_hash ? '********' : ''} className="w-full h-10 px-3 text-sm border rounded-md" />
                    </div>
                  </div>
                </div>

                {/* Seção 5: Operacional */}
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-sm font-bold text-slate-500 uppercase border-b pb-1">OBSERVAÇÕES DO MOTORISTA (DOSSIÊ)</h3>
                  {!isOperador && (
                    <div className="flex items-center gap-2 mb-2">
                      <input type="checkbox" name="disponivel_hoje" defaultChecked={editingMotorista?.disponivel_hoje ?? true} className="w-5 h-5" />
                      <label className="text-sm font-bold text-slate-700">⚙️ Disponível Hoje</label>
                    </div>
                  )}
                  {isOperador && <input type="hidden" name="disponivel_hoje" value={editingMotorista?.disponivel_hoje ? 'on' : 'off'} />}
                  <textarea name="observacoes_internas" defaultValue={editingMotorista?.observacoes_internas} rows={4} className="w-full p-3 text-sm border rounded-md" placeholder="Histórico, ocorrências, observações..." />
                </div>

                <div className="space-y-3 md:col-span-2 bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <h3 className="text-sm font-bold text-slate-700 uppercase">Configurações Especiais</h3>
                  <div className="flex flex-col gap-3">
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <div className="relative">
                        <input 
                          type="checkbox" 
                          name="nao_viaja" 
                          defaultChecked={editingMotorista?.nao_viaja} 
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
                      </div>
                      <span className="text-sm font-bold text-slate-700 group-hover:text-red-600 transition-colors">
                        Motorista NÃO VIAJA (Excluir de sugestões e escalas de viagem)
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-md font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-5 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition-colors disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Salvando...' : '💾 Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
