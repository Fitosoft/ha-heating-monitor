# Heating Monitor

Frühes Grundgerüst einer lesenden Home-Assistant-App: Heizungsbeobachtungen erfassen, Thermostatänderungen protokollieren und Tankstände berechnen. Keine Heizungssteuerung.

Version 0.2.0 ist ein Entwicklungsstand, noch nicht für die produktive Installation abgenommen.

- Drei getrennte mobile Eingaben, 20 aktive optionale Messfelder nach Ableseort gruppiert, Taupunkt und Spreizung getrennt berechnet. Historische SQS3-Werte bleiben erhalten.
- SQLite unter `/data/heating.sqlite`, Originale und Korrekturen bleiben erhalten.
- Neue Einträge mit aktueller Wiener Zeit und HA-Benutzer; „Bearbeiten“ übernimmt Werte, ursprünglichen Zeitpunkt, beobachtende Person und Originalbezug automatisch. Abbrechen kehrt zur neuen Erfassung zurück.
- Österreichische Sommer-/Winterzeit automatisch, keine normale Zeitzonenauswahl.
- Letzte bekannte Konfiguration mit Zeitpunkt anzeigen; erst bewusste Auswahl erfasst sie neu, ohne zusätzliche Checkboxen. Anlagendruck wird nicht vorbelegt.
- Thermostate aus HA-Räumen und markierten Heizkörpern; ausschließlich Änderungshistorie, keine HA-Schreibbefehle.
- Drehregler mit Standardskala: 0, Frostschutz (*) und 1 bis 5 in Viertelschritten. Dezimalkomma in Auswahl und Historie, keine Umrechnung in Solltemperaturen.
- Alle fünf Minuten freigegebene HA-Zustände in der eigenen SQLite archivieren: Raumklima und Heizkörperhelfer über HA-Labels sowie ausdrücklich ausgewählte Messentitäten. Ohne Geräteaktualisierung, mit Raum-/Quellzeitinformationen. Technischer Archivstatus nur in der optionalen Diagnose.
- Öffentlicher Code und synthetische Tests; persönliche Konfiguration und Beobachtungen bleiben lokal.

## Entwicklung

Node >=22.13 (integriertes SQLite ohne zusätzliches Flag), Container Node 24. Keine npm-Abhängigkeiten.

```powershell
node --test
$env:HEATING_LOCAL='1'
$env:HEATING_DATA_DIR="$PWD/data"
node src/server.mjs
```

Lokaler Entwicklungszugang: `http://127.0.0.1:8099`. Entwicklungsmodus bindet ausschließlich Loopback. Ohne diesen Modus akzeptiert der Server nur den HA-Supervisor über Ingress. Kein öffentlicher Host-Port ist konfiguriert.

Es ist kein npm nötig. Falls Node nicht im Suchpfad liegt, die verwendbare node.exe über ihren vollständigen Pfad aufrufen. Nach Codeänderungen den lokalen Server mit Strg+C stoppen, denselben Startbefehl erneut ausführen und die Seite neu laden. Nicht die index.html über file:// öffnen: Formulare und Speicherung benötigen den Server.

Die lokale Standardinstanz ist noch nicht mit Home Assistant verbunden. Deshalb stehen echte Räume, Heizkörper, gültige Thermostatstellungen und Benutzeridentität erst nach der HA-Anbindung zur Verfügung. Die App zeigt den Grund an und sperrt die Thermostaterfassung statt leerer Auswahllisten.

## CSV und private Migration

Unter der Historie kann jede Maske vollständig als CSV heruntergeladen werden. Die private historische Übernahme bietet zuerst eine prüfbare Vorschau und einen getrennten Probelauf, dann eine ausdrücklich bestätigte Transaktion mit Sicherung. [Ablauf, Konfiguration und Grenzen](DOCS.md#migration-und-sicherung). Kein automatischer Import in bestehende Datenbanken.

## Alle Masken ohne HA ausprobieren

```powershell
node src/demo.mjs
```

Dann `http://127.0.0.1:8100/` öffnen. Auch hier kann die verfügbare node.exe per vollem Pfad verwendet werden. Die klar gekennzeichnete Demo hat künstliche Heizkörper, gültige Beispielstellungen und einen fiktiven Tank. Alle Einträge bleiben ausschließlich im Arbeitsspeicher bis zum Beenden. Sie liest weder private Optionen noch die bestehende Datenbank und verbindet sich nicht mit Home Assistant.

Die normale lokale Tankmaske benötigt eine gültige private Tankkonfiguration in data/options.json. Ohne diese ist Speichern gesperrt und der Grund sichtbar. Nach dem Neustart zeigt die Seite die laufende Serverversion; fehlt sie, läuft noch ein alter Serverprozess.

Wichtig: Ein Neustart von src/server.mjs verbindet den Rechner nicht mit HA und aktiviert keine Beispieldaten. Die Demo wird ausdrücklich mit src/demo.mjs separat gestartet und unter Port 8100 geöffnet. Echte Heizkörper in der normalen App benötigen weiterhin die geprüfte HA-Anbindung.

## Optionale technische Diagnose

Die normale Erfassungsansicht enthält keine Archivbox und keinen manuellen Aktualisierungsbutton. Nur für Fehlersuche die App-Adresse mit `?diagnostics=1` öffnen, lokal beispielsweise `http://127.0.0.1:8099/?diagnostics=1`. Die Diagnose erscheint unten nach der Historie. „Diagnosestatus neu lesen“ fragt nur den bestehenden App-Status ab und bestätigt den Zeitpunkt sichtbar; es startet keine Verbindung, Archivierung oder Sensoraktualisierung. Die automatische Archivierung läuft unabhängig davon. Im normalen HA-Modus wird auch die technische Versionszeile ausgeblendet.

[Technik und Abnahme](DOCS.md) · [Prüfstand](docs/verification.md) · [Änderungen](CHANGELOG.md)

## Nächste Schritte

Visuelle Mobil-/Familienprüfung, echte HA-Registries und Ingress testen; private einmalige Bestandsmigration mit Vorschau, Bestätigung und Restore; Dashboard und abschließende Familienabnahme der Korrekturhilfe. Recorder-Nachholung separat verifizieren. Direkte iPhone-Kurzbefehle brauchen einen geprüften Authentifizierungsweg; die API wird dafür nicht geöffnet.

Später: Erinnerungen/Alexa mit Ruhezeiten, saisonales Ölmodell, Verbrauchsauswertung, weitere Sensoren und optionale lokale Kameralesung. Keine dieser Ideen ist bereits umgesetzt.
