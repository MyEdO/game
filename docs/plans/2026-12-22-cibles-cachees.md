# Les cibles cachées : cachette, renseignement, piste, mandats du tribunal (MyEdO/game#7467, deuxième PR)

Ticket: #7467

Atlas : `docs/raw/4e/hors-la-loi.md` (« Traquer un hors-la-loi », « Mandats aléatoires »). Socle : la première PR du ticket
(`Casier.mandats`, `noyau/mandats.ts`, `noyau/chasse.ts`, `Objective.mandat`), plan `2026-12-22-chasseurs-de-primes.md`.

## Cadrage

- **But réel** : un recherché ne se montre pas. Il faut se renseigner, au besoin en payant, trouver sa piste, puis le sommer.
- **Critère de fini** : un parcours de noyau à graine à Ubersreik : le groupe traîne au tribunal, un mandat s'affiche, il le prend, se
  renseigne, piste la cible jusqu'à sa cachette, la prend et touche la prime ; un second où les chasseurs de l'IA font de même.
- **Ne change pas** : les gangs recherchés qui tiennent la rue restent en vue ; aucun écran neuf ; la sommation, la poursuite, le combat et la
  récompense de la première PR.

Un auditeur du neuf puis un juge neufs ont relu ce plan le 2026-12-22 (le juge l'a refusé en l'état) ; ce qui suit intègre leurs constats.

## Inventaire

| Besoin | Existant étendu |
|---|---|
| Une compagnie posée mais hors du jeu des autres | `Compagnie.vaincue`, lu par `enLice` |
| Faire naître un recherché, sous un plafond | `LeveeDeFaction`, `leverLesCompagnies`, `poserUneCompagnie` |
| Jouer des ops sur un héros à la clôture du tour, ses dés d'office quand nul ne le tient | l'étape `gesteDeJustice` de `justiceDuTour.ts` |
| Un pot-de-vin, puis un Test de Ragot au nom de la compagnie, à DR requis | Flow `choix` à `prix`, Flow `test` (`bonusSL`, `requireSL`, `ou`), `PorteurDuFlow.pourSaCompagnie` |
| Autant que de DR, au moins un | `count` + `countPerSL { every: 1, amount: 1, apresLePremier: true }` (op `summon`, `slBonus`) |
| Un lieu au hasard | `tirerUn` |
| Une offre qui coûte la journée | l'ordre `tenir` du tour, `occupee` |

## Modèle

**La cachette.** `Compagnie.cachee?: true`, sur le modèle de `vaincue`, validée comme elle à la sauvegarde. La compagnie garde sa `position`, donc son
entretien, sa dissolution et le tableau le plus proche ; elle n'est pas en lice (`enLice`), tient à chaque tour (`ordreDeLIA`, avant le calcul de `tenir`), ne
recrute pas, ne joue aucun geste de justice (`gestesDuTour`). La carte, le lieu, l'engagement et le transfert d'un réserviste (`refusAutreLieu`), le choix
des fenêtres et l'avis, qui tait sa compagnie et le lieu où elle fut vue, ne la montrent pas. Elle se montre dès qu'elle change de lieu (`avecLaPosition`). Elle naît par une levée à `cachee: true`, à un lieu tiré parmi ceux dont le tableau le plus proche est
celui du lieu qui la lève, tout tableau au rythme du tour ; ni le fait `levee` ni le fait `delit` ne s'écrivent pour elle.

**La piste.** `Objective.mandat.piste?: true` : le porteur sait où se cache sa cible, et l'objectif nomme le lieu. `chasserLeTour` joue, pour une chasse à cible
cachée, un acte par tour, une rangée de la table `piste-d-un-recherche` jouée au nom de la compagnie (`Objective.mandat.piste` la choisit) :

1. `se-renseigner`, sans piste, au lieu de l'avis : un `choix` à prix, puis un Test de Ragot, `bonusSL: 2` si l'on a payé (DSLF 104 l.9) ;
   réussi, l'op `pister` pose `piste` ;
2. `suivre-la-piste`, avec piste, au lieu de la cachette : un Test de Pistage, ou de Perception plus difficile (LDB 09 l.411) ; réussi, la même op
   `pister` ôte `cachee`. La sommation suit au tour suivant.

`lieuDeLaTraque` rend, pour une cible cachée, le lieu de la cachette quand la piste est connue, sinon celui de l'avis : la chasse s'y joue, et l'IA y
va se renseigner (`lieuxDeLaCible`).

**La levée.** Une clôture, `leverDesCompagnies`, que jouent le rythme du tour (`leveesEchues`) et l'op du monde `leverDesCompagnies { faction, count,
countPerSL? }`. Les compagnies se lèvent l'une après l'autre, chacune sous le plafond, ses ops `puis` jouées à la porte des jets avant la suivante
(`opsDuTour.ts`, que la justice du tour partage) ; le numéro du tour ne passe qu'après elles (clôture `passerAuTourSuivant`). Une compagnie d'une faction levée
cachée, sans plus un membre libre, se dissout sans un fait, son détenu avec elle : le plafond se libère.

**Les mandats du tribunal.** Une faction de donnée, `recherches`, levée cachée par le projet : profil d'un hors-la-loi (bestiaire, `brigand`). Son `puis` tire la
table `mandat-du-tribunal` : chaque rangée joue `delit` puis `mandat`, aux primes du livre (DSLF 104 l.83-90). Les rangées 9 et 10 (40 et 80
couronnes) attendent les bandes, troisième PR : le tirage va de 1 à 8.

**Traîner au tribunal.** Une offre de contenu, à l'hôtel de ville d'Ubersreik : Test de Ragot Intermédiaire (+0) ; réussi, l'op `leverDesCompagnies`. Elle prend le
tour de la compagnie (`prendLeTour`), sans avancer l'horloge que toutes partagent. L'IA ne la prend pas : elle lit les tableaux.

**Les évadés.** L'évasion est au lot 2 de MyEdO/game#7420. La table `avis-de-recherche` gagne la rangée 2, l'évadé : 8, 10 ou 15 couronnes, mort ou vif
(DSLF 104 l.86-88), que l'évasion joue à la place de la rangée 1. Si l'évasion n'est pas encore sur la branche, sa rangée part avec elle.

**Contenus.** Ubersreik : la levée des recherchés, l'offre à l'hôtel de ville. Chroniques : un tableau d'annonces dans chaque ville à poste du Guet, une
compagnie de chasseurs de primes à Altdorf, leur levée et celle des recherchés. Skeggi : rien, sans tribunal.

## Lectures et valeurs maison

- P10. Ragot demande DR +2, à Difficulté Intermédiaire (+0) ; Pistage, Intermédiaire (+0), ou Perception, Très difficile (−30). Le livre nomme les Tests sans
  Difficulté (DSLF 104 l.13). La cible n'a pas couvert ses traces : rien ne s'oppose au Pistage (LDB 09 l.411), et un seul Test
  suffit : le livre dit le Test étendu « souvent nécessaire » pour suivre une piste (LDB 09 l.413), non obligé, et DSLF 104 l.13 ne le demande pas.
- P11. Un acte de traque par tour de campagne ; le renseignement se prend au lieu de l'avis.
- P12. Délier les langues coûte 2D10 sous, d'un habitant de Bronze 1 (DSLF 096 l.9), à chaque renseignement : un jour passé, il faut payer de nouveau. L'intégrité
  de l'informateur ne se tire pas.
- P13. Une Réussite de DR +0 au tribunal trouve un mandat ; à la lettre, « equal to +SL » n'en donne aucun (DSLF 104 l.69).
- P14. Un recherché caché ne bouge pas de sa cachette.
- P15. L'avis ne dit rien de la cachette.
- P16. Au tribunal, un essai prend le tour de la compagnie (`prendLeTour`), un jour : une prise par tour, ni marche ni travail ; quatre recherchés au plus se cachent à la fois. Le livre ne borne ni l'un ni l'autre (DSLF 104 l.69).
- P17. Dénoncer le recherché à la justice sans le prendre ne rapporte rien : le livre le dit possible « parfois », sans prix ni Test (DSLF 104 l.11).
