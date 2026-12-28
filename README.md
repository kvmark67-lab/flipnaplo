# Flipnapló

Nyílt forrású (MIT licenc, lásd `LICENSE`), Windows-asztali program Hardverapró-s eladások naplózásához és profitkövetéséhez. Külső függőség nélkül: a profit-, árrés- és szállítási számítások, valamint a chartok saját kóddal futnak. Az adatokat a saját, beépített szerver menti egy JSON-adatbázisba (`data/flipnaplo.json`), így a napló nem a böngészőben van, hanem a fájlban — ugyanazt látja minden böngésző és minden gép a hálózaton.

## Windows 10 – plug and play

A `szerver` mappában dupla kattintás a **`Start-Flipnaplo.bat`** fájlra. A `runtime` mappa hordozható Node.js-t tartalmaz, ezért a célgépen nem kell semmit telepíteni. A böngésző a <http://127.0.0.1:4173> címen nyílik meg; a fekete ablakot használat közben ne zárd be. A napló a pendrive-on lévő `data/flipnaplo.json` fájlba ment, és a szerverablakban kiírt címen (pl. `http://192.168.1.42:4173`) másik gépről is elérhető. Részletek: `README-WINDOWS.md`.

## Windows asztali program (exe)

A `desktop/main.js` egy önálló asztali változat: saját ablakban indul, nem kell szervert indítani, és az adatot az `%APPDATA%\Flipnaplo` mappába menti (`flipnaplo.json`, `backups/`, `flipnaplo.log`). A felület, az API és az adatmodell ugyanaz, mint a szerveres változatban: a közös kód a `lib/app-server.mjs`-ben van. A HTML/CSS/JS fájlok az exe-be vannak csomagolva, ezért egy fájl az egész program.

Fordítás (Bun kell hozzá, a projekt nem használ npm-függőséget). A licenctitkot a `FLIPNAPLO_LICENSE_SECRET` környezeti változóból fordításkor kell megadni:

```bash
export FLIPNAPLO_LICENSE_SECRET='sajat-titkod'
bun build desktop/main.js --compile --outfile Flipnaplo.exe \
  --target=bun-windows-x64 --windows-hide-console \
  --define "process.env.FLIPNAPLO_LICENSE_SECRET=\"$FLIPNAPLO_LICENSE_SECRET\""
```

Hasznos környezeti változók az asztali változathoz (teszthez):

- `FLIPNAPLO_NO_WINDOW=1`: nem nyit ablakot, csak a szervert indítja (a port a `port.txt` fájlban).
- `FLIPNAPLO_DATA=<mappa>`: másik adatmappa (alapból `%APPDATA%\Flipnaplo`).
- `FLIPNAPLO_IDLE_MS=<ezredmásodperc>`: ennyi tétlenség után áll le (alapból 15 perc).

## Licenc és próbaidő

Az exe az első indítás után 14 napig teljes értékűen megy (`trial.json` az adatmappában). A próbaidő után a program csak az aktiváló oldalt mutatja, amíg nincs érvényes kulcs. A kulcsot a program az `%APPDATA%\Flipnaplo\license.txt` fájlba menti, egyszer kell megadni.

A kulcs formátuma: `FLIP-XXXXX-XXXXX-XXXXX`. Az első 5 karakter a sorszám, a maradék 10 a HMAC-SHA256 aláírás. A program offline ellenőrzi, szerver nélkül (`lib/license.mjs`).

Új kulcsok készítése ugyanazzal a titokkal (a sorszámot írd fel, hogy tudd, melyik kulcs hova ment):

```bash
FLIPNAPLO_LICENSE_SECRET='sajat-titkod' bun desktop/keygen.mjs 5 1
```

Az első szám a darabszám, a második a kezdő sorszám. A titok nincs a forrásban: fordításkor kerül az exe-be, a kulcsgenerátor pedig a környezeti változóból olvassa. Ha nincs titok, a kulcsok érvénytelenek, és a program csak a próbaidővel megy.

Korlátok, amit tudni kell: a kulcs géptől független, ezért egy kulcs több gépen is működik, és nincs visszavonás. A próbaidőt a `trial.json` törlésével újra lehet indítani. Ez 500 Ft-nál elfogadható: a cél az, hogy a komoly vevő fizessen, ne a feltörés elleni védelem.

## Letöltő oldal

A `letoltes/index.html` egy önálló, függőség nélküli oldal: leírás, rendszerkövetelmény, letöltés gomb (`Flipnaplo.exe`) és az aktiválás leírása. Feltöltéskor az oldal és az exe kerüljön egymás mellé: a gomb a mellett lévő `Flipnaplo.exe` fájlra mutat. GitHub Release esetén írd át a gomb `href`-jét erre:

```
https://github.com/<felhasznalo>/<repo>/releases/latest/download/Flipnaplo.exe
```

## Fejlesztői indítás

```bash
node serve.mjs
```

Majd nyisd meg: <http://127.0.0.1:4173>

- Alapból a `0.0.0.0` címen figyel, tehát a helyi hálózatról is elérhető. Csak helyi gépnek: `HOST=127.0.0.1 node serve.mjs`.
- A felületen a **Beállítások → Adatok** kártyán van az „Elérés otthoni hálózatról” kapcsoló. Kikapcsolva a más gépekről jövő kéréseket a szerver 403-mal elutasítja, és az „Hol vannak az adatok?” kártyán nem jelenik meg hálózati cím. Az állapot a `lan.json` fájlba mentődik az adatmappába. Az asztali programban a kapcsoló alapból ki van kapcsolva.
- Más port: `PORT=8080 node serve.mjs`. Ha a port foglalt, a szerver 4173-tól felfelé keres szabadot (`PORT_TRIES`).
- Az adatbázis helye: `data/flipnaplo.json`; a biztonsági másolatoké: `data/backups/`. A mappa automatikusan létrejön.
- Böngésző automatikus megnyitása: Windowson alapból be, máshol `FLIPNAPLO_OPEN_BROWSER=1`; kikapcsolás: `FLIPNAPLO_NO_BROWSER=1`.

Az `index.html` közvetlen megnyitása is működik, de akkor nincs szerver: az app ilyenkor a böngésző helyi mentését (localStorage) használja tartalékként, és a felületen "Helyi másolat" állapot látszik.

## Funkciók

- **Tételek teljes életciklusa**: készleten → hirdetve → foglalva → eladva → feladva → átadva, visszaküldéssel.
- **Profit és árrés**: beszerzési ár, eladási ár, Hardverapró jutalék, egyéb költség, szállítási költség, csomagolás és a vevő által fizetett szállítás alapján. Az űrlap élőben mutatja a profitot, az árrést, a ROI-t, a nullszaldós árat és a 20%-os haszonhoz ajánlott árat.
- **Vevő és szállítás**: név, telefon, e-mail, irányítószám, város, cím, szállítási mód, tracking szám; a cím és a tracking egy kattintással másolható.
- **Csomagkövető tábla**: foglalt, feladásra váró, úton lévő és átadott csomagok, állapotléptetéssel.
- **Chartok**: havi bevétel + profit, havi eladott darabszám, kategória szerinti profitmegoszlás, 6/12/24 hónapos időszak.
- **Vezérlőpult**: összbevétel, nettó profit, eladott tételek, készletérték, havi profitcél gyűrűvel, átlagos eladási idő, legjobb hónap, legjobb flip.
- **Figyelmeztetések**: 30 napja hirdetett, álló készlet; úton lévő és foglalt csomagok.
- **Keresés, szűrés, rendezés**: állapot, kategória, szabad szöveg, haszon/ROI/legutóbbi.
- **Mentés és költöztetés**: JSON biztonsági mentés/visszatöltés, CSV export Excelhez, demó adatok.
- **Billentyűparancsok**: `N` új tétel, `/` keresés, `Esc` bezárás.

## Adatkezelés

- Minden mentés a szerveren, a `data/flipnaplo.json` fájlban landol (atomikus írás: tmp-fájl + csere).
- Írás előtt automatikus biztonsági másolat készül a `data/backups/` mappába (legfeljebb 25, percenként egy).
- Ha az adatbázis sérülten olvasható, a szerver `data/flipnaplo-serult-<időpont>.json` néven félreteszi, és üres naplóval indul — nem crashel.
- Több gép/böngésző ugyanazt az adatbázist használja; a nyitott oldalak 5 másodpercenként ellenőrzik a változást, és frissülnek.
- A böngésző localStorage-a csak gyorsítótár/tartalék; ha a szerver elérhető, mindig az adatbázis az igazság forrása. A szerverre költözéskor a böngészőben maradt korábbi napló automatikusan felkerül, ha az adatbázis még üres.
- A JSON export továbbra is működik (beállításokkal együtt); importnál az azonos ID-jű tételek frissülnek, a többiek hozzáadódnak.
- A **Beállítások → Minden tétel törlése** csak a tételeket törli, a beállításokat nem.

## Szerkezet

```
index.html              váz, sidebar, fejléc
assets/styles.css       teljes megjelenés
assets/store.js         adatmodell, számítások, szerver-szinkron, import/export, demó adatok
assets/charts.js        SVG chartok (oszlop+profitvonal, darabszám, donut, gyűrű, sparkline)
assets/app.js           nézetek, űrlap, események, élő kalkuláció
serve.mjs               szerver: statikus fájlok + adatbázis API
data/flipnaplo.json     az adatbázis (automatikusan létrejön)
data/backups/           automatikus biztonsági másolatok
check.mjs               felismeri a már futó szervert és annak portját
Start-Flipnaplo.bat     Windows indító (dupla kattintás)
Tuzfal-engedelyezes.bat opcionális: LAN-port engedélyezése a tűzfalban
runtime/                hordozható Node.js 24 LTS (Windows x64)
README-WINDOWS.md       Windows 10-es útmutató
```

Nincs build lépés és nincs npm-függőség. A Windows-os változat ugyanazokat az `index.html` és `assets/` fájlokat használja, változatlan kinézettel és funkciókkal.

### API

| Végpont | Mit csinál |
| --- | --- |
| `GET /api/state` | Teljes napló (`rev`, `settings`, `items`) |
| `PUT /api/state` | Teljes napló cseréje (import, törlés, demó) |
| `POST /api/items` | Egy tétel beszúrása/frissítése (`{ item }`, vagy `{ items: [...] }`) |
| `DELETE /api/items?id=…` | Egy tétel törlése (`?all=1`: minden tétel) |
| `PUT /api/settings` | Beállítások mentése |
| `GET /api/info` | Port, LAN-címek, adatbázisfájl helye, hálózati kapcsoló állapota (`lan`) |
| `POST /api/lan` | Hálózati elérés be/ki: `{"on": true}` vagy `{"on": false}` |
| `GET /api/health` | Állapotellenőrzés (ezt használja `check.mjs`) |

## Raspberry Pi (opcionális)

A projekt Raspberry Pi 3-on is fut, 0–24 üzemben. A pendrive-on a `README-PI.md` írja le a telepítést: `sudo bash install-pi.sh` átmásolja `/opt/flipnaplo` alá, és systemd szolgáltatásként bootkor indítja. A szolgáltatás Python 3-at használ, így nem kell Node.js-t telepíteni a Pi-re. Az USB a telepítés után kihúzható.
