# Julias Gym – Krafttraining für Beine, Po und Rücken (PWA)

Offline-fähige Web-App für drei Trainingstage pro Woche. Alles läuft lokal im Browser:
kein Backend, kein Login, keine API-Keys, keine Kosten. Es gehen keine Daten ins Internet
(Ausnahme: YouTube-Links, die du selbst antippst).

## Funktionen

- **Heute**: Woche x von 12, Block und Ziel-RIR, Button „Heute trainieren“ (nächste fällige Einheit, Reihenfolge Tag 1 → 2 → 3)
- **Freie Trainingstage**: Wochenansicht Mo–So, pro Tag Tag 1, Tag 2, Tag 3 oder Pause, jede Woche einzeln änderbar.
  Standardwoche: Mo Tag 1, Di Tag 2, Mi Pause, Do Tag 3, Fr–So Pause. Vorlage „2-Tage-Woche“: Mo Tag 1 + Bankdrücken 3x6-8 und Latzug 3x8-10, Do Tag 3 + Kabelrudern 3x10 und KH-Schulterdrücken 3x8-10
- **Training**: Gewicht, Wiederholungen und RIR pro Satz, Vorschläge mit Begründung („Letztes Mal 4x8 @ RIR 2 → +2,5 kg“), Pausentimer mit Ton und Vibration, Aufwärm-Checkliste, Beschwerden-Feld, Notizen
- **Ausweichübungen** für jede Planübung (Button „Ausweichen“, nur heute oder dauerhaft). Sätze und Wiederholungen werden übernommen, jede Variante hat einen eigenen Verlauf
- **Verlauf** mit Diagrammen (Gewicht, geschätztes 1RM nach Epley, Volumen)
- **Körpergewicht** mit Wochenschnitt und frei einstellbarem Ziel
- **Übungsbibliothek** mit 880+ Übungen, Demo-Bildern, deutschen Anleitungen für die Planübungen, Suche und Filter, eigene Videos
- **Scheibenrechner**: Bei Langhantel-Übungen zeigt das Scheiben-Symbol neben dem Gewicht, welche Scheiben pro Seite aufgelegt werden (Grafik und Text). Stangengewicht (10/15/20 kg) und verfügbare Scheiben sind einstellbar, nicht exakt mögliche Gewichte zeigen das nächstmögliche
- **Aufwärmsätze automatisch** für Hip Thrust, Kniebeuge, Rumänisches Kreuzheben und Bankdrücken (40 % × 8, 60 % × 5, 80 % × 2, auf 2,5 kg gerundet, mindestens Stange). Sie zählen nicht für Progression, Volumen, Bestleistungen und Muskel-Übersicht und sind pro Übung abschaltbar
- **Protein-Zähler** mit Tagesziel (Standard 105 g, optional kcal), Schnell-Favoriten, freier Eingabe, Fortschrittsring und 7-Tage-Verlauf auf „Heute“. Der 7-Tage-Schnitt steht in „Zusammenfassung kopieren“
- **Bestleistungen**: automatische Erkennung (Gewicht, Wiederholungen bei gleichem Gewicht, geschätztes 1RM) mit kurzer Einblendung nach dem Satz und eigener Liste
- **Muskel-Übersicht**: Körpergrafik vorne/hinten, Sätze pro Muskelgruppe (Hauptmuskel 1, Hilfsmuskel 0,5) mit Richtwerten, diese Woche / letzte Woche / 4-Wochen-Schnitt
- **Wochenziel und Streak**: Ziel = geplante Einheiten der Woche (eine 2-Tage-Woche hat Ziel 2), Streak = Wochen in Folge mit erfülltem Ziel
- **Supersätze** im Plan-Editor: Übungen verbinden, im Training abwechselnd A1, A2, A1, A2 …, Pause erst nach der letzten Übung der Runde
- **Kalender**: Monatsansicht mit farbigen Punkten je Tag (gefüllt = erledigt, hohl = geplant), Tag antippen für Details, Wischen wechselt den Monat
- **Plan-Editor** mit Versionen und Vorlagen, **Auswertung** mit „Zusammenfassung kopieren“, **Backup** (Export/Import als JSON)
- **Ernährungshinweis**: ca. 2.000–2.200 kcal und 100–110 g Protein (bei 160 cm, 56 kg), im Profil anpassbar
- Heller Modus als Standard, Dark Mode per Schalter unter „Mehr“

## Trainingsplan

| Tag | Fokus | Übungen |
|---|---|---|
| 1 | Beine & Po Kraft | Hip Thrust 4x6-8 · Kniebeuge 4x5-6 · Rumänisches Kreuzheben 3x8 · Bulgarian Split Squat 3x8/Seite · Abduktorenmaschine 3x12-15 · Hängendes Knieheben 3x10 |
| 2 | Oberkörper | Bankdrücken 4x6-8 · Latzug 4x8-10 · Kabelrudern 3x10 · KH-Schulterdrücken 3x8-10 · KH-Schrägbankdrücken 3x10 · Face Pulls 3x15 · Kabel-Kickbacks 2x12-15/Seite |
| 3 | Po-Fokus + Oberkörper | Hip Thrust 3x10-12 · Beinpresse 3x10-12 · Beinbeuger 3x10-12 · Ausfallschritte gehend 3x10/Seite · KH-Rudern einarmig 3x10 · Brustpresse 3x10 · Kabel-Kickbacks 3x12-15/Seite · Kabel-Crunch 3x12 |

Aufwärmen vor jeder Einheit: 5 min Cardio, Hüftmobilisation, Glute Bridges 2x15, Monster Walks 2x10, 2 Aufwärmsätze der ersten Übung.

## Periodisierung (12 Wochen, Startdatum einstellbar)

| Woche | Block | Ziel-RIR | Besonderheit |
|---|---|---|---|
| 1–4 | Basis | 2–3 | Plan wie oben |
| 5–8 | Kraft | 1–2 | Hip Thrust (Tag 1), Kniebeuge, Bankdrücken: 4–6 Wdh |
| 9–11 | Kraft II | 1–2 | wie Kraft |
| 12 | Deload | 4 | Sätze halbiert, Gewicht −10 % |

## Progression (Double Progression mit RIR) – `src/logic/progression.ts`

Ausgewertet wird die letzte reguläre Einheit der Übung (Ziel-RIR = Untergrenze des Blocks):

| Bedingung | Vorschlag |
|---|---|
| alle Sätze an der Obergrenze **und** RIR ≥ Ziel+2 | doppelter Gewichtssprung |
| alle Sätze an der Obergrenze **und** RIR ≥ Ziel | + Gewichtssprung, Wiederholungen auf Untergrenze |
| ein Satz unter der Untergrenze **oder** Ø-RIR mehr als 1 unter Ziel | −5 % |
| sonst | gleiches Gewicht, Ziel +1 Wiederholung (bis Obergrenze) |

Bei Blockwechsel wird das Gewicht aus dem geschätzten 1RM neu berechnet. Die Deload-Woche zählt nicht negativ: Die Einheit danach basiert auf der letzten regulären Einheit. Übungen ohne Gewichtssprung (Körpergewicht) steigern nur die Wiederholungen.

## Entwicklung

```bash
npm install
npm run dev        # lokal starten
npm test           # Unit-Tests
npm run typecheck
npm run build      # Produktions-Build nach dist/
```

Stack: React, TypeScript, Vite, Dexie (IndexedDB), Recharts, vite-plugin-pwa. Datenbank-Name `gym-julia` (getrennt von anderen Apps unter derselben Domain). Schema-Änderungen laufen über Dexie-Versionen mit Migration (aktuell Version 2); bestehende Daten bleiben beim Update erhalten.

## Veröffentlichung (GitHub Pages)

Bei jedem Push auf `main` baut `.github/workflows/deploy.yml` die App (inkl. Tests) und veröffentlicht sie auf GitHub Pages.
Einmalig: Repository → Settings → Pages → Source: **GitHub Actions**.

Übungsdatenbank: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense / gemeinfrei).
