# Changelog

## 0.2.0 – 2026-12-07

- CSV-Download je Maske mit allen Originalen und Korrekturen, Zeitpräzision und Formelschutz.
- Privater CSV-Import mit überprüfbarer Vorschau, Fingerabdruckbestätigung, historischer Tankkalibrierung, Transaktion, Sicherung und Dublettenschutz.
- Originalspalten und Bemerkungen erhalten; unklare Anzeigen nicht als sichere Messwerte übernehmen. Reine Datumsangaben ohne erfundene Uhrzeit anzeigen und korrigieren.
- Frostschutz nur noch mit Schneeflocke beschriften.

## 0.1.5 – 2026-12-07

- Standardskala analoger Thermostate um 0, getrennten Frostschutz und Viertelmarken zwischen 1 und 5 ergänzen; auch in der Demo. Keine Viertelwerte zwischen 0/Frostschutz/1.
- Viertelwerte mit Dezimalkomma auswählen, speichern und bearbeiten; bestehende Historie unverändert erhalten. Keine Umrechnung in Temperaturen oder HA-Schreibbefehle.
- Gruppenüberschriften im Messformular innerhalb der Karten über den Feldern anzeigen; zugängliche Gruppenbezeichnungen beibehalten.

## 0.1.4 – 2026-12-07

- Technische Archivbox und Statusbutton aus der normalen Erfassung entfernen; Diagnose nur bei ausdrücklich geöffnetem ?diagnostics=1 unter der Historie.
- Diagnosezweck erklären und Statusabfrage mit sichtbarem Prüfzeitpunkt bestätigen. Keine Sensorabfrage oder Aktivierung dadurch.
- Technische Versionszeile im normalen HA-Modus ausblenden; Demo-/lokale Hinweise erhalten.
- Unterschied zwischen normalem lokalen Start, getrennter Demo und echter HA-Anbindung klar dokumentieren.

## 0.1.3 – 2026-12-07

- Tankkonfiguration vor Eingabe prüfen und verständliche Fehler statt pauschaler Meldung anzeigen.
- Getrennte lokale Demo für alle drei Masken: künstliche Heizkörper/Tank, nur Arbeitsspeicher, keine echten Daten oder HA-Verbindung.
- Laufende Serverversion und sichtbaren Archivstatus ergänzen; veralteten Serverprozess erkennen.
- 5-Minuten-Archiv um labelbasierte Raumklima-/Heizkörperauswahl, Raum-/Geräte-/Geschossmetadaten und zusätzliche Zustandsarten erweitern. Ein get_states je Runde, keine Sensoraktualisierung.
- Fehler/Wiederanlauf, Dublettenschutz pro Slot und explizite Sensoren bei Registry-Ausfall getestet.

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
