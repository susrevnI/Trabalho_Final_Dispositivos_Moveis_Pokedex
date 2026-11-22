# Pokédex — aplicativo móvel

Aplicativo acadêmico desenvolvido com **React Native 0.88 + Expo SDK 58 (JavaScript)** e integração com a **PokéAPI**.

## Funcionalidades

- Listagem de Pokémon em cartões minimalistas.
- Carregamento paginado de mais resultados.
- Pesquisa por nome ou número entre os itens carregados.
- Tela de detalhes com imagem, tipos, descrição quando disponível, altura, peso, experiência base, atributos e habilidades.
- Temas **Claro**, **Escuro** e **Automático** (acompanha o tema do telefone).
- Preferência de tema salva localmente.
- Estados de carregamento, erro de conexão, tentativa novamente e lista sem resultados.
- Atualização da listagem por gesto de puxar para baixo.

## Requisitos

- Node.js 22.13+ (linha 22), 24.3+ (linha 24) ou 26+
- npm
- Expo Go no celular ou emulador Android/iOS

## Como executar

1. Extraia o ZIP.
2. Abra um terminal na pasta do projeto.
3. Instale as dependências:

   ```bash
   npm install
   ```

4. Inicie o Expo:

   ```bash
   npx expo start
   ```

5. Leia o QR Code com o Expo Go ou use as opções do terminal para abrir no emulador.

## API utilizada

- PokéAPI: https://pokeapi.co/
- Lista: `GET https://pokeapi.co/api/v2/pokemon?limit=30&offset=0`
- Dados do Pokémon: `GET https://pokeapi.co/api/v2/pokemon/{id}`
- Espécie e descrição: `GET https://pokeapi.co/api/v2/pokemon-species/{id}`

A API é pública e não exige chave de acesso. É necessária conexão com a internet para carregar os dados e imagens.

## Observações

- A busca filtra os Pokémon já carregados. Para pesquisar um Pokémon fora da lista inicial, carregue mais resultados ou pesquise após carregar a página correspondente.
- A descrição em português depende da disponibilidade de texto `pt-br` na API; quando não existe, o aplicativo tenta usar inglês.
- Este projeto é um ponto de partida funcional para o trabalho. Teste no dispositivo/emulador da disciplina antes da entrega.

## Versões

- Expo SDK: 58
- React Native: 0.88.1
- React: 19.3.0

Após instalar as dependências, confira a compatibilidade e os avisos do projeto com:

```bash
npx expo install --check
npx expo-doctor
```

Para usar SDK 58, utilize Expo Go compatível com SDK 58 ou um development build, conforme a disponibilidade da versão do Expo Go no seu dispositivo.
