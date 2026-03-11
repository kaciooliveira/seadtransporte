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
import express from 'express';
import { 
  startOfWeek, endOfWeek, 
  startOfMonth, endOfMonth, 
  startOfQuarter, endOfQuarter,
  startOfYear, endOfYear,
  subMonths, format, parseISO,
  isWithinInterval, differenceInDays,
  addDays, getMonth, getYear
} from 'date-fns';
import db from '../src/server_db.ts';
import jwt from 'jsonwebtoken';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'sead-transporte-secret-key';

// Middleware for protected routes
const authenticate = (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Token não fornecido' });
  
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Token inválido' });
  }
};

// Utilitário para calcular o período
function calcularPeriodo(tipo: string, params: any) {
  const now = new Date();
  let start: Date;
  let end: Date;

  switch (tipo) {
    case 'semanal':
      start = startOfWeek(now, { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
      break;
    case 'quinzenal':
      if (now.getDate() <= 15) {
        start = startOfMonth(now);
        end = addDays(start, 14);
      } else {
        start = addDays(startOfMonth(now), 15);
        end = endOfMonth(now);
      }
      break;
    case 'mensal':
      const m = params.month ? parseInt(params.month) - 1 : getMonth(now);
      const y = params.year ? parseInt(params.year) : getYear(now);
      const baseDate = new Date(y, m, 1);
      start = startOfMonth(baseDate);
      end = endOfMonth(baseDate);
      break;
    case 'trimestral':
      start = startOfQuarter(now);
      end = endOfQuarter(now);
      break;
    case 'semestral':
      if (getMonth(now) < 6) {
        start = new Date(getYear(now), 0, 1);
        end = new Date(getYear(now), 5, 30, 23, 59, 59);
      } else {
        start = new Date(getYear(now), 6, 1);
        end = new Date(getYear(now), 11, 31, 23, 59, 59);
      }
      break;
    case 'anual':
      const year = params.year ? parseInt(params.year) : getYear(now);
      start = startOfYear(new Date(year, 0, 1));
      end = endOfYear(new Date(year, 0, 1));
      break;
    case 'personalizado':
      start = parseISO(params.dataInicio);
      end = parseISO(params.dataFim);
      break;
    default:
      start = startOfMonth(now);
      end = endOfMonth(now);
  }

  return { 
    dataInicio: format(start, 'yyyy-MM-dd'), 
    dataFim: format(end, 'yyyy-MM-dd') 
  };
}

// GET /api/relatorios/resumo
router.get('/resumo', authenticate, (req, res) => {
  const periodo = calcularPeriodo(req.query.tipoPeriodo as string, req.query);
  
  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total_viagens,
      COUNT(DISTINCT motorista_id) as motoristas_que_viajaram,
      SUM(dias_cheios) as total_dias_cheios,
      SUM(meias_diarias) as total_meias_diarias,
      SUM(valor_total) as total_geral_reais,
      AVG(valor_total) as media_por_viagem,
      AVG(total_dias) as media_dias_por_viagem,
      MAX(valor_total) as maior_viagem_valor,
      (SELECT COUNT(*) FROM viagens WHERE recusada = 1 AND data_saida BETWEEN ? AND ?) as total_recusas
    FROM viagens 
    WHERE recusada = 0 AND cancelada = 0 AND data_saida BETWEEN ? AND ?
  `).get(periodo.dataInicio, periodo.dataFim, periodo.dataInicio, periodo.dataFim) as any;

  res.json({ ...stats, periodo });
});

// GET /api/relatorios/por-motorista
router.get('/por-motorista', authenticate, (req, res) => {
  const { tipoPeriodo, motoristaIds, statusMotorista, topN, faixaMinReais, faixaMaxReais, ordenarPor } = req.query;
  const periodo = calcularPeriodo(tipoPeriodo as string, req.query);

  // Get all active drivers for team average
  const allActiveDrivers = db.prepare('SELECT id FROM motoristas WHERE status = \'Ativo\'').all();
  
  let query = `
    SELECT 
      m.id, m.nome, m.matricula, m.status, m.nao_viaja,
      COUNT(v.id) as total_viagens,
      COALESCE(SUM(v.dias_cheios), 0) as total_dias_cheios,
      COALESCE(SUM(v.meias_diarias), 0) as total_meias_diarias,
      COALESCE(SUM(v.total_dias), 0) as total_dias,
      COALESCE(SUM(v.valor_total), 0) as total_reais,
      (SELECT COUNT(*) FROM viagens WHERE motorista_id = m.id AND recusada = 1 AND data_saida BETWEEN ? AND ?) as total_recusas,
      (SELECT GROUP_CONCAT(DISTINCT COALESCE(mun2.nome, vd2.municipio_manual)) 
       FROM viagens v2 
       JOIN viagem_destinos vd2 ON v2.id = vd2.viagem_id 
       LEFT JOIN municipios mun2 ON vd2.municipio_id = mun2.id 
       WHERE v2.motorista_id = m.id AND v2.recusada = 0 AND v2.cancelada = 0 AND v2.data_saida BETWEEN ? AND ?) as cidades_visitadas
    FROM motoristas m
    LEFT JOIN viagens v ON m.id = v.motorista_id AND v.recusada = 0 AND v.cancelada = 0 AND v.data_saida BETWEEN ? AND ?
    WHERE 1=1
  `;

  const params: any[] = [
    periodo.dataInicio, periodo.dataFim, // total_recusas
    periodo.dataInicio, periodo.dataFim, // cidades_visitadas
    periodo.dataInicio, periodo.dataFim  // join viagens
  ];

  if (statusMotorista) {
    query += ' AND m.status = ?';
    params.push(statusMotorista);
  }

  if (motoristaIds) {
    const ids = Array.isArray(motoristaIds) ? motoristaIds : [motoristaIds];
    query += ` AND m.id IN (${ids.map(() => '?').join(',')})`;
    params.push(...ids);
  }

  query += ' GROUP BY m.id';

  if (faixaMinReais) {
    query += ' HAVING total_reais >= ?';
    params.push(faixaMinReais);
  }
  if (faixaMaxReais) {
    if (query.includes('HAVING')) {
      query += ' AND total_reais <= ?';
    } else {
      query += ' HAVING total_reais <= ?';
    }
    params.push(faixaMaxReais);
  }

  const orderBy = ordenarPor === 'nome' ? 'm.nome ASC' : 
    '(CASE WHEN m.status = \'Férias\' OR m.nao_viaja = 1 THEN 1 ELSE 0 END) ASC, total_reais DESC';
  query += ` ORDER BY ${orderBy}`;

  if (topN && topN !== 'Todos') {
    query += ' LIMIT ?';
    params.push(parseInt(topN as string));
  }

  const results = db.prepare(query).all(...params) as any[];

  // Calculate team average (on ALL active drivers)
  const teamStats = db.prepare(`
    SELECT COALESCE(SUM(valor_total), 0) as total 
    FROM viagens 
    WHERE recusada = 0 AND cancelada = 0 AND data_saida BETWEEN ? AND ?
  `).get(periodo.dataInicio, periodo.dataFim) as any;
  
  const mediaEquipe = allActiveDrivers.length > 0 ? teamStats.total / allActiveDrivers.length : 0;

  // Calculate ranking and equity status
  const ranking = results.map((r, index) => {
    const diferenca_media = r.total_reais - mediaEquipe;
    const percentual_vs_media = mediaEquipe > 0 ? (r.total_reais / mediaEquipe) * 100 : 100;
    
    let status_equidade = 'equilibrado';
    if (r.total_reais === 0) status_equidade = 'sem valor';
    else if (percentual_vs_media < 85) status_equidade = 'abaixo';
    else if (percentual_vs_media > 115) status_equidade = 'acima';

    return {
      ...r,
      media_equipe: mediaEquipe,
      diferenca_media,
      percentual_vs_media,
      status_equidade,
      posicao_ranking: index + 1
    };
  });

  // Calculate equity classification (CV)
  const values = ranking.map(r => r.total_reais);
  const n = values.length;
  const mean = n > 0 ? values.reduce((a, b) => a + b, 0) / n : 0;
  const variance = n > 0 ? values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n : 0;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? (stdDev / mean) * 100 : 0;

  let classificacao_equidade = 'ÓTIMA';
  if (cv > 80) classificacao_equidade = 'CRÍTICA';
  else if (cv > 60) classificacao_equidade = 'DESEQUILIBRADA';
  else if (cv > 40) classificacao_equidade = 'REGULAR';
  else if (cv > 20) classificacao_equidade = 'BOA';

  res.json({ 
    ranking, 
    periodo, 
    stats: { 
      media_equipe: mediaEquipe, 
      desvio_padrao: stdDev, 
      coeficiente_variacao: cv, 
      classificacao_equidade 
    } 
  });
});

// GET /api/relatorios/por-cidade
router.get('/por-cidade', authenticate, (req, res) => {
  const { tipoPeriodo, estado, cidadeNome } = req.query;
  const periodo = calcularPeriodo(tipoPeriodo as string, req.query);

  let query = `
    SELECT 
      COALESCE(m.nome, vd.municipio_manual) as cidade,
      COALESCE(m.estado, 'Manual') as estado,
      COUNT(DISTINCT v.id) as total_viagens,
      COUNT(DISTINCT v.motorista_id) as motoristas_distintos,
      SUM(v.total_dias) as total_dias_acumulados,
      SUM(v.valor_total) as total_reais_gerados,
      AVG(v.total_dias) as media_dias_por_viagem,
      GROUP_CONCAT(DISTINCT mot.nome) as motoristas_que_foram,
      MAX(v.data_saida) as ultima_visita
    FROM viagem_destinos vd
    JOIN viagens v ON vd.viagem_id = v.id AND v.recusada = 0 AND v.cancelada = 0 AND v.data_saida BETWEEN ? AND ?
    JOIN motoristas mot ON v.motorista_id = mot.id
    LEFT JOIN municipios m ON vd.municipio_id = m.id
    WHERE 1=1
  `;

  const params: any[] = [periodo.dataInicio, periodo.dataFim];

  if (estado) {
    query += ' AND (m.estado = ? OR (m.estado IS NULL AND ? = \'Manual\'))';
    params.push(estado, estado);
  }

  if (cidadeNome) {
    query += ' AND (m.nome LIKE ? OR vd.municipio_manual LIKE ?)';
    params.push(`%${cidadeNome}%`, `%${cidadeNome}%`);
  }

  query += ' GROUP BY cidade, estado ORDER BY total_viagens DESC';

  const results = db.prepare(query).all(...params);
  res.json(results);
});

// GET /api/relatorios/individual/:motoristaId
router.get('/individual/:motoristaId', authenticate, (req, res) => {
  const { motoristaId } = req.params;
  const { tipoPeriodo } = req.query;
  const periodo = calcularPeriodo(tipoPeriodo as string, req.query);

  const motorista = db.prepare('SELECT * FROM motoristas WHERE id = ?').get(motoristaId) as any;
  if (!motorista) return res.status(404).json({ error: 'Motorista não encontrado' });

  const viagens = db.prepare(`
    SELECT v.*, 
      (SELECT GROUP_CONCAT(COALESCE(m.nome, vd.municipio_manual), ' -> ') 
       FROM viagem_destinos vd 
       LEFT JOIN municipios m ON vd.municipio_id = m.id 
       WHERE vd.viagem_id = v.id 
       ORDER BY vd.ordem) as rota_completa
    FROM viagens v
    WHERE v.motorista_id = ? AND v.data_saida BETWEEN ? AND ?
    ORDER BY v.data_saida DESC
  `).all(motoristaId, periodo.dataInicio, periodo.dataFim) as any[];

  const evolucaoMensal = db.prepare(`
    SELECT 
      strftime('%m/%Y', data_saida) as mes_ano,
      COUNT(*) as total_viagens,
      SUM(valor_total) as total_reais
    FROM viagens
    WHERE motorista_id = ? AND recusada = 0 AND cancelada = 0
    GROUP BY mes_ano
    ORDER BY data_saida DESC
    LIMIT 12
  `).all(motoristaId);

  const topCidades = db.prepare(`
    SELECT 
      COALESCE(m.nome, vd.municipio_manual) as cidade,
      COUNT(*) as total
    FROM viagem_destinos vd
    JOIN viagens v ON vd.viagem_id = v.id AND v.motorista_id = ? AND v.recusada = 0 AND v.cancelada = 0
    LEFT JOIN municipios m ON vd.municipio_id = m.id
    GROUP BY cidade
    ORDER BY total DESC
    LIMIT 5
  `).all(motoristaId);

  const ranking = db.prepare(`
    SELECT motorista_id, SUM(valor_total) as total
    FROM viagens
    WHERE recusada = 0 AND cancelada = 0 AND data_saida BETWEEN ? AND ?
    GROUP BY motorista_id
    ORDER BY total DESC
  `).all(periodo.dataInicio, periodo.dataFim) as any[];

  const posicaoRanking = ranking.findIndex(r => r.motorista_id === parseInt(motoristaId)) + 1;

  const totais = db.prepare(`
    SELECT 
      COUNT(*) as total_viagens,
      SUM(CASE WHEN recusada = 1 THEN 1 ELSE 0 END) as total_recusas,
      SUM(CASE WHEN recusada = 0 AND cancelada = 0 THEN valor_total ELSE 0 END) as total_reais,
      SUM(CASE WHEN recusada = 0 AND cancelada = 0 THEN total_dias ELSE 0 END) as total_dias
    FROM viagens
    WHERE motorista_id = ? AND data_saida BETWEEN ? AND ?
  `).get(motoristaId, periodo.dataInicio, periodo.dataFim) as any;

  res.json({
    motorista,
    viagens,
    evolucaoMensal,
    topCidades,
    posicaoRanking,
    totais
  });
});

// GET /api/relatorios/comparativo-anual
router.get('/comparativo-anual', authenticate, (req, res) => {
  const { ano1, ano2, motoristaIds } = req.query;
  const a1 = Number(ano1 || getYear(new Date()));
  const a2 = Number(ano2 || a1 - 1);

  let filter = '';
  const params: any[] = [a1, a2];
  if (motoristaIds) {
    const ids = Array.isArray(motoristaIds) ? motoristaIds : [motoristaIds];
    filter = ` AND motorista_id IN (${ids.map(() => '?').join(',')})`;
    params.push(...ids);
  }

  const query = `
    SELECT 
      strftime('%Y', data_saida) as ano,
      strftime('%m', data_saida) as mes,
      COUNT(*) as total_viagens,
      SUM(valor_total) as total_reais,
      COUNT(DISTINCT motorista_id) as motoristas_distintos
    FROM viagens
    WHERE recusada = 0 AND cancelada = 0 AND (strftime('%Y', data_saida) = ? OR strftime('%Y', data_saida) = ?)
    ${filter}
    GROUP BY ano, mes
    ORDER BY ano, mes
  `;

  const results = db.prepare(query).all(...params);
  res.json(results);
});

// GET /api/relatorios/equidade-historica
router.get('/equidade-historica', authenticate, (req, res) => {
  const { mesesConsecutivos = 3, ano = getYear(new Date()) } = req.query;
  
  // Get monthly totals for all drivers in one query
  const monthlyData = db.prepare(`
    SELECT 
      motorista_id,
      strftime('%m', data_saida) as mes,
      SUM(valor_total) as total
    FROM viagens
    WHERE recusada = 0 AND cancelada = 0 AND strftime('%Y', data_saida) = ?
    GROUP BY motorista_id, mes
  `).all(ano.toString()) as any[];

  // Get monthly averages for the team
  const monthlyAverages = db.prepare(`
    SELECT 
      mes,
      AVG(total_reais) as media
    FROM (
      SELECT motorista_id, strftime('%m', data_saida) as mes, SUM(valor_total) as total_reais
      FROM viagens
      WHERE recusada = 0 AND cancelada = 0 AND strftime('%Y', data_saida) = ?
      GROUP BY motorista_id, mes
    )
    GROUP BY mes
  `).all(ano.toString()) as any[];

  const motoristas = db.prepare('SELECT id, nome FROM motoristas WHERE status = \'Ativo\'').all() as any[];
  
  const historico = motoristas.map(m => {
    const statusMensal = [];
    let seqAbaixo = 0;
    let seqAcima = 0;
    let alerta = null;

    for (let mes = 1; mes <= 12; mes++) {
      const mesStr = mes.toString().padStart(2, '0');
      const dataMes = monthlyData.find(d => d.motorista_id === m.id && d.mes === mesStr);
      const mediaMes = monthlyAverages.find(a => a.mes === mesStr)?.media || 0;
      const total = dataMes?.total || 0;

      let status = 'equilibrado';
      if (mediaMes > 0) {
        const perc = (total / mediaMes) * 100;
        if (perc < 85) {
          status = 'abaixo';
          seqAbaixo++;
          seqAcima = 0;
        } else if (perc > 115) {
          status = 'acima';
          seqAcima++;
          seqAbaixo = 0;
        } else {
          seqAbaixo = 0;
          seqAcima = 0;
        }
      }

      statusMensal.push({ mes, status, total });

      if (seqAbaixo >= Number(mesesConsecutivos)) {
        alerta = `${seqAbaixo} meses consecutivos abaixo da média`;
      } else if (seqAcima >= Number(mesesConsecutivos)) {
        alerta = `${seqAcima} meses consecutivos acima da média`;
      }
    }

    return {
      id: m.id,
      nome: m.nome,
      statusMensal,
      alerta,
      abaixo: statusMensal.filter(s => s.status === 'abaixo').length,
      acima: statusMensal.filter(s => s.status === 'acima').length,
      equilibrado: statusMensal.filter(s => s.status === 'equilibrado').length
    };
  });

  res.json(historico);
});

// GET /api/relatorios/projecao-mensal
router.get('/projecao-mensal', authenticate, (req, res) => {
  const now = new Date();
  const start = format(startOfMonth(now), 'yyyy-MM-dd');
  const today = format(now, 'yyyy-MM-dd');
  const end = format(endOfMonth(now), 'yyyy-MM-dd');
  
  const diasPassados = now.getDate();
  const diasNoMes = endOfMonth(now).getDate();
  const diasRestantes = diasNoMes - diasPassados;

  const stats = db.prepare(`
    SELECT 
      COUNT(*) as viagens_ate_hoje,
      SUM(valor_total) as total_reais_ate_hoje
    FROM viagens
    WHERE recusada = 0 AND cancelada = 0 AND data_saida BETWEEN ? AND ?
  `).get(start, today) as any;

  const totalReais = stats.total_reais_ate_hoje || 0;
  const ritmoDiario = totalReais / diasPassados;
  const projecaoReaisMes = ritmoDiario * diasNoMes;
  const projecaoReaisRestante = projecaoReaisMes - totalReais;

  const viagensAteHoje = stats.viagens_ate_hoje || 0;
  const ritmoViagens = viagensAteHoje / diasPassados;
  const projecaoViagensMes = Math.round(ritmoViagens * diasNoMes);

  res.json({
    dias_passados: diasPassados,
    dias_restantes: diasRestantes,
    viagens_ate_hoje: viagensAteHoje,
    total_reais_ate_hoje: totalReais,
    projecao_viagens_mes: projecaoViagensMes,
    projecao_reais_mes: projecaoReaisMes,
    projecao_reais_restante: projecaoReaisRestante
  });
});

export default router;
