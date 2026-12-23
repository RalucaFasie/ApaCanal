# ApaCanal Perișoru – pilot independent v0.5

**Aplicație demonstrativă locală.** Folosește exclusiv date fictive. Descarcă prin **Code → Download ZIP**, extrage arhiva și consultă [instrucțiunile de pornire](CITESTE_MAI_INTAI.txt). Ai nevoie de Node.js 24 LTS.

## Hartă și Excel

Din meniul de administrare importă fișierul Model_Apometre.xlsx, apoi alege „Perișoru · Strada Exemplu” din lista „Situația pe stradă”. Cele două fișe fictive ilustrează poziționarea prin GPS și poziționarea manuală. Fondul stradal se încarcă online de la OpenStreetMap. Datele de lucru rămân pe calculator, iar cererile de imagini indică furnizorului zona vizualizată.

- Registrul acceptă și șablonul v0.4. Coloanele opționale Gospodarie, Bransament și Contract primesc identificatori. Fiecare cod este numărat o singură dată în selecție. Lipsurile sunt afișate separat. La reimport, un câmp opțional gol păstrează codul anterior.
- Pentru un tronson selectează satul, alege serviciul, marchează punctele și scrie numele străzii ca în registru. Asocierea folosește satul și strada. Traseele sunt orientative.
- Consumul însumează diferențele de index din citirile validate. Gradul de încasare este suma plătită împărțită la suma facturată, exprimată procentual. Sunt folosite adresele actuale pentru întreaga perioadă. Datele financiare sunt ascunse personalului tehnic.
- Registrul se salvează în SQLite. Testează într-un dosar separat. Nu încărca în Git baze de date, date reale, parole sau copii de siguranță.
- Resurse locale incluse în proiect: Leaflet, read-excel-file 5.8.8 și licențele aferente. Aplicația necesită serverul local Node.js și nu rulează pe GitHub Pages.


**Mediu de test, fără date reale.** Versiunea independentă a interfeței manageriale deja dezvoltate pentru Perișoru. Pachetul nu include date ale utilizatorilor Site, parole predefinite, secrete, domeniu sau server contractat. Nu este un sistem contabil, nu emite documente fiscale și nu certifică apa potabilă.

## Instalare și pornire
- Necesită Node.js 24 LTS. Nu este necesar npm install: pilotul folosește numai modulele standard Node.
- Extrage ZIP complet și urmează CITESTE_MAI_INTAI.txt.
- Din terminal în directorul extras: `node admin.mjs setup admin_demo` (creează primul administrator numai dacă nu există), apoi `node server.mjs`.
- Acces: http://127.0.0.1:8080. Oprire: Ctrl+C. Port alternativ prin variabila APACANAL_PORT.
- Conturile nu necesită ChatGPT. Numele de utilizator nu diferențiază literele mari/mici. Parola aleatorie apare numai la creare/resetare. Nicio parolă din conversație nu este folosită.
- Baza persistentă implicită: data/apacanal.sqlite. Nu muta fișierul în timp ce serverul rulează; nu șterge datele sau fișierele WAL. APACANAL_DB permite schimbarea locației. Restricționează permisiunile dosarului sistemului de operare; nu sincroniza baza în servicii personale.

## Funcții
Panou de control, registru abonați, indexuri și fotografii, validare separată, calcule și încasări simulate, intervenții, stocuri, monitorizarea calității (stare declarată), sarcini, costuri, buget anual managerial, exporturi, configurare, audit și conformare.
Bugetul nou urmărește planul anual pe șase categorii și compară cu costurile introduse pentru anul selectat. Exemplu: plan 1.000 lei la energie și costuri de 300 lei = diferență 700 lei și grad de utilizare 30%. Nu este registrul angajamentelor bugetare sau al creditelor disponibile legal.
Portalul cetățenilor este o simulare disponibilă administratorului, nu un serviciu pentru public.

## Administrare conturi
Utilitarul se rulează de responsabilul IT pe calculator, numai după autorizare. Parolele generate se predau titularului prin canal securizat.
```sh
node admin.mjs list
node admin.mjs create tehnic_demo technical
node admin.mjs create financiar_demo finance
node admin.mjs create auditor_demo auditor
node admin.mjs reset-password admin_demo
node admin.mjs revoke tehnic_demo
node admin.mjs auth-log
```
Rolurile admin, technical, finance și auditor sunt aplicate pe server. Rolurile nu se modifică din browser în această versiune. Resetarea parolelor și revocarea unui cont invalidează sesiunile. Administratorul tehnic are acces de sistem la baza locală.

## Backup și restaurare
Baza SQLite conține registre, audit, fotografii, instantanee și conturi. Copia integrală conține inclusiv hashuirea parolelor și sesiuni; trebuie stocată criptat, cu acces limitat și în afara calculatorului principal. Exportul JSON din interfață este doar orientativ.
```sh
node admin.mjs backup copii/pilot-2027-01-15.sqlite
node admin.mjs restore copii/pilot-2027-01-15.sqlite copii/restaurat-test.sqlite
```
Restaurare numai într-un fișier nou, fără înlocuirea bazei active. Sesiunile sunt șterse în copia restaurată. Pentru test manual, oprește serverul, setează APACANAL_DB la copia restaurată și pornește serverul. După test revino la baza principală. Automatizarea copiilor, criptarea și stocarea independentă rămân de configurat pentru producție.

## Verificare
`npm test`: test de integrare HTTP pe baze temporare, configurate cu date fictive. Verifică autentificarea, rolurile, refuzul antetelor de identitate falsificate, originea cererii, limitarea încercărilor de autentificare, circuitul index–foto–validare–calcul–plată, bugetul, editările concurente, persistența după repornire, integritatea copiei complete, revocarea sesiunii, randarea secțiunilor prin simulare DOM. Testele NU constituie audit extern sau test de penetrare. Interfața Windows și browserul real nu au fost verificate pe un dispozitiv Windows.

## Arhitectura și decizii tehnice
- Frontend HTML/CSS/JavaScript reutilizat din pilotul v2.
- Server HTTP Node.js cu reguli de acces, verificarea originii, sesiuni expirabile 8h și parole scrypt cu N=2^17, r=8, p=1 și sare aleatorie. Cookie HttpOnly și SameSite=Strict; HTTP este permis DOAR pe loopback pentru acest test, fără expunere la rețea.
- SQLite pentru test local fără instalarea unui motor separat; nu PostgreSQL. Fișierele sunt BLOB în aceeași bază. Modelul registrelor provine din pilotul anterior; nu este normalizat complet.
- Nu există MFA, criptare la nivel de bază, flux de recuperare self-service sau monitorizare externă. Parolele au hash, nu sunt stocate în clar. Referință tehnică: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Pentru producție: migrare controlată către PostgreSQL, model relațional cu constrângeri, generarea și testarea scripturilor de migrare, HTTPS, MFA, protecție la abuz, log de securitate separat, monitorizare, sistem de copii automate criptate și test de restaurare, acces pe criteriul necesității, limitarea registrului cetățenilor la contul propriu, accesibilitate, test de încărcare și audit extern. Pilotul nu trebuie expus la internet prin port forwarding.

## Condiții de lansare oficială
Înainte de date reale: documentație și aprobare instituțională, roluri și responsabilități clar stabilite, DPO/analiza GDPR (inclusiv temei, date necesare, informare, retenție, furnizor, DPIA după caz), analiză obligații de securitate sectoriale, verificare fluxuri și tarife pe documentele aprobate, validare de contabilitate și juridic, integrarea cu sistemul fiscal/financiar existent. Nu înlocuiește evidența contabilă, registrele obligatorii sau autorizările.
Sistemul oficial trebuie să ruleze sub controlul instituției, într-un mediu aprobat, cu suport și mentenanță desemnate.
