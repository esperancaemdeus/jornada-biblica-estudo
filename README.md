# Jornada Bíblica — Bíblia Sagrada de Estudo

Aplicativo estático em português, sem dependências de execução. A interface tem três colunas em telas grandes e abas na parte inferior no celular.

## Executar e hospedar

1. Extraia o ZIP e abra a pasta Jornada-Biblica.
2. Para testar localmente, execute `python -m http.server 8080` nessa pasta e abra http://localhost:8080. Abra pelo servidor para que o navegador consiga carregar os dados e registrar o service worker.
3. No GitHub, coloque **o conteúdo** da pasta na raiz da branch que será publicada. Inclua o arquivo `.nojekyll`.
4. No repositório, abra **Settings → Pages**. Em **Build and deployment**, selecione **Deploy from a branch** e a branch de publicação com **/(root)**. Abra o endereço HTTPS exibido pelo GitHub. Todos os caminhos são relativos e também funcionam na subpasta do repositório.
5. Para atualizar os arquivos em produção, altere a versão de `cacheName` em `sw.js` e envie o código e os dados juntos. O navegador ativa a nova versão após detectar a atualização. Os livros baixados pela versão anterior são reaproveitados. Baixe novamente o pacote offline para incluir todas as capas.

## Conteúdo e recursos

- Bíblia Livre com 66 livros, 1.189 capítulos e 31.101 entradas de versículo da fonte, preservando suas numerações.
- Navegação direta por endereço. Exemplo: `#biblia/JHN/14/6`. A busca aceita referências, como João 14:6, e frases sem acentuação.
- 198 orações originais, três por livro, com links para as passagens associadas. Panorama de todos os livros, notas da edição, glossário inicial e estudos editoriais de Gênesis 1 e João 14.
- Destaques, anotações, favoritos, tema escuro, modo leitura e backup JSON. A importação mescla os campos válidos e atualiza valores que tenham a mesma chave.
- Narração pelo sistema do dispositivo, com prioridade para uma voz pt-BR disponível. O player permite pausar, mudar velocidade, passar de versículo e definir temporizador.
- Catálogo interno dos 640 títulos da Harpa, com busca e favoritos. Cada título ganha uma página própria. A leitura, a narração e a gravação aparecem conforme o conteúdo editorial incluído no projeto.
- Instalação pelo botão em Configurações quando o navegador oferece a instalação, ou pelo menu do navegador. Dentro do app instalado, o convite fica oculto.
- Leitura offline para os capítulos armazenados pelo navegador. Para guardar toda a Bíblia, use **Configurações → Baixar Bíblia para leitura offline**. Os links externos da Harpa e as vozes que dependem de rede usam conexão. O navegador pode limpar seus próprios dados.

## Fontes e escopo editorial

Texto bíblico: Bíblia Livre (BLIVRE), © Diego Santos, Mario Sérgio e Marco Teles, fevereiro de 2018, [Creative Commons Atribuição 4.0 Brasil](https://creativecommons.org/licenses/by/4.0/br/). [Créditos e fonte](https://ebible.org/porbr2018/copyright.htm) · [Original USFM](https://ebible.org/Scriptures/porbr2018_usfm.zip). Adaptação para JSON com as notas de tradução coletadas separadamente dos versículos e normalização de espaços. O acervo não incorpora o texto da King James Atualizada.

A revisão das falas em azul e vermelho cobre Gênesis 1 e João 14. O projeto inclui as 66 capas fornecidas pelo autor, uma por livro. Os mapas, as ilustrações individuais das orações e o comentário editorial de todos os capítulos ainda não fazem parte desta edição.

Referência para numeração e títulos do hinário: [DanielLiberato / Harpa-Crista-JSON-640-Hinos-Completa](https://github.com/DanielLiberato/Harpa-Crista-JSON-640-Hinos-Completa). Imagem: [Unsplash](https://images.unsplash.com/photo-1470252649378-9c29740c9fa8).

## Acrescentar o acervo da Harpa e das orações

Em `data/harpa-conteudo.json`, cadastre material autorizado usando o número do hino como chave. Para a letra, use uma lista `sections` na ordem de leitura, repetindo o refrão onde ele deve ser narrado. Cada entrada tem `title` e `text`. Para uma gravação, coloque o arquivo em `assets/harpa` e adicione o nome em `audio`. Use nomes minúsculos com letras, números e hífens e extensão `.mp3`, `.ogg` ou `.m4a`. Use `credit` para os créditos de letra, tradução e/ou áudio.

```json
{
  "1": {
    "sections": [
      {"title":"Estrofe 1","text":"Primeiro verso da letra autorizada.\nSegundo verso."},
      {"title":"Refrão","text":"Texto autorizado do refrão."}
    ],
    "audio":"hino-001.mp3",
    "credit":"Fonte e licença do conteúdo"
  }
}
```

Em `data/oracoes-artes.json`, use a chave `CÓDIGO_DO_LIVRO/POSIÇÃO_DA_ORAÇÃO`, como `GEN/1`, e o nome do arquivo WebP em `assets/oracoes`, como `genesis-criacao.webp`. O catálogo `data/editorial.json` traz as três orações de cada livro na ordem de 1 a 3. Após editar esses arquivos, altere a versão do cache no service worker.

Para atualizar um repositório existente, substitua os arquivos com os mesmos nomes e adicione os novos nas mesmas pastas, usando Git ou GitHub Desktop para enviar tudo numa atualização. O nome do repositório e seu endereço do Pages continuam os mesmos.
