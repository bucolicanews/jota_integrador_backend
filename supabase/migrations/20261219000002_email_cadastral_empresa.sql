-- E-mail de contato da empresa (dados cadastrais) -- diferente de usuarios.email (login),
-- aqui é só informativo (ex: mandar notificação/cobrança pra alguém que não é
-- necessariamente quem loga no sistema).
alter table empresas add column email text;
