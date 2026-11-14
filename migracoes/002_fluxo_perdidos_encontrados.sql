-- =========================================================
-- 002: fluxo perdido (aluno) / encontrado (secretaria) + correspondências
--
-- O que muda:
--   * cada tipo de item passa a ter os seus próprios estados
--       perdido:    pendente, encontrado, devolvido, nao_encontrado, arquivado
--       encontrado: por_levantar, entregue, arquivado
--   * nova tabela "correspondencias": a secretaria liga um perdido a um encontrado
--   * categorias sensíveis (cartões, documentos) não mostram a foto ao público
--
-- Produção já tem dados: esta migração converte os estados antigos em vez de os apagar.
-- Corre numa só transação (scripts/migrar.js): ou entra tudo, ou nada.
-- Sem dados de teste e sem contas.
-- =========================================================

-- ---------------------------------------------------------
-- 1. ITENS.ESTADO — coluna maior e sem valor por omissão
-- ---------------------------------------------------------
-- "nao_encontrado" tem 14 caracteres e a coluna era VARCHAR(12)
ALTER TABLE itens ALTER COLUMN estado TYPE VARCHAR(20);
-- Não há um estado por omissão que sirva aos dois tipos: a API envia sempre o estado
ALTER TABLE itens ALTER COLUMN estado DROP DEFAULT;

-- Remove o CHECK antigo do estado, seja qual for o nome que o Postgres lhe deu.
-- (O CHECK do tipo não fala em "estado", por isso fica.)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'itens'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) ILIKE '%estado%' LOOP
    EXECUTE format('ALTER TABLE itens DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

-- ---------------------------------------------------------
-- 2. Converter os estados antigos (ativo, reclamado, devolvido, arquivado)
-- ---------------------------------------------------------
UPDATE itens SET estado = CASE
  WHEN tipo = 'perdido'    AND estado IN ('ativo','reclamado') THEN 'pendente'
  WHEN tipo = 'encontrado' AND estado IN ('ativo','reclamado') THEN 'por_levantar'
  WHEN tipo = 'encontrado' AND estado = 'devolvido'            THEN 'entregue'
  ELSE estado END                                    -- perdido devolvido / arquivado ficam iguais
WHERE estado IN ('ativo','reclamado','devolvido');

-- Novo CHECK: cada tipo só aceita os seus estados
ALTER TABLE itens ADD CONSTRAINT itens_estado_por_tipo CHECK (
  (tipo = 'perdido'    AND estado IN ('pendente','encontrado','devolvido','nao_encontrado','arquivado')) OR
  (tipo = 'encontrado' AND estado IN ('por_levantar','entregue','arquivado')));

-- ---------------------------------------------------------
-- 3. CATEGORIAS sensíveis — a foto e a descrição não aparecem ao público
-- ---------------------------------------------------------
ALTER TABLE categorias ADD COLUMN sensivel BOOLEAN NOT NULL DEFAULT FALSE;
-- Dados de referência (existem também em produção, criados na 001)
UPDATE categorias SET sensivel = TRUE WHERE nome IN ('Cartão de aluno','Documentos');

-- ---------------------------------------------------------
-- 4. CORRESPONDENCIAS — a secretaria liga um perdido a um encontrado
-- ---------------------------------------------------------
-- Guarda histórico (as anuladas ficam), o código de levantamento e quem confirmou/entregou.
-- Que perdido_id aponta mesmo para um "perdido" não cabe numa FK: a API valida-o na transação.
CREATE TABLE correspondencias (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  perdido_id       INTEGER     NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  encontrado_id    INTEGER     NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  estado           VARCHAR(12) NOT NULL DEFAULT 'confirmada'
                   CHECK (estado IN ('confirmada','entregue','anulada')),
  pontuacao        SMALLINT    NULL,                    -- pontuação no momento da confirmação (auditoria)
  codigo_devolucao CHAR(6)     NULL UNIQUE,             -- código mostrado na secretaria (e em QR Code)
  criado_por       INTEGER     NOT NULL REFERENCES utilizadores(id),
  criado_em        TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  entregue_por     INTEGER     NULL REFERENCES utilizadores(id),
  entregue_em      TIMESTAMP   NULL,
  CHECK (perdido_id <> encontrado_id)
);
-- No máximo uma correspondência ativa (não anulada) para cada perdido e para cada encontrado
CREATE UNIQUE INDEX uq_corr_perdido_ativa    ON correspondencias (perdido_id)    WHERE estado <> 'anulada';
CREATE UNIQUE INDEX uq_corr_encontrado_ativa ON correspondencias (encontrado_id) WHERE estado <> 'anulada';

-- Índices para "os meus pedidos" e para os filtros por categoria
CREATE INDEX idx_itens_utilizador ON itens (utilizador_id);
CREATE INDEX idx_itens_categoria  ON itens (categoria_id);

-- ---------------------------------------------------------
-- 5. RECLAMACOES antigas — "Isto é meu!" passa a ser só sobre encontrados por levantar
-- ---------------------------------------------------------
-- As pendentes sobre perdidos (o código antigo deixava) ou sobre encontrados que já não
-- estão por levantar deixam de fazer sentido: ficam rejeitadas.
-- As aprovadas mantêm-se: os códigos já entregues aos alunos continuam a valer na secretaria.
UPDATE reclamacoes r SET estado = 'rejeitada', decidido_em = NOW()
FROM itens i
WHERE i.id = r.item_id
  AND r.estado = 'pendente'
  AND (i.tipo = 'perdido' OR i.estado <> 'por_levantar');
