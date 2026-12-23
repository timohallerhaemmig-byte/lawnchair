# Homescreen – visuelle Leitlinie und Umsetzungsplan

**Referenz:** Vom Nutzer bereitgestelltes Glassmorphism-/Modern-UI-Bild  
**Zielsystem:** Lawnchair 16 / Launcher3, native Android-Oberfläche  
**Status:** Umsetzung begonnen; native Laufzeitprüfung noch offen

## Verbindliche visuelle Richtung

- Die persönliche Wallpaper-Fläche bleibt sichtbar und bleibt vom Nutzer kontrolliert. Sie ist die eigentliche Farbgrundlage.
- Dock, Ordner und andere launcher-eigene Flächen dürfen die Referenz mit transluzenten, weichen, grosszügig gerundeten Glasoberflächen aufgreifen.
- Farbgebung bleibt zurückhaltend: Wallpaper-/Systemfarbe als leichte Tönung, helle Kontur, keine undurchsichtigen Kartenstapel.
- Icons, Beschriftungen und Widgets müssen auch auf hellen und unruhigen Wallpapers lesbar bleiben.
- Das Erscheinungsbild passt sich an Hochformat, Querformat, Tablets und Foldables an; es werden keine festen Pixelpositionen aus dem Referenzbild übernommen.

## Produktwahrheit und Funktionsgrenzen

Die Referenz enthält illustrative Fortschritts-, Datums-, Zitat- und Musikkarten. Sie sind keine nachgewiesenen Lawnchair-Funktionen und werden nicht mit statischen Beispieldaten nachgebaut.

- Android-Widgets bleiben echte, vom Nutzer hinzugefügte und konfigurierte App-Widgets.
- Workspace-Icons, Ordner, App-Paare, App-Übersicht, Suche und Gesten bleiben native Lawnchair-/Launcher3-Funktionen.
- Das Dock behält seine vorhandenen Icons, Seiten, QSB-/Suchanbieter und Drag-and-drop-Bedienung.
- Kein neues Overlay darf Touch-Ereignisse, Widget-Resize, Drag-and-drop oder Zustandswechsel abfangen.

## Umsetzungsskript

### Schritt 0 – Bestand sichern und Grenzen verstehen
- Aktuellen Branch-Head und alle betroffenen Dateien lesen.
- Bestehende Launcher-Komponenten, Preference-Keys und Layout-/DeviceProfile-Flüsse nachweisen.
- Vor Änderungen das erwartete Verhalten und die Rückfallmöglichkeit festlegen.

### Schritt 1 – Dock als erste native Glasfläche
- Bestehende Hotseat-Hintergrundfunktion wiederverwenden.
- Glasfläche innerhalb der echten Hotseat-View zeichnen, niemals über der gesamten Launcher-Fläche.
- Hochformat: Die View ist bereits auf die Dockhöhe begrenzt; die Fläche nutzt diese lokale Höhe mit den persönlichen Insets.
- Querformat mit vertikalem Dock: Die View-Breite enthält zusätzlich den System-Edge-Inset; nur dieser wird auf der dockabgewandten Seite ausgespart.
- Seascape (Rotation 270°) verlegt die seitliche Glasfläche korrekt auf die linke Seite.
- Das Suchfeld bleibt Teil der reservierten Hotseat-Fläche, wenn Lawnchair es dort anzeigt.
- Bestehende Transparenz-, Farb-, Radius- und Insets-Regler erhalten.
- Auf Nullgrösse, deaktiviertes Dock und extreme Insets sicher reagieren.
- Für geöffnete Ordner die vorhandene Farb-/Deckkraftsteuerung mit hoher Restdeckkraft nutzen; die geschlossene Ordner-Vorschau bleibt sichtbar wallpaperbezogen, aber nicht dominant.
- Gleiche grosszügige Ordner-Rundung auf älteren und neueren Android-Versionen verwenden.
- Keine Änderung an Hotseat-Paging, QSB, Icon-Zellen oder Touch-Dispatch.

### Schritt 2 – Workspace-Elemente prüfen
- Icon-Grössen, Label-Typografie, Schatten und Abstände untersuchen.
- Ordner-Hintergrund und Ordner-Vorschau auf dieselbe Materialrichtung abstimmen.
- Keine neuen statischen Dashboard-Inhalte einfügen.
- Nutzer-Widgets als echte Android-Widgets behandeln; Widget-Provider-Stile nicht launcherweit überschreiben.

### Schritt 3 – Wallpaper und Farbkontrast
- Wallpaper nicht ungefragt ersetzen oder global weichzeichnen.
- Workspace-Textfarbe, helle/dunkle Darstellung und dynamische Farben prüfen.
- Kontrast, Status-/Navigationsleisten und Insets in beiden Systemthemen berücksichtigen.

### Schritt 4 – Responsive Verhalten und Interaktionen
- Telefon Hoch-/Querformat, Tablet, Foldable geschlossen/offen und Multi-Window prüfen.
- Drag-and-drop, Ordner öffnen/schliessen, Widget-Resize, Dock-Seiten, QSB, App-Drawer-Gesten und Launcher-Übergänge auf Regressionen kontrollieren.
- Touch-Zielgrössen, Accessibility-Beschreibungen und skalierte Schrift prüfen.

### Schritt 5 – Verifikation und Selbstreview
- Diff auf unnötige Änderungen, tote Ressourcen, fehlerhafte IDs und Preference-Key-Brüche prüfen.
- XML-/Kotlin-/Java-Syntax, relevante Unit-/Robolectric-Tests und CI ausführen, soweit die Umgebung es erlaubt.
- Echte Emulator-/Geräte-Screenshots für die visuelle Abnahme verwenden; Chat-/Browser-Mockups sind kein Nachweis.
- Nicht ausgeführte Builds und Gerätetests als offen markieren.

## Erster Änderungssatz – Abnahmekriterien

- [ ] Glasfläche ist auf die lokale, tatsächlich gemessene Hotseat-View-Geometrie begrenzt.
- [ ] Horizontaler und vertikaler Dock-Bereich werden unterschiedlich berechnet.
- [ ] Vertikales Dock wird im Seascape links, sonst rechts gezeichnet.
- [ ] Benutzerdefinierte Insets bleiben wirksam und werden sicher begrenzt.
- [ ] Ein deaktiviertes oder degeneriertes Dock zeichnet keine Vollbildfläche.
- [ ] Dock-Icons, QSB, Paging und Touch-Dispatch bleiben unverändert.
- [ ] Tests decken Hochformat, vertikales Dock und Null-/Degenerationsfälle ab.
- [ ] Ordner-Deckkraft-Defaults überschreiben keine gespeicherten Nutzerwerte.
- [ ] Native Laufzeitansicht wurde auf Emulator/Gerät geprüft oder als offen dokumentiert.
