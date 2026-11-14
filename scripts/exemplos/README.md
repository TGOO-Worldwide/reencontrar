# Imagens de exemplo do seed

Fotos dos objetos de teste usadas por `npm run db:seed` (só local; esta pasta não entra na imagem Docker).

O `scripts/seed.js` procura `<slug>.png`, `<slug>.webp`, `<slug>.jpg` ou `<slug>.jpeg` (por esta ordem), confirma que é mesmo JPEG/PNG/WebP e copia-a para `STORAGE_DIR/uploads/exemplo-<slug>.<ext>`. Se uma imagem faltar, o seed avisa e o item fica sem foto.

Slugs esperados (10):

| Slug | Objeto | Usada em |
|---|---|---|
| `casaco-azul` | Casaco azul-marinho com capuz | encontrado |
| `telemovel-samsung` | Telemóvel Samsung, capa transparente | encontrado |
| `mochila-preta` | Mochila Eastpak preta | encontrado |
| `cachecol-cinzento` | Cachecol cinzento de lã com franjas | encontrado |
| `oculos-tartaruga` | Óculos graduados, armação tartaruga | encontrado |
| `garrafa-verde` | Garrafa térmica verde com autocolantes | perdido e encontrado |
| `chaves-porta-chaves-azul` | Duas chaves com porta-chaves azul | encontrado |
| `caderno-quadriculado` | Caderno A4 quadriculado, capa azul | perdido |
| `auriculares-brancos` | Auriculares sem fios brancos com caixa | perdido |
| `calculadora-casio` | Calculadora científica Casio cinzenta | encontrado |

Recomendado: ~800 px no lado maior, ≤120 KB cada.
