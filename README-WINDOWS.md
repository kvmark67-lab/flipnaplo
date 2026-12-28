# Flipnapló Windows 10-en

Ez a mappa a teljes Flipnapló: **ugyanazok a funkciók és ugyanaz a kinézet**, mint a böngészős változatban. A `runtime` mappában hivatalos, hordozható Node.js van, ezért a célgépen **nem kell semmit telepíteni**.

A napló **szerveroldali adatbázisban** él: a szerver a pendrive-on lévő `data\flipnaplo.json` fájlba ment, ezért az adat nem a böngészőben van, hanem a pendrive-on — és minden gépről ugyanaz a napló látszik.

## Indítás

1. Dugd be a pendrive-ot.
2. Nyisd meg a `szerver` mappát.
3. Dupla kattintás: **`Start-Flipnaplo.bat`**.

A fekete ablak a helyi szerver: kiírja a címet, és automatikusan megnyitja a böngészőt. **Ne zárd be, amíg használod.** Leállítás: `Ctrl+C`, vagy az ablak bezárása.

Ha a szerver már fut, a program nem indít újat, csak megnyitja a böngészőt.

A szerverablakban látszik a cím, amin **másik gépről** is elérhető, például:

```
Flipnaplo fut.
  Ezen a gepen:   http://127.0.0.1:4173/
  Masik geprol:  http://192.168.1.42:4173/
  Adatbazis:      F:\szerver\data\flipnaplo.json
```

Ugyanez a cím a **Beállítások → Hol vannak az adatok?** kártyán is ott van.

## Elérés másik gépről

1. A két gép legyen ugyanazon a Wi-Fi-n vagy kábelen.
2. A szerver fusson a pendrive-os gépen.
3. A másik gépen nyisd meg a szerverablakban kiírt `http://192.168.x.x:4173/` címet.

Ha nem nyílik meg, a Windows tűzfal blokkolja a portot. Ilyenkor egyszer futtasd a **`Tuzfal-engedelyezes.bat`** fájlt (UAC engedélyt kér), ami engedélyezi a 4173–4182 portokat a privát hálózaton.

> A napló jelszó nélkül érhető el a helyi hálózaton, ezért csak otthoni, megbízható hálózaton használd a LAN-elérést. Ha erre nincs szükség, a `Start-Flipnaplo.bat`-ban vedd ki a `rem` szót a `set "HOST=127.0.0.1"` sor elől: akkor csak azon a gépen érhető el.

## Hol vannak az adatok?

| Fájl | Mit tartalmaz |
| --- | --- |
| `data\flipnaplo.json` | A teljes napló: tételek + beállítások |
| `data\backups\flipnaplo-*.json` | Automatikus biztonsági másolatok (legfeljebb 25, percenként legfeljebb egy) |
| `data\flipnaplo-serult-*.json` | Ha az adatbázis sérülten olvasható, a szerver ezt félreteszi, és üres naplóval indul |

Az írás atomikus: előbb `.flipnaplo.tmp`, utána csere, így áramszünet vagy pendrive kihúzása esetén sem lesz félkész adatbázis.

A `data` mappa a pendrive-on van, tehát **az adat viszed magaddal**. A `data` mappát nyugodtan másold el biztonsági mentésként; a JSON export/import továbbra is működik (Beállítások → Adatok).

Fontos: a szerveroldali adatbázis miatt **a port és a cím már nem számít** — ha a 4173-as port foglalt, a szerver automatikusan a következő szabad portra lép (4174, 4175, … 4182), és a böngészőt is arra nyitja meg.

## Követelmények

- 64 bites Windows 10 vagy 11 (a legtöbb mai PC ilyen).
- Körülbelül 100 MB szabad hely a pendrive-on (a Node runtime miatt), plusz hely az adatoknak.
- Modern böngésző (Edge, Chrome, Firefox).
- Internet nem kell a futtatáshoz.

Node.js, Python vagy bármilyen telepítés **nem szükséges**.

## Ha nem indul

**SmartScreen / „Windows protected your PC”**
Jobb klikk a `Start-Flipnaplo.bat` vagy a `runtime\node.exe` fájlra → Tulajdonságok → alul a **Feloldás / Unblock** bejelölése → OK. Parancssorból:

```powershell
Unblock-File "F:\szerver\runtime\node.exe"
```

(A `node.exe` hivatalos Node.js bináris, érvényes digitális aláírással.)

**Nem nyílik meg a böngésző**
A szerverablakban látszik a pontos cím; nyisd meg kézzel. Ha ott sem válaszol, a szerver nem indult el — a hibaüzenet az ablakban marad.

**Nem találja a runtime-ot**
Ellenőrizd, hogy létezik: `F:\szerver\runtime\node.exe`. Ha hiányzik, másold újra a teljes `szerver` mappát.

**A port foglalt**
Nem gond: a szerver 4173-tól felfelé keres szabad portot, és a kiírt címet nyitja meg. Ha mind a tíz foglalt, zárj be egy programot, vagy indítsd máshol:

```bat
set PORT=5000
runtime\node.exe serve.mjs
```

**32 bites Windows**
Ez a csomag 64 bites. 32 bites Windows 10-en külön 32 bites Node runtime kellene; jelezd, és elkészítem.

**Vírusirtó figyelmeztet**
A `runtime\node.exe` a nodejs.org hivatalos binárisa. Engedélyezd, ha a vírusirtó mégis karanténba tenné.

## Frissítés

Írd felül a pendrive-on a `szerver` mappa programfájljait az új verzióval, de a **`data` mappát ne töröld** — abban van a napló. A `runtime` mappa is maradhat.

## Raspberry Pi

A Pi-s fájlok (`README-PI.md`, `start-pi.sh`, `install-pi.sh`) is a mappában maradtak, de Windows 10-en nincs rájuk szükség. A Pi-változat ugyanezt a `serve.mjs`-t használja, tehát ott is szerveroldali adatbázisba ment.

## Technikai részletek

- Szerver: `serve.mjs`, alapból a `0.0.0.0:4173` címen (LAN + helyi), `Cache-Control: no-store` fejléccel.
- Indító: `Start-Flipnaplo.bat` + `check.mjs` (felismeri a már futó példányt és annak portját).
- Tűzfal: `Tuzfal-engedelyezes.bat` (opcionális, adminisztrátori jóváhagyással).
- Adatbázis: `data\flipnaplo.json`, atomikus írás, automatikus másolatok.
- API: `GET /api/state`, `PUT /api/state`, `POST /api/items`, `DELETE /api/items?id=…`, `PUT /api/settings`, `GET /api/info`, `GET /api/health`.
- Runtime: Node.js **v24.22.3** Windows x64, a `runtime` mappában; verzió és SHA-256 a `runtime\VERSION.txt`-ben.
- Nincs npm, nincs build, nincs külső CDN; az app teljesen offline működik.
