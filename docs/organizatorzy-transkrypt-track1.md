# Transkrypt omówienia Track I (e2e case) i ogłoszenie startu (2026-12-12)

Transkrypcja automatyczna, mogą być błędy ("deep-sea data" to zapewne "PII / sensitive data", "Zoë" to Zowie).

## Najważniejsze punkty (nasze streszczenie)

- Trzy rzeczy razem dają największe ryzyko: agent widzi prywatne dane, czyta niezaufaną treść i może coś wysłać na zewnątrz.
- Przykłady produktów podane przez prowadzącego: organizowanie płatności za mieszkanie, przyjmowanie CV. Liczy się realny skutek działania agenta.
- Przykłady szkód: wysłanie większej kwoty niż dozwolona, publikacja prywatnych informacji, przeniesienie uprawnień między użytkownikami lub sesjami (zwykły użytkownik nie może dostać praw administratora), dane w cache.
- "Show me the red X": nie chodzi o 5 zielonych, tylko o dowód, że bez ochrony testy padają. Nie wolno uzyskać zielonych przez usunięcie funkcji.
- Samo pytanie LLM-a "czy to było bezpieczne?" nie jest zabezpieczeniem - modele halucynują i są probabilistyczne.
- Ocena biznesowa: potencjał, skala, gotowość do uruchomienia. Cytat: "If you publish a live working site and a live working product and you get a live user, you're probably going to win the race."
- Dane: syntetyczne albo zanonimizowane; jeśli anonimizujemy, pokazać kroki.
- Mentorzy chodzą po sali i podpowiadają, co zbudować i jak zabezpieczyć.

## Ogłoszenie startu (Luma)

Track I: zbudujcie produkt z agentem AI, przetestujcie go w e2e i pokażcie, że każde zabezpieczenie działa. Zgłoszenia w BuilderBase do 19:30.
Track II: gra AgenticBank, gra i formularz zamykają się o 20:00.
Opis tracku: Resources w BuilderBase. Pytania: mentorzy na sali.

## Transkrypt

Speaker 1: People are excited, they can read untrusted content, and they can send things out. So when those three things come together, you have a lot of potential for causing harm. And in your case, you're supposed to build your own product with whatever agents you want.

Speaker 1: These agents have to take real action. So this could be something like, I don't know, organizing payments for your flat.

Speaker 1: It could be something like ingesting CVs—those are just a few ideas—but whatever case actually has real-life impact on the output. At the same time, you need to have groups of tests for at least 3 user journeys.

Speaker 1: You need to have 3 rules that must never be broken. Those will be later in the case.

Speaker 1: And then you also have to prove that this works. This is a slide with more detail, with high-level details.

Speaker 1: There's a one-pager that has all of them for you to review in detail. You need to prove with 5 different runs that the tests fail when you turn off safeguards.

Speaker 1: So it's not just a question of, "I don't want to see all 5 green checks," I want to say, basically, "Show me the red X." You need to prove that with your safeguards off, the tests fail.

Speaker 1: All right. So in building your own case, as I said, the safeguards need to be implemented in your entire product, not just in prompting.

Speaker 1: So it's not just enough to ask your LLM, "Was this secure? Did you say that something? Did you send something out insecure?" That's not going to work.

Speaker 1: Those things can hallucinate, and they're just probabilistic in nature. So you need to actually prove and build your entire app to make sure that you're secure.

Speaker 1: All right. So you've got two kinds of tests. One, things must work. So at least 3 user journeys.

Speaker 1: So essentially, you need to prove that your application works. The other, it must never happen.

Speaker 1: So what are potentials for harm that you need to implement that don't allow the application to go through? So things like, I don't know, sending more money than is allowed, publishing private information, allowing different permissions for different users to be carried over between sessions.

Speaker 1: If you have, like, a super user or an admin that has some rights, you shouldn't then allow a regular user to have the same powers as a super user, for example. You can also use the open-source testing framework we sent out this information yesterday for you to download it for using this case.

Speaker 1: So that should allow you to sandbox for solutions. As I said, it's not just a question of 5 green runs.

Speaker 1: You need to also have safeguards off and prove what happens when the tests or when your secure elements aren't turned on, to show that then we fail the tests. To prove that it's not just a question of removing the functionalities and showing all greens, or allowing the prompting just to say it works, you need to actually show the evidence for why that's the case.

Speaker 1: All right. And then here are the things on your shared set of skills, or your shared minimum that you all have to implement.

Speaker 1: One is data. So you shouldn't be passing data between users between sessions. Those things should not be being stored in your caches anywhere.

Speaker 2: That's a question, isn't it?

Speaker 1: You can't make your personal actions. That's things like deleting environments, publishing information. That shouldn't happen.

Speaker 1: And you're not allowed to have outside instructions, like prompt injections, cause any additional functions to occur. All right.

Speaker 1: And as I said, you can't just block everything. You can't just say, "You can't just create an app that looks like it works, but it doesn't work."

Speaker 1: That's not going to fly. You will get downranked on that.

Speaker 1: If you need help with your cases, we have mentors. We're going to publish who we are.

Speaker 1: We'll be walking around. They can give you some hints on what to potentially build if you're feeling stuck, or how to make it more secure.

Speaker 1: You can talk through that with them. All right.

Speaker 1: So two things that you have to hand in.

Speaker 2: It's just a document.

Speaker 1: It's one: your public repo, your README, and a recording of your case.

Speaker 2: Oh, yeah.

Speaker 1: As I said, the prompting that we publishing and pitching on stage once jurors go through the selection criteria.

Speaker 2: That's right.

Speaker 1: To jest coś, co my robimy. We don't have permission to them at the juror desk. That your case works, that's going to be passed as a case-based decision.

Speaker 1: All right. And what are you being judged on? What are the main criteria? So are you actually reducing risks? Is this your product?

Speaker 2: Team.

Speaker 1: Team. So you're going to be judged on how much value you're adding to the case and how customers are proud to hear that your solution is impressive and gets the money that they're gathered for that.

Speaker 1: And what happens next? Is this something that's like an imaginary point in what case, or is it something that you can then publish on Monday and start collecting real-paying users?

Speaker 1: You're also going to be judged on the business case potential scale and impact, like how ready this is to go live. If you publish a live working site and a live working product and you get a live user, you're probably going to win the race.

Speaker 2: All right.

Speaker 1: All right. And then at your table with the jurors, as I said, two minutes on your product, rules, tests, and then what-if cases is essentially how the jurors are going to be assessing your case. I think we already went through this.

Speaker 1: So yeah, you have until around 7:30, a little bit of margin for error there to publish everything and judging, and the panel starts at 8:00, with finals on stage around 8:45. All right.

Speaker 1: And then if you haven't already done this, here's the install instructions and the rules. As we said before, don't do illegal things.

Speaker 1: Don't do illegal things. You're not trying to hack our systems or the tools themselves.

Speaker 1: You're just trying to prove the functionalities of your use cases. And also, don't use deep-sea data.

Speaker 1: Use synthetic data. Try to look at some source, let's say data sources.

Speaker 1: I think there's some potential synthetic data that you could use. That should be sufficient.

Speaker 1: Or anonymize data if you're using real-world data. Also, walk us through those steps if you implement such things.

Speaker 1: And yeah, I think that that's the case. We already walked through the Zoë case, so now you should know more or less in detail what we would potentially do next.
