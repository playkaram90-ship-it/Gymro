# Freunde, Google und KI einschalten

Die App läuft ohne das alles. Trainieren, Timer, Pläne, Fortschritt und Import brauchen kein Konto.
Für Crew, Duelle mit Freunden und den KI-Coach **in** der App machst du einmal diese drei Schritte am Computer.

## 1. Gemeinsamer Server (kostenlos, etwa 10 Minuten)

**Der leichte Weg:** Konto auf https://supabase.com anlegen und in Claude unter **Einstellungen → Connectors** Supabase verbinden. Dann richtet Claude die Schritte unten für dich ein.

**Von Hand:**

1. Auf https://supabase.com anmelden und „New project“ drücken. Region: Frankfurt. Das Datenbank-Passwort in deinem Passwort-Manager speichern.
2. Links **SQL Editor** öffnen. Den ganzen Inhalt von `supabase/migrations/0001_gymro.sql` einfügen und **Run** drücken.
3. Unter **Authentication → URL Configuration → Redirect URLs** eintragen: `gymro://login`
   Dann unter **Authentication → Sign In / Providers → Email** „Confirm email“ ausschalten. Supabase verschickt ohne eigenen Mail-Dienst nur sehr wenige E-Mails, sonst hängen deine Freunde bei der Bestätigung fest.
4. Unter **Project Settings → API Keys** den **publishable** Schlüssel (oder „anon public“) kopieren, dazu die Projekt-Adresse `https://….supabase.co`.
5. In der App: **Einstellungen → Konto → Server verbinden**, beides einfügen, speichern.

Den **secret**- oder **service_role**-Schlüssel nie in die App oder ins Git. Die App lehnt ihn ab.

Damit deine Freunde nichts eintippen müssen, kommen Adresse und öffentlicher Schlüssel in `src/config.ts`. Danach wird die APK einmal neu gebaut.

## 2. Mit Google anmelden (kostenlos)

1. Auf https://console.cloud.google.com ein Projekt anlegen.
2. **Google Auth Platform** einrichten: App-Name Gymro, „External“, danach auf „In production“ stellen.
3. **Clients → Create client → Web application**. Bei „Authorized redirect URIs“ die Adresse eintragen, die Supabase unter **Authentication → Sign In / Providers → Google** anzeigt (`https://….supabase.co/auth/v1/callback`).
4. Client-ID und Client-Secret dort bei Supabase eintragen und Google einschalten.

Ohne Google geht auch E-Mail und Passwort.

## 3. KI verbinden (kostet Geld nach Verbrauch)

Reden mit der App geht auch ohne KI. Mit KI versteht sie auch lange, freie Sätze und beantwortet jede Frage zu deinem Training.

**Nur für dich (5 Minuten, kein Server nötig)**

1. Auf https://platform.claude.com ein Konto anlegen, Guthaben laden und ein Monatslimit setzen.
2. Einen API-Schlüssel erstellen.
3. In der App: **Einstellungen → Reden und KI**, Schlüssel einfügen, **Testen und verbinden**.

Der Schlüssel liegt danach verschlüsselt nur auf deinem Handy. Schick ihn niemandem, auch nicht deinen Freunden.

**Für die ganze Crew (über den Server aus Schritt 1)**

1. Bei Supabase unter **Edge Functions → Secrets** anlegen: Name `ANTHROPIC_API_KEY`, Wert dein Schlüssel.
2. **Edge Functions → Deploy a new function → Via Editor**, Name `coach`. Inhalt von `supabase/functions/coach/index.ts` einfügen. Dann eine zweite Datei `talk.ts` anlegen und den Inhalt von `supabase/functions/coach/talk.ts` einfügen. Deployen. „Verify JWT“ ausschalten, die Funktion prüft die Anmeldung selbst.
3. Jeder schaltet in der App unter **Einstellungen → Reden und KI** „KI vom gemeinsamen Server“ ein.

Jeder hat 60 Nachrichten am Tag. Ändern: Secret `AI_DAILY_LIMIT`.

## Schon mit Version 1.0 eingerichtet?

Dann einmal den Inhalt von `supabase/migrations/0002_bild.sql` im SQL Editor ausführen (für Profilbilder in der Crew).
