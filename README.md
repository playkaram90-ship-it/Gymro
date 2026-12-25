# Gymro

Krafttraining für Android: Sätze mit einem Tipp, Pausen-Timer, nächster Schritt, Rekorde, Crew und Duelle. Expo SDK 58, React Native, Kotlin-Modul für Timer, Widget, Musik und Health Connect.

- `src/core` Rechenlogik ohne Oberfläche, mit Tests
- `src/screens`, `src/ui` Oberfläche
- `modules/gymro-native` Kotlin
- `supabase` Server: Tabellen, Rechte, KI-Funktion
- `tools` baut Übungskatalog, Texte und Symbole
- Server einrichten: [EINRICHTEN.md](EINRICHTEN.md)

```bash
npm ci
npm test
npx expo prebuild -p android && cd android && ./gradlew assembleRelease
```

Zusätzliche Übungen (nur Namen und Muskeln): [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), Unlicense. Symbole: Lucide, ISC. Schrift: Barlow, OFL.
