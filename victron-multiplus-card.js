/* Victron MultiPlus card for Home Assistant  –  replica of the front panel of a MultiPlus-II (blue panel, black "charger | inverter" window)
 * with its 8 LEDs (off / on / blinking / blinking in opposite phase), the real VE.Bus error code and a plain-language explanation of the LED combination.
 *
 *   type: custom:victron-multiplus-card
 *   title: Victron inverter            # optional text above the panel (no title by default)
 *   translate_led_labels: false        # true translates the LED window into the selected language
 *   language: auto                     # auto (Home Assistant language) | en | ro | de | it | es | pt | fr | nl
 *   layout: full                       # full | leds (only the black LED window, nothing else)
 *   led_blink: 0.65                    # seconds of one blink phase (on or off)
 *   inverter_model: MultiPlus-II       # printed name of the model (this panel is the one of the MultiPlus-II family)
 *   inverter_type: 48/6k5/100-50       # the type code of your unit: volt / watt / amp - AC transfer capacity (e.g. 12/3000/120-32, 24/3000/70-32)
 *   ac_voltage: 230                    # "Inverter 230 V"
 *   inverter_specs / inverter_note     # optional: override the specs line / the note line with free text
 *   entities:
 *     led_mains_on: sensor.victron_mqtt_mains_led     # state off / on / blinking / blinking_inverted (Victron MQTT enum sensors) or numeric 0-3 (see examples/)
 *     led_bulk, led_absorption, led_float, led_inverter_on, led_overload, led_low_battery, led_temperature
 *     vebus_error: sensor.victron_vebus_error         # optional: the raw VE.Bus error code (0 = none), only available from the MQTT topic
 *     alarm_overload, alarm_low_battery, alarm_ripple, alarm_high_temperature, alarm_temperature_sensor, alarm_voltage_sensor,
 *     alarm_high_dc_voltage, alarm_high_dc_current, alarm_grid_lost, alarm_phase_rotation   # optional: the Victron MQTT alarm sensors (no_alarm / warning / alarm)
 *
 * The LED / error decoding follows the MultiPlus-II manual (3.4 LED indications, 6.2 special LED indications, 6.3 VE.Bus codes).
 * Texts are translated (en, ro, de, it, es, pt, fr, nl); to add a language copy one block of I18N. The words printed on the unit itself ("charger", "mains on", ...) stay English by default, like on the real panel. Set translate_led_labels: true to translate the LED window.
 */
(() => {
const VERSION = "1.0.5";

const ALARMS = [   // id, entity key, config name (Victron MQTT: sensors with the states no_alarm / warning / alarm, one per Alarms/* topic of the VE.Bus device)
  ["grid", "alGrid", "alarm_grid_lost"], ["dcI", "alDcI", "alarm_high_dc_current"], ["dcV", "alDcV", "alarm_high_dc_voltage"], ["hiT", "alHiT", "alarm_high_temperature"], ["low", "alLow", "alarm_low_battery"],
  ["over", "alOver", "alarm_overload"], ["phase", "alPhase", "alarm_phase_rotation"], ["ripple", "alRipple", "alarm_ripple"], ["tsens", "alTsens", "alarm_temperature_sensor"], ["vsens", "alVsens", "alarm_voltage_sensor"],
];
const DEF = { ledMains: "", ledBulk: "", ledAbs: "", ledFloat: "", ledInv: "", ledOver: "", ledLow: "", ledTemp: "", vebusErr: "", ...Object.fromEntries(ALARMS.map((a) => [a[1], ""])) };
const NAMES = { ledMains: "led_mains_on", ledBulk: "led_bulk", ledAbs: "led_absorption", ledFloat: "led_float", ledInv: "led_inverter_on", ledOver: "led_overload", ledLow: "led_low_battery", ledTemp: "led_temperature", vebusErr: "vebus_error", ...Object.fromEntries(ALARMS.map((a) => [a[1], a[2]])) };
const SHORT = Object.fromEntries(Object.entries(NAMES).map(([s, l]) => [l, s]));
const normEnt = (e) => { const o = {}; Object.keys(e || {}).forEach((k) => { o[SHORT[k] || k] = e[k]; }); return o; };   // readable or short key -> internal short key
const KEYS = Object.keys(DEF);
const BLINK = 0.65;   // default seconds of one blink phase

// ------------------------------------------------------------------ texts
const I18N = {
  en: {
    "ed.translate_led_labels": "Translate LED labels",
    "panel.charger": "charger",
    "panel.inverter": "inverter",
    "panel.mains": "mains on",
    "panel.bulk": "bulk",
    "panel.abs": "absorption",
    "panel.float": "float",
    "panel.inv": "inverter on",
    "panel.over": "overload",
    "panel.low": "low battery",
    "panel.temp": "temperature",
    "nodata": "No data", "empty": "Choose the LED sensors in the card editor.", "aria": "LEDs of the Victron inverter",
    "vebus.t": "VE.Bus error · code {code}", "vebus.unknown": "Code not described in the manual.",
    "vebus.c1": ["Device switched off because another phase in the system has switched off", "Check the failing phase."],
    "vebus.c3": ["Not all, or more than, the expected devices were found in the system", "System not configured correctly: reconfigure it. Check the communication cables, switch everything off and on again."],
    "vebus.c4": ["No other device detected", "Check the communication cables."], "vebus.c5": ["Overvoltage on AC-out", "Check the AC cables."],
    "vebus.c10": ["System time synchronisation problem", "Should not occur in a correct installation. Check the communication cables."],
    "vebus.c14": ["Device cannot transmit data", "Check the communication cables (possible short circuit)."],
    "vebus.c17": ["One of the devices took over as master because the original master failed", "Check the failing unit and the communication cables."],
    "vebus.c18": ["Overvoltage occurred", "Check the AC cables."], "vebus.c22": ["This device cannot function as slave", "Obsolete or unsuitable model: replace it."],
    "vebus.c24": ["Switch-over system protection initiated", "Should not occur in a correct installation. Switch everything off and on again; if it recurs, check the installation. Possible fix: raise the lower limit of the AC input voltage to 210 VAC (the factory setting is 180 VAC)."],
    "vebus.c25": ["Firmware incompatibility: a connected device is not up to date enough", "Switch everything off, switch on the device with the error, then the others one by one; update the firmware of the last one switched on."],
    "vebus.c26": ["Internal error", "Should not occur. Switch everything off and on again; contact Victron if it persists."],
    "equalize.t": "Equalize charging", "equalize.d": "“bulk” and “absorption” blink together. If you did not start equalisation, this is a “voltage sense” error: the measured voltage deviates by more than 7 V from the terminals, check the connection. The unit keeps working normally.",
    "tempsens.t": "Battery temperature sensor suspect", "tempsens.d": "Extremely unlikely reading: the sensor is probably defective or wired wrongly. The unit keeps working normally.",
    "bulkprot.t": "Bulk protection", "bulkprot.d": "The maximum bulk time (10 h) was exceeded, the charger stopped charging. Check the batteries; reset by switching the unit off and on.",
    "okinv.t": "VE.Bus OK code · can run as inverter", "okinv.d": "This unit is fine, but another device in the system has an error.",
    "okchg.t": "VE.Bus OK code · can charge", "okchg.d": "This unit is fine, but another device in the system has an error.",
    "batsafe.t": "BatterySafe", "batsafe.d": "Mains is connected and the charger is on, but the set absorption voltage has not been reached yet.",
    "bulk.t": "Bulk charging", "bulk.d": "Mains is connected, the charger is in the bulk phase.",
    "absorption.t": "Absorption charging", "absorption.d": "Mains is connected, the charger is in the absorption phase.",
    "float.t": "Float charging", "float.d": "Mains is connected, the charger keeps the battery in float.",
    "invon.t": "Inverter on", "invon.d": "The loads are powered by the inverter.",
    "powerassist.t": "PowerAssist", "powerassist.d": "The load exceeds the set maximum input current; the inverter supplies the missing current.",
    "invblink.t": "“inverter on” LED blinks", "invblink.d": "Not described in the manual.",
    "powercontrol.t": "PowerControl / mains synchronising", "powercontrol.d": "“mains on” blinks: the input current is at the set limit (charge 0 A), or, with no output voltage, the unit is rejecting the mains or synchronising.",
    "mainson.t": "Mains connected", "mainson.d": "The charger is not charging at the moment.",
    "overlow.t": "Overload + low battery pre-alarm", "overlow.d": "The battery is almost exhausted and the nominal power of the inverter is exceeded.",
    "preripple.t": "Ripple pre-alarm", "preripple.d": "The ripple voltage on the battery terminals is too high.",
    "alarmripple.t": "Ripple alarm", "alarmripple.d": "The inverter switched off because of excessive ripple voltage on the battery terminals.",
    "alarmover.t": "Overload alarm", "alarmover.d": "The inverter switched off: overload or short circuit. Reduce the load.",
    "preover.t": "Overload pre-alarm", "preover.d": "The nominal power of the inverter is exceeded. Reduce the load.",
    "alarmlow.t": "Low battery alarm", "alarmlow.d": "The inverter switched off: battery voltage too low. Charge the battery and check the connections.",
    "prelow.t": "Low battery pre-alarm", "prelow.d": "The battery voltage is getting low, the battery is almost exhausted.",
    "alarmtemp.t": "Temperature alarm", "alarmtemp.d": "The inverter switched off: internal temperature too high. Provide ventilation or reduce the load.",
    "pretemp.t": "Temperature pre-alarm", "pretemp.d": "The internal temperature is approaching a critical level.",
    "unknown.t": "Unknown LED combination", "unknown.d": "The combination is not described in the manual.",
    "standby.t": "Unit off / standby", "standby.d": "All LEDs are off.",
    "al.w": "Warning: {n}", "al.a": "Alarm: {n}", "an.grid": "Grid lost", "an.dcI": "High DC current", "an.dcV": "High DC voltage", "an.hiT": "High temperature", "an.low": "Low battery", "an.over": "Overload", "an.phase": "Phase rotation", "an.ripple": "Ripple", "an.tsens": "Temperature sensor", "an.vsens": "Voltage sense",
    "ad.grid": "The AC input is lost: there is no mains.", "ad.dcI": "The DC (battery) current is too high.", "ad.dcV": "The DC (battery) voltage is too high.", "ad.phase": "The phase rotation of the AC input is wrong.", "ad.tsens": "The battery temperature sensor reports a problem: check it and its wiring.", "ad.vsens": "The voltage sense connection reports a problem: check its wiring.",
    "ed.alarms": "Alarms (optional)",
    "e.alGrid": "Alarm: grid lost", "e.alDcI": "Alarm: high DC current", "e.alDcV": "Alarm: high DC voltage", "e.alHiT": "Alarm: high temperature", "e.alLow": "Alarm: low battery", "e.alOver": "Alarm: overload", "e.alPhase": "Alarm: phase rotation", "e.alRipple": "Alarm: ripple", "e.alTsens": "Alarm: temperature sensor", "e.alVsens": "Alarm: voltage sense",
    "ed.layout": "Layout", "ed.l.full": "Full panel", "ed.l.leds": "Only the black LED window",
    "set.title": "Card settings", "pop.close": "Close", "set.save": "Save", "set.cancel": "Cancel", "set.saved": "Saved", "set.saveerr": "Could not save: {e}", "set.nostorage": "This dashboard is edited in YAML: change the card there.", "set.nowhere": "The card editor cannot be opened from here.",
    "ed.detect": "🔍 Detect entities", "ed.hint": "Choose the LED sensors (states off / on / blinking / blinking_inverted, or numbers 0-3). Detection searches by name and by the sensor options.", "ed.found": "{n} entities filled in automatically – please check them.", "ed.none": "No new entities found.",
    "ed.title": "Title (optional)", "ed.language": "Language", "ed.auto": "Automatic (Home Assistant language)", "ed.blink": "Blink phase (seconds)", "ed.model": "Model name", "ed.type": "Type code (e.g. 48/6k5/100-50)", "ed.acv": "Inverter voltage (V)", "ed.specs": "Specifications line (free text)", "ed.note": "Note line (free text)", "ed.entities": "Entities",
    "e.ledMains": "“mains on” LED", "e.ledBulk": "“bulk” LED", "e.ledAbs": "“absorption” LED", "e.ledFloat": "“float” LED", "e.ledInv": "“inverter on” LED", "e.ledOver": "“overload” LED", "e.ledLow": "“low battery” LED", "e.ledTemp": "“temperature” LED", "e.vebusErr": "VE.Bus error code (optional)",
  },
  ro: {
    "ed.translate_led_labels": "Traduce etichetele LED",
    "panel.charger": "încărcător",
    "panel.inverter": "invertor",
    "panel.mains": "rețea prezentă",
    "panel.bulk": "încărcare rapidă",
    "panel.abs": "absorbție",
    "panel.float": "menținere",
    "panel.inv": "invertor pornit",
    "panel.over": "suprasarcină",
    "panel.low": "baterie descărcată",
    "panel.temp": "temperatură",
    "nodata": "Fără date", "empty": "Alege senzorii LED în editorul cardului.", "aria": "LED-urile invertorului Victron",
    "vebus.t": "Eroare VE.Bus · cod {code}", "vebus.unknown": "Cod fără descriere în manual.",
    "vebus.c1": ["Dispozitiv oprit pentru că altă fază din sistem s-a oprit", "Verifică faza care a căzut."],
    "vebus.c3": ["Nu s-au găsit toate dispozitivele așteptate (sau sunt mai multe)", "Sistem configurat greșit: reconfigurează-l. Verifică cablurile de comunicație, oprește tot și repornește."],
    "vebus.c4": ["Nu a fost detectat niciun alt dispozitiv", "Verifică cablurile de comunicație."], "vebus.c5": ["Supratensiune la ieșirea de curent alternativ (AC-out)", "Verifică cablurile de curent alternativ."],
    "vebus.c10": ["Problemă de sincronizare a timpului în sistem", "Nu ar trebui să apară la o instalare corectă. Verifică cablurile de comunicație."],
    "vebus.c14": ["Dispozitivul nu poate transmite date", "Verifică cablurile de comunicație (posibil scurtcircuit)."],
    "vebus.c17": ["Un dispozitiv și-a asumat statutul de «principal» pentru că dispozitivul principal inițial a eșuat", "Verifică unitatea defectă și cablurile de comunicație."],
    "vebus.c18": ["S-a produs supratensiune", "Verifică cablurile de curent alternativ."], "vebus.c22": ["Dispozitivul nu poate funcționa ca «secundar»", "Model depășit și nepotrivit: trebuie înlocuit."],
    "vebus.c24": ["S-a activat protecția sistemului de comutare (switch-over)", "Nu ar trebui să apară la o instalare corectă. Oprește tot și repornește; dacă revine, verifică instalarea. Soluție posibilă: crește limita inferioară a tensiunii de intrare AC la 210 V (din fabrică e 180 V)."],
    "vebus.c25": ["Incompatibilitate de firmware: un dispozitiv conectat e prea vechi", "Oprește tot, pornește dispozitivul cu eroarea, apoi pe rând celelalte; actualizează firmware-ul ultimului pornit."],
    "vebus.c26": ["Eroare internă", "Nu ar trebui să apară. Oprește tot și repornește; dacă persistă, contactează Victron."],
    "equalize.t": "Egalizare (equalize)", "equalize.d": "„bulk” și „absorption” clipesc împreună. Dacă nu ai pornit egalizarea, e eroare «voltage sense»: tensiunea măsurată diferă cu mai mult de 7 V de borne, verifică conexiunea. Unitatea merge normal.",
    "tempsens.t": "Senzor temperatură baterie suspect", "tempsens.d": "Valoare extrem de improbabilă: senzorul e probabil defect sau conectat greșit. Unitatea merge normal.",
    "bulkprot.t": "Bulk protection", "bulkprot.d": "Timpul maxim de bulk (10 h) a fost depășit, încărcătorul nu mai încarcă. Verifică bateriile; resetezi oprind și pornind unitatea.",
    "okinv.t": "Cod OK VE.Bus · poate funcționa ca invertor", "okinv.d": "Unitatea e în regulă, dar un alt dispozitiv din sistem are o eroare.",
    "okchg.t": "Cod OK VE.Bus · poate încărca", "okchg.d": "Unitatea e în regulă, dar un alt dispozitiv din sistem are o eroare.",
    "batsafe.t": "BatterySafe", "batsafe.d": "Rețeaua e conectată și încărcătorul merge, dar tensiunea de absorbție setată nu a fost atinsă încă.",
    "bulk.t": "Încărcare Bulk", "bulk.d": "Rețeaua e conectată, încărcătorul lucrează în faza bulk.",
    "absorption.t": "Încărcare Absorption", "absorption.d": "Rețeaua e conectată, încărcătorul lucrează în faza de absorbție.",
    "float.t": "Încărcare Float", "float.d": "Rețeaua e conectată, încărcătorul menține bateria în float.",
    "invon.t": "Invertor pornit", "invon.d": "Consumatorii sunt alimentați de invertor.",
    "powerassist.t": "PowerAssist", "powerassist.d": "Consumul depășește curentul maxim de intrare setat; invertorul ajută cu curentul lipsă.",
    "invblink.t": "LED „inverter on” clipește", "invblink.d": "Nu e descris în manual.",
    "powercontrol.t": "PowerControl / sincronizare rețea", "powercontrol.d": "„mains on” clipește: curentul de intrare e la limita setată (încărcare 0 A), sau, dacă nu e tensiune la ieșire, unitatea respinge rețeaua / se sincronizează.",
    "mainson.t": "Rețea conectată", "mainson.d": "Încărcătorul nu încarcă în acest moment.",
    "overlow.t": "Pre-alarmă supraîncărcare + baterie slabă", "overlow.d": "Bateria e aproape descărcată și puterea nominală a invertorului e depășită.",
    "preripple.t": "Pre-alarmă ripple", "preripple.d": "Tensiunea ondulată (ripple) la bornele bateriei e prea mare.",
    "alarmripple.t": "Alarmă ripple", "alarmripple.d": "Invertorul s-a oprit din cauza tensiunii ondulate prea mari la bornele bateriei.",
    "alarmover.t": "Alarmă supraîncărcare", "alarmover.d": "Invertorul s-a oprit: supraîncărcare sau scurtcircuit. Reduce sarcina.",
    "preover.t": "Pre-alarmă supraîncărcare", "preover.d": "Puterea nominală a invertorului e depășită. Reduce sarcina.",
    "alarmlow.t": "Alarmă baterie slabă", "alarmlow.d": "Invertorul s-a oprit: tensiunea bateriei e prea mică. Încarcă bateria / verifică conexiunile.",
    "prelow.t": "Pre-alarmă baterie slabă", "prelow.d": "Tensiunea bateriei scade, bateria e aproape descărcată.",
    "alarmtemp.t": "Alarmă temperatură", "alarmtemp.d": "Invertorul s-a oprit: temperatura internă e prea mare. Asigură ventilație sau reduce sarcina.",
    "pretemp.t": "Pre-alarmă temperatură", "pretemp.d": "Temperatura internă se apropie de nivelul critic.",
    "unknown.t": "Combinație LED necunoscută", "unknown.d": "Combinația nu e descrisă în manual.",
    "standby.t": "Unitate oprită / în așteptare", "standby.d": "Toate LED-urile sunt stinse.",
    "al.w": "Avertizare: {n}", "al.a": "Alarmă: {n}", "an.grid": "Rețea pierdută", "an.dcI": "Curent DC mare", "an.dcV": "Tensiune DC mare", "an.hiT": "Temperatură mare", "an.low": "Baterie slabă", "an.over": "Supraîncărcare", "an.phase": "Rotația fazelor", "an.ripple": "Ripple", "an.tsens": "Senzor de temperatură", "an.vsens": "Voltage sense",
    "ad.grid": "Intrarea AC s-a pierdut: nu există rețea.", "ad.dcI": "Curentul DC (al bateriei) e prea mare.", "ad.dcV": "Tensiunea DC (a bateriei) e prea mare.", "ad.phase": "Rotația fazelor de la intrarea AC e greșită.", "ad.tsens": "Senzorul de temperatură al bateriei raportează o problemă: verifică-l și cablajul lui.", "ad.vsens": "Conexiunea de voltage sense raportează o problemă: verifică cablajul ei.",
    "ed.alarms": "Alarme (opțional)",
    "e.alGrid": "Alarmă: rețea pierdută", "e.alDcI": "Alarmă: curent DC mare", "e.alDcV": "Alarmă: tensiune DC mare", "e.alHiT": "Alarmă: temperatură mare", "e.alLow": "Alarmă: baterie slabă", "e.alOver": "Alarmă: supraîncărcare", "e.alPhase": "Alarmă: rotația fazelor", "e.alRipple": "Alarmă: ripple", "e.alTsens": "Alarmă: senzor de temperatură", "e.alVsens": "Alarmă: voltage sense",
    "ed.layout": "Aspect", "ed.l.full": "Panou complet", "ed.l.leds": "Doar fereastra neagră cu LED-uri",
    "set.title": "Setările cardului", "pop.close": "Închide", "set.save": "Salvează", "set.cancel": "Renunță", "set.saved": "Salvat", "set.saveerr": "Nu s-a putut salva: {e}", "set.nostorage": "Acest dashboard se editează în YAML: modifică cardul acolo.", "set.nowhere": "Editorul cardului nu poate fi deschis de aici.",
    "ed.detect": "🔍 Detectează entitățile", "ed.hint": "Alege senzorii LED (stări off / on / blinking / blinking_inverted sau numere 0-3). Detectarea caută după nume și după opțiunile senzorului.", "ed.found": "{n} entități completate automat – verifică-le.", "ed.none": "Nu am găsit entități noi.",
    "ed.title": "Titlu (opțional)", "ed.language": "Limbă", "ed.auto": "Automat (limba din Home Assistant)", "ed.blink": "Faza de clipire (secunde)", "ed.model": "Nume model", "ed.type": "Cod tip (ex. 48/6k5/100-50)", "ed.acv": "Tensiune invertor (V)", "ed.specs": "Linia de specificații (text liber)", "ed.note": "Linia de notă (text liber)", "ed.entities": "Entități",
    "e.ledMains": "LED „mains on”", "e.ledBulk": "LED „bulk”", "e.ledAbs": "LED „absorption”", "e.ledFloat": "LED „float”", "e.ledInv": "LED „inverter on”", "e.ledOver": "LED „overload”", "e.ledLow": "LED „low battery”", "e.ledTemp": "LED „temperature”", "e.vebusErr": "Cod eroare VE.Bus (opțional)",
  },
  de: {
    "ed.translate_led_labels": "LED-Beschriftungen übersetzen",
    "panel.charger": "Ladegerät",
    "panel.inverter": "Wechselrichter",
    "panel.mains": "Netz an",
    "panel.bulk": "Hauptladung",
    "panel.abs": "Absorption",
    "panel.float": "Erhaltungsladung",
    "panel.inv": "Wechselrichter an",
    "panel.over": "Überlast",
    "panel.low": "Batterie schwach",
    "panel.temp": "Temperatur",
    "nodata": "Keine Daten",
    "empty": "Wähle die LED-Sensoren im Karteneditor aus.",
    "aria": "LEDs des Victron-Wechselrichters",
    "vebus.t": "VE.Bus-Fehler · Code {code}",
    "vebus.unknown": "Dieser Code ist im Handbuch nicht beschrieben.",
    "vebus.c1": ["Das Gerät wurde abgeschaltet, weil eine andere Phase ausgefallen ist","Die ausgefallene Phase prüfen."],
    "vebus.c3": ["Es wurden zu wenige oder zu viele Geräte erkannt","Die Systemkonfiguration und die Kommunikationskabel prüfen. Das Handbuch beschreibt einen Neustart des Systems als weiteren Prüfschritt."],
    "vebus.c4": ["Es wurde kein weiteres Gerät erkannt","Die Kommunikationskabel prüfen."],
    "vebus.c5": ["Überspannung am Wechselstromausgang (AC-out)","Die AC-Verkabelung prüfen."],
    "vebus.c10": ["Zeitabgleich im System fehlgeschlagen","Die Kommunikationskabel prüfen. Bei korrekter Installation sollte der Fehler nicht auftreten."],
    "vebus.c14": ["Das Gerät kann keine Daten senden","Die Kommunikationskabel auf mögliche Kurzschlüsse prüfen."],
    "vebus.c17": ["Ein Gerät hat nach Ausfall des Hauptgeräts dessen Rolle übernommen","Das ausgefallene Gerät und die Kommunikationskabel prüfen."],
    "vebus.c18": ["Überspannung erkannt","Die AC-Verkabelung prüfen."],
    "vebus.c22": ["Das Gerät kann nicht als Nebengerät arbeiten","Das Modell ist zu alt oder ungeeignet und muss ersetzt werden."],
    "vebus.c24": ["Schutz der Netzumschaltung ausgelöst","Bei wiederholtem Auftreten die Installation prüfen. Das Handbuch nennt als mögliche Abhilfe eine untere AC-Eingangsspannungsgrenze von 210 V statt der werkseitigen 180 V."],
    "vebus.c25": ["Firmware nicht kompatibel: Mindestens ein Gerät hat eine zu alte Version","Das betroffene Gerät nach dem im Handbuch beschriebenen Vorgehen identifizieren und dessen Firmware aktualisieren."],
    "vebus.c26": ["Interner Fehler","Bei erneutem Auftreten den Victron-Support kontaktieren."],
    "equalize.t": "Ausgleichsladung",
    "equalize.d": "Die LEDs für Hauptladung und Absorption blinken gleichzeitig. Falls keine Ausgleichsladung gestartet wurde, kann die gemessene Batteriespannung um mehr als 7 V von der Klemmenspannung abweichen. Den Anschluss der Spannungsmessung prüfen. Das Gerät arbeitet weiter.",
    "tempsens.t": "Unplausible Batterietemperatur",
    "tempsens.d": "Der Temperatursensor ist möglicherweise defekt oder falsch angeschlossen. Das Gerät arbeitet weiter.",
    "bulkprot.t": "Schutz bei zu langer Hauptladung",
    "bulkprot.d": "Die maximale Hauptladezeit von 10 h wurde überschritten. Das Ladegerät hat die Ladung beendet. Die Batterie prüfen.",
    "okinv.t": "VE.Bus-OK-Code · Wechselrichterbetrieb möglich",
    "okinv.d": "Dieses Gerät ist betriebsbereit. Ein anderes Gerät im System meldet einen Fehler.",
    "okchg.t": "VE.Bus-OK-Code · Laden möglich",
    "okchg.d": "Dieses Gerät ist betriebsbereit. Ein anderes Gerät im System meldet einen Fehler.",
    "batsafe.t": "BatterySafe",
    "batsafe.d": "Das Netz ist verbunden und das Ladegerät arbeitet. Die eingestellte Absorptionsspannung ist noch nicht erreicht.",
    "bulk.t": "Hauptladung",
    "bulk.d": "Das Netz ist verbunden. Das Ladegerät befindet sich in der Hauptladephase (Bulk).",
    "absorption.t": "Absorptionsladung",
    "absorption.d": "Das Netz ist verbunden. Das Ladegerät befindet sich in der Absorptionsphase.",
    "float.t": "Erhaltungsladung",
    "float.d": "Das Netz ist verbunden. Das Ladegerät hält die Batterie auf Erhaltungsspannung (Float).",
    "invon.t": "Wechselrichter an",
    "invon.d": "Der Wechselrichter versorgt die Verbraucher.",
    "powerassist.t": "PowerAssist",
    "powerassist.d": "Die Last überschreitet den eingestellten maximalen Eingangsstrom. Der Wechselrichter liefert den fehlenden Strom.",
    "invblink.t": "Wechselrichter-LED blinkt",
    "invblink.d": "Dieser Zustand ist im Handbuch nicht beschrieben.",
    "powercontrol.t": "PowerControl / Netzsynchronisierung",
    "powercontrol.d": "Die Netz-LED blinkt. Der Eingangsstrom liegt am eingestellten Grenzwert und der Ladestrom beträgt 0 A. Ohne Ausgangsspannung kann das Gerät stattdessen das Netz ablehnen oder sich synchronisieren.",
    "mainson.t": "Netz verbunden",
    "mainson.d": "Das Ladegerät lädt derzeit nicht.",
    "overlow.t": "Vorwarnung: Überlast und schwache Batterie",
    "overlow.d": "Die Batterie ist fast entladen und die Nennleistung des Wechselrichters ist überschritten.",
    "preripple.t": "Vorwarnung: Restwelligkeit",
    "preripple.d": "Die Restwelligkeit der Spannung an den Batterieklemmen ist zu hoch.",
    "alarmripple.t": "Alarm: Restwelligkeit",
    "alarmripple.d": "Der Wechselrichter hat wegen zu hoher Restwelligkeit an den Batterieklemmen abgeschaltet.",
    "alarmover.t": "Überlastalarm",
    "alarmover.d": "Der Wechselrichter hat wegen Überlast oder Kurzschluss abgeschaltet. Die Last reduzieren.",
    "preover.t": "Überlast-Vorwarnung",
    "preover.d": "Die Nennleistung des Wechselrichters ist überschritten. Die Last reduzieren.",
    "alarmlow.t": "Alarm: schwache Batterie",
    "alarmlow.d": "Der Wechselrichter hat wegen zu niedriger Batteriespannung abgeschaltet. Die Batterie laden und die Anschlüsse prüfen.",
    "prelow.t": "Vorwarnung: schwache Batterie",
    "prelow.d": "Die Batteriespannung sinkt. Die Batterie ist fast entladen.",
    "alarmtemp.t": "Temperaturalarm",
    "alarmtemp.d": "Der Wechselrichter hat wegen zu hoher Innentemperatur abgeschaltet. Für Belüftung sorgen oder die Last reduzieren.",
    "pretemp.t": "Temperatur-Vorwarnung",
    "pretemp.d": "Die Innentemperatur nähert sich dem kritischen Grenzwert.",
    "unknown.t": "Unbekannte LED-Kombination",
    "unknown.d": "Diese Kombination ist im Handbuch nicht beschrieben.",
    "standby.t": "Gerät aus / Bereitschaft",
    "standby.d": "Alle LEDs sind aus.",
    "al.w": "Warnung: {n}",
    "al.a": "Alarm: {n}",
    "an.grid": "Netzausfall",
    "an.dcI": "Hoher DC-Strom",
    "an.dcV": "Hohe DC-Spannung",
    "an.hiT": "Übertemperatur",
    "an.low": "Schwache Batterie",
    "an.over": "Überlast",
    "an.phase": "Drehfeld",
    "an.ripple": "Restwelligkeit",
    "an.tsens": "Temperatursensor",
    "an.vsens": "Spannungsmessung",
    "ad.grid": "Am AC-Eingang liegt keine Netzspannung an.",
    "ad.dcI": "Der Gleichstrom auf der Batterieseite ist zu hoch.",
    "ad.dcV": "Die Gleichspannung auf der Batterieseite ist zu hoch.",
    "ad.phase": "Die Phasenfolge am AC-Eingang ist falsch.",
    "ad.tsens": "Der Batterietemperatursensor meldet ein Problem. Sensor und Verkabelung prüfen.",
    "ad.vsens": "Die Spannungsmessung meldet ein Problem. Deren Verkabelung prüfen.",
    "ed.alarms": "Alarme (optional)",
    "e.alGrid": "Alarm: Netzausfall",
    "e.alDcI": "Alarm: hoher DC-Strom",
    "e.alDcV": "Alarm: hohe DC-Spannung",
    "e.alHiT": "Alarm: Übertemperatur",
    "e.alLow": "Alarm: schwache Batterie",
    "e.alOver": "Alarm: Überlast",
    "e.alPhase": "Alarm: Drehfeld",
    "e.alRipple": "Alarm: Restwelligkeit",
    "e.alTsens": "Alarm: Temperatursensor",
    "e.alVsens": "Alarm: Spannungsmessung",
    "ed.layout": "Ansicht",
    "ed.l.full": "Ganze Frontplatte",
    "ed.l.leds": "Nur LED-Anzeige",
    "set.title": "Karteneinstellungen",
    "pop.close": "Schließen",
    "set.save": "Speichern",
    "set.cancel": "Abbrechen",
    "set.saved": "Gespeichert",
    "set.saveerr": "Speichern fehlgeschlagen: {e}",
    "set.nostorage": "Dieses Dashboard wird in YAML bearbeitet. Ändere die Karte dort.",
    "set.nowhere": "Die Karte wurde im Dashboard nicht gefunden.",
    "ed.detect": "🔍 Entitäten erkennen",
    "ed.hint": "Wähle die LED-Sensoren mit den Zuständen off, on, blinking, blinking_inverted oder den Zahlen 0–3. Die Erkennung prüft Entitätsnamen und Sensoroptionen.",
    "ed.found": "Automatisch zugeordnete Entitäten: {n}. Bitte prüfe die Auswahl.",
    "ed.none": "Keine neuen Entitäten gefunden.",
    "ed.title": "Titel (optional)",
    "ed.language": "Sprache",
    "ed.auto": "Automatisch (Home-Assistant-Sprache)",
    "ed.blink": "Blinkphase (Sekunden)",
    "ed.model": "Modellname",
    "ed.type": "Typcode (z. B. 48/6k5/100-50)",
    "ed.acv": "Wechselrichterspannung (V)",
    "ed.specs": "Technische Daten (Freitext)",
    "ed.note": "Hinweiszeile (Freitext)",
    "ed.entities": "Entitäten",
    "e.ledMains": "LED Netz",
    "e.ledBulk": "LED Hauptladung",
    "e.ledAbs": "LED Absorption",
    "e.ledFloat": "LED Erhaltungsladung",
    "e.ledInv": "LED Wechselrichter",
    "e.ledOver": "LED Überlast",
    "e.ledLow": "LED Schwache Batterie",
    "e.ledTemp": "LED Temperatur",
    "e.vebusErr": "VE.Bus-Fehlercode (optional)",
  },
  it: {
    "ed.translate_led_labels": "Traduci le etichette dei LED",
    "panel.charger": "caricabatterie",
    "panel.inverter": "inverter",
    "panel.mains": "rete presente",
    "panel.bulk": "carica rapida",
    "panel.abs": "assorbimento",
    "panel.float": "mantenimento",
    "panel.inv": "inverter acceso",
    "panel.over": "sovraccarico",
    "panel.low": "batteria scarica",
    "panel.temp": "temperatura",
    "nodata": "Nessun dato",
    "empty": "Scegli i sensori dei LED nell'editor della scheda.",
    "aria": "LED dell'inverter Victron",
    "vebus.t": "Errore VE.Bus · codice {code}",
    "vebus.unknown": "Codice non descritto nel manuale.",
    "vebus.c1": ["Dispositivo spento perché un'altra fase del sistema si è spenta", "Controlla la fase guasta."],
    "vebus.c3": ["Non sono stati trovati tutti i dispositivi previsti, oppure ne sono stati trovati di più", "Sistema configurato in modo errato: riconfiguralo. Controlla i cavi di comunicazione, spegni tutto e riaccendi."],
    "vebus.c4": ["Nessun altro dispositivo rilevato", "Controlla i cavi di comunicazione."],
    "vebus.c5": ["Sovratensione sull'uscita AC", "Controlla i cavi AC."],
    "vebus.c10": ["Problema di sincronizzazione dell'ora del sistema", "Non dovrebbe verificarsi in un'installazione corretta. Controlla i cavi di comunicazione."],
    "vebus.c14": ["Il dispositivo non riesce a trasmettere dati", "Controlla i cavi di comunicazione (possibile cortocircuito)."],
    "vebus.c17": ["Un dispositivo ha assunto il ruolo di master perché il master originale si è guastato", "Controlla l'unità guasta e i cavi di comunicazione."],
    "vebus.c18": ["Si è verificata una sovratensione", "Controlla i cavi AC."],
    "vebus.c22": ["Questo dispositivo non può funzionare come slave", "Modello obsoleto o non adatto: sostituiscilo."],
    "vebus.c24": ["Protezione del sistema di commutazione attivata", "Non dovrebbe verificarsi in un'installazione corretta. Spegni tutto e riaccendi; se si ripete, controlla l'installazione. Possibile rimedio: porta il limite inferiore della tensione di ingresso AC a 210 VAC (l'impostazione di fabbrica è 180 VAC)."],
    "vebus.c25": ["Incompatibilità del firmware: un dispositivo collegato non è abbastanza aggiornato", "Spegni tutto, accendi il dispositivo con l'errore, poi gli altri uno alla volta; aggiorna il firmware dell'ultimo acceso."],
    "vebus.c26": ["Errore interno", "Non dovrebbe verificarsi. Spegni tutto e riaccendi; se persiste, contatta Victron."],
    "equalize.t": "Carica di equalizzazione",
    "equalize.d": "“bulk” e “absorption” lampeggiano insieme. Se non hai avviato l'equalizzazione, si tratta di un errore di “voltage sense”: la tensione misurata si discosta di oltre 7 V da quella dei morsetti, controlla il collegamento. L'unità continua a funzionare normalmente.",
    "tempsens.t": "Sensore di temperatura della batteria sospetto",
    "tempsens.d": "Valore estremamente improbabile: il sensore è probabilmente difettoso o collegato male. L'unità continua a funzionare normalmente.",
    "bulkprot.t": "Protezione bulk",
    "bulkprot.d": "Il tempo massimo di carica bulk (10 h) è stato superato, il caricabatterie ha interrotto la carica. Controlla le batterie; per ripristinare spegni e riaccendi l'unità.",
    "okinv.t": "Codice OK VE.Bus · può funzionare come inverter",
    "okinv.d": "Questa unità è a posto, ma un altro dispositivo del sistema ha un errore.",
    "okchg.t": "Codice OK VE.Bus · può caricare",
    "okchg.d": "Questa unità è a posto, ma un altro dispositivo del sistema ha un errore.",
    "batsafe.t": "BatterySafe",
    "batsafe.d": "La rete è collegata e il caricabatterie è attivo, ma la tensione di assorbimento impostata non è ancora stata raggiunta.",
    "bulk.t": "Carica bulk",
    "bulk.d": "La rete è collegata, il caricabatterie è nella fase bulk.",
    "absorption.t": "Carica di assorbimento",
    "absorption.d": "La rete è collegata, il caricabatterie è nella fase di assorbimento.",
    "float.t": "Carica di mantenimento (float)",
    "float.d": "La rete è collegata, il caricabatterie mantiene la batteria in float.",
    "invon.t": "Inverter acceso",
    "invon.d": "I carichi sono alimentati dall'inverter.",
    "powerassist.t": "PowerAssist",
    "powerassist.d": "Il carico supera la corrente massima di ingresso impostata; l'inverter fornisce la corrente mancante.",
    "invblink.t": "Il LED “inverter on” lampeggia",
    "invblink.d": "Non descritto nel manuale.",
    "powercontrol.t": "PowerControl / sincronizzazione con la rete",
    "powercontrol.d": "“mains on” lampeggia: la corrente di ingresso è al limite impostato (carica 0 A) oppure, senza tensione in uscita, l'unità sta rifiutando la rete o si sta sincronizzando.",
    "mainson.t": "Rete collegata",
    "mainson.d": "Al momento il caricabatterie non sta caricando.",
    "overlow.t": "Preallarme sovraccarico + batteria scarica",
    "overlow.d": "La batteria è quasi esaurita e la potenza nominale dell'inverter è superata.",
    "preripple.t": "Preallarme ripple",
    "preripple.d": "La tensione di ripple sui morsetti della batteria è troppo alta.",
    "alarmripple.t": "Allarme ripple",
    "alarmripple.d": "L'inverter si è spento per un ripple eccessivo sui morsetti della batteria.",
    "alarmover.t": "Allarme sovraccarico",
    "alarmover.d": "L'inverter si è spento: sovraccarico o cortocircuito. Riduci il carico.",
    "preover.t": "Preallarme sovraccarico",
    "preover.d": "La potenza nominale dell'inverter è superata. Riduci il carico.",
    "alarmlow.t": "Allarme batteria scarica",
    "alarmlow.d": "L'inverter si è spento: tensione della batteria troppo bassa. Ricarica la batteria e controlla i collegamenti.",
    "prelow.t": "Preallarme batteria scarica",
    "prelow.d": "La tensione della batteria sta scendendo, la batteria è quasi esaurita.",
    "alarmtemp.t": "Allarme temperatura",
    "alarmtemp.d": "L'inverter si è spento: temperatura interna troppo alta. Assicura la ventilazione o riduci il carico.",
    "pretemp.t": "Preallarme temperatura",
    "pretemp.d": "La temperatura interna si sta avvicinando a un livello critico.",
    "unknown.t": "Combinazione di LED sconosciuta",
    "unknown.d": "La combinazione non è descritta nel manuale.",
    "standby.t": "Unità spenta / standby",
    "standby.d": "Tutti i LED sono spenti.",
    "al.w": "Avviso: {n}",
    "al.a": "Allarme: {n}",
    "an.grid": "Rete assente",
    "an.dcI": "Corrente DC alta",
    "an.dcV": "Tensione DC alta",
    "an.hiT": "Temperatura alta",
    "an.low": "Batteria scarica",
    "an.over": "Sovraccarico",
    "an.phase": "Sequenza delle fasi",
    "an.ripple": "Ripple",
    "an.tsens": "Sensore di temperatura",
    "an.vsens": "Voltage sense",
    "ad.grid": "L'ingresso AC è assente: non c'è rete.",
    "ad.dcI": "La corrente DC (batteria) è troppo alta.",
    "ad.dcV": "La tensione DC (batteria) è troppo alta.",
    "ad.phase": "La sequenza delle fasi dell'ingresso AC è sbagliata.",
    "ad.tsens": "Il sensore di temperatura della batteria segnala un problema: controllalo insieme al cablaggio.",
    "ad.vsens": "Il collegamento del voltage sense segnala un problema: controlla il cablaggio.",
    "ed.alarms": "Allarmi (facoltativo)",
    "e.alGrid": "Allarme: rete assente",
    "e.alDcI": "Allarme: corrente DC alta",
    "e.alDcV": "Allarme: tensione DC alta",
    "e.alHiT": "Allarme: temperatura alta",
    "e.alLow": "Allarme: batteria scarica",
    "e.alOver": "Allarme: sovraccarico",
    "e.alPhase": "Allarme: sequenza delle fasi",
    "e.alRipple": "Allarme: ripple",
    "e.alTsens": "Allarme: sensore di temperatura",
    "e.alVsens": "Allarme: voltage sense",
    "ed.layout": "Disposizione",
    "ed.l.full": "Pannello completo",
    "ed.l.leds": "Solo la finestra nera dei LED",
    "set.title": "Impostazioni della scheda",
    "pop.close": "Chiudi",
    "set.save": "Salva",
    "set.cancel": "Annulla",
    "set.saved": "Salvato",
    "set.saveerr": "Impossibile salvare: {e}",
    "set.nostorage": "Questa dashboard si modifica in YAML: cambia la scheda lì.",
    "set.nowhere": "L'editor della scheda non può essere aperto da qui.",
    "ed.detect": "🔍 Rileva le entità",
    "ed.hint": "Scegli i sensori dei LED (stati off / on / blinking / blinking_inverted, oppure numeri 0-3). Il rilevamento cerca per nome e per opzioni del sensore.",
    "ed.found": "{n} entità compilate automaticamente – controllale, per favore.",
    "ed.none": "Nessuna nuova entità trovata.",
    "ed.title": "Titolo (facoltativo)",
    "ed.language": "Lingua",
    "ed.auto": "Automatica (lingua di Home Assistant)",
    "ed.blink": "Fase di lampeggio (secondi)",
    "ed.model": "Nome del modello",
    "ed.type": "Codice del tipo (es. 48/6k5/100-50)",
    "ed.acv": "Tensione dell'inverter (V)",
    "ed.specs": "Riga delle specifiche (testo libero)",
    "ed.note": "Riga della nota (testo libero)",
    "ed.entities": "Entità",
    "e.ledMains": "LED “mains on”",
    "e.ledBulk": "LED “bulk”",
    "e.ledAbs": "LED “absorption”",
    "e.ledFloat": "LED “float”",
    "e.ledInv": "LED “inverter on”",
    "e.ledOver": "LED “overload”",
    "e.ledLow": "LED “low battery”",
    "e.ledTemp": "LED “temperature”",
    "e.vebusErr": "Codice errore VE.Bus (facoltativo)",
  },
  es: {
    "ed.translate_led_labels": "Traducir las etiquetas de los LED",
    "panel.charger": "cargador",
    "panel.inverter": "inversor",
    "panel.mains": "red presente",
    "panel.bulk": "carga rápida",
    "panel.abs": "absorción",
    "panel.float": "flotación",
    "panel.inv": "inversor encendido",
    "panel.over": "sobrecarga",
    "panel.low": "batería baja",
    "panel.temp": "temperatura",
    "nodata": "Sin datos",
    "empty": "Elige los sensores de los LED en el editor de la tarjeta.",
    "aria": "LED del inversor Victron",
    "vebus.t": "Error VE.Bus · código {code}",
    "vebus.unknown": "Código no descrito en el manual.",
    "vebus.c1": ["Dispositivo apagado porque otra fase del sistema se ha apagado", "Comprueba la fase que ha fallado."],
    "vebus.c3": ["No se encontraron todos los dispositivos esperados, o se encontraron más", "Sistema mal configurado: vuelve a configurarlo. Comprueba los cables de comunicación, apaga todo y vuelve a encender."],
    "vebus.c4": ["No se ha detectado ningún otro dispositivo", "Comprueba los cables de comunicación."],
    "vebus.c5": ["Sobretensión en la salida AC", "Comprueba los cables de AC."],
    "vebus.c10": ["Problema de sincronización de la hora del sistema", "No debería ocurrir en una instalación correcta. Comprueba los cables de comunicación."],
    "vebus.c14": ["El dispositivo no puede transmitir datos", "Comprueba los cables de comunicación (posible cortocircuito)."],
    "vebus.c17": ["Un dispositivo ha asumido el papel de maestro porque el maestro original falló", "Comprueba la unidad averiada y los cables de comunicación."],
    "vebus.c18": ["Se produjo una sobretensión", "Comprueba los cables de AC."],
    "vebus.c22": ["Este dispositivo no puede funcionar como esclavo", "Modelo obsoleto o inadecuado: sustitúyelo."],
    "vebus.c24": ["Protección del sistema de conmutación activada", "No debería ocurrir en una instalación correcta. Apaga todo y vuelve a encender; si se repite, revisa la instalación. Posible solución: subir el límite inferior de la tensión de entrada AC a 210 VAC (el ajuste de fábrica es 180 VAC)."],
    "vebus.c25": ["Incompatibilidad de firmware: un dispositivo conectado no está lo bastante actualizado", "Apaga todo, enciende el dispositivo con el error y luego los demás uno a uno; actualiza el firmware del último que enciendas."],
    "vebus.c26": ["Error interno", "No debería ocurrir. Apaga todo y vuelve a encender; si persiste, contacta con Victron."],
    "equalize.t": "Carga de ecualización",
    "equalize.d": "“bulk” y “absorption” parpadean a la vez. Si no has iniciado la ecualización, es un error de “voltage sense”: la tensión medida se desvía más de 7 V de la de los bornes, comprueba la conexión. La unidad sigue funcionando con normalidad.",
    "tempsens.t": "Sensor de temperatura de la batería sospechoso",
    "tempsens.d": "Lectura extremadamente improbable: el sensor probablemente está defectuoso o mal conectado. La unidad sigue funcionando con normalidad.",
    "bulkprot.t": "Protección bulk",
    "bulkprot.d": "Se superó el tiempo máximo de carga bulk (10 h) y el cargador dejó de cargar. Comprueba las baterías; para restablecer, apaga y vuelve a encender la unidad.",
    "okinv.t": "Código OK de VE.Bus · puede funcionar como inversor",
    "okinv.d": "Esta unidad está bien, pero otro dispositivo del sistema tiene un error.",
    "okchg.t": "Código OK de VE.Bus · puede cargar",
    "okchg.d": "Esta unidad está bien, pero otro dispositivo del sistema tiene un error.",
    "batsafe.t": "BatterySafe",
    "batsafe.d": "La red está conectada y el cargador funciona, pero aún no se ha alcanzado la tensión de absorción configurada.",
    "bulk.t": "Carga bulk",
    "bulk.d": "La red está conectada, el cargador está en la fase bulk.",
    "absorption.t": "Carga de absorción",
    "absorption.d": "La red está conectada, el cargador está en la fase de absorción.",
    "float.t": "Carga de flotación (float)",
    "float.d": "La red está conectada, el cargador mantiene la batería en flotación.",
    "invon.t": "Inversor encendido",
    "invon.d": "Las cargas están alimentadas por el inversor.",
    "powerassist.t": "PowerAssist",
    "powerassist.d": "La carga supera la corriente máxima de entrada configurada; el inversor aporta la corriente que falta.",
    "invblink.t": "El LED “inverter on” parpadea",
    "invblink.d": "No descrito en el manual.",
    "powercontrol.t": "PowerControl / sincronización con la red",
    "powercontrol.d": "“mains on” parpadea: la corriente de entrada está en el límite configurado (carga 0 A) o, sin tensión de salida, la unidad está rechazando la red o sincronizándose.",
    "mainson.t": "Red conectada",
    "mainson.d": "En este momento el cargador no está cargando.",
    "overlow.t": "Preaviso de sobrecarga + batería baja",
    "overlow.d": "La batería está casi agotada y se supera la potencia nominal del inversor.",
    "preripple.t": "Preaviso de rizado",
    "preripple.d": "La tensión de rizado en los bornes de la batería es demasiado alta.",
    "alarmripple.t": "Alarma de rizado",
    "alarmripple.d": "El inversor se apagó por un rizado excesivo en los bornes de la batería.",
    "alarmover.t": "Alarma de sobrecarga",
    "alarmover.d": "El inversor se apagó: sobrecarga o cortocircuito. Reduce la carga.",
    "preover.t": "Preaviso de sobrecarga",
    "preover.d": "Se supera la potencia nominal del inversor. Reduce la carga.",
    "alarmlow.t": "Alarma de batería baja",
    "alarmlow.d": "El inversor se apagó: tensión de la batería demasiado baja. Carga la batería y comprueba las conexiones.",
    "prelow.t": "Preaviso de batería baja",
    "prelow.d": "La tensión de la batería está bajando, la batería está casi agotada.",
    "alarmtemp.t": "Alarma de temperatura",
    "alarmtemp.d": "El inversor se apagó: temperatura interna demasiado alta. Asegura la ventilación o reduce la carga.",
    "pretemp.t": "Preaviso de temperatura",
    "pretemp.d": "La temperatura interna se acerca a un nivel crítico.",
    "unknown.t": "Combinación de LED desconocida",
    "unknown.d": "La combinación no está descrita en el manual.",
    "standby.t": "Unidad apagada / en espera",
    "standby.d": "Todos los LED están apagados.",
    "al.w": "Aviso: {n}",
    "al.a": "Alarma: {n}",
    "an.grid": "Red perdida",
    "an.dcI": "Corriente DC alta",
    "an.dcV": "Tensión DC alta",
    "an.hiT": "Temperatura alta",
    "an.low": "Batería baja",
    "an.over": "Sobrecarga",
    "an.phase": "Secuencia de fases",
    "an.ripple": "Rizado",
    "an.tsens": "Sensor de temperatura",
    "an.vsens": "Voltage sense",
    "ad.grid": "Se ha perdido la entrada AC: no hay red.",
    "ad.dcI": "La corriente DC (batería) es demasiado alta.",
    "ad.dcV": "La tensión DC (batería) es demasiado alta.",
    "ad.phase": "La secuencia de fases de la entrada AC es incorrecta.",
    "ad.tsens": "El sensor de temperatura de la batería indica un problema: revísalo junto con su cableado.",
    "ad.vsens": "La conexión de voltage sense indica un problema: revisa su cableado.",
    "ed.alarms": "Alarmas (opcional)",
    "e.alGrid": "Alarma: red perdida",
    "e.alDcI": "Alarma: corriente DC alta",
    "e.alDcV": "Alarma: tensión DC alta",
    "e.alHiT": "Alarma: temperatura alta",
    "e.alLow": "Alarma: batería baja",
    "e.alOver": "Alarma: sobrecarga",
    "e.alPhase": "Alarma: secuencia de fases",
    "e.alRipple": "Alarma: rizado",
    "e.alTsens": "Alarma: sensor de temperatura",
    "e.alVsens": "Alarma: voltage sense",
    "ed.layout": "Diseño",
    "ed.l.full": "Panel completo",
    "ed.l.leds": "Solo la ventana negra de los LED",
    "set.title": "Ajustes de la tarjeta",
    "pop.close": "Cerrar",
    "set.save": "Guardar",
    "set.cancel": "Cancelar",
    "set.saved": "Guardado",
    "set.saveerr": "No se pudo guardar: {e}",
    "set.nostorage": "Este panel se edita en YAML: cambia la tarjeta allí.",
    "set.nowhere": "No se puede abrir el editor de la tarjeta desde aquí.",
    "ed.detect": "🔍 Detectar entidades",
    "ed.hint": "Elige los sensores de los LED (estados off / on / blinking / blinking_inverted, o números 0-3). La detección busca por nombre y por las opciones del sensor.",
    "ed.found": "{n} entidades rellenadas automáticamente – compruébalas, por favor.",
    "ed.none": "No se encontraron entidades nuevas.",
    "ed.title": "Título (opcional)",
    "ed.language": "Idioma",
    "ed.auto": "Automático (idioma de Home Assistant)",
    "ed.blink": "Fase de parpadeo (segundos)",
    "ed.model": "Nombre del modelo",
    "ed.type": "Código del tipo (p. ej. 48/6k5/100-50)",
    "ed.acv": "Tensión del inversor (V)",
    "ed.specs": "Línea de especificaciones (texto libre)",
    "ed.note": "Línea de nota (texto libre)",
    "ed.entities": "Entidades",
    "e.ledMains": "LED “mains on”",
    "e.ledBulk": "LED “bulk”",
    "e.ledAbs": "LED “absorption”",
    "e.ledFloat": "LED “float”",
    "e.ledInv": "LED “inverter on”",
    "e.ledOver": "LED “overload”",
    "e.ledLow": "LED “low battery”",
    "e.ledTemp": "LED “temperature”",
    "e.vebusErr": "Código de error VE.Bus (opcional)",
  },
  pt: {
    "ed.translate_led_labels": "Traduzir as etiquetas dos LED",
    "panel.charger": "carregador",
    "panel.inverter": "inversor",
    "panel.mains": "rede presente",
    "panel.bulk": "carga rápida",
    "panel.abs": "absorção",
    "panel.float": "flutuação",
    "panel.inv": "inversor ligado",
    "panel.over": "sobrecarga",
    "panel.low": "bateria fraca",
    "panel.temp": "temperatura",
    "nodata": "Sem dados",
    "empty": "Escolha os sensores dos LED no editor do cartão.",
    "aria": "LED do inversor Victron",
    "vebus.t": "Erro VE.Bus · código {code}",
    "vebus.unknown": "Código não descrito no manual.",
    "vebus.c1": ["Dispositivo desligado porque outra fase do sistema se desligou", "Verifique a fase que falhou."],
    "vebus.c3": ["Não foram encontrados todos os dispositivos esperados, ou foram encontrados mais", "Sistema mal configurado: configure-o de novo. Verifique os cabos de comunicação, desligue tudo e volte a ligar."],
    "vebus.c4": ["Nenhum outro dispositivo detetado", "Verifique os cabos de comunicação."],
    "vebus.c5": ["Sobretensão na saída AC", "Verifique os cabos AC."],
    "vebus.c10": ["Problema de sincronização da hora do sistema", "Não deve ocorrer numa instalação correta. Verifique os cabos de comunicação."],
    "vebus.c14": ["O dispositivo não consegue transmitir dados", "Verifique os cabos de comunicação (possível curto-circuito)."],
    "vebus.c17": ["Um dispositivo assumiu o papel de mestre porque o mestre original falhou", "Verifique a unidade avariada e os cabos de comunicação."],
    "vebus.c18": ["Ocorreu uma sobretensão", "Verifique os cabos AC."],
    "vebus.c22": ["Este dispositivo não pode funcionar como escravo", "Modelo obsoleto ou inadequado: substitua-o."],
    "vebus.c24": ["Proteção do sistema de comutação ativada", "Não deve ocorrer numa instalação correta. Desligue tudo e volte a ligar; se se repetir, verifique a instalação. Possível solução: subir o limite inferior da tensão de entrada AC para 210 VAC (a predefinição de fábrica é 180 VAC)."],
    "vebus.c25": ["Incompatibilidade de firmware: um dispositivo ligado não está suficientemente atualizado", "Desligue tudo, ligue o dispositivo com o erro e depois os outros, um a um; atualize o firmware do último que ligar."],
    "vebus.c26": ["Erro interno", "Não deve ocorrer. Desligue tudo e volte a ligar; se persistir, contacte a Victron."],
    "equalize.t": "Carga de equalização",
    "equalize.d": "“bulk” e “absorption” piscam em conjunto. Se não iniciou a equalização, trata-se de um erro de “voltage sense”: a tensão medida desvia-se mais de 7 V da dos terminais, verifique a ligação. A unidade continua a funcionar normalmente.",
    "tempsens.t": "Sensor de temperatura da bateria suspeito",
    "tempsens.d": "Leitura extremamente improvável: o sensor está provavelmente avariado ou mal ligado. A unidade continua a funcionar normalmente.",
    "bulkprot.t": "Proteção bulk",
    "bulkprot.d": "O tempo máximo de carga bulk (10 h) foi excedido e o carregador parou de carregar. Verifique as baterias; para repor, desligue e volte a ligar a unidade.",
    "okinv.t": "Código OK do VE.Bus · pode funcionar como inversor",
    "okinv.d": "Esta unidade está bem, mas outro dispositivo do sistema tem um erro.",
    "okchg.t": "Código OK do VE.Bus · pode carregar",
    "okchg.d": "Esta unidade está bem, mas outro dispositivo do sistema tem um erro.",
    "batsafe.t": "BatterySafe",
    "batsafe.d": "A rede está ligada e o carregador está ativo, mas a tensão de absorção definida ainda não foi atingida.",
    "bulk.t": "Carga bulk",
    "bulk.d": "A rede está ligada, o carregador está na fase bulk.",
    "absorption.t": "Carga de absorção",
    "absorption.d": "A rede está ligada, o carregador está na fase de absorção.",
    "float.t": "Carga de flutuação (float)",
    "float.d": "A rede está ligada, o carregador mantém a bateria em flutuação.",
    "invon.t": "Inversor ligado",
    "invon.d": "As cargas são alimentadas pelo inversor.",
    "powerassist.t": "PowerAssist",
    "powerassist.d": "A carga excede a corrente máxima de entrada definida; o inversor fornece a corrente em falta.",
    "invblink.t": "O LED “inverter on” pisca",
    "invblink.d": "Não descrito no manual.",
    "powercontrol.t": "PowerControl / sincronização com a rede",
    "powercontrol.d": "“mains on” pisca: a corrente de entrada está no limite definido (carga 0 A) ou, sem tensão de saída, a unidade está a rejeitar a rede ou a sincronizar-se.",
    "mainson.t": "Rede ligada",
    "mainson.d": "De momento o carregador não está a carregar.",
    "overlow.t": "Pré-alarme de sobrecarga + bateria fraca",
    "overlow.d": "A bateria está quase esgotada e a potência nominal do inversor foi excedida.",
    "preripple.t": "Pré-alarme de ripple",
    "preripple.d": "A tensão de ripple nos terminais da bateria é demasiado alta.",
    "alarmripple.t": "Alarme de ripple",
    "alarmripple.d": "O inversor desligou-se devido a ripple excessivo nos terminais da bateria.",
    "alarmover.t": "Alarme de sobrecarga",
    "alarmover.d": "O inversor desligou-se: sobrecarga ou curto-circuito. Reduza a carga.",
    "preover.t": "Pré-alarme de sobrecarga",
    "preover.d": "A potência nominal do inversor foi excedida. Reduza a carga.",
    "alarmlow.t": "Alarme de bateria fraca",
    "alarmlow.d": "O inversor desligou-se: tensão da bateria demasiado baixa. Carregue a bateria e verifique as ligações.",
    "prelow.t": "Pré-alarme de bateria fraca",
    "prelow.d": "A tensão da bateria está a baixar, a bateria está quase esgotada.",
    "alarmtemp.t": "Alarme de temperatura",
    "alarmtemp.d": "O inversor desligou-se: temperatura interna demasiado alta. Garanta ventilação ou reduza a carga.",
    "pretemp.t": "Pré-alarme de temperatura",
    "pretemp.d": "A temperatura interna aproxima-se de um nível crítico.",
    "unknown.t": "Combinação de LED desconhecida",
    "unknown.d": "A combinação não está descrita no manual.",
    "standby.t": "Unidade desligada / em espera",
    "standby.d": "Todos os LED estão apagados.",
    "al.w": "Aviso: {n}",
    "al.a": "Alarme: {n}",
    "an.grid": "Rede perdida",
    "an.dcI": "Corrente DC alta",
    "an.dcV": "Tensão DC alta",
    "an.hiT": "Temperatura alta",
    "an.low": "Bateria fraca",
    "an.over": "Sobrecarga",
    "an.phase": "Sequência de fases",
    "an.ripple": "Ripple",
    "an.tsens": "Sensor de temperatura",
    "an.vsens": "Voltage sense",
    "ad.grid": "A entrada AC foi perdida: não há rede.",
    "ad.dcI": "A corrente DC (bateria) é demasiado alta.",
    "ad.dcV": "A tensão DC (bateria) é demasiado alta.",
    "ad.phase": "A sequência de fases da entrada AC está errada.",
    "ad.tsens": "O sensor de temperatura da bateria indica um problema: verifique-o e a sua cablagem.",
    "ad.vsens": "A ligação de voltage sense indica um problema: verifique a cablagem.",
    "ed.alarms": "Alarmes (opcional)",
    "e.alGrid": "Alarme: rede perdida",
    "e.alDcI": "Alarme: corrente DC alta",
    "e.alDcV": "Alarme: tensão DC alta",
    "e.alHiT": "Alarme: temperatura alta",
    "e.alLow": "Alarme: bateria fraca",
    "e.alOver": "Alarme: sobrecarga",
    "e.alPhase": "Alarme: sequência de fases",
    "e.alRipple": "Alarme: ripple",
    "e.alTsens": "Alarme: sensor de temperatura",
    "e.alVsens": "Alarme: voltage sense",
    "ed.layout": "Disposição",
    "ed.l.full": "Painel completo",
    "ed.l.leds": "Apenas a janela preta dos LED",
    "set.title": "Definições do cartão",
    "pop.close": "Fechar",
    "set.save": "Guardar",
    "set.cancel": "Cancelar",
    "set.saved": "Guardado",
    "set.saveerr": "Não foi possível guardar: {e}",
    "set.nostorage": "Este painel é editado em YAML: altere o cartão aí.",
    "set.nowhere": "O editor do cartão não pode ser aberto a partir daqui.",
    "ed.detect": "🔍 Detetar entidades",
    "ed.hint": "Escolha os sensores dos LED (estados off / on / blinking / blinking_inverted, ou números 0-3). A deteção procura pelo nome e pelas opções do sensor.",
    "ed.found": "{n} entidades preenchidas automaticamente – verifique-as, por favor.",
    "ed.none": "Não foram encontradas novas entidades.",
    "ed.title": "Título (opcional)",
    "ed.language": "Idioma",
    "ed.auto": "Automático (idioma do Home Assistant)",
    "ed.blink": "Fase de intermitência (segundos)",
    "ed.model": "Nome do modelo",
    "ed.type": "Código do tipo (p. ex. 48/6k5/100-50)",
    "ed.acv": "Tensão do inversor (V)",
    "ed.specs": "Linha de especificações (texto livre)",
    "ed.note": "Linha de nota (texto livre)",
    "ed.entities": "Entidades",
    "e.ledMains": "LED “mains on”",
    "e.ledBulk": "LED “bulk”",
    "e.ledAbs": "LED “absorption”",
    "e.ledFloat": "LED “float”",
    "e.ledInv": "LED “inverter on”",
    "e.ledOver": "LED “overload”",
    "e.ledLow": "LED “low battery”",
    "e.ledTemp": "LED “temperature”",
    "e.vebusErr": "Código de erro VE.Bus (opcional)",
  },
  fr: {
    "ed.translate_led_labels": "Traduire les étiquettes des LED",
    "panel.charger": "chargeur",
    "panel.inverter": "onduleur",
    "panel.mains": "secteur présent",
    "panel.bulk": "charge rapide",
    "panel.abs": "absorption",
    "panel.float": "maintien",
    "panel.inv": "onduleur en marche",
    "panel.over": "surcharge",
    "panel.low": "batterie faible",
    "panel.temp": "température",
    "nodata": "Aucune donnée",
    "empty": "Choisissez les capteurs des LED dans l'éditeur de la carte.",
    "aria": "LED de l'onduleur Victron",
    "vebus.t": "Erreur VE.Bus · code {code}",
    "vebus.unknown": "Code non décrit dans le manuel.",
    "vebus.c1": ["Appareil arrêté parce qu'une autre phase du système s'est arrêtée", "Vérifiez la phase défaillante."],
    "vebus.c3": ["Tous les appareils attendus n'ont pas été trouvés, ou il y en a plus que prévu", "Système mal configuré : reconfigurez-le. Vérifiez les câbles de communication, éteignez tout puis rallumez."],
    "vebus.c4": ["Aucun autre appareil détecté", "Vérifiez les câbles de communication."],
    "vebus.c5": ["Surtension sur la sortie AC", "Vérifiez les câbles AC."],
    "vebus.c10": ["Problème de synchronisation de l'heure du système", "Ne devrait pas se produire dans une installation correcte. Vérifiez les câbles de communication."],
    "vebus.c14": ["L'appareil ne peut pas transmettre de données", "Vérifiez les câbles de communication (court-circuit possible)."],
    "vebus.c17": ["Un appareil a pris le rôle de maître car le maître d'origine est tombé en panne", "Vérifiez l'appareil défaillant et les câbles de communication."],
    "vebus.c18": ["Une surtension s'est produite", "Vérifiez les câbles AC."],
    "vebus.c22": ["Cet appareil ne peut pas fonctionner en esclave", "Modèle obsolète ou inadapté : remplacez-le."],
    "vebus.c24": ["Protection du système de commutation déclenchée", "Ne devrait pas se produire dans une installation correcte. Éteignez tout puis rallumez ; si cela se reproduit, vérifiez l'installation. Remède possible : relever la limite inférieure de la tension d'entrée AC à 210 VAC (le réglage d'usine est de 180 VAC)."],
    "vebus.c25": ["Incompatibilité de firmware : un appareil connecté n'est pas assez à jour", "Éteignez tout, allumez l'appareil en erreur, puis les autres un par un ; mettez à jour le firmware du dernier allumé."],
    "vebus.c26": ["Erreur interne", "Ne devrait pas se produire. Éteignez tout puis rallumez ; si le problème persiste, contactez Victron."],
    "equalize.t": "Charge d'égalisation",
    "equalize.d": "« bulk » et « absorption » clignotent ensemble. Si vous n'avez pas lancé d'égalisation, il s'agit d'une erreur de « voltage sense » : la tension mesurée s'écarte de plus de 7 V de celle des bornes, vérifiez le branchement. L'appareil continue de fonctionner normalement.",
    "tempsens.t": "Capteur de température de la batterie suspect",
    "tempsens.d": "Valeur extrêmement improbable : le capteur est probablement défectueux ou mal branché. L'appareil continue de fonctionner normalement.",
    "bulkprot.t": "Protection bulk",
    "bulkprot.d": "La durée maximale de charge bulk (10 h) a été dépassée, le chargeur a cessé de charger. Vérifiez les batteries ; pour réinitialiser, éteignez puis rallumez l'appareil.",
    "okinv.t": "Code OK VE.Bus · peut fonctionner en onduleur",
    "okinv.d": "Cet appareil est en bon état, mais un autre appareil du système signale une erreur.",
    "okchg.t": "Code OK VE.Bus · peut charger",
    "okchg.d": "Cet appareil est en bon état, mais un autre appareil du système signale une erreur.",
    "batsafe.t": "BatterySafe",
    "batsafe.d": "Le secteur est connecté et le chargeur fonctionne, mais la tension d'absorption réglée n'est pas encore atteinte.",
    "bulk.t": "Charge bulk",
    "bulk.d": "Le secteur est connecté, le chargeur est en phase bulk.",
    "absorption.t": "Charge d'absorption",
    "absorption.d": "Le secteur est connecté, le chargeur est en phase d'absorption.",
    "float.t": "Charge de maintien (float)",
    "float.d": "Le secteur est connecté, le chargeur maintient la batterie en float.",
    "invon.t": "Onduleur en marche",
    "invon.d": "Les charges sont alimentées par l'onduleur.",
    "powerassist.t": "PowerAssist",
    "powerassist.d": "La charge dépasse le courant d'entrée maximal réglé ; l'onduleur fournit le courant manquant.",
    "invblink.t": "La LED « inverter on » clignote",
    "invblink.d": "Non décrit dans le manuel.",
    "powercontrol.t": "PowerControl / synchronisation au secteur",
    "powercontrol.d": "« mains on » clignote : le courant d'entrée est à la limite réglée (charge 0 A) ou, sans tension de sortie, l'appareil rejette le secteur ou se synchronise.",
    "mainson.t": "Secteur connecté",
    "mainson.d": "Le chargeur ne charge pas pour le moment.",
    "overlow.t": "Préalarme surcharge + batterie faible",
    "overlow.d": "La batterie est presque épuisée et la puissance nominale de l'onduleur est dépassée.",
    "preripple.t": "Préalarme d'ondulation",
    "preripple.d": "La tension d'ondulation aux bornes de la batterie est trop élevée.",
    "alarmripple.t": "Alarme d'ondulation",
    "alarmripple.d": "L'onduleur s'est arrêté à cause d'une ondulation excessive aux bornes de la batterie.",
    "alarmover.t": "Alarme de surcharge",
    "alarmover.d": "L'onduleur s'est arrêté : surcharge ou court-circuit. Réduisez la charge.",
    "preover.t": "Préalarme de surcharge",
    "preover.d": "La puissance nominale de l'onduleur est dépassée. Réduisez la charge.",
    "alarmlow.t": "Alarme batterie faible",
    "alarmlow.d": "L'onduleur s'est arrêté : tension de batterie trop basse. Rechargez la batterie et vérifiez les connexions.",
    "prelow.t": "Préalarme batterie faible",
    "prelow.d": "La tension de la batterie baisse, la batterie est presque épuisée.",
    "alarmtemp.t": "Alarme de température",
    "alarmtemp.d": "L'onduleur s'est arrêté : température interne trop élevée. Assurez une ventilation ou réduisez la charge.",
    "pretemp.t": "Préalarme de température",
    "pretemp.d": "La température interne approche d'un niveau critique.",
    "unknown.t": "Combinaison de LED inconnue",
    "unknown.d": "Cette combinaison n'est pas décrite dans le manuel.",
    "standby.t": "Appareil éteint / en veille",
    "standby.d": "Toutes les LED sont éteintes.",
    "al.w": "Avertissement : {n}",
    "al.a": "Alarme : {n}",
    "an.grid": "Secteur perdu",
    "an.dcI": "Courant DC élevé",
    "an.dcV": "Tension DC élevée",
    "an.hiT": "Température élevée",
    "an.low": "Batterie faible",
    "an.over": "Surcharge",
    "an.phase": "Ordre des phases",
    "an.ripple": "Ondulation",
    "an.tsens": "Capteur de température",
    "an.vsens": "Voltage sense",
    "ad.grid": "L'entrée AC est perdue : il n'y a pas de secteur.",
    "ad.dcI": "Le courant DC (batterie) est trop élevé.",
    "ad.dcV": "La tension DC (batterie) est trop élevée.",
    "ad.phase": "L'ordre des phases de l'entrée AC est incorrect.",
    "ad.tsens": "Le capteur de température de la batterie signale un problème : vérifiez-le ainsi que son câblage.",
    "ad.vsens": "La connexion voltage sense signale un problème : vérifiez son câblage.",
    "ed.alarms": "Alarmes (facultatif)",
    "e.alGrid": "Alarme : secteur perdu",
    "e.alDcI": "Alarme : courant DC élevé",
    "e.alDcV": "Alarme : tension DC élevée",
    "e.alHiT": "Alarme : température élevée",
    "e.alLow": "Alarme : batterie faible",
    "e.alOver": "Alarme : surcharge",
    "e.alPhase": "Alarme : ordre des phases",
    "e.alRipple": "Alarme : ondulation",
    "e.alTsens": "Alarme : capteur de température",
    "e.alVsens": "Alarme : voltage sense",
    "ed.layout": "Disposition",
    "ed.l.full": "Façade complète",
    "ed.l.leds": "Seulement la fenêtre noire des LED",
    "set.title": "Réglages de la carte",
    "pop.close": "Fermer",
    "set.save": "Enregistrer",
    "set.cancel": "Annuler",
    "set.saved": "Enregistré",
    "set.saveerr": "Enregistrement impossible : {e}",
    "set.nostorage": "Ce tableau de bord est modifié en YAML : changez la carte là-bas.",
    "set.nowhere": "L'éditeur de la carte ne peut pas être ouvert d'ici.",
    "ed.detect": "🔍 Détecter les entités",
    "ed.hint": "Choisissez les capteurs des LED (états off / on / blinking / blinking_inverted, ou nombres 0-3). La détection cherche par nom et par options du capteur.",
    "ed.found": "{n} entités remplies automatiquement – veuillez les vérifier.",
    "ed.none": "Aucune nouvelle entité trouvée.",
    "ed.title": "Titre (facultatif)",
    "ed.language": "Langue",
    "ed.auto": "Automatique (langue de Home Assistant)",
    "ed.blink": "Phase de clignotement (secondes)",
    "ed.model": "Nom du modèle",
    "ed.type": "Code du type (p. ex. 48/6k5/100-50)",
    "ed.acv": "Tension de l'onduleur (V)",
    "ed.specs": "Ligne de spécifications (texte libre)",
    "ed.note": "Ligne de note (texte libre)",
    "ed.entities": "Entités",
    "e.ledMains": "LED « mains on »",
    "e.ledBulk": "LED « bulk »",
    "e.ledAbs": "LED « absorption »",
    "e.ledFloat": "LED « float »",
    "e.ledInv": "LED « inverter on »",
    "e.ledOver": "LED « overload »",
    "e.ledLow": "LED « low battery »",
    "e.ledTemp": "LED « temperature »",
    "e.vebusErr": "Code d'erreur VE.Bus (facultatif)",
  },
  nl: {
    "ed.translate_led_labels": "LED-labels vertalen",
    "panel.charger": "lader",
    "panel.inverter": "omvormer",
    "panel.mains": "net aan",
    "panel.bulk": "bulk",
    "panel.abs": "absorptie",
    "panel.float": "float",
    "panel.inv": "omvormer aan",
    "panel.over": "overbelasting",
    "panel.low": "accu laag",
    "panel.temp": "temperatuur",
    "nodata": "Geen gegevens", "empty": "Kies de LED-sensoren in de kaarteditor.", "aria": "LED's van de Victron-omvormer",
    "vebus.t": "VE.Bus-fout · code {code}", "vebus.unknown": "Code niet beschreven in de handleiding.",
    "vebus.c1": ["Apparaat uitgeschakeld omdat een andere fase in het systeem is uitgeschakeld", "Controleer de uitgevallen fase."],
    "vebus.c3": ["Niet alle verwachte apparaten gevonden, of er zijn er meer dan verwacht", "Systeem niet correct geconfigureerd: configureer het opnieuw. Controleer de communicatiekabels, schakel alles uit en weer in."],
    "vebus.c4": ["Geen ander apparaat gedetecteerd", "Controleer de communicatiekabels."], "vebus.c5": ["Overspanning op AC-uitgang", "Controleer de AC-kabels."],
    "vebus.c10": ["Probleem met de tijdsynchronisatie van het systeem", "Zou bij een correcte installatie niet mogen voorkomen. Controleer de communicatiekabels."],
    "vebus.c14": ["Apparaat kan geen gegevens verzenden", "Controleer de communicatiekabels (mogelijk kortsluiting)."],
    "vebus.c17": ["Een van de apparaten heeft de rol van master overgenomen omdat de oorspronkelijke master is uitgevallen", "Controleer het defecte apparaat en de communicatiekabels."],
    "vebus.c18": ["Overspanning opgetreden", "Controleer de AC-kabels."], "vebus.c22": ["Dit apparaat kan niet als slave functioneren", "Verouderd of ongeschikt model: vervang het."],
    "vebus.c24": ["Beveiliging van het omschakelsysteem (switch-over) geactiveerd", "Zou bij een correcte installatie niet mogen voorkomen. Schakel alles uit en weer in; als het terugkomt, controleer dan de installatie. Mogelijke oplossing: verhoog de ondergrens van de AC-ingangsspanning naar 210 VAC (fabrieksinstelling is 180 VAC)."],
    "vebus.c25": ["Firmware-incompatibiliteit: een aangesloten apparaat is niet recent genoeg", "Schakel alles uit, schakel eerst het apparaat met de fout in en daarna de andere één voor één; werk de firmware bij van het laatst ingeschakelde apparaat."],
    "vebus.c26": ["Interne fout", "Zou niet mogen voorkomen. Schakel alles uit en weer in; neem contact op met Victron als het blijft optreden."],
    "equalize.t": "Egalisatielading (equalize)", "equalize.d": "“bulk” en “absorption” knipperen samen. Als je de egalisatie niet hebt gestart, is dit een “voltage sense”-fout: de gemeten spanning wijkt meer dan 7 V af van de klemmen, controleer de aansluiting. Het apparaat werkt normaal door.",
    "tempsens.t": "Temperatuursensor van de accu verdacht", "tempsens.d": "Uiterst onwaarschijnlijke meetwaarde: de sensor is waarschijnlijk defect of verkeerd aangesloten. Het apparaat werkt normaal door.",
    "bulkprot.t": "Bulkbeveiliging", "bulkprot.d": "De maximale bulktijd (10 u) is overschreden, de lader is gestopt met laden. Controleer de accu's; reset door het apparaat uit en weer in te schakelen.",
    "okinv.t": "VE.Bus OK-code · kan als omvormer werken", "okinv.d": "Dit apparaat is in orde, maar een ander apparaat in het systeem heeft een fout.",
    "okchg.t": "VE.Bus OK-code · kan laden", "okchg.d": "Dit apparaat is in orde, maar een ander apparaat in het systeem heeft een fout.",
    "batsafe.t": "BatterySafe", "batsafe.d": "Het net is aangesloten en de lader staat aan, maar de ingestelde absorptiespanning is nog niet bereikt.",
    "bulk.t": "Bulklading", "bulk.d": "Het net is aangesloten, de lader zit in de bulkfase.",
    "absorption.t": "Absorptielading", "absorption.d": "Het net is aangesloten, de lader zit in de absorptiefase.",
    "float.t": "Floatlading", "float.d": "Het net is aangesloten, de lader houdt de accu op floatspanning.",
    "invon.t": "Omvormer aan", "invon.d": "De belastingen worden gevoed door de omvormer.",
    "powerassist.t": "PowerAssist", "powerassist.d": "De belasting overschrijdt de ingestelde maximale ingangsstroom; de omvormer levert de ontbrekende stroom.",
    "invblink.t": "LED “inverter on” knippert", "invblink.d": "Niet beschreven in de handleiding.",
    "powercontrol.t": "PowerControl / netsynchronisatie", "powercontrol.d": "“mains on” knippert: de ingangsstroom zit op de ingestelde limiet (laadstroom 0 A) of, zonder uitgangsspanning, weigert het apparaat het net of synchroniseert het.",
    "mainson.t": "Net aangesloten", "mainson.d": "De lader laadt op dit moment niet.",
    "overlow.t": "Voorwaarschuwing overbelasting + accu laag", "overlow.d": "De accu is bijna leeg en het nominale vermogen van de omvormer wordt overschreden.",
    "preripple.t": "Voorwaarschuwing rimpelspanning", "preripple.d": "De rimpelspanning op de accuklemmen is te hoog.",
    "alarmripple.t": "Alarm rimpelspanning", "alarmripple.d": "De omvormer is uitgeschakeld vanwege te hoge rimpelspanning op de accuklemmen.",
    "alarmover.t": "Alarm overbelasting", "alarmover.d": "De omvormer is uitgeschakeld: overbelasting of kortsluiting. Verlaag de belasting.",
    "preover.t": "Voorwaarschuwing overbelasting", "preover.d": "Het nominale vermogen van de omvormer wordt overschreden. Verlaag de belasting.",
    "alarmlow.t": "Alarm accu laag", "alarmlow.d": "De omvormer is uitgeschakeld: accuspanning te laag. Laad de accu op en controleer de aansluitingen.",
    "prelow.t": "Voorwaarschuwing accu laag", "prelow.d": "De accuspanning daalt, de accu is bijna leeg.",
    "alarmtemp.t": "Temperatuuralarm", "alarmtemp.d": "De omvormer is uitgeschakeld: interne temperatuur te hoog. Zorg voor ventilatie of verlaag de belasting.",
    "pretemp.t": "Voorwaarschuwing temperatuur", "pretemp.d": "De interne temperatuur nadert een kritiek niveau.",
    "unknown.t": "Onbekende LED-combinatie", "unknown.d": "De combinatie is niet beschreven in de handleiding.",
    "standby.t": "Apparaat uit / stand-by", "standby.d": "Alle LED's zijn uit.",
    "al.w": "Waarschuwing: {n}", "al.a": "Alarm: {n}", "an.grid": "Net verloren", "an.dcI": "Hoge DC-stroom", "an.dcV": "Hoge DC-spanning", "an.hiT": "Hoge temperatuur", "an.low": "Accu laag", "an.over": "Overbelasting", "an.phase": "Fasevolgorde", "an.ripple": "Rimpelspanning", "an.tsens": "Temperatuursensor", "an.vsens": "Voltage sense",
    "ad.grid": "De AC-ingang is verloren: er is geen net.", "ad.dcI": "De DC-stroom (accu) is te hoog.", "ad.dcV": "De DC-spanning (accu) is te hoog.", "ad.phase": "De fasevolgorde van de AC-ingang is onjuist.", "ad.tsens": "De temperatuursensor van de accu meldt een probleem: controleer de sensor en de bekabeling.", "ad.vsens": "De voltage-sense-aansluiting meldt een probleem: controleer de bekabeling.",
    "ed.alarms": "Alarmen (optioneel)",
    "e.alGrid": "Alarm: net verloren", "e.alDcI": "Alarm: hoge DC-stroom", "e.alDcV": "Alarm: hoge DC-spanning", "e.alHiT": "Alarm: hoge temperatuur", "e.alLow": "Alarm: accu laag", "e.alOver": "Alarm: overbelasting", "e.alPhase": "Alarm: fasevolgorde", "e.alRipple": "Alarm: rimpelspanning", "e.alTsens": "Alarm: temperatuursensor", "e.alVsens": "Alarm: voltage sense",
    "ed.layout": "Indeling", "ed.l.full": "Volledig paneel", "ed.l.leds": "Alleen het zwarte LED-venster",
    "set.title": "Kaartinstellingen", "pop.close": "Sluiten", "set.save": "Opslaan", "set.cancel": "Annuleren", "set.saved": "Opgeslagen", "set.saveerr": "Opslaan mislukt: {e}", "set.nostorage": "Dit dashboard wordt in YAML bewerkt: pas de kaart daar aan.", "set.nowhere": "De kaarteditor kan vanaf hier niet worden geopend.",
    "ed.detect": "🔍 Entiteiten detecteren", "ed.hint": "Kies de LED-sensoren (toestanden off / on / blinking / blinking_inverted, of getallen 0-3). Detectie zoekt op naam en op de sensoropties.", "ed.found": "{n} entiteiten automatisch ingevuld – controleer ze even.", "ed.none": "Geen nieuwe entiteiten gevonden.",
    "ed.title": "Titel (optioneel)", "ed.language": "Taal", "ed.auto": "Automatisch (taal van Home Assistant)", "ed.blink": "Knipperfase (seconden)", "ed.model": "Modelnaam", "ed.type": "Typecode (bijv. 48/6k5/100-50)", "ed.acv": "Omvormerspanning (V)", "ed.specs": "Specificatieregel (vrije tekst)", "ed.note": "Notitieregel (vrije tekst)", "ed.entities": "Entiteiten",
    "e.ledMains": "LED “mains on”", "e.ledBulk": "LED “bulk”", "e.ledAbs": "LED “absorption”", "e.ledFloat": "LED “float”", "e.ledInv": "LED “inverter on”", "e.ledOver": "LED “overload”", "e.ledLow": "LED “low battery”", "e.ledTemp": "LED “temperature”", "e.vebusErr": "VE.Bus-foutcode (optioneel)",
  },
};
const langOf = (hass, cfg) => { const w = String((cfg && cfg.language && cfg.language !== "auto" ? cfg.language : (hass && ((hass.locale && hass.locale.language) || hass.language))) || "en").toLowerCase().slice(0, 2); return I18N[w] ? w : "en"; };
const tr = (lang, k, p) => { const s = (I18N[lang] && I18N[lang][k]) ?? I18N.en[k] ?? k; return typeof s === "string" && p ? s.replace(/\{(\w+)\}/g, (m, n) => (p[n] ?? m)) : s; };

// ------------------------------------------------------------------ panel
const LEDS = [   // id, entity key, centre x / y in the 512x252 black window, colour, label printed on the unit
  ["mains", "ledMains", 45, 74, "#45f50a", "mains on"], ["bulk", "ledBulk", 45, 120, "#fdb300", "bulk"], ["abs", "ledAbs", 45, 166, "#fdb300", "absorption"], ["float", "ledFloat", 45, 212, "#fdb300", "float"],
  ["inv", "ledInv", 309, 74, "#45f50a", "inverter on"], ["over", "ledOver", 309, 120, "#ff2a14", "overload"], ["low", "ledLow", 309, 166, "#ff2a14", "low battery"], ["temp", "ledTemp", 309, 212, "#ff2a14", "temperature"],
];
const lighten = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) + (255 - parseInt(hex.slice(i, i + 2), 16)) * k).toString(16).padStart(2, "0")).join("");   // mix a colour with white (k 0..1)
const ledSvg = () => `<svg class="ledsvg" viewBox="0 0 512 252" role="img"><title data-k="tt"></title><rect class="lbg" x="1" y="1" width="510" height="250" rx="22"/>
  <defs>${LEDS.map(([id, , , , c]) => { const w = lighten(c, c === "#ff2a14" ? 0.75 : 1); return `<radialGradient id="lgh-${id}"><stop offset="0" stop-color="${c}" stop-opacity=".9"/><stop offset=".32" stop-color="${c}" stop-opacity=".5"/><stop offset=".62" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><radialGradient id="lgc-${id}"><stop offset="0" stop-color="${w}"/><stop offset=".22" stop-color="${w}"/><stop offset=".42" stop-color="${lighten(c, 0.5)}"/><stop offset=".68" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></radialGradient>`; }).join("")}</defs>
  <text class="lti" x="37" y="42" data-panel="charger">charger</text><text class="lti" x="302" y="42" data-panel="inverter">inverter</text>
  ${LEDS.map(([id, key, x, y, c, t]) => `<g class="lg" data-led="${id}" data-m="${key}" style="--c:${c}"><title data-panel="${id}">${t}</title><circle class="lb" cx="${x}" cy="${y}" r="9.5"/><g class="lt"><circle class="lh" cx="${x}" cy="${y}" r="30" fill="url(#lgh-${id})"/><circle class="lc" cx="${x}" cy="${y}" r="10" fill="url(#lgc-${id})"/></g><text class="ltx" data-panel="${id}" x="${x + 26}" y="${y + 7}">${t}</text></g>`).join("")}</svg>`;
// Optional localization of the LED window; the original device labels remain the default.
const updateLedLabels = (root, lang, cfg) => {
  const originals = { charger: "charger", inverter: "inverter", ...Object.fromEntries(LEDS.map(([id, , , , , label]) => [id, label])) };
  root.querySelectorAll("[data-panel]").forEach((el) => {
    el.textContent = cfg.translate_led_labels === true ? tr(lang, "panel." + el.dataset.panel) : originals[el.dataset.panel];
  });
};
// Victron type code "48/6k5/100-50" = 48 V battery, 6.5 kW, 100 A charger, 50 A AC transfer (MultiPlus-II 12/3000/120-32, 24/3000/70-32, ...). Missing parts are left out.
const parseType = (t) => { const m = String(t || "").match(/(\d+)\s*\/\s*([\d.,]+k?\d*)\s*\/\s*(\d+)(?:\s*-\s*(\d+))?/i); return m ? { v: m[1], p: m[2], a: m[3], t: m[4] || "" } : null; };
const DEF_TYPE = "48/6k5/100-50";
// effective texts of the panel (config wins over the type code, the type code over the defaults)
const vicTexts = (c) => {
  const ty = parseType(c.inverter_type) || (c.inverter_specs ? null : parseType(DEF_TYPE)), acv = c.ac_voltage ?? 230;
  return { model: c.inverter_model ?? "MultiPlus-II", specs: c.inverter_specs ?? (ty ? `${ty.v} volt | ${ty.p} watt | ${ty.a} amp` : ""), note: c.inverter_note ?? [ty && ty.t ? `AC transfer capacity: ${ty.t}A` : "", acv ? `Inverter ${acv}V` : ""].filter(Boolean).join(" | ") };
};
const GEAR_BTN = '<button class="gear" data-gear type="button" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z"/></svg></button>';   // settings icon (mdi "cog")
// name block on the left of the blue front panel: model, "48 volt | 6k5 watt | 100 amp", note. The words are printed on the unit (in English), so they are not translated
const vicName = (c) => {
  const esc = (t) => String(t).replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x])), { model, specs: sp, note } = vicTexts(c),
    specs = String(sp).split("|").map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^([\d.,]+k?\d*)\s*(.*)$/i); return m ? `<span class="sp"><i>${esc(m[1])}</i><sup>${esc(m[2])}</sup></span>` : `<span class="sp"><i>${esc(x)}</i></span>`; }).join('<u class="vb"></u>');
  return `<div class="vn">${GEAR_BTN}<b>${esc(model)}</b>${specs ? `<span class="vs">${specs}</span>` : ""}${note ? `<small>${String(note).split("|").map((t, i, a) => `<span>${esc(t.trim())}${i < a.length - 1 ? " |" : ""}</span>`).join(" ")}</small>` : ""}</div>`;
};
// state of one LED entity -> 0 off / 1 on / 2 blinking / 3 blinking inverted, -1 when unknown (no entity, unavailable)
const ledVal = (s) => {
  if (!s) return -1; const t = String(s.state).trim().toLowerCase(); if (!t || t === "unavailable" || t === "unknown" || t === "none") return -1;
  if (/^\d+$/.test(t)) { const n = +t; return n <= 3 ? n : -1; }
  if (/invert|opposit|anti/.test(t)) return 3; if (/blink|flash|flick|clip/.test(t)) return 2; if (/^(on|true|lit|1|aprins|activ)/.test(t)) return 1; if (/^(off|false|stins|inactiv|0)/.test(t)) return 0; return -1;
};
// state of one alarm entity -> 0 no alarm / 1 warning / 2 alarm, -1 when unknown
const alarmVal = (s) => {
  if (!s) return -1; const t = String(s.state).trim().toLowerCase(); if (!t || t === "unavailable" || t === "unknown" || t === "none") return -1;
  if (/^[012]$/.test(t)) return +t; if (t === "no_alarm" || t === "off" || t === "false" || t === "ok" || t === "normal") return 0; if (t === "warning" || t === "warn") return 1; if (t === "alarm" || t === "on" || t === "true") return 2; return -1;
};
const AL_D = { over: ["preover.d", "alarmover.d"], low: ["prelow.d", "alarmlow.d"], hiT: ["pretemp.d", "alarmtemp.d"], ripple: ["preripple.d", "alarmripple.d"] };   // alarms that have the same explanation as the LED combination
// severity: -1 idle, 0 normal operation, 1 note, 2 warning / pre-alarm, 3 alarm. Items are text keys (see I18N), translated when drawn.
function decodeLeds(L, vErr, A) {   // vErr: raw VebusError code (NaN when there is no such sensor); A: alarm sensors {id: -1 unknown / 0 / 1 warning / 2 alarm}
  const out = [], add = (sev, k, p) => out.push({ sev, k, p }), has = (id) => !!A && A[id] >= 1;   // an alarm sensor that reports a warning / alarm
  const on = (x) => x === 1, bl = (x) => x >= 2, lit = (x) => x >= 1, lvl = (x) => (x === 1 ? 2 : x >= 2 ? 1 : 0);   // lvl: VE.Bus table level 0 off / 1 flashing / 2 on
  const { mains: m, bulk: b, abs: a, float: f, inv: i, over: ov, low: lo, temp: te } = L, chg = [b, a, f], fl = chg.filter(bl);
  // VE.Bus error: "inverter on" flashes and the flashing bulk / absorption / float LEDs are in phase opposition to it (no AC output); code = 9 * bulk + 3 * absorption + float
  const known = !isNaN(vErr), vebus = known ? vErr > 0 : bl(i) && chg.some(lit) && (fl.length ? fl.every((x) => x !== i) : m === 0);
  if (vebus) add(3, "vebus", { code: known ? vErr : 9 * lvl(b) + 3 * lvl(a) + lvl(f) });
  else {
    if (bl(b) && b === a && !lit(f)) add(1, "equalize");
    else if (bl(a) && a === f && !lit(b)) { if (!has("tsens")) add(2, "tempsens"); }
    else if (bl(b) && !lit(a) && !lit(f)) { if (on(m)) add(2, "bulkprot"); else if (!lit(i)) add(1, "okinv"); }
    else if (bl(f) && !lit(a) && !lit(b) && !lit(i)) add(1, "okchg");
    else if (on(b) && on(a)) add(0, "batsafe");
    else if (on(b)) add(0, "bulk");
    else if (on(a)) add(0, "absorption");
    else if (on(f)) add(0, "float");
    if (on(i)) add(0, "invon");
    else if (bl(i) && on(m)) add(0, "powerassist");
    else if (bl(i) && !lit(m) && !chg.some(lit)) add(1, "invblink");
    if (bl(m)) add(1, "powercontrol");
    else if (on(m) && !chg.some(lit) && !lit(i)) add(0, "mainson");
  }
  // alarms read from the LEDs; an alarm sensor that is itself reporting a warning / alarm for the same condition replaces the LED-derived text (if it says "no alarm", what the LEDs show still counts)
  const led = [], addL = (sev, k, f) => led.push({ sev, k, f });
  if (bl(ov) && bl(lo)) { if (ov !== lo) addL(2, "overlow", ["over", "low"]); else addL(2, "preripple", ["ripple"]); }
  else if (on(ov) && on(lo)) addL(3, "alarmripple", ["ripple"]);
  else {
    if (on(ov)) addL(3, "alarmover", ["over"]); else if (bl(ov)) addL(2, "preover", ["over"]);
    if (on(lo)) addL(3, "alarmlow", ["low"]); else if (bl(lo)) addL(2, "prelow", ["low"]);
  }
  if (on(te)) addL(3, "alarmtemp", ["hiT"]); else if (bl(te)) addL(2, "pretemp", ["hiT"]);
  led.forEach((x) => { if (!x.f.some(has)) add(x.sev, x.k); });
  Object.keys(A || {}).forEach((id) => { if (A[id] >= 1) add(A[id] >= 2 ? 3 : 2, "al", { id, w: A[id] === 1 }); });
  if (!out.length) { const any = Object.values(L).some(lit); add(any ? 1 : -1, any ? "unknown" : "standby"); }
  return out.sort((x, y) => y.sev - x.sev);
}
const SEVC = { "-1": "var(--dim)", 0: "#35d49a", 1: "#7dd3fc", 2: "#ffd166", 3: "#ff6464" };

const FAM = '"VMP Sans","Alegreya Sans","Myriad Pro","Segoe UI",system-ui,sans-serif';
const CSS = `
:host{display:block;--txt:var(--primary-text-color,#e6e9ee);--dim:var(--secondary-text-color,#8d96a3)}
*{box-sizing:border-box}
ha-card{padding:var(--vmp-card-padding,18px);container:sc/inline-size;overflow:hidden}
.st{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:var(--dim);margin:0 0 8px 2px}.qsum{text-transform:none;letter-spacing:.3px;font-size:11.5px}
.vic2{position:relative;overflow:hidden;border-radius:18px;padding:20px 12px 12px;background:linear-gradient(180deg,#2c74d6,#1f5db6);border:1px solid rgba(255,255,255,.14);color:#fff}
.vtop{position:absolute;left:0;right:0;top:0;height:6px;background:#f28c28}.vh{display:flex;align-items:center;gap:12px}
.vn{flex:1 1 0;min-width:0;font-family:${FAM}}.vn b{display:block;font-size:26px;font-weight:700;letter-spacing:.2px;line-height:1.05}.vs{display:flex;align-items:center;gap:5px;margin-top:6px;font-size:20px;font-weight:700;white-space:nowrap;line-height:1.1}.vs i{font-style:normal}.sp{display:inline-flex;align-items:flex-end;gap:2px}.vb{display:inline-block;width:2.5px;height:1.5em;border-radius:2px;background:currentColor;text-decoration:none}
.vs sup{display:inline-block;writing-mode:vertical-rl;transform:rotate(180deg);font-size:6.3px;font-weight:700;letter-spacing:.8px;line-height:1;text-transform:uppercase;opacity:.92;margin-bottom:2px}.vn small span{white-space:nowrap}.vn small{display:block;margin-top:10px;font-size:12px;line-height:15px;font-weight:500;opacity:.92}
.ledsvg{display:block;flex:0 0 auto;width:min(322px,67%);height:auto;margin-left:auto}.lbg{fill:#0b0c0e;stroke:rgba(0,0,0,.45);stroke-width:2}
.lti{font:700 36px/1 ${FAM};fill:#cdd2d8;letter-spacing:.5px}.ltx{font:500 21px/1 ${FAM};fill:#e9ecef}
.lg{cursor:pointer}.lg .lb{fill:#ece3c8;fill-opacity:.82;stroke:#fff;stroke-opacity:.2}.lg.na{opacity:.4}
.lg .lt{opacity:0}
.lg.on .lt{opacity:1}.lg.bk .lt{animation:lbk var(--bp,1.3s) steps(1,end) infinite}.lg.bi .lt{animation:lbi var(--bp,1.3s) steps(1,end) infinite}
@keyframes lbk{0%{opacity:1}50%{opacity:0}}@keyframes lbi{0%{opacity:0}50%{opacity:1}}
.lrs{margin-top:12px;display:flex;flex-direction:column;gap:8px;padding:9px 11px;border-radius:12px;background:rgba(6,18,40,.38)}.lr{display:flex;gap:10px;align-items:flex-start;padding:2px 4px}.lr i{flex:0 0 auto;width:9px;height:9px;border-radius:50%;margin-top:5px}.lr b{display:block;font-size:13px;font-weight:500;color:#fff}.lr span{display:block;font-size:11.5px;line-height:15px;color:rgba(255,255,255,.72);margin-top:1px}
ha-card.only{cursor:pointer;position:relative;padding:0;background:none;box-shadow:none;border:none;overflow:visible}.only .gear{left:auto;right:12px;top:10px}.only .ledsvg{width:100%;max-width:none;margin:0}
.gear{position:absolute;top:13px;left:9px;z-index:1;display:block;border:0;background:none;padding:0;margin:0;width:18px;height:18px;color:#fff;opacity:.5;cursor:pointer;line-height:0}.gear[hidden]{display:none}.gear:hover,.gear:focus-visible{opacity:1}.gear svg{width:18px;height:18px;fill:currentColor}
@container sc (max-width:430px){.vh{flex-direction:column;align-items:stretch}.ledsvg{width:100%;margin:0}.vic2 .gear{left:auto;right:9px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.lg.bk .lt,.lg.bi .lt{opacity:.55}}
`;

const PSEV = { "-1": "var(--secondary-text-color,#8d96a3)", 0: "#35d49a", 1: "#7dd3fc", 2: "#ffd166", 3: "#ff6464" };   // status dot colours inside dialogs (they live in the document, not in the card)
const dlgEl = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; };
const dlgBtn = (txt, primary) => dlgEl("button", "cursor:pointer;border:0;border-radius:8px;padding:9px 16px;font-size:14px;" + (primary ? "background:var(--primary-color,#03a9f4);color:#fff" : "background:none;color:var(--primary-text-color,#fff)"), txt);

// ------------------------------------------------------------------ card
class VictronMultiplusCard extends HTMLElement {
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement("victron-multiplus-card-editor"); }
  setConfig(cfg) {
    this._raw = cfg; this._cfg = { ...(cfg || {}) }; this._E = { ...DEF, ...normEnt(cfg && cfg.entities) };
    this._bp = Math.round(2 * 1000 * (+this._cfg.led_blink > 0 ? +this._cfg.led_blink : BLINK));   // one blink cycle = 2 x led_blink seconds
    this._sig = ""; this._build();
  }
  _only() { return !!this._cfg && ["leds", "light", "compact"].includes(this._cfg.layout); }   // only the black LED window
  getCardSize() { return this._only() ? 3 : 6; }
  getGridOptions() { return this._only() ? { columns: 6, min_columns: 3 } : { columns: 12, min_columns: 6 }; }
  set hass(h) { this._hass = h; if (this._built) { this._update(); this._gear(); } }
  set preview(v) { this._preview = !!v; this._gear(); }   // true while the dashboard is in edit mode: Home Assistant has its own edit buttons then
  _gear() {   // the settings icon is for administrators only
    const g = this._r && this._r.querySelector("[data-gear]"); if (!g) return;
    g.hidden = !(this._hass && this._hass.user && this._hass.user.is_admin) || !!this._preview; g.title = tr(langOf(this._hass, this._cfg), "set.title");
  }
  // Opens the visual editor of this card. Home Assistant has no public call for it, so the card finds its own place in the dashboard configuration (view, section, card, and inside other cards).
  // Directly on the dashboard: the editor dialog of Home Assistant opens, with the event its own edit button fires ("ll-edit-card").
  // Inside another card (a stack, the energy card) Home Assistant can only open the outer card, so this card opens its own editor in a dialog and writes the result back into the dashboard configuration.
  _openEditor() {
    const lang = langOf(this._hass, this._cfg), note = (m, p) => this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: tr(lang, m, p) }, bubbles: true, composed: true }));
    let n = this, view = null; while (n) { if (n.localName === "hui-view") { view = n; break; } n = n.parentNode || n.host; }
    const lv = view && view.lovelace, v = lv && lv.config && lv.config.views && lv.config.views[view.index]; if (!v) return note("set.nowhere");
    if (lv.mode && lv.mode !== "storage") return note("set.nostorage");
    const raw = this._raw || {}, js = JSON.stringify, vi = view.index,
      // the parent may add keys of its own to the stored configuration (column, grid_options...) or take some away before the card gets it, so the stored card only has to contain what this card received (or have the same type and entities)
      same = (c) => !!c && typeof c === "object" && !!raw.type && (Object.keys(raw).every((k) => js(raw[k]) === js(c[k])) || (c.type === raw.type && js(c.entities || null) === js(raw.entities || null))),
      find = (cards, base) => { for (let i = 0; i < (cards || []).length; i++) { const c = cards[i], p = [...base, i]; if (same(c)) return p; if (c && Array.isArray(c.cards)) { const r = find(c.cards, [...p, "cards"]); if (r) return r; } } return null; };
    let path = find(v.cards, ["views", vi, "cards"]);
    if (!path) (v.sections || []).some((sec, si) => (path = find(sec.cards, ["views", vi, "sections", si, "cards"])));
    if (!path) return note("set.nowhere");
    if ((path[2] === "cards" && path.length === 4) || (path[2] === "sections" && path.length === 6)) return this.dispatchEvent(new CustomEvent("ll-edit-card", { detail: { path }, bubbles: true, composed: true }));
    this._editorDialog(lv, path, path.reduce((o, k) => o[k], lv.config), lang, note);
  }
  // A dialog on top of the dashboard: dimmed backdrop, title, scrolling body and footer buttons. Escape and a click on the backdrop close it. Returns the function that closes it.
  _modal(titleText, body, foot) {
    const ov = dlgEl("div", "position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px");
    const box = dlgEl("div", "background:var(--card-background-color,#1c1c1c);color:var(--primary-text-color,#fff);border-radius:12px;width:min(560px,100%);max-height:90vh;display:flex;flex-direction:column;box-shadow:0 8px 32px rgba(0,0,0,.5);font-family:var(--primary-font-family,Roboto,system-ui,sans-serif)");
    const head = dlgEl("div", "padding:16px 20px;font-size:18px;font-weight:500;border-bottom:1px solid var(--divider-color,#444)", titleText), f = dlgEl("div", "display:flex;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--divider-color,#444)");
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }, close = () => { ov.remove(); document.removeEventListener("keydown", onKey, true); this._dlg = null; this._fillPop = null; };
    f.append(...foot); ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
    box.append(head, body, f); ov.appendChild(box); const ha = document.querySelector("home-assistant"); (ha && ha.shadowRoot || document.body).appendChild(ov); document.addEventListener("keydown", onKey, true); this._dlg = ov; return close;
  }
  _editorDialog(lv, path, stored, lang, note) {
    if (this._dlg) return;
    const t = (k, p) => tr(lang, k, p), clone = (x) => { try { return structuredClone(x); } catch (e) { return JSON.parse(JSON.stringify(x)); } };
    const body = dlgEl("div", "padding:8px 20px;overflow:auto;flex:1"), cancel = dlgBtn(t("set.cancel")), save = dlgBtn(t("set.save"), true), ed = document.createElement("victron-multiplus-card-editor"); let latest = null, head = null;
    ed.addEventListener("config-changed", (e) => {   // the dialog texts (title, buttons) follow the language chosen in the editor
      e.stopPropagation(); latest = e.detail.config; const L = langOf(this._hass, latest); cancel.textContent = tr(L, "set.cancel"); save.textContent = tr(L, "set.save"); if (head) head.textContent = tr(L, "set.title");
    });
    ed.hass = this._hass; ed.setConfig(clone(stored)); body.appendChild(ed);   // the stored configuration, so the keys of the parent (column...) are kept
    const close = this._modal(t("set.title"), body, [cancel, save]); head = this._dlg.firstChild.firstChild;
    cancel.onclick = close;
    save.onclick = async () => {
      if (!latest) return close();
      try { const nc = clone(lv.config); let o = nc; for (let i = 0; i < path.length - 1; i++) o = o[path[i]]; o[path[path.length - 1]] = latest; await lv.saveConfig(nc); close(); note("set.saved"); }
      catch (err) { note("set.saveerr", { e: (err && err.message) || err }); }
    };
  }
  // LED-only layout: a click on the card (not on a LED or its label, those open the sensor) shows the status lines that the full panel has under the LEDs, in a dialog that keeps up with the state.
  _popup() {
    if (this._dlg) return;
    const body = dlgEl("div", "padding:8px 20px 12px;overflow:auto;flex:1"), closeBtn = dlgBtn(tr(langOf(this._hass, this._cfg), "pop.close"), true);
    this._fillPop = () => body.replaceChildren(...(this._status || []).map((x) => {
      const row = dlgEl("div", "display:flex;gap:12px;align-items:flex-start;padding:8px 0"), txt = dlgEl("div");
      txt.append(dlgEl("div", "font-size:15px;font-weight:500", x.t)); if (x.d) txt.append(dlgEl("div", "font-size:13px;line-height:18px;margin-top:2px;color:var(--secondary-text-color,#8d96a3)", x.d));
      row.append(dlgEl("i", "flex:none;width:10px;height:10px;border-radius:50%;margin-top:6px;background:" + PSEV[x.sev]), txt); return row;
    }));
    this._fillPop(); const close = this._modal(this._cfg.title || vicTexts(this._cfg).model, body, [closeBtn]); closeBtn.onclick = close;
  }
  _s(k) { return this._hass && this._E[k] ? this._hass.states[this._E[k]] : undefined; }
  _more(k) { const id = this._E[k]; if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true })); }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = this._only() ? `<style>${CSS}</style><ha-card class="only">${GEAR_BTN}${ledSvg()}</ha-card>` : `<style>${CSS}</style><ha-card>${this._cfg.title ? `<div class="st"><span data-k="title"></span></div>` : ""}<div class="vic2"><i class="vtop"></i><div class="vh">${vicName(this._cfg)}${ledSvg()}</div><div class="lrs" data-k="st"></div></div></ha-card>`;
    this._r = root; this.style.setProperty("--bp", this._bp / 1000 + "s");
    root.addEventListener("click", (e) => { if (e.target.closest("[data-gear]")) { this._openEditor(); return; } const m = e.target.closest("[data-m]"); if (m) this._more(m.dataset.m); else if (this._only()) this._popup(); });
    this._built = true; if (this._hass) this._update(); this._gear();
  }

  _update() {
    const r = this._r, lang = langOf(this._hass, this._cfg), st = (k) => { const s = this._s(k); return s ? s.state : "-"; };
    const sig = lang + "|" + KEYS.map(st).join("|"); if (sig === this._sig) return; this._sig = sig;
    updateLedLabels(r, lang, this._cfg);
    const L = {}; let known = 0;
    LEDS.forEach(([id, key]) => {
      const g = r.querySelector(`[data-led="${id}"]`), v = ledVal(this._s(key)), cls = "lg" + (v === 1 ? " on" : v === 2 ? " bk" : v === 3 ? " bi" : "") + (v < 0 ? " na" : "");
      L[id] = Math.max(0, v); if (v >= 0) known++;
      if (g.getAttribute("class") !== cls) { g.setAttribute("class", cls); if (v >= 2) g.querySelector(".lt").style.animationDelay = `${-(Date.now() % this._bp) / 1000}s`; }   // wall-clock aligned, so every blinking LED (and the inverted ones) keep the same phase
    });
    const ve = this._s("vebusErr"), vErr = ve && /^\d+$/.test(String(ve.state).trim()) ? +ve.state : NaN, A = {}; ALARMS.forEach(([id, key]) => { A[id] = alarmVal(this._s(key)); });
    const items = known ? decodeLeds(L, vErr, A) : [{ sev: -1, k: "nodata" }];
    const txt = (x) => {   // [title, detail] of one item in the current language
      if (x.k === "nodata") return [tr(lang, "nodata"), KEYS.some((k) => this._E[k]) ? "" : tr(lang, "empty")];
      if (x.k === "vebus") { const c = I18N[lang]["vebus.c" + x.p.code] || I18N.en["vebus.c" + x.p.code]; return [tr(lang, "vebus.t", x.p), c ? `${c[0]}. ${c[1]}` : tr(lang, "vebus.unknown")]; }
      if (x.k === "al") { const d = AL_D[x.p.id]; return [tr(lang, x.p.w ? "al.w" : "al.a", { n: tr(lang, "an." + x.p.id) }), tr(lang, d ? d[x.p.w ? 0 : 1] : "ad." + x.p.id)]; }
      return [tr(lang, x.k + ".t"), tr(lang, x.k + ".d")];
    };
    const top = txt(items[0])[0], ti = r.querySelector('[data-k="title"]'), stl = r.querySelector('[data-k="st"]'), tt = r.querySelector('[data-k="tt"]');
    if (ti) ti.textContent = this._cfg.title;
    r.querySelector("svg").setAttribute("aria-label", tr(lang, "aria") + ": " + top); if (tt) tt.textContent = top;
    this._status = items.map((x) => { const [t, d] = txt(x); return { sev: x.sev, t, d }; }); if (this._fillPop) this._fillPop();
    if (stl) stl.innerHTML = items.map((x) => { const [t, d] = txt(x); return `<div class="lr"><i style="background:${SEVC[x.sev]}"></i><div><b>${t}</b>${d ? `<span>${d}</span>` : ""}</div></div>`; }).join("");
  }
}
customElements.define("victron-multiplus-card", VictronMultiplusCard);

// ------------------------------------------------------------------ visual editor
// best-effort auto detection: every word group must appear in the entity id + friendly name; the Victron MQTT integration names the LEDs "Leds Mains", "Leds Bulk", ...
const LEDW = ["leds", "led_", " led"];
const DETECT = {   // word groups (every group must match) + the option an enum sensor must offer (Victron MQTT: LedState has "blinking", alarms have "no_alarm")
  ledMains: { g: [LEDW, ["mains"]], o: "blinking" }, ledBulk: { g: [LEDW, ["bulk"]], o: "blinking" }, ledAbs: { g: [LEDW, ["absorption"]], o: "blinking" }, ledFloat: { g: [LEDW, ["float"]], o: "blinking" },
  ledInv: { g: [LEDW, ["inverter"]], o: "blinking" }, ledOver: { g: [LEDW, ["overload"]], o: "blinking" }, ledLow: { g: [LEDW, ["low_battery", "low battery", "lowbattery"]], o: "blinking" }, ledTemp: { g: [LEDW, ["temperature"]], o: "blinking" },
  vebusErr: { g: [["vebus_error", "vebuserror", "vebus error"]] },
  alGrid: { g: [["alarm"], ["grid_lost", "grid lost"]], o: "no_alarm" }, alDcI: { g: [["alarm"], ["high_dc_current", "high dc current"]], o: "no_alarm" }, alDcV: { g: [["alarm"], ["high_dc_voltage", "high dc voltage"]], o: "no_alarm" },
  alHiT: { g: [["alarm"], ["high_temperature", "high temperature"]], o: "no_alarm" }, alLow: { g: [["alarm"], ["low_battery", "low battery"]], o: "no_alarm" }, alOver: { g: [["alarm"], ["overload"]], o: "no_alarm" },
  alPhase: { g: [["alarm"], ["phase_rotation", "phase rotation"]], o: "no_alarm" }, alRipple: { g: [["alarm"], ["ripple"]], o: "no_alarm" }, alTsens: { g: [["alarm"], ["temperature_sensor", "temperature sensor"]], o: "no_alarm" }, alVsens: { g: [["alarm"], ["voltage_sensor", "voltage sensor"]], o: "no_alarm" },
};
const plain = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const common = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n; };
function detect(states, key, anchor) {   // anchor: an entity already found for this unit, entities of the same device (same id prefix) win ties
  const { g, o } = DETECT[key]; let best = "", bs = -1;
  for (const id of Object.keys(states)) {
    if (!/^(sensor|number|input_number|binary_sensor|select)\./.test(id)) continue;
    const st = states[id], opts = st.attributes && st.attributes.options, text = plain(id + " " + (st.attributes && st.attributes.friendly_name)); let hit = 0;
    if (o && Array.isArray(opts) && !opts.includes(o)) continue;   // an enum sensor of another kind
    if (!g.every((w) => { const n = w.filter((x) => text.includes(x)).length; hit += n; return n > 0; })) continue;
    const sc = hit * 10 + (anchor ? common(id, anchor) / 5 : 0) - id.length / 100; if (sc > bs) { bs = sc; best = id; }
  }
  return best;
}
const EDOC = ":host{display:block}.row{margin:8px 0}.btn{cursor:pointer;background:var(--primary-color,#03a9f4);color:#fff;border:0;border-radius:8px;padding:9px 14px;font-size:13px}.hint{font-size:12px;color:var(--secondary-text-color);margin:8px 0}label{display:block;font-size:12px;color:var(--secondary-text-color);margin-top:8px}input{width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid var(--divider-color,#555);background:var(--card-background-color,#222);color:var(--primary-text-color,#fff);font-size:14px}";
class VictronMultiplusCardEditor extends HTMLElement {
  setConfig(c) {
    const sig = JSON.stringify(c); if (sig === this._sig && this._config) return;   // HA echoes our own change back: keep the DOM (and the focus)
    this._sig = sig; this._config = { ...c }; this._ent = { ...DEF, ...normEnt(c.entities) }; this._render();
  }
  set hass(h) { const first = !this._hass; this._hass = h; if (this._form) { if (!this._form.hass || !this._fh || Date.now() - this._fh > 120000) { this._fh = Date.now(); this._form.hass = h; } } else if (first && !this._rendering) this._render(); }
  _lang() { return langOf(this._hass, this._config); }
  _emit() {
    const out = { ...this._config }, ent = {}; KEYS.forEach((k) => { if (this._ent[k]) ent[NAMES[k]] = this._ent[k]; });
    if (Object.keys(ent).length) out.entities = ent; else delete out.entities;
    Object.keys(out).forEach((k) => { if (out[k] === undefined) delete out[k]; });
    this._sig = JSON.stringify(out); this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: out }, bubbles: true, composed: true }));
  }
  _data() { const c = this._config; return { title: c.title ?? "", language: c.language ?? "auto", translate_led_labels: c.translate_led_labels === true, layout: c.layout ?? "full", led_blink: c.led_blink ?? BLINK, inverter_model: c.inverter_model ?? "MultiPlus-II", inverter_type: c.inverter_type ?? (c.inverter_specs ? "" : DEF_TYPE), ac_voltage: c.ac_voltage ?? 230, inverter_specs: c.inverter_specs ?? "", inverter_note: c.inverter_note ?? "", ...Object.fromEntries(KEYS.map((k) => ["e_" + k, this._ent[k] || ""])) }; }
  _detect() { if (!this._hass) return; let n = 0, anchor = this._hass.states[this._ent.ledMains] ? this._ent.ledMains : ""; KEYS.forEach((k) => { if (!this._hass.states[this._ent[k]]) { const f = detect(this._hass.states, k, anchor); if (f) { this._ent[k] = f; n++; if (!anchor && k.startsWith("led")) anchor = f; } } }); this._emit(); this._render(n); }
  async _render(found) {
    if (!this._config) return; const L = this._lang(), t = (k, p) => tr(L, k, p);
    this._rendering = true; const root = this.shadowRoot || this.attachShadow({ mode: "open" }), tok = (this._tok = (this._tok || 0) + 1);
    const msg = found === undefined ? t("ed.hint") : found ? t("ed.found", { n: found }) : t("ed.none");
    root.innerHTML = `<style>${EDOC}</style><div class="row"><button class="btn" id="det">${t("ed.detect")}</button></div><div class="hint">${msg}</div><div id="form"></div>`;
    root.querySelector("#det").onclick = () => this._detect();
    try { if (!customElements.get("ha-form") && window.loadCardHelpers) { const h = await window.loadCardHelpers(); await h.createCardElement({ type: "entities", entities: [] }); } } catch (e) {}
    if (tok !== this._tok) return; this._rendering = false;
    const slot = root.querySelector("#form"), label = { title: t("ed.title"), language: t("ed.language"), translate_led_labels: t("ed.translate_led_labels"), layout: t("ed.layout"), led_blink: t("ed.blink"), inverter_model: t("ed.model"), inverter_type: t("ed.type"), ac_voltage: t("ed.acv"), inverter_specs: t("ed.specs"), inverter_note: t("ed.note"), ...Object.fromEntries(KEYS.map((k) => ["e_" + k, t("e." + k)])) };
    const apply = (d) => {
      const c = this._config; c.translate_led_labels = d.translate_led_labels === true || d.translate_led_labels === "true" ? true : undefined; c.title = d.title || undefined; c.language = d.language && d.language !== "auto" ? d.language : undefined; c.layout = d.layout === "leds" ? "leds" : undefined; c.led_blink = +d.led_blink > 0 && +d.led_blink !== BLINK ? +d.led_blink : undefined;
      c.inverter_model = d.inverter_model && d.inverter_model !== "MultiPlus-II" ? d.inverter_model : undefined; c.inverter_type = d.inverter_type || undefined; c.ac_voltage = +d.ac_voltage > 0 && +d.ac_voltage !== 230 ? +d.ac_voltage : undefined; c.inverter_specs = d.inverter_specs || undefined; c.inverter_note = d.inverter_note || undefined; KEYS.forEach((k) => { this._ent[k] = d["e_" + k] || ""; });
      this._emit();
      if (this._lang() !== L) this._render();   // the language changed: redraw the editor so the labels follow at once
    };
    if (customElements.get("ha-form")) {
      const form = document.createElement("ha-form"); this._form = form;
      form.schema = [{ name: "title", selector: { text: {} } }, { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: t("ed.auto") }, ...Object.keys(I18N).map((l) => ({ value: l, label: l.toUpperCase() }))] } } },
        { name: "translate_led_labels", selector: { boolean: {} } },
        { name: "layout", selector: { select: { mode: "dropdown", options: [{ value: "full", label: t("ed.l.full") }, { value: "leds", label: t("ed.l.leds") }] } } },
        { name: "led_blink", selector: { number: { min: 0.1, max: 10, step: 0.05, mode: "box", unit_of_measurement: "s" } } }, { name: "inverter_model", selector: { text: {} } }, { name: "inverter_type", selector: { text: {} } }, { name: "ac_voltage", selector: { number: { min: 100, max: 260, step: 1, mode: "box", unit_of_measurement: "V" } } }, { name: "inverter_specs", selector: { text: {} } }, { name: "inverter_note", selector: { text: {} } },
        { type: "expandable", title: t("ed.entities"), expanded: true, schema: KEYS.filter((k) => !ALARMS.some((a) => a[1] === k)).map((k) => ({ name: "e_" + k, selector: { entity: {} } })) },
        { type: "expandable", title: t("ed.alarms"), schema: ALARMS.map((a) => ({ name: "e_" + a[1], selector: { entity: {} } })) }];
      form.data = this._data(); form.hass = this._hass; this._fh = Date.now(); form.computeLabel = (sc) => label[sc.name] || sc.name;
      form.addEventListener("value-changed", (e) => { e.stopPropagation(); form.data = e.detail.value; apply(e.detail.value); });
      slot.appendChild(form);
    } else {   // fallback without ha-form: plain inputs with suggestions
      this._form = null; const ids = this._hass ? Object.keys(this._hass.states).filter((x) => /^(sensor|number|input_number|binary_sensor|select)\./.test(x)).sort() : [], d = this._data();
      slot.innerHTML = `<datalist id="dl">${ids.map((x) => `<option value="${x}">`).join("")}</datalist>` + Object.keys(label).map((k) => `<label>${label[k]}</label><input data-f="${k}" ${k.startsWith("e_") ? 'list="dl"' : ""}>`).join("");
      slot.querySelectorAll("[data-f]").forEach((i) => { i.value = d[i.dataset.f]; i.onchange = () => { const nd = this._data(); nd[i.dataset.f] = i.value.trim(); apply(nd); }; });
    }
  }
}
customElements.define("victron-multiplus-card-editor", VictronMultiplusCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({ type: "victron-multiplus-card", name: "Victron MultiPlus", description: "Front panel of a Victron MultiPlus-II with its LEDs, VE.Bus error code and a plain-language status", preview: false });
console.info(`%c VICTRON-MULTIPLUS %c v${VERSION} `, "background:#2c74d6;color:#fff", "background:#111;color:#2c74d6");

/* Alegreya Sans (Juan Pablo del Peral / Huerta Tipográfica, SIL Open Font License 1.1) subset: latin + ă ș ț, weights 500 / 700; its default figures are old-style, like the print on the Victron unit.
 * Used for the printed text of the Victron panel. Loaded with the FontFace API into document.fonts because @font-face does not work inside a shadow root. */
(() => {
  try {
    if (!window.FontFace || !document.fonts || window.__vmpFont) return; window.__vmpFont = 1;
    const L = "U+0020-007E,U+00A0,U+00B7,U+00C2,U+00CE,U+00E2,U+00EE,U+2013-2014,U+2018-201E,U+2022,U+2026", X = "U+0102-0103,U+0218-021B";
    [["500", L, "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"], ["700", L, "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"], ["500", X, "d09GMgABAAAAAATYAA4AAAAACKwAAASHAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGigbIBwwBmAASBEICocchXoBNgIkAzwLIgAEIAWDfgcgG/UGUZRQTgbFz4RMZXBjWYkwIzJmUWs1L9SWjZJFVguu/ej0fQn+nx9z577/JoaYR5VkdZm8GvHQxCJpnTWSWMTT/s/nWS+tk9Yj/BGdgZyu7ONA3mJ1gkg8/cX2/TmF+3w3J6dx00wacBRFFGkQaq9iACcupz+WTVyj0gAjTnBO7DpPw6JsTE4skDnosWH7fPFjmgXq+d7o+ynFGDnj3qabyX0ZAnkAICZHSMcKZHUxgO1HLAkcDogFAKRNsUe3Tu2+sqkGDB6FVB0YGEC2+yjoG5iwt2UAdh8FurKOGpFJnXn8kFsXhAyIZp0BxXkTXpZ5AAH0G5uAPhxgIIAmdAJNGKYBSU4swTpjhIa1xctJ0u6c5rKS8qdXqxZAHQD6ADnwAZoARcA0AMBa2soFSrTkCgTTRmCBW+qK+CIhnsYAeSc8n8jMwjNS36SSareU+K4FOBs1qVBAuRzfpfRO1+xVELvvYhvnoqeUSmyjSkVUk2m6JJ6uzpMa6fwXChOkHB4ldluooxuu1/p08IXItDQ93WRjH75L7quRpiIyrpwAgd7tKekvoki1OXxXB+z06pwc/C6Y1sCbQL/S5d01NbQj8cRHHU24ji1h6Wm4hgmBpauThDrCyTM3ibwLAWVjB+LsrIl5Q0IOSWuNeWyjNdbtkXfmDWBAnJz8a0zrEp5VggjdjO20VTT9FGFs+dONKw33ZFuwKyxKMMjdEWMoyv32fdM2dDpqanLmUWawlUOoo6tnWplzsG2u+hFe6WhwhrG5q9LcvO9RZJClfYijq0dqsWMgPFrBjGtmujPKGJMVzAFGvbuMWcGO6wGKhCAfCbOUWSyWzolwl23HB6WP0wLYZqGhEB/mm1mgftaYaRZmYhxisIHihaf75EQbSz+rGWB6DrG0WODLt/EThpydDRw0tfdeLOAbmZlbBMdZeISFGxDktYkwPX1UpKW95nKBvom5X2ZcPOCxQcfOVz65v86XHgFDAW7RflGZRtuxog3uURsZv/0OgrltLCzA0yMoYOyy8ATX1JR7QggusVYhBWEPWZq2ei0cdTZ4r/sX7uzsHOr0/4Dwtr6JCb9bKDQwAAMptflwZgAdBDXZAwxgSnAJZrOFnMa4Cx6NEfl914CJD8jB1pDKvNKt7aSx0sPYxHD/dW236axUzL2mSkvmDgYsyR/Hu3K+cPknnQpvgErj/gRQmeh8/o////ET5wApBkAIr6oc/iWiS10QLq6xDzsRk8ujEfaDRlZpmF1Bl4mg5gCqZ439EIE6WdhKmA4Rr2BqFp2WDFAGwZAxU4ap8WkEy4FKB42EzSzfJ2kk64So12ClJpXKVaAgzhw5cYGQKpRCgtQoVa6JdlypEJKiUJ1mSKIm9aqUKkYxlMpQKtRrgiKWpzdRGjTz5sBBuUqaLFPEXrF6tRzETaWaUApRKjWo97W6UJlKxQo5hMHtGrcKOjlOqRKVZGolo78tU6NQE2f2HDly5SMSCUF8Dvq7qx2Q5rm0d6V6dVCJoMuzZQr/JFlvaJXqUP2xjBN77qzcMnTsLt5YAw=="], ["700", X, "d09GMgABAAAAAATUAA4AAAAACMAAAASBAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGigbIBwwBmAASBEICocohX8BNgIkAzwLIgAEIAWEBgcgGwIHUZRPTpji54ENrlFWN6miCAkbaTy3kV7kRPPXt9+zvgieaoz9273DXat4JmtiiFZpJBKV6QxZusk3adzw72mvUFJ6mdMOUjowSwZlAroDiM/d1/H8v7f7/klxGHQ8GCVpglFEmYbQloBALBPX1EXZFy0LhzzxbpCfVVhh8sR23onJFTgdTmcDs9kurPdrCxHzwskvb/oyBPgDAKH8CGhXAb7iJZK1MxkHXBbgHAAgfr5C5n3ys6e1Hhgvqr0RGBNYJtuK1gse0Kc6gL4lSA7MiTLAW6k/P1P3jiCcpDTOJLtql3ZRAgEByKe7IJk3UGBAOEOGtFUOPEcJjdE45yCl0RQBCM+8rDfLlyd/tSDYIC4EY/dk4Ae+gDRgHKAcAOh05JUSgEKe5gwwyyw0QSatWCgWQYQ3gXviUDGckwflZP/Nxh3OvICs53Dfcvv5DZ4987USpOr8c3j2IW3kQeKdF7cy8vKlXx1OpBIhMg/ClaTgJ+6Hr9qE5U8rlQLf5bvjQiL0CLO9PU0gaSOQ9Vmgkjj7Es5Ztgq7/WYjyJ8WXL7nDmTdhdMVx29f/hC7G7OXe6byzJ0rDeGvIQr8VuwLGklA0wXTyEgFayCED+/2K9qU83thFwGvv381emgDPwOeJYcrH2qQWXU2oOgQwvH2gFfffry7OhizirLgAXojnSnOm3w9tlmtSTCPhLNpoHE2HVG0B6gwnRH9rzckWKtjzZ5xPgEheQ2+WHExKh342Vrk4OgKGZGEvWSMySPOO1D+QJ1PHPjVzSnvZqHMFNbdafZFZi7ay7Jyy2+DXxOx4VJWMRyskKwTQHMr4bh/Y0/aSzjy2ASQYYn0RoNW6U1RkTaxuv3LA8k9lN4r0mbui0x7TuO8n2YB+lcnJNS/K0uV6lNShWVoKCzWGUVjs8xhWLJBWHXzd5/RoHsjk9ccCY1Do6hMHKgpZDc/1RQ3KehkZoK94fFsLCSl22mKXtflz8K6WB+RXj1wWfArOSY8FIt7wZdec3JwcDomBc7x7qhvUmUGl+duc4PX9Q40KU3xC/RP9qP/kd1OcbB3vSNTDVIJ8BKUH84jrJE2AjMHIHrg1/FeSEDO9D4Dn6/34+WbAbkv4A3dTAU244c80n1BS/Pfuitx/pdbeiHCfOXyGn/eFNMoaEDjedAkr8VBoX+9OeYV4DbspIbQ3LjNz9YE1b6yaRivgQAE5h7XsD9CcWFlEJ4c6Bja4So9vyQh/wUhdyQimyLgUfgS+Dx1HR9CQLAZHEtYBXrbX/dZDLL4AFcQCEWsK6Hy9ig0qn0RWulJF3poDba6p9TsadOkWY9WNapUa4coVaxEmfjGVasQsEU9qkorke5BQYyNb9QGMaxVk1oVyna0a9GhXbUmrZA2e/e4ds3aBCtSZEmNte9Qyt2cJg08wsQKrdpR2tnbrKn23ZRKNcpQPI4hu+VqOvS3ozWpV85boWLFytXphkMkq0srxODG2XegAL2Eil9XrtGkEVKoTW7BW4nqR91082s0aq/uBi+FKuUcY2VweW6eGQAA"]].forEach(([w, r, d]) => { const f = new FontFace("VMP Sans", `url(data:font/woff2;base64,${d})`, { weight: w, unicodeRange: r }); f.load().then(() => document.fonts.add(f)).catch(() => {}); });
  } catch (e) {}
})();
})();
