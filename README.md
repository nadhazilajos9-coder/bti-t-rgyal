# BTI Tárgyaló

Készíts egy új, önálló, magyar nyelvű webalkalmazást "BTI Tárgyaló" néven. Ez egy tárgyalóterem-foglaló rendszer a Semmelweis Egyetem Biztonságtechnikai Igazgatósága (BTI) számára. A korábbi Szerszám Foglaló alkalmazás letisztult arculatát és használhatóságát vedd mintának, de NE másold át annak adatbázisát, adatait, felhasználóit vagy foglalásait; ez teljesen különálló projekt és adatbázis legyen.

Alapértelmezett első verzió: egyetlen tárgyalóterem ("BTI Tárgyaló"). Ne találj ki dolgozóneveket, email címeket, meglévő foglalásokat vagy egyéb szervezeti adatokat.

Funkciók:
1. Bejelentkezés és felhasználói jogosultságok. Első admin e-mail: nadhazi.lajos@semmelweis.hu, admin szerepkör csak hitelesített, szerveroldali jogosultság-ellenőrzéssel. Más új felhasználó alapértelmezetten jóváhagyásra várjon; admin tudja jóváhagyni/letiltani.
2. Főoldal: napi és heti naptárnézet, szabad/foglalt idősávok jól láthatóan, mai napra ugrás, dátumválasztás.
3. Foglalás létrehozása: dátum, kezdési és befejezési idő, megbeszélés/téma címe, szervező neve, résztvevők létszáma, opcionális megjegyzés. A foglalás legyen azonnal látható a naptárban.
4. Ütközésvédelem: ugyanarra az időszakra ne lehessen két foglalást létrehozni; ezt adatbázis-szinten is biztosítsd, ne csak a felületen.
5. Saját foglalások listája, részletek, módosítás és lemondás. Más felhasználó foglalását csak admin módosíthassa/törölhesse. A lemondott foglalás ne blokkolja az idősávot.
6. Admin felület: felhasználók jóváhagyása, foglalások áttekintése és kezelése, tárgyaló alapadatainak és foglalható időszakainak beállítása.
7. Mobilon is jól használható, reszponzív, magyar dátum- és időformátum, Europe/Budapest időzóna.
8. Üres állapotok, hibajelzések és sikeres műveletek egyértelmű magyar szöveggel.

Biztonság és minőség:
- Használj külön, új felhőadatbázist ehhez a projekthez; ne kapcsolódj a Szerszám Foglaló adatbázisához.
- RLS és szerveroldali jogosultság-ellenőrzés minden érzékeny adathoz/művelethez.
- A felhasználók csak saját foglalásaikat kezelhessék; admin minden foglalást kezelhet.
- Valódi, atomikus ütközésvédelem.
- Ne tegyél be demo foglalásokat vagy kitalált személyeket.
- Ne publikáld automatikusan. Először készüljön el és legyen tesztelhető előnézetben.
- A fejlesztés végén ellenőrizd a buildet, az adatbázis-sémát, az RLS-t, a jogosultságokat és a foglalási ütközéseket. Ha bármelyik nem igazolt, jelezd világosan, ne állítsd késznek.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/875c5a16-3845-4032-b18d-da1bd3326e79).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
