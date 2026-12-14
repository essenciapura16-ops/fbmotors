# FB Motors – site e painel de estoque

Site da FB Motors (seminovos e 0 km em Ingleses, Florianópolis/SC) com painel administrativo
para gerenciar o estoque. Segurança: ver [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Rodar no computador (desenvolvimento)

Requisitos: Node.js 20.9+ (testado no 24).

```powershell
npm install
```

```powershell
npm run db:seed-dev
```

```powershell
npm run admin:create -- seu-email@exemplo.com "Seu Nome"
```

```powershell
npm run dev
```

Abra http://localhost:3000 (site) e http://localhost:3000/painel (painel).
Sem `DATABASE_URL`, o projeto usa um banco embutido em `.data/` (não vai para o Git).

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` / `npm start` | build e servidor de produção |
| `npm run typecheck` | checagem de tipos |
| `npm run db:generate` | gera migração SQL após mudar `src/db/schema.ts` |
| `npm run db:migrate` | aplica migrações (usa `DATABASE_URL_MIGRATIONS`) |
| `npm run admin:create -- email "Nome"` | cria usuário do painel ou redefine a senha |
| `npm run audit:deps` | vulnerabilidades conhecidas nas dependências |
| `npm run audit:secrets` | procura credenciais expostas (rode depois do build) |
| `npm run audit:headers -- https://dominio` | confere cabeçalhos e rotas protegidas |

## Painel de gestão

| Aba | O que faz |
|---|---|
| Início | agenda, retornos, contas a vencer, aniversariantes e números do mês |
| CRM, Agenda, Clientes e fornecedores | atendimento por etapa, compromissos, cadastros e aniversariantes |
| Estoque, Pendências, Tabela de preços, Avaliações | busca por placa/chassi, dados internos, checklist, custos e preços em lote |
| Publicações | site, Instagram e Facebook por veículo, com publicação em lote |
| Vendas, Financeiro, Notas fiscais, Documentos, Relatórios | venda gera as contas a receber; contratos para imprimir; exportação CSV |
| Usuários, Configurações | papéis (administrador/vendedor), dados da empresa e últimas ações |

Cadastros simples usam a mesma ficha (`painel/(protegido)/ficha`) e as regras de `src/lib/records.ts`.
Ações com regra própria (venda, preços, usuários) ficam em `src/app/painel/gestao.ts`.

Não faz: emitir NF-e, assinatura digital, SMS, consulta automática ao DETRAN/FIPE e envio a portais de anúncio.

## Estrutura

```
src/
  app/(site)/        páginas públicas (início, estoque, veículo, financiamento, sobre, contato, políticas)
  app/painel/        login e painel (rotas protegidas em (protegido)/)
  app/api/           upload de fotos (painel) e mídia local (só dev)
  config/site.ts     dados públicos da empresa (telefone, endereço, horários)
  db/                schema e conexão (Drizzle ORM)
  lib/               auth, rate limit, validação, imagens, armazenamento, logs, env
  proxy.ts           CSP com nonce e primeira barreira do painel
docs/                segurança e script de privilégio mínimo do banco
scripts/             migração, criação de admin, auditorias
```

## Montagem do Porsche (rolagem)

A seção da página inicial usa o vídeo `videos/Transforming_complete_Porsche_7a00f3eb_1080p.mp4` convertido em
95 quadros WebP (`public/montagem/d` com 1280 px e `public/montagem/m` com 720 px). O vídeo original não é
publicado. Para trocar o vídeo, gere os quadros de novo (requer ffmpeg):

```powershell
ffmpeg -i videos\SEU_VIDEO.mp4 -an -vf "select='not(mod(n\,2))',scale=1280:-2" -fps_mode vfr -c:v libwebp -quality 62 public\montagem\d\%03d.webp
```

```powershell
ffmpeg -i videos\SEU_VIDEO.mp4 -an -vf "select='not(mod(n\,2))',scale=720:-2" -fps_mode vfr -c:v libwebp -quality 62 public\montagem\m\%03d.webp
```

Ajuste `FRAMES`, `ASSEMBLY_VIDEO` e `ASSEMBLY_SCROLL` em `src/components/ScrollAssembly.tsx`.

## Publicação

Siga o checklist em [docs/SEGURANCA.md → seção 4](docs/SEGURANCA.md#4-configuração-obrigatória-na-hospedagem-checklist-de-publicação).

## Pendências de conteúdo (confirmar com a FB Motors)

- Razão social e CNPJ (rodapé e Política de Privacidade) – `src/config/site.ts`.
- Quais dos telefones `(48) 98419-5733` e `(48) 98867-4090` também atendem por WhatsApp.
- Logo oficial em alta resolução (hoje o site usa um logotipo em texto) e fotos da loja/equipe.
- Cadastro do estoque real com fotos pelo painel. Para visualização local, `npm run db:import-site-atual`
  carrega no banco de desenvolvimento os 44 veículos e 200 fotos coletados do site atual em 02/12/2026
  (`.data/estoque-site-atual.json`). Os anúncios do site atual não mostram o ano de fabricação, então o ano
  importado foi usado como fabricação e modelo. Os opcionais não foram importados porque a lista é genérica
  na SIG. Em produção, o estoque deve vir do painel ou de uma integração oficial com a SIG.
- Depoimentos de clientes e fotos de entregas (como no site de referência) só com material real autorizado.
