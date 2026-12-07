# Rota de entregas

App (PWA) para organizar as entregas do dia: carregue a planilha da Shopee (.xlsx) e veja as paradas no mapa, com GPS, rota pelas ruas, rota otimizada com limite de pulo de números, histórico semanal e atalhos para Google Maps e Waze. Os dados da planilha ficam só no aparelho.

## Desenvolvimento

- Código-fonte em `app/` (Vite + React + TypeScript).
- `npm install` e `npm run dev` para rodar local.
- `npm run build` gera o site publicado na **raiz** do repositório (`index.html`, `assets/`, `sw.js`, `version.json`…), que o GitHub Pages serve a partir de `main /`. Faça o commit do resultado do build.

## Versões

A versão vem do campo `version` do `package.json` e aparece em Ajustes. A cada mudança:

1. aumente `version` no `package.json`;
2. escreva as novidades em `app/release-notes.json`;
3. rode `npm run build` e faça o commit.

O build gera o `version.json`; o app aberto compara com a própria versão e mostra o aviso "Nova versão disponível".
