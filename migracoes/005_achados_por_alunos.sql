-- 005: "Achei uma coisa" — os alunos também podem registar objetos que encontraram
--
-- Um encontrado registado por um aluno começa em "a_entregar": o objeto ainda está com o
-- aluno. Só depois de a secretaria confirmar que o recebeu passa a "por_levantar" e aparece
-- na galeria pública e nas sugestões (assim a galeria só mostra o que está mesmo no balcão).
--
-- Encontrado: a_entregar → por_levantar → entregue   (a_entregar/por_levantar → arquivado)

ALTER TABLE itens DROP CONSTRAINT itens_estado_por_tipo;

ALTER TABLE itens ADD CONSTRAINT itens_estado_por_tipo CHECK (
  (tipo = 'perdido'    AND estado IN ('pendente', 'encontrado', 'devolvido', 'nao_encontrado', 'arquivado')) OR
  (tipo = 'encontrado' AND estado IN ('a_entregar', 'por_levantar', 'entregue', 'arquivado')));
