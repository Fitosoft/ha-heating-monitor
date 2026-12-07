# Changelog

## 0.1.2 – 2026-12-07

- Messformular nach LOGON, Kessel/Brenner, Leitungen/Pumpe, BW270, Heizraum, Außen und Heizöl gruppiert; Tag-/Nachtbetrieb direkt bei LOGON.
- Österreichische Zeit automatisch nach Beobachtungsdatum auflösen. Nur bei einer manuell eingegebenen doppelten Herbstuhrzeit nach dem Vorkommen fragen; existierende Zeitstempel bleiben eindeutig.
- SQS3 aus neuer Erfassung entfernt, historische Werte weiterhin anzeigen und korrigieren.
- Unklare Bestätigungscheckboxen durch bewusste Dropdownauswahl ersetzen; letzter bekannter Stand mit Zeitpunkt bleibt unverbindlich.
- Fehlende HA-Anbindung beziehungsweise Heizkörperzuordnung verständlich anzeigen, keine leeren Thermostatlisten anbieten.
- Lokale Startanleitung funktioniert auch ohne npm.

## 0.1.1 – 2026-12-07

- „Bearbeiten“ in allen drei Historien: Werte, ursprünglicher Zeitpunkt und Person sowie Originalbezug automatisch übernehmen; Original bleibt unverändert. Bereits ersetzte Einträge verweisen auf die Korrektur.
- Neue Eingaben mit aktueller Wiener Zeit und angemeldetem HA-Benutzer vorbelegen, auch nach Speichern/Abbrechen/Maskenwechsel.
- Beobachtende Person von vertrauenswürdigem Ingress-Benutzer der Übermittlung trennen; individuelle Messzeiten und ursprüngliche Tankkalibrierung bei Korrekturen erhalten.

## 0.1.0 – 2026-12-05

- Freigegebenes Phase-02-Grundgerüst begonnen: SQLite, drei Erfassungswege, 21 optionale Felder, nachvollziehbare Berechnungen/Korrekturen.
- Lesende HA-Zuordnung und 5-Minuten-Sensorarchiv, Ingress-Zugriffsbeschränkung.
- Native synthetische Tests, Prüfgrenzen und nächste Schritte dokumentiert.
- Noch keine produktive Installation, private Bestandsmigration oder saisonale Prognose.
