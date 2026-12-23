# Projekt- und Funktionsplan

**Projekt:** Eigener Android-Launcher auf Basis von Lawnchair 16  
**Plan-Version:** 1.2  
**Stand:** 23. Dezember 2026  
**Arbeitsbranch:** `our-launcher-dev`  
**Dokumentstatus:** Verbindliche Arbeitsgrundlage; die technische Bestandsaufnahme ist begonnen, aber noch nicht abgeschlossen.

---

## 1. Ziel und Leitidee

Wir entwickeln einen **vollwertigen nativen Android-Launcher** auf Basis des vorhandenen Lawnchair-16-/Launcher3-Projekts. Das Ergebnis soll als Android-App laufen und Android-Funktionen direkt nutzen. Es wird ausdrücklich **keine Website, PWA oder WebView-App als Ersatz für den Launcher**.

Zusätzlich entwickeln wir **Launcher Studio**: eine Browser-Entwicklungsoberfläche, mit der wir die Launcher-Oberfläche untersuchen, konfigurieren und möglichst unmittelbar in ihrer nativen Ausführung überprüfen können. Launcher Studio ist ein Werkzeug für die Entwicklung des Launchers – nicht die Laufzeitoberfläche des Launchers.

Die vorhandenen Funktionen von Lawnchair und Launcher3 sind zunächst zu erhalten. Wir entfernen oder ersetzen keine Funktion, nur weil sie bei einer ersten Sichtung nicht auffällt. Neue Funktionen, visuelle Änderungen und technische Umbauten werden auf dieser Grundlage geplant.

### Woran wir den Projekterfolg messen

1. Der Launcher lässt sich reproduzierbar bauen und auf einem Android-Gerät oder Emulator installieren.
2. Die vorhandenen Kernfunktionen bleiben nutzbar; Änderungen daran sind bewusst geplant und getestet.
3. Homescreen, App-Übersicht, Suche, Ordner, Widgets, Gesten, Einstellungen und Systemintegration funktionieren als zusammenhängendes Produkt.
4. Einstellungen und Layouts bleiben über Neustarts und Updates hinweg erhalten. Backup und Wiederherstellung sind zuverlässig.
5. Das Erscheinungsbild ist konsistent, responsiv und für unterschiedliche Bildschirmgrössen geeignet.
6. Launcher Studio zeigt möglichst die tatsächliche native Oberfläche und kann sichtbare Elemente eindeutig ihren Code-Stellen zuordnen. Wo eine echte native Vorschau im Browser technisch nicht möglich ist, wird das klar als Simulation gekennzeichnet.
7. Jede grössere Änderung ist nachvollziehbar, überprüft und rückgängig zu machen.

---

## 2. Verbindliche Arbeitsregeln

- **Nur im eigenen Repository arbeiten:** `timohallerhaemmig-byte/lawnchair`, Branch `our-launcher-dev`. Das Original-Repository von Lawnchair bleibt unangetastet.
- **Bestand vor Umbau:** Erst Funktionen, Abhängigkeiten und Tests erfassen; danach Änderungen planen. Keine grossflächigen Ersetzungen auf Verdacht.
- **Native Android-Funktionalität hat Vorrang:** Widgets, Gesten, Launcher-Rolle, App-Shortcuts, Systemleisten, Quickstep und andere Betriebssystemfunktionen werden nativ umgesetzt bzw. erhalten.
- **Kleine, zusammenhängende Änderungen:** Ein Arbeitspaket soll einen klaren Zweck haben, einen überschaubaren Diff erzeugen und separat überprüfbar sein.
- **Keine stillen Funktionsverluste:** Bei jeder Änderung wird geprüft, welche bestehenden Funktionen, Einstellungen, Datenbankeinträge, Berechtigungen und Gerätevarianten betroffen sein könnten.
- **Daten sind besonders schützenswert:** Datenbank- und Einstellungsänderungen benötigen einen Migrations- und Rückfallplan. Bestehende Nutzerdaten dürfen nicht leichtfertig überschrieben oder gelöscht werden.
- **Tests gehören zur Implementierung:** Eine Funktion gilt nicht allein deshalb als fertig, weil der Code kompiliert oder die Oberfläche gut aussieht.
- **Technische Grenzen offenlegen:** Nicht ausgeführte Builds, nicht getestete Gerätefunktionen und simulierte Vorschauen werden ausdrücklich als solche bezeichnet.
- **Dokumentation bleibt aktuell:** Architekturentscheidungen, Funktionsinventar, Teststatus und offene Risiken werden laufend ergänzt.

---

## 3. Was die erste Sichtung bereits erkennen lässt

Das Repository enthält mehrere eng gekoppelte Ebenen:

### 3.1 Android-/Launcher3-Grundlage

Im Launcher3-Quellbereich liegen unter anderem Launcher-Lebenszyklus, Workspace, App-Übersicht, Modell und Datenbank, Ordner, Drag-and-drop, Widgets, Geräteprofile, Suche, Zustandsübergänge, Animationen und Barrierefreiheit.

Beispiele wichtiger Einstiegspunkte sind `Launcher.java`, `Workspace.java`, `LauncherModel.kt`, `LoaderTask.java`, `LauncherProvider.java`, die App-Übersicht und die Widget-/Ordner-Pakete.

### 3.2 Lawnchair-Erweiterungen

Im Lawnchair-Quellbereich sind unter anderem eigene Launcher-Integration, Einstellungen und Präferenzen, Gesten, Suche, Icon-Packs und Icon-Formen, Themes und Farben, Schriftarten, Wallpaper-Funktionen, Smartspace/Feed, QSB, Vorhersagen, Hotseat, Taskbar-/Overview-Erweiterungen sowie Backup/Wiederherstellung vorhanden.

Beispiele sind `LawnchairLauncher.kt`, `LawnchairApp.kt`, `GestureController.kt`, die Such- und Theme-Pakete, die Preference-Bereiche und `LawnchairBackup.kt`.

### 3.3 Build, Module und Tests

- Das Projekt nutzt Gradle mit zahlreichen Android-, Kotlin-, Compose- und weiteren Modulen.
- `platform_frameworks_libs_systemui` ist als Git-Submodul eingebunden. Die Submodule müssen beim vollständigen Checkout korrekt verfügbar sein.
- Die Build-Konfiguration unterscheidet unter anderem Lawnchair-, Quickstep- und Distributionsvarianten.
- Es existieren Unit-/Robolectric-, Geräte- und UI-Testbereiche sowie TAPL-Testhilfen.
- Die vorhandene CI baut mehrere APK-Varianten und prüft den Formatierungsstatus.

**Wichtige Einschränkung:** Das ist eine erste Struktur- und Stichprobenanalyse. Es ist noch keine vollständige Funktions-, Sicherheits-, Lizenz-, Build- oder Codeprüfung. Die vollständige Analyse ist Phase 1.

---

## 4. Ablaufplan – Reihenfolge und Arbeitspakete

Die Reihenfolge ist verbindlich. Die Phasen haben bewusst **Abnahmekriterien statt erfundener Kalendertermine**: Erst wenn die Kriterien einer Phase erfüllt sind, gehen wir zur nächsten über. So bauen wir nicht auf ungeprüften Annahmen auf.

### Phase 0 – Arbeitsbasis sichern

**Ziel:** Eine sichere, nachvollziehbare Entwicklungsbasis schaffen.

Arbeitsschritte:
- Fork und Zugriff prüfen.
- Arbeitsbranch `our-launcher-dev` aus `16-dev` erstellen.
- Sicherstellen, dass alle weiteren Arbeiten auf dem Arbeitsbranch stattfinden.
- Diesen Plan im Repository ablegen.

**Status:** Erledigt. Der Fork ist erreichbar, Schreibrechte sind bestätigt und der Arbeitsbranch existiert.

**Abnahme:** Repository und Branch sind eindeutig; Upstream bleibt unverändert; der Plan ist versioniert.

### Phase 1 – Vollständige Bestandsaufnahme und Funktionsinventar

**Ziel:** Vor jeder Funktions- oder Designänderung verstehen, was vorhanden ist und wie es zusammenhängt.

Arbeitsschritte:
1. Repository vollständig erfassen: Verzeichnisse, Module, Gradle-Konfiguration, Source Sets, Manifestdateien, Submodule, Ressourcen und Build-Varianten.
2. Native Start- und Lebenszykluspfade nachvollziehen: Application, Launcher Activity, Launcher-Zustände, Initialisierung und Wiederherstellung.
3. Jede vorhandene Funktion katalogisieren. Für jeden Eintrag erfassen wir:
   - Funktion und Nutzerzweck
   - vorhandene Implementierung und wichtige Dateien/Klassen
   - Einstellungen, Ressourcen, Datenbank- oder Systemabhängigkeiten
   - betroffene Android-Versionen und Gerätebedingungen
   - vorhandene Tests und noch fehlende Tests
   - Status: vorhanden, teilweise vorhanden, fehlerhaft, unklar oder neu zu entwickeln
4. Mindestens diese Funktionsgruppen einzeln prüfen:
   - Homescreen, Seiten, Raster, Hotseat und Platzierung
   - App-Übersicht, App-Listen, Kategorien/Abschnitte und Profile
   - Suche, Suchanbieter, lokale und globale Suchfunktionen
   - Ordner, App-Paare, App-Shortcuts und Kontextmenüs
   - Widgets, Widget-Auswahl, Hinzufügen, Konfiguration und Grössenänderung
   - Drag-and-drop, Neuordnung und Entfernen
   - Gesten, Touch-Verhalten, Animationen und Zustandswechsel
   - Übersicht/Recents, Quickstep und Systemnavigation
   - Themes, Farben, Wallpaper, Icons, Icon-Packs und Schriften
   - Einstellungen, Präferenzspeicherung und Einstellungsnavigation
   - Smartspace, Feed, QSB und Vorhersagen
   - Taskbar, Hotseat-Erweiterungen und weitere Formfaktoren
   - Backup, Wiederherstellung, Datenbank und Migration
   - Barrierefreiheit, Tastaturbedienung, Benachrichtigungspunkte und Systemintegration
5. Teststruktur und CI-Abläufe den jeweiligen Funktionen zuordnen.
6. Offene Fragen, technische Altlasten und Risiken in einer separaten Liste festhalten.

**Ergebnis:** Ein vollständiges Funktionsinventar mit Code-Zuordnung, Abhängigkeiten und Teststatus sowie eine Architekturübersicht.

**Abnahme:** Keine wichtige sichtbare oder systemnahe Bestandsfunktion bleibt unbewertet. Unklare Punkte sind ausdrücklich markiert und nicht als „funktioniert“ eingestuft. Wir besprechen die Inventarliste gemeinsam, bevor wir Funktionen verändern.

### Phase 2 – Referenzzustand bauen und testen

**Ziel:** Wissen, ob und wie die unveränderte Projektbasis gebaut und gestartet werden kann.

Arbeitsschritte:
1. Anforderungen an Entwicklungsumgebung und SDK-Versionen vollständig erfassen.
2. Gradle Wrapper, JDK, Android SDK/Build Tools, lokale Properties und Submodule prüfen.
3. Einen geeigneten Debug-Build der aktuellen Basis ausführen.
4. Build-Fehler von bereits vorhandenen Problemen unterscheiden und dokumentieren.
5. APK auf Emulator oder Gerät installieren, Launcher als Standard-Home-App prüfen und einen manuellen Grundtest durchführen.
6. Bestehende automatisierte Tests und Formatierungsprüfungen ausführen, soweit die Umgebung sie unterstützt.
7. CI-Ergebnis und lokale Ergebnisse vergleichen.

**Ergebnis:** Reproduzierbarer Ausgangszustand mit dokumentiertem Build-Befehl, Build-Variante, Umgebung und bekannten Fehlern.

**Abnahme:** Wir können eine unveränderte Referenzversion bauen und starten oder haben alle Blocker so genau dokumentiert, dass sie gezielt behoben werden können. Ohne diesen Schritt können spätere Build-Fehler nicht zuverlässig unseren Änderungen zugeordnet werden.

### Phase 3 – Anforderungen und Produktgestaltung festlegen

**Ziel:** Aus dem Funktionsinventar und deinen Vorstellungen eine eindeutige Produkt- und Designrichtung ableiten.

Arbeitsschritte:
1. Nutzerabläufe definieren: erster Start, Homescreen-Alltag, App finden, App organisieren, Widget hinzufügen, Launcher anpassen, Suche verwenden und Fehler beheben.
2. Muss-Funktionen von optionalen Erweiterungen trennen.
3. Designsystem festlegen: Farben, Typografie, Formen, Abstände, Raster, Oberflächen, Zustände und Animationen.
4. Responsive Regeln für kleine und grosse Smartphones, Tablets, faltbare Geräte, Querformat und unterschiedliche Display-Dichten definieren.
5. Bedienung, Kontrast, Schriftvergrösserung und Barrierefreiheit berücksichtigen.
6. Vorhandene Lawnchair- und Android-Designsysteme prüfen und bewusst entscheiden, was erhalten, angepasst oder neu gestaltet wird.

**Ergebnis:** Abgestimmte Funktionsprioritäten, Nutzerabläufe, Designregeln und eine visuelle Referenz.

**Abnahme:** Die Hauptansichten und ihre Interaktionen sind ausreichend beschrieben, bevor wir sie implementieren. Grössere Designentscheidungen werden mit dir abgestimmt.

### Phase 4 – Technische Zielarchitektur und Änderungsschnitt

**Ziel:** Festlegen, wo neue Funktionen hingehören und wie native Launcher-Komponenten, Einstellungen, Daten und Launcher Studio zusammenarbeiten.

Arbeitsschritte:
1. Bestehende Launcher3-/Lawnchair-Grenzen und Erweiterungspunkte dokumentieren.
2. Entscheiden, welche bestehenden Komponenten unverändert bleiben, welche erweitert und welche gezielt ersetzt werden.
3. Datenhaltung, Präferenzsystem, Migrationen und zentrale Zuständigkeiten festlegen.
4. Schnittstellen zwischen nativer App und Launcher Studio definieren.
5. Debug-/Preview-Mechanismen, Identifikation von UI-Elementen und zulässige Steuerungsmöglichkeiten prüfen.
6. Abhängigkeiten, Risiken und Rückfallmöglichkeiten pro Änderung dokumentieren.

**Ergebnis:** Architekturübersicht mit Komponenten, Datenflüssen und konkreten Implementierungspaketen.

**Abnahme:** Für jede geplante Änderung ist klar, in welchem Modul sie erfolgt, welche Bestandsfunktionen betroffen sind und wie sie getestet wird.

### Phase 5 – Nativen Launcher in stabilen Funktionspaketen weiterentwickeln

**Ziel:** Die Kernabläufe zuerst zuverlässig machen. Bestehende Funktionen werden übernommen und bei Bedarf verbessert, nicht grundlos neu geschrieben.

Empfohlene Reihenfolge:

**5.1 Homescreen und Arbeitsfläche**
- Seiten, Raster, Icons, Widgets, Hotseat, Layout und Ausrichtung
- Platzieren, Verschieben, Ordnen und Entfernen von Elementen
- Langdruck, Kontextaktionen, Editierzustände und Animationen

**5.2 App-Übersicht und App-Verwaltung**
- App-Liste, Scrollen, Abschnitte und Profile
- App-Start, App-Informationen, Shortcuts und Kontextaktionen
- Verhalten beim Installieren, Aktualisieren und Entfernen von Apps

**5.3 Ordner und App-Paare**
- Erstellen, Öffnen, Schliessen, Benennen und Umordnen
- Zustände, Animationen und Wiederherstellung nach Neustart

**5.4 Suche**
- Suchfeld und Suchzustände
- App-Suche sowie die vorhandenen lokalen/globalen Anbieter
- Berechtigungen, leere Ergebnisse, Fehlerzustände und Tastaturbedienung

**5.5 Widgets**
- Widget-Picker, Hinzufügen, Binden, Konfigurieren, Verschieben und Skalieren
- Verhalten bei nicht verfügbaren oder entfernten Widgets
- echte native Widget-Hosts und Systemfreigaben

**5.6 Gesten, Animationen und Navigation**
- Gesten-Konfiguration und Handler
- Übergänge zwischen Homescreen, App-Übersicht und Übersicht
- Rückwärts-/Systemnavigation, Konflikte zwischen Gesten und Barrierefreiheit

**5.7 Recents und Systemintegration**
- Quickstep/Recents, Taskbar und zugehörige Systemdienste
- Launcher-Rolle, App-Shortcuts, Benachrichtigungspunkte und Systemleisten
- Einschränkungen je Android-Version, Root-/Systemberechtigung und Gerätehersteller

Jedes Paket erhält vor der Umsetzung konkrete Akzeptanztests. Die tatsächliche Reihenfolge kann innerhalb dieser Phase angepasst werden, wenn Phase 1 Abhängigkeiten aufzeigt.

**Abnahme:** Die Hauptabläufe funktionieren auf den vereinbarten Testgeräten ohne Regressionen in den bereits freigegebenen Paketen.

### Phase 6 – Personalisierung, Einstellungen und visuelle Qualität

**Ziel:** Anpassbarkeit und ein konsistentes Erscheinungsbild vollständig und zuverlässig integrieren.

Arbeitsschritte:
- Einstellungsstruktur und Navigation vereinheitlichen.
- Themes, Systemfarben, dynamische Farben und eigene Farboptionen prüfen.
- Icons, Icon-Packs, Icon-Formen und thematische Icons testen.
- Schriftarten und typografische Skalierung prüfen.
- Wallpaper-Farben, Wallpaper-Integration und zugehörige Oberflächen prüfen.
- QSB, Smartspace/Feed, Vorhersagen, Hotseat- und Taskbar-Modi integrieren.
- Responsive Layouts, Animationen und UI-Zustände auf reale Geräte abstimmen.
- Jede Einstellung auf Persistenz, sinnvolle Standardwerte und Wechselwirkungen prüfen.

**Abnahme:** Einstellungen wirken tatsächlich auf die vorgesehenen nativen Komponenten, bleiben nach Neustart erhalten und erzeugen keine widersprüchlichen Zustände.

### Phase 7 – Daten, Migration, Backup und Zuverlässigkeit

**Ziel:** Nutzerdaten schützen und die App auch nach Updates und Fehlerfällen stabil halten.

Arbeitsschritte:
- Launcher-Datenbank und Lawnchair-eigene Datenhaltung vollständig dokumentieren.
- Datenbank- und Präferenzmigrationen planen und testen.
- Backup-/Restore-Abläufe und unterstützte Backup-Formate prüfen.
- Abbruch, beschädigte Dateien, fehlenden Speicherplatz und Wiederherstellungsfehler testen.
- App-Updates, Neuinstallation, Prozessneustart und Geräte-Neustart prüfen.
- Berechtigungen, private/work profiles und sensible Datenflüsse überprüfen.

**Abnahme:** Ein Update oder eine Wiederherstellung zerstört kein vorhandenes Layout oder wichtige Einstellungen. Fehlerfälle sind erkennbar und führen nicht zu stiller Datenbeschädigung.

### Phase 8 – Launcher Studio planen und implementieren

**Ziel:** Eine echte Entwicklungsoberfläche schaffen, die eng mit dem nativen Launcher verbunden ist.

Die Browseroberfläche wird erst nach der Bestandsaufnahme und Architekturentscheidung umgesetzt, damit sie nicht zu einem unabhängigen Mock-up wird.

**8.1 Technische Machbarkeit und Schnittstellen**
- Prüfen, welche nativen Zustände und Ansichten über Emulator/Gerät beobachtet werden können.
- Wege für Screenshots, Live-Bildübertragung, Geräteverbindung und Debug-Steuerung vergleichen.
- stabile IDs/Metadaten für relevante native UI-Elemente und deren Quellcode-Zuordnung definieren.
- festlegen, welche Einstellungen sicher aus Studio veränderbar sein dürfen.

**8.2 Studio-Grundgerüst**
- Browserbasierte Arbeitsoberfläche mit Projekt-/Gerätestatus
- Navigationsbereich für Ansichten und Komponenten
- zentrale Vorschau mit klar gekennzeichnetem Gerät und Formfaktor
- Eigenschaften-/Inspektorbereich mit Code-Zuordnung
- Status, Logs und Testresultate

**8.3 Codegekoppelte Vorschau**
- native Vorschau möglichst aus laufendem Emulator/Gerät beziehen
- Auswahl eines Elements zeigt seine native Komponente und zugehörige Quelldateien
- Änderungen an unterstützten Eigenschaften werden kontrolliert in die App zurückgespielt
- simulierte Elemente und nicht verfügbare native Funktionen sichtbar kennzeichnen

**8.4 Iterativer Entwicklungsablauf**
- Änderung aus Studio auslösen
- native App neu laden bzw. aktualisieren
- tatsächlichen Zustand prüfen
- Testergebnis und Fehler anzeigen
- Änderung erst nach erfolgreicher Prüfung als abgeschlossen markieren

**Wichtige technische Grenze:** Eine Browserseite kann native Android-Widgets, Systemleisten, Launcher-Gesten, Window-Insets und Quickstep nicht vollständig selbst ausführen. Für diese Bereiche braucht Studio eine echte Geräte-/Emulator-Vorschau. Eine reine Browserdarstellung darf nie als vollständige native Funktionsprüfung ausgegeben werden.

**Abnahme:** Studio ist mit dem Projekt verbunden, kann relevante native Ansichten korrekt darstellen oder ihre Grenzen eindeutig angeben, zeigt belastbare Code-Zuordnungen und unterstützt einen nachvollziehbaren Test-/Änderungsablauf.

### Phase 9 – Umfassende Qualitätssicherung

**Ziel:** Sicherstellen, dass alle Teile einzeln und als Gesamtsystem funktionieren.

Prüfbereiche:
- Unit- und vorhandene Modul-Tests
- Instrumentierungs- und UI-Tests/TAPL
- Build und Formatierungs-/Lint-Prüfungen
- Homescreen, App-Übersicht, Suche, Ordner, Widgets und Drag-and-drop
- Gesten, Navigation, Animationen und Systemleisten
- Themes, Icons, Wallpaper, Schriftarten und Einstellungen
- Datenbank, Migration, Backup und Restore
- Berechtigungen, Profile, App-Updates und Neustarts
- Hoch-/Querformat, verschiedene Auflösungen und Display-Dichten
- kleine und grosse Displays, Tablet und faltbare Geräte, soweit verfügbar
- Performance, Speicherverbrauch, Abstürze und Startzeit
- Launcher Studio: Verbindung, Vorschau, Zuordnung, Steuerung und Fehleranzeige

**Abnahme:** Keine offenen kritischen Fehler. Bekannte Einschränkungen sind dokumentiert. Für alle freigegebenen Kernfunktionen existiert ein nachvollziehbarer Testnachweis.

### Phase 10 – Release-Vorbereitung

**Ziel:** Eine kontrolliert installierbare und wartbare Version bereitstellen.

Arbeitsschritte:
- geeignete Build-Variante und unterstützte Android-Versionen festlegen
- Versionsnummer, Paket-ID, App-Name und Update-Verhalten prüfen
- Debug- und Release-Signierung sauber trennen
- APK bauen, installieren und Upgrade-Pfad testen
- Release-Notizen, bekannte Einschränkungen und Backup-Hinweise erstellen
- Freigabe und Veröffentlichung nur nach ausdrücklicher gemeinsamer Entscheidung

**Abnahme:** Ein sauberer Release-Build ist erstellt und auf den vereinbarten Geräten geprüft. Es wird nichts ungefragt veröffentlicht.

### Phase 11 – Wartung und Ausbau

**Ziel:** Das Projekt langfristig stabil halten.

- Lawnchair-/Android-Änderungen und API-Kompatibilität beobachten.
- Abhängigkeiten und Sicherheitsupdates prüfen.
- Regressionstests bei jeder grösseren Änderung ausführen.
- Funktionsinventar, Architektur und Studio-Codezuordnungen aktuell halten.
- Neue Funktionen über denselben Planungs-, Implementierungs- und Testablauf einführen.

---

## 5. Funktionsgruppen und Priorität

Die folgende Priorisierung bestimmt die Reihenfolge, nicht den endgültigen Funktionsumfang:

| Priorität | Bereich | Regel |
|---|---|---|
| P0 | Build, Datenbestand, Launcher-Start, Systemintegration | Muss stabil und geschützt sein; Blocker für weitere Arbeiten |
| P1 | Homescreen, App-Übersicht, Suche, Ordner, Widgets, Drag-and-drop, Gesten | Zentrale Launcher-Erfahrung; vor optischen Details absichern |
| P1 | Einstellungen, Themes, Icons, Wallpaper, Backup/Restore | Muss zuverlässig mit nativen Funktionen und gespeicherten Daten arbeiten |
| P1 | Recents/Quickstep, Profile, Barrierefreiheit | Nach Geräte-/Android-Kompatibilität priorisieren und Grenzen dokumentieren |
| P2 | Erweiterte Personalisierung, Vorhersagen, Feed/Smartspace, Taskbar und Zusatzfunktionen | Nach Bestandsaudit und Kernstabilität verbessern |
| P2 | Launcher Studio | Parallel konzeptionell vorbereiten; die echte Codekopplung nach Architekturfreigabe bauen |
| P3 | Zusätzliche Komfortfunktionen und Experimente | Erst nach stabiler Basis und klarer Nutzerpriorität |

**P0/P1 bedeuten nicht, dass Lawnchair-Funktionen neu erfunden werden müssen.** Wenn die bestehende Funktion bereits gut funktioniert, besteht die Aufgabe darin, sie zu erhalten, sauber zu integrieren und mit Tests abzusichern.

---

## 6. Unser gemeinsamer Arbeits- und Kommunikationsablauf

Damit du jederzeit eingreifen und Entscheidungen treffen kannst, arbeiten wir nach einem festen Rhythmus.

### Vor jedem Arbeitspaket
Ich halte intern und bei grösseren Entscheidungen sichtbar fest:
- Was genau soll sich ändern?
- Welches Nutzerproblem lösen wir?
- Welche Dateien und Module sind betroffen?
- Welche vorhandenen Funktionen könnten beeinflusst werden?
- Wie werden wir das Ergebnis testen?

Bei grossen Design- oder Architekturentscheidungen zeige ich dir die Alternativen mit Vor- und Nachteilen und warte deine Entscheidung ab. Kleine, risikoarme technische Schritte kann ich innerhalb der abgestimmten Richtung selbstständig umsetzen.

### Während der Umsetzung
- Ein klar abgegrenztes Arbeitspaket nach dem anderen.
- Keine unnötigen Änderungen an nicht betroffenen Dateien.
- Bei unerwarteten Abhängigkeiten zuerst untersuchen, statt Workarounds einzubauen.
- Bei einem echten Blocker transparent melden, was fehlt und welche Optionen es gibt.

### Nach jedem Arbeitspaket
Du erhältst einen nachvollziehbaren Bericht mit:
1. Was geändert wurde und warum.
2. Welche Dateien/Module betroffen sind.
3. Welche Tests ausgeführt wurden.
4. Was bestanden, fehlgeschlagen oder nicht testbar war.
5. Welche bekannten Risiken oder offenen Punkte bleiben.
6. Welches Arbeitspaket als Nächstes folgt.

Änderungen werden in überschaubaren Commits auf `our-launcher-dev` gesichert. Ein Commit ist kein Ersatz für Tests und bedeutet nicht automatisch, dass eine Funktion fertig ist.

### Deine Eingriffsmöglichkeiten
Du kannst jederzeit:
- eine Funktion priorisieren oder zurückstellen,
- eine Designrichtung ändern,
- eine Umsetzung stoppen oder zurückrollen lassen,
- zusätzliche Anforderungen nennen,
- einen Fehler oder ein unerwünschtes Verhalten melden.

Deine Rückmeldungen werden in den Plan bzw. das Funktionsinventar übernommen. Bereits gemeinsam festgelegte Anforderungen frage ich nicht wiederholt ab.

---

## 7. Definition of Done – wann ist etwas wirklich fertig?

Ein Arbeitspaket gilt erst als abgeschlossen, wenn alle zutreffenden Punkte erfüllt sind:

- [ ] Erwartetes Nutzerverhalten ist klar beschrieben.
- [ ] Änderung passt zur bestehenden Architektur.
- [ ] Betroffene Bestandsfunktionen wurden geprüft.
- [ ] Fehler-, Lade-, Leer- und Berechtigungszustände sind berücksichtigt.
- [ ] Daten und Einstellungen bleiben korrekt erhalten.
- [ ] Relevante automatisierte Tests sind ergänzt oder angepasst.
- [ ] Build, Formatierung und passende Tests sind erfolgreich – oder ein nicht behebbarer Blocker ist klar dokumentiert.
- [ ] Die Funktion wurde auf Emulator/Gerät manuell geprüft, wenn sie native Interaktion betrifft.
- [ ] Codeänderung wurde selbst überprüft; unnötige Änderungen wurden entfernt.
- [ ] Dokumentation und Status sind aktualisiert.

Ein Test, der nicht ausgeführt werden konnte, wird als **nicht getestet** markiert – niemals als bestanden.

---

## 8. Meilensteine und Freigabepunkte

| Meilenstein | Inhalt | Freigabekriterium |
|---|---|---|
| M0 | Repository und Arbeitsbranch | Erledigt |
| M1 | Vollständiges Funktionsinventar und Architekturübersicht | Du kannst Umfang und Bestand nachvollziehen; offene Fragen sind sichtbar |
| M2 | Reproduzierbarer Basis-Build und Referenztest | Unveränderte Ausgangsversion lässt sich bauen/starten oder Blocker sind geklärt |
| M3 | Anforderungen und Designrichtung | Hauptabläufe und gestalterische Richtung sind abgestimmt |
| M4 | Technische Zielarchitektur | Änderungsorte, Datenflüsse, Studio-Schnittstellen und Tests sind festgelegt |
| M5 | Native Kernfunktionen | Kernabläufe funktionieren und sind regressionsgeprüft |
| M6 | Personalisierung und Datenzuverlässigkeit | Einstellungen, Migration, Backup und Restore sind geprüft |
| M7 | Launcher Studio | Codegekoppelte native Vorschau und nachvollziehbarer Entwicklungsablauf funktionieren |
| M8 | Gesamtsystem-QA | Kritische Tests bestanden; bekannte Einschränkungen dokumentiert |
| M9 | Release-Kandidat | Installierbarer Build geprüft und von dir freigegeben |

---

## 9. Aktueller Stand und unmittelbar nächster Schritt

**Erledigt**
- Fork eingerichtet und Schreibrechte geprüft.
- Arbeitsbranch `our-launcher-dev` angelegt.
- Repository-Struktur, zentrale Build-Konfiguration, Submodul-Verweis, CI-Workflow und erste native Funktionsbereiche gesichtet.
- Dieser Projekt- und Funktionsplan erstellt.

**Noch nicht erledigt**
- vollständiges Funktionsinventar
- vollständige Architektur- und Abhängigkeitsanalyse
- Referenz-Build und Geräteprüfung
- Änderungen an Launcher-Funktionen
- Launcher-Studio-Implementierung
- APK-Erstellung oder Release

**Nächster konkreter Arbeitsschritt: Phase 1.** Ich erstelle zuerst eine detaillierte Funktionsmatrix, die jede Funktion mit ihren Code-Einstiegspunkten, Einstellungen, Datenflüssen, Android-Abhängigkeiten und vorhandenen Tests verbindet. Diese Matrix wird die eigentliche technische Landkarte, auf der alle späteren Änderungen beruhen.

---

## 10. Änderungsprotokoll des Plans

| Version | Datum | Änderung |
|---|---|---|
| 1.0 | 23.12.2026 | Erste verbindliche Projektphasen, Funktionsgruppen, Qualitätskriterien und Interaktionsablauf festgelegt. |


---

## 11. Verbindliche Qualitätsgrundsätze – Ergänzung 1.1

Diese Regeln gelten ab sofort für alle Phasen und haben Vorrang vor einer schnellen Fertigmeldung.

### 11.1 Kein Try-and-Fail als Arbeitsmethode

- Keine Implementierung auf Basis unbestätigter Annahmen, wenn die betroffene Code-Stelle, Schnittstelle oder Abhängigkeit geprüft werden kann.
- Vor dem Schreiben: relevante Implementierungen, Aufrufer, Datenflüsse, Build-Konfiguration und vorhandene Tests lesen.
- Vor einem Architekturentscheid: Alternativen, technische Grenzen, Ausfallmodi und Rückfallweg bewerten.
- Vor dem Ändern: ein klares Soll-Verhalten und messbare Akzeptanzkriterien definieren.
- Nach dem Ändern: Diff kontrollieren, Tests ausführen und tatsächliche Ergebnisse dokumentieren.
- Fehlgeschlagene Tests werden analysiert und gezielt behoben; nicht durch zufällige Änderungen oder das Abschalten von Prüfungen umgangen.
- Wenn die technische Umgebung eine Prüfung nicht ermöglicht, wird das als offene Prüfung dokumentiert. Es wird nicht behauptet, sie sei bestanden.

### 11.2 Analyse vor Übernahme oder Neuentwicklung

Für jede Bestandsfunktion wird eine Übernahmeentscheidung dokumentiert:
- direkt übernehmen,
- übernehmen und gezielt erweitern,
- nur unter bestimmten Android-/Gerätebedingungen übernehmen,
- ersetzen (mit Begründung und Migrationsplan),
- neu entwickeln (wenn keine geeignete Bestandsfunktion vorhanden ist).

Eine Neuentwicklung ist nur dann gerechtfertigt, wenn der Bestand den abgestimmten Bedarf nachweislich nicht erfüllt. Funktionsverlust, API-Inkompatibilität, Berechtigungen, Herstellerunterschiede, externe Provider, Datenmigration und Lizenzbedingungen werden einzeln betrachtet.

### 11.3 Studio ist ein Entwicklungswerkzeug, kein Launcher-Ersatz

- Die Browseroberfläche darf keine native Android-Funktion vortäuschen.
- Native Laufzeitansichten werden möglichst von einem echten Emulator/Gerät bezogen.
- Modellbasierte Vorschau, Screenshot-Spiegelung und Simulation sind im Studio klar getrennte Modi.
- Exakte Code-Zuordnungen erscheinen nur mit nachvollziehbarem Beleg (z. B. geprüfte Ressourcen-ID, View-Metadaten oder später ein expliziter Debug-Tag).
- Unbekannte Zuordnungen bleiben unbekannt; Dateipfade werden nicht geraten.
- Schreibzugriffe auf Launcher-Code, Einstellungen und Datenbanken benötigen einen separaten Freigabe-, Diff-, Validierungs- und Rückfallprozess.

### 11.4 Verbindlicher Qualitätsablauf pro Änderung

1. **Verstehen:** Bestand und Aufrufer lesen; betroffene Funktion und Abhängigkeiten erfassen.
2. **Planen:** Lösung und Alternativen abwägen; Testfälle vorab festlegen.
3. **Umsetzen:** kleine, isolierte Änderung ohne unnötige Nebenwirkungen.
4. **Prüfen:** Syntax, Typen, Build, Unit-/Integrationstests und Geräteverhalten passend zum Änderungstyp.
5. **Selbstreview:** Diff, Fehlerpfade, Berechtigungen, Datenintegrität, Accessibility und responsive Verhalten kontrollieren.
6. **Dokumentieren:** Ergebnis, Testnachweis, Einschränkungen und Folgearbeiten festhalten.
7. **Freigeben:** bei grossen Architektur- oder Designentscheidungen Rücksprache mit dem Nutzer halten.

### 11.5 Studio-Sicherheitsregeln

- Studio standardmässig nur lokal an 127.0.0.1 binden.
- Keine offenen Netzwerk- oder Cloud-Endpunkte ohne ausdrückliche Entscheidung.
- ADB nur für aktuell erkannte und vom Nutzer ausgewählte Geräte verwenden.
- Keine frei formulierbaren Shell-Kommandos aus dem Browser entgegennehmen.
- Eingaben auf explizit erlaubte Aktionen und geprüfte Koordinaten beschränken.
- UI-Hierarchie als nicht vertrauenswürdige Eingabe behandeln; XML sicher parsen und Text nie als HTML einsetzen.
- Keine Projektdateien, Launcher-Einstellungen oder Nutzerdaten ohne expliziten Schreibworkflow ändern.
- Geräte- und Browserverbindungen, Berechtigungen und Fehlerzustände sichtbar machen.

---

## 12. Ergänzung des Arbeitsplans: Übernahmeanalyse und Studio

### Phase 1A – Übernahmeanalyse des Lawnchair-/Launcher3-Bestands

Zusätzlich zum Funktionsinventar:
- die vollständigen Modul- und Source-Set-Grenzen abbilden,
- Launcher3-Kern, Lawnchair-Erweiterungen, Quickstep, Widget-Picker, SystemUI-/Window-Management-Abhängigkeiten trennen,
- für jede Funktion konkrete Klassen, Ressourcen, Manifest-Einträge, Einstellungen, Datenmodelle und Tests erfassen,
- prüfen, welche Bestandteile direkt übernommen werden können und welche System-/Gerätebedingungen besitzen,
- Drittanbieter-Abhängigkeiten und Lizenzpflichten vor einer Release-Entscheidung prüfen,
- eine Funktionsmatrix mit Belegstellen und Konfidenz erstellen.

**Abnahme:** Jede Kernfunktion besitzt eine begründete Übernahmeentscheidung; ungeprüfte Bereiche sind ausdrücklich markiert.

### Phase 1B – Studio-Architektur und technische Machbarkeit

- Native LauncherPreviewRenderer-Vorschau und echte Geräte-Screenshot-Spiegelung klar trennen.
- ADB-Verbindung, Geräteauswahl, Screen-Capture, Touch-Eingaben und UIAutomator-Hierarchie prüfen.
- Exakte UI-zu-Code-Zuordnung nur auf Basis nachweisbarer Ressourcen-IDs oder expliziter Debug-Metadaten zulassen.
- Browsergrenzen bei Widgets, Quickstep, Systemleisten, Insets und Animationen dokumentieren.
- Sicherheitsgrenzen, Fehlerzustände und Teststrategie festlegen.

### Phase 8A – Studio-Grundversion

Lieferumfang:
- lokaler Browser-Server,
- Geräte-/Emulator-Erkennung über ADB,
- echter Gerätescreenshot mit automatischer Aktualisierung,
- kontrollierte Tap-/Swipe-Eingabe und freigegebene Systemtasten,
- UIAutomator-Hierarchie-Inspektor,
- geprüfter Funktions-Quellindex,
- lokale Sicherheitsgrenzen und automatisierte Tests.

**Abnahme:** Unit-/API-Tests bestanden; Startanleitung nachvollziehbar; reale Geräteprüfung separat nachgewiesen.

### Phase 8B – Studio-Integration und Ausbau

Erst nach der Grundversion:
- Launcher-spezifische Debug-IDs/Metadaten ergänzen,
- Zuordnung von UI-Knoten zu Kotlin-/Java-/Compose-Komponenten erweitern,
- native LauncherPreviewRenderer-Vorschau in Studio als separates Layout-/Geräteprofil-Werkzeug anbinden,
- Gerätestatus, Logs, Testresultate und Build-Artefakte integrieren,
- Änderungen über kontrollierte Diffs, Tests und explizite Bestätigung anwenden,
- Hot Reload nur dort einführen, wo es technisch reproduzierbar und sicher möglich ist.

**Abnahme:** Keine simulierte Funktion wird als native Laufzeitfunktion ausgegeben; Änderungen sind nachvollziehbar und rücknehmbar.

### Aktueller Zusatzstatus zum 23.12.2026

- Die Bestandsstruktur wurde mit dem rekursiven Git-Baum erfasst; die Übernahmeanalyse ist begonnen, aber noch nicht vollständig.
- Die ersten 12 grossen Funktionsgruppen sind in einem Studio-Quellindex beschrieben. Das ist eine Arbeitslandkarte, noch kein vollständiges Funktionsinventar.
- Eine lokale Studio-Grundversion wurde im Repository angelegt. Sie wurde noch nicht auf einem real verbundenen Android-Gerät ausgeführt.
- Die automatisierte Studio-Testpipeline muss nach dem ersten Push ausgewertet werden.
- Es wurde kein Android-Launcher-Code, keine Launcher-Datenbank und keine Nutzer-Einstellung geändert.
- Noch kein APK-Build oder Geräte-/Emulator-Abnahmetest für diese Änderung wurde ausgeführt.

### Änderungsprotokoll

| Version | Datum | Änderung |
|---|---|---|
| 1.1 | 23.12.2026 | Qualitätsgrundsätze gegen Try-and-Fail, belegbasierte Übernahmeanalyse, Studio-Sicherheitsregeln und Studio-Phasen ergänzt. |
| 1.2 | 23.12.2026 | Arbeitsmodell präzisiert: Lawnchair erhalten, Oberfläche zuerst ändern, Chat als direkter GitHub-Programmierkanal; native Gerätetests bleiben separate Abnahme. |


### Studio-Statusnachtrag 0.1 – Prüfstand

- Die Studio-Testdatei enthält derzeit 14 automatisierte Testfälle für Geräteparser, Displaygrössen, Eingabevalidierung, lokale API, Cross-Origin-Schutz, Screenshot, Hierarchie und Geräteaktionen.
- Die dedizierte GitHub-Actions-Workflow-Datei liegt unter .github/workflows/launcher-studio.yml und enthält Syntax-, JSON- und Node-Testschritte.
- Für den aktuellen Branch-Head wurde über die verfügbare GitHub-Abfrage noch kein Workflow-Lauf zurückgegeben. Der Status der automatisierten Ausführung ist deshalb **offen**, nicht bestanden.
- Ein lokaler Testlauf war in dieser Arbeitsumgebung nicht möglich, weil die Repository-Dateien nicht in eine lokale Node-Testumgebung übertragen werden konnten (ausgehende Namensauflösung zu GitHub war nicht verfügbar).
- Die Pfadprüfung des Quellindex ist erfolgt: 101 referenzierte Code-/Layout-/Testpfade, davon 101 im aktuellen Git-Baum vorhanden.
- Ein echter ADB-Gerätetest ist weiterhin offen und setzt ein angeschlossenes, freigegebenes Gerät oder einen Emulator voraus.

---

## 13. Verbindliches Arbeitsmodell: Oberfläche zuerst, Lawnchair erhalten

### 13.1 Grundentscheidung

**Lawnchair 16 / Launcher3 bleibt unser Launcher.** Wir bauen keinen neuen Launcher neben Lawnchair und portieren nicht dessen Funktionen in eine eigene App.

Der Normalfall ist eine gezielte Änderung der bestehenden Oberfläche. Vorhandene Funktionalität, Gesten, Launcher-Zustände, Datenmodelle, Datenbank, Berechtigungen, Widgets, Suche, Quickstep und Systemeinstellungen bleiben erhalten.

### 13.2 Was geändert werden darf

- Layouts, Abstände, Grössen, Typografie, Farben, Formen, Icons und visuelle Hierarchie.
- Bestehende Views oder Compose-Oberflächen dort, wo die gewünschte Gestaltung es erfordert.
- Zustandsdarstellung und Animationen, sofern Verhalten und Bedienbarkeit erhalten bleiben.
- Kleine technische Anpassungen, die für die Oberfläche zwingend notwendig sind.

### 13.3 Was nicht ohne Not geändert wird

- Launcher3-/Lawnchair-Kernlogik und Lebenszyklus.
- Workspace-, Ordner-, App-, Widget- und Suchmodelle.
- Datenbank-Schema, Speicherung, Migration und Backup.
- Android-Manifest, Permissions, Intents und Systemintegration.
- Gesten- und Quickstep-Verhalten.
- Bibliotheken, Build-Module und Abhängigkeiten.

Jede solche Änderung braucht einen konkreten technischen Grund, eine Untersuchung der Folgen und passende Regressionstests. Ein gewünschter visueller Effekt allein rechtfertigt keinen unnötigen Umbau der Kernarchitektur.

### 13.4 Standardablauf für jeden Änderungswunsch im Chat

1. Der Nutzer beschreibt die gewünschte Oberfläche oder das gewünschte Verhalten in normaler Sprache und kann Screenshots oder Referenzbilder anhängen.
2. Der Assistent untersucht die betroffenen bestehenden Screens, Ressourcen, Views/Compose-Komponenten, Aufrufer und Tests direkt im GitHub-Repository.
3. Der Assistent legt vor der Änderung fest, welche vorhandenen Bausteine weiterverwendet werden und welche kleinstmögliche Änderung nötig ist.
4. Die Umsetzung erfolgt direkt auf dem Branch our-launcher-dev. Keine Aufforderung an den Nutzer, Code manuell einzufügen oder Dateien lokal zu bearbeiten.
5. Der Assistent kontrolliert den Git-Diff, prüft betroffene Interaktionen und führt verfügbare automatisierte Tests bzw. CI-Prüfungen aus.
6. Der Assistent berichtet den Commit, die tatsächlich ausgeführten Prüfungen und alle offenen Gerätetests. Nicht durchgeführte Prüfungen werden niemals als bestanden dargestellt.

### 13.5 Native Laufzeit und Chat

Der Chat ist unser Arbeits- und Programmierkanal: Quellcode kann direkt im GitHub-Branch untersucht und geändert werden. Eine native Android-Laufzeit kann dagegen nicht innerhalb des Chatfensters ausgeführt werden.

Daraus folgt:
- Für die normale Oberflächenentwicklung ist kein lokales Setup des Nutzers erforderlich.
- Quellcode-Reviews, Layoutänderungen, Commits und verfügbare CI-Builds laufen direkt über GitHub.
- Für echte Geräteeigenschaften, Widgets, Systemleisten, Quickstep und Touch-Verhalten ist später ein Emulator oder Android-Gerät als Laufzeit-Testziel nötig.
- Screenshots können im Chat als Referenz eingebracht und von dort aus in konkrete Änderungen übersetzt werden.
- Launcher Studio ist ein optionales Werkzeug zur Gerätebeobachtung und Inspektion, keine Voraussetzung für die Zusammenarbeit und kein Ersatz für den nativen Launcher.

### 13.6 Abnahmeprinzip

Eine Oberflächenänderung ist erst abgeschlossen, wenn sie:
- auf der vorhandenen Lawnchair-Architektur aufbaut,
- keine unbeabsichtigten Funktionsverluste verursacht,
- auf relevanten Bildschirmgrössen geprüft ist,
- die betroffenen Zustände und Interaktionen berücksichtigt,
- durch einen nachvollziehbaren GitHub-Diff und einen Commit dokumentiert ist,
- ihren Teststatus ehrlich ausweist.

**Priorität des Projekts:** 1. Lawnchair-Funktionalität bewahren, 2. die gewünschte Oberfläche sauber umsetzen, 3. nur zwingend notwendige technische Anpassungen vornehmen, 4. zusätzliche Entwicklungswerkzeuge wie Launcher Studio ergänzen.
