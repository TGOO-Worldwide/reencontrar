-- Dados de teste — SÓ para desenvolvimento local (npm run db:seed).
-- Nunca correr em produção: cria contas com a password conhecida "teste123".
-- Supõe uma base acabada de migrar (ids das categorias/locais de 1 a 10).

-- Password de todas as contas de teste: teste123
INSERT INTO utilizadores (nome, email, password_hash, tipo, turma) VALUES
  ('Secretaria Val do Rio', 'secretaria@valdorio.net', '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'admin', NULL),
  ('Salvador Carvalho',     'salvador@valdorio.net',   '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'aluno', 'TISO24'),
  ('Max Oliveira',          'max@valdorio.net',        '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y', 'aluno', 'TISO24');

INSERT INTO itens (titulo, descricao, tamanho, cor, tipo, data_ocorrencia, categoria_id, local_id, utilizador_id, estado) VALUES
  ('Casaco preto com capuz', 'Deixado numa cadeira depois da aula de educação física.', 'M', 'Preto', 'encontrado', '2026-10-13', 2, 3, 1, 'ativo'),
  ('Calculadora Casio fx-991', 'Tem o nome riscado na parte de trás.', NULL, 'Cinzento', 'perdido', '2026-10-12', 4, 5, 2, 'ativo'),
  ('Porta-chaves com 3 chaves', 'Porta-chaves azul com uma chave de cadeado.', NULL, 'Azul', 'encontrado', '2026-10-12', 5, 1, 1, 'ativo'),
  ('Auriculares sem fios', 'Caixa branca, perdidos durante o intervalo grande.', NULL, 'Branco', 'perdido', '2026-10-11', 1, 1, 3, 'ativo'),
  ('Cartão de aluno', 'Encontrado junto ao leitor de cartões da entrada.', NULL, NULL, 'encontrado', '2026-10-11', 6, 2, 1, 'ativo'),
  ('Ténis brancos', 'Par de ténis deixado no balneário.', '42', 'Branco', 'encontrado', '2026-10-10', 3, 3, 1, 'ativo'),
  ('Garrafa térmica verde', 'Tem autocolantes de bandas.', NULL, 'Verde', 'perdido', '2026-10-09', 8, 4, 2, 'ativo'),
  ('Pen USB 64 GB', 'Tem trabalhos da PAP — muito importante!', NULL, 'Vermelho', 'perdido', '2026-10-08', 1, 5, 3, 'ativo'),
  ('Sweat cinzenta Val do Rio', 'Encontrada no estúdio de vídeo.', 'L', 'Cinzento', 'encontrado', '2026-10-07', 2, 6, 1, 'devolvido'),
  ('Óculos de sol', 'Estojo castanho.', NULL, 'Castanho', 'encontrado', '2026-10-06', 9, 10, 1, 'ativo'),
  ('Casaco preto', 'Perdi o meu casaco com capuz no campo de jogos.', 'M', 'Preto', 'perdido', '2026-10-13', 2, 3, 3, 'ativo'),
  ('Garrafa verde com autocolantes', 'Estava em cima de uma mesa da biblioteca.', NULL, 'Verde', 'encontrado', '2026-10-10', 8, 4, 1, 'ativo');

INSERT INTO reclamacoes (item_id, utilizador_id, mensagem, estado) VALUES
  (1, 3, 'É o meu casaco, tem uma etiqueta com as iniciais M.O. por dentro.', 'pendente'),
  (3, 2, 'São as chaves do meu cacifo, o porta-chaves é azul com um mosquetão.', 'pendente');
