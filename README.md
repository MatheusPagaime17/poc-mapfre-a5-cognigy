# POC Mapfre + A5 Solutions

Página estática para GitHub Pages. Hospede os três arquivos na raiz de um site HTTPS; microfone e localização exigem contexto seguro e autorização no navegador. Os widgets são carregados dos releases oficiais Cognigy.

Os endpoints informados são públicos no JavaScript da página, como em qualquer embed; controle acesso e uso na configuração Cognigy. GitHub Pages público não fornece autenticação de acesso.

## xApp por voz

O fluxo envia um output de dados `{"action":"open_xapp","url":"<input.apps.url>"}` após preparar o xApp. A página escuta `newRTCSession` / `newInfo` do widget e abre a URL recebida em iframe. Somente URLs HTTPS de domínios Cognigy/NiCE são aceitas; caso o ambiente use domínio diferente, altere explicitamente a lista em `app.js`. O servidor do xApp precisa permitir o domínio da página em `frame-ancestors` e permitir geolocalização no iframe para a jornada de localização. A confirmação dos formulários continua sendo enviada pelo SDK do xApp diretamente à sessão Cognigy. A tela pode ser reaberta durante a chamada.

Teste uma chamada real, os dois xApps, a confirmação, o compartilhamento de localização, o encerramento e a jornada digital. A disponibilidade depende da configuração dos endpoints e do navegador.

## Anotações

As anotações são armazenadas localmente no navegador e podem ser baixadas em arquivo de texto. Não são enviadas automaticamente. Limpar os dados do navegador pode apagá-las; use o download para preservá-las.
