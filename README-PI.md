# Flipnapló Raspberry Pi-n

> Windows 10-en nem kell ezt használni: ott a `Start-Flipnaplo.bat` a belépő. Ez az útmutató a Pi-s változathoz szól.

Ez a mappa a teljes Flipnapló: nincs build, nincs npm, nincs szükség internetre a futtatáshoz. A Pi-n kétféleképpen használhatod.

## A) Azonnal, telepítés nélkül

Dugd be az USB-t, és nyisd meg a `szerver/index.html` fájlt a Pi böngészőjében. Ilyenkor nincs szerver, az adatok abban a böngészőben maradnak.

Hálózatról is elérhetővé tehető ideiglenesen, amíg az USB be van dugva:

```bash
cd /media/pi
ls
cd <az-USB-neve>/szerver
bash start-pi.sh
```

Majd a kiírt címen (`http://<pi-ip>:4173`) nyisd meg. Leállítás: `Ctrl+C`.

## B) Állandó szerver, 0–24 (ajánlott)

Egyszeri telepítés. Utána a Flipnapló a Pi minden indításakor magától elindul, és az USB-t ki is húzhatod.

Az USB-n a projekt mappája `szerver`; a telepítő ettől függetlenül a `/opt/flipnaplo` mappába másolja az appot.

### 1. Másold fel a fájlokat

Asztali Raspberry Pi OS általában automatikusan csatolja az USB-t:

```bash
cd /media/pi
ls
cd <az-USB-neve>/szerver
```

Ha Lite/headless rendszeren nem jelenik meg:

```bash
lsblk
sudo mkdir -p /mnt/usb
sudo mount /dev/sda1 /mnt/usb
cd /mnt/usb/szerver
```

A pendrive NTFS-es. A Raspberry Pi OS általában olvassa; ha mégsem jelenik meg, telepítsd az NTFS támogatást:

```bash
sudo apt install ntfs-3g
```

A szkripteket mindig `bash`-sal indítsd, mert a cserélhető meghajtón nem megbízható a futtatható bit.

### 2. Telepítés

```bash
sudo bash install-pi.sh
```

A telepítő:

- Python 3-at használ (a Raspberry Pi OS része, nem kell Node.js),
- átmásolja az appot a `/opt/flipnaplo` mappába,
- létrehoz egy `flipnaplo` systemd szolgáltatást, ami bootkor indul,
- elindítja a `4173`-as porton.

Más porton:

```bash
PORT=8080 sudo -E bash install-pi.sh
```

### 3. Megnyitás

```bash
hostname -I
```

Az első IP-cím lesz a szerver címe:

```
http://192.168.x.x:4173
```

Asztali Pi OS-en gyakran ez is működik:

```
http://raspberrypi.local:4173
```

## Fontos: hol vannak az adatok?

A napló a **böngésző localStorage-ában** van, nem az USB-n és nem a Pi lemezén. Ezért:

- a telefon és a PC külön-külön saját naplót lát;
- ha a böngésző adatait törlöd, a napló elvész;
- rendszeresen készíts **JSON biztonsági mentést** a bal oldali menüből.

A cím legyen állandó! Ha a Pi IP-je változik, a böngésző új címként kezeli, és nem találja a korábbi adatokat. Állíts be fix DHCP-lekötést a routerben, vagy használd a `.local` nevet.

Valódi, többeszközös közös adathoz backend + adatbázis + bejelentkezés kellene; ez a statikus változat ezt nem tudja.

## Frissítés

Ha új verzió van a pendrive-on:

```bash
cd /media/pi/<az-USB-neve>/szerver
sudo bash install-pi.sh
```

A telepítő leállítja, frissíti és újraindítja a szolgáltatást. A böngészőben lévő adatok megmaradnak.

## Kezelés

```bash
sudo systemctl status flipnaplo
sudo systemctl restart flipnaplo
sudo systemctl stop flipnaplo
sudo journalctl -u flipnaplo -f
```

Eltávolítás:

```bash
sudo bash uninstall-pi.sh
# vagy a fájlok megtartásával:
sudo bash uninstall-pi.sh --keep-files
```

## Hálózat és biztonság

- A Pi 3-nak csak 2,4 GHz-es Wi-Fi-je van; 0–24 üzemhez az Ethernet a stabilabb.
- Az appnak nincs bejelentkezése, ezért **ne tedd ki közvetlenül az internetre** és ne portforwardolj.
- Kívülről Tailscale-lel érdemes elérni; az stabil HTTPS címet is ad.
- Ha be van kapcsolva a tűzfal: `sudo ufw allow 4173/tcp`.
- A Pi saját Chromiumját nem érdemes futtatni rajta; telefonon/PC-n nyisd meg.

## Hibaelhárítás

**„A port már foglalt”** – válassz másikat: `PORT=8080 sudo -E bash install-pi.sh`.

**Nem indul a szolgáltatás** – nézd meg a naplót:

```bash
sudo journalctl -u flipnaplo -n 50 --no-pager
```

**Nem látom az USB-t** – `lsblk`, majd ha kell: `sudo apt install ntfs-3g`, és kézi mount a fenti módon.

**Nem találom a Python 3-at** – `sudo apt install python3`.

**Ez bootoló USB?** Nem. Ez a projektet tartalmazó adathordozó, nem operációs rendszer. A Pi a saját SD-kártyájáról indul, és innen telepíti az appot.
