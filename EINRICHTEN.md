# Freunde, Google und KI einschalten

Die App läuft ohne das alles. Trainieren, Timer, Pläne, Fortschritt und Import brauchen kein Konto.
Für Crew, Duelle mit Freunden und den KI-Coach **in** der App machst du einmal diese drei Schritte am Computer.

## 1. Gemeinsamer Server (kostenlos, etwa 10 Minuten)

1. Auf https://supabase.com anmelden und „New project“ drücken. Region: Frankfurt. Das Datenbank-Passwort in deinem Passwort-Manager speichern.
2. Links **SQL Editor** öffnen. Den ganzen Inhalt von `supabase/migrations/0001_gymro.sql` einfügen und **Run** drücken.
3. Unter **Authentication → URL Configuration → Redirect URLs** eintragen: `gymro://login`
4. Unter **Project Settings → API Keys** den **publishable** Schlüssel (oder „anon public“) kopieren, dazu die Projekt-Adresse `https://….supabase.co`.
5. In der App: **Einstellungen → Server verbinden**, beides einfügen, speichern.

Den **secret**- oder **service_role**-Schlüssel nie in die App oder ins Git. Die App lehnt ihn ab.

Damit deine Freunde nichts eintippen müssen, kommen Adresse und öffentlicher Schlüssel in `src/config.ts`. Danach wird die APK einmal neu gebaut.

## 2. Mit Google anmelden (kostenlos)

1. Auf https://console.cloud.google.com ein Projekt anlegen.
2. **Google Auth Platform** einrichten: App-Name Gymro, „External“, danach auf „In production“ stellen.
3. **Clients → Create client → Web application**. Bei „Authorized redirect URIs“ die Adresse eintragen, die Supabase unter **Authentication → Sign In / Providers → Google** anzeigt (`https://….supabase.co/auth/v1/callback`).
4. Client-ID und Client-Secret dort bei Supabase eintragen und Google einschalten.

Ohne Google geht auch E-Mail und Passwort.

## 3. KI-Coach in der App (kostet Geld nach Verbrauch)

1. Auf https://platform.claude.com ein Konto anlegen, Guthaben laden und einen API-Schlüssel erstellen. Dort ein Monatslimit setzen.
2. Bei Supabase unter **Edge Functions → Secrets** anlegen: Name `ANTHROPIC_API_KEY`, Wert dein Schlüssel.
3. **Edge Functions → Deploy a new function → Via Editor**, Name `coach`, Inhalt von `supabase/functions/coach/index.ts` einfügen, deployen. „Verify JWT“ ausschalten, die Funktion prüft die Anmeldung selbst.
4. In der App unter **Einstellungen → KI-Coach** einschalten.

Jeder hat 20 Fragen am Tag. Ändern: Secret `AI_DAILY_LIMIT`.

Ohne diesen Schritt schickt der Coach deine Frage samt Trainingswerten über „Teilen“ an die Claude- oder ChatGPT-App auf dem Handy. Das kostet nichts extra.
