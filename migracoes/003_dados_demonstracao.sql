-- 003: dados de demonstração para o site publicado (pedido do utilizador, 2026-11-14)
--
-- Popula a galeria com 10 objetos realistas e 6 ciclos completos (perdido → encontrado →
-- correspondência), para o portal não aparecer vazio na apresentação.
--
-- Segurança:
--  * NÃO cria contas com password conhecida: os autores são contas de demonstração com o
--    hash de uma password aleatória que foi descartada — ninguém consegue iniciar sessão com elas.
--  * Nomes fictícios (não são alunos reais), turma "DEMO", emails demo.*@valdorio.net.
--  * As fotos são imagens de exemplo servidas de /exemplos (pasta public, sem dados pessoais).
--
-- Para remover mais tarde: criar uma migração nova que apague os itens e as contas demo.*@valdorio.net
-- (as correspondências e os pedidos "Isto é meu!" apagam-se em cascata com os itens).

INSERT INTO utilizadores (nome, email, password_hash, tipo, turma) VALUES
  ('Secretaria (demonstração)', 'demo.secretaria@valdorio.net', '$2b$10$UOmz7tJc2Z1dtUggJEWp9uapcoKn8r111u1JBzzpeyKUjrwfc5Eby', 'funcionario', NULL),
  ('Rita Sousa',                'demo.rita@valdorio.net',       '$2b$10$UOmz7tJc2Z1dtUggJEWp9uapcoKn8r111u1JBzzpeyKUjrwfc5Eby', 'aluno', 'DEMO'),
  ('João Pereira',              'demo.joao@valdorio.net',       '$2b$10$UOmz7tJc2Z1dtUggJEWp9uapcoKn8r111u1JBzzpeyKUjrwfc5Eby', 'aluno', 'DEMO'),
  ('Inês Martins',              'demo.ines@valdorio.net',       '$2b$10$UOmz7tJc2Z1dtUggJEWp9uapcoKn8r111u1JBzzpeyKUjrwfc5Eby', 'aluno', 'DEMO'),
  ('Tiago Ferreira',            'demo.tiago@valdorio.net',      '$2b$10$UOmz7tJc2Z1dtUggJEWp9uapcoKn8r111u1JBzzpeyKUjrwfc5Eby', 'aluno', 'DEMO')
ON CONFLICT (email) DO NOTHING;

INSERT INTO itens (titulo, descricao, tamanho, cor, tipo, estado, data_ocorrencia, imagem_url,
                   categoria_id, local_id, utilizador_id, criado_em)
SELECT d.titulo, d.descricao, d.tamanho, d.cor, d.tipo, d.estado,
       CURRENT_DATE - d.dias,
       CASE WHEN d.slug IS NULL THEN NULL ELSE '/exemplos/' || d.slug || '.jpg' END,
       (SELECT id FROM categorias   WHERE nome  = d.categoria),
       (SELECT id FROM locais       WHERE nome  = d.local),
       (SELECT id FROM utilizadores WHERE email = d.autor),
       (CURRENT_DATE - d.dias) + d.hora::time
FROM (VALUES
  ('Casaco azul-marinho com capuz', 'Perdi o meu casaco azul-marinho com capuz depois da aula de educação física. Tem uma etiqueta com as iniciais R.S. por dentro.',
     'M', 'Azul', 'perdido', 'devolvido', 24, '13:10', NULL, 'Roupa', 'Campo de jogos', 'demo.rita@valdorio.net'),
  ('Casaco azul com capuz, tamanho M', 'Casaco azul-marinho com capuz, deixado numa bancada do campo de jogos.',
     'M', 'Azul', 'encontrado', 'entregue', 23, '09:40', 'casaco-azul', 'Roupa', 'Campo de jogos', 'demo.secretaria@valdorio.net'),

  ('Telemóvel Samsung A54', 'Samsung Galaxy A54 preto com capa transparente. Esqueci-me dele numa mesa do bar ao intervalo grande.',
     NULL, 'Preto', 'perdido', 'devolvido', 20, '11:05', NULL, 'Eletrónica', 'Bar', 'demo.ines@valdorio.net'),
  ('Telemóvel Samsung com capa transparente', 'Telemóvel Samsung preto, capa transparente, ecrã sem riscos. Entregue pela funcionária do bar.',
     NULL, 'Preto', 'encontrado', 'entregue', 20, '12:30', 'telemovel-samsung', 'Eletrónica', 'Bar', 'demo.secretaria@valdorio.net'),

  ('Mochila Eastpak preta', 'Mochila Eastpak preta com um porta-chaves de um dragão no fecho. Tinha lá dentro o estojo e o caderno de Matemática.',
     NULL, 'Preto', 'perdido', 'devolvido', 16, '16:20', NULL, 'Acessórios', 'Biblioteca / Centro de Recursos', 'demo.tiago@valdorio.net'),
  ('Mochila preta Eastpak com estojo', 'Mochila Eastpak preta encontrada nas escadas do bloco principal. Tem um estojo e um caderno lá dentro.',
     NULL, 'Preto', 'encontrado', 'entregue', 15, '08:50', 'mochila-preta', 'Acessórios', 'Corredor / Escadas', 'demo.secretaria@valdorio.net'),

  ('Cachecol cinzento de lã', 'Cachecol cinzento de lã, comprido, com franjas nas pontas. Deve ter caído da mochila nas escadas.',
     NULL, 'Cinzento', 'perdido', 'encontrado', 9, '17:00', NULL, 'Roupa', 'Corredor / Escadas', 'demo.joao@valdorio.net'),
  ('Cachecol cinzento com franjas', 'Cachecol de lã cinzento com franjas, encontrado no corredor do 1.º piso.',
     NULL, 'Cinzento', 'encontrado', 'por_levantar', 8, '10:15', 'cachecol-cinzento', 'Roupa', 'Corredor / Escadas', 'demo.secretaria@valdorio.net'),

  ('Óculos graduados com armação tartaruga', 'Óculos graduados com armação de tartaruga, sem estojo. Tirei-os para limpar e ficaram na sala.',
     NULL, 'Castanho', 'perdido', 'encontrado', 7, '15:45', NULL, 'Acessórios', 'Sala de informática', 'demo.rita@valdorio.net'),
  ('Óculos de armação tartaruga', 'Óculos graduados, armação castanha tipo tartaruga, deixados junto a um computador.',
     NULL, 'Castanho', 'encontrado', 'por_levantar', 6, '09:20', 'oculos-tartaruga', 'Acessórios', 'Sala de informática', 'demo.secretaria@valdorio.net'),

  ('Garrafa térmica verde com autocolantes', 'Garrafa térmica verde com autocolantes de bandas e de um gato. A tampa é preta.',
     NULL, 'Verde', 'perdido', 'encontrado', 5, '14:30', 'garrafa-verde', 'Garrafas e lancheiras', 'Biblioteca / Centro de Recursos', 'demo.ines@valdorio.net'),
  ('Garrafa verde com autocolantes', 'Garrafa térmica verde com vários autocolantes, estava em cima de uma mesa da biblioteca.',
     NULL, 'Verde', 'encontrado', 'por_levantar', 4, '16:10', 'garrafa-verde', 'Garrafas e lancheiras', 'Biblioteca / Centro de Recursos', 'demo.secretaria@valdorio.net'),

  ('Chaves do cacifo com porta-chaves azul', 'Duas chaves pequenas do cacifo num porta-chaves azul com mosquetão. Perdi-as no bar.',
     NULL, 'Azul', 'perdido', 'pendente', 3, '13:35', NULL, 'Chaves', 'Bar', 'demo.tiago@valdorio.net'),
  ('Porta-chaves azul com duas chaves', 'Porta-chaves azul com mosquetão e duas chaves pequenas, encontrado debaixo de uma mesa do bar.',
     NULL, 'Azul', 'encontrado', 'por_levantar', 2, '10:50', 'chaves-porta-chaves-azul', 'Chaves', 'Bar', 'demo.secretaria@valdorio.net'),

  ('Caderno A4 Ambar quadriculado', 'Caderno A4 Ambar quadriculado, capa vermelha, com os apontamentos de Programação.',
     NULL, 'Vermelho', 'perdido', 'pendente', 4, '12:00', 'caderno-quadriculado', 'Material escolar', 'Sala de informática', 'demo.joao@valdorio.net'),

  ('Auriculares sem fios brancos', 'Auriculares sem fios brancos dentro da caixa de carregamento. Perdidos durante o intervalo grande.',
     NULL, 'Branco', 'perdido', 'nao_encontrado', 30, '11:20', 'auriculares-brancos', 'Eletrónica', 'Exterior da escola', 'demo.rita@valdorio.net'),

  ('Calculadora Casio fx-991', 'Calculadora científica cinzenta com tampa deslizante, deixada numa bancada.',
     NULL, 'Cinzento', 'encontrado', 'por_levantar', 1, '15:25', 'calculadora-casio', 'Material escolar', 'Laboratório de eletrónica', 'demo.secretaria@valdorio.net')
) AS d(titulo, descricao, tamanho, cor, tipo, estado, dias, hora, slug, categoria, local, autor);

INSERT INTO correspondencias (perdido_id, encontrado_id, estado, pontuacao, codigo_devolucao,
                              criado_por, criado_em, entregue_por, entregue_em)
SELECT (SELECT id FROM itens WHERE titulo = d.perdido    AND tipo = 'perdido'),
       (SELECT id FROM itens WHERE titulo = d.encontrado AND tipo = 'encontrado'),
       d.estado, d.pontuacao, d.codigo,
       (SELECT id FROM utilizadores WHERE email = 'demo.secretaria@valdorio.net'),
       (CURRENT_DATE - d.dias_confirmada) + TIME '11:00',
       CASE WHEN d.estado = 'entregue' THEN (SELECT id FROM utilizadores WHERE email = 'demo.secretaria@valdorio.net') END,
       CASE WHEN d.estado = 'entregue' THEN (CURRENT_DATE - d.dias_entregue) + TIME '13:15' END
FROM (VALUES
  ('Casaco azul-marinho com capuz',          'Casaco azul com capuz, tamanho M',        'entregue',   73, 'DH3TQ8', 22, 21),
  ('Telemóvel Samsung A54',                  'Telemóvel Samsung com capa transparente', 'entregue',   94, 'DP9WD2', 19, 19),
  ('Mochila Eastpak preta',                  'Mochila preta Eastpak com estojo',        'entregue',   95, 'DB4XK7', 14, 13),
  ('Cachecol cinzento de lã',                'Cachecol cinzento com franjas',           'confirmada', 68, 'DK7M2Q',  6, NULL),
  ('Óculos graduados com armação tartaruga', 'Óculos de armação tartaruga',             'confirmada', 80, 'DR5NV3',  4, NULL),
  ('Garrafa térmica verde com autocolantes', 'Garrafa verde com autocolantes',          'confirmada', 68, 'DW8JF6',  2, NULL)
) AS d(perdido, encontrado, estado, pontuacao, codigo, dias_confirmada, dias_entregue);
