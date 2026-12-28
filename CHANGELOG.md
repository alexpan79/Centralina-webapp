# Versioni della web app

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
