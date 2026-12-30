# Instruções para este repositório (ai-skills)

Este arquivo vale só para sessões de Claude Code trabalhando neste repositório. Ver também o `CLAUDE.md` global do usuário para regras que valem em todo projeto (git, comunicação, etc.).

## Ao criar ou editar uma skill

Modelo-alvo de auditorias e testes: o Claude Sonnet mais recente (hoje `claude-sonnet-5-6`).
Se houver um Sonnet mais novo na documentação da Anthropic, use-o e atualize esta linha.

1. Skill nova ou mudança de comportamento (fluxo, gatilhos, `description`): use a skill
   `skill-creator`. Correções pontuais (typo, caminho, nome de tool) podem ser editadas direto.
   Proponha os evals e a otimização de `description` antes de rodá-los, pois são caros.
   Onde o `skill-creator` pedir descriptions "pushy", vale a regra de concisão do item 4.
2. Antes do commit, rode o `prompt-audit` da skill `claude-api` sobre os arquivos alterados,
   informando o modelo-alvo acima. O subcomando lê `shared/prompt-audit.md` dentro da skill;
   o escopo são os arquivos tocados e não é preciso perguntar nada.
3. Aplique diretamente as correções de alta e média confiança que a auditoria apontar (reescreva o próprio `SKILL.md`). Achados de baixa confiança ou que dependem de uma decisão do usuário ficam só registrados — não aplicados sem confirmação.
4. Dê atenção especial ao campo `description` do frontmatter: ele é carregado na listagem de skills de **toda sessão** que tem skills disponíveis, mesmo quando a skill específica não dispara. Um acréscimo "só mais uma frase" a cada edição (documentando um caso novo descoberto) parece inofensivo isoladamente, mas acumula ao longo de commits até virar uma descrição que duplica o corpo do skill inteiro e custa tokens em toda sessão — já aconteceu neste repositório (`agent-board-mcp-essentials` chegou a 3330 caracteres ao longo de 11 commits antes de ser cortado). Prefira categorias generalizadas de intenção a enumerar cada frase de trigger já vista.
5. Depois disso, rode `node scripts/validate-skills.mjs` (checa frontmatter YAML válido, `name`/`description` não vazios, `name` batendo com a pasta) — o `prompt-audit` cobre qualidade/performance do texto, o validator cobre validade estrutural; os dois são complementares, não um substitui o outro.

Isso vale tanto para uma skill nova quanto para uma edição pequena em uma já existente — o custo de pular a auditoria é pequeno por edição, mas o acúmulo ao longo de muitos commits é exatamente o problema que ela existe para pegar.
