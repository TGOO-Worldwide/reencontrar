-- 004: a conta da secretaria passa a admin (pedido do utilizador, 2026-12-02)
--
-- A conta secretaria@valdorio.net foi registada pelo próprio utilizador no site, com a
-- password escolhida por ele (não passa por aqui nem fica no repositório). Esta migração
-- só lhe muda o tipo para admin, para ter acesso ao painel da secretaria.
-- Se a conta não existir, não faz nada (UPDATE sem linhas não dá erro).
--
-- Nota: o tipo vai dentro do token de sessão. Depois do deploy é preciso sair e voltar a
-- entrar para o painel da secretaria aparecer.
UPDATE utilizadores
SET tipo = 'admin', ativo = TRUE
WHERE email = 'secretaria@valdorio.net';
