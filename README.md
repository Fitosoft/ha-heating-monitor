# Heating Monitor

Frühes Grundgerüst einer lesenden Home-Assistant-App: Heizungsbeobachtungen erfassen, Thermostatänderungen protokollieren und Tankstände berechnen. Keine Heizungssteuerung.

Version 0.1.1 ist ein Entwicklungsstand, noch nicht für die produktive Installation abgenommen.

- Drei getrennte mobile Eingaben, 21 optionale Messfelder, Taupunkt und Spreizung getrennt berechnet.
- SQLite unter `/data/heating.sqlite`, Originale und Korrekturen bleiben erhalten.
- Neue Einträge mit aktueller Wiener Zeit und HA-Benutzer; „Bearbeiten“ übernimmt Werte, ursprünglichen Zeitpunkt, beobachtende Person und Originalbezug automatisch. Abbrechen kehrt zur neuen Erfassung zurück.
- Konfiguration nur nach ausdrücklicher Bestätigung neu protokollieren; Anlagendruck wird nicht vorbelegt.
- Thermostate aus HA-Räumen und markierten Heizkörpern; ausschließlich Änderungshistorie, keine HA-Schreibbefehle.
- Alle fünf Minuten vorhandene ausgewählte HA-Sensorzustände archivieren, ohne Geräteaktualisierung.
- Öffentlicher Code und synthetische Tests; persönliche Konfiguration und Beobachtungen bleiben lokal.

## Entwicklung

Node >=22.13 (integriertes SQLite ohne zusätzliches Flag), Container Node 24. Keine npm-Abhängigkeiten.

```powershell
npm test
$env:HEATING_LOCAL='1'
$env:HEATING_DATA_DIR="$PWD/data"
npm start
```

Lokaler Entwicklungszugang: `http://127.0.0.1:8099`. Entwicklungsmodus bindet ausschließlich Loopback. Ohne diesen Modus akzeptiert der Server nur den HA-Supervisor über Ingress. Kein öffentlicher Host-Port ist konfiguriert.

[Technik und Abnahme](DOCS.md) · [Prüfstand](docs/verification.md) · [Änderungen](CHANGELOG.md)

## Nächste Schritte

Visuelle Mobil-/Familienprüfung, echte HA-Registries und Ingress testen; private einmalige Bestandsmigration mit Vorschau, Bestätigung und Restore; CSV-Export, zugängliche Korrekturhilfe und Dashboard. Recorder-Nachholung separat verifizieren. Direkte iPhone-Kurzbefehle brauchen einen geprüften Authentifizierungsweg; die API wird dafür nicht geöffnet.

Später: Erinnerungen/Alexa mit Ruhezeiten, saisonales Ölmodell, Verbrauchsauswertung, weitere Sensoren und optionale lokale Kameralesung. Keine dieser Ideen ist bereits umgesetzt.
