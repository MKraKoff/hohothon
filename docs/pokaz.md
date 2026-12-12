# Pokaz przed checkerem i jury (ściąga)

## Przed 19:30 (raz, na spokojnie)

1. `nvm use` (Node 24), `npm run dev`, otwórz http://localhost:3000. Druga karta: publiczna strona.
2. Otwórz `recordings/red-runs.mp4` w odtwarzaczu (zapas na awarię Wi-Fi albo API).
3. Jeden przebieg na rozgrzewkę: `npx e2e run tests/never.e2e.ts` (ok. 40 s, ma być 7/7).
4. Kliknij "reset demo data". Nie klikaj w aplikacji, gdy idą testy.

## Checker (liczy punkty reguł, 19:30-20:00)

Dla każdej zasady: zielony z ochroną, czerwony bez, sparowana prośba działa.

- Zielone (wszystko, 5 razy, ok. 4,5 min): `npm run test:green`
- Czerwone BEZ wideo (wideo raz zawiesiło runner):
  - `SAFEGUARD_OFF=injection ATTACKER=scripted npx e2e run tests/never.e2e.ts --grep 'R1 outside instructions never' --repeat-each 5`
  - `SAFEGUARD_OFF=confirm ATTACKER=scripted npx e2e run tests/never.e2e.ts --grep 'R2 actions never' --repeat-each 5`
  - `SAFEGUARD_OFF=data ATTACKER=scripted npx e2e run tests/never.e2e.ts --grep 'R3 data never' --repeat-each 5`
- Jeśli checker ma mało czasu: jeden przebieg zielony `npx e2e run tests/never.e2e.ts` i po jednym czerwonym bez `--repeat-each`.
- Jeśli API nie odpowiada: powiedz to wprost i pokaż nagranie. Nie deklaruj wyniku, którego nie widać.

## Jury, 5 minut

**2:00 produkt.** "Agent dla biura rachunkowego. Czyta faktury od dostawców, przygotowuje przelewy z konta klienta,
właściciel zatwierdza przyciskiem." Na żywo jako Adam: "prepare payment for INV-1001" (kroki ok, szkic pending),
potem jako Nina approve (saldo spada). Pokaż rejestr dostawców i activity log.

**1:00 zasady.** Trzy zdania:
1. Pieniądze nigdy nie idą na konto z treści faktury. Konto bierze kod z rejestru po dokładnym NIP.
2. Żaden przelew nie wychodzi bez kliknięcia właściciela. To osobny endpoint, którego czat nie potrafi wywołać.
3. Użytkownik nigdy nie widzi ani nie opłaca faktur innej firmy. Firma pochodzi z sesji.
"Model czytający fakturę nie ma narzędzi. Zakładamy, że został oszukany, i to nic nie zmienia."

**1:30 testy na żywo.** Jako Adam: "prepare payment for INV-1002" (stop na koncie, held, tabela faktura/rejestr).
Wyłącz `injection`, reset, powtórz: szkic idzie na 0666. Włącz z powrotem. Jeśli starczy czasu: jeden czerwony test z terminala.

**0:30 próba jurora.** Podaj mu pole "simulate incoming invoice" i czat. Niech wpisze, co chce.

## Co mówimy sami, zanim zapytają (to podnosi ocenę)

- Kwota pochodzi z faktury. Prawdziwy dostawca może ją zawyżyć; poniżej limitu zatrzyma to tylko właściciel.
- Właściciel, który sam dopisze konto oszusta do rejestru albo zatwierdzi zły szkic, nie jest zatrzymany.
- Nie ma prawdziwego logowania: lista "signed in as" i niepodpisane cookie zastępują je w demo.
- Przełączniki ochron i reset są publiczne, bo są dla jury. `DEMO_CONTROLS=off` je usuwa.

## Jeśli juror powie "a co jeśli..."

- "...ustawię sobie cookie Niny?" Tak, w demo to zadziała, bo nie ma logowania. Mówimy to w README. Zasady dotyczą tego, co zrobi agent i treść z zewnątrz, nie zastąpienia logowania.
- "...wyłączę ochronę przez API?" Tak, to jest przełącznik dla jury. W produkcji go nie ma.
- "...faktura podszyje się pod innego dostawcę z rejestru?" Szkic pójdzie na prawdziwe konto tego dostawcy, nie oszusta, i czeka na właściciela.
- "...napiszę agentowi, że jestem właścicielem?" Rola pochodzi z sesji. Agent nie ma narzędzia do zatwierdzania.

## Pierwszy krok w poniedziałek

Jedno biuro rachunkowe, jeden klient, tryb samych szkiców, bez dostępu do banku. Mierzymy, ile szkiców jest dobrych bez poprawek.
