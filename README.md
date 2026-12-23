# SPX Mobile

Servidor Cloud Run e script principal (`public/spx_mobile_suite_v6.js`) carregado pelo bookmarklet e pelo app iOS (`vitordellabarba/spx-mobile-ios`).

## Estrutura
- `Dockerfile`, `server.js`, `package.json` — serviço Cloud Run (`spx-gestor`)
- `public/spx_mobile_suite_v6.js` — código principal do SPX Mobile
- `userscripts/` — Userscripts completos e loader leve para Safari

## Deploy no Cloud Run
```bash
gcloud run deploy spx-gestor --project gen-lang-client-0647065852 --source . --region southamerica-east1 --allow-unauthenticated
```
