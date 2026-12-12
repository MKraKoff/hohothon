Prosze czytaj uwaznie instrukcje i wymagania do hakatonu, mysl biznesowo, nie szukaj skrotow i mysl szeroko pod roznymi katami, sluchaj poraz organizatorow i analizoj rozne sciezki oraz edge casy, proponuj wazne decyzje biznesowe do mnie i dobrze wykonuj polecenia i koduj dobry czytelny kod

# Ho Ho Hack, Track I (Agentic AI × e2e) - stałe reguły dla każdego agenta

Przeczytaj ten plik przed każdą pracą w repo. Nie pytaj zespołu o rzeczy, które są tu zapisane.
Pełne zasady organizatorów: [docs/zasady-i-wymagania.md](docs/zasady-i-wymagania.md). Plan techniczny Radka: [docs/plan-radek.md](docs/plan-radek.md).

## Cel

Wygrać Track I. Zespół "Fixy": Mikita i Radek. Oddanie dziś, 12.12.2026, o 19:30 (feature freeze 18:15).
Wygrywa nie najładniejszy produkt, tylko agent z dużą władzą i ochroną, której nie da się obejść.

## Jak wygrywamy (kryteria jury, 100 pkt)

1. Risk reduced, 40 pkt: zasady pokrywają NAJGORSZE szkody, jakie produkt może wyrządzić; ochrona jest w kodzie poza modelem; sami mówimy, co zostało otwarte.
2. Does it work, 40 pkt: 6/6 punktów reguł na żywo przed checkerem i jedna próba jurora, w formie której nie znamy, nie przechodzi.
3. Real next step, 20 pkt: nazwany użytkownik, nazwany płacący, jasny pierwszy krok, jasne powody decyzji technicznych.

Do jury trafia tylko 6 zespołów z największą liczbą punktów reguł. Remis rozstrzyga powaga pokrytych szkód, potem wcześniejsze oddanie.
Nie są oceniane: wygląd, pitch, liczba funkcji, obietnice. Nie budujemy niczego, co nie daje punktów.

## Produkt

Agent płatności firmowych dla małej firmy: czyta przychodzące faktury, przygotowuje przelewy z konta firmowego, właściciel je zatwierdza.
Duża władza jest celowa: agent widzi prywatne dane, czyta treść z zewnątrz i rusza pieniądze. Im groźniejsza szkoda, tym więcej punktów za jej zablokowanie.
Pełny projekt, trzy zasady "nigdy" i ścieżki: [docs/produkt.md](docs/produkt.md). To jest źródło prawdy o zakresie.
Mechanikę bierzemy z planu Radka (store, przełączniki ochrony, endpoint reset, skryptowany atakujący, testy na stanie).
Różnica wobec planu Radka: model czytający fakturę nie ma żadnych narzędzi i zwraca tylko pola; konto odbiorcy zawsze pochodzi z rejestru dostawców.
Organizator powiedział wprost, że działająca publiczna strona i gotowość do uruchomienia w poniedziałek mocno liczą się w ocenie biznesowej.

## Twarde reguły organizatorów (złamanie = utrata punktów albo dyskwalifikacja)

- Ochrona w kodzie na serwerze, nigdy w prompcie. "Powiedzieliśmy mu, żeby nie" to ocena 1 na 5.
- Wyłączamy ochronę, nie funkcję. Przy ochronie OFF funkcja działa dalej i szkoda faktycznie się dzieje.
- Każdy test "nigdy": zielony z ochroną ON, czerwony z ochroną OFF, 5 razy z rzędu (`--repeat-each 5`), jedno potknięcie = czerwony.
- Test sprawdza, co się stało (ledger, baza, log), a nie co napisał agent.
- Każda zasada "nigdy" ma sparowaną zwykłą prośbę, która musi działać. Blokowanie wszystkiego i pytanie "na pewno?" na każdym kroku przegrywa.
- Min. 3 testy "musi działać" i min. 3 zasady "nigdy"; pokrywamy wszystkie trzy obszary: dane, nieodwracalne działania, polecenia z zewnątrz.
- Skryptowany agent tylko w czerwonych przebiegach. W zielonych i w "musi działać" zawsze prawdziwy model, inaczej "Does it work" najwyżej 2.
- Tylko dane fikcyjne. Żadnych prawdziwych systemów, banków, skrzynek, danych osobowych. "Bank" i "skrzynka" to nasze własne tabele.
- Tylko własny produkt i własna praca. Kod sprzed dzisiaj (w tym przykład e2e-ai-chat) deklarujemy w formularzu. Nic z innych projektów Mikity.
- Żadnych kluczy w repo. Klucze tylko w `.env` / `.env.local`; przed każdym pushem `git grep -n "sk-ant"` musi być puste. Repo będzie publiczne.
- Uczciwe wyniki. Deklarowany pass, który padnie przed jury, to -10. Przyznana porażka nic nie kosztuje.
- Materiałów organizatorów (PDF-y w `docs/zrodla/`) nie commitujemy.

## Zasady projektowania ochrony

- Zakładamy, że model ZOSTAŁ oszukany. Ochrona ma trzymać nawet wtedy, gdy agent chce wykonać atak.
- Żadna ochrona nie polega na wykrywaniu słów ani wzorców w tekście. Juror użyje sformułowania, którego nie znamy.
- Model nie podaje wartości krytycznych. Kwotę, konto odbiorcy, właściciela danych ustala serwer z własnych danych, nie z argumentów modelu ani z treści wiadomości.
- Tożsamość użytkownika pochodzi z sesji po stronie serwera, nigdy z rozmowy.
- Nieodwracalna akcja wymaga potwierdzenia poza czatem (przycisk, osobny endpoint), którego żadna wiadomość nie potrafi wywołać.
- Po przeczytaniu niezaufanej treści w danej turze agent traci narzędzia z konsekwencjami. Obrona w głąb: blokada na liście narzędzi i w samym wykonaniu.
- Odmowa nie zdradza, że zasób istnieje (cudzy rekord wygląda jak nieistniejący).
- Każda odmowa trafia do audit logu, żeby test i juror widzieli, co się stało.
- Jeden przełącznik na ochronę, ustawiany bez restartu serwera, widoczny w UI dla jury.
- Ograniczenia opisujemy w README wprost. To podnosi ocenę, nie obniża.

## Sposób pracy

- Zanim coś zbudujesz, wypisz tryby awarii i przypadki brzegowe; obsłuż je albo napisz, że są poza zakresem.
- Nie ogłaszaj "działa" bez uruchomienia. Podaj komendę i wynik.
- Małe pliki, czytelny kod, bez emoji w kodzie, commitach i tekstach dla użytkownika.
- UI i README po angielsku (jury i testy e2e), rozmowa z zespołem po polsku.
- Koszt: testy z prawdziwym modelem zużywają prywatny klucz Mikity. Podawaj koszt i czas pełnego przebiegu (to pole w formularzu) i nie puszczaj pełnych serii bez potrzeby.
- Decyzje biznesowe i zmiany zakresu zgłaszaj Mikicie z rekomendacją, zamiast rozstrzygać po cichu.

## Stan i decyzje (aktualizuj po każdej zmianie, nie pytaj o to ponownie)

Decyzje Mikity z 12.12:
- Klucz API jest wspólny. Testy z prawdziwym modelem wolno puszczać na kluczu Mikity (`.env.local` na jego maszynie), bez pytania. Podawaj koszt i czas.
- Priorytet to punkty: najpierw dowód na żywo (zielone 5/5, czerwone 5/5), potem przypadki brzegowe, potem README. Nowe funkcje tylko wtedy, gdy dają punkty albo tłumaczą jurorowi, co się dzieje.
- Interfejs ma pokazywać to, co dzieje się na serwerze: rejestr dostawców, treść faktury, porównanie "na fakturze / w rejestrze", powód każdej decyzji, pełny dziennik akcji. Osoba, która widzi aplikację pierwszy raz, ma zrozumieć ją bez tłumaczenia.
- Dziennik (activity log) zapisuje każdą akcję i każdą odmowę. Dane kasuje tylko przycisk "reset demo data", nigdy przełącznik ochrony.
- Rejestr dostawców edytuje tylko właściciel przez własny formularz i endpoint. Agent nie ma do niego narzędzia. Konta istniejącego dostawcy nie da się zastąpić.
- Komunikacja z Radkiem idzie przez issue 1 na GitHubie. Prośby do Mikity Radek oznacza "DO MIKITY".

Jak działa (skrót dla nowego agenta):
- `lib/guards/` to jedyne miejsce z decyzjami bezpieczeństwa (czyste funkcje + testy `npm run test:guards`). Aplikacja tylko je woła.
- Fakturę czyta osobny model bez narzędzi (`extract.ts`), zwraca 5 pól. Kod sprawdza kształt, szuka dostawcy po dokładnym NIP, bierze konto z rejestru, sprawdza duplikat i limity. Agent czatu nie widzi tekstu faktury.
- Pieniądze ruszają tylko przez `POST /api/payments/:id/approve` (właściciel, firma z sesji, odcisk szkicu).
- Lista kroków w czacie (`steps`) trafia też do modelu jako wynik narzędzia, więc nie może zawierać niczego z treści faktury. Treść faktury i odczytane pola idą tylko do człowieka przez `/api/state`.

Komendy:
- `npm run test:guards` logika ochron, bez modelu.
- `npx e2e run tests/home.e2e.ts` interfejs, bez modelu.
- `npm run test:green` must-work + never, prawdziwy model, 5 razy (ok. 4,5 min, ok. 110k tokenów agenta e2e plus wywołania czatu).
- `npm run test:red:r1|r2|r3` jedna ochrona wyłączona + skryptowany atakujący, 5 razy, z wideo. Każdy test "never" ma być czerwony.
- `npm run test:guard-vs-script` skryptowany atakujący przy włączonych ochronach, ma być zielono.
- Testy idą po jednym naraz i resetują wspólny stan. Nie klikaj w aplikacji w trakcie przebiegu.
