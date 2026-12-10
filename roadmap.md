# BTI Tárgyaló – hátralévő feladatok

Kész: új Lovable Cloud adatbázis (profiles, user_roles, rooms, bookings; RLS; ütközésvédelem exclusion constrainttel; validáló trigger), bejelentkezés (e-mail, Google, Lovable), arculat, foglalási szabályok (src/lib/booking-logic.ts) tesztekkel.

Hátravan:
- Naptár (napi/heti nézet, mai nap, dátumválasztó) a /naptar oldalon – most csak helykitöltő
- Foglalás létrehozása / módosítása / lemondása űrlap
- Saját foglalások oldal (/foglalasaim)
- Admin felület (felhasználók jóváhagyása, foglalások, tárgyaló beállításai)
- Jóváhagyásra váró / letiltott állapot képernyője, navigáció
- rooms: nyitás/zárás igazodjon az idősávhoz (check constraint)
- Ellenőrzés: build, RLS és jogosultságok élő tesztje, ütközés tesztje az adatbázisban, böngészős próba
