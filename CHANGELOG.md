# Versioni della web app

## 1.4.0
- Impostazioni, Ambientale: nuovi allarmi **Luce di notte e luci spente** e **Non scalda**.
- Impostazioni, Luci: **Giornata tipo**, il giorno di riferimento per la luce. Nella pagina Grafici si vede tratteggiato, con la media dei due
  sensori di luce a luci accese e la differenza in percentuale.
- Serve la centralina 2.16.0: con una più vecchia queste voci non si possono cambiare.

## 1.3.0
- Secondo sensore di luce: **LUX ambiente centrale** nella pagina Dati e nel grafico con LED 1 e neon 1. Il primo si chiama
  **LUX Centralina** e sta nella pagina Ambiente. Serve la centralina 2.15.0: con una più vecchia si legge "non disponibile".
- Nei giorni senza il secondo sensore il grafico mostra LUX Centralina, con il suo nome.

## 1.2.0
- La pagina **Allevamento** legge e scrive nel foglio Google: al primo avvio chiede indirizzo dello script e chiave
  ("Ricorda su questo telefono", "Dimentica"). I dati finti restano come prova.
- Lettura completa all'apertura e con "Aggiorna". Senza rete si vede l'ultima copia, con le modifiche disattivate.
- "Salvato" solo dopo la conferma del foglio; "Riprova" manda la stessa richiesta e non scrive due volte.
- Nuova voce **Foglio**: cose da controllare, esportazione CSV e JSON, "Dimentica".

## 1.1.0
- Preparato lo script per tenere il registro dell'allevamento in un foglio Google privato (`apps-script/`), con la guida
  per installarlo. L'app non è ancora collegata: la pagina Allevamento ha sempre dati finti.
- Il diametro dell'anello accetta solo un numero.

## 1.0.0
- Nuova pagina **Allevamento**, aperta dal pulsante in alto: mappa delle gabbie, soggetti con anelli, coppie.
  Per ora ha solo dati finti: le modifiche si perdono uscendo dalla pagina.

Le versioni precedenti sono nella storia di Git.
