# Julekalender

En enkel digital julekalender for skolen. Elever kan åpne dagens luke, lese innhold og sende inn et svar. En administrator legger inn luketekst og spørsmål, vurderer svar og trekker vinnere.

## Funksjoner

- Viser 24 luker. En luke kan ikke åpnes før datoen som er lagret for den.
- Lar deltakere registrere seg med AFK-e-post og passord.
- Viser tekst, bilde og lenke til video i en luke.
- Lar innloggede elever sende inn navn og svar. E-post hentes fra brukerkontoen.
- Lagrer luker og svar i MongoDB.
- Lar administratoren legge inn innhold, vurdere svar og trekke en tilfeldig vinner blant riktige svar.
- Viser vinnerens navn på kalenderen.

## Teknologier

Node.js, Express, EJS, MongoDB, Mongoose, HTML og CSS. Argon2 hasher passord, og JWT holder brukeren innlogget.

## Slik henger koden sammen

- `app.js` starter Express, viser sider og håndterer skjemaene.
- `models/door.js` beskriver hvordan en luke lagres i MongoDB.
- `models/answer.js` beskriver hvordan et elevsvar lagres.
- `models/user.js` beskriver brukere, passordhash og rolle.
- `views/` inneholder sidene brukeren og administratoren ser.
- `public/css/style.css` bestemmer hvordan sidene ser ut.
- `.env` inneholder innstillinger og passord som ikke skal deles.

Enkelt forklart: nettleseren sender en forespørsel til `app.js`. Appen henter eller lagrer data i MongoDB, og viser deretter en EJS-side med resultatet.

## Installer og start lokalt

Installer Node.js og MongoDB. Klon prosjektet, og kjør:

```bash
npm install
```

Lag en `.env`-fil ut fra eksempelfilen:

```bash
cp .env.example .env
```

På Windows kan du kopiere filen med:

```powershell
Copy-Item .env.example .env
```

Åpne `.env`, velg en lang og hemmelig `SECRET_JWT`, og la `MONGODB_URI` peke til databasen din. Ikke legg `.env` i GitHub.

Start appen:

```bash
npm start
```

Åpne `http://localhost:4000`. De 24 lukene opprettes automatisk første gang appen kobler seg til en tom database. Brukere registrerer seg på `/register-user` og logger inn på `/login`.

## Innstillinger

| Variabel | Hva den gjør |
| --- | --- |
| `PORT` | Porten nettsiden kjører på, vanligvis `4000`. |
| `MONGODB_URI` | Adressen til MongoDB-databasen. |
| `SECRET_JWT` | Hemmelig nøkkel som signerer innloggingstoken. |
| `CALENDAR_YEAR` | Året lukene skal åpnes. |
| `NODE_ENV` | Bruk `production` på serveren for sikre informasjonskapsler over HTTPS. |

## Databasen

Appen bruker tre samlinger:

- `users`: e-post, hashet passord og rolle (`user` eller `admin`).
- `doors`: nummer, tittel, åpningsdato, tekst, spørsmål, bilde-/videolenke og vinner.
- `answers`: lukenummer, navn, e-post, svar, vurdering og tidspunkt.

## Brukerveiledning

**Elev:** Registrer deg med AFK-e-post, logg inn, velg en ulåst luke, og send inn svaret ditt.

**Administrator:** Registrer først en vanlig bruker. I MongoDB Compass åpner du `users`, finner brukeren og endrer `role` fra `user` til `admin`. Logg deretter inn på `/login` og åpne `/admin`.

Passord lagres som en Argon2-hash. Appen lagrer ikke passordet som vanlig tekst.

**Feilsøking:** Hvis siden ikke starter, sjekk at MongoDB kjører og at `MONGODB_URI` er riktig. Hvis innlogging ikke virker, registrer brukeren på nytt med riktig e-post og passord. En framtidig luke åpnes på datoen som vises i administrasjonen.

## Enkel utrulling på Linux med PM2

Installer Node.js, npm, Git og PM2 på serveren. Klon prosjektet, kjør `npm install`, opprett `.env` med sikre verdier og sørg for at MongoDB er tilgjengelig. Start appen med:

```bash
pm2 start app.js --name julekalender
pm2 save
pm2 startup
```

Bruk SSH-nøkler, egne Linux-brukere med minst mulige rettigheter, HTTPS og en MongoDB-bruker som bare har tilgang til prosjektets database. Ikke legg passord eller private nøkler i GitHub.

## Videre arbeid

Aktuelle forbedringer er e-postbekreftelse, søk og filtrering av svar og opplasting av bilder i stedet for eksterne lenker.
