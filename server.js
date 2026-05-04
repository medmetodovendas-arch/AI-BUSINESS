require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const axios    = require('axios');
const OpenAI   = require('openai');

const app  = express();
const PORT = process.env.PORT || 3001;

// ─────────────────────────────────────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json({ limit: '10mb' }));

// ─────────────────────────────────────────────────────────────────────────────
// OpenAI Client
// ─────────────────────────────────────────────────────────────────────────────
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ─────────────────────────────────────────────────────────────────────────────
// Utilitários
// ─────────────────────────────────────────────────────────────────────────────

/** Converte texto para slug URL-safe */
function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 60);
}

/** Converte string para Base64 (padrão GitHub API) */
function toBase64(str) {
  return Buffer.from(str, 'utf8').toString('base64');
}

/** Aguarda N milissegundos */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Extrai os arquivos index.html, styles.css e script.js
 * da resposta em texto da IA usando os delimitadores === nome ===
 */
function parseAIResponse(content) {
  const files = {};

  const sections = [
    { key: 'index.html',  pattern: /===\s*index\.html\s*===([\s\S]*?)(?===\s*\S|$)/i  },
    { key: 'styles.css',  pattern: /===\s*styles\.css\s*===([\s\S]*?)(?===\s*\S|$)/i  },
    { key: 'script.js',   pattern: /===\s*script\.js\s*===([\s\S]*?)(?===\s*\S|$)/i   },
  ];

  for (const { key, pattern } of sections) {
    const match = content.match(pattern);
    if (match) {
      // Remove markdown code fences se existirem
      files[key] = match[1]
        .trim()
        .replace(/^```[\w]*\r?\n?/, '')
        .replace(/\r?\n?```$/, '')
        .trim();
    }
  }

  return files;
}

// ─────────────────────────────────────────────────────────────────────────────
// PASSO 1 — Gerar código do site com IA
// ─────────────────────────────────────────────────────────────────────────────
async function generateSiteCode({ companyName, niche, city, phone, services }) {
  const servicesText = Array.isArray(services)
    ? services.join(', ')
    : services;

  const phoneClean = phone.replace(/\D/g, '');
  const whatsappLink = `https://wa.me/55${phoneClean}`;

  const systemPrompt = `Você é um desenvolvedor web sênior especialista em criar sites profissionais, 
modernos, responsivos e otimizados para conversão. Você gera código HTML/CSS/JS limpo, sem erros, 
seguindo boas práticas e sem dependências de frameworks pesados.`;

  const userPrompt = `Crie um site profissional completo para a empresa a seguir.

═══════════════════════════════
DADOS DA EMPRESA
═══════════════════════════════
Nome da Empresa : ${companyName}
Nicho / Setor   : ${niche}
Cidade          : ${city}
Telefone        : ${phone}
WhatsApp        : ${whatsappLink}
Serviços        : ${servicesText}

═══════════════════════════════
REQUISITOS OBRIGATÓRIOS
═══════════════════════════════
1. Layout moderno, profissional e responsivo (mobile-first)
2. Seções obrigatórias:
   • Header com logo em texto, nome da empresa e menu de navegação hambúrguer no mobile
   • Hero/Banner com headline impactante, subheadline e CTA principal
   • Sobre Nós — breve descrição da empresa e cidade
   • Serviços — cards com ícones SVG inline para cada serviço listado
   • Por que nos escolher — 3 diferenciais com ícones
   • Contato — endereço (cidade), telefone, botão WhatsApp verde
   • Footer com copyright e ano atual via JS
3. Paleta de cores adequada ao nicho (evite azul genérico; use cores que remetam ao setor)
4. Google Fonts via <link> no <head> — escolha tipografia que combine com o nicho
5. Animações CSS suaves (fade-in, slide-up) ao rolar a página via Intersection Observer
6. Botão flutuante de WhatsApp fixo no canto inferior direito
7. Meta tags SEO: title, description, og:title, og:description, viewport
8. Script.js sem jQuery — JavaScript vanilla moderno (ES6+)
9. CSS com variáveis (:root) para cores e espaçamentos
10. ZERO erros de console; código totalmente funcional

═══════════════════════════════
FORMATO DE RESPOSTA — SIGA EXATAMENTE
═══════════════════════════════
Retorne SOMENTE os três blocos abaixo, sem nenhum texto antes ou depois:

=== index.html ===
[código HTML completo]

=== styles.css ===
[código CSS completo]

=== script.js ===
[código JavaScript completo]`;

  const completion = await openai.chat.completions.create({
    model      : 'gpt-4o',
    messages   : [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt   },
    ],
    max_tokens  : 8000,
    temperature : 0.7,
  });

  const rawContent = completion.choices[0].message.content;
  const files      = parseAIResponse(rawContent);

  if (!files['index.html']) {
    throw new Error(
      'A IA não retornou o arquivo index.html no formato esperado. Tente novamente.'
    );
  }

  // Garante que o HTML referencia os arquivos externos corretamente
  if (!files['index.html'].includes('styles.css')) {
    files['index.html'] = files['index.html'].replace(
      '</head>',
      '  <link rel="stylesheet" href="styles.css">\n</head>'
    );
  }
  if (!files['index.html'].includes('script.js')) {
    files['index.html'] = files['index.html'].replace(
      '</body>',
      '  <script src="script.js"></script>\n</body>'
    );
  }

  return files;
}

// ─────────────────────────────────────────────────────────────────────────────
// PASSO 2 — Criar repositório no GitHub
// ─────────────────────────────────────────────────────────────────────────────
async function createGitHubRepo(repoName) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN não está configurado no servidor.');

  try {
    const response = await axios.post(
      'https://api.github.com/user/repos',
      {
        name        : repoName,
        description : `Site de ${repoName} — gerado automaticamente pelo AI Auto Site Builder`,
        private     : false,
        auto_init   : false,
        has_issues  : false,
        has_projects: false,
        has_wiki    : false,
      },
      {
        headers: {
          Authorization       : `Bearer ${token}`,
          Accept              : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      }
    );

    return response.data;
  } catch (err) {
    // Repositório já existe? Tenta com sufixo único
    if (err.response?.status === 422) {
      const uniqueName = `${repoName}-${Date.now()}`;
      console.log(`⚠️  Repo já existe. Criando com nome alternativo: ${uniqueName}`);
      return createGitHubRepo(uniqueName);
    }
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PASSO 3 — Upload dos arquivos para o repositório
// ─────────────────────────────────────────────────────────────────────────────
async function uploadFilesToGitHub(repoName, files, username) {
  const token = process.env.GITHUB_TOKEN;

  for (const [filename, content] of Object.entries(files)) {
    console.log(`   → Enviando ${filename}...`);

    await axios.put(
      `https://api.github.com/repos/${username}/${repoName}/contents/${filename}`,
      {
        message: `feat: adiciona ${filename} gerado por IA`,
        content : toBase64(content),
        branch  : 'main',
      },
      {
        headers: {
          Authorization         : `Bearer ${token}`,
          Accept                : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      }
    );

    // Pausa entre uploads para evitar rate limit
    await sleep(600);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PASSO 4 — Criar projeto e deploy no Vercel
// ─────────────────────────────────────────────────────────────────────────────
async function deployToVercel(repoName, username) {
  const token  = process.env.VERCEL_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID || null;

  if (!token) throw new Error('VERCEL_TOKEN não está configurado no servidor.');

  const params = teamId ? { teamId } : {};

  // Primeiro: cria (ou atualiza) o projeto no Vercel apontando para o repo GitHub
  let projectResponse;
  try {
    projectResponse = await axios.post(
      'https://api.vercel.com/v10/projects',
      {
        name           : repoName,
        framework      : null,
        publicSource   : true,
        gitRepository  : {
          type: 'github',
          repo: `${username}/${repoName}`,
        },
        buildCommand   : null,
        outputDirectory: null,
        installCommand : null,
        rootDirectory  : null,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        params,
      }
    );
  } catch (err) {
    // Projeto já existe no Vercel — não é erro, continua
    if (err.response?.status !== 409) throw err;
    console.log('   ℹ️  Projeto já existe no Vercel. Disparando novo deploy...');
  }

  // Segundo: dispara o deployment
  const deployPayload = {
    name      : repoName,
    target    : 'production',
    gitSource : {
      type: 'github',
      ref : 'main',
      repo: `${username}/${repoName}`,
    },
  };

  if (teamId) deployPayload.teamId = teamId;

  const deployResponse = await axios.post(
    'https://api.vercel.com/v13/deployments',
    deployPayload,
    {
      headers: {
        Authorization : `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      params,
    }
  );

  return deployResponse.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// PASSO 5 — Aguardar deploy ficar READY
// ─────────────────────────────────────────────────────────────────────────────
async function waitForDeployment(deploymentId, maxRetries = 24) {
  const token  = process.env.VERCEL_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID || null;
  const params = teamId ? { teamId } : {};

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    await sleep(5000); // aguarda 5 segundos entre cada verificação

    const response = await axios.get(
      `https://api.vercel.com/v13/deployments/${deploymentId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        params,
      }
    );

    const { readyState, url, alias } = response.data;
    console.log(`   ⏳ Tentativa ${attempt}/${maxRetries} — status: ${readyState}`);

    if (readyState === 'READY') {
      // Tenta retornar alias de produção ou URL do deploy
      const finalUrl = alias?.length ? `https://${alias[0]}` : `https://${url}`;
      return finalUrl;
    }

    if (readyState === 'ERROR' || readyState === 'CANCELED') {
      throw new Error(`O deploy falhou no Vercel com status: ${readyState}`);
    }
  }

  throw new Error('Timeout: o deploy demorou mais de 2 minutos. Verifique no painel do Vercel.');
}

// ─────────────────────────────────────────────────────────────────────────────
// ROTA PRINCIPAL — POST /generate-and-deploy
// ─────────────────────────────────────────────────────────────────────────────
app.post('/generate-and-deploy', async (req, res) => {
  const { companyName, niche, city, phone, services } = req.body;

  // Validação básica
  if (!companyName || !niche || !city || !phone || !services) {
    return res.status(400).json({
      error: 'Todos os campos são obrigatórios: companyName, niche, city, phone, services.',
    });
  }

  const username = process.env.GITHUB_USERNAME;
  if (!username) {
    return res.status(500).json({
      error: 'GITHUB_USERNAME não está configurado no servidor.',
    });
  }

  const repoName = slugify(companyName) + '-site';

  try {
    // ── Passo 1: Gerar código com IA ──────────────────────────────────────────
    console.log('\n═══════════════════════════════════════');
    console.log(`🤖 Iniciando geração para: ${companyName}`);
    console.log('═══════════════════════════════════════');
    console.log('[1/4] Gerando código do site com IA...');

    const files = await generateSiteCode({ companyName, niche, city, phone, services });
    console.log(`      ✅ Arquivos gerados: ${Object.keys(files).join(', ')}`);

    // ── Passo 2: Criar repositório no GitHub ──────────────────────────────────
    console.log('[2/4] Criando repositório no GitHub...');
    const repo = await createGitHubRepo(repoName);
    const finalRepoName = repo.name; // pode ter sufixo se já existia
    console.log(`      ✅ Repositório criado: https://github.com/${username}/${finalRepoName}`);

    // ── Passo 3: Upload dos arquivos ──────────────────────────────────────────
    console.log('[3/4] Enviando arquivos para o GitHub...');
    await uploadFilesToGitHub(finalRepoName, files, username);
    console.log('      ✅ Upload concluído.');

    // ── Passo 4: Deploy no Vercel ─────────────────────────────────────────────
    console.log('[4/4] Disparando deploy no Vercel...');
    const deployment = await deployToVercel(finalRepoName, username);
    console.log(`      Deploy ID: ${deployment.id} — aguardando ficar READY...`);

    const siteUrl = await waitForDeployment(deployment.id);
    console.log(`\n🎉 Site publicado com sucesso: ${siteUrl}\n`);

    return res.json({
      success     : true,
      siteUrl,
      repoUrl     : `https://github.com/${username}/${finalRepoName}`,
      deploymentId: deployment.id,
      files       : Object.keys(files),
      message     : 'Site gerado e publicado com sucesso!',
    });

  } catch (err) {
    const detail = err.response?.data || err.message || 'Erro desconhecido.';
    console.error('❌ Erro durante o processo:', detail);

    return res.status(500).json({
      error  : typeof detail === 'object'
        ? (detail.message || JSON.stringify(detail))
        : detail,
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Health Check
// ─────────────────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status   : 'online',
    timestamp: new Date().toISOString(),
    configured: {
      openai : !!process.env.OPENAI_API_KEY,
      github : !!(process.env.GITHUB_TOKEN && process.env.GITHUB_USERNAME),
      vercel : !!process.env.VERCEL_TOKEN,
    },
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Start
// ─────────────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 AI Auto Site Builder — Backend`);
  console.log(`   Porta   : ${PORT}`);
  console.log(`   OpenAI  : ${process.env.OPENAI_API_KEY ? '✅ Configurado' : '❌ FALTANDO'}`);
  console.log(`   GitHub  : ${process.env.GITHUB_TOKEN   ? '✅ Configurado' : '❌ FALTANDO'}`);
  console.log(`   Vercel  : ${process.env.VERCEL_TOKEN   ? '✅ Configurado' : '❌ FALTANDO'}`);
  console.log(`   Health  : http://localhost:${PORT}/health\n`);
});
