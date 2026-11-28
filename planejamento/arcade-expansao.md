# Beaterista Play · expansão Arcade (5 projetos)

Branch de trabalho: `claude/gifted-thompson-lh7bpw`. Nada publicado. Fonte: pasta do Drive "beaterista-arcade" (LEIA-PRIMEIRO + PROMPT-Paul-Match lidos; os zips de cada projeto **não foram abertos** pela sessão: pasta privada do Drive, só texto passa pelo conector).

## Regras que valem pra todos
Preservar personagens oficiais (Paul/Billie), estrelas (`estrelas-jogo.js`, limites em `mesa-logic.js`), ranking, figurinhas, Supabase e progresso (`getGame`/`setGame` de `js/jogos/base.js`, que já vai pra nuvem). Não mexer em outros jogos. Testar em celular antes de publicar.

## Estado
| # | Projeto | Estado |
|---|---|---|
| 1 | Paul Box 2.0 | **feito na branch, testado** (ver abaixo) |
| 2 | Hero Drum 2.0 | a fazer (`assets/rhythm-games/rhythm-games.js`: treino livre, loop de compassos, adiantado/atrasado, rudimentos, partitura; revisar pontuação por duração real das sustentadas; manter calibração) |
| 3 | Paul Keys 2.0 | a fazer (Piano Hero + `js/views/piano.js`: teclado real/MIDI, mãos separadas, acordes, ouvido; sem 2º motor de áudio) |
| 4 | Paul Match | a fazer (match-3 musical 8×8, 10 fases validadas, núcleo puro testado antes de recompensas; PROMPT-Paul-Match.md) |
| 5 | Robôterista World | **só documentado**: aventura 2D com portais pros jogos existentes; protótipo separado, sem lançar |

## Paul Box 2.0 (feito)
- Mixer por Paul (volume, mudo, solo; curva suave), 4 presets (Samba, Rock, Pista, Calmo) além da Banda base, 3 espaços salvos da banda (estado + andamento + mixer + loop), loop de ações de 4 compassos (grava o que o aluno muda e repete).
- Motor de som **mantido** (trechos prontos): cada Paul ganhou só um nó de ganho (`tg[i]`) antes do mestre; o vídeo gravado já sai com o mixer, Pauls mudos aparecem apagados.
- Endereço do vídeo corrigido para `play.beaterista.com.br`.
- Estrelas/figurinha secreta/pausa/sair: intactos. Salvo em `getGame('paulbox')` (`bpm`, `mixer`, `espacos`).
- Código: `js/jogos/paulbox-logic.js` (puro), `paulbox.js`, `paulbox-gravar.js`, CSS no fim do bloco PaulBox de `css/jogos.css`.
- Testes: `node --test tests/paulbox-logic.test.mjs` (6) · `node tests/e2e/paulbox2.mjs` (21) · `node tests/e2e/paulbox.mjs` (19; o check de "nova partida" já estava quebrado e foi corrigido).
- **Pendente**: assets/sons do `paul-box-kit.zip` (não aberto); ouvir no celular real; opção de 3 visuais (regra "visual novo").
