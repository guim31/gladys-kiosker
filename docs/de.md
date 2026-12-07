# Kiosker

Steuere deine [Kiosker](https://kiosker.io)-iPad-Kioske aus Gladys über die lokale API der App: Akku, Bildschirmschoner, schwarzer Bildschirm, zu öffnende Seite, Nachrichten auf dem Bildschirm.

> Ohne die Hardware entwickelt: Rückmeldungen sind willkommen.

## Was die Integration macht

- Ein Gladys-Gerät pro iPad, mit Akku, Ladezustand, Bildschirmschoner, schwarzem Bildschirm, Bewegung vor dem Bildschirm und der Zeit seit der letzten Berührung.
- Tasten zum Neuladen der Seite, zur Rückkehr zur Startseite und zum Aufwecken des iPads.
- Szenenaktionen: Webseite öffnen, neu laden, zurück zur Startseite, aufwecken, Nachricht anzeigen, Nachricht ausblenden.
- Ein Szenenauslöser, wenn ein Kiosk offline geht oder zurückkommt.
- Ein Dashboard-Widget mit dem Zustand eines Kiosks und seinen Tasten.

## Voraussetzungen

- Ein iPad mit **Kiosker Pro** (oder einem Kiosker-Abo): Die API ist nicht in der kostenlosen Version enthalten.
- Das iPad und Gladys im selben lokalen Netzwerk. Alles bleibt lokal: keine Cloud, kein Konto.

## Einrichtung

1. Öffne in Kiosker **Einstellungen, API** und aktiviere den **API-Zugriff**.
2. Tippe auf **Zugriffstoken erzeugen** und kopiere das Token.
3. Öffne in Gladys die Konfiguration der Integration und gib für **iPad 1** die IP-Adresse des iPads und das Token ein. Bis zu vier iPads.
4. Die Adresse nimmt einen Port an (`192.168.1.40:8081`, standardmäßig 8081) und `https://`, wenn **TLS** in Kiosker aktiviert ist (das selbstsignierte Zertifikat wird akzeptiert).
5. Wenn der **IP-Filter** in Kiosker aktiv ist, füge die Adresse des Gladys-Servers der Whitelist hinzu.
6. Klicke auf **Verbindung testen** und füge die iPads dann im Tab **Entdecken** hinzu.

Das **Aktualisierungsintervall** legt fest, wie oft jedes iPad gelesen wird (standardmäßig 30 Sekunden, 10 Sekunden bis eine Stunde). Die Einstellung **Sprache** benennt die Funktionen neuer Geräte und die Schließen-Schaltfläche der Nachrichten.

## Geräte und Funktionen

| Funktion                         | Bedeutung                                                                                                                                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Akku                             | Akkustand in %                                                                                                                                                                                  |
| Wird geladen                     | Angeschlossen (lädt oder voll)                                                                                                                                                                  |
| Bildschirmschoner                | An: Der Bildschirmschoner darf wie in Kiosker eingestellt erscheinen. Aus: Kiosker verhindert ihn                                                                                               |
| Schwarzer Bildschirm             | Überdeckt die Seite mit einem schwarzen Bildschirm; Aus entfernt ihn (und eine eventuelle Nachricht); er bleibt höchstens 24 Stunden                                                            |
| Bewegung vor dem Bildschirm      | Von der Frontkamera kürzlich gesehene Bewegung (letzte Minute, oder die letzten zwei Lesevorgänge bei längerem Intervall; erfordert **Kamerasensor aktivieren** in Kiosker, Einstellungen, API) |
| Zeit seit der letzten Berührung  | Minuten seit der letzten Berührung des Bildschirms                                                                                                                                              |
| Neu laden, Startseite, Aufwecken | Tasten                                                                                                                                                                                          |

Das Gerät zeigt ein Abzeichen **lokal**, solange das iPad antwortet, und **nicht erreichbar** nach zwei verpassten Lesevorgängen.

## Szenen

- **Webseite auf einem Kiosk öffnen**: eine vollständige Adresse, die mit `http://` oder `https://` beginnt.
- **Nachricht auf einem Kiosk anzeigen**: Der Text überdeckt die Seite für die gewählte Dauer (standardmäßig 60 Minuten), mit einer Schließen-Schaltfläche, außer du schaltest sie aus. **Nachricht ausblenden** entfernt ihn.
- **Neu laden**, **Zurück zur Startseite**, **Kiosk aufwecken**.
- Auslöser **Kiosk online / offline**: zum Beispiel eine Benachrichtigung, wenn das iPad im Eingang nicht mehr antwortet.
- Idee: Wenn die **Zeit seit der letzten Berührung** über 15 liegt, zurück zur Startseite.

## Dashboard-Widget

Das Widget **Kiosker-iPad** zeigt Verbindung, Stromversorgung, Bildschirmschoner, schwarzen Bildschirm, letzte Berührung und App-Version eines Kiosks, mit den Tasten Neu laden, Startseite und Aufwecken. Jede Taste lässt sich in den Einstellungen des Widgets ausblenden.

## Grenzen

- Die Kiosker-API liefert weder die angezeigte Seite noch die Bildschirmhelligkeit, und iPadOS erlaubt einer App nicht, den Bildschirm auszuschalten: Diese Funktionen sind nicht verfügbar.
- Gladys liest das iPad; das iPad benachrichtigt Gladys nicht. Eine Änderung erscheint beim nächsten Lesen.
- Kiosker muss auf dem iPad geöffnet sein, damit die API antwortet.
- Ohne TLS wird das Token im lokalen Netzwerk unverschlüsselt übertragen: Aktiviere TLS in Kiosker, wenn dein Netzwerk geteilt ist.
- Nicht mit Kiosker oder Top North AB verbunden.

## Fehlerbehebung

- **Keine Antwort**: Prüfe, ob das iPad eingeschaltet, Kiosker geöffnet und der API-Zugriff aktiviert ist; prüfe Adresse und Port.
- **Token abgelehnt**: In Kiosker wurde ein neues Token erzeugt; kopiere es erneut in Gladys.
- **Adresse abgelehnt**: Der IP-Filter ist aktiv; füge die Adresse des Gladys-Servers der Whitelist hinzu.
- Die Bewegungsfunktion bleibt leer: Aktiviere den Kamerasensor in Kiosker, Einstellungen, API.
