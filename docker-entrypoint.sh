#!/bin/sh
# Prepara a pasta persistente (montada do servidor), aplica as migrações
# da base de dados e inicia a aplicação sem privilégios de root.
set -e

STORAGE_DIR="${STORAGE_DIR:-/app/storage}"
START='node scripts/migrar.js && exec node src/server.js'

if [ "$(id -u)" = "0" ]; then
  # A pasta montada do servidor nasce como root; entrega-a ao utilizador da aplicação.
  mkdir -p "$STORAGE_DIR"
  chown -R app:app "$STORAGE_DIR" 2>/dev/null || echo "aviso: não foi possível ajustar o dono de $STORAGE_DIR"
  exec setpriv --reuid=app --regid=app --init-groups sh -c "$START"
fi

exec sh -c "$START"
