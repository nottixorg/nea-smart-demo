// Testi della demo, come li ha restituiti il redattore (tre giri). Non si ritoccano: se cambiano, ripassano dal redattore.
window.T = {
  "ribbon": "Versione demo · dati di esempio",
  "ribbonCorto": "Versione demo",
  "introTitolo": "Versione demo della web app NEA Smart",
  "intro": [
    "Questa è la versione demo di una web app che gestisce un impianto di riscaldamento e raffrescamento radiante REHAU NEA Smart 2.0, con la pompa di calore e la ventilazione REHAU. La demo mostra le schermate e il funzionamento della web app reale: zone, programmazione oraria, pompa di calore, ventilazione, consumi, costi e previsioni.",
    "La casa, le stanze e tutti i valori sono inventati. La demo non è collegata ad alcun impianto, quindi i comandi cambiano soltanto lo stato simulato in questo browser.",
    "La web app reale comunica con la Base NEA Smart 2.0 attraverso il gateway KNX e l'access point della Base, e legge e comanda via Modbus la pompa di calore e la ventilazione REHAU. La schermata «Integrazione» descrive questi collegamenti nel dettaglio tecnico.",
    "La web app non è un prodotto REHAU e REHAU non la certifica."
  ],
  "introOk": "Entra nella demo",
  "introTec": "Come si integra",
  "integrTitolo": "Come si integra con la NEA Smart 2.0",
  "integrLead": "La Base NEA Smart 2.0 continua a regolare le stanze. La web app reale la legge e la comanda attraverso due canali locali, il gateway KNX e l'access point della Base, e comunica direttamente via Modbus con la pompa di calore, con la ventilazione e con il contatore di energia. Aggiunge inoltre la programmazione oraria, le automazioni, i consumi e le previsioni, che conserva sul piccolo server in casa.",
  "nodi": {
    "browser": [
      "Telefono o computer",
      "Chi usa l'impianto apre la web app da qualsiasi browser."
    ],
    "server": [
      "Piccolo server in casa",
      "Il server pubblica la web app, conserva il calendario dei programmi e lo storico, e legge e comanda la Base."
    ],
    "knx": [
      "Gateway KNX",
      "Un'interfaccia KNX IP e il gateway NEA KNX formano il canale principale. Il collegamento è cablato e REHAU lo documenta per i sistemi di gestione dell'edificio."
    ],
    "ap": [
      "Access point della Base",
      "La Base apre una propria rete Wi-Fi e offre pagine locali. È il canale complementare e porta i dati che il KNX non porta."
    ],
    "base": [
      "Base NEA Smart 2.0",
      "La Base regola zone, valvole, fancoil e consensi alla pompa di calore."
    ]
  },
  "canaliTitolo": "Cosa passa da ciascun canale",
  "knxLegge": "Per ogni zona: temperatura, setpoint attuale, umidità e livello. Per la casa: stagione, livello della casa, temperatura esterna e segnali di errore, avviso e nota. Per l'impianto: valvola miscelatrice, temperature di mandata e ritorno, pompe.",
  "knxScrive": "Setpoint e livello di ogni zona, stagione e livello della casa.",
  "apLegge": "Velocità e impostazioni dei fancoil, setpoint di ogni livello, registro degli allarmi con i codici, correzioni delle sonde e programma assegnato a ogni zona.",
  "apScrive": "Velocità e impostazioni dei fancoil, correzioni delle sonde.",
  "apNota": "In modalità access point la Base crea una propria rete Wi-Fi e accetta un solo dispositivo alla volta, che in questo caso è il piccolo server. In questa modalità la Base non usa il cloud REHAU, quindi l'app ufficiale REHAU non è disponibile.",
  "progTitolo": "La programmazione oraria la tiene la web app",
  "prog": [
    "I programmi interni della Base usano fasce di 15 minuti con due soli livelli, Normale e Ridotta, e il KNX non permette di leggerli né di modificarli. Per questo la web app tiene il calendario sul piccolo server: all'inizio di ogni fascia scrive sul gateway KNX il setpoint e il livello di ogni zona del gruppo.",
    "In questo modo ogni fascia ha la propria temperatura, un'eccezione di un giorno non tocca il programma settimanale e le fasce possono anticipare il riscaldamento nelle ore di produzione del fotovoltaico.",
    "La Base resta il regolatore. Se il piccolo server si ferma, ogni zona mantiene l'ultimo setpoint ricevuto e la Base continua a regolare; i cambi d'orario riprendono quando il server riparte."
  ],
  "guastoTitolo": "Se un canale non risponde",
  "guasto": "Se l'access point non risponde, zone, setpoint, livelli e programmi continuano a funzionare attraverso il KNX. Restano sospesi soltanto i dati dei fancoil e del registro degli allarmi, finché il collegamento non torna.",
  "serveTitolo": "Cosa serve nell'impianto",
  "serve": [
    "Il gateway NEA KNX (accessorio REHAU codice 13388001001), collegato alla Base e configurato con ETS, il software di configurazione KNX.",
    "Un'interfaccia KNX IP con un collegamento libero.",
    "Un gateway Modbus RS485 collegato alla pompa di calore e le unità di ventilazione REHAU collegate alla rete.",
    "Un contatore di energia con uscita Modbus.",
    "Un piccolo server sempre acceso in casa.",
    "La Base in modalità access point, se la web app deve leggere i fancoil e il registro degli allarmi."
  ],
  "demoTitolo": "In questa demo",
  "demo": [
    "In questa demo un simulatore che gira nel browser prende il posto del piccolo server, della Base, della pompa di calore e della ventilazione, e risponde ai comandi con gli stessi dati che fornisce l'impianto reale. Il registro dei comandi, nella schermata «Impianto», indica per ogni comando il canale che userebbe la web app reale.",
    "La web app non è un prodotto REHAU e REHAU non la certifica: usa i canali che la Base, la pompa di calore e la ventilazione mettono a disposizione."
  ],
  "progAiuto": "Trascina sulla settimana per disegnare una fascia, tocca una fascia per modificarla.",
  "progCanale": "Il calendario lo tiene la web app: all'inizio di ogni fascia scrive setpoint e livello delle zone sul gateway KNX.",
  "soleSpiega": "Con «Anticipa col sole» attivo, il gruppo alza la temperatura nelle ore di sole previste e accumula calore nel pavimento, che lo restituisce la sera.",
  "zonaCanale": "Temperatura, setpoint, livello e umidità arrivano dal gateway KNX. I dati del fancoil arrivano dalle pagine locali della Base, attraverso l'access point.",
  "energiaIntro": "Il programma col sole sposta parte del riscaldamento nelle ore di produzione del fotovoltaico. Il pavimento radiante accumula il calore e lo restituisce la sera. I valori di oggi sono simulati e mettono a confronto questo programma con quello classico.",
  "energiaNota": "L'impianto di esempio ha un fotovoltaico da 4,5 kW, una batteria da 10 kWh e una pompa di calore. La demo valuta l'energia ceduta alla rete 0,10 € per kWh.",
  "comandiSpiega": "Qui compare ogni comando dato nella demo, con il canale che userebbe la web app reale.",
  "simSpiega": "L'orologio della demo scorre di un minuto al secondo, così in pochi minuti mostra come cambiano le temperature e le fasce del programma. Puoi fermarlo o farlo andare in tempo reale.",
  "sideDemo": "Questa è una versione demo della web app reale: i dati sono di esempio e non c'è alcun impianto collegato.",
  "casaDemo": "La casa e i valori sono inventati e i comandi cambiano solo lo stato simulato. La web app reale legge e comanda la Base attraverso il gateway KNX e l'access point, e la pompa di calore e la ventilazione via Modbus.",
  "globaleSpiega": "Il livello della casa vale per tutte le zone. Quando la casa è in Normale, ogni zona segue il proprio livello.",
  "zonaForzata": "La casa è in {livello}. Il livello della zona torna valido quando la casa torna in Normale.",
  "fancoilSpiega": "Velocità massima del fancoil della stanza. La web app reale la legge e la scrive sulle pagine locali della Base, attraverso l'access point.",
  "progNessuna": "Tocca una fascia nella settimana per cambiarne orario e temperatura, oppure trascina su un giorno per disegnarne una nuova.",
  "progEstate": "In raffrescamento ogni fascia usa la temperatura di comfort estiva della zona.",
  "energiaEstate": "Il confronto col sole riguarda il riscaldamento. Per vederlo, riporta la stagione su Riscaldamento nella schermata Impianto.",
  "energiaNessuno": "Nessun gruppo usa «Anticipa col sole». Per vedere la differenza, attivalo su almeno un gruppo nella schermata Programma.",
  "impiantoSub": "La web app controlla di continuo i collegamenti con la Base, la pompa di calore, la ventilazione e il contatore, e segnala quelli che non rispondono.",
  "allarmeEsempio": "L'unità ambiente del Bagno ospiti ha la batteria quasi scarica (esempio).",
  "allarmeNessuno": "Non ci sono avvisi aperti.",
  "logVuoto": "Non hai ancora dato comandi. Cambia un setpoint, un livello o il programma: qui comparirà il canale che userebbe la web app reale.",
  "toastEstate": "La demo passa a una giornata estiva di esempio.",
  "toastInverno": "La demo torna a una giornata invernale di esempio.",
  "toastComando": "Comando simulato. Nella web app reale passerebbe da:",
  "toastReset": "La demo ha ripristinato i dati di esempio.",
  "allarmiSpiega": "Il KNX segnala che c'è un avviso; il testo e il codice arrivano dal registro degli allarmi della Base, attraverso l'access point.",
  "nodiModbus": [
    "Modbus TCP",
    "La web app si collega direttamente in rete alla pompa di calore REHAU, attraverso un gateway RS485, alle due unità di ventilazione REHAU e al contatore di energia."
  ],
  "nodiMacchine": [
    "Pompa di calore, ventilazione, contatore",
    "La pompa di calore produce l'acqua per l'impianto radiante, la ventilazione ricambia l'aria e il contatore misura i consumi."
  ],
  "modbusLegge": "Dalla pompa di calore la web app legge stato, temperature dell'acqua in ingresso e in uscita, portata, temperatura esterna, potenza assorbita, pressioni e temperature del circuito frigorifero, velocità di compressore, ventola e circolatore, ore di funzionamento, sbrinamento e allarmi. Dalla ventilazione legge velocità, portate, le quattro temperature dell'aria, pressioni dei canali, bypass e stato dei filtri. Dal contatore legge potenza, energia, tensione e frequenza.",
  "modbusScrive": "La web app comanda velocità e modalità della ventilazione. Sulla pompa di calore scrive solo un elenco chiuso di parametri, con conferma e rilettura.",
  "modbusNota": "Il gateway Modbus della pompa di calore rimanda le risposte a tutti i client collegati: la web app riconosce le proprie dal numero di transazione di ogni richiesta.",
  "sicuriTitolo": "Scritture controllate",
  "sicuri": [
    "Ogni scrittura verso la pompa di calore passa da un elenco chiuso di parametri, richiede una conferma esplicita e si chiude con la rilettura del registro. Se il valore riletto è diverso, la web app lo segnala e non lo considera scritto.",
    "La web app conosce il valore di fabbrica di ogni parametro dell'elenco, mostra quali sono stati cambiati e indica quale valore rimettere."
  ],
  "autoTitolo": "Automazioni",
  "auto": [
    "Fancoil secondo la domanda. Quando una zona ha raggiunto la temperatura, la web app ne abbassa il livello e il fancoil rallenta; quando la zona torna a chiedere, la web app lo rialza.",
    "Clima a casa vuota. Dalla posizione dei telefoni la web app capisce quando la casa resta vuota e, dopo 30 minuti, porta le zone in Ridotta. Quando qualcuno si avvicina a casa, riporta le zone al livello che avevano.",
    "Ventilazione. La web app regola la velocità su umidità, docce e numero di persone in casa. Quando l'umidità di un bagno sale di colpo, porta la ventilazione al 70% per 20 minuti; quando la casa è vuota, la ferma.",
    "Anticondensa. In raffrescamento la web app calcola il punto di rugiada di ogni stanza e mostra la temperatura minima dell'acqua di mandata, pari al punto di rugiada più alto della casa più mezzo grado.",
    "Finestre. La web app confronta l'acqua contenuta nell'aria di casa e in quella esterna, considera la temperatura e la pioggia prevista, e consiglia se aprire o tenere chiuso.",
    "Efficienza della pompa di calore. La web app calcola la temperatura dell'acqua dalla temperatura esterna e dalle zone che chiedono calore, e raggruppa le richieste per evitare accensioni brevi.",
    "Avvisi. La web app invia sul telefono un avviso per gli errori della Base, gli allarmi della pompa di calore e i canali che non rispondono."
  ],
  "prevTitolo": "Previsione",
  "prevIntro": "La web app combina le previsioni meteo dei prossimi giorni con il comportamento della casa e con la produzione attesa del fotovoltaico, e stima giorno per giorno quanto lavorerà la pompa di calore e quanto costerà l'energia.",
  "prevNota": "In questa demo le previsioni meteo e le stime sono simulate.",
  "pdcIntro": "La web app legge la pompa di calore REHAU direttamente via Modbus e ne mostra il funzionamento completo, compreso il circuito frigorifero.",
  "pdcCanale": "Tutti i valori arrivano via Modbus TCP dal gateway RS485 collegato alla pompa di calore. Potenza resa e COP sono stime della web app, calcolate dalla portata e dal salto termico dell'acqua.",
  "pdcParamSpiega": "Questi parametri non compaiono nella tabella Modbus pubblicata dal costruttore: abbiamo ricavato i loro indirizzi direttamente sulla macchina. La web app li scrive solo dopo una conferma e li rilegge subito dopo.",
  "pdcAllarmiNessuno": "Nessun allarme attivo.",
  "pdcAllarmeStorico": "Bassa pressione, rientrato da solo dopo 2 minuti (esempio).",
  "anticondensaCaldo": "In riscaldamento il limite anticondensa non serve, perché l'acqua è più calda dell'aria delle stanze.",
  "anticondensaFreddo": "In raffrescamento l'acqua di mandata non può scendere sotto il punto di rugiada più alto della casa più mezzo grado, altrimenti il pavimento condensa. La stanza più umida decide quindi la temperatura dell'acqua per tutte.",
  "vmcIntro": "Le due unità di ventilazione REHAU recuperano il calore dell'aria che esce e lo cedono all'aria che entra. La web app le legge e le comanda via Modbus TCP.",
  "vmcUmid": "La ventilazione asciuga la casa solo se l'aria esterna contiene meno acqua di quella interna, misurata in grammi per chilo d'aria e non come umidità relativa. La web app confronta i due valori prima di alzare la velocità per deumidificare.",
  "vmcDoccia": "Quando l'umidità di un bagno sale di colpo, la web app porta la ventilazione al 70% per 20 minuti.",
  "presenzaSpiega": "Dopo 30 minuti di casa vuota la web app porta in Ridotta le zone che erano in Normale o seguivano il programma orario, e spegne la ventilazione. Quando qualcuno si avvicina a casa, riporta le zone al livello che avevano.",
  "energiaOraIntro": "Questa schermata mostra consumi, produzione e costi di oggi. I dati del contatore generale arrivano via Modbus; in questa demo il fotovoltaico e la batteria sono di esempio.",
  "prezzoSpiega": "La web app calcola il costo con il prezzo dell'energia impostato qui.",
  "pdcScriviSpiega": "La web app scrive il valore nel registro della pompa di calore e lo rilegge subito dopo. In questa demo la scrittura è simulata.",
  "vmcCanale": "Velocità, portate, temperature, pressioni, bypass e filtri arrivano via Modbus TCP dalle due unità di ventilazione.",
  "toastDocciaOk": "L'umidità del Bagno sale ed entro un minuto la ventilazione passa al 70%.",
  "toastDoccia": "L'umidità del Bagno sale, ma la ventilazione non è in Auto o l'automazione è spenta.",
  "autoIntro": "Sopra la regolazione della Base NEA Smart 2.0 la web app aggiunge algoritmi propri. Decide il clima in base alla posizione della famiglia, consiglia quando aprire le finestre, regola la ventilazione su umidità, docce e persone in casa, e fa lavorare la pompa di calore con l'acqua più fredda possibile.",
  "presIntro": "La web app legge la posizione dei telefoni della famiglia. Conta da quanto tempo la casa è vuota, misura la distanza di ciascuno e capisce se qualcuno si sta avvicinando. Da queste tre informazioni sceglie il livello delle zone.",
  "regole": [
    "Se la casa è vuota da meno di 30 minuti, la web app non cambia nulla.",
    "Se qualcuno sta tornando, le zone tornano in Normale, così la casa è in temperatura al suo arrivo. La web app considera che una persona stia tornando quando è a meno di 20 km (100 km se si era spinta oltre i 100), si è avvicinata in due letture di fila e ha percorso almeno 1 km verso casa.",
    "Se tutti sono entro 5 km da meno di 3 ore, le zone restano come all'uscita.",
    "Se da 24 ore tutti sono oltre 100 km, lo Standby è consentito e la stanza più fredda è sopra 16 °C, le zone passano in Standby. Quando la stanza più fredda scende a 16 °C, le zone tornano in Ridotta.",
    "In tutti gli altri casi le zone passano in Ridotta."
  ],
  "regoleEstate": "In raffrescamento vale una sola regola: dopo 30 minuti di casa vuota le zone passano in Ridotta.",
  "vmcFormIntro": "La web app sceglie come velocità il valore più alto fra tre richieste: una velocità di base che dipende dal momento della giornata, più una quota per ogni persona in casa; la deumidificazione, quando l'aria esterna è più secca; la spinta dopo una doccia. Prima di questo calcolo la web app controlla se la casa è vuota e, in quel caso, ferma la ventilazione.",
  "fanIntro": "Il bus KNX non porta il termostato dei fancoil, e la web app ne svolge la funzione. Quando una zona è in temperatura, ne abbassa il livello e il fancoil rallenta; quando la zona torna a chiedere, lo rialza.",
  "fanSpento": "Questa automazione è spenta: i fancoil seguono soltanto le impostazioni della Base.",
  "finIntro": "La web app confronta l'aria di casa con quella esterna in grammi d'acqua per chilo d'aria, considera la temperatura e la pioggia prevista, e indica se conviene aprire.",
  "effIntro": "La pompa di calore rende di più quando produce acqua meno calda. Per questo la web app calcola la temperatura dell'acqua dalla temperatura esterna e dal numero di zone che chiedono calore, invece di tenerla a un valore fisso. Raggruppa inoltre le richieste, per evitare accensioni brevi.",
  "effEstate": "In raffrescamento la temperatura dell'acqua dipende dal limite anticondensa, che si trova nella schermata «Pompa di calore».",
  "suggIntro": "La web app osserva la casa e propone interventi, ma non cambia nulla da sola.",
  "autoCanale": "Le automazioni girano su un piccolo server installato in casa e usano gli stessi canali dei comandi: il gateway KNX per le zone, l'access point per i fancoil, il Modbus per la pompa di calore e la ventilazione.",
  "toastSkip": "La simulazione della demo è avanzata di 6 ore.",
  "ottTitolo": "Cosa aggiunge la web app alla Base NEA Smart 2.0",
  "ott": "La Base NEA Smart 2.0 regola bene ogni stanza, ma da sola non conosce la posizione della famiglia, il meteo e il fotovoltaico, e non gestisce pompa di calore e ventilazione come un sistema unico. La web app mette insieme questi dati e li usa negli algoritmi della schermata «Automazioni»: il clima a casa vuota deciso dalla distanza, il consiglio sulle finestre, la ventilazione che segue umidità, docce e persone, l'acqua della pompa di calore calcolata dalla temperatura esterna e il programma che segue il sole."
};
