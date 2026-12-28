# Installare il foglio del registro

Serve un PC e circa un quarto d'ora. Usa il tuo **account Google personale**: quello della scuola o del lavoro può
vietare questo tipo di pubblicazione, e il foglio resterebbe loro.

I nomi dei pulsanti di Google possono essere un po' diversi da quelli scritti qui.

**Indirizzo dello script e chiave sono segreti:** non mandarli in chat e non metterli in questa cartella, che è pubblica.

## 1. Creare il foglio
Apri `sheets.new` con l'account personale e chiamalo **Registro allevamento**.
Non usare "Condividi": il foglio deve restare privato.

## 2. Incollare lo script
1. Nel foglio: **Estensioni → Apps Script**. Si apre l'editor. Chiama il progetto "Registro allevamento".
2. Nel file `Codice.gs` cancella quello che c'è e incolla tutto il contenuto di `apps-script/Codice.gs`.
3. **Impostazioni progetto** (ingranaggio a sinistra) → accendi **Mostra il file manifest "appsscript.json" nell'editor**.
4. Torna all'editor, apri `appsscript.json`, cancella tutto e incolla il contenuto di `apps-script/appsscript.json`.
5. Salva con Ctrl+S.

## 3. Preparare il foglio
1. Torna al foglio e ricarica la pagina: dopo qualche secondo in alto compare il menu **Registro**.
2. **Registro → Prepara il foglio**. La prima volta Google chiede i permessi.
3. Google avvisa che l'app non è verificata: è normale, l'hai installata tu. Apri **Avanzate** e continua verso "Registro allevamento".
4. Se dopo i permessi non succede niente, scegli di nuovo **Registro → Prepara il foglio**.

Permessi chiesti, i più stretti possibile:

| Permesso | A che cosa serve |
|---|---|
| Vedere e modificare **questo** foglio di lavoro | leggere e scrivere il registro; gli altri tuoi fogli restano chiusi |
| Vedere e modificare **solo i file di Drive creati da questa app** | la copia settimanale; il resto di Drive resta chiuso |
| Funzionare quando non sei presente | far partire la copia ogni domenica notte |

## 4. Provare il foglio
**Registro → Prova il foglio**, poi **Registro → Fai una copia adesso**. Devono rispondere tutte e due che è andata bene.

## 5. Compilare gli elenchi
Nella scheda **Elenchi** scrivi, una per riga, le tue **specie**; poi mutazioni, diametri (per esempio `2,7`) e il tuo **RNA**.
Senza specie non si possono inserire soggetti. I giorni di speratura, cova e anellatura per ora si possono lasciare vuoti.

## 6. Pubblicare lo script
1. Nell'editor di Apps Script: **Esegui il deployment → Nuovo deployment**, tipo **App web**.
2. Esegui come: **Me**. Chi ha accesso: **Chiunque** (non "Chiunque abbia un account Google").
3. Conferma e copia l'indirizzo che finisce con `/exec`.

"Chiunque" riguarda solo lo script, che senza la chiave non risponde niente. Il foglio resta privato.

## 7. Provare il collegamento
1. Nel foglio: **Registro → Mostra la chiave** e copiala.
2. Apri sul PC il file `strumenti/prova_collegamento.html`, incolla indirizzo e chiave, premi **Prova**.
   Deve finire con "Tutto a posto".

## 8. Collegare la web app
Su ogni telefono: web app → **Allevamento**, incolla indirizzo e chiave, **Collega**.
Per portarli sul telefono usa una nota tua (per esempio Google Keep) e poi cancellala, anche dal cestino.

---

## Dopo

- **Telefono perso:** Registro → Cambia la chiave. Quella vecchia smette subito di funzionare. L'ultima copia già scaricata resta però in quel telefono.
- **Modifiche a mano nel foglio:** si possono fare, ma non cambiare gli ID e non cancellare righe. Dopo, usa Registro → Controlla i dati.
- **Stampare:** Registro → Aggiorna il riepilogo, poi stampa la scheda Riepilogo.
- **Copie:** ogni domenica notte, nella cartella "Copie registro allevamento" di Drive. Restano le ultime 12. Se una copia non riesce, Google ti manda un'email.
- **Script aggiornato:** incolla il nuovo `Codice.gs` e salva, poi **Esegui il deployment → Gestisci deployment → modifica (matita) → Nuova versione**.
  Così l'indirizzo resta lo stesso. Alla fine Registro → Prepara il foglio: non cancella niente.
- **Salvataggio interrotto a metà:** lo script lo completa da solo al salvataggio dopo. La traccia è nella scheda nascosta Operazioni.
