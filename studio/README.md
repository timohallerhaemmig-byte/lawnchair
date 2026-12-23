# Launcher Studio

Launcher Studio ist ein lokales Entwicklungswerkzeug für den nativen Lawnchair-Launcher. Es ist keine Web-App-Version des Launchers.

## Was diese erste Version kann

- Android-Geräte und Emulatoren über ADB erkennen.
- Den tatsächlichen Gerätebildschirm als PNG-Livestream anzeigen (automatische Aktualisierung).
- Tippen und einfache Wischbewegungen aus dem Browser an das ausgewählte Gerät senden.
- Android-Systemaktionen Home, Zurück und Übersicht auslösen.
- Die über UIAutomator verfügbare native View-Hierarchie einlesen.
- Geprüfte Ressourcen-IDs auf reale Launcher-Quelldateien abbilden.
- Den Funktions-Quellindex mit direkten Links in den Arbeitsbranch anzeigen.

Die Studio-Seite zeichnet den Launcher nicht nach. Das Bild stammt vom verbundenen Gerät oder Emulator. Die native LauncherPreviewRenderer-Vorschau bleibt eine separate, modellbasierte Vorschau für Layout-/Geräteprofilfragen.

## Voraussetzungen

- Node.js 20 oder neuer.
- Android SDK Platform-Tools mit adb.
- Android-Emulator oder Android-Gerät mit aktiviertem USB-Debugging.

Es sind keine npm-Pakete von Drittanbietern erforderlich.

## Starten

Im Projektstamm:

~~~bash
npm --prefix studio start
~~~

Danach im Browser öffnen:

~~~text
http://127.0.0.1:4177
~~~

Die ADB-Geräteliste prüfen:

~~~bash
adb devices -l
~~~

Ein Gerät mit dem Status **unauthorized** muss auf dem Android-Gerät den RSA-Dialog für USB-Debugging bestätigen. Ein Gerät mit dem Status **device** kann in Launcher Studio ausgewählt werden.

### Windows

Falls adb nicht im PATH liegt, kann der vollständige Pfad vor dem Start gesetzt werden:

~~~powershell
$env:ADB_PATH = "C:\Android\Sdk\platform-tools\adb.exe"
npm --prefix studio start
~~~

Der Beispielpfad ist bei Bedarf durch den tatsächlichen Android-SDK-Pfad zu ersetzen.

## Tests

~~~bash
npm --prefix studio test
~~~

Die Tests verwenden einen injizierten ADB-Testadapter. Sie benötigen kein echtes Gerät und führen keine ADB-Kommandos auf dem Entwicklercomputer aus.

## Sicherheitsgrenzen

- Der Server bindet ausschliesslich an 127.0.0.1.
- Es gibt keine CORS-Freigabe für fremde Webseiten.
- Cross-Origin-Anfragen werden abgewiesen.
- ADB-Seriennummern müssen aus der aktuellen Geräteliste stammen und den Status device haben.
- Der Server führt keine beliebigen Shell-Kommandos aus. Eingaben sind auf geprüfte Tap-/Swipe-Koordinaten und eine feste Liste von Systemtasten begrenzt.
- Es gibt keine Endpunkte zum Ändern von Projektdateien, Einstellungen, Datenbanken oder Launcher-Code.

## Bewusste Grenzen dieser Version

- Die UI-Hierarchie hängt von Android-Version, Hersteller und Accessibility-/UIAutomator-Exposition ab. Manche Compose- oder Systemelemente erscheinen nicht als einzeln auswählbare Knoten.
- Ein exakter Quellpfad wird nur für explizit geprüfte Ressourcen-IDs angezeigt. Der Rest wird nicht geraten.
- Das Studio ändert noch keinen Kotlin-/Java-Code und bietet keinen Hot-Reload. Solche Schreibfunktionen werden erst nach einem separaten Berechtigungs-, Diff- und Testablauf ergänzt.
- Quickstep-Übergänge, Surface-/Window-Animationen und native Widgets bleiben auf dem Gerät sichtbar; eine Browser-Simulation ersetzt ihre Prüfung nicht.

Diese Grenzen sind Absicht: Das Studio soll beobachtbare native Zustände korrekt zeigen, statt eine scheinbar vollständige, aber unzuverlässige Simulation zu liefern.
