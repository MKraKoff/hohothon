# Research 02 - jak branża płatności broni się przed oszustwem fakturowym; liczby i rynek

Źródło: research agenta, 2026-12-12. [otwarte] = strona przeczytana; [wynik] = tylko podsumowanie z wyszukiwarki, nie cytować jako pewne.

## Kontrole stosowane w praktyce

| Kontrola | Jakie oszustwo zatrzymuje | Jak powszechna | Źródło |
|---|---|---|---|
| Wstrzymanie przy zmianie konta dostawcy + potwierdzenie innym kanałem (telefon na znany numer) | Podmiana konta na fakturze (BEC) | Powszechne zalecenie, zwykle ręczne | gov.pl "Oszustwa typu BEC" https://www.gov.pl/web/baza-wiedzy/oszustwa-typu-bec [wynik] |
| Zasada dwóch par oczu (przygotowujący i zatwierdzający), rozdział obowiązków | Nadużycie wewnętrzne, przejęty pojedynczy użytkownik, błąd agenta | Standard; Stripe stosuje domyślnie do kluczy agentów | https://docs.stripe.com/account/approvals [otwarte] |
| Limity kwoty i częstotliwości | Duże i seryjne straty | Standard | jw. [otwarte] |
| Wykrywanie duplikatów faktur | Podwójna płatność | Wbudowane w automatyzację zobowiązań | Ramp AP Agents https://support.ramp.com/hc/en-us/articles/47024360747027-AP-Agents-available-in-Ramp-Bill-Pay [otwarte] |
| Weryfikacja odbiorcy (nazwa vs IBAN przed autoryzacją) | Przelew do podszywającego się | Obowiązkowa w strefie euro od 9.10.2025; Polska od 9.07.2027 | EBC https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html [otwarte] |
| Biała lista VAT (NIP + rachunek) | Przelew na rachunek niezarejestrowany na dostawcę | W praktyce obowiązkowa powyżej 15 000 zł B2B; darmowe API zwraca tak/nie i klucz potwierdzenia | KAS https://www.gov.pl/web/kas/api-wykazu-podatnikow-vat [otwarte] |
| Silne uwierzytelnienie powiązane z kwotą i odbiorcą | Zmiana przelewu po zatwierdzeniu | Obowiązkowe (PSD2) | EBA Q&A 2018_4338 [wynik] |

Jak robią to produkty z agentami:
- Stripe: klucze agentów mają domyślne reguły zatwierdzania zwrotów, wypłat i przelewów; agent dostaje `approval_required`, człowiek zatwierdza w panelu. [otwarte]
- Ramp: automatyczne utworzenie rachunku nie zatwierdza go ani nie omija zatwierdzających; brak automatyzacji przy podejrzeniu duplikatu lub ryzyku oszustwa. [otwarte]

## Co daje najwięcej ochrony przy najmniejszym nakładzie

1. Wstrzymanie przy zmianie konta dostawcy.
2. Sprawdzenie rachunku w rejestrze przy każdym szkicu (w demo: nasz rejestr dostawców; w produkcji: API białej listy).
3. Zatwierdzenie człowieka powiązane z kwotą i odbiorcą; agent tylko przygotowuje.
4. Wykrywanie duplikatów (dostawca + numer faktury).
5. Limit na przelew i dzienny.

Uwaga do zasad hakatonu: w demo nie wolno nam wołać prawdziwych systemów, więc biała lista i KSeF są w demo zastąpione naszym rejestrem. W pitchu mówimy, że w produkcji tym rejestrem jest biała lista.

## Liczby do pitcha

- AFP 2026 (USA, 465 respondentów): 76% organizacji doświadczyło próby lub faktycznego oszustwa płatniczego w 2025; 74% dotkniętych BEC. [otwarte] https://www.financialprofessionals.org/about/learn-more/press-releases/Details/over-75-percent-of-us-firms-experienced-payments-fraud-in-2025-while-ai-adoption-for-fraud-mitigation-lags
- Polska, raport antyfraudowy BIK 2026 (500 MŚP, za Spider's Web): 25,6% firm spotkało fałszywe faktury; podszywanie się pod kontrahentów lub banki wzrosło z 21,1% do 34,6%. [otwarte artykuł, oryginał BIK nieotwarty] https://spidersweb.pl/2026/12/falszywe-faktury-ksef-raport-bik-2026.html
- Polska, sprawa CBZC (sierpień 2026): przejęte skrzynki, podmienione numery kont na fakturach; ponad 4 mln zł strat. [otwarte] https://spidersweb.pl/2026/08/przejete-maile-firm-falszywe-faktury-cbzc.html
- FBI IC3 2025: straty z BEC ok. 3,05 mld USD - tylko z omówień, oficjalny PDF nieotwarty. Podawać ostrożnie.
- Liczba biur rachunkowych w Polsce: brak oficjalnej liczby. Mówić "dziesiątki tysięcy".

## KSeF a model zagrożeń

- Faktura pobrana z KSeF ma uwierzytelnionego wystawcę i nie da się jej zmienić w drodze - to usuwa atak "podmieniony PDF w mailu", o ile agent bierze faktury z KSeF, a załączniki z maila traktuje jako niezaufane.
- KSeF nie sprawdza, czy towar zamówiono ani czy rachunek należy do dostawcy. Fałszywe faktury istnieją także w KSeF. Kontrola konta, rejestr i zatwierdzenie nadal są potrzebne.
- Harmonogram: obowiązek od 1.02.2026 (duże firmy), 1.04.2026 (pozostałe), 1.01.2027 (najmniejsze). https://ksef.podatki.gov.pl/etapy-wdrozenia-ksef/ [otwarte]

## Realny następny krok (do pitcha i formularza)

- Użytkownik: księgowa w biurze rachunkowym 2-10 osób, które już przygotowuje paczki przelewów dla klientów.
- Zatwierdzający: właściciel firmy-klienta, na telefonie.
- Płacący: biuro rachunkowe, za firmę-klienta miesięcznie, jako dodatek "bezpieczne płatności" (wycena to założenie, niezweryfikowane).
- Pierwszy krok w poniedziałek: podłączyć strumień faktur zakupowych jednego klienta z KSeF; agent tworzy paczkę przelewów z potwierdzeniem z białej listy dla każdej pozycji i wstrzymuje każdą fakturę z nowym kontem; właściciel zatwierdza we własnym banku. Agent nigdy nie ma poświadczeń bankowych, więc nie jest potrzebna licencja płatnicza.
