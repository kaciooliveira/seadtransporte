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
import db from '../src/server_db.ts';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import * as xlsx from 'xlsx';
import { format } from 'date-fns';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'sead-transporte-secret-key';

// Multer config for logo upload
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 500 * 1024 }, // 500KB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'image/png' || file.mimetype === 'image/jpeg') {
      cb(null, true);
    } else {
      cb(new Error('Apenas PNG ou JPG são permitidos'));
    }
  }
});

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

const requireAdmin = (req: any, res: any, next: any) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Acesso negado. Requer perfil Administrador.' });
  }
  next();
};

const requireGestor = (req: any, res: any, next: any) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'gestor') {
    return res.status(403).json({ error: 'Acesso negado. Requer perfil Gestor ou Administrador.' });
  }
  next();
};

// Helper for audit logging
const registrarLog = (tabela: string, registroId: number, acao: string, dadosAnteriores: any, dadosNovos: any, usuario: any) => {
  try {
    db.prepare(`
      INSERT INTO log_auditoria (tabela, registro_id, acao, dados_anteriores, dados_novos, usuario_id, usuario_nome, usuario_matricula)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      tabela, 
      registroId, 
      acao, 
      dadosAnteriores ? JSON.stringify(dadosAnteriores) : null, 
      dadosNovos ? JSON.stringify(dadosNovos) : null, 
      usuario?.id || null,
      usuario?.nome || null,
      usuario?.matricula || null
    );
  } catch (e) {
    console.error('Erro ao registrar log de auditoria:', e);
  }
};

// GET /api/configuracoes
router.get('/', (req, res) => {
  try {
    let config = db.prepare('SELECT * FROM configuracoes WHERE id = 1').get() as any;
    
    if (!config) {
      console.log('Configurações não encontradas (id=1). Inserindo padrões...');
      db.prepare(`
        INSERT INTO configuracoes (
          id, valor_diaria_cheia, valor_meia_diaria, alerta_cnh_dias, 
          alerta_equidade_percent, alerta_sem_viagem_dias, dashboard_top_n, 
          dashboard_metrica_padrao, pdf_nome_setor, pdf_nome_gestor
        ) VALUES (1, 230.00, 115.00, 60, 30, 30, 0, 'valor_total', 'Setor de Transporte', '')
      `).run();
      config = db.prepare('SELECT * FROM configuracoes WHERE id = 1').get() as any;
    }
    
    res.json(config);
  } catch (error: any) {
    console.error('Erro ao buscar configurações:', error);
    res.status(500).json({ error: 'Erro interno ao buscar configurações' });
  }
});

// GET /api/configuracoes/logo (separate endpoint to get logo if needed)
router.get('/logo', (req, res) => {
  const config = db.prepare('SELECT pdf_logo_base64 FROM configuracoes WHERE id = 1').get() as any;
  res.json({ logo: config?.pdf_logo_base64 });
});

// PUT /api/configuracoes
router.put('/', authenticate, requireGestor, (req, res) => {
  const { 
    valor_diaria_cheia, valor_meia_diaria, alerta_cnh_dias, 
    alerta_equidade_percent, alerta_sem_viagem_dias, 
    dashboard_top_n, dashboard_metrica_padrao, 
    pdf_nome_setor, pdf_nome_gestor,
    nome_sistema
  } = req.body;

  console.log('Recebendo atualização de configurações:', req.body);

  // Explicit numeric conversions
  const valor_diaria_cheia_num = parseFloat(valor_diaria_cheia);
  const valor_meia_diaria_num = parseFloat(valor_meia_diaria);
  const alerta_cnh_dias_num = parseInt(alerta_cnh_dias);
  const alerta_equidade_percent_num = parseInt(alerta_equidade_percent);
  const alerta_sem_viagem_dias_num = parseInt(alerta_sem_viagem_dias);
  const dashboard_top_n_num = parseInt(dashboard_top_n);

  // Validations with explicit checks for undefined/NaN
  if (isNaN(valor_diaria_cheia_num) || valor_diaria_cheia_num <= 0 || valor_diaria_cheia_num > 9999.99) 
    return res.status(400).json({ error: 'Valor diária cheia inválido' });
    
  if (isNaN(valor_meia_diaria_num) || valor_meia_diaria_num <= 0 || valor_meia_diaria_num >= valor_diaria_cheia_num) 
    return res.status(400).json({ error: 'Valor meia diária inválido' });
    
  if (isNaN(alerta_cnh_dias_num) || alerta_cnh_dias_num < 15 || alerta_cnh_dias_num > 180) 
    return res.status(400).json({ error: 'Alerta CNH dias inválido (mín 15, máx 180)' });
    
  if (isNaN(alerta_equidade_percent_num) || alerta_equidade_percent_num < 10 || alerta_equidade_percent_num > 100) 
    return res.status(400).json({ error: 'Alerta equidade % inválido (mín 10, máx 100)' });
    
  if (isNaN(alerta_sem_viagem_dias_num) || alerta_sem_viagem_dias_num < 7 || alerta_sem_viagem_dias_num > 90) 
    return res.status(400).json({ error: 'Alerta sem viagem dias inválido (mín 7, máx 90)' });
    
  if (isNaN(dashboard_top_n_num) || dashboard_top_n_num < 0 || dashboard_top_n_num > 20) 
    return res.status(400).json({ error: 'Dashboard Top N inválido' });
    
  if (!['valor_total', 'total_viagens'].includes(dashboard_metrica_padrao)) 
    return res.status(400).json({ error: 'Métrica padrão inválida' });
    
  if (pdf_nome_setor?.length > 150) return res.status(400).json({ error: 'Nome do setor muito longo' });
  if (pdf_nome_gestor?.length > 150) return res.status(400).json({ error: 'Nome do gestor muito longo' });
  if (nome_sistema?.length > 100) 
    return res.status(400).json({ error: 'Nome do sistema muito longo (máx 100 caracteres)' });

  try {
    // Ensure config exists
    db.prepare('INSERT OR IGNORE INTO configuracoes (id) VALUES (1)').run();
    
    const oldConfig = db.prepare('SELECT * FROM configuracoes WHERE id = 1').get() as any;
    const userId = (req as any).user.id;

    const transaction = db.transaction(() => {
      // Audit changes
      const fields = [
        'valor_diaria_cheia', 'valor_meia_diaria', 'alerta_cnh_dias', 
        'alerta_equidade_percent', 'alerta_sem_viagem_dias', 
        'dashboard_top_n', 'dashboard_metrica_padrao', 
        'pdf_nome_setor', 'pdf_nome_gestor', 'nome_sistema'
      ];

      fields.forEach(field => {
        const newValue = req.body[field];
        const oldValue = oldConfig[field];
        
        if (oldValue != newValue) {
          db.prepare('INSERT INTO configuracoes_historico (campo, valor_antigo, valor_novo, alterado_por) VALUES (?, ?, ?, ?)')
            .run(field, String(oldValue), String(newValue), userId);
        }
      });

      console.log('Executando UPDATE no banco...');
      const result = db.prepare(`
        UPDATE configuracoes SET 
          valor_diaria_cheia = ?, valor_meia_diaria = ?, alerta_cnh_dias = ?, 
          alerta_equidade_percent = ?, alerta_sem_viagem_dias = ?, 
          dashboard_top_n = ?, dashboard_metrica_padrao = ?, 
          pdf_nome_setor = ?, pdf_nome_gestor = ?, 
          nome_sistema = ?,
          updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = 1
      `).run(
        valor_diaria_cheia_num, valor_meia_diaria_num, alerta_cnh_dias_num, 
        alerta_equidade_percent_num, alerta_sem_viagem_dias_num, 
        dashboard_top_n_num, dashboard_metrica_padrao, 
        pdf_nome_setor, pdf_nome_gestor, 
        nome_sistema || 'SEAD Transporte',
        userId
      );
      
      const newConfig = db.prepare('SELECT * FROM configuracoes WHERE id = 1').get();
      registrarLog('configuracoes', 1, 'UPDATE', oldConfig, newConfig, (req as any).user);
      
      console.log('Resultado do UPDATE:', result);
      return result;
    });

    const updateResult = transaction();
    
    if (updateResult.changes === 0) {
      console.error('Nenhuma linha foi atualizada no banco!');
      return res.status(500).json({ error: 'Falha ao persistir dados no banco' });
    }

    const newConfig = db.prepare('SELECT * FROM configuracoes WHERE id = 1').get();
    res.json(newConfig);
  } catch (error: any) {
    console.error('Erro ao salvar configurações:', error);
    res.status(500).json({ error: `Erro interno: ${error.message}` });
  }
});

// PUT /api/configuracoes/senha
router.put('/senha', authenticate, (req, res) => {
  const { senhaAtual, novoLogin, novaMatricula, novaSenha, confirmarSenha } = req.body;
  const userId = (req as any).user.id;

  const user = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(userId) as any;
  if (!user || !bcrypt.compareSync(senhaAtual, user.senha_hash)) {
    return res.status(400).json({ error: 'Senha atual incorreta' });
  }

  if (novaSenha && (novaSenha.length < 8 || !/[0-9]/.test(novaSenha) || !/[a-zA-Z]/.test(novaSenha))) {
    return res.status(400).json({ error: 'Nova senha deve ter 8+ caracteres, 1 letra e 1 número' });
  }

  if (novaSenha && novaSenha !== confirmarSenha) {
    return res.status(400).json({ error: 'Confirmação de senha não confere' });
  }

  if (novoLogin.length < 4) {
    return res.status(400).json({ error: 'Login deve ter no mínimo 4 caracteres' });
  }

  const loginExists = db.prepare('SELECT id FROM usuarios WHERE email = ? AND id != ?').get(novoLogin, userId);
  if (loginExists) {
    return res.status(400).json({ error: 'Este login já está em uso' });
  }

  const transaction = db.transaction(() => {
    const oldData = { ...user };
    if (novaSenha) {
      const senhaHash = bcrypt.hashSync(novaSenha, 10);
      db.prepare('UPDATE usuarios SET email = ?, matricula = ?, senha_hash = ? WHERE id = ?').run(novoLogin, novaMatricula, senhaHash, userId);
    } else {
      db.prepare('UPDATE usuarios SET email = ?, matricula = ? WHERE id = ?').run(novoLogin, novaMatricula, userId);
    }
    
    const newData = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(userId);
    registrarLog('usuarios', userId, 'UPDATE_PROFILE', oldData, newData, (req as any).user);

    db.prepare('INSERT INTO configuracoes_historico (campo, valor_antigo, valor_novo, alterado_por) VALUES (?, ?, ?, ?)')
      .run('login', user.email, novoLogin, userId);
    if (novaSenha) {
      db.prepare('INSERT INTO configuracoes_historico (campo, valor_antigo, valor_novo, alterado_por) VALUES (?, ?, ?, ?)')
        .run('senha', 'alterado', 'alterado', userId);
    }
  });

  transaction();
  
  const updatedUser = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(userId) as any;
  const newToken = jwt.sign({ id: userId, role: updatedUser.role, matricula: updatedUser.matricula, nome: updatedUser.nome }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ success: true, token: newToken });
});

// POST /api/configuracoes/logo
router.post('/logo', authenticate, requireGestor, upload.single('logo'), (req: any, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado' });
  
  const base64 = req.file.buffer.toString('base64');
  const mimeType = req.file.mimetype;
  const dataUri = `data:${mimeType};base64,${base64}`;

  db.prepare('UPDATE configuracoes SET pdf_logo_base64 = ? WHERE id = 1').run(dataUri);
  
  res.json({ sucesso: true, tamanho: `${Math.round(req.file.size / 1024)}KB` });
});

// DELETE /api/configuracoes/logo
router.delete('/logo', authenticate, requireGestor, (req, res) => {
  db.prepare('UPDATE configuracoes SET pdf_logo_base64 = NULL WHERE id = 1').run();
  res.json({ sucesso: true });
});

// GET /api/configuracoes/logs
router.get('/logs', authenticate, requireAdmin, (req, res) => {
  try {
    const logs = db.prepare(`
      SELECT * FROM log_auditoria 
      ORDER BY timestamp DESC 
      LIMIT 100
    `).all();
    res.json(logs);
  } catch (error: any) {
    console.error('Erro ao buscar logs:', error);
    res.status(500).json({ error: 'Erro ao buscar logs de auditoria' });
  }
});

// GET /api/configuracoes/historico
router.get('/historico', authenticate, requireAdmin, (req, res) => {
  const historico = db.prepare(`
    SELECT h.*, u.nome as usuario_nome
    FROM configuracoes_historico h
    JOIN usuarios u ON h.alterado_por = u.id
    ORDER BY h.alterado_em DESC
    LIMIT 50
  `).all();
  res.json(historico);
});

// POST /api/configuracoes/backup
router.post('/backup', authenticate, requireAdmin, (req, res) => {
  const motoristas = db.prepare('SELECT * FROM motoristas').all();
  const viagens = db.prepare('SELECT * FROM viagens').all();
  const viagem_destinos = db.prepare('SELECT * FROM viagem_destinos').all();
  const municipios = db.prepare('SELECT * FROM municipios').all();
  const configuracoes = db.prepare('SELECT id, valor_diaria_cheia, valor_meia_diaria, alerta_cnh_dias, alerta_equidade_percent, alerta_sem_viagem_dias, dashboard_top_n, dashboard_metrica_padrao, pdf_nome_setor, pdf_nome_gestor FROM configuracoes WHERE id = 1').get();

  const backup = {
    gerado_em: new Date().toISOString(),
    versao: "1.0",
    motoristas,
    viagens,
    viagem_destinos,
    municipios,
    configuracoes
  };

  const filename = `backup_sead_${format(new Date(), 'yyyyMMdd')}.json`;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(backup, null, 2));
});

// POST /api/configuracoes/importar
router.post('/importar', authenticate, requireAdmin, upload.single('file'), (req: any, res) => {
  if (!req.file) return res.status(400).json({ error: 'Arquivo não enviado' });

  try {
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const motoristasData = xlsx.utils.sheet_to_json(workbook.Sheets['Motoristas']) as any[];
    const viagensData = xlsx.utils.sheet_to_json(workbook.Sheets['Viagens']) as any[];

    const relatorio = { importados_motoristas: 0, importados_viagens: 0, erros: 0, detalhes: [] as string[] };

    const transaction = db.transaction(() => {
      // Import Motoristas
      motoristasData.forEach((m, idx) => {
        try {
          if (!m.Nome || !m.Matrícula) throw new Error(`Linha ${idx + 2}: Nome ou Matrícula ausente`);
          db.prepare('INSERT OR IGNORE INTO motoristas (nome, matricula, status) VALUES (?, ?, ?)')
            .run(m.Nome, m.Matrícula, m.Status || 'Ativo');
          relatorio.importados_motoristas++;
        } catch (e: any) {
          relatorio.erros++;
          relatorio.detalhes.push(`Motoristas - ${e.message}`);
        }
      });

      // Import Viagens
      viagensData.forEach((v, idx) => {
        try {
          const motorista = db.prepare('SELECT id FROM motoristas WHERE nome = ?').get(v.Motorista) as any;
          if (!motorista) throw new Error(`Linha ${idx + 2}: Motorista "${v.Motorista}" não encontrado`);
          
          // Simplified import for demo - assuming dates are strings
          db.prepare(`
            INSERT INTO viagens (motorista_id, data_saida, data_retorno, valor_total, created_by)
            VALUES (?, ?, ?, ?, ?)
          `).run(motorista.id, v.Saída, v.Retorno, 0, (req as any).user.id);
          relatorio.importados_viagens++;
        } catch (e: any) {
          relatorio.erros++;
          relatorio.detalhes.push(`Viagens - ${e.message}`);
        }
      });
    });

    transaction();
    res.json(relatorio);
  } catch (e: any) {
    res.status(400).json({ error: `Erro ao processar Excel: ${e.message}` });
  }
});

export default router;
