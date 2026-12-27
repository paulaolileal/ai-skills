# Instruções para este repositório (ai-skills)

Este arquivo vale só para sessões de Claude Code trabalhando neste repositório. Ver também o `CLAUDE.md` global do usuário para regras que valem em todo projeto (git, comunicação, etc.).

## Antes de criar ou editar uma skill, audite o prompt

Sempre que criar uma `SKILL.md` nova, ou editar uma existente (corpo ou frontmatter), rode a auditoria de prompt sobre o(s) arquivo(s) alterado(s) antes de considerar o trabalho concluído — ou seja, antes do commit:

1. Carregue a skill `claude-api` e siga o subcomando `prompt-audit` (lê `shared/prompt-audit.md` dentro dela) sobre o(s) arquivo(s) que você criou/editou. Não é preciso perguntar nada: a auditoria já assume escopo (os arquivos tocados) e modelo-alvo (o modelo rodando a sessão atual, já que nenhuma skill deste repositório fixa um modelo próprio).
2. Aplique diretamente as correções de alta e média confiança que a auditoria apontar (reescreva o próprio `SKILL.md`). Achados de baixa confiança ou que dependem de uma decisão do usuário ficam só registrados — não aplicados sem confirmação.
3. Dê atenção especial ao campo `description` do frontmatter: ele é carregado na listagem de skills de **toda sessão** que tem skills disponíveis, mesmo quando a skill específica não dispara. Um acréscimo "só mais uma frase" a cada edição (documentando um caso novo descoberto) parece inofensivo isoladamente, mas acumula ao longo de commits até virar uma descrição que duplica o corpo do skill inteiro e custa tokens em toda sessão — já aconteceu neste repositório (`agent-board-mcp-essentials` chegou a 3330 caracteres ao longo de 11 commits antes de ser cortado). Prefira categorias generalizadas de intenção a enumerar cada frase de trigger já vista.
4. Depois disso, rode `node scripts/validate-skills.mjs` (checa frontmatter YAML válido, `name`/`description` não vazios, `name` batendo com a pasta) — o audit cobre qualidade/performance do texto, o validator cobre validade estrutural; os dois são complementares, não um substitui o outro.

Isso vale tanto para uma skill nova quanto para uma edição pequena em uma já existente — o custo de pular a auditoria é pequeno por edição, mas o acúmulo ao longo de muitos commits é exatamente o problema que ela existe para pegar.
