# IBGE Perto — aplicativo mobile

Aplicativo em React Native com Expo para consultar estados e municípios na API de Localidades do IBGE, escolher um município, obter a localização atual com permissão em primeiro plano e salvar essa associação no backend. A tela de histórico consulta os registros persistidos.

## Por que a API de Localidades do IBGE?

A API fornece nomes e códigos oficiais de estados e municípios brasileiros. Os códigos identificadores permitem relacionar cada localidade à coordenada do dispositivo sem manter uma lista municipal fixa no app. A consulta é pública e não exige chave.

- Estados: `GET https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome`
- Municípios por UF: `GET https://servicodados.ibge.gov.br/api/v1/localidades/estados/{UF}/municipios?orderBy=nome`
- Documentação: [Portal de APIs do IBGE](https://servicodados.ibge.gov.br/api/docs/)

## Tecnologias

- React Native, Expo e TypeScript
- React Navigation (navegação em pilha)
- `expo-location` (localização em primeiro plano, solicitada somente ao salvar)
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

4. Abra o app pelo QR code no Expo Go ou pressione `a`/`i` para iniciar um emulador.

O dispositivo e o computador devem estar na mesma rede quando o app usar o IP local. Se alterar `.env`, reinicie o Expo com `npx expo start --clear`.

## Fluxo

1. A lista de estados e municípios vem diretamente do IBGE.
2. Selecione um município e toque em **Salvar com minha localização**.
3. Depois da autorização, o app obtém uma posição atual e envia coordenadas, UF e código/nome IBGE ao backend.
4. **Histórico** lista os registros recuperados pela rota GET do backend.

O app não mantém rastreamento em segundo plano; a localização é acessada apenas após a ação explícita de salvar. Os registros incluem coordenadas precisas: mantenha o backend em ambiente confiável e não publique dados reais de localização.

## Estrutura

```text
App.tsx
src/
  components/StateSelector.tsx
  screens/HistoryScreen.tsx
  screens/MunicipalitiesScreen.tsx
  services/backend.ts
  services/ibge.ts
  types.ts
```
