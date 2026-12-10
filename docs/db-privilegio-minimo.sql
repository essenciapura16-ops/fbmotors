-- ---------------------------------------------------------------------------
-- Banco de dados com PRIVILÉGIO MÍNIMO (Postgres / Neon / Supabase)
-- Rode UMA vez como dono do banco, depois de `npm run db:migrate`.
--
-- Resultado:
--   fbm_owner (o usuário padrão do provedor) → dono das tabelas; usado SÓ para migrações
--                                              (variável DATABASE_URL_MIGRATIONS, fora da Vercel).
--   fbm_app                                  → usado pelo site (DATABASE_URL na Vercel).
--                                              Só lê/escreve linhas; não cria, altera nem apaga tabelas.
-- ---------------------------------------------------------------------------

-- 1) Crie o usuário da aplicação com uma senha forte gerada por você:
--    node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
CREATE ROLE fbm_app WITH LOGIN PASSWORD 'TROQUE-POR-UMA-SENHA-FORTE';

-- 2) Acesso ao schema, sem permissão de criar objetos:
GRANT USAGE ON SCHEMA public TO fbm_app;
REVOKE CREATE ON SCHEMA public FROM fbm_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- 3) Permissões por tabela (somente o necessário):
GRANT SELECT, INSERT, UPDATE, DELETE ON vehicles, vehicle_photos, sessions, rate_limits TO fbm_app;
GRANT SELECT, UPDATE ON admin_users TO fbm_app;           -- não pode criar nem apagar administradores
GRANT INSERT ON audit_log TO fbm_app;                       -- trilha de auditoria: só inclusão
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO fbm_app;

-- 4) Novas migrações: depois de cada `npm run db:migrate` que criar tabelas, repita os GRANTs
--    necessários para elas.
