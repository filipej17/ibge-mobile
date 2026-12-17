# IBGE Perto — aplicativo mobile

Aplicativo em React Native com Expo para identificar o município atual pelo GPS, consultar os dados oficiais desse município na API de Localidades do IBGE e salvar o registro no backend. O histórico mostra o município, a UF, o código IBGE e a data, sem expor as coordenadas na tela.

## Por que a API de Localidades do IBGE?

A API fornece nomes e códigos oficiais de estados e municípios brasileiros. O app usa o município retornado pela geocodificação reversa do dispositivo para buscar o registro oficial e seu código no IBGE, sem manter uma lista municipal fixa. A consulta é pública e não exige chave.

- Estados: `GET https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome`
- Municípios por UF: `GET https://servicodados.ibge.gov.br/api/v1/localidades/estados/{UF}/municipios?orderBy=nome`
- Documentação: [Portal de APIs do IBGE](https://servicodados.ibge.gov.br/api/docs/)

## Tecnologias

- React Native, Expo e TypeScript
- React Navigation (navegação em pilha)
- `expo-location` (rastreamento em primeiro plano e identificação do município)
- Backend Express + SQLite no projeto separado `ibge-backend`

## Executar localmente

Requisitos: Node.js 22 ou superior, npm e Expo Go em um dispositivo Android/iOS ou um emulador.

1. Inicie o backend seguindo as instruções do README no repositório `ibge-backend`.
2. Copie `.env.example` para `.env` e ajuste `EXPO_PUBLIC_API_URL`:
   - Expo Go em um celular: use o IP local do computador, por exemplo `http://192.168.0.10:3333`.
   - Emulador Android: normalmente `http://10.0.2.2:3333`.
   - Emulador iOS ou web local: normalmente `http://localhost:3333`.
3. Execute:

   ```sh
   npm install
   npx expo start
   ```

4. Abra o app pelo QR code no Expo Go ou pressione `a`/`i` para iniciar um emulador. Na web, pressione `w` ou execute `npm run web`.

O dispositivo e o computador devem estar na mesma rede quando o app usar o IP local. Se alterar `.env`, reinicie o Expo com `npx expo start --clear`.

## Fluxo

1. Toque em **Iniciar rastreamento** e permita o acesso à localização.
2. No Android/iOS, o app usa a geocodificação reversa do dispositivo para identificar o município. Na web, permita o acesso à localização e escolha manualmente o estado e o município, consultados na API do IBGE.
3. O município identificado, a UF e o código IBGE aparecem na tela. As coordenadas não são exibidas.
4. Toque em **Salvar no histórico** para persistir o município identificado junto com a posição usada para identificá-lo.
5. **Histórico** lista os registros recuperados pela rota GET do backend.

O rastreamento começa somente após ação explícita, funciona em primeiro plano e é interrompido ao abrir o histórico ou sair da tela. A identificação automática usa a geocodificação reversa nativa do Expo no Android/iOS; na web, o município é selecionado manualmente porque a implementação web do Expo não oferece geocodificação reversa. As coordenadas são enviadas ao backend somente ao salvar e não aparecem no histórico. Mantenha o backend em ambiente confiável e não publique dados reais de localização.

## Estrutura

```text
App.tsx
src/
  screens/HistoryScreen.tsx
  screens/MunicipalitiesScreen.tsx
  services/backend.ts
  services/ibge.ts
  types.ts
```
