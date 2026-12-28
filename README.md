# Wielki Teleturniej — poprawiona wersja

Aplikacja multiplayer: ekran TV jako plansza prowadzącego, telefony jako kontrolery uczestników.

## Uruchomienie lokalne
1. Zainstaluj Node.js.
2. W terminalu w katalogu projektu uruchom `npm install`.
3. Uruchom `npm start`.
4. Otwórz adres wyświetlony w terminalu.

## Wdrożenie na Render
- Utwórz Web Service połączony z repozytorium GitHub.
- Build Command: `npm install`
- Start Command: `npm start`

## Co poprawiono
- Escape Room ma pole tekstowe, przycisk zatwierdzania i obsługę klawisza Enter.
- Aktualizacje licznika czasu nie usuwają tekstu wpisywanego przez gracza.
- Odpowiedzi i poprawne rozwiązania są sprawdzane na serwerze; nie są wysyłane do ekranu TV.
- Każdy gracz rysuje na swoim telefonie i zapisuje pracę przyciskiem „Zapisz rysunek”.
- Rysunki są przechowywane po stronie serwera i nie są przesyłane do klientów podczas trwania konkurencji.
- Galeria rysunków pojawia się dopiero na ekranie wyników po zakończeniu całej konkurencji rysowania.
- Wyniki i przejście do kolejnej konkurencji działają automatycznie.
- Odświeżona grafika: ciemny ekran turniejowy, złoto/turkus, czytelne karty i układ mobilny.

## Uwaga
To nadal wersja prototypowa. Mapa jest demonstracyjna, a Muzyczne Wyzwanie nie odtwarza nagrań. Przed wydarzeniem sprawdź połączenie TV/telefonów i działanie na konkretnym telewizorze. Rysunki są przechowywane w pamięci serwera, więc znikną po restarcie aplikacji lub wdrożeniu.
