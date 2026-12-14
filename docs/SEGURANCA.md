# Segurança do site FB Motors

Relatório técnico das proteções implementadas, do que foi testado e do que ainda depende da
hospedagem ou da equipe. Última revisão: 02/12/2026.

> **Importante:** nenhum site é “100% seguro”. Este documento lista o que foi implementado e
> **verificado**, e o que **não pôde ser verificado** ainda (principalmente o ambiente de produção,
> que ainda não existe).

## 1. Arquitetura (e por que ela reduz riscos)

| Parte | Tecnologia | Observação de segurança |
|---|---|---|
| Site e painel | Next.js 16 (App Router), React 19, TypeScript | Renderização no servidor; React escapa todo texto (anti-XSS) |
| Hospedagem | Vercel | HTTPS automático, redirecionamento HTTP→HTTPS, proteção DDoS da plataforma |
| Banco | Postgres (Neon/Supabase/Vercel Postgres) via Drizzle ORM | Consultas sempre parametrizadas (anti-SQL Injection) |
| Fotos | Vercel Blob | Arquivos recodificados pelo servidor; nomes gerados pelo servidor |
| Contato | Links para o WhatsApp | **O site não tem formulário para visitantes** → não coleta dados pessoais, não há spam de formulário |

Superfície de ataque: as únicas entradas que alteram dados são o **login** e as **ações do painel**
(cadastro de veículos e fotos), todas exigindo sessão válida.

## 2. Mapa dos requisitos → implementação

### Proteção contra ataques
| Requisito | Como foi feito | Onde |
|---|---|---|
| SQL Injection | Drizzle ORM com parâmetros; busca do visitante com curingas do `LIKE` escapados | `src/lib/vehicles.ts` |
| XSS | React escapa conteúdo; descrição exibida como texto puro; JSON-LD com `<` escapado; CSP com nonce e `strict-dynamic`, sem `unsafe-inline` em scripts | `src/proxy.ts`, `src/components/JsonLd.tsx` |
| CSRF | Cookie `SameSite=Strict` + verificação de `Origin` + token CSRF por sessão (comparação em tempo constante) em toda ação do painel | `src/lib/request.ts`, `src/lib/auth.ts`, `src/app/painel/actions.ts` |
| Clickjacking | `X-Frame-Options: DENY` + CSP `frame-ancestors 'none'` | `next.config.ts`, `src/proxy.ts` |
| Validação/sanitização | Backend: esquemas Zod (tipos, tamanhos, faixas, remoção de caracteres de controle e de direção Unicode). Frontend: `required`, `maxLength`, `min`, `max`, `pattern` | `src/lib/validation.ts`, formulários do painel |
| Requisições maliciosas | Métodos HTTP fora de GET/HEAD/POST/OPTIONS → 405; parâmetros inválidos ignorados; nomes de arquivo validados por regex (anti path traversal) | `src/proxy.ts`, `src/lib/storage.ts` |
| CORS | Nenhum cabeçalho `Access-Control-Allow-*` é enviado: navegadores de outros sites não conseguem ler nem chamar a API do painel | (configuração padrão, verificada por script) |
| Rate limiting | Janela fixa no banco (funciona com várias instâncias serverless): login 10/15 min por IP e 8/15 min por conta; painel 120/min por usuário; upload 60/10 min | `src/lib/rate-limit.ts` |
| Força bruta | Além do rate limit: bloqueio progressivo da conta a partir da 5ª senha errada (15 min → 30 min → … até 24 h), mensagem genérica e tempo de resposta igual para e-mail inexistente; campo “honeypot” anti-robô | `src/app/painel/actions.ts` |
| Upload de arquivos | Máx. 4 MB; checagem da assinatura real (JPEG/PNG/WebP); recodificação para WebP com `sharp` (descarta conteúdo embutido e metadados EXIF/GPS); limite de pixels (anti “decompression bomb”); máx. 30 fotos por veículo | `src/lib/images.ts`, `src/app/api/admin/photos/route.ts` |

### HTTPS e cabeçalhos
| Cabeçalho | Valor |
|---|---|
| `Content-Security-Policy` | `default-src 'self'`; scripts só com nonce por requisição; `object-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`; `upgrade-insecure-requests` (produção) |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (2 anos) |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | câmera, microfone, geolocalização, pagamento, USB e Topics desativados |
| `Cross-Origin-Opener-Policy` / `Cross-Origin-Resource-Policy` | `same-origin` |
| `X-Powered-By` | removido |
| Painel e API | `X-Robots-Tag: noindex` e `Cache-Control: no-store` |

Conteúdo misto: todas as fontes são servidas pelo próprio site (fontes baixadas no build), imagens
do próprio site ou do Vercel Blob (HTTPS) e `upgrade-insecure-requests` na CSP.

> `style-src` permite `'unsafe-inline'` (necessário para estilos do Next/React). O risco é baixo
> porque scripts continuam bloqueados; é uma limitação conhecida.

### Proteção de dados
- Segredos **somente** em variáveis de ambiente, lidas por `src/lib/env.ts` (marcado `server-only`:
  o build **falha** se algum componente do navegador tentar importá-lo — isso foi comprovado durante
  o desenvolvimento). Em produção, variável obrigatória ausente derruba o processo em vez de rodar
  inseguro.
- `.env*`, `.data/` (banco local e fotos) e backups estão no `.gitignore`. `.env.example` documenta
  as variáveis sem valores.
- Mapas de código-fonte desativados em produção (`productionBrowserSourceMaps: false`).
- Banco com **privilégio mínimo**: script em `docs/db-privilegio-minimo.sql` (o site não pode criar
  nem apagar tabelas). Como o painel agora tem a tela Usuários, ele pode criar usuários.
- **Dados internos separados**: placa, chassi, custo, clientes e financeiro ficam em tabelas próprias, que
  nenhuma consulta do site público lê.
- **Dois papéis**: administrador e vendedor. O vendedor não vê custos, financeiro, notas, relatórios,
  usuários nem vendas de outros. A regra vale no servidor (`requireManager`, `guard(…, true)`), não só no menu.
- **Exportação CSV** só para administrador, com limite de uso, registro na auditoria e proteção contra
  fórmulas do Excel (`src/app/api/admin/export/route.ts`).
- **Logs sem dados sensíveis**: `src/lib/log.ts` mascara campos como senha/token/cookie/hash, e-mails
  e IPs. O rate limit guarda só um HMAC do IP (não reversível sem o segredo).
- Trilha de auditoria (`audit_log`): login, falhas, criação/edição/exclusão de veículos e fotos,
  troca de senha — sem IP, senha ou dados pessoais.
- **Backups**: ver seção 5.

### Autenticação e sessões
- Senhas com **Argon2id** (19 MiB, 2 iterações — parâmetros mínimos OWASP), mínimo de 12 caracteres,
  bloqueio de senhas óbvias.
- Não existe cadastro público de administradores: contas só são criadas por
  `npm run admin:create` (senha aleatória exibida uma vez).
- Sessão: token aleatório de 256 bits; no banco fica só o SHA-256. Cookie `__Host-fbm_session`
  com `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`.
- Expiração absoluta de 8 h e por inatividade de 60 min; novo token a cada login (anti fixação);
  troca de senha encerra todas as sessões.
- Rotas privadas protegidas em **duas camadas**: o proxy barra quem não tem cookie e **toda página
  e ação** chama `requireAdmin()`/`guard()` no servidor (não depende só do middleware).

### Formulários e integrações
- **Simulação de financiamento** (`/financiamento`, mesmo fluxo do site atual da SIG: dados enviados por
  e-mail à loja). Proteções:
  - Server Action com checagem de origem do Next e a nossa (`assertSameOrigin`).
  - Validação no navegador e no servidor (Zod): CPF com dígitos verificadores, celular com DDD, e-mail,
    idade entre 18 e 100 anos, entrada numérica limitada e parcelas só de 12/24/36/48/60. Exige aceite da
    Política de Privacidade.
  - Anti-robô: campo invisível (honeypot) e tempo mínimo de preenchimento de 4 s. Limite de 5 envios por hora
    por IP (guardado só como HMAC) e de 200 por hora no total.
  - Os dados **não são gravados** em banco nem em log. O logger mascara CPF, telefone, e-mail e nome.
    O e-mail é montado com escape de HTML e o assunto sem quebras de linha (anti-injeção de cabeçalho).
  - Chave da Resend apenas no servidor (`RESEND_API_KEY`). Envio por HTTPS com timeout de 10 s.
  - O site atual registra o IP de cada visitante junto aos cliques. O novo não faz isso.
- Rodapé: formulário que só monta uma mensagem e abre o WhatsApp (nada vai ao servidor).
- Busca do estoque validada e limitada a 60 caracteres.
- Mensagens de erro genéricas; páginas de erro não mostram detalhes; erros completos só no log
  (com redação).
- Webhooks e pagamentos: **não existem** neste projeto. Se forem adicionados, verificar assinatura
  (HMAC) e usar gateway reconhecido, sem armazenar dados de cartão.

### Privacidade e LGPD
- Política de Privacidade (`/politica-de-privacidade`) e Política de Cookies (`/politica-de-cookies`).
- Gerenciador de consentimento: Google Analytics e Meta Pixel **só carregam após aceite expresso**
  e apenas se `NEXT_PUBLIC_GA_ID`/`NEXT_PUBLIC_META_PIXEL_ID` forem configurados. Sem esses IDs, o
  site não usa nenhum cookie opcional nem script de terceiros. O visitante pode revogar a qualquer
  momento (“Preferências de cookies” no rodapé); a revogação apaga os cookies de rastreamento.
- Página de financiamento **não pede CPF** pelo site (o site atual pede CPF, e-mail e celular num
  formulário) — os dados de crédito são tratados no atendimento.
- Contato para titulares: e-mail e WhatsApp, indicados na política.

### Infraestrutura e manutenção
- Dependências com versões fixas; `npm audit` sem vulnerabilidades (ver seção 3); `overrides` no
  `package.json` forçam versões corrigidas de `zod` e `esbuild` usadas por dependências internas.
- Dependabot (`.github/dependabot.yml`) e workflow semanal (`.github/workflows/seguranca.yml`) com
  typecheck, `npm audit`, build e varredura de segredos.
- Desenvolvimento e produção separados: banco local embutido (PGlite) em dev; em produção o banco e
  o armazenamento são obrigatórios e o servidor de mídia local é desativado.

## 3. Verificações realizadas (02/12/2026, ambiente local)

| Teste | Resultado |
|---|---|
| `tsc --noEmit` e `next build` | OK |
| `npm audit` (produção e desenvolvimento) | 0 vulnerabilidades |
| `npm run audit:secrets` (fonte + código enviado ao navegador) | nenhuma credencial exposta |
| `npm run audit:headers` (CSP, nosniff, XFO, Referrer, Permissions, COOP, noindex no painel) | todos OK |
| `/painel` sem sessão | redireciona para `/painel/login` (307) |
| `DELETE /` | 405 |
| Upload vindo de outra origem | 403 |
| Upload sem token CSRF / com token errado | 403 / 403 |
| Upload de arquivo PHP disfarçado de JPEG | 415 (recusado) |
| Upload de SVG com `<script>` disfarçado | 415 (recusado) |
| Upload de JPEG real | 201, salvo como WebP |
| Cookie de sessão acessível via JavaScript | não (`HttpOnly`) |
| Busca com `' OR 1=1--` | tratada como texto (0 resultados) |
| Busca com `%` | curinga escapado (0 resultados) |
| `<script>` na busca | não refletido como HTML |
| Formulário do painel com validações do navegador removidas (ano 1800, preço com SQL) | recusado pelo servidor com mensagem |
| Descrição com `<img onerror>` e `<script>` | exibida escapada (`&lt;script&gt;`) |
| `/api/media/..%2F..%2Fpackage.json`, `/.env`, `/.data/...` | 404 |
| Login com senha errada | mensagem genérica |
| Lógica do rate limit (12 tentativas, limite 10) | 10 permitidas, 2 bloqueadas; reinicia após a janela |
| Console do navegador nas páginas públicas | sem violações de CSP |

**Não verificado ainda** (depende de produção ou de configuração futura):
- HSTS e redirecionamento HTTP→HTTPS no domínio real (rodar `npm run audit:headers -- https://SEU-DOMINIO`).
- Banner de consentimento com IDs reais de GA/Meta Pixel (não há IDs configurados).
- Bloqueio progressivo de conta de ponta a ponta (lógica revisada; testado só o rate limit).
- Envio de fotos para o Vercel Blob real (testado só o armazenamento local).

## 4. Configuração obrigatória na hospedagem (checklist de publicação)

1. **Vercel**: criar o projeto a partir do repositório (Node 24).
2. **Banco**: conectar Neon (Marketplace da Vercel) ou outro Postgres com SSL.
   - Rodar `npm run db:migrate` localmente com `DATABASE_URL_MIGRATIONS` = usuário dono.
   - Rodar `docs/db-privilegio-minimo.sql` e usar o usuário `fbm_app` em `DATABASE_URL` na Vercel.
3. **Blob**: criar um Blob Store e conectá-lo ao projeto (cria `BLOB_READ_WRITE_TOKEN`).
4. **Variáveis** (Production): `SITE_URL=https://www.fbmotorssc.com.br`, `DATABASE_URL`,
   `RATE_LIMIT_SECRET` (48+ caracteres aleatórios), `BLOB_READ_WRITE_TOKEN`, `RESEND_API_KEY`,
   `EMAIL_FROM` (remetente de domínio verificado na Resend, com SPF/DKIM) e `LEADS_EMAIL_TO`.
   A caixa que recebe as simulações contém CPFs: ela precisa ter autenticação em dois fatores, e os e-mails
   devem ser apagados quando a análise terminar.
   Nunca configure `DATABASE_URL_MIGRATIONS` na Vercel.
5. **Administrador**: `npm run admin:create -- email@empresa "Nome"` apontando para o banco de
   produção; entrar e trocar a senha.
6. **Domínio**: apontar `fbmotorssc.com.br` e `www` para a Vercel (o domínio hoje aponta para a
   SIG Veículos). Escolher um como principal e redirecionar o outro.
7. **Verificar**: `npm run audit:headers -- https://www.fbmotorssc.com.br`.
8. **Ambientes de preview** da Vercel: usar banco/Blob separados ou proteger com
   *Deployment Protection*, para não expor dados de produção em URLs de teste.
9. Opcional: ativar o **Vercel Firewall** (regras de rate limit na borda) e, se quiser, HSTS
   `preload` (só depois de confirmar que todos os subdomínios usam HTTPS).
10. Ativar **autenticação em dois fatores** nas contas Vercel, GitHub, Neon e no e-mail usado.

## 5. Backups

- Neon: *point-in-time restore* (7 dias no plano gratuito, 30 no pago) — confirmar o plano.
- Recomendado também um backup lógico semanal guardado fora do provedor:
  `pg_dump "$DATABASE_URL_MIGRATIONS" -Fc -f backups/fbm-AAAA-MM-DD.dump` (pasta no `.gitignore`;
  guardar em local com acesso restrito e criptografia).
- Fotos no Vercel Blob não têm backup automático: o painel só apaga a foto quando a equipe exclui.
- Testar a restauração ao menos uma vez.

## 6. Limitações conhecidas e próximos passos

- **Estoque duplicado**: hoje o estoque da FB Motors é gerenciado na SIG Veículos. Com o painel
  próprio, a equipe precisará cadastrar os veículos aqui também. Se a SIG oferecer API/feed (XML),
  vale avaliar uma integração (com credenciais só no servidor).
- **Dados pessoais de clientes (LGPD)**: o painel guarda nome, CPF/CNPJ, RG, telefone, nascimento e endereço.
  Cadastre só o necessário, dê acesso só a quem precisa, bloqueie quem sair da equipe e apague cadastros a
  pedido do titular, salvo o que a lei manda guardar. Os backups também contêm esses dados.
- Todos os usuários do painel veem todos os clientes e atendimentos.
- Sem autenticação em dois fatores no painel (recomendado se houver mais de um usuário).
- `style-src 'unsafe-inline'` na CSP (ver seção 2).
- O IP do cliente é lido de `x-forwarded-for`, confiável na Vercel. Em outra hospedagem, revisar
  `src/lib/request.ts`.
- `drizzle-kit` (só desenvolvimento) depende de pacotes marcados como descontinuados
  (`@esbuild-kit/*`); não vai para produção.
- Textos legais são um **modelo**: revisar com a FB Motors (razão social, CNPJ) e, idealmente, com
  um advogado.
- Recomenda-se um teste de intrusão independente antes de grandes campanhas.
