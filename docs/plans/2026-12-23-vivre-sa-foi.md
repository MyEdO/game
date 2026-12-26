# Vivre sa foi (#7680) : plan, révision 2 (audit du neuf et jugement intégrés)

Ticket: #7680

But : un prêtre averti avant d'enfreindre un commandement reconnu, pécheur s'il persiste, absous par sa pénitence ; la
Vieille Foi jouable. Base `d227cba204`. RAW : LDB 26-35, 40, 41 ; MDG 11 ; ADE3 31, 44-45, 51-53 ; CRB 021, 052-061, 065-066.

## A. Actes reconnus, commandements, infraction (LDB 40 l.25-31)

- Un seul schéma d'acte : `acteDeMotivationSchema` (`grammaire/motivation.ts`) devient le schéma commun `acteReconnuSchema`
  (Motivation, commandements, pénitences), étendu de `cible: Condition` (target = la victime, caster = le porteur, évaluée comme `on.near.parmi`),
  `objets` (sélecteur d'objets) et `activites` (refs), chacun admis au seul déclencheur qui le porte.
- `gods.json › commandements: [{ ...acte, peche: 1|2|3 }]`, `variantes` par cœur ; tout autre commandement reste lisible au texte du dieu.
- Déclencheurs neufs, émis quand l'acte est ACCOMPLI : `onAgression` (attaque résolue, Au contact, empoignade, manœuvre, tir, sort hostile résolu contre la victime),
  `onPort` (objet porté ou pris en main), `onActivite` (Activité conclue, son id), `onAugmentation` (Augmentation achetée, sa Caractéristique).
- `sourceDeLaFoi` dans `effectSourcesOf` rend ces actes ; leur effet est l'op `sinMod` (`now` passé). Mémoire `actesReconnus` : la
  purge lit la période de CHAQUE clé, plus celle de l'acte courant (dette à fermer d'abord). Le verrou de Détermination de `acteAPayer` descend dans `sourceDeLaMotivation`.
- Verdict pur `infractionsDuGeste` à côté de `priereFeraitPecher` (`engine/magic.ts:714`) : les commandements du culte que ce geste enfreindrait, hors ceux déjà payés du jour (une fois par jour et par commandement).
- Porte : une étape de choix (`openChoice`, genre `infraction`, un applier), « Renoncer » par défaut, « Persister ». Persister CONSENT
  (clé notée au porteur) et rejoue le verbe d'origine ; le consentement fait que la porte ne se rouvre pas. Le Péché tombe à l'acte accompli, et seulement s'il
  est consenti : une charge annulée ne coûte rien, un geste jamais annoncé (IA, frappe en chaîne) non plus.
  Portes : l'aiguilleur `cliquerLeCombattant` pour tout mode qui s'en prend au combattant cliqué (attaque et ses options, sort hostile, bordée, balayage, seconde arme, tir rapide) après les refus ;
  `equiperLObjet`, `garnirLaPanoplie`, `prendreLaPanoplie` ; l'ouverture d'une Activité ; l'achat d'une Augmentation. `delegationDuPlan` écarte l'objet interdit.
- Culte lu sur les Talents POSSÉDÉS, suspendus compris (`culteDe`), `aspectDe` hérite des commandements ; `priestCult` reste aux Prières.
- `legitimeDefense` : Condition neuve, définie en donnée sur `regles.json › legitime-defense` (maison) : la cible n'est ni neutre, ni Inconsciente, ni Surprise, et l'auteur n'est pas du camp hostile.
- Écran : aperçu de l'attaque (déplacement compris), bouton « porter », Activité : une ligne « Trahit <dieu> : N Péché » au survol ; fiche : culte, Péchés, commandements reconnus et leur prix, renvoi au dieu ; Codex du dieu : la même liste.

Valeurs maison (HLD = hors légitime défense ; SD = sans défense, Inconscient) :

| Dieu | Acte | Péché | Réf |
|---|---|---|---|
| Myrmidia | s'en prendre à un humain, nain, elfe ou halfling SD, hors Chaos | 3 | LDB 28 l.38 ; AA 06 l.223 |
| Myrmidia | s'en prendre à un neutre éveillé | 2 | LDB 28 l.41 |
| Myrmidia | `extorsion`, `vol-a-la-tire`, `cambriolage`, `grand-larcin` | 1 | LDB 28 l.37 |
| Shallya | HLD, hors suivant de Nurgle ; SD | 2 ; 3 | LDB 31 l.36 ; CRB 057 l.36-37 |
| Shallya | prendre une arme autre qu'un bâton | 2 | LDB 31 l.39 ; CRB 057 l.39 |
| Shallya | `tripot` | 1 | LDB 31 l.38 |
| Ranald | HLD ; SD | 2 ; 3 | LDB 29 l.41 |
| Ranald | `rejoindre-la-guilde-des-chasseurs` | 2 | LDB 29 l.40 |
| Rhya | HLD ; SD | 2 ; 3 | LDB 30 l.39 |
| Sigmar | s'en prendre à un Nain | 2 | LDB 32 l.26 |
| Verena | HLD ; SD | 2 ; 3 | LDB 35 l.34 |
| Verena | `extorsion` | 2 | LDB 35 l.35 |
| Verena | `identite-d-emprunt`, `campagne-de-rumeurs` | 1 | LDB 35 l.32 |
| Taal | une bête HLD | 2 | LDB 33 l.47 |
| Taal | porter mailles, plates ou brigandine ; prendre poudre, ingénierie, explosifs | 1 | LDB 33 l.45-46 |
| Ulric | poudre, ingénierie, arbalète, heaume (5e : poudre seule) | 1 | LDB 34 l.43 ; CRB 060 l.41 |
| Ulric | `identite-d-emprunt`, `campagne-de-rumeurs`, vols | 1 | LDB 34 l.41 |
| Handrich | `campagne-de-rumeurs` | 1 | ADE3 31 l.25 |
| Solkan | `tripot`, `divertir-les-colons` | 1 | ADE3 45 l.8 |
| Stromfels | augmenter une autre Caractéristique avant la Force requise au Niveau suivant | 1 | MDG 11 l.72-74 |
| Vieille Foi | une bête HLD | 2 | ADE3 52 l.6 |
| Vieille Foi | `deforestation` | 2 | ADE3 52 l.5 |

Non reconnus (parole, pensée ou omission) : Manann, Morr, Evawn, Mabyn, Ringil, déesse-araignée ; Khaine n'a pas de prêtre.
Les Activités de chasse n'enfreignent rien (« pour se nourrir »).

## B. Pénitences (LDB 40 l.50, l.98-100)

- `gods.json › penitences` : actes du même schéma, un ou deux par culte prêtre (tableau ci-dessous), ouverts au prêtre qui a un Péché ou une Pénitence due.
- L'acte accompli offre un Test de Prière ; ses valeurs sont celles de l'Activité `penitence` (−1, −2 dès +4 DR), lues à elle, jamais recopiées. Une absolution par semaine, tous actes confondus, payée à l'acceptation, jamais à l'offre.
- Colère au dé des unités de TOUT Test de Prière (LDB 40 l.36), pas de la seule incantation : un lecteur au dénouement.
- Rangées de la Colère « jusqu'à une Pénitence » par `effetDurable` / `leverLEffetDurable` : 96-100 (+1 Péché par semaine due : « châtiments supplémentaires », maison), 131-135 (`onHorloge` quotidien), 136-140 (un effet par Talent, levés l'un après l'autre), 111-115 (possessions ôtées, un objet magique rendu par Pénitence).
  `suppressTalents` admet un effet durable au lieu d'une durée en jours.

| Culte | Actes |
|---|---|
| Manann | Test de Voile ; tuer un `stromfelsien` |
| Morr | tuer `mort-vivant`, `necromancien` |
| Myrmidia | Test de Commandement ; tuer `chaos` |
| Ranald | Test de Crochetage ; Activité `cambriolage` |
| Rhya | Test de Guérison ; Soin aux animaux |
| Shallya | Test de Guérison |
| Sigmar, Solkan | tuer `chaos` |
| Taal | tuer `mutants` ; Escalade |
| Ulric | tuer `homme-bete`, `hors-la-loi`, `monstres` |
| Verena | Activité `recherche-de-savoir` (et `-5e`) |
| Stromfels | Test de Natation |
| Vieille Foi | Test de Survie en extérieur |
| Handrich | Test de Marchandage |
| Evawn | Activité `vol-a-la-tire` ; Marchandage |
| Mabyn | Discrétion ; Activité `entrainement-au-combat` (et `-5e`) |
| Ringil | Divertissement |
| déesse-araignée | Survie en extérieur |

## C. Bénédiction de Conscience (LDB 41 l.76 ; CRB 066 l.77)

L'op `narrative` devient un effet qui porte la divinité du lanceur (patron `deityBan`). Le geste de la cible bénie qui enfreint un commandement de ce dieu
(`infractionsDuGeste`) passe d'abord un Test, par la garde `difficulteDeLaGardeParFM` / `etapeDeProtection` lue aussi sur l'auteur du geste, cible facultative. 4e : Force Mentale Accessible, raté = plus d'Action ;
5e : Calme (+2 DR), raté = le geste n'a pas lieu. L'échec ferme le geste (`fermerLesGestes`) jusqu'à la fin du tour en combat, jusqu'au lendemain hors combat (maison).

## D. Vieille Foi (ADE3 48-53)

- `gods.json › vieille-foi` : les 19 Bénédictions, aucun Miracle, `prieresAuChoix: { beni: 6, invocation: 1 }`, `descRef` ADE3 ; absente des temples à bâtir. Pool `cultMiracles` élargi.
- Rien d'office à l'acquisition ; la création lit les quotas de `listesDeSorts` (Magie mineure et Prières au choix) au lieu du seul `pettySpellQuotaFor` ; `pettySpells` devient les sorts choisis, chez tous ses lecteurs. PNJ compris.
- En jeu : gratuite jusqu'à 6, +1 avec Invocation ; ensuite, Invocation requise, prix du Miracle suivant, où « connus » compte les Bénédictions au-delà des six (la 2e : 100).
- Barème des sorts en donnée, par cœur : 4e (LDB 10), 5e par bandes (CRB 021), pour Magie mineure, Arcanes, Chaos, Invocation.

## E. Compétences associées (#6721)

`associatedSkills` posé sur les 57 dieux et exigé au schéma.

## Lots de code

1. D + E. 2. A. 3. B + C (après 2). Chacun : tests prouvés par mutation, Atlas. Puis scénario de test et `docs:check`.
