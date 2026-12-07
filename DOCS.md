# Technik und Abnahme

## Aufbau

Inspiriert von Fitosoft/ha-energy-planner, main `e6d037f8cf235a7c3571a4618ed3b565309f06a4` (0.5.1): Node, native Tests, /data und Ingress. Keine fremden persönlichen Optionen übernommen, kein vollständiger Audit der Vorlage. Node >=22.13 wegen node:sqlite; produktiver Container verwendet Node 24. Der Node-22-Lauf ist noch ungeprüft.

SQLite-Schema v1 wird beim Start angelegt; neuere Versionen werden abgelehnt. Ein Prozess schreibt synchron mit busy_timeout. Schemaänderungen benötigen künftig explizite Migration und Restore-Test. Persistenz außerhalb des Containers ausschließlich /data.

## Datenvertrag

20 aktive Formularfelder in sieben Gruppen nach Ableseort. Die 21 API-Felddefinitionen in src/monitor.mjs bleiben für historische Datensätze/Import kompatibel; valveScale erscheint nur beim Bearbeiten eines bestehenden SQS3-Werts. Keine Löschung oder Umdeutung historischer Werte. Grenzen sind Eingabeprüfungen, keine sicheren Betriebsgrenzen. Teilwerte erlaubt, leere Werte fehlen. UTC intern; UI Europe/Vienna, Offset automatisch nach Beobachtungsdatum. Bei neuen/ursprünglichen Zeitstempeln bleibt die tatsächliche Stunde eindeutig. Nur eine manuell geänderte mehrdeutige Herbstuhrzeit fragt erstes/zweites Vorkommen; eine nicht existierende Frühjahrsuhrzeit wird zurückgewiesen. Jeder manuelle Wert erhält fieldTimes; das einfache Formular verwendet einen gemeinsamen Beobachtungszeitpunkt. API kann abweichende fieldTimes liefern. Erfassungszeit wird serverseitig gesetzt. Taupunkt (Magnus über Wasser, a=17.62, b=243.12) und Spreizung nur aus zeitgleichen Partnern. Keine Leistung/COP-Ableitung.

Konfigurationsanzeige: LOGON-Modus, Pumpeneinstellung und BW270-Energieart, jeweils mit letzter bestätigter Beobachtungszeit direkt am Feld. Statt Bestätigungscheckboxen zeigt die leere Dropdownoption den letzten Stand als Hinweis, ohne ihn zu speichern. Erst die bewusste Auswahl eines Werts erzeugt im Formular den entsprechenden confirmed-Schlüssel. Die API fordert diese Schlüssel weiterhin, sodass externe Importe keine alten Werte versehentlich als neue Beobachtungen fortschreiben. Anlagendruck wird niemals fortgeschrieben. BW270-Soll/Tmin bleiben zunächst leer. Quelle manual ist noch keine Geräteidentität; eigene Geräte-/Qualitätsmetadaten sind vor V1 zu ergänzen.

POST api/records erwartet id, kind und observedAt mit Offset. Bei measurement zusätzlich values und optional confirmed/fieldTimes; tank: height; thermostat: entityId/value. Wiederholung derselben ID und desselben Inhalts ist idempotent. Veränderte Nutzlast unter gleicher ID wird zurückgewiesen. Korrektur über supersedes ersetzt eine gesamte Beobachtung; keine Löschung. Korrekturketten bleiben sichtbar. Aktuelle Konfiguration ignoriert ersetzte Beobachtungen. Die einfache Historie zeigt zuletzt 100 Einträge; Filter/Export/Paginierung folgen vor V1.

Seit 0.1.1 öffnet „Bearbeiten“ am Historieneintrag die passende Maske mit ursprünglichen Werten, Beobachtungszeit einschließlich Sommer-/Winterzeit, Person und Bemerkung. Der Originalbezug wird unsichtbar automatisch gesetzt. Speichern erzeugt eine neue Korrektur-ID; Originale werden nicht überschrieben. Abbrechen, Maskenwechsel und erfolgreiches Speichern setzen aktuelle Zeit und angemeldete Person für einen neuen Eintrag. Bestehende individuelle fieldTimes bleiben beim Korrigieren erhalten, solange der gemeinsame Beobachtungszeitpunkt unverändert bleibt; bei einer Zeitkorrektur gilt der neue Zeitpunkt für alle eingegebenen Werte. Ursprünglich enthaltene Konfigurationsfelder sind im Korrekturformular als historische Bestandteile markiert, fehlende werden nicht mit aktueller Konfiguration aufgefüllt. Tankkorrekturen behalten die ursprüngliche Kalibrierung. Thermostatkorrekturen benötigen weiterhin eine verfügbare gültige HA-Zuordnung.

## Private Optionen

HA verwaltet /data/options.json. tank_json ist eine JSON-Zeichenfolge mit height (cm), litresPerCm, offset (cm), unusable, reserve und buffer (Liter). Beispiel ausschließlich künstlich:

```json
{"height":100,"litresPerCm":10,"offset":0,"unusable":100,"reserve":200,"buffer":50}
```

Keine reale Tankkalibrierung ist im Code hinterlegt. Ohne Konfiguration wird Tankerfassung abgelehnt. Jeder Tankdatensatz erhält die verwendete Konfiguration. Historische Kalibrierungsperioden und Lieferkontext werden beim privaten Import mitgeführt; die aktuelle Eingabe verwendet die aktuelle Konfiguration.

archive_entities ist eine private Liste zusätzlicher Messentitäten aus sensor, binary_sensor, input_select oder climate (Standard leer). archive_discovery ist in der HA-App standardmäßig true; mit vorhandenem Supervisor-Zugang werden Sensoren mit Entity-Label „Heizung – Raumklima“ und input_select.heizung_hk_* mit Entity-Label „Heizung – Heizkörper“ automatisch ergänzt. Deaktivierte Registry-Einträge werden nicht automatisch gewählt. Es werden nur diese freigegebenen und explizit konfigurierten Daten gespeichert, nicht das vollständige HA-Inventar.

Alle 300 s eine get_states-Abfrage des vorhandenen HA-Zustandsabbildes, zusätzlich bei aktivierter Discovery vier lesende Registry-Abfragen. Keine Geräte-/Kameraaktualisierung. Ein sofortiger erster Abruf beim Start; kein paralleler Tick bei noch laufendem Vorgang. Archiv enthält State-Originaltext, numerischen Wert oder null, Einheit, Geräteklasse, last_changed/last_updated/last_reported soweit vorhanden, tatsächliche Erfassungszeit nach erfolgreicher Antwort und Slot. Abrufbeginn separat im Status. Quellzeit ist kein Beweis physischer Messaktualität. Pro Entität und Slot ein Eintrag; unveränderte Quellzeit bleibt unverändert. Ausfälle bleiben Lücken, unknown/unavailable/missing werden nicht zu null Watt oder null Grad umgedeutet. Keine automatische Löschung des Langzeitarchivs.

Bei Discovery Raum-/Geschoss-/Geräte-ID und Raumname je Snapshot erhalten; Entity-Bereich vor Gerätebereich, zeitbezogene Zuordnung für spätere Analyse. Bei climate nur die ausgewählten Attribute current_temperature, temperature, current_humidity, humidity und hvac_action zusätzlich speichern. Kein vollständiger Attribut-/Benutzer-/Konfigurationsdump. Ein HA-Heizkörperhelferstand ist keine physisch gemessene Ventilstellung und ersetzt nicht die sofortige manuelle Änderungshistorie.

Bei Registry-Ausfall können ausdrücklich konfigurierte Entitäten weiter archiviert werden; fehlende Discovery wird im Status gekennzeichnet. Bei Zustandsabrufausfall erfolgt im nächsten regulären Intervall ein neuer Versuch, ohne erfundene Nachholung. Der Bereich „Automatische HA-Daten“ zeigt deaktiviert/wartend/ohne Auswahl/Fehler/laufend, Anzahl und letzten erfolgreichen Abruf. „Archivstatus aktualisieren“ liest nur den App-Status und erzwingt keinen Sensorabruf. In der lokalen Standardinstanz ohne Supervisor-Verbindung ist das Archiv nicht live aktiv; in der Demo bleibt es aus. Historiennachholung bleibt separat offen.

Seit 0.1.4 wird diese technische Statusanzeige ausschließlich bei explizitem URL-Parameter diagnostics=1 unter der Historie angezeigt. In der normalen Erfassung, lokal und produktiv, gibt es keine Archivbox und keinen Statusbutton. Die Diagnoseabfrage bestätigt ihren Zeitpunkt sichtbar und erklärt, dass keine Verbindung/Sensorabfrage gestartet wird. Gesunde HA-Normalansicht ohne technische Versionszeile. Das ist eine Darstellungsentscheidung und keine Zugriffskontrolle oder Abschaltung des Archivjobs.

Fachlich vorzusehen: Außentemperatur-Referenz und getrennte experimentelle Vergleichsquellen ausdrücklich auswählen; freigegebenes Raumklima (Temperatur/Feuchte, bei Bedarf Luftqualität) nach HA-Label; markierte Heizkörperhelfer als Kontext. Anlagentemperaturen/Druck/Brenner/Pumpen/BW270 nur dann automatisch, wenn echte verifizierte HA-Entitäten existieren. Bis dahin manuelle Erfassung. Persönliche IDs und konkrete Abnahmeliste bleiben privat.

## HA und Sicherheit

Nur feste WebSocket-Lesebefehle: get_states und Entity-/Device-/Area-/Label-Registry list. Verbindung ws://supervisor/core/websocket mit SUPERVISOR_TOKEN ausschließlich serverseitig. Technische Tokenrechte sind breiter als die App-Funktion; kein frei zugänglicher Command-Proxy. HA ist führend für Räume und Heizkörper: input_select.heizung_hk_* mit Label „Heizung – Heizkörper“, Entity-Bereich vor Gerätebereich. App erfasst manuelle Stellung, verändert das input_select nicht. Im Moment werden Entity-Labels ausgewertet; Geräte-/Bereichslabels werden nicht automatisch als Freigabe geerbt.

Ingress ausschließlich vom Socket-Peer 172.30.32.2, keine Vertrauensentscheidung aus X-Forwarded-For. Relative Web-URLs, kein Host-Portmapping. X-Remote-User-Id wird nur im Ingress-Modus vertraut, sonst Person unbekannt/optionale Eingabe. Kioskkonto ist keine individuelle Personenidentifikation. Zufälliger CSRF-Token für JSON-Schreibzugriff, CSP und begrenzte Eingabegröße. Keine Tokens/Personendaten in Logs. Ohne Registry-Verbindung keine Thermostaterfassung.

Personenvorbelegung: mit vertrauenswürdigem X-Remote-User-Id wird Displayname, sonst Benutzername, sonst ID angeboten. Ohne Benutzer-ID und im lokalen Entwicklungsmodus wird kein Header als Benutzeridentität verwendet. actor ist die ausdrücklich sichtbare, änderbare beobachtende Person; submittedBy hält separat die serverseitig gesetzte Ingress-Benutzer-ID der Übermittlung fest und lässt sich über HTTP nicht vorgeben. Beim Bearbeiten bleibt actor aus der ursprünglichen Beobachtung erhalten, auch wenn eine andere Person korrigiert.

Thermostatdiagnose seit 0.1.2: lokale fehlende HA-Verbindung, unerreichbare HA-Instanz, fehlende Zuordnung und fehlende gültige Stellungen werden getrennt angezeigt. Nur Heizkörper mit verfügbaren Optionen werden auswählbar. Ohne nutzbares Inventar keine leeren Dropdowns, Speichern gesperrt. Kein erfundenes lokales Haushaltsinventar, keine zusätzliche Stammdatenpflege und keine automatische produktive Einrichtung.

Seit 0.1.5 bildet die manuelle Drehregler-Erfassung die bestätigte Standardskala ab: 0, * (Frostschutz), 1 bis 5 in 0,25-Schritten, insgesamt 19 Positionen. Einfache Dropdownauswahl, Dezimalkomma in UI/Historie, kanonische Zeichenfolgen mit Dezimalpunkt intern. 0 und Frostschutz bleiben verschieden. Keine Temperaturableitung aus Skalenwerten. Vorhandene Originaleinträge werden nicht umgeschrieben; beim Bearbeiten werden ältere Aus-/Frostschutz-/Dezimalschreibweisen erkannt. Dublettenschutz vergleicht dieselbe Stellung auch bei anderer Dezimalschreibweise.

HA bleibt führend für Identität und Raumzuordnung. Eine vollständige kompatible Standard-Optionsskala mit 1/2/3/4/5 wird für die manuelle App-Beobachtung um die Viertelmarken sowie 0/Frostschutz ergänzt, auch wenn der HA-Helfer bisher nur grobe Werte anbietet. Das verändert weder die Optionen noch den Zustand des Helfers. Fehlende, unvollständige oder abweichende benannte Skalen werden nicht als Standardskala ersetzt. Serverseitige Validierung und Oberfläche verwenden dieselbe Skalenregel; unzulässige Zwischenwerte wie 2,3/5,25 werden für die Standardskala abgelehnt. Echte Helfer und Gerätemodelle weiterhin in HA-Abnahme prüfen.

Die sieben Messgruppen sind als zugänglich benannte Gruppen mit Überschrift innerhalb der Karten umgesetzt, ohne Überschrift in der Rahmenlinie.

Seit 0.1.3 gibt es eine ausdrücklich getrennte Demo via src/demo.mjs auf Loopback-Port 8100. Künstliches Inventar/Tank, SQLite :memory:, keine Optionen-/Datendateien und kein Archivjob. Demo-Banner und eigene Serverversion sind immer sichtbar. Der normale Server bleibt auf 8099 mit vorhandener Datenbank und privater Konfiguration. Tankkonfiguration wird vor Eingabe validiert; ohne gültige Werte gesperrtes Speichern und HTTP 409 bei direktem Versuch. Bekannte Validierungsfehler haben verständliche, kontrollierte Meldungen. Fehlende Serverversion im Bootstrap zeigt einen alten Prozess an und sperrt neue Eingaben bis zum Neustart.

## Recorder-Nachholung geprüft, noch nicht aktiviert

Offizielle REST-Dokumentation bietet GET /api/history/period/<timestamp> mit filter_entity_id, end_time, no_attributes und significant_changes_only=0. Für Nachholung pro Entität begrenzte Zeitfenster und deduplizierte Quellereignisse vorsehen; initialer Zustand am Fensterbeginn ist keine neue Messung. Kein Erfundenwerden von 5-Minuten-Messungen. Originalzeit und Importzeit getrennt. Retention/Filter und tatsächlich verfügbare Zeitstempel der installierten HA-Version zuerst read-only testen. Noch kein Backfill-Code, keine automatische Nachholung.

## Migration und Sicherung

Private CSV-Originale extern oder im ignorierten Verzeichnis private/ aufbewahren. Niemals veröffentlichen. src/migrate.mjs bietet preview und apply, ausschließlich lokal per CLI, ohne HTTP-Import. Vorschau enthält private Rohdaten und muss privat bleiben. Originale unverändert sichern.

preview --measurements <csv> --oil <csv> --config <json> --out <neue-private-vorschau.json>

Private Konfiguration: tank wie oben, calibrations als [{from:"YYYY-MM-DD",until:"YYYY-MM-DD",offset:Zahl},...] mit inklusivem Beginn/exklusivem Ende und genau einer gültigen Periode je Tankdatum. context optional für bestätigte Lieferdaten mit Herkunft/Qualität; diese werden im Importmanifest bewahrt, noch nicht für Verbrauchsprognosen verwendet.

Mapping: Messprotokollspalten und ausdrücklich benannte Werte in Bemerkungen; rohe Spalten, Reihenfolge, Bemerkungen und Zeilenhash bleiben je Datensatz erhalten. Unbekannte Zahlen und mehrdeutige Anzeigen werden markiert, nicht als Messwerte erfunden. Tag-/Nacht-Sollkonfiguration bleibt im Original, nicht als aktuelle Raum-Soll-Beobachtung umgedeutet. Öl-Originalmengen und alte Reichweiten bleiben Quellbelege; operative Mengen werden getrennt mit datierter Kalibrierung berechnet. Gemessene Tankhöhe aus einem Messprotokoll wird als verknüpfte Tankansicht derselben Beobachtung übernommen. Datum ohne Uhrzeit bleibt observedDate/timePrecision=date; auch beim Bearbeiten. Keine Reihenfolge innerhalb dieses Tages behaupten.

Nach Prüfung aller Warnungen und ausdrücklicher Bestätigung:
apply --plan <vorschau.json> --database <private.sqlite> --confirm <voller-fingerprint> --backup <neue-sicherung.sqlite>

CLI mit node src/migrate.mjs starten. Dateipfade privat wählen. Vorschau wird nicht überschrieben; apply erfordert identischen Fingerabdruck. Geänderter Inhalt verlangt neue Vorschau. Vor Änderung einer nichtleeren Datenbank erstellt VACUUM INTO eine konsistente neue SQLite-Sicherung. Import in einer Transaktion; ID-Konflikt rollt sämtliche Einträge zurück. Bestätigter identischer Batch wiederholbar ohne Dubletten; kein automatischer Sync. Historische Quellzeiten und heutige Import-Erfassungszeit getrennt. Bestehende Datensätze nicht umschreiben. Für echte Übernahme App stoppen und Originaldaten, Vorschau, Warnungen und Sicherungsziel vorher prüfen. Zunächst auf separater privater Datenbank testen.

CSV-Link unter der Historie exportiert alle Einträge der gewählten Maske inklusive Originalen/Korrekturen und Herkunft, nicht nur die angezeigten letzten 100. UTF-8-BOM, Komma als Trennzeichen, RFC-Quoting; strukturierte Metadaten als JSON-Zellen. Formelauslösende Textzellen erhalten ein führendes Apostroph für Tabellenprogramme. Export ist ein Analyseformat, kein verlustfreier Datenbank- oder Quellenersatz; DB und Originaldateien bleiben Sicherungsgrundlage.

Kaltbackup: App sauber stoppen, Datenbankdatei privat sichern, Kopie in separatem Verzeichnis mit gleicher App-Version öffnen, Integritätsprüfung und Datensatzvergleich durchführen. Native Tests belegen eine geschlossene SQLite-Kopie, nicht das reale HA-Backupsystem. Vor Installation bestehende HA-Sicherung erstellen und Rückweg/Restore testen. Keine Produktivinstallation durch diesen Entwicklungsstand.

## Quellen, geprüft 2026-12-05

- [HA Ingress](https://contributors.home-assistant.io/apps/guides/ingress/)
- [Supervisor/Core-Verbindung](https://contributors.home-assistant.io/apps/guides/communication/)
- [WebSocket API](https://contributors.home-assistant.io/core/internals/websocket-api/)
- [Recorder-Historie](https://contributors.home-assistant.io/core/internals/rest-api/#get-apihistoryperiodtimestamp)
- [Node SQLite](https://nodejs.org/api/sqlite.html)
