-- Dados de teste — SÓ para desenvolvimento local (npm run db:seed).
-- Nunca correr em produção: cria contas com a password conhecida "teste123".
-- Precisa da migração 002 (estados por tipo + correspondências).
--
-- Não usa ids fixos: utilizadores, categorias, locais e itens são encontrados pelo
-- email/nome/título, para funcionar mesmo que já existam outras contas (ex.: a da secretaria
-- criada por "npm run admin:criar"). Contas que já existam não são alteradas.
-- As datas são relativas a hoje (CURRENT_DATE - n dias), para a demonstração parecer sempre recente.
--
-- História dos 10 objetos (6 ciclos completos perdido → encontrado → correspondência):
--   1-3  casaco, telemóvel, mochila  → correspondência entregue (perdido devolvido / encontrado entregue)
--   4-6  cachecol, óculos, garrafa   → correspondência confirmada, com código à espera de levantamento
--   7    chaves                      → perdido e encontrado sem ligação (sugestão forte para demonstrar)
--   8    caderno                     → perdido pendente, sem encontrado
--   9    auriculares                 → perdido marcado "não encontrado"
--   10   calculadora                 → encontrado sem dono (por levantar)

-- Fotos: o seed.js preenche esta tabela temporária com as imagens de scripts/exemplos que existem.
-- Se o SQL for corrido à mão, fica vazia e os itens ficam sem foto.
CREATE TEMP TABLE IF NOT EXISTS seed_imagens (slug TEXT PRIMARY KEY, url TEXT NOT NULL);

-- ---------------------------------------------------------
-- Contas (password de todas: teste123)
-- ---------------------------------------------------------
INSERT INTO utilizadores (nome, email, password_hash, tipo, turma) VALUES
  ('Secretaria Val do Rio', 'secretaria@valdorio.net', '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'admin', NULL),
  ('Salvador Carvalho',     'salvador@valdorio.net',   '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'aluno', 'TISO24'),
  ('Max Oliveira',          'max@valdorio.net',        '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'aluno', 'TISO24'),
  ('Inês Martins',          'ines@valdorio.net',       '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'aluno', 'TISO24'),
  ('Tiago Ferreira',        'tiago@valdorio.net',      '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'aluno', 'TISO24')
ON CONFLICT (email) DO NOTHING;

-- ---------------------------------------------------------
-- Itens: perdidos (reportados pelos alunos) e encontrados (registados pela secretaria)
-- ---------------------------------------------------------
-- Cada linha indica o autor, a categoria e o local pelo email/nome; "dias" = há quantos dias foi.
-- Os encontrados têm sempre foto (a API obriga); os perdidos 6, 8 e 9 também têm (é opcional).
INSERT INTO itens (titulo, descricao, tamanho, cor, tipo, estado, data_ocorrencia, imagem_url,
                   categoria_id, local_id, utilizador_id, criado_em)
SELECT d.titulo, d.descricao, d.tamanho, d.cor, d.tipo, d.estado,
       CURRENT_DATE - d.dias,
       (SELECT url FROM seed_imagens WHERE slug = d.slug),
       (SELECT id FROM categorias   WHERE nome  = d.categoria),
       (SELECT id FROM locais       WHERE nome  = d.local),
       (SELECT id FROM utilizadores WHERE email = d.autor),
       (CURRENT_DATE - d.dias) + d.hora::time
FROM (VALUES
  -- 1. Casaco — ciclo completo, já entregue
  ('Casaco azul-marinho com capuz', 'Perdi o meu casaco azul-marinho com capuz depois da aula de educação física. Tem uma etiqueta com as iniciais S.C. por dentro.',
     'M', 'Azul', 'perdido', 'devolvido', 24, '13:10', NULL, 'Roupa', 'Campo de jogos', 'salvador@valdorio.net'),
  ('Casaco azul com capuz, tamanho M', 'Casaco azul-marinho com capuz, deixado numa bancada do campo de jogos.',
     'M', 'Azul', 'encontrado', 'entregue', 23, '09:40', 'casaco-azul', 'Roupa', 'Campo de jogos', 'secretaria@valdorio.net'),

  -- 2. Telemóvel — ciclo completo, já entregue
  ('Telemóvel Samsung A54', 'Samsung Galaxy A54 preto com capa transparente. Esqueci-me dele numa mesa do bar ao intervalo grande.',
     NULL, 'Preto', 'perdido', 'devolvido', 20, '11:05', NULL, 'Eletrónica', 'Bar', 'ines@valdorio.net'),
  ('Telemóvel Samsung com capa transparente', 'Telemóvel Samsung preto, capa transparente, ecrã sem riscos. Entregue pela funcionária do bar.',
     NULL, 'Preto', 'encontrado', 'entregue', 20, '12:30', 'telemovel-samsung', 'Eletrónica', 'Bar', 'secretaria@valdorio.net'),

  -- 3. Mochila — ciclo completo, já entregue
  ('Mochila Eastpak preta', 'Mochila Eastpak preta com um porta-chaves de um dragão no fecho. Tinha lá dentro o estojo e o caderno de Matemática.',
     NULL, 'Preto', 'perdido', 'devolvido', 16, '16:20', NULL, 'Acessórios', 'Biblioteca / Centro de Recursos', 'tiago@valdorio.net'),
  ('Mochila preta Eastpak com estojo', 'Mochila Eastpak preta encontrada nas escadas do bloco principal. Tem um estojo e um caderno lá dentro.',
     NULL, 'Preto', 'encontrado', 'entregue', 15, '08:50', 'mochila-preta', 'Acessórios', 'Corredor / Escadas', 'secretaria@valdorio.net'),

  -- 4. Cachecol — correspondência confirmada, à espera de levantamento (QR na conta do Max)
  ('Cachecol cinzento de lã', 'Cachecol cinzento de lã, comprido, com franjas nas pontas. Deve ter caído da mochila nas escadas.',
     NULL, 'Cinzento', 'perdido', 'encontrado', 9, '17:00', NULL, 'Roupa', 'Corredor / Escadas', 'max@valdorio.net'),
  ('Cachecol cinzento com franjas', 'Cachecol de lã cinzento com franjas, encontrado no corredor do 1.º piso.',
     NULL, 'Cinzento', 'encontrado', 'por_levantar', 8, '10:15', 'cachecol-cinzento', 'Roupa', 'Corredor / Escadas', 'secretaria@valdorio.net'),

  -- 5. Óculos — correspondência confirmada, à espera de levantamento
  ('Óculos graduados com armação tartaruga', 'Óculos graduados com armação de tartaruga, sem estojo. Tirei-os para limpar e ficaram na sala.',
     NULL, 'Castanho', 'perdido', 'encontrado', 7, '15:45', NULL, 'Acessórios', 'Sala de informática', 'salvador@valdorio.net'),
  ('Óculos de armação tartaruga', 'Óculos graduados, armação castanha tipo tartaruga, deixados junto a um computador.',
     NULL, 'Castanho', 'encontrado', 'por_levantar', 6, '09:20', 'oculos-tartaruga', 'Acessórios', 'Sala de informática', 'secretaria@valdorio.net'),

  -- 6. Garrafa — correspondência confirmada; o perdido também tem foto
  ('Garrafa térmica verde com autocolantes', 'Garrafa térmica verde com autocolantes de bandas e de um gato. A tampa é preta.',
     NULL, 'Verde', 'perdido', 'encontrado', 5, '14:30', 'garrafa-verde', 'Garrafas e lancheiras', 'Biblioteca / Centro de Recursos', 'ines@valdorio.net'),
  ('Garrafa verde com autocolantes', 'Garrafa térmica verde com vários autocolantes, estava em cima de uma mesa da biblioteca.',
     NULL, 'Verde', 'encontrado', 'por_levantar', 4, '16:10', 'garrafa-verde', 'Garrafas e lancheiras', 'Biblioteca / Centro de Recursos', 'secretaria@valdorio.net'),

  -- 7. Chaves — perdido e encontrado ainda por ligar (a sugestão deve aparecer como "Forte")
  ('Chaves do cacifo com porta-chaves azul', 'Duas chaves pequenas do cacifo num porta-chaves azul com mosquetão. Perdi-as no bar.',
     NULL, 'Azul', 'perdido', 'pendente', 3, '13:35', NULL, 'Chaves', 'Bar', 'tiago@valdorio.net'),
  ('Porta-chaves azul com duas chaves', 'Porta-chaves azul com mosquetão e duas chaves pequenas, encontrado debaixo de uma mesa do bar.',
     NULL, 'Azul', 'encontrado', 'por_levantar', 2, '10:50', 'chaves-porta-chaves-azul', 'Chaves', 'Bar', 'secretaria@valdorio.net'),

  -- 8. Caderno — perdido pendente, sem encontrado
  ('Caderno A4 Ambar quadriculado', 'Caderno A4 Ambar quadriculado, capa azul, com os apontamentos de Programação. Tem o meu nome na primeira página.',
     NULL, 'Azul', 'perdido', 'pendente', 4, '12:00', 'caderno-quadriculado', 'Material escolar', 'Sala de informática', 'max@valdorio.net'),

  -- 9. Auriculares — a secretaria marcou como "não encontrado"
  ('Auriculares sem fios brancos', 'Auriculares sem fios brancos dentro da caixa de carregamento. Perdidos durante o intervalo grande.',
     NULL, 'Branco', 'perdido', 'nao_encontrado', 30, '11:20', 'auriculares-brancos', 'Eletrónica', 'Exterior da escola', 'salvador@valdorio.net'),

  -- 10. Calculadora — encontrada, ninguém reportou (só um pedido "Isto é meu!" pendente)
  ('Calculadora Casio fx-991', 'Calculadora científica Casio fx-991 cinzenta, sem tampa, deixada numa bancada.',
     NULL, 'Cinzento', 'encontrado', 'por_levantar', 1, '15:25', 'calculadora-casio', 'Material escolar', 'Laboratório de eletrónica', 'secretaria@valdorio.net')
) AS d(titulo, descricao, tamanho, cor, tipo, estado, dias, hora, slug, categoria, local, autor);

-- ---------------------------------------------------------
-- Correspondências (confirmadas pela secretaria), ligadas aos itens pelo título
-- ---------------------------------------------------------
-- Códigos fixos e legíveis, para a demonstração na secretaria (o código do Max é K7M2QX).
-- A pontuação é a que o src/utils/match.js dá a cada par (guardada como na confirmação real).
INSERT INTO correspondencias (perdido_id, encontrado_id, estado, pontuacao, codigo_devolucao,
                              criado_por, criado_em, entregue_por, entregue_em)
SELECT (SELECT id FROM itens WHERE titulo = d.perdido    AND tipo = 'perdido'),
       (SELECT id FROM itens WHERE titulo = d.encontrado AND tipo = 'encontrado'),
       d.estado, d.pontuacao, d.codigo,
       (SELECT id FROM utilizadores WHERE email = 'secretaria@valdorio.net'),
       (CURRENT_DATE - d.dias_confirmada) + TIME '11:00',
       CASE WHEN d.estado = 'entregue' THEN (SELECT id FROM utilizadores WHERE email = 'secretaria@valdorio.net') END,
       CASE WHEN d.estado = 'entregue' THEN (CURRENT_DATE - d.dias_entregue) + TIME '13:15' END
FROM (VALUES
  ('Casaco azul-marinho com capuz',            'Casaco azul com capuz, tamanho M',        'entregue',   73, 'H3TQ8N', 22, 21),
  ('Telemóvel Samsung A54',                    'Telemóvel Samsung com capa transparente', 'entregue',   94, 'P9WD2R', 19, 19),
  ('Mochila Eastpak preta',                    'Mochila preta Eastpak com estojo',        'entregue',   95, 'B4XK7M', 14, 13),
  ('Cachecol cinzento de lã',                  'Cachecol cinzento com franjas',           'confirmada', 68, 'K7M2QX',  6, NULL),
  ('Óculos graduados com armação tartaruga',   'Óculos de armação tartaruga',             'confirmada', 80, 'R5NV3C',  4, NULL),
  ('Garrafa térmica verde com autocolantes',   'Garrafa verde com autocolantes',          'confirmada', 68, 'W8JF6T',  2, NULL)
) AS d(perdido, encontrado, estado, pontuacao, codigo, dias_confirmada, dias_entregue);

-- ---------------------------------------------------------
-- Pedidos "Isto é meu!" pendentes — só sobre encontrados livres (por levantar e sem correspondência)
-- ---------------------------------------------------------
INSERT INTO reclamacoes (item_id, utilizador_id, mensagem, estado, criado_em)
SELECT (SELECT id FROM itens WHERE titulo = d.item AND tipo = 'encontrado'),
       (SELECT id FROM utilizadores WHERE email = d.autor),
       d.mensagem, 'pendente', (CURRENT_DATE - d.dias) + TIME '16:40'
FROM (VALUES
  ('Calculadora Casio fx-991',          'salvador@valdorio.net', 'É a minha calculadora, tem as iniciais S.C. riscadas na parte de trás.', 1),
  ('Porta-chaves azul com duas chaves', 'tiago@valdorio.net',    'São as chaves do meu cacifo, o porta-chaves é azul com um mosquetão.', 2)
) AS d(item, autor, mensagem, dias)
ON CONFLICT DO NOTHING;
