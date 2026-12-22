# AGENTS.md - Diretrizes do Projeto (`clone-tabnews-ia`)

## Visão Geral e Arquitetura

- **Referência:** Projeto baseado no **Curso.dev / clone-tabnews**.
- **Roteamento:** Utilizar o **Pages Router** do Next.js (diretório `pages/`).
- **Fonte da verdade para dependências e scripts:** Consultar sempre o `package.json` antes de instalar pacotes ou executar comandos. Manter versões exatas fixadas quando já definidas no `package.json`.

## Convenções de Desenvolvimento

- **Idioma:** Utilizar **Português (pt-BR)** na comunicação, no conteúdo da interface e nas mensagens de commit.
- **Controle de Versão:** A branch principal de integração é a `main`.
- **Testes E2E obrigatórios:** Toda rota (páginas e endpoints de API em `pages/`) precisa de um teste E2E que acesse o servidor e o banco de dados de verdade (sem mocks de servidor ou banco).
