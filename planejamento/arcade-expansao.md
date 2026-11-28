# Beaterista Play · expansão Arcade (5 projetos)

Branch de trabalho: `claude/gifted-thompson-lh7bpw`. Nada publicado. Fonte: pasta do Drive "beaterista-arcade" (LEIA-PRIMEIRO + PROMPT-Paul-Match lidos; os zips de cada projeto **não foram abertos** pela sessão: pasta privada do Drive, só texto passa pelo conector).

## Regras que valem pra todos
Preservar personagens oficiais (Paul/Billie), estrelas (`estrelas-jogo.js`, limites em `mesa-logic.js`), ranking, figurinhas, Supabase e progresso (`getGame`/`setGame` de `js/jogos/base.js`, que já vai pra nuvem). Não mexer em outros jogos. Testar em celular antes de publicar.

## Estado
| # | Projeto | Estado |
|---|---|---|
| 1 | Paul Box 2.0 | **feito na branch, testado** (ver abaixo) |
| 2 | Hero Drum 2.0 | **feito na branch, testado** (ver abaixo) |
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

## Hero Drum 2.0 (feito)
- **Treino livre** (accordion "Treino livre" no menu do Hero Drum): sem pontos, estrelas, ranking, XP nem recorde. Duas fontes: uma música (andamento pelos Ajustes) ou um **rudimento** (simples em colcheias/semicolcheias, duplo, paradiddle, paradiddle invertido, marcha; mão esquerda na coluna 2, direita na 4).
- **Loop de compassos** "do compasso A até B": volta sozinho ao começo do trecho com 1 clique de pré-contagem; guarda a precisão de cada rodada (gráfico no fim). Metrônomo opcional.
- **Diagnóstico adiantado/atrasado** (fim do treino e fim de música do Hero Drum): mediana e variação em ms, histograma de 13 faixas, % cedo/no ponto/tarde, pé x mãos, dica prática e comparação com o treino anterior (histórico de 8 em `hero.diag`). Não mexe na calibração: só orienta.
- **Partitura** (Ajustes > Partitura, e automática nos rudimentos): compasso atual em pauta de bateria com vigas, letras R/L e barra de tempo; acertos verdes, erros vermelhos.
- **Nota sustentada**: pontos pela duração REAL segurada (120 pts/s × multiplicador), não por quadro; antes mudava com o aparelho. Calibração, janelas de acerto e estrelas intactas.
- Código: `assets/rhythm-games/hd-logic.js` (puro, UMD, carregado antes do motor por `js/views/jogos-ritmo.js`; se faltar o jogo roda como antes), inserções marcadas "Hero Drum 2.0" em `rhythm-games.js` e `.css`, `sw.js` (pré-cache).
- Testes: `node --test tests/hd-logic.test.mjs` (7) · `node tests/e2e/herodrum2.mjs` (21: loop, rudimento, partitura, diagnóstico, histórico, sem pontos). `ritmo-andamento.mjs` já falhava (3) antes.
- **Pendente**: ouvir/testar no celular de verdade (toque, partitura em tela pequena); mais rudimentos (flam, rolos) exigem notas de enfeite; partitura só para modo ritmo (bateria); revisar nomes em português com a Bea.
