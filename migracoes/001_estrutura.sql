-- =========================================================
-- Portal de Achados e Perdidos Digital — Escola Profissional Val do Rio
-- PAP TISO24 — Salvador Carvalho (n.º 5700) & Max Oliveira (n.º 5879)
-- Base de dados: PostgreSQL
--
-- Esta migração é aplicada sozinha pelo "npm run db:migrar" (e a cada deploy).
-- Nunca editar uma migração já publicada: criar um ficheiro novo (002_..., 003_...).
-- =========================================================

-- ---------------------------------------------------------
-- 1. UTILIZADORES — quem usa o portal
-- ---------------------------------------------------------
CREATE TABLE utilizadores (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,         -- só são aceites emails @valdorio.net
  password_hash  VARCHAR(255) NOT NULL,                -- password encriptada com bcrypt (nunca em texto simples)
  tipo           VARCHAR(20)  NOT NULL DEFAULT 'aluno'
                 CHECK (tipo IN ('aluno','professor','funcionario','admin')),
  turma          VARCHAR(20)  NULL,                    -- só para alunos (ex.: TISO24)
  ativo          BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 2. CATEGORIAS — tipo de objeto
-- ---------------------------------------------------------
CREATE TABLE categorias (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome        VARCHAR(60) NOT NULL UNIQUE,
  icone       VARCHAR(30) NULL,                        -- nome do ícone (biblioteca Lucide)
  tem_tamanho BOOLEAN NOT NULL DEFAULT FALSE           -- TRUE para Roupa e Calçado
);

-- ---------------------------------------------------------
-- 3. LOCAIS — espaços da escola
-- ---------------------------------------------------------
CREATE TABLE locais (
  id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome  VARCHAR(80) NOT NULL UNIQUE
);

-- ---------------------------------------------------------
-- 4. ITENS — objetos perdidos ou encontrados
-- ---------------------------------------------------------
CREATE TABLE itens (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo          VARCHAR(120) NOT NULL,
  descricao       TEXT         NULL,
  tamanho         VARCHAR(10)  NULL,                   -- XS..XXL, 34..48, 35..46, Único, Não sei
  cor             VARCHAR(30)  NULL,
  tipo            VARCHAR(12)  NOT NULL CHECK (tipo IN ('perdido','encontrado')),
  estado          VARCHAR(12)  NOT NULL DEFAULT 'ativo'
                  CHECK (estado IN ('ativo','reclamado','devolvido','arquivado')),
  data_ocorrencia DATE         NOT NULL,
  imagem_url      VARCHAR(255) NULL,
  categoria_id    INTEGER      NOT NULL REFERENCES categorias(id),
  local_id        INTEGER      NULL     REFERENCES locais(id) ON DELETE SET NULL,
  utilizador_id   INTEGER      NOT NULL REFERENCES utilizadores(id),   -- quem publicou
  criado_em       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_itens_tipo_estado ON itens (tipo, estado);
CREATE INDEX idx_itens_data        ON itens (data_ocorrencia);

-- O Postgres não tem "ON UPDATE CURRENT_TIMESTAMP": um trigger faz o mesmo
CREATE FUNCTION marcar_atualizado_em() RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_itens_atualizado_em
  BEFORE UPDATE ON itens
  FOR EACH ROW EXECUTE FUNCTION marcar_atualizado_em();

-- ---------------------------------------------------------
-- 5. RECLAMACOES — pedidos "Isto é meu!"
-- ---------------------------------------------------------
CREATE TABLE reclamacoes (
  id                 INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id            INTEGER   NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  utilizador_id      INTEGER   NOT NULL REFERENCES utilizadores(id),   -- quem diz que o objeto é seu
  mensagem           TEXT      NOT NULL,                               -- prova (ex.: "tem um autocolante azul")
  estado             VARCHAR(12) NOT NULL DEFAULT 'pendente'
                     CHECK (estado IN ('pendente','aprovada','rejeitada','entregue')),
  codigo_devolucao   CHAR(6)   NULL UNIQUE,                            -- código mostrado na secretaria (e em QR Code)
  decidido_por       INTEGER   NULL REFERENCES utilizadores(id),
  criado_em          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decidido_em        TIMESTAMP NULL,
  CONSTRAINT uq_recl_item_user UNIQUE (item_id, utilizador_id)
);

-- ---------------------------------------------------------
-- DADOS DE REFERÊNCIA (necessários também em produção)
-- ---------------------------------------------------------
INSERT INTO categorias (nome, icone, tem_tamanho) VALUES
  ('Eletrónica','smartphone',FALSE), ('Roupa','shirt',TRUE), ('Calçado','footprints',TRUE),
  ('Material escolar','pencil-ruler',FALSE), ('Chaves','key-round',FALSE),
  ('Cartão de aluno','id-card',FALSE), ('Documentos','file-text',FALSE),
  ('Garrafas e lancheiras','cup-soda',FALSE), ('Acessórios','glasses',FALSE), ('Outros','package',FALSE);

INSERT INTO locais (nome) VALUES
  ('Bar'), ('Portaria'), ('Campo de jogos'), ('Biblioteca / Centro de Recursos'),
  ('Sala de informática'), ('Estúdio de vídeo'), ('Laboratório de eletrónica'),
  ('Secretaria'), ('Corredor / Escadas'), ('Exterior da escola');
