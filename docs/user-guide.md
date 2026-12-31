## What the planner does

The RF Coverage Planner predicts where your radios will work over real terrain, so you can plan nets, site HQs and rebros, and see your exposure to enemy direction-finding (DF) and jamming before you deploy. It runs in a web browser at [rfplanner.uk](https://rfplanner.uk/), is free, and needs no account.

How it works, in four steps:

1. **You choose an area.** The planner covers a square area of operations (50, 100, 200 or 300 km across) and downloads real elevation and land-cover data for it.
2. **You build the network.** You place stations (HQs, sub-units, rebros, enemy DF sites and jammers) and give each one or more radios.
3. **It predicts the signal.** For each radio it works out the path loss over the terrain profile to every point on the map, including hills, earth curvature and antenna pointing.
4. **It turns that into answers.** Coverage maps, link probabilities, best HQ and rebro sites, DF fix accuracy, jamming effect, route dead spots and frequency clashes.

All calculations run on your own device. Your station positions are never sent anywhere.

## Quick start: your first coverage map in five minutes

The planner opens empty. Follow these steps to get from a blank map to a first coverage picture.

1. **Open the site** and wait for the status line under the map to say **Ready**. It is downloading terrain for the default area (Salisbury Plain).
2. **Set your area.** Open the **Area** tab, type a place name, a grid reference (e.g. `SU 100 400`) or "lat, lon", and tap **Centre area here**.
3. **Add an HQ.** Open the **Stations** tab, choose **HQ** under *New station*, tap **Add, then tap map**, and tap the map where the HQ is.
4. **Set its radio.** In the editor below the list, set the net name, band, frequency, power, mast height, antenna gain and receiver sensitivity. Use your equipment's real figures.
5. **Add the stations it talks to.** Add sub-units the same way, and set each one's **Reports to** to the HQ. Give them a radio on the same net and frequency.
6. **Look at the result.** Open **Analyse** and tap **Coverage**. Green ground is good, amber is possible, uncoloured is unlikely to work.
7. **Check the net.** Tap **Net coverage** to see dead ground for the whole net and the probability of each direct link.

Tap **Settings › Plan › Save to file** when you are done if you want a copy of the plan to keep or share.

## The screen

The planner fills the window. It is dark by default; **Settings › Display › Colours** switches to Light (easier in bright daylight or on a projector) or to match your device. On a phone the layout is different: see [On a phone](#h-on-a-phone) below.

**Top bar**

- **Plan name**, then the **phase** you are planning: pick a phase, rename it, add one or delete one.
- **ONLINE** or **OFFLINE**: whether this device has a connection. Without one the planner keeps working with the terrain and maps already loaded.
- **Saved** and a time: when the plan was last saved in this browser (it saves itself after every change).
- **Plan summary**, **Export**, and **?** for this guide. **?** or F1 opens Help in the side panel; press it again to go back to where you were. The box at the top of Help searches the guide: every word you type must appear (part words count), matches are highlighted, and tapping a result jumps to it.

**Sections down the left**

| Section | What it is for |
| --- | --- |
| Stations | Add, edit and delete stations and their radios |
| Nets | A grid of who is on which net and whether it works, and your VHF and HF frequency plan |
| Trunk | Trunk frequency lists for Bands I, III and IV, automatic assignment to every trunk link, and the links table |
| Analyse | The twelve planning tools and their results |
| Problems | Where and when comms are weak or lost, frequency clashes and weak points, worst first. See [Problems](#h-problems) |
| EM IPB | Electromagnetic reading of the ground: commanding, screened and built-up areas, masts and power lines |
| Area | Choose the area and its size, and load its terrain and land cover |
| Data | Install the app, offline areas and area packs, and your own map data (GeoTIFF) |
| Settings | Saving, opening or clearing the plan, colours and grid style (on a phone, also the tab bar), and planning assumptions |
| Help | This guide |

The chosen section opens in the panel beside the icons. On a wide screen (about 1360 pixels or more), a station you open with **Edit** shows in its own column on the right of the map, so the station list or any other section stays in view; **Close** or Esc puts it away.

**Map**

- **Map tools** along the top of the map: Measure, Range rings, Line of sight, Go to and Convert.
- **Map controls** on the right: **+** and **−** zoom, **⤢** shows the whole area.
- **Pan** by dragging the map, including over a station: stations never move by accident.
- **Move a station** by tapping (or clicking) its symbol. A small card opens with three ways to move it:
  - **Drag on map:** then drag the symbol to its new position, or tap the map where it should go.
  - **Grid, lat/long or place:** type a grid reference (SU 100 400), an MGRS reference, a lat/long (51.2, -1.8) or a place name in the current area, and press **Move**. Place names are looked up on OpenStreetMap; only the name you type is sent.
  - **Undo move** puts it back where it was.

  Press Esc or × to close the card. The position you set is for the current phase only.
- **Tap empty ground** for a readout in the bar along the bottom: grid reference, lat/long, height, the type of ground (open, woods, built-up, shrubland or water), and the value of the current analysis at that point.
- **Base map** selector at the bottom left of the map: topographic, street, satellite, terrain shading, or **Land cover**, which shows the ground types the planner is using (green woods, red built-up, orange shrubland, blue water, pale open ground). **Move area on map** beside it picks a new area.
- **Grid lines** follow the OS National Grid in Great Britain and MGRS elsewhere, with spacing that changes as you zoom.
- **Symbols:** blue rectangles are friendly (HQ, U sub-unit, H HCDR, RB rebro); a blue upside-down triangle marked TN is a trunk node, located at its bottom point; red diamonds are enemy (DF, J jammer). "×2" means a station has two radios. A shaded wedge shows a directional antenna's beam.

**Timeline:** your phases along the bottom of the screen, whichever section is open, with a strip under them marked where comms are weak or lost. See [The timeline](#h-the-timeline).

**Bottom bar:** what the planner is doing, the map key, the readout for the point you tapped, and the area loaded.

## On a phone

On a phone (or any window narrower than 700 pixels) the map fills the screen and everything else is in a sheet that slides up from the bottom.

- **Tab bar** along the bottom: four sections, then **More**. They start as **Map** (the map tools), **Stations**, **Nets** and **Analyse**. To choose your own, go to **More › Settings › Display › Phone tab bar** on the phone and pick the section for each of the four tabs (picking one that is already used swaps the two). This setting only appears on a phone, and each phone keeps its own choice. **More** holds everything else: the other sections, Plan summary, Export, the phase controls and the base map.
- **The sheet** has three heights. Its smallest shows a one-line headline, such as the coverage result or the measured distance, so you can see the map and the answer together. Tap the headline to open the sheet halfway, drag the handle up for the full sheet, or drag it down to get back to the map. Tapping the tab you are already on also closes the sheet to its headline.
- **Phase** is the chip at the top right of the screen.
- **+ button** above the sheet: adds a station. Pick its type, tap **Add, then tap map**, and the sheet drops out of the way so you can tap where it goes.
- **Moving a station:** tap its symbol to open the move card, as on a computer.
- **Pinch** to zoom; **⤢** shows the whole area and **⌖** shows where you are (the phone asks before sharing your location; nothing is sent anywhere). The zoom buttons hide while the sheet is open.
- **Map tools:** pick a tool in the Map tab and the sheet drops to its headline, then tap the map.
- **Analyse** works the same as on a computer; run a tool, then close the sheet to see the result on the map with the headline still showing.

## Setting the area of operations

Everything happens inside one square area. Set it first, because terrain and land cover are downloaded for that square only.

**Area size.** Choose 50, 100, 200 or 300 km across in the **Area** tab. The terrain grid is always 1000 × 1000 points, so a bigger area means coarser detail:

| Area | Terrain grid | Coverage map cells | Best for |
| --- | --- | --- | --- |
| 50 × 50 km | 50 m | 200 m | Battlegroup and below; detailed siting |
| 100 × 100 km | 100 m | 400 m | Brigade |
| 200 × 200 km | 200 m | 800 m | Division, trunk networks |
| 300 × 300 km | 300 m | 1.2 km | Long trunk links and wide-area overview |

Stations keep their real positions when you change the size. Use the smallest area that covers your plan.

In the **Area** tab, centre the square in any of these ways:

- **Choose on map**, or **Move area on map** under the map: the map becomes a normal world map you can drag with the mouse or a finger, and zoom with the scroll wheel, a pinch or the + and − buttons. The red square in the middle is the area that will be loaded, at the size picked in its box. Your current area shows as a blue dashed square, and your stations as dots. Move the red square where you want it and tap **Set area here**, or **Cancel** (or Escape) to go back.
- **Type a place name** and tap **Centre area here**, then pick the right match from the list.
- **Type a grid reference**: OS grid (`SU 100 400`, `ST 92171 47694`), MGRS (`30U WB 61899 75596`), or "lat, lon" (`51.22, -1.85`).
- **Centre on last map tap:** tap a point on the map first, then this button.
- **Use my location:** uses the device's GPS (the browser asks permission).

**Moving an existing plan.** If you already have stations, they stay at their real positions when you move the area, so some may end up outside it. Tick **Bring the plan with the area** to keep the layout and shift every station, phase position and route with it.

**Reload terrain** fetches the elevation again if a download failed.

### Your own map data

If you have elevation, clutter, maps or feature data (for example from a military geographic team), the planner can use it in place of the free downloaded data. Go to **Data › Your own map data** and tap **Import files** or **Import a folder** (or drop them on the page). You can choose several files at once, such as adjoining map sheets.

**GeoTIFF files: elevation, clutter and maps**

- **What it reads:** GeoTIFF, including BigTIFF; uncompressed, LZW, Deflate, PackBits or JPEG compression; tiled or in strips, with or without overviews.
- **Coordinate systems:** WGS84 latitude/longitude, UTM (WGS84 or ETRS89, north or south) and British National Grid. If a file uses anything else, the planner says which coordinate system it found, so you can ask for one of these.
- **What each file is:** the planner works this out and shows it under **Use as**, which you can change:
  - **Elevation:** heights in metres. Where it covers the area, it replaces the downloaded terrain. If it covers the whole area with no gaps, no terrain is downloaded, so it works with no connection. Gaps inside a file are filled from the downloaded terrain.
  - **Clutter:** land-cover classes. Tap **Match classes** and choose what each value in the file means (open ground, woods, built-up, water or shrubland). ESA WorldCover and CORINE codes are matched automatically, but check them. Clutter replaces the downloaded land cover where it covers.
  - **Surface (DSM, with buildings and trees):** heights of everything on the ground. The planner takes the elevation in use from underneath it, so the difference is the height of each object. Use this with the bare-ground elevation (a DTM) for the same area.
  - **Object heights (buildings and trees):** a file that already holds the height of each object above the ground.
  - **Map:** a picture such as a 1:50 000 sheet. It appears as **Your map (imported)** in the base-map list, and the planner switches to it when you import one that covers the area. Where your sheets don't cover, the terrain shading shows instead.
  - **Not used:** keeps the file but ignores it.
- **The list** shows each file's coordinate system, pixel size, and whether it covers all, part or none of the current area. The bar along the bottom says when elevation comes from your data, and the map credits say "your data".
- **Where several files overlap,** the finer one wins.
- **Object heights in EM IPB:** where your surface or object-height files cover the area, EM IPB uses the measured heights of buildings and trees instead of its fixed guesses (woods 15 m, built-up 12 m, shrubland 3 m). Objects under 2 m count as none. Where they don't cover, the fixed guesses are used, and the EM IPB notes say which was used. Settings › Link standards › **Buildings and trees on paths** (off by default) also adds these heights to the path profile wherever they cover it, so the path models see buildings and trees between the two antennas. The planner doesn't use them within 30 m of either antenna, where the end clutter applies.

**Feature data: masts, power lines, airfields, radars and place names.** The same buttons read vector files, so EM IPB and place search can use your geographic team's data in place of OpenStreetMap.

- **What it reads:** GeoPackage (every layer in it), GeoJSON, Shapefile (select its .shp, .dbf and .prj together, or a zip of them) and KML/KMZ. Coordinate systems are the same as for GeoTIFF. File Geodatabase, GML, CSV, DTED and ECW aren't read: ask for GeoPackage, or GeoTIFF for heights and pictures.
- **Use as:** the planner guesses what each layer is from its name and fields. Check it, and change it if needed: Masts and towers, Broadcast sites, Radar sites, Power lines, Airfields, Place names, Overlay or Not used. KML and KMZ start as an overlay.
- **Fields:** under each layer, choose which field holds the name, type, voltage or height. An example value is shown beside each. In a masts layer, items whose type says broadcast, TV or radar are counted as those. Voltages can be in volts or kV; lines under 100 kV are left out, and lines with no voltage are included.
- **In EM IPB,** your layers come first. OpenStreetMap is asked only for the kinds you have no layer for, and not at all with **Use only my data** on. The panel says where each kind came from, and says **No data** where nothing was looked up.
- **In place search,** your place names are searched first, on this device.
- The same item in two files counts once. Your choices are remembered for the next file laid out the same way, and importing a file again replaces the copy you had.

**A whole folder.** Tap **Import a folder**, or drop a folder on the page. The planner looks through it and its subfolders, then lists what it found and what it can't use. Untick anything you don't want and tap **Import**. Your browser may ask whether to upload the files or let the site view them: they are only read on this device, and nothing is sent. On a phone, choose the files instead. It looks at up to 5,000 files, and reads up to 300,000 items from a layer.

**Use only my data.** Tick this box to stop the planner asking for anything from outside. While it is on, the chip at the top reads MY DATA ONLY, and:

- No terrain, land cover, base maps, OpenStreetMap masts, power lines or town names, or online place search results are requested. Fonts aren't either, so the lettering may look slightly different. Device location is off too, because browsers can look it up online.
- The browser itself is told to refuse any request to another site. The planner's own site is the only one contacted, for the app's own files; to avoid that as well, work with no connection.
- The base-map list offers only your map, terrain shading and land cover. **Move area on map** shows boxes where your files are, in place of the online map. Find places by grid reference, lat/long or your own imported place names.
- You need an elevation file that covers the area. Without one the tools can't run, and the planner says so. Without a clutter file, all ground is treated as open, unless you pick a fixed clutter type in Settings.
- EM IPB uses only the masts, power lines, airfields and radars you have imported, and says **No data** for any kind you haven't. That doesn't mean there are none.

The switch is kept on this device, not in plans. Turning it off reloads the page.

**Ground with no height data.** If your elevation has gaps that can't be filled from the download, they are hatched on the map. Coverage is left blank there, EM IPB leaves that ground out, and the results carry a warning. Links that cross a gap use the nearest known height, so don't rely on them: the path report says how much of the path is affected. Many elevation files leave the sea blank; import a clutter file that shows the water and those gaps become sea or lake.

The files are kept in this browser's private storage on this device. They are never uploaded, and they aren't put in plan files or area packs, so import them on each laptop that needs them. **Remove** deletes the copy. Check any handling rules for the data with whoever supplied it.

### EM IPB

**EM IPB** (its own section, below Analyse; on a phone it is in More unless you put it on the tab bar) reads the ground for its electromagnetic significance before any stations are placed. It looks only at the terrain, not at your plan, and answers three questions: where is the commanding ground, where can a headquarters hide from the enemy's direction-finding, and where is radio dead ground.

**1. Choose the analysis area.** The **Analysis area** box offers:

- **Whole area**: the whole square.
- **Rectangle** or **Square**: drag from one corner to the other.
- **Circle**: drag out from the centre.
- **Freehand**: drag round the outline; it closes itself when you let go.

Choosing a shape starts drawing straight away, with a note at the top of the map. Press Escape to stop. Anything less than 1 km across is ignored. The box then shows the size, for example "Circle · 20.0 km radius". If you move the area of operations, the drawn shape is dropped and the analysis goes back to the whole area.

**2. Set the threat.** The **Threat** box takes the direction of the enemy as one of eight points (N, NE, E and so on), or **None**. Choose **Click on the map…** and tap where the enemy is: the bearing is taken from the centre of the analysis area and rounded to the nearest of the eight points, shown as, for example, "E (from map, 087°)".

**3. Set the radio.** Pick the **Band** and **Mast** height the analysis assumes. **Include woods and buildings** (on by default) treats woods as 15 m, built-up areas as 12 m and shrubland as 3 m of extra height that blocks the view, using the land cover loaded for the area (or the fixed clutter type in Settings). Then tap **Run EM IPB**. It takes a second or two. The line under the buttons says whether woods and buildings were used; if land cover could not be loaded, it says terrain only.

**Clear** removes the drawn area, the threat and the results, so you can start a new analysis. The band, mast and woods setting are kept.

**Show on map** switches between the views below. Drawing an area or setting a threat switches Plan only to Both, so you can see what you've set.

- **Plan only**: your stations, as normal, with nothing from EM IPB on the map.
- **EM IPB only**: hides all stations so you can read the ground. Stations come back when you switch to another option.
- **Both**: the EM IPB results under your stations.

**Results.**

- **Commanding ground** (amber on the map, numbered pins 1–5): the high points that see the most of the ground around them out to 40 km. These are good rebro and trunk sites, and are also where the enemy will put his own intercept and DF. Each has a **Place rebro** button that puts a new rebro there.
- **Screened areas** (green, lettered squares A–E): with a threat set, ground hidden from the enemy's direction by the terrain, with the horizon angle towards the threat (a higher angle gives more cover). With no threat, this becomes **low-signature ground**: places that see, and are seen from, the least of the area all round. Each has a **Place HQ** button.
- **Built-up areas** (purple, labelled with the town name): towns of more than 1 km² from the land cover, largest first, with their size. Towns are a busy electromagnetic environment: civilian signals, man-made noise (at VHF, town noise is about 15 dB above quiet countryside) and reflections off buildings. Your emissions are harder to pick out and DF there, so a town is a place to hide an HQ (each has a **Place HQ** button), but your own nets lose range and civilian masts and power lines bring interference. Each is named after the main town or village near its middle, from the OpenStreetMap places fetched with the masts and power lines (a town is preferred over a village, and a village over a suburb). If none is near, or that option is off, the name is looked up from the town's position alone; offline with no names saved, they show as Built-up 1, 2 and so on. This needs real land cover, so Clutter in Settings must be on Automatic.
- **Civilian infrastructure** (tick **Add masts, power lines, airfields and radars**, on by default): from your own feature data where you have imported it (see *Your own map data*), otherwise from OpenStreetMap for the analysis box after each run. Only the box is sent. It shows:
  - **Phone and comms masts** (small purple triangles): strong local signals that cause co-site interference and blocking for radios nearby, a busy spectrum to hide in, and sites the enemy may use or target.
  - **Broadcast sites** (dark triangle in a ring, the five tallest named): high-power TV and radio transmitters. Avoid siting near them, because of receiver blocking and intermodulation.
  - **Radar sites** (R) and **airfields** (A, named, military ones first): high-power emitters, navigation aids and air-ground radio, and places of military interest.
  - **Power lines** of 100 kV and up (red dashes), with their total length: corona and arcing noise, worst at HF and low VHF and in wet weather. Keep receivers a few hundred metres clear.

  OpenStreetMap is mapped by volunteers, so some sites will be missing, phone masts especially. If it can't be reached, the panel says so and offers **Try again**.
- **Radio shadow** (grey): ground that sees almost nothing within 25 km, with its total area. Avoid it for anything that must talk.

If you change the shape, threat, band, mast, receiver height or k-factor, the results are marked out of date and rerun automatically while they are on show. The settings are saved with the plan.

**Limits.** Visibility is line of sight with earth curvature and a small allowance for diffraction at the given band. Woods and buildings are treated as solid: in reality VHF passes through trees with some loss, so a site screened only by woods is harder to intercept, not invisible, while at trunk bands woods block almost completely. Land cover is about 100 m resolution or coarser, so small copses, hedgerows and single buildings are missed. EM IPB does not include radio noise and does not predict link strength. Treat the results as a guide to where to look, then check sites with the normal tools.

## Building the network

A **station** is a place on the map. Each station holds one or more **radios**. Most tools work on radios, and nets are formed by radios sharing a net name.

**Station types**

| Type | Use it for |
| --- | --- |
| HQ | Any headquarters you want to site or analyse; can hold several radios |
| Sub-unit | Companies, patrols, detachments |
| Trunk node | Trunk communications detachments; shown as an upside-down triangle whose bottom point is the detachment's location. New ones start with a 20° Trunk Band IV radio |
| Rebro | Rebroadcast or relay sites |
| Enemy DF | Assumed enemy direction-finding positions |
| Enemy jammer | Assumed enemy jammer positions |

**Adding and editing a station**

1. In **Stations**, choose the type, tap **Add, then tap map**, and tap its position. Its page opens so you can name it.
2. To change a station, tap **Edit ›** on its row (or **Edit station** on the card that opens when you tap it on the map). Its page has **Name**, **Role**, **Reports to** (the HQ it answers to) and its radios. **‹ All stations** takes you back to the list where you left it.
3. To move it, tap its symbol on the map and use the move card (drag, or type a grid or place). The position is saved for the current phase only.

**Military symbols (APP-6 D).** **Settings › Display › Station symbols** switches stations from simple boxes (HQ, U, RB, TN) to APP-6 D military symbols, on the map, in the station list, the print map and the KMZ export. Each type starts from a default: HQ a command and control headquarters, sub-unit infantry, rebro signal radio relay, trunk node signal satellite, enemy DF and jammer hostile electronic warfare. To change a station's symbol, open its page and use **Map symbol**: **Affiliation**, **Echelon**, **Unit type**, **Headquarters**, **Task force** and **Dummy**, plus **Designation** and **Higher formation** text shown beside the symbol. The **symbol code (SIDC)** box shows the 20-digit code, and you can paste a code from another system there. **Reset to … default** goes back to the type's default. Symbols are saved with the plan, so they are kept if you switch back to simple boxes. KML overlays with a symbol code show that symbol whichever setting you use.

**Go to, Move and Duplicate station.** At the top of a station's page, **Go to** centres the map on the station and zooms in close (about 1 km across). **Move** centres it and opens the move card, the same one you get by tapping the station on the map: drag it, tap its new spot, or type a grid, lat/long or place. **Duplicate station**, then tap the map where the copy should go: the copy is named "… copy", keeps its type, Reports to and every radio (trunk radios unlinked, as with Duplicate on a radio), and its positions in other phases move by the same amount. Tap the button again, or **Add, then tap map**, to cancel.

**The station list.** Tapping a row only selects the station: it is highlighted in the list and on the map, and it becomes the station tools like Coverage start from. Nothing opens until you tap **Edit ›**. Type in the box above the list to filter it by name, type or net.

**Radios on a station's page** each show as one line (net, frequency, link ID for trunk, power, mast and beam). Tap a line to open its fields, or **Open all radios**. A station with one radio shows it open.

**Hiding a station.** Untick the box beside a station in the list to take it off the map and out of every tool, for example a unit that is not deployed or an enemy site you want to discount. It keeps its radios and settings, stays in the list greyed out, and is saved as hidden with the plan. Tick it again to bring it back, or tap **Show all** above the list. A hidden station applies in every phase.

**Reports to** builds the chain of command. Station siting uses it to decide which stations an HQ or sub-unit must reach, and the Route tool starts with that HQ as the station to keep comms with, or a rebro if the HQ is on another frequency.

**Radio fields**

| Field | What to enter |
| --- | --- |
| Net | A net from your plan in the Nets tab, or **Other** to type a net name. Radios with the same net name and frequency form a net |
| Sub-net | Only for a net from the plan: Main, Alt or SN 1–6. The frequency follows from the plan |
| Band preset | VHF CNR (30–87.975 MHz), HCDR (225–450 MHz), or Trunk Band I (225–400 MHz), Band III (1350–2690 MHz) or Band IV (4400–5000 MHz). Choosing one fills in generic values |
| Frequency (MHz) | The assigned frequency. For a radio on a planned net it is filled in from the Nets tab and marked 🔗 |
| Power (W) | Transmit power |
| Mast height (m) | Antenna height above ground. Over 20 m shows a warning (here and in Bulk edit), because masts that tall are rare and make links look far better than they will be |
| Antenna gain (dBi) | Gain of the antenna in its best direction |
| Sensitivity (dBm) | The weakest signal the receiver can use for the mode you will run. This drives every probability |
| Beamwidth (°) | 360 = omnidirectional. Anything less makes the antenna directional |
| Point at | For a directional antenna: a station to point at automatically, or Manual. Stations with a radio on the same net are listed first |
| Pointing (° true) | Where a directional antenna points. Set it yourself in Manual; with **Point at** (or **Links to** on a trunk radio) it is worked out for you and kept up to date |
| Links to | Trunk radios only: the radio at the far end of this link, on another station and the same trunk band |
| Link ID | Trunk radios only, read-only: the two station names, for example TRUNK1-TRUNK5 |
| Tx / Rx (MHz) | Trunk radios only: the frequencies this end transmits and receives on. Rx is the far end's Tx, so changing one changes the other |
| Front-to-back (dB) | How much weaker the antenna is behind than in front |

Tap **Add a radio** to give a station more radios, for example an HQ on a command net, a higher net and a trunk link. **Remove this radio** deletes one. **Delete station** removes the station and clears any Reports to links pointing at it.

**Duplicate a radio.** Tap **Duplicate** on a radio. In **Copy to**, keep **This station** to add the copy straight below the original, or pick another station on the same side, then tap **Copy**. The row stays open, so you can copy the same radio to several stations one after another. The copy keeps every setting, including its net and pointing. A trunk radio's copy has no link, Link ID or Tx/Rx: choose its **Links to**, then use **Assign frequencies** in Trunk.

**Bulk edit radios.** To change many radios at once, tap **Bulk edit radios** under **New station**. Choose the **Band**, and optionally one **Net** and which **Station types** (HQ, sub-unit, rebro, trunk node) to include; enemy DF and jammers are never changed. Tick each value to change (**Power**, **Mast height**, **Antenna gain**, **Sensitivity**) and type the new value; anything not ticked is left as it is. **Fill in … defaults** puts in the band's standard values. The page says how many radios and stations will change, and **Show each change** lists each radio's old and new value, marking any that were **set by hand** (different from the band default). Tap **Apply**, then **Undo** if it wasn't what you wanted; Undo stays until you change the choices or leave the page. Frequencies, nets and trunk link pairings are never changed here. For trunk masts, **Trunk › Link check** can set the lowest mast that works for each link instead of one height for all.

**Trunk links: linking radios in pairs.** A trunk radio (Band I, III or IV) links to exactly one radio at the far end. In the radio, choose **Links to**: the list shows the radios of the same band on other stations, nearest first, with any that are already in a link greyed out and their Link ID shown. Once chosen:

- both radios point at each other automatically, and keep pointing when either station moves;
- both get the same **Link ID**, made from the station where you made the link and the far station (TRUNK1-TRUNK5). You can't edit it; it updates if you rename a station;
- the far end's **Rx** is this end's **Tx**, and the other way round.

Choose **Not linked** on either end to break the link. Changing a radio's band, removing it or deleting its station breaks its link too. Only linked radios count as a trunk link in the tools; plans made before this change are linked up automatically from their nets and frequencies.

**Trunk frequencies (the Trunk section).** Each trunk link needs two frequencies: one for each direction. Open **Trunk**. It has two views, chosen at the top: **Frequencies** (below) and **Link check**, which checks that each link works (see Trunk links under the analysis tools).

1. For each band you use, type or paste the frequencies you've been allocated, separated by commas or spaces. Values outside the band are left out, with a message.
2. Check the two rules for each band. They start at the usual figures and can be changed:

| Band | Tx/Rx separation | Co-site Tx/Tx separation |
| --- | --- | --- |
| Band I (225–400 MHz) | 25 MHz | 5 MHz |
| Band III (1350–2690 MHz) | 50 MHz | 5 MHz |
| Band IV (4400–5000 MHz) | 80 MHz | 60 MHz |

3. Tap **Assign frequencies**. Every unlocked link gets a Tx for each end, taken from the list, and the radios are updated.

The assignment keeps to these rules:

- the two frequencies on a link are at least the Tx/Rx separation apart;
- at each node, transmitters are at least the co-site Tx/Tx separation apart (receivers too), and every transmitter is at least the Tx/Rx separation from every receiver;
- Band I keeps the Tx/Rx separation from any HCDR frequency at the same station, and stays off HCDR frequencies used anywhere in the plan;
- a frequency can be reused on another link, but only if neither link's dishes point at the other (a dish "points at" a station inside its beamwidth).

The table lists every link by Link ID with its frequencies (A is the station where the link was made) and a check: **OK**, **OK · reused with** another link, or the rule a link breaks. The check uses the current frequencies, so changes you make by hand in the Stations tab are checked too. If a link can't be given a pair, it says why: add frequencies, or move the link to another band. Tick **Lock** in the table, or **Lock this pair** on the radio, to keep a link's frequencies when you assign again.

**Auto-pointing other directional links.** Set **Point at** to the far-end station. The planner works out the bearing and keeps it right whenever either station moves, in every phase, and the beam on the map follows. Under the radio it shows the bearing in degrees true and on the OS or UTM grid, with the distance, for the detachment to set on the ground. If the far end has a directional radio on the same net that is not yet pointing back, tap **Point … back at …** to aim it too. Deleting the far-end station returns the radio to Manual and keeps its last bearing.

The band presets are generic planning figures, not the specification of any fielded radio. Always replace them with your equipment's real power, gain and sensitivity. The presets are:

| Preset | Range | Default frequency | Power | Antenna gain | Sensitivity | Mast |
| --- | --- | --- | --- | --- | --- | --- |
| VHF CNR | 30–87.975 MHz | 50 MHz | 50 W | 0 dBi | −116 dBm | 4 m |
| HCDR | 225–450 MHz | 300 MHz | 20 W | 3 dBi | −100 dBm | 6 m |
| Trunk Band I | 225–400 MHz | 300 MHz | 10 W | 13 dBi | −95 dBm | 15 m |
| Trunk Band III | 1350–2690 MHz | 2000 MHz | 5 W | 18 dBi | −90 dBm | 15 m |
| Trunk Band IV | 4400–5000 MHz | 4700 MHz | 1 W | 20 dBi | −85 dBm | 15 m |

### The stations and nets grid

Open **Nets** to see who is on what, and whether it works. There is a row for each friendly station, under the station it reports to, and a column for each net. **Grid** and **Map** at the top switch between the grid and the map with the frequency plan beside it.

**Reading it**

- **Each figure** is the station's chance of reaching the net's **Control**, the highest HQ on that net, in the phase shown at the top, with everyone halted. Change the phase to see the next one.
- **Green** is good, **▲** is weak and **✕** fails, using the same limits as the rest of the planner (Settings).
- **Via rebro** or **via satcom** under a figure means there is no good direct link, so it depends on that relay. The figure is then for the whole route. Tap it to see the route.
- **SN 1**, **Alt** and so on under a figure is the channel that station is on, when it isn't Main.
- **Trunk** and **Satcom** show whether each station's links are up. A trunk link is up when it is good with 60% of the Fresnel zone clear, as in **Trunk › Link check**. Satcom is taken to work wherever a link carries a net.
- The panel on the right lists the links to look at first, worst first.

A figure can differ from the **Network** tool. The grid shows a good direct link as direct, where the Network tool always takes the route with the best chance, even over satcom.

**Changing the plan from it**

- **Tap a figure** to change that radio: its channel, power, mast height, gain and sensitivity. The figures update straight away. **Take off this net** removes the radio.
- **Tap an empty square** (**+**) to add that station to that net. The new radio has the band's generic power, gain and sensitivity, so set your own.
- **Tap a net's name** to change its name and frequencies, move the whole net to Alt or back to Main, or set the power of every radio on it.
- **Tap a station's name** to see all its nets and links together, open its full page or show it on the map.
- **Undo** steps back through changes made in the grid, up to 20. Changing the plan anywhere else clears it.

With a keyboard, Tab moves into the grid, the arrow keys move around it, Enter opens a square and Esc closes the panel.

**On a phone**, Nets shows one net at a time under **Who can talk**. Pick the net at the top and tap a station to change its radio. **Frequencies** is the frequency plan.

### The VHF and HF frequency plan

Set up each VHF or HF net once, then pick it for each radio.

1. In **Nets**, choose **Map** (**Frequencies** on a phone), tap **New net**, name it and choose its **Band**: VHF CNR or HF. Enter a frequency for **Main** and, if you have them, **Alt** and (VHF only) **SN 1** to **SN 6**. Leave unused ones empty. HF nets have only Main and Alt.
2. In **Stations**, set each radio's **Net** to the net (HF nets are marked "(HF)") and choose its **Sub-net**, or for an HF net its **Frequency**. A radio on an HF net becomes an HF radio. The frequency is filled in from the plan and can't be typed over (it shows 🔗).
3. Change a frequency in **Nets** and every radio on that sub-net follows straight away.

- **Build from my stations** makes a net for each VHF or HF net name already in your plan. The most-used frequency becomes Main and the others Alt and the sub-nets, and the radios are linked to them. Use it once to convert an existing plan.
- **Move whole net to Alt** (or back to Main) moves every radio on the net in one go, for example to see the effect of going to Alt when jammed.
- Each net lists its radios and how many are on each sub-net, and warns about a frequency used twice, or closer than one channel to another net on the same band: 25 kHz on VHF, 3 kHz on HF.
- **Changing a net's band** drops the frequencies the new band can't have, such as sub-nets when a VHF net becomes HF, and says how many. Radios that were on a dropped sub-net move to one that is left.
- **Delete net** asks you to confirm. Its radios keep their last net name and frequency, typed in.
- HCDR, trunk and anything else not in the plan keep a typed net name (choose **Other** in the Net list).
- In the Network tool and the plan summary, planned nets show their sub-net, for example "Div comd · Alt". The plan summary's **Radios and frequencies** section starts with the frequency plan table.

**Satcom bridges (Scytale and SVB)**

A station with a satcom bearer (Scytale) and a strategic voice bridge (SVB) can extend its nets over satcom to other stations with one. Groups of stations on the same net that can't hear each other by radio (separate "puddles") then become one net.

1. Open the station in **Stations** and tick **Satcom bearer (Scytale) with SVB** (below its radios).
2. Under **Nets on the SVB**, tick the radios whose nets are connected to the SVB at that station. You can tick several.
3. Under **Satcom links to**, tick the other stations it links to. Only stations that also have the bearer ticked are listed. A link ticked at one end shows at the other end too. Each station shows which nets the link would carry.

- **The same net at both ends.** A net is extended only where it is on the SVB at both ends of a satcom link (the same net and sub-net). A net on one end only isn't carried, and a warning says so. Different nets are never joined over satcom.
- **Rebroadcast connected nets.** By default the nets on one SVB are kept apart. Tick **Rebroadcast connected nets** to join them to each other at that station too, as a rebro would.
- **On the map**, each satcom link is a purple dotted line labelled with the nets it carries.
- **At the halt only.** In playback, a satcom link is shown grey ("Satcom down (moving)") while either station is on the move.
- **The planner takes the satcom link to work.** It doesn't model the satellite, the look angle or the terminal.
- **In the Network tool**, satcom links count as good links (shown ⇄):
  - **All nets** treats two stations linked by satcom and sharing a net on both SVBs as joined.
  - **A sub-net** counts a member as reaching control if it hears an SVB station on that net and control hears another SVB station linked to it, for example "3 Coy · via Bde HQ ⇄ Bn HQ by satcom". It also says how many puddles the net is in, how many satcom joins them into, and which stations are still cut off.
  - **The whole net** routes through SVBs as well as rebros, and through rebroadcast at stations that have it ticked.
- **Single points of failure** include a station whose satcom bearer carries others, and critical links include satcom links.
- The plan summary has a **Satcom bridges** section listing each station's SVB nets and each satcom link.

## The analysis tools

Open **Analyse** and tap a tool. Intercept, Jamming and Reduce power are together under **Threat**. Each one redraws the map and lists its results below the buttons. Results update automatically when you move a station or change a setting.

| Tool | Question it answers | You choose |
| --- | --- | --- |
| Coverage | Which stations on its net hear this radio, and where can it be received? | A radio; receiver height |
| Net coverage | Where is the dead ground for a whole net, which member covers each area, and does each pair of members link directly? | A net; overall coverage, best station or rebros only |
| Station siting | Where should this station go to keep its links and avoid enemy DF? | An HQ, sub-unit, rebro or trunk node; a search area and radius; DF accuracy; score weights; keep-away distance (HQs only) |
| Rebro | Do two radios need a new rebro, and where would it best join them? (Links only, not DF) | Two radios; rebro mast height |
| Route | Does a moving station keep comms along its route, and where are the dead stretches? | A moving station; who it must stay in touch with |
| Network | Does the whole network hold together? Who reaches the top HQ, by how many hops, and what are the single points of failure? | The top HQ |
| Trunk links | (In Trunk › Link check, not Analyse.) Does every trunk link work, what are the bearings at each end, and what are the lowest masts that make it work? | Highest mast allowed (18 m by default) |
| Frequencies | Are there co-site, harmonic, intermodulation or frequency-reuse clashes? | Co-site separation; channel width |
| Path profile | Exactly how does one link perform, point to point? | Transmitting and receiving radios |
| HF link | Does this HF link work by ground wave or skywave (NVIS), why not, and which frequency works at each hour? | Two HF radios; month, time of day and sunspot number |
| Intercept | Where can the enemy detect this station, which DF sites hear it, and how accurately can they fix it? | A friendly station; enemy receiver sensitivity; DF bearing accuracy |
| Jamming | How much of a transmitter's coverage does a jammer deny, and which net members still hold? | A transmitter; a jammer; J/S threshold |
| Reduce power | What is the lowest power each radio can use and still keep good links, and how much does that cut its signature? | A station, or all stations; which links must stay good; your radios' power settings |

**Coverage.** For a friendly radio, the results list every other station with a radio on the same net and frequency, strongest first, with its chance of a good link (using each station's real mast and antenna) and distance, headed by how many hear it well and naming any that only possibly or unlikely do. The map shows where else the radio can be received. For enemy DF sites, coverage shows where a friendly emitter at the reference power would be heard. For jammers, it shows where the jammer arrives above a receiver's sensitivity.

**Net coverage.** *Overall coverage* combines every member of the net: each spot shows the best signal from any member, green good and amber possible. *Best station* colours each spot by the member with the strongest signal there (solid = good, faint = possible), with a key and each member's share of the area in km². Use it to see which station carries which ground, where a rebro is doing the work, and members that are never the best station. Tap the map for the best station at that point.

*Rebros only* shows just the ground where a rebro on the net is the strongest station. Solid colour marks ground the rebro improves compared with the net without any rebros (rescued from dead ground, or lifted from possible to good); faint marks ground where it is strongest but others also cover it. The results give each rebro's area, the ground it improves and the dead ground it rescues, and flag a rebro that is never the strongest anywhere.

**Intercept.** The red area is where an enemy receiver at your chosen sensitivity could detect at least one of the station's radios. If two or more DF sites hear it, the map draws the 95% fix ellipse and the results say whether it is precise enough to target (under 500 m), good enough to cue a search (under 2 km), or too coarse.

**Station siting.** Advises where a friendly station should go so that it keeps its links and enemy DF can't hear it, or can't fix it closely. Choose any HQ, sub-unit, rebro or trunk node under **Station to site**.

Start by setting a **search area**: tap **Pick on map** and tap where the station should roughly go, or **Around where it is now** to search around its current position, and set the **search radius** (default 5 km). Sites are then ranked only inside that circle (drawn as a black dashed ring), with up to eight options spaced apart. **Whole map** searches everywhere again. Each station keeps its own search area.

Under **Links that matter**, tick the stations this one must reach directly. What is ticked to start with depends on the station:

- **HQ, sub-unit or trunk node:** its chain of command (the HQ it reports to and the stations that report to it) and its trunk links. If any of its chain of command is on another frequency, the rebros on its own frequency are ticked too. If it has none of these, every station on its frequencies is ticked.
- **Rebro:** every station on its nets. A site has to reach stations on at least two of its nets, or it is left out.

Only stations it can link to directly are listed: those on the same frequency, or at the far end of a trunk link. Anyone in its chain of command that it can't, such as a company on SN 1 when the HQ is only on Main, is named underneath. Reach them through a rebro.

Untick any you will reach through a rebro or another station, and tick others that matter (for example a trunk node). Only ticked stations count towards the score, the links figure and "misses". Within the area, the heat map shows the best ground for the station, scored on three things you weight with the sliders: how many of its stations it reaches with good probability, how hard it is for enemy DF to fix, and cover (woods and built-up areas). To put avoiding DF first, raise **Hard for enemy DF to fix**. The results say how much of the ground searched no enemy DF site can hear the station from, and how the station does where it is now. The best sites are numbered, each with its links, fix accuracy and any stations it misses. Tap **Move … here** to move the station in the current phase. Water and slopes steeper than 25% are excluded, and for an HQ so is ground inside other HQs' keep-away rings. Site the higher HQ first, then the stations below it, because each must reach the one above.

The ranking needs enemy DF stations in the plan. Without any, it uses links and cover only, and says so.

**Rebro.** Green ground is where a rebro on the chosen mast closes both legs with good probability; amber is possible. Tap **Add rebro here** to place one with a radio on each net. This tool finds a place for a **new** rebro between two radios and looks only at those two links. **Station siting** moves a rebro you **already have**, and weighs every link it must keep against enemy DF. Use Rebro first, then Station siting to refine it.

**Jamming.** Red ground is where the jammer's signal beats the wanted signal by more than the J/S threshold you set (0 dB by default). The list shows which net members still hold.

**Reduce power.** Leaves the station where it is and turns its transmit power down, so the enemy can hear it over less ground. It doesn't suggest where to move: use **Station siting** for that. For each radio at a station, finds the lowest of your power settings (Settings in the tool, e.g. 0.25, 0.5, 1, 2, 5, 10, 20, 50 W) that still keeps every required link at "good". By default the required links are the radio's chain of command on that net (the HQ it reports to and the stations that report to it); you can require every station on the net instead. It also offers a lower mast that works at the current power. For one station, the map shows where the enemy could still detect it in red ("Detectable at lower power") and where they no longer could in pink ("No longer detectable"), with the DF picture before and after. Tap **Set** for one radio or **Turn down all** to change the power settings in the plan. Choose **All friendly stations** for a power table across the whole plan. Radios that cannot reach "good" even at full power are flagged.

**Network.** Builds every usable link between stations that share a net (same band and frequency), and assumes each station can relay between its own radios. For each station it shows whether it reaches the top HQ over good links, the number of hops, the route, and the end-to-end probability (the link probabilities multiplied along the best route). It then lists **single points of failure** (stations whose loss cuts others off, ringed red on the map) and **critical links** (links whose failure cuts others off). Stations with no usable link at all get a grey ring. Fix a single point of failure with a second path: a rebro, a radio on another net, or a station moved to better ground.

To look at one net on its own, choose it in the **Net** list. A VHF net from the Nets tab with more than one sub-net appears twice over: once as a **whole net** ("Div comd (whole net)") and once for each sub-net ("Div comd · Main", "Div comd · SN 1"). Choose **All nets** to go back to the whole network.

- **A sub-net** shows only that sub-net's links, and lists each member's direct link to the net's control station (the top HQ if it is on the net, otherwise the highest station on it), with its probability and distance, and which other members it hears well.
- **The whole net** shows how each member reaches control, on whichever sub-net it is on: **direct**, or **via** one or more rebros, for example "Div Recce · SN 1 · via Rebro 1 (SN 1 › Main)", with the end-to-end chance (the link chances multiplied along the route). A radio on Main can't talk to one on SN 1 except through a rebro. A rebro can also join this net to other nets: a rebro with radios on net A, B and C relays between all three, on any sub-net, and the route can run through them. Only rebro stations relay, from the radio that received to a different one; HQs don't. Rebros used are ringed green on the map.

Both views warn about a rebro with two radios on the same sub-net or frequency (it can't retransmit on the frequency it is receiving), and the whole-net view about a sub-net that no member can get out of. The Frequencies tool warns about same-frequency rebros too.

**Trunk links.** Open **Trunk** and tap **Link check** at the top. It lists every trunk link (two trunk radios linked with **Links to**), by Link ID, numbered on the map and coloured green, amber or red. For each link it gives:

- whether it works now: the probability and margin, and how much of the first Fresnel zone is clear at the worst point (60% is the rule for a reliable link);
- the mast heights now, flagging any above the limit;
- the bearing from each end to the other, in degrees true and on the OS or UTM grid, and a warning if a dish is pointing outside its beam;
- the **lowest masts that work**: the smallest pair of heights, up to the limit you set (18 m by default), that gives a good link with 60% Fresnel clearance. If 60% cannot be reached it gives the lowest masts that are still good, and if nothing up to the limit works it says so: use a relay node or move one end to higher ground.

Tap **Set these masts** to apply the heights to that link, or **Set lowest masts on every link** for all of them. This also lowers masts that are higher than they need to be, which shrinks the enemy's intercept footprint. **Path profile** opens the full profile for that link in Analyse.

**Relay finder.** On any trunk link that does not work, tap **Find a relay site**. The planner searches the ground around the link (up to 30% of its length off the direct line, avoiding water and the last kilometre at each end) for places where a relay node would make both legs good with masts up to the limit, preferring sites with 60% Fresnel clearance on both legs. It shows up to five sites, spaced apart and numbered R1 to R5 on the map with the best drawn in. For each site it gives the grid reference, ground height and cover, the lowest masts and performance of each leg, and the bearings from the relay to both ends.

Tap **Add relay node here** to build it: a trunk node with two trunk radios at those masts. Leg 1 stays on the original net and frequency; leg 2 moves to a new net 100 MHz away (change it to your allocated frequency). All four dishes are pointed, and the masts at both ends are set. If no single site works, try two relays (place one by hand, then search each half), a higher mast limit, or moving one end. **Back to all trunk links** returns to the list.

**Frequencies.** Checks every station with two or more radios for: radios closer than the co-site separation (5% by default), harmonics 2–5× landing on another radio, and third-order intermodulation (2f₁ − f₂) within one channel. It also flags different nets sharing a frequency within radio range of each other. Set the separation from your equipment's co-siting guidance.

**HF link.** One HF link in full: ground wave and skywave side by side, the reason it fails, a better frequency, and a grid of which frequencies work at each hour. See [Checking an HF link](#h-checking-an-hf-link).

**Path profile.** Draws the terrain between two radios, with earth curvature, line of sight, the first Fresnel zone and the 60% clearance line. F marks the worst Fresnel point and D the worst knife-edge. Below it is the full link budget. Tap **Open path report** for a printable report.

## Phases and routes

**Phases** let one plan cover a whole operation. Every station has its own position in each phase; radios, nets and settings are shared across phases.

1. Build the plan in the first phase and give it a name in the **Name** box above the map.
2. Tap **Add** to create the next phase. It starts as a copy of the current positions.
3. Move the stations that move (tap each one on the map). Only this phase changes.
4. Switch phases with the **Phase** selector. Every tool works on the phase shown.

**Delete** removes the current phase and its positions and routes; you cannot delete the last one.

**Routes** show whether comms hold while a station moves into a phase.

1. Select the phase the station is moving into, and move the station to where it ends up.
2. In **Analyse → Route**, choose the moving station and who it must keep comms with: by default the HQ it reports to, or a rebro if that HQ is on another frequency. The two need a radio on the same frequency, or a trunk link.
3. Tap **Draw route on map**, tap waypoints in order, then **Done drawing**. While drawing, drag to move the map; only a tap adds a waypoint. **Remove last waypoint** takes off the most recent one, and **Clear route** removes them all.

The route runs from the station's position in the previous phase, through your waypoints, to its position in this phase. It is coloured green, amber or red by link probability. The results list each dead stretch by distance along the route, and say whether another station on the same net covers it. For a gap nobody covers, use **Rebro** to find a relay site or plan a step-up.

### Timings and playback

Playback shows the stations moving between phases over time, so you can see who is moving when.

- **D-day:** times start relative to D-day, such as `D-4 1430Z` or `D+1 0600Z`. When the real date is known, enter it in Settings › Plan › **D-day date**, and set **Show times as** (Settings › Display) to **Actual dates** to see DTGs such as `230600Z DEC 26`. Every time keeps its place relative to D-day, so setting or changing the date moves the whole plan with it.
- **Phase start times:** type a time in **Starts** above the map, for example `D+1 0600Z`, or a DTG once D-day's date is set. You can also type just `0600Z`, or `07:30` in the zone set in Settings, for the same day. A phase with no start time starts an hour after the one before; the first starts at D 0600Z.
- **Move times:** open a station in the phase it moves into. **Move into this phase** shows its route length and arrival time. Set **Depart** (it can be before the phase starts), and either **Arrive** or an **Average speed** in mph or km/h. With neither, it uses the default speed in Settings › Advanced (40 mph).
- **Halts:** each waypoint on the route can be a halt, either for a number of minutes or until a leave time. Add waypoints with **Analyse → Route** first.
- **Antenna on the move:** tick **Different antenna on the move** on a radio to give it a height and gain for when it is moving. Halts can then be set to **Mast up**, and the station takes the mast set-up time (Settings › Advanced) after it arrives or halts with the mast up. Unticked, the radio's normal antenna is used throughout.
- **Playing it:** on a computer, tap play on the timeline, or click or drag along it (see below). On a phone, open **More**, tap **Playback**, then drag the time slider or tap play. While the map shows a time, it can be panned and zoomed, but tapping it doesn't change the plan. **Back to planning** below the map (× on a phone) returns to the phase you were planning; Esc does the same.
- **Time zone:** Settings › Display › **Time zone suffix** chooses the letter times are shown in: Z (UTC), A (UTC+1) and so on, or J (this device's local time). Automatic follows this device, so in the UK it shows Z in winter and A in summer. Times are stored in UTC, so changing it only changes how they're shown.

### The timeline

The timeline runs along the bottom of the screen on a computer or tablet. The top bar is your phases. The strip under it is **red** where any station loses a net or a trunk link is down, and thinner and **amber** where the worst is a weak link. The line across it is the start of the phase you are planning, or the time shown on the map.

- **See a moment:** click or drag along the timeline. The map shows every station where it is then, and the links in use. With the timeline selected, the arrow keys move a minute at a time.
- **Play** runs through the plan in about a minute. To change that, expand the timeline and choose a **Speed**.
- **Expand or minimise** it with the arrow on the right. The planner remembers which you chose.
- **Nets** (expanded) has a row for each net and one for trunk, with who is weak or lost and when. Tap a block to open that problem.
- **Moves** (expanded) has a row for each station, showing when it moves, halts and puts its mast up, with its weak and lost times underneath. Early departures, and moves still running when the next phase starts, are listed below. Tap one to jump to it.
- **✕** and **▲** with numbers on the right count the problems. Tap them to open the list.

With the **Nets** grid open, playing or choosing a time opens **Problems**, so you can see the map.

### Problems

**Problems** lists everything the planner finds wrong with your comms plan, worst first. Each entry says what is wrong, when, and why. Clashes and weak points also say how to fix them.

- **Lost** ✕ and **Weak** ▲ are gaps in comms: a station that can't reach its net's control, or has only a possible route, and trunk links that fail. The longest come first.
- **Frequency clashes** ≈ are radios or nets that would interfere with each other. See [Frequency clashes](#h-frequency-clashes).
- **Weak points** ◆ are stations that others depend on. See [Weak points](#h-weak-points).

The buttons at the top jump to each group. The number on the Problems icon is how many are lost, in red. If none are lost, it is how many other problems there are, in amber. The timeline shows only lost and weak comms.


- **Tap one** to go to it on the map, at the time it is at its worst. A clash between radios at one station doesn't depend on the time, so the map only moves to that station. If it happens more than once, or is weak for part of the time, each time is listed. Tap one to see it.
- **Fix buttons** appear under it when the planner can make the fix itself. See [Fixing a problem](#h-fixing-a-problem).
- **Open** goes to the station's page so you can change it.
- The list updates by itself about a second after you change the plan, longer for a large plan.
- On a phone, Problems is under **More**. To put it on the tab bar, use **Settings › Display › Phone tab bar**.

### Fixing a problem

When you tap a problem, the planner looks for a change that would clear it. It tries each one on a copy of your plan, through the whole timeline. A button appears only if the change clears the problem, or at least halves how long it lasts, without causing another. The text under the button says which, and what will change.

| Problem | What the planner tries |
| --- | --- |
| A station loses a net or is weak on it | Raising power to your highest power step, first at the station, then at control and the net's rebros. If the station and control are on different frequencies, adding a rebro. |
| Nets that clash | Moving one of the nets from Main to Alt, or back. |
| A trunk frequency clash | Assigning the trunk frequencies from your lists. Locked links keep theirs. |
| Stations that depend on one rebro | Adding a second rebro with the same radios. |

- **A new rebro** goes on the best high ground found near the stations it serves. It stays there in later phases while that works, and moves if not. Check the site before you rely on it: the planner looks at links, not access, cover or the enemy.
- **Undo** appears at the top of Problems after a fix, until you change the plan another way.
- If there is no button, the planner found no single change that works, and says what to try instead. It doesn't fix trunk links that are down, or stations that depend on a satcom bridge.

### Weak points

A weak point is a rebro or a station with a satcom bridge that other stations have no good way round. The planner takes each one away in turn and checks who loses their net, or is left with only a weak route. An example is "3 stations depend on BG1 Rebro for BG1 cmd". The one most stations depend on comes first. To clear it, give those stations another way to control, usually a second rebro.

The control station of a net is not listed, and neither are trunk nodes. The [Network tool](#h-the-analysis-tools) also lists single points of failure, but for the phase in view, and it lets every station relay. Problems lets only rebros and satcom bridges relay, so the two can differ.

### Frequency clashes

These are the checks in the **Frequencies** tool, made through the whole plan:

- **Two nets on one frequency**, where a station on one can be heard by a station on the other.
- **A rebro with two radios on the same frequency**, which can't retransmit.
- **Trunk links** that break the trunk frequency rules.
- **Two nets too close** at one station. The separation needed is set in the Frequencies tool.
- **Harmonics and intermodulation** at one station that land on another of its nets.

A clash between the same two nets at several stations is one entry that names the stations. Two radios on the same net at one station are not a clash, because one is taken to be a spare.

### How gaps are worked out

The planner works through the whole timeline every few minutes (every 5 minutes for a short plan, longer for a long one). At each step it takes every station's position and each radio's antenna, using the on-the-move antenna while moving, and checks whether each member of each net reaches the net's control station. Control is the HQ highest in the chain of command on that net. Routes can go through rebros and satcom bridges in any order and any number of times, for example over satcom then through a rebro, or through a rebro then over satcom. A satcom bridge is down while either end moves. The progress shows on the timeline. Large plans take a few seconds.

- **On the map:** the links each net uses at the time shown are drawn green (good) or amber (possible). Trunk links are drawn too, red when they fail. A station that has lost a net gets a red ring and a label such as "No Bde cmd", or an amber ring with "Weak: …" when only a possible route is left.
- **Why:** examples are "BG1 HQ moving; satcom bridge down while moving" and "A Coy putting the mast up". **Even at the halt** means the gap is there when everyone involved is set up. That is a planning gap, not caused by the move.

## Reading the results

Every prediction comes down to one number, the **margin**: the predicted received level minus the receiver's sensitivity, in dB. The planner turns the margin into a **probability of success**, and the colours show that probability.

**Why a probability.** The prediction is a median. The real signal varies from place to place around it because of small hills, trees and buildings the terrain data cannot see. That variation follows a bell curve in dB with a spread σ (sigma). So:

- 0 dB margin means a 50% chance of success at that spot.
- A margin of 1.28 × σ gives 90%; 1.64 × σ gives 95%.

By default σ comes from ITU-R P.1406 and depends on frequency:

| Band | σ | Margin for 90% | Margin for 95% |
| --- | --- | --- | --- |
| VHF 30–88 MHz | 5.3 dB | +6.7 dB | +8.6 dB |
| HCDR and Trunk Band I, about 300 MHz | 5.7 dB | +7.3 dB | +9.3 dB |
| Trunk Band III, about 2000 MHz | 7.5 dB | +9.6 dB | +12.3 dB |
| Trunk Band IV, 4400–5000 MHz | 8.1 dB | +10.3 dB | +13.3 dB |

**Colours and words**

| Shown as | Means | Default |
| --- | --- | --- |
| Green / good | High chance the link works | 90% or more |
| Amber / possible | Might work; expect it to drop out at times or in places | 50% to 90% |
| No colour, red / fails | Unlikely to work | Under 50% |

Change both thresholds in **Settings › Link standards**. For on-the-move nets, raise "good" to 95% or set σ to about 8 dB, because the default σ covers shadowing but not the fast multipath fading a moving vehicle sees.

**Other results**

- **J/S** (jamming): jammer power minus wanted signal at the receiver. Above your threshold, the receiver is jammed.
- **DF fix ellipse**: the area the enemy's fix will fall inside 95% of the time, given their bearing accuracy. Smaller is worse for you.
- **Fresnel clearance**: how far the worst terrain point sits below the 60% Fresnel line. Negative means the path is obstructed and diffraction loss applies.
- **Min Tx power for good**: the power needed to reach your "good" threshold on that path.

## The path report and PDF

The path report sets out one link in full, for a briefing or a comms annex.

1. In **Analyse → Path profile**, choose the transmitting and receiving radios.
2. Tap **Open path report**. It waits a few seconds while it loads the map tiles.
3. Tap **Print / save as PDF** and choose *Save as PDF* in the print dialog. **Close report** returns to the planner.

The report contains: a status badge with the probability of success, a summary line, a sites table (grid reference, lat/long, ground height, antenna height), a map zoomed to the path, a critical-points table (worst Fresnel point F and worst knife-edge D), the terrain profile, the full link budget, the parameters used, and the method and limitations.

If the two radios are on different bands, the report analyses the link on the receiving radio's frequency, using that radio at both ends, and says so at the top.

## Overlays from other systems (KML and KMZ)

Overlays put KML or KMZ files from C2 systems or GIS over the map: points, lines and areas, in the folders they came in. They are kept on this device only and are never saved in plan files, so sharing a plan never shares them.

1. Tap **Overlays** next to the base-map picker (on a phone, **More → Overlays**, or **Data → Open the Overlays panel**), then **Import KML or KMZ**. You can also drop the files onto the map.
2. Each file becomes one overlay in the list, top of the list drawn on top. Its tick box shows or hides it. **Zoom** fits the map to it, and ▲ ▼ change which is drawn above.
3. **Edit** opens its settings:
   - **Name**.
   - **Opacity**.
   - **Colour**: the file's own colours, or one colour for everything.
   - **Show in phases**: all phases, or only those ticked. Phases are matched by name, so the same overlay can follow several plans.
   - **Folders**: tick boxes for each folder in the file.
   - **Delete overlay** (tap it twice).

The file's own line colours and widths, area fills and packed icons (in a KMZ) are used. Points without an icon get a plain frame: if the item carries a military symbol code (SIDC) or a CoT type, the frame follows the affiliation (blue rectangle friend, red diamond hostile, green square neutral, yellow circle unknown). Names show beside points.

**Tap an item** on the map to see its name, folder, description and data fields, its grid reference (an area's centre, or a line's length). For a point, **Make station here** adds a station of the type chosen under New station, named after the point. For an area, **Use as EM IPB area** makes it the EM IPB analysis area.

Overlays are drawn in the **print map** (with a key entry each) and can be included in the **KMZ export** (**Imported overlays**). Network links (live data from a server) are not loaded, and image overlays are not shown; the panel says how many were skipped. Icons that are links to web servers are not fetched, so those points use the plain frame.

## Printing a map

**Export → Set up print map** puts an orange frame on the map the size of the paper at the chosen scale; everything outside it is dimmed. Drag inside the frame to move it; drag outside it to pan the map as usual.

1. Choose **Paper** (A4 or A3, landscape or portrait) and **Scale** (1:25,000, 1:50,000 or 1:100,000). The frame resizes to match.
2. Under **Show**, tick what goes on the map: coverage (what the current tool has drawn), links, range rings, EM IPB, overlays and station names.
3. Under **Add**, tick the title, phase and date line, the key and the station list (both on page 2, which runs onto more pages if needed).
4. Type any **marking** to print at the top and bottom of every page, such as a classification or handling caveat.
5. Tap **Make PDF**. The PDF is made on this device and downloaded; nothing is uploaded, and it works offline with whatever map tiles or imported maps are stored.

The map page has the grid with two-figure references in the margin (1 km squares at 1:25,000 and 1:50,000, 2 km at 1:100,000), a scale bar, a north arrow, the grid's name and the data credits. On a phone, **Options** opens and closes the settings so the frame stays in view. **×** or **Cancel** closes the frame. If a map server does not allow its tiles in files, the page uses shaded relief instead and says so.

## Exporting to Google Earth, ATAK and GIS

**Export** at the top of the page (or **Settings › Plan › Export KMZ**) saves the plan as a **KMZ** file that opens in Google Earth, ATAK, QGIS, ArcGIS and most mapping tools that accept KML. Each item arrives as a layer you can switch on and off.

**Plan.** Tick what to include:

- **Stations**, with the same symbols as the map. Tapping one shows its type, grid reference, ground and radios.
- **Trunk links**, coloured green, amber or red, with the bearings from both ends and the distance.
- **Net links**, every pair on each net.
- **Routes**.
- **Enemy positions**. Untick to leave them out.

If EM IPB has been run, an **EM IPB** folder is added with the analysis area outline and a pin for each commanding site, screened area and built-up area, and the masts, broadcast and radar sites, airfields and power lines from OpenStreetMap.

You can export this phase only, or all phases with one folder each. The other phases start switched off.

**Coverage layers** are for the current phase:

- **What is on the map now** is ticked when a tool has drawn a map, for example Best station for Div comd.
- **Net coverage**: a table with a tick box for Overall coverage, Best station and Rebros only for every net. **Tick overall coverage for every net** does the first column in one go.
- **Intercept footprint** for each HQ.

Each coverage layer carries its own key, so it makes sense without the planner.

**Draw coverage as** image, outline or both:

- An **image** looks like the app's map, but goes blocky when you zoom in.
- **Outlines** are crisp lines round each area at any zoom, slightly smoothed, and let the map show through. On a Best station layer, each station's area gets its own outline in its colour.

**GeoTIFF.** Tick **Also save a GeoTIFF** to get a second file, a ZIP with one GeoTIFF per coverage layer. Each GeoTIFF holds the value in every cell (for example dB above sensitivity), so it can be restyled or measured in QGIS or ArcGIS.

Layers are re-fitted from the planner's flat grid to latitude and longitude, so they line up with the base map in other tools, even across a 300 km area.

The file holds your unit locations and frequencies: handle it like any document that does. It is made on your device, and nothing is uploaded.

## Map tools

The buttons under the map open five tools. Tap a button to open its tool and again to close it. While a tool is open, taps on the map go to the tool, and tapping a station doesn't open its move card. Tapping on or near a station uses its exact position.

**Measure.** Tap points to measure a route. Each leg shows its distance and its bearing in degrees true and on the OS or UTM grid, labelled on the map. The panel gives the total, and the straight-line distance and bearing from start to end. Distances are great-circle distances, accurate across the largest areas. Use **Undo last point** or **Clear** to start again.

**Range rings.** Set the distances (for example `5, 10, 20` km), then tap the map or a station to draw rings round it. Each set can be removed on its own, or all cleared at once. These rings are for the session only. To keep rings on a station, tick **Show range rings** in its editor in the **Stations** tab and set its distances. Those rings are saved with the plan and show on the map, in the plan summary maps, and in every phase.

**Line of sight.** Tap two points or stations. You get the terrain profile with earth curvature, the line of sight and the Fresnel zone, plus a clear result:

- **Clear line of sight**: 60% of the first Fresnel zone is clear.
- **Fresnel zone obstructed**: the line of sight is clear but the ground comes too close, so expect some extra loss.
- **Blocked**: the ground rises above the line of sight. The panel says by how much, and where.

Set the height above ground at each end and the frequency (for the Fresnel zone). Use it for recce before you place anything.

**Go to.** Type an OS grid reference, MGRS or "lat, lon" and tap **Go**. The map centres on it with a red marker and the readout shows it. If it is outside the current area, it says how far, and you can move the area in the **Area** tab.

**Convert.** Tap the map, or type a reference, to see it as an OS grid reference (in Great Britain), OS easting and northing, MGRS, decimal lat/long, and degrees/minutes/seconds. The panel also shows ground height and type. Each line has a **Copy** button.

Magnetic bearings are not shown yet: they need the official World Magnetic Model coefficient file.

## The plan summary

The plan summary prints the whole plan as one document, like a signals annex. Open it with **Plan summary** at the top of the page (or in **Settings › Plan**).

**Options.** Set a title, who prepared it, and a protective marking (such as OFFICIAL-SENSITIVE), which prints at the top and bottom of every page. Choose this phase only or all phases, and whether to include enemy positions: untick that to produce a copy safe to hand out more widely, which also leaves out the two enemy-based sections. Then tick the sections you want this time. Your choices are kept with the plan, and **Change sections** at the top of the summary takes you back to them.

| Section | What it shows |
| --- | --- |
| Cover and contents (always) | Title, area, phase, date, prepared-by and signature boxes, and a contents list |
| Overview map | All stations, with trunk links coloured by how well they work |
| Station list | Every station in chain-of-command order, with grid reference, ground and who it reports to; enemy positions listed separately |
| Radios and frequencies | Every friendly radio by frequency: net, station, power, mast, antenna and pointing |
| Comms matrix | A grid of stations against nets, showing who is on which net |
| Net links | Every direct link on each net, weakest first, with its chance of success |
| Net coverage maps | A coverage map for each net, two to a page |
| Trunk links and profiles | The Trunk links results, with a terrain profile for each link |
| Network resilience | The Network results: routes to the top HQ, single points of failure and critical links |
| Phase and move plan | Each station's grid reference in every phase, and how far it moves |
| Signature and DF exposure | Intercept results for each HQ, and the Reduce power table for all stations |
| Jamming vulnerability | Each jammer against the friendly net nearest its frequency |
| Rebros | Each rebro, its nets and how well it reaches each member |
| Satcom bridges | Each station with a satcom bearer and SVB, the nets on its SVB, and the nets each satcom link extends |
| Alternate HQ sites | The Station siting results for each HQ |
| EM IPB | The analysis area, threat, commanding ground, screened or low-signature areas, built-up areas and civilian infrastructure, with grid references, if EM IPB has been run |
| Issues | Failed links, masts over the limit, and the frequency check |
| Assumptions and limits | The model, settings, data sources and what is not modelled |

The results are produced by the same tools as the Analyse tab, so the figures match what you see on screen. With all sections ticked, building takes up to a minute while the maps download. Tap **Print / save as PDF** to print it or save it as a PDF. Hidden stations are left out.

## Choosing a propagation model

Set the model in **Settings › Advanced › Propagation model**. **About this model** under the list says what each is for. Automatic suits most plans.

| Model | Use it for | Frequencies | Strength | Weakness |
| --- | --- | --- | --- | --- |
| Automatic | Mixed networks | All | Ground wave below 30 MHz, standard terrain from 30 MHz to 1 GHz, line-of-sight link from 1 GHz | As the models it picks |
| Ground wave (HF) | HF nets out to tens of kilometres, and further over the sea | Below 30 MHz | ITU-R P.368 ground wave over the land and water under the path | Smooth earth: hills aren't modelled for the ground wave. Skywave (NVIS) from VOACAP is a monthly median |
| Standard terrain | VHF/UHF ground nets | 30 MHz – 3 GHz | Real terrain, earth curvature, credits hilltops; fast | Can be optimistic behind several ridges |
| Multi-ridge (Deygout) | Hilly, broken ground | 30 MHz – 3 GHz | Adds up to three separate ridges; more cautious | Can over-predict where ridges are close together |
| Line-of-sight link | SHF trunk and radio relay | 1 – 15 GHz | Free space plus diffraction; standard for point-to-point links | Optimistic for low antennas at VHF/UHF |
| Okumura-Hata / COST-231 | Vehicles and handhelds in and around towns | 150 – 2000 MHz (extended 30 MHz – 3 GHz) | Built from large measurement campaigns; urban, suburban or open from land cover | Ignores the terrain profile; calibrated for a 30–200 m mast to a 1–10 m antenna over 1–20 km |
| Egli | Quick cross-check | 40 MHz upwards | Very simple; measured over irregular terrain | Ignores the terrain profile; tuned to gently rolling ground |
| Longley-Rice (ITM) | VHF/UHF nets and trunk links over real terrain; a reference cross-check | 20 MHz – 20 GHz (best 40 MHz – 10 GHz) | The NTIA Irregular Terrain Model: blends two-ray line of sight, smooth-earth and knife-edge diffraction and troposcatter from the profile; can give its own spread for each path | Slower; designed for paths of 1 km or more; no buildings or trees beyond the clutter at each end |

**HF.** Radios below 30 MHz use the ground wave and VOACAP skywave (NVIS) when the model is Automatic. See [HF: ground wave and NVIS](#h-hf-ground-wave-and-nvis).

The empirical models (Hata and Egli) never predict less loss than free space. Run the same plan under two models when a decision is close: if they disagree, treat the result as marginal.

**Longley-Rice (ITM)**

When you pick Longley-Rice, four more settings appear under the model:

| Setting | Default | What it changes |
| --- | --- | --- |
| ITM radio climate | Maritime temperate, over land | The climate ITM uses for its median and time variability. The default suits the UK and north-west Europe |
| ITM ground | Average ground | Ground constants (permittivity and conductivity): average, poor (dry, sandy, rocky), good (wet farmland), fresh water or sea water |
| ITM polarisation | Vertical | Vertical for whips and most tactical radios; horizontal for horizontally mounted yagis and dishes |
| Spread used for success chance | Planner σ | Planner σ treats ITM's result like any other model's. **Use ITM's own variability** gives each path its own spread instead |

ITM works out terrain roughness (Δh) and effective antenna heights from the profile and decides whether each path is in its line-of-sight, diffraction or troposcatter range. Over flat ground with vertical whips at low VHF it can predict a few dB less loss than the standard model, because real ground helps vertically polarised signals; with horizontal polarisation the two agree closely. Frequencies below 20 MHz or above 20 GHz fall back to the standard model.

**Planner σ or ITM's own variability.** By default the chance of success uses the same σ as every other model (ITU-R P.1406 by frequency, or the value you set), so results stay comparable when you switch models. With **Use ITM's own variability**, each path gets its spread from ITM: the location variability grows with terrain roughness and frequency, and the time variability with distance. Over flat, open ground σ can fall below 1 dB, so the map changes sharply from green to nothing; over hills it can reach 10 dB or more, so a large margin is needed for "good". Coverage maps then say the range of σ used, and the path report shows σ for that path with its location and time parts. The σ box in Settings is not used while this is on.

## HF: ground wave and NVIS

HF radios (below 30 MHz) reach in two ways: the **ground wave**, which follows the ground out to tens of kilometres, and the **skywave**, sent upwards and returned by the ionosphere. NVIS (near-vertical incidence skywave) uses the skywave to fill a circle out to a few hundred kilometres, including the dead ground behind hills. Which one carries a link depends on the antennas, the distance, the frequency, the month and the time of day, so an HF link that works at noon can fail before dawn.

### Checking an HF link

1. **Set up the radios.** In **Stations**, set each radio's band to HF and its frequency, and choose its **HF antenna** (see below). For NVIS, use a dipole or a tied-back whip, and set the dipole's height.
2. **Open Analyse › HF link** and choose the two radios.
3. **Set when.** Choose the **Month**, **Time of day (UT)** and **Sunspot number** in the tool. They are the same as the HF settings in Settings. By default the month comes from the plan date and the hour from the phase start time, so check them: a phase starting at 0600Z in December is before sunrise.
4. **Read the result.** The tool shows:
   - the chance of success, and whether the ground wave or the skywave carries the link;
   - **why** it fails, in plain words: for example "5.2 MHz is above the MUF (2.4 MHz) on most days at 0600Z", a ground wave too weak for the distance, or an antenna that sends little upwards;
   - a better frequency for that hour, and the hours your frequency works;
   - a table of ground wave against skywave: path loss, margin on its own, take-off angle, each antenna's gain, the MUF and how often the frequency is below it, the spread and the noise;
   - **Which frequencies work, by hour**: a grid of 24 hours across and frequencies up, each cell green (good), amber (possible) or pale (fails) for this path and these antennas, with the MUF as a dashed line. Your frequency and the hour in use are boxed. Tap a cell for its figure.
5. **Plan the frequencies.** Pick a frequency for each part of the day from the grid, typically higher by day and lower at night, and put them in the net's frequency plan.

The same figures go into every other tool: the link colours, Coverage, Net coverage, the Network tool and the path report.

### HF antennas

HF radios have an **HF antenna** choice in the station's radio settings. The planner sets the radio's gain from the antenna, the frequency, its height and the ground.

| Antenna | Polarisation | What it does in the planner |
| --- | --- | --- |
| 2 m and 4 m vehicle whip | Vertical | Ground wave only. Each can be **Tied back**, which costs ground wave and gives a little skywave |
| 12 m cosite (with radials) | Vertical | Ground wave only, much stronger than a whip |
| ¾-wave end-fed | Vertical and horizontal | Ground wave from the vertical part and skywave from the horizontal part. Set the height of the vertical part (6 m unless you change it) |
| Sloping wire | Mostly vertical | Mainly ground wave, about 3 dB stronger towards its low (coupler) end, plus some skywave. It points its low end at the most distant station on its net by itself. Set the height of the top of the wire (8 m unless you change it) |
| ½-wave horizontal dipole | Horizontal | Skywave (NVIS); almost no ground wave beyond a few kilometres. Set its height (6 m unless you change it) |
| Droopy dipole (inverted V) | Horizontal | As the dipole. Set the height of the apex (8 m); the ends are taken to be about 2 m up |
| Broadband dipole (terminated) | Horizontal | As the dipole but a few dB down, more at the low end, for the power lost in its terminating resistor. Set its height (8 m) |
| NVIS antenna, Custom | As entered | Enter the gain along the ground, the gain at high angles and the polarisation |

**How the gains are worked out.** Every antenna except Custom was modelled with **NEC-2**, the standard method-of-moments antenna program, over each of the four land grounds in Settings, across 2–30 MHz and over a range of heights. The planner reads its gain from those results. The models are generic: a whip on a box-shaped vehicle body, a 12 m vertical with eight radials, a 40 m terminated folded dipole, and so on, with a matching unit of reasonable quality (Q 150) where the antenna needs one. They are not measurements of any particular equipment, so enter your own **Efficiency** if you have a figure for your fit.

What NEC shows, and the planner therefore does:

- **Dipole height matters for NVIS.** Upward gain is best at about 0.15–0.25 wavelength up (around 10–15 m at 5 MHz) and falls away quickly below 0.05 wavelength (3 m at 5 MHz), where most of the power goes into the ground. The same mast is relatively higher at a higher frequency.
- **Short whips are very inefficient at the low end of HF**: about 3% for a 2 m whip at 3 MHz, about 30% at 8 MHz.
- **Tying a whip back over the vehicle gives little skywave.** Lying close to the metal body, it sends only a little upwards, and it loses some ground wave. Use a dipole or end-fed for NVIS.


### Ground wave

Radios below 30 MHz use the ground wave model when the model is Automatic. At HF the signal follows the ground, and how far it reaches depends mostly on the frequency and the ground under the path: much further over the sea than over dry land. The planner reads land and water along each path from the land cover, and combines them with Millington's method. Set the ground type in Settings › Advanced (**HF ground (land)** and **HF ground (water)**). Outside noise usually limits HF links, so keep **Radio noise environment** set to suit the area.


### Skywave (NVIS)

Radios below 30 MHz also get the skywave: the signal sent upwards and returned by the ionosphere. Near-vertical incidence skywave (NVIS) fills a circle out to a few hundred kilometres, including the dead ground beyond the ground wave. The planner uses **VOACAP**, the U.S. Government's HF prediction program, running inside the browser with its monthly ionosphere maps, so it works offline and with **Use only my data**.

- **What VOACAP gives:** the loss between isotropic antennas, the take-off angle, how often the frequency is below that day's maximum usable frequency (MUF), the day-to-day spread and the radio noise (atmospheric, man-made and galactic) at the receiver. These are monthly medians: on a given day the ionosphere can differ a lot.
- **Antennas:** the planner applies each antenna's gain at the take-off angle. A low dipole radiates upwards and is good for NVIS; a vertical whip sends almost nothing straight up; tying a whip back helps (about 5 dB at high angles in the planner's estimate). The radio settings show each antenna's gain at 80°.
- **Combined with the ground wave:** the two add together, so near the station the ground wave carries the signal and further out the skywave does. Where the skywave carries it, the chance of success uses VOACAP's spread, which is wider than the ground wave's.
- **When:** Settings › Advanced › **HF month**, **HF time of day (UT)** and **Sunspot number (SSN)**. By default the month comes from the plan's date (or this month if the plan has no date), and the hour from the phase start time, or the playback time while playback is open. Look up the predicted sunspot number for the month from a space-weather service; 100 is the default.
- **Noise:** at HF the outside noise is far above any receiver's own, so the planner uses VOACAP's noise at the receiver and takes HF receivers to have a 15 dB noise figure. A 0.5 µV (−113 dBm) receiver then needs about 10 dB signal-to-noise in 3 kHz.
- **Usable frequencies by hour:** the **HF link** tool shows this for one link (below), and Coverage for an HF radio adds a chart of the frequencies that give a link at a typical NVIS distance, hour by hour, with the MUF and the radio's own frequency marked red where it fails. The note under it suggests a frequency that works for most of the failing hours.
- **Switch it off** with Settings › Advanced › **HF skywave (NVIS)** to see the ground wave alone.

## Training

**Training** (above Help, or under **More** on a phone) has ready-made plans with a job to do. You work them with the normal tools, then the planner marks the result and explains it.

| Level | Scenarios |
| --- | --- |
| Battlegroup (up to 2 rebros) | Dead ground, Loud HQ, Frequency clash, Single point of failure, Lose a rebro partway through, On the move |
| Brigade (up to 8 rebros and 6 trunk nodes) | Main HQ step-up, Advance to contact, River crossing, Relief in place |
| Division (up to 8 rebros and 8 trunk nodes, on a 200 km area) | Build the trunk network, Deep advance, Lose a node mid-operation, Commit the reserve |

- **Start scenario** opens one. A blue **TRAINING** bar stays across the top. Your own plan is set aside, and **Exit** brings it back exactly as you left it. An unfinished scenario can be carried on later; starting another one drops it.
- **Brief** gives the situation, your task, the limits and how it is marked. **Assets** lists what you have spare and what is already deployed. Use **Place** or **Move**, then tap the map. Stations that move during a scenario are placed phase by phase: moving one in a phase moves it for the phases after as well.
- A rebro passes traffic between two frequencies. To reach a station through one, open the station (**Stations** › **Edit**) and set its radio's **Sub-net** to **Alt**.
- To change when a move starts, choose the phase, open the station in **Stations** and set **Depart**.
- Where a scenario gives you a list of frequencies, change them in **Nets**, using only those.
- Link trunk radios with **Links to** in the station editor, then use **Trunk** › **Assign frequencies**.
- Satcom bearers are fitted in the station editor, and work only while the station is halted.
- **Problems** and the gaps on the timeline are hidden until you submit. A hint costs 5 marks.
- **Submit** marks your plan out of 100 (pass mark 70). The brief shows what the marks are for, and 10 are for keeping the limits. Any plan that works earns the marks. The debrief lists what cost marks, shows an **Example solution** on the map, and **Save result** keeps a text copy to hand in.

Scenarios ignore woods and buildings, so that everyone is marked alike. Marks come from what the planner predicts: real ground, weather and an active enemy can change the result. The asset figures are made-up examples. A scenario needs the terrain for its area (Salisbury Plain, or the Midlands for division): to use one with no connection, download that area in **Data** first.

### Making your own scenarios

Anyone can make a scenario and share it as a file. In **Training**, choose **Make one from the plan on screen**, or copy a built-in scenario and change it. Your own plan is set aside, as for a scenario, and a blue **MAKING** bar stays across the top until you **Exit**. The draft is kept, so you can carry on later.

1. **Plan**: the map is where the scenario starts. Set it up with the normal tools, including phases, and **Enemy DF** and **Enemy jammer** stations if you want them.
2. **Brief**: the name, your name as others will see it, level, the situation, the task, limits and a hint.
3. **Assets**: spare rebros, trunk nodes and satcom bearers and when they arrive, the power and mast limits, any frequencies the trainee may change to, and which stations the trainee moves or places, or are lost partway.
4. **Marks**: what earns marks. They add up to 90, with 10 for keeping the limits. Set the pass mark.
5. **Solve**: **Try it** runs it exactly as others will get it. **Use as the example and go back** keeps your answer as the example solution. You can only save a scenario you have passed, and after changing it you solve it again.

**Save scenario file** downloads it. Send it by email or a shared folder. The other person chooses **Open a scenario file** in **Training**, and it appears in their list with your name, the date and the version. A file holds only plan data and text. It also holds your example solution, so anyone determined can read the answer. Use made-up places, frequencies and radio figures.

### Comparing results

After **Submit**, type your name in the debrief and choose **Save result file**, then send it to whoever is running the training.

That person opens **Training** and chooses **Open result files** (several at once if they like). Results are grouped by scenario, with the average score, how many passed and the mark people found hardest. **View** opens one person's answer on the map with their debrief, and the example solution to compare. Each answer is marked again on your device, and you are told if that differs from what the file says. For a scenario you did not make, open its scenario file first. A determined trainee could still alter an answer before sending it, so treat this as practice rather than a formal test.

## Settings reference

Settings has five sections. Tap one to open it; opening another closes it. Under each name is a one-line summary, such as "Good 90%, possible 50%", so you can check it without opening it.

- **Changed settings:** anything that differs from its default is marked **Changed**, with the default and a **Reset** button. The section's name shows how many are changed.
- **Where they are kept:** Colours and the phone tab bar stay on this device. Everything else is saved with the plan, so anyone you send the plan to gets the same settings.

### Plan

The plan's name, **Save to file**, **Open file**, Plan summary, Export KMZ, the example plan, **Clear all**, backups, and copying the plan as text (see *Saving, sharing and security*).

| Setting | Default | What it changes |
| --- | --- | --- |
| D-day date | Empty | Turns D-day times into real dates |

### Display

| Setting | Default | What it changes |
| --- | --- | --- |
| Colours | Dark | Dark, Light or match this device. Kept on this device, not in the plan |
| Phone tab bar | Map, Stations, Nets, Analyse | The four sections along the bottom on a phone. Only shown on a phone; kept on that phone |
| Grid references | Automatic | OS grid in Great Britain, MGRS elsewhere, or lat/long |
| Station symbols | Simple boxes | Simple boxes or APP-6 D military symbols, on the map, in lists and in exports |
| Show times as | Relative to D-day | Times as D-4 or D+1, or as actual dates once D-day has a date |
| Time zone suffix | Automatic | The letter times are shown in. Changing it does not move any times |

### Link standards

| Setting | Default | What it changes |
| --- | --- | --- |
| "Good" needs a success chance of | 90% | The green threshold everywhere |
| "Possible" needs at least | 50% | The amber threshold, and the edge of dead ground |
| System loss | 3 dB | Cables, connectors and other fixed losses on each link |
| Radio noise environment | Rural | Background radio noise that raises each receiver's real threshold above its quoted sensitivity (see below). Off, Quiet rural, Rural, Residential or Town |
| Receiver height for maps | 2 m | Height of the receiving antenna across coverage maps |
| Clutter at each end | From ESA WorldCover | Land-cover loss at each end, from the real land-cover map; or fix it everywhere to open, woods or town |
| Buildings and trees on paths | Off | Adds measured heights along the whole path, where your surface or object-height files cover it |

### Enemy

| Setting | Default | What it changes |
| --- | --- | --- |
| Enemy intercept sensitivity | −120 dBm | Used by the Intercept footprint |
| DF bearing accuracy | ±2° | Size of the enemy's fix ellipse |
| Jamming threshold J/S | 0 dB | Above this, a receiver counts as jammed |
| Reference emitter for DF maps | 50 W | Used when you run Coverage on an enemy DF site |

### Advanced

Most plans can leave these alone.

| Setting | Default | What it changes |
| --- | --- | --- |
| Propagation model | Automatic | Which path-loss model every tool uses |
| ITM radio climate, ground, polarisation, spread | Maritime temperate over land, average ground, vertical, planner σ | Only shown and used with the Longley-Rice model (see *Choosing a propagation model*) |
| Earth curvature k | 4/3 (standard) | Radio horizon. Use 1.0 for a cautious, sub-refractive case |
| Signal variability σ | 0 (automatic) | 0 uses ITU-R P.1406 by frequency; any other value overrides it. Not used when Longley-Rice is set to use its own variability |
| HF skywave (NVIS) | On | VOACAP skywave added to the ground wave for radios below 30 MHz |
| HF month, time of day, sunspot number | From the plan, from the plan, 100 | The month, UT hour and sunspot number for HF skywave |
| HF ground (land), HF ground (water) | Land (average), sea | Ground under HF ground-wave paths: wet, average, medium dry or very dry land; sea or fresh water |
| Co-site separation | 5% | Minimum frequency gap between radios at one station |
| Channel width | 25 kHz | Tolerance for harmonic and intermodulation hits |
| Default vehicle speed, speed unit | 40 mph | Used for moves with no speed or arrival time of their own |
| Time to put a mast up | 15 min | Added after arriving, or at a halt with the mast up, for radios with an on-the-move antenna |
| On-the-move antenna height, gain | 2 m, 0 dBi | Filled in when you give a radio a different antenna on the move |

The Station siting weights, rebro mast height and keep-away distance are set inside their tools.

## Saving, sharing and security

**Saving.** The plan saves itself in this browser on this device as you work. It is not stored online, so it will not appear on another device or browser, and clearing the browser's data deletes it.

**Plan files (Settings › Plan)**

- **Plan name:** give the plan a name, for example the exercise. It is saved with the plan and used for the file name.
- **Save to file** saves the whole plan (stations, radios, phases, routes, nets and trunk frequencies, area and settings) as a .json file named after the plan and the time, for example "Ex Iron Hawk 2026-12-15 0814.json". Some browsers ask where to save it; others put it in your downloads folder. On an iPhone it goes to the Files app.
- **Open file** opens a saved plan, replacing the one on screen. You can also drop a plan file anywhere on the page. Plans saved from older versions open too.
- Under the buttons it says when you last saved to a file, and whether the plan has changed since.
- To move a plan to another computer or phone, or send it to someone, save it to a file and open the file there.

**Backups.** Before anything replaces your plan (opening a file, loading the example, pasting a plan, restoring a backup or Clear all), and every half hour while you work, a copy is kept in this browser. The last 10 are listed under **Backups in this browser** with their time and reason. **Restore** (tap twice) brings one back, keeping a backup of what you had; **Save to file** saves that backup as a file. Backups live in this browser only, so clearing its data removes them too: save to a file for anything you want to keep.

**Copy and paste a plan as text.** Under **Copy and paste a plan as text**, **Copy plan** copies the plan as text to paste into a message, and **Load pasted plan** loads text pasted into the box.

**Starting again.** **Clear all** wipes stations, radios, phases and routes; tap it twice to confirm. **Load example plan** loads a worked example in the part of the map you are looking at, centred on the middle of the view and sized to fit it. Zoom out first for a bigger plan: one battlegroup in a small view, up to nine in a large one. It uses every part of the planner: the VHF net plan with sub-nets and a rebro, HCDR, trunk links, HF with each antenna type, a satcom bridge, enemy DF sites and jammers, three timed phases with routes, halts and antennas on the move, range rings, symbols, a hidden reserve and an EM IPB area. A backup is kept before either.

**What leaves your device**

| Sent | To | What it reveals |
| --- | --- | --- |
| Map tile requests | OpenTopoMap, OpenStreetMap or EOX (satellite) | The area you are viewing |
| Terrain and land-cover requests | Amazon Web Services, ESA Terrascope, or OpenStreetMap Overpass if the others fail | The area you set |
| Place-name searches | OpenStreetMap Nominatim | The words you typed |
| Station positions, radios, plans | Nobody | Nothing: they never leave the device |

To hide the real area of interest, centre the area away from it so it sits off-centre, or enter grid references rather than place names. Treat a copied plan as you would any document holding unit locations and frequencies.

## Using it with no connection

The planner saves itself on your device the first time you open it, so it opens and works without a connection afterwards. It also keeps the terrain, land cover and map tiles for the areas you have viewed, so those areas still load with no connection. **Data › The app** shows how much is stored.

**Install it as an app** (recommended on a laptop):

- **Chrome or Edge:** tap **Install the app** in **Data › The app**, or choose Install in the address bar or browser menu.
- **iPhone or iPad (Safari):** tap Share, then **Add to Home Screen**.

The app gets its own icon and window. It opens from the icon even after you close the browser or restart the device, and it doesn't need the browser to be open first. Your plans and stored areas stay on the device.

**Offline areas** (in the **Data** section) make sure a whole area is on the device, not just what you happened to view:

- **Download this area** saves the terrain and land cover for the current area, and (if ticked) the masts, power lines, airfields, radars and town names that EM IPB shows. The button shows the rough size first: about 9 MB for a 50 km or 100 km area.
- To save a different area without changing your plan, tap **Download another area…**, move the square, then **Download only**. It is named after the nearest town.
- Each saved area is listed with its size and date. **Use** makes it the planner's area; **Load** reloads it if it is already the area but its terrain hasn't loaded; **Retry** fetches any tiles that failed; **Delete** removes it (tiles another area also uses are kept).
- Downloaded areas are kept until you delete them. **Clear saved maps and terrain** (in Data › The app) doesn't touch them.

**Moving an area to another laptop** (including one that never goes online):

1. On the connected device, download the area, then tap **Export pack**. It saves one file, for example *Salisbury Plain area.rfarea*, with the terrain, land cover, infrastructure and any map tiles you have viewed there. Copy it to a USB stick.
2. On the other laptop, open the planner, go to **Data › Import area pack** (or drop the file on the page), then tap **Use**.
3. Open or copy your plan file across the same way. The pack holds only map data, never your plan.

The other laptop still needs the planner itself: either installed from the website while it was once online, or the portable version.

**Before you go offline:** download the areas you will work in, and zoom in on the map anywhere you want map detail, because only map tiles you have viewed are kept. Then save your plan to a file as a backup.

**Without a connection:**

- The top bar shows **OFFLINE**.
- Everything that runs on the device works as normal: coverage, links, nets, trunk, EM IPB and saving.
- Your own imported map data works with no connection.
- Areas you haven't viewed or downloaded can't load. EM IPB uses the masts and power lines saved with a downloaded area. Place-name search and map tiles you haven't viewed need a connection.

**Keeping it:**

- **Keep offline data** asks the browser not to clear the stored data when the device runs short of space. Installing usually does this for you.
- Clearing your browsing data for the site, resetting the browser, or a work laptop that wipes the browser at logoff removes the app and its data. Keep your plans saved as files.
- **Clear saved maps and terrain** frees the space. Your plan is not affected.

**Updates** arrive by themselves: whenever the device is online, opening the planner fetches the latest version.

## How the predictions are made, and their limits

The planner gives planning estimates, not guarantees. Confirm critical links on the ground before relying on them.

**Model**

- **Free space:** 32.45 + 20 log f(MHz) + 20 log d(km).
- **Plane earth:** 40 log d(m) − 20 log h₁h₂.
- **Diffraction:** Bullington equivalent knife edge, J(v) per ITU-R P.526.
- **Clutter at each end:** built-up 8 / 14 / 20 dB and shrubland 2 / 4 / 6 dB (VHF / UHF / SHF). Woodland is 6 dB below 230 MHz; from 230 MHz, Weissberger foliage loss over the depth of wood the path crosses from that end (up to 400 m).
- **σ (location variability):** 5.25 + 0.42 log(f/100) + 1.01 log²(f/100) dB (ITU-R P.1406, clamped to 100–3000 MHz). A 0 dB margin is 50%, +1.28σ is 90% and +1.64σ is 95%.

- **Path loss** depends on the model you choose (see *Choosing a propagation model*). The standard model is the larger of free-space and plane-earth loss, plus Bullington knife-edge diffraction over the terrain profile (ITU-R P.526), plus clutter loss at each end, plus system loss.
- **Plane earth** uses antenna heights above the average terrain along the path, so hilltop sites get credit for their height.
- **Earth curvature** uses the effective-earth factor k.
- **Directional antennas** lose 12 × (angle off the beam ÷ beamwidth)² dB, up to the front-to-back ratio.
- **Radio noise:** a receiver can't hear signals below the background noise its antenna picks up from engines, power lines, buildings and the galaxy. The planner adds this to every receiver's sensitivity, friendly and enemy, using the ITU-R P.372 median noise for the chosen environment and a 6 dB receiver noise figure. In rural ground that is about +16 dB at 44 MHz, +9 dB at 88 MHz, about +1 dB at 225 MHz and nothing at SHF, so it mainly shortens low-VHF ranges. Use Residential or Town near built-up areas, vehicle parks or generators. The path report shows the allowance used.
- **Probability** = Φ(margin ÷ σ), with σ from ITU-R P.1406 unless you set it, or ITM's own spread for each path when you choose that.
- **Longley-Rice (ITM):** the NTIA Irregular Terrain Model, version 1.4, point-to-point mode, ported line by line from NTIA's reference code. It gives the median basic transmission loss (50% of time, locations and situations) with surface refractivity 301 N-units; land-cover clutter at each end and system loss are added as for the other models. The port reproduces NTIA's published test cases to 0.01 dB. ITM's own spread, when used, combines its location variability and its time variability above the median: σ = √(σL² + σT²).
- **HF skywave:** VOACAP (NTIA/ITS), translated from Fortran to C with f2c and compiled to WebAssembly. On 16 test circuits over 24 hours, 98.7% of its printed results are identical to the compiled Fortran program and the rest differ only in the last printed digit.
- **Ground wave (HF):** NTIA's LFMF smooth-earth method for ITU-R P.368, ported line by line and checked against NTIA's examples and the C++ code to within 0.000001 dB. Mixed land and water paths use Millington's method.
- **DF fix** combines each hearing DF site's bearing error (your accuracy × range) into a 95% error ellipse.

**Data**

- **Terrain:** AWS Terrain Tiles (mostly SRTM-derived), on a 1000 × 1000 grid over the area (50 m at 50 km, 300 m at 300 km). Coverage maps use 250 × 250 cells.
- **Land cover:** ESA WorldCover 2021, a 10 m map of tree cover, built-up areas, shrubland, water and open ground, read from the Terrascope map service or ESA's files; if neither is reachable, OpenStreetMap woods, built-up areas, scrub and water are used instead (areas up to 100 × 100 km). The Area tab says which source loaded. At each end of every path the planner adds loss for the land cover there: built-up 8/14/20 dB and shrubland 2/4/6 dB at VHF/UHF/SHF. In woodland it uses 6 dB below 230 MHz, and from 230 MHz Weissberger's foliage model over the depth of wood the path crosses from that end, up to 400 m. Station siting scores woods and built-up ground as cover.
- **Base maps:** OpenTopoMap, OpenStreetMap, and Sentinel-2 cloudless satellite imagery by EOX. The 2024 satellite layer is licensed for non-commercial use only.

**Not modelled**

- Woods or towns in the middle of a path: they count only at each end. Mid-path ridges are covered by the terrain. Individual buildings are not modelled.
- Fast multipath fading on the move (raise the "good" threshold to allow for it).
- Hills under an HF ground-wave path (the ground wave assumes smooth earth), and day-to-day changes in the ionosphere (HF skywave is a monthly median).
- Rain, seasonal foliage, interference from other users, and atmospheric ducting.
- Antenna patterns in the vertical plane, apart from HF antennas at the skywave take-off angle.

## Third-party software

The Longley-Rice model is a JavaScript port of the **Irregular Terrain Model (ITM)** reference implementation by the U.S. Department of Commerce, National Telecommunications and Information Administration (NTIA), Institute for Telecommunication Sciences (https://github.com/NTIA/itm). That software is a work of the U.S. Government and is not subject to copyright protection in the United States; in other countries NTIA grants a royalty-free, worldwide right to modify and distribute it. NTIA/ITS provides it "as is" and makes no warranty of any kind. This version was modified on 21 December 2026: it was translated from C++ to JavaScript, its functions renamed, its warnings and errors simplified, and a function added that returns ITM's own spread for a path; the model maths is unchanged. The notice is also at the top of js/itm.js.

The HF ground-wave model is a JavaScript port of NTIA's **LFMF-SmoothEarth** reference implementation of ITU-R P.368 (https://github.com/NTIA/LFMF). It was developed by employees of the U.S. Department of Commerce, National Telecommunications and Information Administration (NTIA), and under Title 17 United States Code Section 105 is not subject to copyright protection within the United States. Outside the United States, NTIA grants a non-exclusive, irrevocable, royalty-free right to publish, prepare derivative works and distribute it worldwide. Changed 24 December 2026: translated from C++ to JavaScript, keeping only the Airy functions the method uses, and returning no result instead of raising errors. NTIA makes no warranty of any kind as to the software or its results.

HF skywave uses **VOACAP** (Voice of America Coverage Analysis Program) from the voacapl distribution by J. A. Watson (https://github.com/jawatson/voacapl). The VOACAP notice reads: "The software contained within was developed by an agency of the U.S. Government. NTIA/ITS has no objection to the use of this software for any purpose since it is not subject to copyright protection in the U.S. No warranty, expressed or implied, is made by NTIA/ITS or the U.S. Government as to the accuracy, suitability and functioning of the program and related material, nor shall the fact of distribution constitute any endorsement by the U.S. Government." J. A. Watson's modifications are under the Creative Commons CC0 licence. Changed 24 December 2026: translated from Fortran to C with f2c and compiled to WebAssembly, with a new main program for single point-to-point runs and small source fixes for the translator (see tools/voacap in the source). The CCIR ionospheric coefficients come with VOACAP.

The WebAssembly build includes **libf2c**: Copyright 1990 - 1997 by AT&T, Lucent Technologies and Bellcore. Permission to use, copy, modify, and distribute this software and its documentation for any purpose and without fee is hereby granted, provided that the above copyright notice appear in all copies and that both that the copyright notice and this permission notice and warranty disclaimer appear in supporting documentation, and that the names of AT&T, Bell Laboratories, Lucent or Bellcore or any of their entities not be used in advertising or publicity pertaining to distribution of the software without specific, written prior permission. AT&T, Lucent and Bellcore disclaim all warranties with regard to this software, including all implied warranties of merchantability and fitness. In no event shall AT&T, Lucent or Bellcore be liable for any special, indirect or consequential damages or any damages whatsoever resulting from loss of use, data or profits, whether in an action of contract, negligence or other tortious action, arising out of or in connection with the use or performance of this software.

Military symbols are drawn with **milsymbol** by Måns Beckman (https://github.com/spatialillusions/milsymbol), used under the MIT licence: Copyright (c) 2017 Måns Beckman. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the software without restriction, subject to including the copyright and permission notice; the software is provided "as is", without warranty of any kind. The full licence text is in lib/milsymbol-LICENSE.txt and at the top of lib/milsymbol.js.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Analyse shows "Loading terrain…" | The terrain is still downloading. A 200 or 300 km area can take a minute on a slow connection |
| Analyse says the terrain could not be loaded | Check the connection, then tap **Try again** (or **Area → Reload terrain**) |
| Map background is blank but stations show | The base-map server is slow or blocked. Pick another base map, or **Terrain shading only** |
| Analyse says "No stations yet" | Add stations in the **Stations** tab |
| Route says two stations have no radio on the same frequency | Under **Keep comms with**, choose a station the moving one can talk to, such as a rebro, or give both a radio on the same net and sub-net |
| Stations disappeared after changing the area | They are outside the new area. Move the area back, or tick **Bring the plan with the area** and set it again |
| Everything is green | Check the sensitivity and power figures; the generic presets may be too optimistic for your mode |
| "Computing…" takes a long time on a phone | Station siting with many radios is the heaviest tool; wait, or use a laptop |
| A station is missing from the map and the results | It may be hidden. Tick its box in the **Stations** list, or tap **Show all** |
| Plan missing on another device | Plans live in one browser. **Save to file**, then **Open file** on the other device |
| Lost changes after opening a file or clearing | **Settings › Plan › Backups in this browser**: restore the copy made just before |
| Land-cover message says it could not be loaded | Clutter falls back to open ground. Reload the area, or set a fixed clutter type in **Settings** |
| Report map is plain shading | The base map did not allow its tiles to be copied into the report; the analysis is unaffected |
