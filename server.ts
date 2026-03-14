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
import { createServer as createViteServer } from 'vite';
import cors from 'cors';
import db from './src/server_db.ts';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import path from 'path';

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'sead-transporte-secret-key';

// Enable foreign keys
db.exec("PRAGMA foreign_keys = ON;");

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    matricula TEXT UNIQUE,
    senha_hash TEXT NOT NULL,
    role TEXT DEFAULT 'gestor'
  );

  CREATE TABLE IF NOT EXISTS configuracoes (
    id INTEGER PRIMARY KEY,
    nome_sistema TEXT DEFAULT 'SEAD Transporte',
    valor_diaria_cheia REAL DEFAULT 230.00,
    valor_meia_diaria REAL DEFAULT 115.00,
    alerta_cnh_dias INTEGER DEFAULT 60,
    alerta_equidade_percent INTEGER DEFAULT 30,
    alerta_sem_viagem_dias INTEGER DEFAULT 30,
    dashboard_top_n INTEGER DEFAULT 0,
    dashboard_metrica_padrao TEXT DEFAULT 'valor_total',
    pdf_nome_setor TEXT DEFAULT 'Setor de Transporte',
    pdf_nome_gestor TEXT DEFAULT '',
    pdf_logo_base64 TEXT,
    updated_by INTEGER REFERENCES usuarios(id),
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS configuracoes_historico (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campo TEXT NOT NULL,
    valor_antigo TEXT,
    valor_novo TEXT,
    alterado_por INTEGER REFERENCES usuarios(id),
    alterado_em DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  INSERT OR IGNORE INTO configuracoes (id) VALUES (1);

  CREATE TABLE IF NOT EXISTS motoristas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    matricula TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'Ativo',
    foto_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    data_nascimento DATE,
    data_admissao DATE,
    cnh_numero TEXT,
    cnh_categoria TEXT,
    cnh_validade DATE,
    veiculo_marca_modelo TEXT,
    veiculo_placa TEXT,
    login_usuario TEXT UNIQUE,
    senha_hash TEXT,
    disponivel_hoje BOOLEAN DEFAULT 1,
    curso_passageiro BOOLEAN DEFAULT 0,
    observacoes_internas TEXT
  );

  CREATE TABLE IF NOT EXISTS destinos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cidade TEXT NOT NULL,
    estado TEXT NOT NULL,
    tipo_padrao TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS viagens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    motorista_id INTEGER NOT NULL,
    destino_id INTEGER, -- Optional now
    tipo_servico TEXT NOT NULL,
    data_saida TEXT NOT NULL,
    data_retorno TEXT,
    total_dias INTEGER,
    dias_cheios INTEGER,
    meias_diarias INTEGER,
    valor_total REAL,
    observacoes TEXT,
    recusada BOOLEAN DEFAULT 0,
    cancelada BOOLEAN DEFAULT 0,
    motivo_recusa TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
    FOREIGN KEY (destino_id) REFERENCES destinos(id),
    FOREIGN KEY (created_by) REFERENCES usuarios(id)
  );

  CREATE TABLE IF NOT EXISTS municipios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    estado TEXT DEFAULT 'GO',
    regiao_metropolitana BOOLEAN DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS viagem_destinos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    viagem_id INTEGER NOT NULL,
    municipio_id INTEGER,
    municipio_manual TEXT,
    ordem INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (viagem_id) REFERENCES viagens(id) ON DELETE CASCADE,
    FOREIGN KEY (municipio_id) REFERENCES municipios(id)
  );

  CREATE TABLE IF NOT EXISTS log_auditoria (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tabela TEXT NOT NULL,
    registro_id INTEGER NOT NULL,
    acao TEXT NOT NULL,
    dados_anteriores TEXT,
    dados_novos TEXT,
    usuario_id INTEGER,
    usuario_nome TEXT,
    usuario_matricula TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );
`);

// Migration: make destino_id nullable in viagens
try {
  const tableInfo = db.prepare("PRAGMA table_info(viagens)").all() as any[];
  const destinoIdCol = tableInfo.find(col => col.name === 'destino_id');
  if (destinoIdCol && destinoIdCol.notnull === 1) {
    console.log('Migrating viagens table to make destino_id nullable...');
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE viagens_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        motorista_id INTEGER NOT NULL,
        destino_id INTEGER,
        tipo_servico TEXT NOT NULL,
        data_saida TEXT NOT NULL,
        data_retorno TEXT,
        total_dias INTEGER,
        dias_cheios INTEGER,
        meias_diarias INTEGER,
        valor_total REAL,
        observacoes TEXT,
        recusada BOOLEAN DEFAULT 0,
        cancelada BOOLEAN DEFAULT 0,
        motivo_recusa TEXT,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
        FOREIGN KEY (destino_id) REFERENCES destinos(id),
        FOREIGN KEY (created_by) REFERENCES usuarios(id)
      );
      INSERT INTO viagens_new SELECT * FROM viagens;
      DROP TABLE viagens;
      ALTER TABLE viagens_new RENAME TO viagens;
      PRAGMA foreign_keys = ON;
    `);
    console.log('Migration complete.');
  }
} catch (e) {
  console.error('Migration error:', e);
}

// Add cancelada column if it doesn't exist
try {
  db.prepare('ALTER TABLE viagens ADD COLUMN cancelada BOOLEAN DEFAULT 0').run();
} catch (e) {}

// Add curso_passageiro column if it doesn't exist
try {
  db.prepare('ALTER TABLE motoristas ADD COLUMN curso_passageiro BOOLEAN DEFAULT 0').run();
} catch (e) {}

// Add data_admissao column if it doesn't exist
try {
  db.prepare('ALTER TABLE motoristas ADD COLUMN data_admissao DATE').run();
} catch (e) {}

// Add nao_viaja column if it doesn't exist
try {
  db.prepare('ALTER TABLE motoristas ADD COLUMN nao_viaja BOOLEAN DEFAULT 0').run();
} catch (e) {}

// Ensure senha_hash exists in motoristas (in case of old schema)
try {
  db.prepare('ALTER TABLE motoristas ADD COLUMN senha_hash TEXT').run();
} catch (e) {}

// Migração: adicionar nome_sistema se não existir
try {
  db.prepare("ALTER TABLE configuracoes ADD COLUMN nome_sistema TEXT DEFAULT 'SEAD Transporte'").run();
} catch (e) {}

// Seed destinations if empty
const destCount = db.prepare('SELECT COUNT(*) as count FROM destinos').get() as { count: number };
if (destCount.count === 0) {
  const stmtDest = db.prepare('INSERT INTO destinos (cidade, estado, tipo_padrao) VALUES (?, ?, ?)');
  stmtDest.run('Goiânia', 'GO', 'Metropolitano');
  stmtDest.run('Aparecida de Goiânia', 'GO', 'Metropolitano');
  stmtDest.run('Senador Canedo', 'GO', 'Metropolitano');
  stmtDest.run('Trindade', 'GO', 'Metropolitano');
  stmtDest.run('Anápolis', 'GO', 'Intermunicipal');
  stmtDest.run('Rio Verde', 'GO', 'Intermunicipal');
  stmtDest.run('Catalão', 'GO', 'Intermunicipal');
  stmtDest.run('Jataí', 'GO', 'Intermunicipal');
  stmtDest.run('Brasília', 'DF', 'Intermunicipal');
}

// Seed municipios if empty
const municipioCount = db.prepare('SELECT COUNT(*) as count FROM municipios').get() as { count: number };
if (municipioCount.count === 0) {
  const municipios = [
    "Abadia de Goiás", "Abadiânia", "Acreúna", "Adelândia", "Água Fria de Goiás",
    "Água Limpa", "Águas Lindas de Goiás", "Alexânia", "Aloândia", "Alto Horizonte",
    "Alto Paraíso de Goiás", "Alvorada do Norte", "Amaralina", "Americano do Brasil",
    "Amorinópolis", "Anápolis", "Anhanguera", "Anicuns", "Aparecida de Goiânia",
    "Aparecida do Rio Doce", "Aporé", "Araçu", "Aragarças", "Aragoiânia", "Araguapaz",
    "Arenópolis", "Aruanã", "Aurilândia", "Avelinópolis", "Baliza", "Barro Alto",
    "Bela Vista de Goiás", "Bom Jardim de Goiás", "Bom Jesus de Goiás", "Bonfinópolis",
    "Bonópolis", "Brazabrantes", "Britânia", "Buriti Alegre", "Buriti de Goiás",
    "Buritinópolis", "Cabeceiras", "Cachoeira Alta", "Cachoeira de Goiás",
    "Cachoeira Dourada", "Caçu", "Caiapônia", "Caldas Novas", "Caldazinha",
    "Campestre de Goiás", "Campinaçu", "Campinorte", "Campo Alegre de Goiás",
    "Campo Limpo de Goiás", "Campos Belos", "Campos Verdes", "Carmo do Rio Verde",
    "Castelândia", "Catalão", "Caturaí", "Cavalcante", "Ceres", "Cezarina",
    "Chapadão do Céu", "Cidade Ocidental", "Cocalzinho de Goiás", "Colinas do Sul",
    "Córrego do Ouro", "Corumbá de Goiás", "Corumbaíba", "Cristalina", "Cristianópolis",
    "Crixás", "Cromínia", "Cumari", "Damianópolis", "Damolândia", "Davinópolis",
    "Diorama", "Divinópolis de Goiás", "Doverlândia", "Edealina", "Edéia",
    "Estrela do Norte", "Faina", "Fazenda Nova", "Firminópolis", "Flores de Goiás",
    "Formosa", "Formoso", "Gameleira de Goiás", "Goianápolis", "Goiandira", "Goianésia",
    "Goiânia", "Goianira", "Goiás", "Goiatuba", "Gouvelândia", "Guapó", "Guaraíta",
    "Guarani de Goiás", "Guarinos", "Heitoraí", "Hidrolândia", "Hidrolina", "Iaciara",
    "Inaciolândia", "Indiara", "Inhumas", "Ipameri", "Ipiranga de Goiás", "Iporá",
    "Israelândia", "Itaberaí", "Itaguari", "Itaguaru", "Itajá", "Itapaci", "Itapirapuã",
    "Itapuranga", "Itarumã", "Itauçu", "Itumbiara", "Ivolândia", "Jandaia", "Jaraguá",
    "Jataí", "Jaupaci", "Jesúpolis", "Joviânia", "Jussara", "Lagoa Santa", "Leopoldo de Bulhões",
    "Luziânia", "Mairipotaba", "Mambaí", "Mara Rosa", "Marzagão", "Matrinchã", "Maurilândia",
    "Mimoso de Goiás", "Minaçu", "Mineiros", "Moiporá", "Monte Alegre de Goiás",
    "Montes Claros de Goiás", "Montividiu", "Montividiu do Norte", "Morrinhos",
    "Morro Agudo de Goiás", "Mossâmedes", "Mozarlândia", "Mundo Novo", "Mutunópolis",
    "Nazário", "Nerópolis", "Niquelândia", "Nova América", "Nova Aurora", "Nova Crixás",
    "Nova Glória", "Nova Iguaçu de Goiás", "Nova Roma", "Nova Veneza", "Novo Brasil",
    "Novo Gama", "Novo Planalto", "Orizona", "Ouro Verde de Goiás", "Ouvidor",
    "Padre Bernardo", "Palestina de Goiás", "Palmelo", "Palminópolis", "Panamá",
    "Paranaiguara", "Paraúna", "Perolândia", "Petrolina de Goiás", "Pilar de Goiás",
    "Piracanjuba", "Piranhas", "Pirenópolis", "Pires do Rio", "Planaltina", "Pontalina",
    "Porangatu", "Porteirão", "Portelândia", "Posse", "Professor Jamil", "Quirinópolis",
    "Rialma", "Rianápolis", "Rio Quente", "Rio Verde", "Rubiataba", "Sanclerlândia",
    "Santa Bárbara de Goiás", "Santa Cruz de Goiás", "Santa Fé de Goiás",
    "Santa Helena de Goiás", "Santa Isabel", "Santa Rita do Araguaia",
    "Santa Rita do Novo Destino", "Santa Rosa de Goiás", "Santa Tereza de Goiás",
    "Santa Terezinha de Goiás", "Santo Antônio da Barra", "Santo Antônio de Goiás",
    "Santo Antônio do Descoberto", "São Domingos", "São Francisco de Goiás",
    "São João d'Aliança", "São João da Paraúna", "São Luís de Montes Belos",
    "São Luíz do Norte", "São Miguel do Araguaia", "São Miguel do Passa Quatro",
    "São Patrício", "São Simão", "Senador Canedo", "Serranópolis", "Silvânia",
    "Simolândia", "Sítio d'Abadia", "Taquaral de Goiás", "Teresina de Goiás",
    "Terezópolis de Goiás", "Três Ranchos", "Trindade", "Trombas", "Turvânia",
    "Turvelândia", "Uirapuru", "Uruaçu", "Uruana", "Urutaí", "Valparaíso de Goiás",
    "Varjão", "Vianópolis", "Vicentinópolis", "Vila Boa", "Vila Propício"
  ];

  const metropolitan = [
    "Goiânia", "Aparecida de Goiânia", "Senador Canedo", "Trindade", "Goianira",
    "Inhumas", "Nerópolis", "Goianápolis", "Aragoiânia", "Hidrolândia",
    "Guapó", "Abadia de Goiás", "Santo Antônio de Goiás", "Caldazinha",
    "Bonfinópolis", "Brazabrantes", "Caturaí", "Araçu", "Nova Veneza",
    "Terezópolis de Goiás", "Bela Vista de Goiás"
  ];

  const stmt = db.prepare('INSERT INTO municipios (nome, regiao_metropolitana) VALUES (?, ?)');
  municipios.forEach(nome => {
    stmt.run(nome, metropolitan.includes(nome) ? 1 : 0);
  });
}

// Seed drivers if empty
const driverCount = db.prepare('SELECT COUNT(*) as count FROM motoristas').get() as { count: number };
if (driverCount.count === 0) {
  const stmtMot = db.prepare('INSERT INTO motoristas (nome, matricula, data_admissao, status) VALUES (?, ?, ?, ?)');
  const drivers = [
    'Adeilton', 'Carlos', 'David', 'Eliel', 'Flavio', 'Gileno', 'Gustavo', 
    'João Bandeira', 'José Antonio', 'José Maria', 'Júlio', 'Kacio', 
    'Leonardo', 'Natanael', 'Niraldo', 'Wladir'
  ];
  drivers.forEach((name, index) => {
    stmtMot.run(name, `MAT${(index + 1).toString().padStart(3, '0')}`, '2020-01-01', 'Ativo');
  });
}

// Drivers are already initialized in the initial seed if needed.

// Add matricula column to usuarios if it doesn't exist
try {
  db.prepare('ALTER TABLE usuarios ADD COLUMN matricula TEXT UNIQUE').run();
} catch (e) {}

// Migration: add columns to log_auditoria if they don't exist
try {
  const auditTableInfo = db.prepare("PRAGMA table_info(log_auditoria)").all() as any[];
  const hasNome = auditTableInfo.some(col => col.name === 'usuario_nome');
  if (!hasNome) {
    console.log('Migrating log_auditoria table to add usuario_nome and usuario_matricula...');
    db.exec(`
      ALTER TABLE log_auditoria ADD COLUMN usuario_nome TEXT;
      ALTER TABLE log_auditoria ADD COLUMN usuario_matricula TEXT;
    `);
  }
} catch (e) {
  console.error('Erro na migração de log_auditoria:', e);
}

// Ensure admin user exists with correct role and password
const adminUser = db.prepare('SELECT id FROM usuarios WHERE email = ?').get('admin@admin') as any;
if (!adminUser) {
  const adminHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'K4C10!@#', 10);
  db.prepare('INSERT INTO usuarios (nome, email, matricula, senha_hash, role) VALUES (?, ?, ?, ?, ?)')
    .run('Administrador', 'admin@admin', 'ADMIN001', adminHash, 'admin');
} else {
  // Update password to ensure it matches user request if it was seeded with 'admin' previously
  const adminHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'K4C10!@#', 10);
  db.prepare('UPDATE usuarios SET senha_hash = ?, role = ?, matricula = ? WHERE id = ?')
    .run(adminHash, 'admin', 'ADMIN001', adminUser.id);
}

// Ensure user email exists as admin
const userEmail = 'Kacio.dcj@gmail.com';
const userAccount = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(userEmail) as any;
if (!userAccount) {
  const userHash = bcrypt.hashSync(process.env.KACIO_PASSWORD || 'admin123', 10);
  db.prepare('INSERT INTO usuarios (nome, email, matricula, senha_hash, role) VALUES (?, ?, ?, ?, ?)').run('Kacio', userEmail, 'KACIO001', userHash, 'admin');
} else {
  // Update password to ensure it matches user request
  const userHash = bcrypt.hashSync(process.env.KACIO_PASSWORD || 'admin123', 10);
  db.prepare('UPDATE usuarios SET senha_hash = ?, role = ?, matricula = ? WHERE id = ?')
    .run(userHash, 'admin', 'KACIO001', userAccount.id);
}

async function startServer() {
  const app = express();
  
  try {
    // Testar conexão com banco antes de subir (SQLite)
    db.prepare('SELECT 1').get();
    console.log('✅ Banco de dados (SQLite) inicializado');
  } catch (error: any) {
    console.error('❌ Erro ao iniciar banco de dados:', error.message);
    process.exit(1);
  }

  app.use(cors());
  app.use(express.json());

  // Relatórios Router
  const relatoriosRouter = (await import('./routes/relatorios.ts')).default;
  app.use('/api/relatorios', relatoriosRouter);

  // Configurações Router
  const configuracoesRouter = (await import('./routes/configuracoes.ts')).default;
  app.use('/api/configuracoes', configuracoesRouter);

  // --- API ROUTES ---

  // Helper for audit logging
  const registrarLog = (tabela: string, registroId: number, acao: string, dadosAnteriores: any, dadosNovos: any, usuario: any) => {
    try {
      console.log(`Registrando log: ${tabela} | ${acao} | Registro: ${registroId}`);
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
      // Não rethrow para não quebrar a transação principal, 
      // mas logamos o erro detalhado
    }
  };

  // Auth
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    console.log('Tentativa de login:', email);
    
    try {
      // Check usuarios table first - Case insensitive lookup
      let user = db.prepare('SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?)').get(email) as any;
      let role = user?.role;
      let id = user?.id;
      let nome = user?.nome;
      let matricula = user?.matricula;
      let senha_hash = user?.senha_hash;

      // If not found in usuarios, check motoristas table
      if (!user) {
        const motorista = db.prepare('SELECT * FROM motoristas WHERE LOWER(login_usuario) = LOWER(?) OR LOWER(matricula) = LOWER(?)').get(email, email) as any;
        if (motorista) {
          id = motorista.id;
          nome = motorista.nome;
          matricula = motorista.matricula;
          senha_hash = motorista.senha_hash;
          role = 'motorista';
          user = motorista;
        }
      }
      
      if (!user) {
        console.log('Usuário não encontrado:', email);
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }

      if (!senha_hash) {
        console.log('Usuário sem senha definida:', email);
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }

      if (!bcrypt.compareSync(password, senha_hash)) {
        console.log('Senha incorreta para:', email);
        return res.status(401).json({ error: 'Credenciais inválidas' });
      }
      
      console.log('Login bem-sucedido:', email, 'Role:', role);
      const token = jwt.sign({ id, role, matricula, nome }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ token, user: { id, nome, email, role, matricula } });
    } catch (err) {
      console.error('Erro no login:', err);
      res.status(500).json({ error: 'Erro interno no servidor' });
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

  // Usuarios Management
  app.get('/api/usuarios', authenticate, requireAdmin, (req, res) => {
    const usuarios = db.prepare('SELECT id, nome, email, matricula, role FROM usuarios').all();
    res.json(usuarios);
  });

  app.post('/api/usuarios', authenticate, requireAdmin, (req, res) => {
    const { nome, email, matricula, password, role } = req.body;
    const actorId = (req as any).user.id;
    
    try {
      const senha_hash = bcrypt.hashSync(password, 10);
      const result = db.prepare('INSERT INTO usuarios (nome, email, matricula, senha_hash, role) VALUES (?, ?, ?, ?, ?)').run(nome, email, matricula, senha_hash, role);
      const newId = Number(result.lastInsertRowid);
      
      registrarLog('usuarios', newId, 'CREATE', null, { nome, email, matricula, role }, (req as any).user);
      
      res.status(201).json({ id: newId, nome, email, matricula, role });
    } catch (err: any) {
      if (err.message.includes('UNIQUE constraint failed')) {
        return res.status(400).json({ error: 'E-mail ou Matrícula já cadastrado' });
      }
      res.status(500).json({ error: 'Erro ao criar usuário' });
    }
  });

  app.put('/api/usuarios/:id', authenticate, requireAdmin, (req, res) => {
    const { id } = req.params;
    const { nome, email, matricula, password, role } = req.body;
    const actorId = (req as any).user.id;
    
    try {
      const oldData = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
      
      if (password) {
        const senha_hash = bcrypt.hashSync(password, 10);
        db.prepare('UPDATE usuarios SET nome = ?, email = ?, matricula = ?, senha_hash = ?, role = ? WHERE id = ?').run(nome, email, matricula, senha_hash, role, id);
      } else {
        db.prepare('UPDATE usuarios SET nome = ?, email = ?, matricula = ?, role = ? WHERE id = ?').run(nome, email, matricula, role, id);
      }
      
      const newData = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
      registrarLog('usuarios', Number(id), 'UPDATE', oldData, newData, (req as any).user);
      
      res.json({ id, nome, email, matricula, role });
    } catch (err: any) {
      res.status(500).json({ error: 'Erro ao atualizar usuário' });
    }
  });

  app.delete('/api/usuarios/:id', authenticate, requireAdmin, (req, res) => {
    const { id } = req.params;
    const actorId = (req as any).user.id;
    
    if (Number(id) === (req as any).user.id) {
      return res.status(400).json({ error: 'Você não pode excluir seu próprio usuário' });
    }
    
    const oldData = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(id);
    
    registrarLog('usuarios', Number(id), 'DELETE', oldData, null, (req as any).user);
    
    res.json({ success: true });
  });

  app.put('/api/auth/change-password', authenticate, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = (req as any).user.id;
    
    const user = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(userId) as any;
    if (!user || !bcrypt.compareSync(currentPassword, user.senha_hash)) {
      return res.status(400).json({ error: 'Senha atual incorreta' });
    }
    
    const newHash = bcrypt.hashSync(newPassword, 10);
    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(newHash, userId);
    res.json({ success: true });
  });

  // Motoristas
  app.get('/api/motoristas', authenticate, (req, res) => {
    const user = (req as any).user;
    const motoristas = db.prepare('SELECT * FROM motoristas ORDER BY nome').all() as any[];
    if (user?.role === 'motorista' || user?.role === 'gestor') {
      return res.json(motoristas.map(({ senha_hash, observacoes_internas, ...m }: any) => m));
    }
    res.json(motoristas.map(({ senha_hash, ...m }: any) => m));
  });

  app.post('/api/motoristas', authenticate, (req, res) => {
    const { 
      nome, matricula, status, foto_url,
      data_nascimento, cnh_numero, cnh_categoria, cnh_validade,
      veiculo_marca_modelo, veiculo_placa,
      login_usuario, senha_hash, disponivel_hoje, curso_passageiro, 
      observacoes_internas, nao_viaja
    } = req.body;
    const actorId = (req as any).user.id;
    const loginUsuarioFinal = login_usuario || null;
    
    try {
      const hash = senha_hash ? bcrypt.hashSync(senha_hash, 10) : null;
      const result = db.prepare(`
        INSERT INTO motoristas (
          nome, matricula, status, foto_url,
          data_nascimento, cnh_numero, cnh_categoria, cnh_validade,
          veiculo_marca_modelo, veiculo_placa,
          login_usuario, senha_hash, disponivel_hoje, curso_passageiro, 
          observacoes_internas, nao_viaja
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        nome, matricula, status, foto_url,
        data_nascimento, cnh_numero, cnh_categoria, cnh_validade,
        veiculo_marca_modelo, veiculo_placa,
        loginUsuarioFinal, hash, disponivel_hoje ? 1 : 0, curso_passageiro ? 1 : 0, 
        observacoes_internas, nao_viaja ? 1 : 0
      );
      const newId = Number(result.lastInsertRowid);
      
      registrarLog('motoristas', newId, 'CREATE', null, { nome, matricula, status }, (req as any).user);
      
      res.json({ id: newId });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.put('/api/motoristas/:id', authenticate, (req, res) => {
    const { 
      nome, matricula, status, foto_url,
      data_nascimento, cnh_numero, cnh_categoria, cnh_validade,
      veiculo_marca_modelo, veiculo_placa,
      login_usuario, senha_hash, disponivel_hoje, curso_passageiro, 
      observacoes_internas, nao_viaja
    } = req.body;
    const actorId = (req as any).user.id;
    const { id } = req.params;
    const loginUsuarioFinal = login_usuario || null;
    
    try {
      const oldData = db.prepare('SELECT * FROM motoristas WHERE id = ?').get(id);
      const hash = senha_hash ? bcrypt.hashSync(senha_hash, 10) : (oldData as any)?.senha_hash;
      
      db.prepare(`
        UPDATE motoristas SET 
          nome = ?, matricula = ?, status = ?, foto_url = ?,
          data_nascimento = ?, cnh_numero = ?, cnh_categoria = ?, cnh_validade = ?,
          veiculo_marca_modelo = ?, veiculo_placa = ?,
          login_usuario = ?, senha_hash = ?, disponivel_hoje = ?, curso_passageiro = ?, 
          observacoes_internas = ?, nao_viaja = ?
        WHERE id = ?
      `).run(
        nome, matricula, status, foto_url,
        data_nascimento, cnh_numero, cnh_categoria, cnh_validade,
        veiculo_marca_modelo, veiculo_placa,
        loginUsuarioFinal, hash, disponivel_hoje ? 1 : 0, curso_passageiro ? 1 : 0, 
        observacoes_internas, nao_viaja ? 1 : 0,
        id
      );
      
      const newData = db.prepare('SELECT * FROM motoristas WHERE id = ?').get(id);
      registrarLog('motoristas', Number(id), 'UPDATE', oldData, newData, (req as any).user);
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.patch('/api/motoristas/:id/disponibilidade', authenticate, requireGestor, (req, res) => {
    const { disponivel_hoje } = req.body;
    try {
      db.prepare('UPDATE motoristas SET disponivel_hoje = ? WHERE id = ?').run(disponivel_hoje ? 1 : 0, req.params.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.get('/api/motoristas/alertas/cnh', authenticate, (req, res) => {
    const hoje = new Date().toISOString().split('T')[0];
    const alertaData = new Date();
    alertaData.setDate(alertaData.getDate() + 60);
    const alertaDataStr = alertaData.toISOString().split('T')[0];

    const motoristas = db.prepare(`
      SELECT * FROM motoristas 
      WHERE cnh_validade <= ?
    `).all(alertaDataStr);
    res.json(motoristas);
  });

  // Destinos
  app.get('/api/destinos', (req, res) => {
    const destinos = db.prepare('SELECT * FROM destinos ORDER BY cidade').all();
    res.json(destinos);
  });

  // Municipios
  app.get('/api/municipios', (req, res) => {
    const { search, go } = req.query;
    let query = 'SELECT * FROM municipios';
    const params: any[] = [];

    if (search) {
      query += ' WHERE nome LIKE ?';
      params.push(`%${search}%`);
    } else if (go === 'true') {
      query += ' WHERE estado = \'GO\'';
    }

    query += ' ORDER BY nome LIMIT 50';
    const municipios = db.prepare(query).all(...params);
    res.json(municipios);
  });

  // Viagens
  app.get('/api/viagens', (req, res) => {
    const { month, year, dataInicio, dataFim } = req.query;
    let query = `
      SELECT v.*, m.nome as motorista_nome, d.cidade as destino_cidade, d.estado as destino_estado 
      FROM viagens v
      JOIN motoristas m ON v.motorista_id = m.id
      LEFT JOIN destinos d ON v.destino_id = d.id
    `;
    const params: any[] = [];

    if (dataInicio && dataFim) {
      query += ' WHERE v.data_saida <= ? AND (v.data_retorno >= ? OR v.data_retorno IS NULL)';
      params.push(dataFim.toString(), dataInicio.toString());
    } else if (month && year) {
      query += ' WHERE strftime(\'%m\', v.data_saida) = ? AND strftime(\'%Y\', v.data_saida) = ?';
      params.push(month.toString().padStart(2, '0'), year.toString());
    }

    query += ' ORDER BY v.data_saida DESC';
    
    const viagens = db.prepare(query).all(...params);
    
    // Fetch destinations for each trip
    const sanitizedViagens = viagens.map((v: any) => {
      const tripDestinos = db.prepare(`
        SELECT vd.*, m.nome as municipio_nome, m.estado as municipio_estado
        FROM viagem_destinos vd
        LEFT JOIN municipios m ON vd.municipio_id = m.id
        WHERE vd.viagem_id = ?
        ORDER BY vd.ordem
      `).all(v.id);

      return {
        ...v,
        motorista_id: Number(v.motorista_id),
        destino_id: Number(v.destino_id),
        total_dias: Number(v.total_dias),
        dias_cheios: Number(v.dias_cheios),
        meias_diarias: Number(v.meias_diarias),
        valor_total: Number(v.valor_total),
        recusada: Boolean(v.recusada),
        cancelada: Boolean(v.cancelada),
        destinos: tripDestinos
      };
    });
    res.json(sanitizedViagens);
  });

  app.post('/api/viagens', authenticate, (req, res) => {
    const { 
      id, motorista_id, destino_id, tipo_servico, data_saida, data_retorno, 
      total_dias, dias_cheios, meias_diarias, valor_total, observacoes, 
      recusada, motivo_recusa, destinos 
    } = req.body;
    const actorId = (req as any).user.id;

    // Conflito de datas check
    if (!recusada) {
      const conflito = db.prepare(`
        SELECT id FROM viagens 
        WHERE motorista_id = ? AND recusada = 0 AND cancelada = 0
        AND id != ?
        AND (
          (data_saida <= ? AND data_retorno >= ?) OR
          (data_saida <= ? AND data_retorno >= ?) OR
          (data_saida >= ? AND data_retorno <= ?)
        )
      `).get(motorista_id, id || -1, data_saida, data_saida, data_retorno, data_retorno, data_saida, data_retorno);

      if (conflito) {
        return res.status(400).json({ error: 'Motorista já possui viagem ativa neste período.' });
      }
    }

    console.log('Recebendo requisição para salvar viagem:', JSON.stringify(req.body, null, 2));

    if (!motorista_id || !data_saida) {
      console.log('Campos obrigatórios ausentes:', { motorista_id, data_saida });
      return res.status(400).json({ error: 'Campos obrigatórios ausentes.' });
    }

    const effectiveDestinoId = (destino_id === 0 || !destino_id) ? null : destino_id;
    
    const transaction = db.transaction(() => {
      // Get current rates
      const config = db.prepare('SELECT valor_diaria_cheia, valor_meia_diaria FROM configuracoes WHERE id = 1').get() as any;
      const valorCheia = Number(config?.valor_diaria_cheia || 230);
      const valorMeia = Number(config?.valor_meia_diaria || 115);

      // Recalculate total if it's not a refusal and not cancelled
      let finalValorTotal = valor_total;
      if (!recusada && tipo_servico.includes('Intermunicipal')) {
        finalValorTotal = (Number(dias_cheios) * valorCheia) + (Number(meias_diarias) * valorMeia);
      } else if (tipo_servico.includes('Metropolitano')) {
        finalValorTotal = 0;
      }

      let tripId = id;
      let oldData = null;
      if (id && id !== -1) {
        // UPDATE
        oldData = db.prepare('SELECT * FROM viagens WHERE id = ?').get(id);
        db.prepare(`
          UPDATE viagens SET 
            motorista_id = ?, destino_id = ?, tipo_servico = ?, data_saida = ?, data_retorno = ?, 
            total_dias = ?, dias_cheios = ?, meias_diarias = ?, valor_total = ?, observacoes = ?, 
            recusada = ?, motivo_recusa = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(
          motorista_id, effectiveDestinoId, tipo_servico, data_saida, data_retorno, 
          total_dias, dias_cheios, meias_diarias, finalValorTotal, observacoes, 
          recusada ? 1 : 0, motivo_recusa, id
        );
        
        // Clear old destinations
        db.prepare('DELETE FROM viagem_destinos WHERE viagem_id = ?').run(id);
      } else {
        // INSERT
        const result = db.prepare(`
          INSERT INTO viagens (
            motorista_id, destino_id, tipo_servico, data_saida, data_retorno, 
            total_dias, dias_cheios, meias_diarias, valor_total, observacoes, 
            recusada, motivo_recusa, created_by, cancelada
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(
          motorista_id, effectiveDestinoId, tipo_servico, data_saida, data_retorno, 
          total_dias, dias_cheios, meias_diarias, finalValorTotal, observacoes, 
          recusada ? 1 : 0, motivo_recusa, actorId
        );
        tripId = Number(result.lastInsertRowid);
      }

      // Insert new destinations
      if (destinos && Array.isArray(destinos)) {
        const stmt = db.prepare(`
          INSERT INTO viagem_destinos (viagem_id, municipio_id, municipio_manual, ordem)
          VALUES (?, ?, ?, ?)
        `);
        destinos.forEach((d: any, index: number) => {
          stmt.run(tripId, d.municipio_id || null, d.municipio_manual || null, index);
        });
      }
      
      const newData = db.prepare('SELECT * FROM viagens WHERE id = ?').get(tripId);
      registrarLog('viagens', Number(tripId), id && id !== -1 ? 'UPDATE' : 'CREATE', oldData, newData, (req as any).user);
      
      return tripId;
    });

    try {
      const tripId = transaction();
      console.log('Viagem salva com sucesso. ID:', tripId);
      res.json({ success: true, id: tripId });
    } catch (e: any) {
      console.error('ERRO CRÍTICO AO SALVAR VIAGEM:', e);
      console.error('Stack trace:', e.stack);
      res.status(400).json({ error: `Erro interno ao salvar: ${e.message}` });
    }
  });

  app.delete('/api/viagens/:id', authenticate, requireGestor, (req, res) => {
    const { id } = req.params;
    const actorId = (req as any).user.id;
    try {
      const oldData = db.prepare('SELECT * FROM viagens WHERE id = ?').get(id);
      db.prepare('DELETE FROM viagens WHERE id = ?').run(id);
      
      registrarLog('viagens', Number(id), 'DELETE', oldData, null, (req as any).user);
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.patch('/api/viagens/:id/cancelar', authenticate, requireGestor, (req, res) => {
    const { id } = req.params;
    const actorId = (req as any).user.id;
    try {
      const oldData = db.prepare('SELECT * FROM viagens WHERE id = ?').get(id);
      db.prepare('UPDATE viagens SET cancelada = 1 WHERE id = ?').run(id);
      
      const newData = db.prepare('SELECT * FROM viagens WHERE id = ?').get(id);
      registrarLog('viagens', Number(id), 'CANCEL', oldData, newData, (req as any).user);
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Dashboard Stats
  app.get('/api/dashboard/stats', (req, res) => {
    const { month, year, dataInicio, dataFim } = req.query;
    
    let dateFilter = '';
    const params: any[] = [];

    if (dataInicio && dataFim) {
      // Filtro por período personalizado
      dateFilter = 'AND v.data_saida >= ? AND v.data_saida <= ?';
      params.push(dataInicio.toString(), dataFim.toString());
    } else if (month && year) {
      // Filtro por mês/ano
      dateFilter = 'AND strftime(\'%m\', v.data_saida) = ? AND strftime(\'%Y\', v.data_saida) = ?';
      params.push(month.toString().padStart(2, '0'), year.toString());
    }

    const motoristasAtivos = db.prepare('SELECT COUNT(*) as count FROM motoristas WHERE status = \'Ativo\'').get() as { count: number };
    
    const viagensStats = db.prepare(`
      SELECT 
        COUNT(*) as total_viagens,
        SUM(valor_total) as total_rs
      FROM viagens v
      WHERE recusada = 0 AND cancelada = 0 ${dateFilter}
    `).get(...params) as any;

    const ranking = db.prepare(`
      SELECT 
        m.id, m.nome, m.status, m.nao_viaja,
        COUNT(v.id) as viagens,
        COALESCE(SUM(v.valor_total), 0) as total_rs,
        COALESCE(SUM(v.dias_cheios), 0) as dias_cheios,
        COALESCE(SUM(v.meias_diarias), 0) as meias_diarias
      FROM motoristas m
      LEFT JOIN viagens v ON m.id = v.motorista_id AND v.recusada = 0 AND v.cancelada = 0 ${dateFilter}
      GROUP BY m.id
      ORDER BY total_rs DESC
    `).all(...params) as any[];

    // Equity calculation ONLY for eligible drivers (Active and Travels)
    const eligibleDrivers = ranking.filter(m => m.status === 'Ativo' && !m.nao_viaja);
    const totalRsEligible = eligibleDrivers.reduce((sum, r) => sum + Number(r.total_rs), 0);
    const mediaPorMotorista = eligibleDrivers.length > 0 ? totalRsEligible / eligibleDrivers.length : 0;

    let stdDev = 0;
    let statusEquidade = 'SEM DADOS';
    
    if (eligibleDrivers.length > 0 && mediaPorMotorista > 0) {
      const variance = eligibleDrivers.reduce((sum, r) => sum + Math.pow(Number(r.total_rs) - mediaPorMotorista, 2), 0) / eligibleDrivers.length;
      stdDev = Math.sqrt(variance);
      
      // Coefficient of Variation (CV) = stdDev / mean
      const cv = stdDev / mediaPorMotorista;
      
      if (cv <= 0.25) statusEquidade = 'ÓTIMA';
      else if (cv <= 0.50) statusEquidade = 'REGULAR';
      else statusEquidade = 'DESEQUILIBRADA';
    } else if (eligibleDrivers.length > 0) {
      statusEquidade = 'ÓTIMA (INÍCIO)'; // Everyone has 0, so it's technically equal
    }

    res.json({
      totalMotoristasAtivos: motoristasAtivos.count,
      totalViagens: viagensStats.total_viagens || 0,
      totalRs: viagensStats.total_rs || 0,
      mediaPorMotorista,
      ranking,
      equidade: {
        desvioPadrao: stdDev,
        status: statusEquidade
      }
    });
  });

  // --- VITE MIDDLEWARE ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (req, res) => {
      res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`✅ Servidor rodando na porta ${PORT}`);
  });
}

startServer();
