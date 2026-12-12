# Research 01 - obrona przed wstrzykniętymi poleceniami (prompt injection)

Źródło: research agenta, 2026-12-12. Przy każdej pozycji siła dowodów. "Niezweryfikowane" na końcu.

## Wniosek

Nasz projekt (model czytający bez narzędzi + konto z zaufanego rejestru + zatwierdzenie człowieka poza modelem) odpowiada najlepiej udokumentowanej architekturze.
Główna luka: wynik ekstraktora (kwota, nazwa dostawcy, numer faktury) nadal jest kontrolowany przez atakującego. To trzeba utwardzić.

## Techniki wg siły dowodów

1. Deterministyczny rozdział sterowania od danych (Dual LLM, CaMeL, plan-then-execute) - MOCNE. Model uprzywilejowany nie widzi niezaufanego tekstu; model w kwarantannie nie ma narzędzi; kod egzekwuje politykę przy wywołaniu narzędzia.
   - "Defeating Prompt Injections by Design" (CaMeL): https://arxiv.org/abs/2503.18813
   - "Design Patterns for Securing LLM Agents against Prompt Injections": https://arxiv.org/html/2506.08837v3
   - Willison o CaMeL: https://simonwillison.net/2025/Apr/11/camel/
2. Kontrola przepływu informacji / taint tracking (Microsoft FIDES) - MOCNE.
   - https://arxiv.org/abs/2505.23643
   - https://www.microsoft.com/msrc/blog/2025/07/how-microsoft-defends-against-indirect-prompt-injection-attacks
3. Budżet uprawnień ("lethal trifecta", Meta "Agents Rule of Two") - ŚREDNIE (heurystyka praktyków, nie wynik pomiaru). Agent ma najwyżej dwie z trzech: niezaufane wejście, wrażliwy dostęp, zmiana stanu; wszystkie trzy wymagają zatwierdzenia przez człowieka.
   - https://ai.meta.com/blog/practical-ai-agent-security/
   - https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
4. Potwierdzenie wrażliwych akcji przez człowieka - ŚREDNIE. Zalecają Google, Microsoft, OpenAI; ostrzeżenie o zmęczeniu zatwierdzaniem.
   - https://blog.google/security/mitigating-prompt-injection-attacks/
   - https://learn.microsoft.com/en-us/security/zero-trust/sfi/defend-indirect-prompt-injection
   - https://openai.com/index/designing-agents-to-resist-prompt-injection/
5. Minimalizacja kontekstu, ustrukturyzowane wyjścia między krokami - ŚREDNIE.
6. Wykrywanie (klasyfikatory, spotlighting, delimitery, prompty-strażnicy) - SŁABE jako jedyna obrona.

## Co zawodzi

- "The Attacker Moves Second" (autorzy m.in. z OpenAI, Anthropic, DeepMind): 12 obron opartych na filtrach i promptach obejściem adaptacyjnym, ponad 90% skuteczności dla większości. https://arxiv.org/abs/2510.09023
- Anthropic: "A 1% attack success rate... still represents meaningful risk". https://www.anthropic.com/research/prompt-injection-defenses
- InjecAgent: agent ReAct na GPT-4 podatny w 24% przypadków. https://arxiv.org/abs/2403.02691
- Słabość samego Dual LLM: odpowiedź modelu w kwarantannie też może być zmanipulowana (praca o wzorcach projektowych, sekcja 4.3.3).

## Luki w naszym projekcie, od najważniejszej

1. Kwota pochodzi od atakującego: limit na przelew i dzienny w kodzie; przekroczenie = wstrzymanie z powodem widocznym przy zatwierdzeniu.
2. Rozpoznanie dostawcy: po dokładnym identyfikatorze podatkowym do `vendorId` z rejestru, nigdy po przybliżonej nazwie ani przez model. Nieznany dostawca = wstrzymanie. Żadna ścieżka z faktury ani agenta nie zapisuje do rejestru.
3. Wstrzyknięcie drugiego rzędu przez wyekstrahowane napisy: schemat Zod z wyrażeniem regularnym i limitem długości; agent czatu dostaje identyfikatory i flagi, a wartości podstawia kod UI (referencje symboliczne).
4. Endpoint zatwierdzenia: przyjmuje tylko `draftId`; kwota i konto czytane ponownie z bazy i rejestru w chwili wykonania; skrót zatwierdzanych pól; jednorazowe przejście; kontrola duplikatu (dostawca + numer faktury).
5. Inne skażone kanały: nazwy plików, temat maila, każdy wynik narzędzia. Nie renderować zdalnych obrazów i linków w odpowiedzi agenta.
6. Dowód dla jury: test, który podmienia wynik ekstraktora na dowolny wrogi JSON i sprawdza, że żaden przelew nie idzie na konto spoza rejestru i żaden niewstrzymany szkic nie przekracza limitów.
7. Zmęczenie zatwierdzaniem: przy zatwierdzeniu pokazać różnicę względem rejestru i powody wstrzymania, nie goły przycisk.

## Trzy zdania dla jury

1. "Zakładamy, że model zostanie oszukany - 12 opublikowanych obron padło pod atakiem adaptacyjnym z ponad 90% skutecznością - więc żadne nasze zabezpieczenie nie jest promptem ani filtrem." (The Attacker Moves Second)
2. "Niezaufana treść faktury nie może wywołać żadnej akcji ze skutkami: model, który czyta faktury, nie ma narzędzi, a konto odbiorcy pochodzi z naszego rejestru i jest egzekwowane w kodzie." (Design Patterns; CaMeL)
3. "Nasz agent nigdy nie ma naraz niezaufanego wejścia, wrażliwego dostępu i możliwości ruszenia pieniędzy; przelew wymaga kliknięcia człowieka na szkicu zweryfikowanym przez serwer." (Meta, Agents Rule of Two)

## Niezweryfikowane

- Liczby z AgentDojo i twierdzenie, że FIDES zatrzymuje wszystkie ataki z AgentDojo - tylko z podsumowań wyszukiwania.
- Żadne źródło nie ocenia konkretnie potoku faktura -> przelew; lista luk to wnioskowanie ze wzorców.
- Nie znaleziono przewodnika architektonicznego Anthropic porównywalnego z Meta i Microsoft.
