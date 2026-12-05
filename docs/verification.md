# Prüfstand 2026-12-05

Entwicklungsstand, keine produktive Abnahme.

## Lokale Verhaltenstests

Node 24.22.3 auf Windows. TDD: Tests zuerst mit fehlenden Modulen fehlgeschlagen, anschließend Umsetzung; zusätzlicher Regressionstest zu Korrekturen und getrennten Messzeiten zuerst fachlich fehlgeschlagen und danach bestanden.

12 native Tests bestanden: optionale Teilwerte/echte Null, Bestätigung von Konfiguration, Dubletten, Korrekturhistorie, verschiedene Messzeiten, Feuchte-/Datums-/Wertevalidierung, HA-Zuordnung aus Entity/Device/Area/Label, Thermostatänderungen, generische Tankrechnung, SQLite-Neustart/Kaltkopie, Sensorarchiv je Slot, Quell-/Erfassungszeiten, unbekannte Zustände, HA-Schreibbefehle abweisen, Supervisor-Peer und HTTP/CSRF. Alle Testwerte künstlich.

## Technische Dokumentationsprüfung

Supervisor-WebSocket, Ingress/Benutzerheader und Recorder-REST dokumentiert; Quellen in DOCS.md. Keine zusätzlichen Sensoraktualisierungen. Keine Bestandsdaten im öffentlichen Repo.

## Lokale Browserprüfung

In der lokalen Testinstanz eine künstliche Teilmessung (10 °C, 50 % rF) gespeichert; Erfolgsmeldung, Historie und berechneter Taupunkt 0,04 °C sichtbar. Eingabefelder danach wieder leer. Eigenständige Thermostatmaske ohne HA zeigt fehlende Zuordnung, Tankmaske weist auf fehlende private Konfiguration hin. Tankansicht visuell geprüft. Keine echten Beobachtungen eingegeben. Noch kein Mobilgerät-, Ingress- oder Familien-Abnahmetest.

## Noch offen vor produktiver Installation

- Containerbau/ARM64 und Start/Stop unter HA OS (Docker hier nicht vorhanden).
- Echte Registry-Rechte, Labels/Zuordnungen, nicht administrative Familienkonten und fehlende Benutzerheader über Ingress.
- Visuelle Mobil-/Browserprüfung einschließlich Tastatur, rascher Mehrfacheingabe und Zeitumstellung.
- Reale HA-Sicherung/Restore, längerer Lauf, Ausfall/Wiederanlauf und Speicherbedarf.
- Private Migration, Export, Recorder-Nachholung und vollständige V1-Abnahme.

Mock-/HTTP-Tests sind kein Hardware- oder Ingress-Nachweis.
