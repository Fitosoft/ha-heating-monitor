# Technik und Abnahme

## Aufbau

Inspiriert von Fitosoft/ha-energy-planner, main `e6d037f8cf235a7c3571a4618ed3b565309f06a4` (0.5.1): Node, native Tests, /data und Ingress. Keine fremden persönlichen Optionen übernommen, kein vollständiger Audit der Vorlage. Node >=22.13 wegen node:sqlite; produktiver Container verwendet Node 24. Der Node-22-Lauf ist noch ungeprüft.

SQLite-Schema v1 wird beim Start angelegt; neuere Versionen werden abgelehnt. Ein Prozess schreibt synchron mit busy_timeout. Schemaänderungen benötigen künftig explizite Migration und Restore-Test. Persistenz außerhalb des Containers ausschließlich /data.

## Datenvertrag

21 Felddefinitionen in src/monitor.mjs. Grenzen sind Eingabeprüfungen, keine sicheren Betriebsgrenzen. Teilwerte erlaubt, leere Werte fehlen. UTC intern; UI Europe/Vienna mit expliziter Sommer-/Winterzeit. Jeder manuelle Wert erhält fieldTimes; das einfache Formular verwendet einen gemeinsamen Beobachtungszeitpunkt. API kann abweichende fieldTimes liefern. Erfassungszeit wird serverseitig gesetzt. Taupunkt (Magnus über Wasser, a=17.62, b=243.12) und Spreizung nur aus zeitgleichen Partnern. Keine Leistung/COP-Ableitung.

Konfigurationsvorbelegung: LOGON-Modus, Pumpeneinstellung und BW270-Energieart, jeweils mit letzter bestätigter Beobachtungszeit. Nur confirmed-Schlüssel werden neu gespeichert. Anlagendruck wird niemals fortgeschrieben. BW270-Soll/Tmin bleiben zunächst leer. Quelle manual ist noch keine Geräteidentität; eigene Geräte-/Qualitätsmetadaten sind vor V1 zu ergänzen.

POST api/records erwartet id, kind und observedAt mit Offset. Bei measurement zusätzlich values und optional confirmed/fieldTimes; tank: height; thermostat: entityId/value. Wiederholung derselben ID und desselben Inhalts ist idempotent. Veränderte Nutzlast unter gleicher ID wird zurückgewiesen. Korrektur über supersedes ersetzt eine gesamte Beobachtung; keine Löschung. Korrekturketten bleiben sichtbar. Aktuelle Konfiguration ignoriert ersetzte Beobachtungen. Die einfache Historie zeigt zuletzt 100 Einträge; Filter/Export/Paginierung folgen vor V1.

Seit 0.1.1 öffnet „Bearbeiten“ am Historieneintrag die passende Maske mit ursprünglichen Werten, Beobachtungszeit einschließlich Sommer-/Winterzeit, Person und Bemerkung. Der Originalbezug wird unsichtbar automatisch gesetzt. Speichern erzeugt eine neue Korrektur-ID; Originale werden nicht überschrieben. Abbrechen, Maskenwechsel und erfolgreiches Speichern setzen aktuelle Zeit und angemeldete Person für einen neuen Eintrag. Bestehende individuelle fieldTimes bleiben beim Korrigieren erhalten, solange der gemeinsame Beobachtungszeitpunkt unverändert bleibt; bei einer Zeitkorrektur gilt der neue Zeitpunkt für alle eingegebenen Werte. Ursprünglich enthaltene Konfigurationsfelder sind im Korrekturformular als historische Bestandteile markiert, fehlende werden nicht mit aktueller Konfiguration aufgefüllt. Tankkorrekturen behalten die ursprüngliche Kalibrierung. Thermostatkorrekturen benötigen weiterhin eine verfügbare gültige HA-Zuordnung.

## Private Optionen

HA verwaltet /data/options.json. tank_json ist eine JSON-Zeichenfolge mit height (cm), litresPerCm, offset (cm), unusable, reserve und buffer (Liter). Beispiel ausschließlich künstlich:

```json
{"height":100,"litresPerCm":10,"offset":0,"unusable":100,"reserve":200,"buffer":50}
```

Keine reale Tankkalibrierung ist im Code hinterlegt. Ohne Konfiguration wird Tankerfassung abgelehnt. Jeder Tankdatensatz erhält die verwendete Konfiguration. Historische Kalibrierungsperioden/Lieferungen sind Aufgabe des noch ausstehenden Importers, nicht dieser aktuellen Eingabe.

archive_entities ist eine Liste von sensor.* IDs, leer als Standard. Alle 300 s eine get_states-Abfrage des bestehenden HA-Zustandsabbildes. Keine Geräte-/Kameraaktualisierung. Archiv enthält State-Originaltext, numerischen Wert oder null, Einheit, last_changed/last_updated/last_reported soweit vorhanden, Erfassungszeit und Slot. Quellzeit ist kein Beweis physischer Messaktualität. Pro Entität und Slot ein Eintrag; Ausfälle bleiben Lücken, unbekannte Zustände bleiben unbekannt. Noch keine Archiv-UI oder Warnungen.

## HA und Sicherheit

Nur feste WebSocket-Lesebefehle: get_states und Entity-/Device-/Area-/Label-Registry list. Verbindung ws://supervisor/core/websocket mit SUPERVISOR_TOKEN ausschließlich serverseitig. Technische Tokenrechte sind breiter als die App-Funktion; kein frei zugänglicher Command-Proxy. HA ist führend für Räume und Heizkörper: input_select.heizung_hk_* mit Label „Heizung – Heizkörper“, Entity-Bereich vor Gerätebereich. App erfasst manuelle Stellung, verändert das input_select nicht. Im Moment werden Entity-Labels ausgewertet; Geräte-/Bereichslabels werden nicht automatisch als Freigabe geerbt.

Ingress ausschließlich vom Socket-Peer 172.30.32.2, keine Vertrauensentscheidung aus X-Forwarded-For. Relative Web-URLs, kein Host-Portmapping. X-Remote-User-Id wird nur im Ingress-Modus vertraut, sonst Person unbekannt/optionale Eingabe. Kioskkonto ist keine individuelle Personenidentifikation. Zufälliger CSRF-Token für JSON-Schreibzugriff, CSP und begrenzte Eingabegröße. Keine Tokens/Personendaten in Logs. Ohne Registry-Verbindung keine Thermostaterfassung.

Personenvorbelegung: mit vertrauenswürdigem X-Remote-User-Id wird Displayname, sonst Benutzername, sonst ID angeboten. Ohne Benutzer-ID und im lokalen Entwicklungsmodus wird kein Header als Benutzeridentität verwendet. actor ist die ausdrücklich sichtbare, änderbare beobachtende Person; submittedBy hält separat die serverseitig gesetzte Ingress-Benutzer-ID der Übermittlung fest und lässt sich über HTTP nicht vorgeben. Beim Bearbeiten bleibt actor aus der ursprünglichen Beobachtung erhalten, auch wenn eine andere Person korrigiert.

## Recorder-Nachholung geprüft, noch nicht aktiviert

Offizielle REST-Dokumentation bietet GET /api/history/period/<timestamp> mit filter_entity_id, end_time, no_attributes und significant_changes_only=0. Für Nachholung pro Entität begrenzte Zeitfenster und deduplizierte Quellereignisse vorsehen; initialer Zustand am Fensterbeginn ist keine neue Messung. Kein Erfundenwerden von 5-Minuten-Messungen. Originalzeit und Importzeit getrennt. Retention/Filter und tatsächlich verfügbare Zeitstempel der installierten HA-Version zuerst read-only testen. Noch kein Backfill-Code, keine automatische Nachholung.

## Migration und Sicherung

Private CSV-Originale ausschließlich außerhalb dieses Repos aufbewahren. Noch kein Bestandsimport implementiert. Nächster Schritt: Parser-Roundtrip und Feldmapping, Datum ohne erfundene Uhrzeit, Originalwortlaut/Unsicherheit aus Bemerkungen, Mengen und historische Kalibrierung erhalten. Vorschau, ausdrückliche Importbestätigung, atomare Transaktion und wiederholbarer Import ohne Dubletten. Historische Reichweiten nicht weiterverwenden. Vor echten Daten erst synthetisch und auf privater Kopie prüfen.

Kaltbackup: App sauber stoppen, Datenbankdatei privat sichern, Kopie in separatem Verzeichnis mit gleicher App-Version öffnen, Integritätsprüfung und Datensatzvergleich durchführen. Native Tests belegen eine geschlossene SQLite-Kopie, nicht das reale HA-Backupsystem. Vor Installation bestehende HA-Sicherung erstellen und Rückweg/Restore testen. Keine Produktivinstallation durch diesen Entwicklungsstand.

## Quellen, geprüft 2026-12-05

- [HA Ingress](https://contributors.home-assistant.io/apps/guides/ingress/)
- [Supervisor/Core-Verbindung](https://contributors.home-assistant.io/apps/guides/communication/)
- [WebSocket API](https://contributors.home-assistant.io/core/internals/websocket-api/)
- [Recorder-Historie](https://contributors.home-assistant.io/core/internals/rest-api/#get-apihistoryperiodtimestamp)
- [Node SQLite](https://nodejs.org/api/sqlite.html)
