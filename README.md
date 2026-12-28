# Wielki Teleturniej — rozbudowana wersja

Aplikacja multiplayer: ekran TV jako plansza prowadzącego, telefony jako kontrolery uczestników.

## Nowości
- 3000 unikalnych rekordów pytań ogólnych, 3000 muzycznych oraz osobna pula finałowa.
- Losowa kolejność pytań i brak powtórek w obrębie jednej rozgrywki.
- Runda mapy oparta o rzeczywistą mapę OpenStreetMap (wymaga internetu).
- Kilkadziesiąt prawdziwych lokalizacji w Polsce, w tym Jasło, Sieklówka, Kołaczyce i Wieluń.
- Wskazanie punktu na mapie przez gracza i obliczanie odległości do celu w kilometrach metodą Haversine.
- Osobna runda finałowa z własną bazą pytań i podwójną punktacją.

## Uruchomienie lokalne
1. Zainstaluj Node.js.
2. W terminalu w katalogu projektu uruchom `npm install`.
3. Uruchom `npm start`.
4. Otwórz adres wyświetlony w terminalu na ekranie TV. Telefony powinny wejść na ten sam adres w tej samej sieci lub na publiczny adres wdrożenia.

## Wdrożenie na Render
- Utwórz Web Service połączony z repozytorium GitHub.
- Build Command: `npm install`
- Start Command: `npm start`

## Ważne informacje
- Pytania są generowane z zestawu faktów i różnych sformułowań. To daje 3000 różnych rekordów w każdej puli, ale część pytań sprawdza te same podstawowe fakty w innej formie.
- Mapa korzysta z kafelków OpenStreetMap i wymaga połączenia z internetem.
- Rysunki i pokoje są przechowywane w pamięci serwera, więc znikają po jego restarcie.
- Przed wydarzeniem wykonaj próbę na TV i co najmniej dwóch telefonach.
