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

## Nachprüfung 2026-12-07 – Vorbelegung und Bearbeiten (0.1.1)

18 native Tests auf Node 24.22.3 bestanden. Neue Tests zuerst fehlgeschlagen: Formularvorgaben/-zeit, Korrekturbezug, Beobachter/Übermittler und Tankkalibrierung. Zusätzlicher HTTP-Test für Korrektur aller drei Eintragsarten einschließlich Wiederholung, unveränderter Originale und Auslieferung des Formularmoduls. Winter-/Sommerzeit und beide Vorkommen der doppelten Herbststunde sowie Millisekunden geprüft. Keine privaten Rohdaten verwendet.

Die erneute interaktive Browserprüfung konnte wegen Zeitüberschreitung beim lokalen Testserver nicht abgeschlossen werden. Daher noch kein neuer visueller oder Mobilnachweis und weiterhin keine echte HA-Ingress-Abnahme. Die Browserprüfung vom 05.12. bezieht sich auf den damaligen Stand.

## Nachprüfung 2026-12-07 – Formularfeedback (0.1.2)

22 native Tests bestanden. Neue Tests zunächst fehlgeschlagen: automatische Auflösung österreichischer Sommer-/Winterzeit, nicht existierende Frühjahrszeit, beide doppelten Herbststunden, Gruppierung von 20 aktiven Feldern ohne SQS3, explizite Auswahl statt Bestätigungscheckboxen und differenzierte Thermostatdiagnose.

Separate Browser-Testinstanz mit rein künstlichen Daten erfolgreich geprüft, ohne die vom Nutzer gestartete Instanz zu verändern: sieben sichtbare Formulargruppen, keine normale Zeitzonenauswahl, Teilmessung gespeichert ohne alten Pumpenwert/SQS3 zu übernehmen; Bearbeiten erhält historische Pumpen-/SQS3-Werte und Beobachtungszeit, Korrektur erfolgreich gespeichert; bewusst ausgewählter Pumpenwert ohne Checkbox erfasst; Rückfrage nur bei mehrdeutiger manuell eingegebener Herbstuhrzeit; fehlende HA-Anbindung klar angezeigt und Thermostatspeicherung gesperrt. Ansicht visuell kontrolliert, Testinstanz danach beendet. Damit ist der zuvor blockierte lokale Browsernachweis für diese Abläufe erbracht. Keine echte HA-, ARM64- oder Mobilgeräteabnahme.

## Tank, Thermostat-Demo und HA-Archiv – 0.1.3 (2026-12-07)

27 native Tests bestanden. Regressionen zunächst fehlgeschlagen: fehlende Tankkonfiguration mit passendem Fehler/Serverversion, isolierte Demo, Discovery-Metadaten und periodischer Archivstatus. Zusätzlich geprüft: realer Scheduler mit simuliertem Zeitablauf exakt 300 s, Fehler und regulärer Wiederanlauf, sicherer Stop, nur ein get_states je Runde, labelbasierte Auswahl/kein fremdes Inventar, explizite Sensoren bei Registry-Ausfall, fehlende Zustände und Slot-Idempotenz.

Browserprüfung der getrennten Demo: Tankfüllhöhe gespeichert und Berechnung/Historie sichtbar; künstlicher Heizkörper samt gültiger Stellung gewählt und Änderung gespeichert; Demo-Banner sichtbar, Archiv ausdrücklich inaktiv. Keine privaten Daten für Browser- oder öffentliche Tests verwendet. Lokale normale Konfiguration bleibt von der Demo getrennt. Reale HA-Verbindung, konkrete Entitätsliste und tatsächlicher Dauerbetrieb/HA-Backup/ARM-Abnahme weiterhin offen; keine Behauptung laufender Live-Archivierung im lokalen Standardtest.

## Diagnose aus der Erfassung entfernen – 0.1.4 (2026-12-07)

27 native Tests weiterhin bestanden; Browserprüfung in getrennter Demo: Diagnose in normaler URL unsichtbar, nur mit diagnostics=1 unter der Historie erreichbar. Statusbutton bestätigt den Prüfzeitpunkt sichtbar und erklärt, dass kein Sensorabruf ausgelöst wurde. Testinstanz beendet. Keine Änderung der HA-Verbindung oder Archivlogik; echte HA-Abnahme weiterhin offen.

## Drehreglerskala und Gruppenüberschriften – 0.1.5 (2026-12-07)

30 native Tests bestanden. Neue Tests zuerst fehlgeschlagen: Viertelskala inklusive 0/Frostschutz, Dezimalschreibweisen, unzulässige Bruchteile/Grenzen und Dublettenschutz; fehlende oder abweichende HA-Skalen nicht ersetzen. Browserprüfung auf separatem Loopback-Port mit künstlichen Daten: Überschriften innerhalb der Karten visuell geprüft, alle 19 Positionen vorhanden; 2,25 gespeichert und in Historie angezeigt, beim Bearbeiten korrekt vorbelegt und zu Frostschutz korrigiert, Original erhalten. Bestehende Nutzerinstanz auf Port 8100 nicht beendet; eigene zusätzliche Testinstanz geschlossen. Keine echte HA-/Geräte-/Mobilabnahme oder Heizungssteuerung.

## Phase-03-Vorbereitung 07.12.2026 – 0.2.0

39 native Tests auf Node 24.22.3 bestanden. Neue CSV-/Import-/Exporttests zuerst fehlgeschlagen, anschließend implementiert. Synthetisch geprüft: CSV-Quoting/Multiline/BOM, 0 vs. fehlend, Formelschutz, Export über 100 Einträge, Originalbelege/Unsicherheit, datierte Kalibrierung, Datum ohne Uhrzeit und Korrektur, Fingerabdruckprüfung, idempotenter Import, atomarer Rollback bei ID-Konflikt und Wiederöffnung der Sicherung mit integrity_check=ok. Öffentliche Tests ausschließlich künstlich.

Zusätzlicher privater Probelauf auf separater Datenbank mit anschließendem Kaltkopie-Restore und unveränderter Bestandsdatenbank; Details ausschließlich privat dokumentiert. Kein Bestandsimport oder Live-HA-Nachweis. HA-Adresse aus dieser Umgebung nicht auflösbar; Ingress/Benutzer, reale Entitäten und mindestens zwei Archivintervalle bleiben offen. Keine neue visuelle Browserabnahme für CSV-/Datumsänderungen, kein ARM-/Containerbau oder produktiver Einsatz.
