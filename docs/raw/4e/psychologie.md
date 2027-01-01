# Atlas RAW — Psychologie

> Référentiel autosuffisant des règles WFRP4 (RAW). Chaque règle cite `LDB NN l.X-Y` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Vue d'ensemble](#vue-densemble)
- [Test de Psychologie — principe général](#test-de-psychologie--principe-général)
- [L'accueil d'un lieu selon le Statut (We Don't Serve Your Kind)](#laccueil-dun-lieu-selon-le-statut-we-dont-serve-your-kind)
- [L'allégeance d'un groupe entre deux camps](#lallégeance-dun-groupe-entre-deux-camps)
- [Traits Psychologiques courants](#traits-psychologiques-courants)
  - [Animosité (Cible)](#animosité-cible)
  - [Peur (Indice)](#peur-indice)
  - [Terreur (Indice)](#terreur-indice)
  - [Frénésie](#frénésie)
  - [Haine (Cible)](#haine-cible)
  - [Préjugé (Cible)](#préjugé-cible)
- [Traits Psychologiques personnalisés](#traits-psychologiques-personnalisés)
  - [Amour](#amour)
  - [Camaraderie](#camaraderie)
  - [Phobie](#phobie)
  - [Trauma](#trauma)
  - [Yenlui](#yenlui)
  - [Obsessions](#obsessions)
  - [Rêves](#rêves)
- [Traits de créature psychologiques](#traits-de-créature-psychologiques)
  - [Animosité (Cible) — créature](#animosité-cible--créature)
  - [Belliqueux](#belliqueux)
  - [Effrayé (Cible)](#effrayé-cible)
  - [Frénésie — créature](#frénésie--créature)
  - [Haine (Cible) — créature](#haine-cible--créature)
  - [Immunité Psychologique](#immunité-psychologique)
  - [Nuée — immunité psy](#nuée--immunité-psy)
  - [Peur (Indice) — créature](#peur-indice--créature)
  - [Préjugé (Cible) — créature](#préjugé-cible--créature)
  - [Rage](#rage)
  - [Terreur par Taille](#terreur-par-taille)
  - [À Sang-Froid](#à-sang-froid)
- [Talents liés à la Psychologie](#talents-liés-à-la-psychologie)
  - [Contrôle de la Frénésie](#contrôle-de-la-frénésie)
  - [Effrayant](#effrayant)
  - [Frénésie (talent)](#frénésie-talent)
  - [Haine (Groupe) (talent)](#haine-groupe-talent)
  - [Vice (Cible) (talent et trait)](#vice-cible-talent-et-trait)
  - [Sans Peur (Ennemi)](#sans-peur-ennemi)
- [État Brisé — lien avec la Psychologie](#état-brisé--lien-avec-la-psychologie)
- [Détermination contre la Psychologie](#détermination-contre-la-psychologie)
- [Table récapitulative](#table-récapitulative)

---

## Vue d'ensemble

Les instincts et émotions influencent fortement la façon dont les personnages réagissent en situation. Les règles de Psychologie constituent un système de Traits qui se déclenchent à la rencontre de certains groupes ou créatures, et dont les effets sont résistés ou surmontés par un Test de **Calme** (compétence = FM + avances Calme).

> « Nos instincts et nos émotions ont une très forte influence sur la façon dont nous réagissons en fonction des circonstances. » — `LDB 21 l.5`

- Lieu, lecture recommandée, révisable (#3045) : une scène porte des Groupes (`Scene.groups`) et en est la source, en vue partout dans la scène, en combat comme hors combat (`etiquetteDeScene`) ; elle n'a ni Taille, ni Indice de statbloc, ni hostilité, ni menace, et ni un Groupe joker ni un Groupe relatif ne la visent. Lecture contraire : seuls les personnes et les créatures sont des sources.
- Objet possédé, lecture recommandée, révisable (#3045, Q4) : la fiche de la possession porte ses Groupes. Sa présence en vue déclenche la Psychologie quand un autre personnage le porte sur lui ou tient l’arme dans son set actif. Un objet dans un contenant ou détruit est absent de cette vue. Le personnage qui le porte conserve ses propres Groupes. Les Tests d’approche d’une Peur due à cette possession prennent pour position celle de son porteur tant que la possession est exposée et en vue (`LDB 21 l.27`). Un Symbole religieux porte Figures/Symboles religieux (`LDB 65 l.27`) et l’Insigne de milice porte Figures/Symboles d’autorité (`LDB 08 l.549`, `EDOC 084 l.127-128`).
- Emprises plus fines, lectures révisables sans porteur (#3045) : la magie d'une zone de sort (Q1), le feu des zones de sort (Q3), l'eau d'un terrain (Q8) et l'élément qui a presque tué le porteur d'une Animosité acquise (Q16, `ADE II 32 l.5`) n'ont aucun porteur ; le lieu porte l'étiquette par `Scene.groups`.
- Cibles de conduite, lecture révisable sans porteur de catalogue (#3629) : les Groupes qu'un statbloc définit par la conduite ou le jugement de son porteur, comme les maigrichons (`LDB 77 l.64`), les nains lâches (`MCLB 27 l.74`), les Ulricains pas assez zélés (`MCLB 37 l.55`), les créanciers, les réactionnaires et les utilisateurs de mystracine (`MCLB 51 l.139`), n'ont aucun porteur de catalogue : l'auteur les pose sur le statbloc (`CustomStatblock.groups`), et la lumière (`ZI 28 l.21`) ou le sel (`MSRC 48 l.14`) sur le lieu (`Scene.groups`). Lecture contraire : un porteur se déduit de sa carrière ou de ses possessions.
- Porteurs de catalogue, lecture recommandée, révisable (#3045) : les carrières de guerre, d'autorité et religieuses portent les Figures/Symboles du même nom (Q14 A) ; les carrières religieuses, chaque culte qui accorde des Bénédictions (par le Talent Béni), le Trait Béni et Traudl Bauer portent `religion` ; Sorcier dissident, Sorcier de village et Johen portent `sorcieres` (`LDB 08 l.1897`) ; les Humains de Middenheim et du Middenland portent `teutogen` ; les Traits Dressé, les animaux de `LDB 70 l.13-26` (chevaux, chiens, mule, poney, poulet, singe, pigeon) et le mouton et le cochon du coût de l'animal (`EDOC 041 l.96-97`) portent `animaux-domestiques` (Q7 A) ; une liste fermée de bêtes (loup, ours, araignée géante, serpent, griffon, demigriffon, vouivre, manticore, hydre, chimère, chat sauvage, lion de guerre de Chrace), avec les créatures de leur genre, porte `predateur` (`LDB 79 l.161`). La prose `maison` de chaque entrée de `groups.json` nomme ses porteurs. Lecture contraire : seule une donnée d'auteur (statbloc de scène) range un combattant dans ces Groupes.
- Porteurs du bestiaire, lecture recommandée, révisable (#3045) : chaque créature porte le Groupe de nature que son livre lui donne, sur son entrée ou par son `genre` ; hors des bêtes monstrueuses de `LDB 79`, `monstres` va à une liste fermée : arachnarok, razorgor, gueule d'effroi, preyton, cockatrice, chimère, grand taurus, léviathan, sirène, wyrm des mers, volée de noctecorbes, expérience unique du clan Moulder, et les créatures fantastiques des Terres du Sud (stégadon, cornu, carnosaure, `ZI 38 l.3`) au Zoo impérial ; baudroye, crabe boxeur, anguille mâcheprise, gargantuan, kharibde, sangsue des abysses, léviathan-phare, léviathan noir (`MDG 82 l.5`) et l'hydre d'os, bête elle aussi (`MDG 88 l.45`), en Mer des Griffes. Hors de cette liste : le stylet, poisson comestible (`MDG 84 l.39`), la syrène bleue, morte-vivante, et le brochet du Stir, le rat-loup et le rat ogre briseur d'os, que leur texte dit monstres en passant (`ZI 17 l.9`, `ZI 19 l.27`, `l.63`). Une nuée porte les Groupes de ses membres ; un PNJ au profil humain sans espèce écrite porte `humain` ; le rat géant porte `rats`, le rhinox `grandes-betes` (`ADE II 15 l.47`). Sans Groupe de nature : l'amibe (`ZI 21 l.11`), le Triton, les esprits de la nature, les élémentaires, ce qui est fabriqué par magie et les familiers, dont l'auteur pose le Groupe de leur forme sur le statbloc (`CustomStatblock.groups`). Lecture contraire : `monstres` réservé aux bêtes monstrueuses de `LDB 79`.
- Porteurs de fiche, lecture recommandée, révisable (#3045) : qui lance des sorts porte `magie` (Talents Magie des Arcanes, Magie mineure, Sorcier !, Magie du Chaos, Bénédiction de Tzeentch (`EDOC 091 l.15`), Trait Lanceur de Sorts, et Triton (`MDG 91 l.32`) ; Q1 A) ; la Magie du Chaos porte aussi le Groupe des suivants de son Dieu (Khorne, Nurgle, Slaanesh, Tzeentch) ; le porteur d'une maladie déclarée porte `maladie`, symptômes suspendus compris (Q2 A) ; un combattant *En flammes* et l'Élémentaire incarné du Feu portent `feu` (Q3 A) ; qui pratique la Démonologie, Magie des Arcanes ou Lanceur de Sorts qui nomme ce Domaine (`EDOC 098 l.31`, `LDB 79 l.73`, `LDB 50 l.9`), porte `demonologue` (`EDOC 105 l.28`) ; le Trait Béni porte les Groupes de son culte, comme le Talent. Un État ou une maladie porte son Groupe tant qu'il dure (`groupesDe`). Coupé : le Démoniste (`LDB 08 l.3383`), qui n'octroie pas le Domaine. Un sorcier qui se cache reste perçu `magie` (`groupesPercus` ne retire que les Groupes des Traits dissimulés). Lecture contraire : seuls les Traits de créature portent ces Groupes.

**Sources RAW** :
- `LDB 21 l.5-11` — introduction générale

**Voir aussi** : État *Brisé* (`etats.md`), Détermination (`destin.md`)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologievue-d-ensemble)

---

## Test de Psychologie — principe général

### Règle

#### Le Test › Test de Psychologie

**Face à ce qui déclenche un Trait Psychologique**, fais un Test de Calme au début du Round. Le MJ en fixe la Difficulté. (LDB 21 l.9)

- **Réussi** : le Trait ne t'affecte pas de toute la rencontre, sauf si les circonstances changent. (LDB 21 l.9)
- **Raté** : tu subis le Trait. (LDB 21 l.9)

### Preuves

Lorsqu'un personnage est exposé à un Trait Psychologique, il peut tenter de résister en réussissant un **Test de Calme** au début du Round. La Difficulté est déterminée par le MJ.

> « Sur un succès, les effets sont annulés jusqu'à la fin de la rencontre, même si d'autres Tests peuvent être nécessaires si les circonstances changent. » — `LDB 21 l.9`

La mécanique exacte (Test simple ou étendu, Indice à surmonter) varie selon le Trait (détaillée ci-après pour chacun).

**Sources RAW** :
- `LDB 21 l.7-11` — principe général + exemple Animosité d'un nain face à des elfes

**Implémente :** [État calculé](../implemente.generated.md#4epsychologietest-de-psychologie-principe-general)

---

## Mort héroïque (option)

### Règle

#### Tenir bon › Le souvenir d'une mort héroïque <!-- option: Le souvenir d'une mort héroïque -->

**Tu as vu un compagnon mourir en héros**, par exemple en se sacrifiant pour vous. Dans une situation qui y ressemble, tu as +20 à tes Tests de Psychologie. (GMB 23 l.23)

**Exemple :** Daenar a retenu seule des peaux-vertes pour laisser fuir le groupe. Des mois plus tard, les siens sont de nouveau encerclés par des peaux-vertes : ils ont le bonus. (GMB 23 l.25)

### Preuves

Qui assiste à une mort héroïque en garde le souvenir : dans une situation semblable, il gagne **+20** à ses Tests de Psychologie.

> « *When a Character encounters a situation similar to the heroic death, they gain a +20 bonus to Psychology Tests as they recall the heroic deed.* » — `GMB 23 l.23`

Règle optionnelle `mort-heroique`, inactive par défaut. Le livre laisse au meneur ce qu'est une mort héroïque et une situation semblable. Valeurs maison, révisables (#7488) :
- Mort héroïque : le joueur du mort la déclare, à sa mort en combat ; un siège sans joueur la déclare toujours. Sans témoin, ou face à des adversaires sans Groupe, la question ne se pose pas.
- Témoin : un personnage joueur du même camp, en action, qui a le mort en Ligne de Vue. Un Homme de main n'en est pas un.
- Situation semblable : un Test de Psychologie contre une source de l'un des Groupes perçus des adversaires présents à la mort. L'exemple du livre le fait des Peaux-Vertes (`GMB 23 l.25`).
- Le souvenir dure toujours, et deux souvenirs face au même ennemi ne s'ajoutent pas.

> « There are a few instances where Character death is the most interesting thing that could happen to them. These moments should come with buy-in from the Player controlling that Character. In this case, a Player should feel empowered, if they so wish, to ignore their Fate Points, and accept that their Character's story has come to an end. The three most obvious examples are: **self-sacrifice**, **prophetic**, and **no-way-out** deaths. » — GMB 23 l.5

**Sources RAW** :
- `GMB 23 l.23-25` — option et exemple

**Voir aussi** : Destin (`destin.md`)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiemort-heroique-option)

---

## L'accueil d'un lieu selon le Statut (We Don't Serve Your Kind)

Un lieu a un Statut, et parfois l'étiquette d'un Groupe social. Ses gens du même Statut portent une Psychologie envers le visiteur qui n'est pas des leurs.

> « *In this way, places and situations can have a Status as well, and even have an Etiquette Social Group attached to them (**WFRP**, page 137), though these are only reserved for special scenes. When present, any NPCs who match the location**'**s Status count as being subject to a Psychology (**WFRP**, page 190) against non-members.* » — `GMB 33 l.23`

> « *If the space includes an Etiquette that the Character lacks, count their Status as one step removed, in either direction, for the purposes of the above. If this would make a Status three steps removed (e.g. a Gold Status Character moving into a Brass Status space with the Criminal Etiquette), then the occupants of that space gain Hatred instead.* » — `GMB 33 l.25`

| Statut du lieu | Visiteur Bronze | Visiteur Argent | Visiteur Or |
|---|---|---|---|
| Bronze | – | Préjugé | Animosité |
| Argent | Préjugé | – | Préjugé |
| Or | Animosité | Préjugé | – |

(`GMB 33 l.39-45`)

> « *Characters who comport themselves well, and strive to fit into the new crowd, may eventually develop a reputation with a specific space, and forgo these penalties, but this is rare and unlikely. Additionally, if members of the Character**'**s Status discover these transgressions, there may be negative effects within one**'**s own community.* » — `GMB 33 l.35`

> « *Also note that people of lower Status are unlikely to publicly attack people of higher Status, as this brings with it a lot of dangerous complications.* » — `GMB 33 l.37`

Le lieu est un établissement de la carte (`PlaceService.echelon`, `savoirVivre`, `habitue`, `accueil`), sa table est au catalogue (`accueil-selon-le-statut`). Valeurs maison, révisables (#7489) :
- Groupe aux Statuts mêlés : chaque personnage a son accueil.
- Étiquette manquante à écart nul : un cran, donc Préjugé.
- Un Statut montré par un déguisement, ou une identité d'emprunt établie dans la région (`LDB 10 l.568`), compte au plus petit écart.
- Un cran d'écart en 5e, qui n'a pas de Préjugé : sans effet, et rien n'est annoncé.
- PNJ sans carrière, donc sans Statut : il ne réagit pas.
- Réputation gagnée dans un lieu (l.35) : une Condition que l'auteur écrit (`habitue`).
- Gens modestes face à un puissant (l.37) : aucune agression ne naît de l'accueil seul.
- Statut changé pendant un combat : sans effet jusqu'à sa fin.

Omissions : le Statut d'une « situation » (l.23), dont rien en jeu ne porte la durée ; le tort dans sa propre communauté (l.35), que le livre ne chiffre pas.

**Sources RAW** :
- `GMB 33 l.19-25` — le Statut d'un lieu, l'étiquette, la Haine à trois crans
- `GMB 33 l.35-37` — la réputation, les gens modestes face aux puissants
- `GMB 33 l.39-45` — table du visiteur
- `LDB 21 l.9, l.19-21, l.39, l.45-50` — les trois Traits et leur Calme

**Voir aussi** : [Animosité](#animosité-cible), [Haine](#haine-cible), [Préjugé](#préjugé-cible), Statut ([`carrieres.md`](carrieres.md#statut))
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiel-accueil-d-un-lieu-selon-le-statut-we-don-t-serve-your-kind)

---

## L'allégeance d'un groupe entre deux camps

### Règle

#### Être perçu comme d'un camp › Le score du groupe

- Le groupe a **un seul score**, entre deux camps. Il monte quand il défend ouvertement les intérêts sigmarites, et descend quand il défend ceux des Ulricains. (EER 007 l.226)
- Le camp est **politique**, pas religieux : Middenheim, le Middenland et Talabheim d'un côté ; l'Ostland, le Reikland, Averheim et Nuln de l'autre. (EER 007 l.228)
- Un groupe qui a vécu la campagne depuis son début commence à **−2**. (EER 007 l.230)
- Le score modifie **tous les Tests de Sociabilité** du groupe, selon le camp de la personne en face. (EER 007 l.226)

Table : EER 007 l.234-240

### Preuves

> « S'ils se montrent ouvertement militants, cela fait monter ou descendre leur score dans le tableau ci-dessous. Selon à quel point les Personnages sont perçus comme militants, ils appliquent des modificateurs aux Tests de Sociabilité basés sur ce tableau. » — `EER 007 l.226`

> « Si les Personnages ont suivi l'intrigue de L'Ennemi Intérieur plus ou moins telle qu'elle est écrite, ils commencent avec un score de –2 » — `EER 007 l.230`

Le score est la jauge `allegeance` (`src/data/jauges.json`), de porteur `campagne` ; l'op `jauge` à `groupe` la déplace, et la Condition `jaugeDeCampagne` lit son palier. Valeurs maison, révisables (#7486) :
- L'interlocuteur se juge au camp qu'il laisse voir (`groupesPercus`) : un camp dissimulé ne compte pas.
- « Neutres » désigne toute personne qui n'est d'aucun des quatre camps du tableau.
- Sans personne en face, aucun modificateur.

Ce que chaque acte déplace n'est pas chiffré par le livre : c'est une valeur de la campagne.

**Sources RAW** :
- `EER 007 l.222-230` — ce que mesure le score, ses camps, son départ
- `EER 007 l.232-240` — les cinq rangées et leurs modificateurs

**Voir aussi** : [Suivre la réputation](intrigue.md#suivre-la-réputation-tracking-reputation)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiel-allegeance-d-un-groupe-entre-deux-camps)

---

## Traits Psychologiques courants

### Règle

#### Peur et Terreur › Peur

**Sa valeur (Indice)** est le total de DR à atteindre, avec un Test étendu de Calme à la fin de chaque Round. Tant que tu n'y es pas, tu as Peur. (LDB 21 l.25)

**Tant que tu as Peur** : (LDB 21 l.27)

- −1 DR à tous tes Tests liés à ce qui te fait Peur. (LDB 21 l.27)
- Pour t'en approcher, réussis d'abord un Test de Calme Intermédiaire (+0). (LDB 21 l.27)
- S'il s'approche de toi, réussis un Test de Calme Intermédiaire (+0) ou gagne un État *Brisé*. (LDB 21 l.27)

#### Peur et Terreur › Terreur

1. **À la première rencontre**, fais un Test de Calme. (LDB 21 l.54)
2. **Raté** : gagne autant d'États *Brisé* que l'Indice de Terreur, plus 1 par DR négatif. Réussi : rien. (LDB 21 l.54)
3. **Ensuite, la créature te fait Peur**, avec le même Indice. (LDB 21 l.56)

#### Contre un groupe › Animosité (Cible)

**À chaque rencontre avec le groupe visé**, fais un Test de Psychologie. (LDB 21 l.19)

- **Réussi** : −20 à tes Tests de Sociabilité envers lui. (LDB 21 l.19)
- **Raté** : tu dois t'en prendre à lui tout de suite, par des mots ou des coups, avec +1 DR quand tu le fais. (LDB 21 l.19, LDB 21 l.21)

**Pour t'arrêter** : réussis un nouveau Test à la fin d'un Round. Sinon cela cesse quand le groupe est calmé ou hors de vue, ou quand tu deviens *Sonné*, *Inconscient*, ou subis un autre Trait Psychologique. (LDB 21 l.19)

**La Peur et la Terreur** annulent l'Animosité. (LDB 21 l.21)

#### Contre un groupe › Haine (Cible)

**À chaque rencontre avec le groupe haï**, fais un Test de Psychologie. Raté, tu dois tout faire pour le détruire, vite et violemment. (LDB 21 l.39, LDB 21 l.41)

**Tant que la Haine te tient** : (LDB 21 l.41)

- +1 DR à tes Tests de combat contre ce groupe. (LDB 21 l.41)
- Il ne peut ni te faire Peur ni t'intimider. La Terreur agit encore. (LDB 21 l.41)

**Pour t'arrêter** : réussis un nouveau Test à la fin d'un Round. Sinon cela cesse quand tout le groupe en vue est mort ou parti, ou quand tu deviens *Inconscient*. (LDB 21 l.39)

#### Contre un groupe › Préjugé (Cible)

**À chaque rencontre avec le groupe visé**, fais un Test de Psychologie. (LDB 21 l.48)

- **Réussi** : −10 à tes Tests de Sociabilité envers lui. (LDB 21 l.48)
- **Raté** : tu dois l'insulter haut et fort. (LDB 21 l.48, LDB 21 l.50)

**Pour t'arrêter** : réussis un nouveau Test à partir du Round suivant. Sinon cela cesse quand le groupe est parti, ou quand tu deviens *Sonné*, *Inconscient*, ou subis un autre Trait Psychologique. (LDB 21 l.48)

#### Se déchaîner › Frénésie

**Pour entrer en Frénésie** : réussis un Test de Force Mentale. (LDB 21 l.31)

**Tant que tu es en Frénésie** : (LDB 21 l.33)

- Aucun autre Trait Psychologique ne t'affecte. (LDB 21 l.33)
- +1 à ton Bonus de Force. (LDB 21 l.33)
- Une attaque de Corps à corps gratuite par Round. (LDB 21 l.33)
- Tu fonces sur l'ennemi en vue le plus proche. Ta seule Action : l'attaquer, ou un Test d'Athlétisme pour l'atteindre plus vite. (LDB 21 l.33)
- Tu ne fuis ni ne bats en retraite. (LDB 21 l.33)

**Elle cesse** quand tous les ennemis en vue sont neutralisés, ou quand tu deviens *Sonné* ou *Inconscient*. Tu gagnes alors un État *Exténué*. (LDB 21 l.35)

### Preuves

### Animosité (Cible)

**Déclencheur** : rencontrer un membre du groupe-Cible (« nordlanders », « hommes-bêtes »…).

**Test de Psychologie** : Test de **Calme** (Difficulté MJ) au début du Round.

**Sur un succès** : marmonnements possibles, mais seulement **-20** aux Tests de Sociabilité envers ce groupe.

**Sur un échec** : *Animosité* (l'État actif).

**Effets de l'*Animosité* active** :
- Doit immédiatement s'en prendre au groupe (verbalement ou physiquement selon les circonstances).
- **+1 DR** à tous les Tests impliquant ce groupe (social ou physique).
- *Animosité* est annulé par *Peur* et *Terreur*.

**Fin de l'*Animosité*** : à la fin de chaque Round suivant, *peut* tenter un nouveau Test de Psychologie. Sans nouveau test, les effets cessent naturellement lorsque :
- tous les membres du groupe en Ligne de Vue se sont calmés ou ont disparu, OU
- le personnage gagne l'État *Sonné* ou *Inconscient*, OU
- il tombe sous le coup d'un autre effet psychologique.

- Calmé, lecture recommandée, révisable (#3045) : un membre hors d'action ou Brisé s'est calmé ; un membre en action reste hostile s'il est agressif envers le porteur (`agressifEnvers` : adversaire déclaré, Engagé avec lui, ou l'ayant attaqué ce Round ; Q11 A), sinon il s'est calmé (`cibleEnVue` à `hostiles`). Lecture contraire : seules la fuite et la reddition calment.
- Fin naturelle, lecture recommandée, révisable (#3045) : l'affliction se désactive et garde son marqueur de rencontre (`LDB 21 l.9`), si bien que le Groupe ne redéclenche aucun Test dans la même rencontre. Lecture contraire : un membre du Groupe qui entre ensuite en vue redéclenche un Test.
- Moment, lecture recommandée, révisable (#3045) : la Ligne de Vue se juge à la fin de chaque Round, au moment du nouveau Test (`trigger: onRoundEnd`, Condition `cibleEnVue`) ; un État gagné en combat finit l'affliction sur-le-champ (`trigger: onGainCondition`, qui ne joue qu'en combat). Lecture contraire : la Ligne de Vue se juge à tout instant.

> « Vous gagnez également +1 DR dès que vous vous en prenez au groupe, que cela soit socialement ou physiquement. *Animosité* est annulé par *Peur* et *Terreur*. » — `LDB 21 l.21`

**Acquise sur un Destin dépensé** (ADE II, règle optionnelle `psycho-acquisition-optionnelle`) :

> « Si la cible est un membre de la propre Race du Personnage, il obtient une *Animosité* envers les Reiklanders, les miliciens, les nains impériaux, etc., plutôt que juste les humains ou les nains. Si la cible est un membre d'une autre Race, le Personnage est plus susceptible de développer une *Animosité* pour la Race entière, par exemple les nains, les humains, les orcs ou les elfes. » — `ADE II 32 l.5`

- Les Races sont les Groupes à marqueur `race` (`racesDe`) : celles du porteur se lisent sur son appartenance, celles du tueur sur sa vue perçue (`groupesPercus`) ; ses sous-groupes sont ses Groupes perçus hors Race (`ciblesDAnimositeAcquise`) ; les candidats suivent l'ordre de `groups.json`.
- Animosité déjà possédée envers la Cible retenue, sur la fiche ou suspendue par un effet : la *Haine* remplace toutes ses instances (`traitAcquis`, « celle-ci devient de la *Haine* », `ADE II 32 l.5`) ; l'étape `cibleAcquise` dit, à chaque Cible, le Trait qu'elle donnera.
- *Haine* déjà possédée envers la Cible retenue, lecture recommandée, révisable (#3045) : l'Animosité s'acquiert à côté de la *Haine*. Lecture contraire : la *Haine* l'absorbe et rien ne s'acquiert.
- *Haine* qui remplace une Animosité suspendue par un effet ou accordée pour une durée, lecture recommandée, révisable (#3045) : elle se pose sur la fiche, permanente et non suspendue, et l'affliction active de l'Animosité remplacée se désactive (`desactiverLAfflictionSansTrait`). Lecture contraire : la *Haine* hérite de la suspension ou de la durée de l'Animosité.
- Tueur de la Race du Personnage : le joueur choisit parmi ses sous-groupes, à l'étape `cibleAcquise` ; un porteur non surfacé prend le premier dans l'ordre de `groups.json`.
- Tueur d'une autre Race, lecture recommandée, révisable (#3045) : le joueur choisit entre sa Race et ses sous-groupes ; un porteur non surfacé prend la Race. Lecture contraire : la Race seule.
- Tueur sans sous-groupe, lecture révisable (#3045) : de même Race, l'individu (« en prenant pour cible l'individu ou l'élément qui l'a presque tué », `ADE II 32 l.5`) ; d'une autre Race, la Race. Lecture contraire : de même Race, la Race.
- Tueur sans Race, lecture révisable (#3045) : ses Groupes perçus au choix, sinon l'individu. Lecture contraire : toujours l'individu.

**Sources RAW** :
- `LDB 21 l.17-21` — définition complète d'Animosité, effets actifs, conditions de fin
- `ADE II 32 l.5` — Animosité acquise sur un Destin dépensé, Haine sur une Animosité déjà possédée

**Voir aussi** : Haine (Cible), Préjugé (Cible)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologieanimosite-cible)

---

### Peur (Indice)

**Déclencheur** : présence d'une créature ou situation possédant un *Indice* de Peur.

**Test** : Test **étendu** de **Calme** (Intermédiaire +0 par défaut), une fois par Round.

**Mécanique** : le DR cumulé (de Round en Round) doit atteindre ou dépasser l'*Indice* de Peur pour vaincre la Peur.

> « La *Peur* représente une aversion extrême pour quelque chose. Les créatures qui causent la *Peur* possèdent un *Indice* de *Peur* ; cette valeur représente le DR que vous devez atteindre lorsque vous effectuez votre Test étendu de Calme pour vaincre cette *Peur*. » — `LDB 21 l.25`

- Moment, lecture recommandée, révisable (#3045) : la Peur pèse dès la rencontre (« Tant que ce n'est pas le cas, vous êtes sujet à la *Peur* », `LDB 21 l.25`), posée sans Test au début du Round ; son Test étendu, premier compris, se joue à la fin de chaque Round, de même pour la Peur héritée d'une Terreur (`LDB 21 l.56`). Une source apparue en cours de Round se pose et se teste à la fin de ce Round. Lecture contraire : le premier Test se joue à la rencontre, au début du Round.

**Effets tant que sous Peur** :
- **-1 DR** à tous les Tests en rapport avec la source de la Peur.
- Impossible de se rapprocher de la source sans réussir un **Test de Calme Intermédiaire (+0)**.
- Si la source s'approche : Test de **Calme Intermédiaire (+0)** ou gain d'un **État Brisé**.

> « Lorsque vous êtes sous le coup de la *Peur*, vous subissez -1 DR à tous les Tests en rapport avec la source de votre peur. Vous êtes incapable de vous rapprocher de ce qui provoque cette *Peur* à moins de réussir un Test de **Calme Intermédiaire (+0)**. Si la source de votre *Peur* se rapproche de vous, vous devez réussir un Test de **Calme Intermédiaire (+0)** ou gagner un État *Brisé*. » — `LDB 21 l.27`

- Fin à la chute de la source, lecture existante, révisable (#3045) : le texte ne nomme aucune fin hors du Test étendu ; une Peur (une Terreur devenue Peur comprise) causée par une créature finit dès que celle-ci est hors d'action, Inconscient compris (`clearPsychOf`). Lecture contraire : seul le Test étendu réussi la finit (`LDB 21 l.25`), une source hors d'action restant source de Peur.

**Sources RAW** :
- `LDB 21 l.23-27` — définition, Test étendu, effets sous Peur, approche de la source

**Voir aussi** : Terreur (Indice), État Brisé (`etats.md`)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiepeur-indice)

---

### Terreur (Indice)

**Déclencheur** : première rencontre avec une créature qui inspire la Terreur.

**Test** : Test de **Calme** (Intermédiaire +0) — **une seule fois** à la première rencontre.

**Sur un succès** : aucun effet supplémentaire dû à la Terreur. La créature cause ensuite la *Peur* d'Indice équivalent.

**Sur un échec** : gain d'un nombre d'États **Brisé** égal à l'*Indice* de Terreur **+ les DR négatifs** (DR < 0).

> « Sur un succès, vous ne subissez aucun effet supplémentaire à cause de la *Terreur*. Sur un échec, vous gagnez autant d'États *Brisé* que l'*Indice* de *Terreur* de la créature, auquel vous rajoutez les DR inférieurs à 0. » — `LDB 21 l.54`

**Après le test** (succès ou échec) : la créature cause la *Peur* avec un *Indice* de Peur équivalent à son *Indice* de Terreur.

> « Une fois ce Test de Psychologie effectué, la créature cause la *Peur*, avec un *Indice* de *Peur* équivalent à son *Indice* de *Terreur*. » — `LDB 21 l.56`

**Sources RAW** :
- `LDB 21 l.54-56` — déclencheur, test unique, calcul des États Brisé, transition vers Peur

**Voir aussi** : Peur (Indice), État Brisé (`etats.md`)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologieterreur-indice)

---

### Frénésie

**Déclencheur** : le personnage choisit d'entrer en Frénésie par un **Test de Force Mentale**. La difficulté d’entrée est une [règle maison](../../regles-optionnelles.md) (`frenesie-difficulte`).

> « Vous pouvez, par le biais d'un Test de Force Mentale, vous mettre dans un état psychologique dans lequel vous allez vous surmotiver, mordre votre bouclier, etc. Sur un succès, vous entrez en *Frénésie*. » — `LDB 21 l.31`

**Effets en Frénésie** :
- Immunité à **tous les autres Traits Psychologiques**.
- Impossible de fuir ou de battre en retraite.
- Obligation de se déplacer au maximum vers l'ennemi le plus proche en Ligne de Vue pour l'attaquer.
- La seule Action possible est un Test de **Capacité de Combat** ou un Test d'**Athlétisme** (pour atteindre l'ennemi).
- **Attaque gratuite de Corps à corps** supplémentaire par Round.
- **+1 Bonus de Force** (grâce à la férocité).

> « Tant que vous êtes en *Frénésie*, vous êtes immunisé à tous les autres Traits Psychologiques, et sous aucun prétexte vous ne fuirez, ni ne battrez en retraite. À l'inverse, vous devez vous déplacer à votre maximum en direction de l'ennemi le plus proche dans votre Ligne de Vue pour l'attaquer. La seule Action possible est un Test de **Capacité de Combat** ou un Test d'**Athlétisme** pour atteindre votre ennemi le plus rapidement possible. De plus, vous pouvez effectuer un Test de **Capacité de Combat** gratuit chaque Round car vous vous lancez à corps perdu dans votre attaque. Enfin, vous gagnez un Bonus de Force de +1 grâce à votre férocité. » — `LDB 21 l.33`

**Fin de la Frénésie** : quand tous les ennemis en Ligne de Vue sont neutralisés, OU gain d'un État *Sonné* ou *Inconscient*.

**Conséquence** : à la fin de la Frénésie, gain immédiat de l'État **Exténué**.

> « Vous restez en *Frénésie* jusqu'à ce que tous les ennemis dans votre Ligne de Vue soient neutralisés ou que vous gagniez l'État *Sonné* ou *Inconscient*. Dès que votre *Frénésie* s'achève, vous gagnez l'État *Exténué*. » — `LDB 21 l.35`

**Sources RAW** :
- `LDB 21 l.29-33` — déclencheur, Test de FM, effets complets, conditions de fin, gain Exténué

**Voir aussi** : Talent Frénésie, Talent Contrôle de la Frénésie, État Exténué (`etats.md`)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiefrenesie)

---

### Haine (Cible)

**Déclencheur** : rencontrer un membre du groupe haï.

**Test** : Test de **Calme** (Difficulté MJ). Sur un succès, le personnage peut interagir normalement malgré ses sentiments (il n'interagira « jamais » volontiers, mais le Test le retient).

**Sur un échec** : *Haine* active.

**Effets de la *Haine* active** :
- Doit faire tout son possible pour **détruire le groupe haï**, le plus rapidement et violemment possible.
- **+1 DR** à tous les Tests de Combat contre ce groupe.
- **Immunité à *Peur* et *Intimidation*** causées par ce groupe (mais **pas** à *Terreur*).

**Fin de la Haine** : à la fin de chaque Round suivant, *peut* tenter un autre Test de Psychologie. Sans test, les effets cessent lorsque tous les membres en Ligne de Vue sont morts ou ont disparu, ou que le personnage gagne l'État *Inconscient*.

- Disparu, lecture recommandée, révisable (#3045) : seuls comptent les membres dans la Ligne de Vue du porteur au moment où elle se juge, si bien qu'un membre qui en sort ne la retient plus ; un membre Inconscient n'est ni mort ni disparu, il reste en vue ; un membre mort, rendu ou sorti de la rencontre a disparu (`cibleEnVue`). Lecture contraire : tout membre hors d'action a disparu.
- Fin naturelle, lecture recommandée, révisable (#3045) : l'affliction se désactive et garde son marqueur de rencontre (`LDB 21 l.9`), si bien que le Groupe ne redéclenche aucun Test dans la même rencontre. Lecture contraire : un membre du Groupe qui entre ensuite en vue redéclenche un Test.
- Moment, lecture recommandée, révisable (#3045) : la Ligne de Vue se juge à la fin de chaque Round, au moment du nouveau Test (`trigger: onRoundEnd`, Condition `cibleEnVue`) ; un État gagné en combat finit l'affliction sur-le-champ (`trigger: onGainCondition`, qui ne joue qu'en combat). Lecture contraire : la Ligne de Vue se juge à tout instant.

> « Tant que vous ressentez de la *Haine*, vous devez faire tout ce qui est en votre pouvoir pour détruire le groupe haï, et ce, le plus rapidement et de manière la plus violente possible. Vous gagnez +1 DR à tous vos Tests de Combat effectués contre le groupe en question, et êtes immunisé à *Peur* et *Intimidation* (mais pas *Terreur*) causés par ceux de ce groupe. » — `LDB 21 l.41`

**Sources RAW** :
- `LDB 21 l.37-39` — définition, déclencheur, Test, effets, immunités partielles, conditions de fin

**Voir aussi** : Talent Haine (Groupe)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiehaine-cible)

---

### Préjugé (Cible)

**Déclencheur** : rencontrer un membre du groupe ciblé.

**Test** : Test de **Calme** (Difficulté MJ).

**Sur un succès** : froncements de sourcils possibles, mais comportement normal ; seulement **-10** aux Tests de Sociabilité envers ce groupe.

**Sur un échec** : *Préjugés* actifs → doit copieusement insulter la Cible à haute et intelligible voix.

**Fin des Préjugés** : à partir du Round suivant, peut tenter un nouveau Test. Sinon, cessent d'eux-mêmes lorsque tous les membres du groupe en Ligne de Vue ont disparu, que le personnage gagne l'État *Sonné* ou *Inconscient*, ou tombe sous un autre Trait Psychologique.

- Nouveau Test, lecture recommandée, révisable (#3045) : au début de chaque Round qui suit le déclenchement (« À partir du Round qui suivra », `LDB 21 l.48` ; `retestAt` absent), là où l'Animosité et la Haine se re-testent à la fin (`retestAt: roundEnd`, `LDB 21 l.19`, `l.39`). Lecture contraire : à la fin de chaque Round suivant, comme elles.

- Disparu, lecture recommandée, révisable (#3045) : seuls comptent les membres dans la Ligne de Vue du porteur au moment où elle se juge, si bien qu'un membre qui en sort ne la retient plus ; un membre Inconscient n'est ni mort ni disparu, il reste en vue ; un membre mort, rendu ou sorti de la rencontre a disparu (`cibleEnVue`). Lecture contraire : tout membre hors d'action a disparu.
- « Qui étaient dans votre Ligne de Vue » (`LDB 21 l.48`), lecture recommandée, révisable (#3045) : les membres dans la Ligne de Vue ACTUELLE du porteur, comme pour l'Animosité et la Haine. Lecture contraire : les membres vus au déclenchement, qui retiennent le Préjugé où qu'ils soient tant qu'ils n'ont pas disparu.
- Fin naturelle, lecture recommandée, révisable (#3045) : l'affliction se désactive et garde son marqueur de rencontre (`LDB 21 l.9`), si bien que le Groupe ne redéclenche aucun Test dans la même rencontre. Lecture contraire : un membre du Groupe qui entre ensuite en vue redéclenche un Test.
- Moment, lecture recommandée, révisable (#3045) : la Ligne de Vue se juge à la fin de chaque Round, au moment du nouveau Test (`trigger: onRoundEnd`, Condition `cibleEnVue`) ; un État gagné en combat finit l'affliction sur-le-champ (`trigger: onGainCondition`, qui ne joue qu'en combat). Lecture contraire : la Ligne de Vue se juge à tout instant.

**Sources RAW** :
- `LDB 21 l.43-50` — définition, succès/échec, comportement obligatoire, conditions de fin

**Préjugé (Étrangers)**, lecture recommandée, révisable (#3045) : le Groupe relatif `etranger` (`VDM 31 l.22` ; `relatif: etrangersAuPorteur`) vise tout combattant hors du camp du porteur et que ne vise pas un de ses liens (Amour, Camaraderie : `triggerOn: threatened`, `LDB 21 l.75`, `l.81`) ; le « groupe » d'un PNJ est son camp. Un interlocuteur de Test social est étranger, sauf si ses Groupes sont visés par un de ces liens (Q15 A). Lecture contraire : les non-natifs de la région de la scène.

**Implémente :** [État calculé](../implemente.generated.md#4epsychologieprejuge-cible)

---

## Traits Psychologiques personnalisés

### Règle

#### Liens et traumatismes › Amour et Camaraderie

- **Amour** : tu dois aider la personne aimée si on la menace. En la défendant, tu ne crains ni la Peur ni l'Intimidation, avec +1 DR à tes Tests. (LDB 21 l.75)
- **Camaraderie** : tu dois aider le groupe visé si on le menace, avec +1 DR aux Tests faits pour le défendre. (LDB 21 l.81)

#### Liens et traumatismes › Phobie et Trauma

- **Phobie** : l'objet de ta phobie te fait Peur 1, ou plus si elle est très forte. (LDB 21 l.87)
- **Trauma** : la table choisit ce qu'il fait : cauchemars, souvenirs qui reviennent, Haine d'un groupe, Phobie… (LDB 21 l.93)

**Exemple de Trauma, le feu.** Devant quelqu'un *En Flammes*, Test de Calme Intermédiaire (+0). Raté : un État *Sonné*, plus 1 par DR négatif. Chaque nuit, Test de Calme Facile (+40) ; raté : un État *Exténué*. (LDB 21 l.95)

#### Gagner ou perdre un Trait › Inventer un Trait

**Décide ce qui le déclenche et ce qu'il fait**, par exemple : (LDB 21 l.64)

- +1 ou −1 DR à certains Tests. (LDB 21 l.66)
- Une immunité à d'autres Traits Psychologiques. (LDB 21 l.67)
- Une Action ou un Mouvement imposés ou interdits. (LDB 21 l.68)
- Des États gagnés. (LDB 21 l.69)

**Assure-toi avant** que le sujet ne gêne personne à la table. (LDB 21 l.60)

#### Gagner ou perdre un Trait › En cours de partie <!-- option: Gagner un Trait en cours de partie -->

**Phobie.** À chaque Terreur ratée, note tes États *Brisé*. Quand le total atteint ton Bonus de Force Mentale, gagne une *Phobie*, une Peur 1 liée à ce qui t'a terrorisé, et remets le compte à zéro. (ADE II 31 l.5, ADE II 31 l.7)

**Animosité.** Après avoir dépensé un Point de Destin pour survivre, réussis un Test de Calme Intermédiaire (+0) ou gagne une *Animosité* envers ce qui a failli te tuer. Si tu l'avais déjà, elle devient de la *Haine*. (ADE II 32 l.5)

**Trauma.** Si l'une de tes Ambitions devient impossible sous tes yeux, réussis un Test de Calme Accessible (+20) ou gagne un *Trauma*, à inventer avec la table. (ADE II 33 l.7)

**Perdre un Trait.** Le MJ peut t'en retirer un si tu l'as bien joué. Tu peux aussi en retirer un au lieu de regagner un Point de Résilience. (ADE II 34 l.5)

### Preuves

Le LDB propose des exemples de Traits personnalisés que le MJ peut créer pour ses scénarios. Les Traits ci-dessous en font partie.

### Amour

Reflète une très forte relation émotionnelle (romantique, familiale, amitié profonde).

**Obligation** : venir en aide à la personne aimée si elle est menacée physiquement ou verbalement.

**Bénéfices** :
- Immunité à *Peur* et *Intimidation* tant que le personnage défend les êtres aimés.
- **+1 DR** à tous les Tests en rapport avec cette défense.

**Sources RAW** :
- `LDB 21 l.73-77` — définition et effets

**Implémente :** [État calculé](../implemente.generated.md#4epsychologieamour)

---

### Camaraderie

Sentiments positifs envers un groupe d'individus.

**Obligation** : leur venir en aide si le groupe est menacé.

**Bénéfice** : **+1 DR** lors des Tests effectués pour défendre ce groupe.

**Sources RAW** :
- `LDB 21 l.79-83` — définition et effets

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiecamaraderie)

---

### Phobie

Peur spécifique envers un Type de créature, un objet ou une situation.

**Règle** : traiter l'objet de la Phobie comme causant **Peur 1** (Indice augmentable si la Phobie est particulièrement forte).

**Phobie du noir** (ADE II, règle optionnelle `psycho-acquisition-optionnelle`) :

> « Cette *Phobie* est liée à la cause de la *Terreur* qu'il a subi le plus récemment ou le plus souvent. Elle doit avoir un rapport avec une créature ou une situation que le Personnage peut rencontrer fréquemment. » — `ADE II 31 l.5`

- Seul un combattant qui suit les règles de Personnage mémorise (`followsCharacterRules` : un héros, sous contrôle de l'IA compris, ou un PNJ modélisé qui les déclare ; « Personnages », `ADE II 30 l.5`, ADE II 31 l.5) ; un autre PNJ ne mémorise aucune Terreur.
- Chaque Terreur subie se mémorise avec ses États *Brisé* et les Groupes perçus de sa cause (`Combatant.terreursSubies`), par un seul point d'écriture (`subirLaTerreur`) qu'empruntent la passe de Round d'un combattant en combat (rangée surfacée ou jet sans pilote) et la rencontre hors combat, où la cause est le PNJ de la scène qui la porte ; la Phobie vient quand leur cumul atteint le Bonus de Force Mentale, et la mémoire se vide dès la Phobie acquise, avant même le choix de sa Cible (`ADE II 31 l.7`).
- Lecture recommandée, révisable (#3045) : le joueur choisit, à l'étape `cibleAcquise`, entre les Groupes de la cause la plus récente et les Groupes les plus fréquents des causes, tous les ex æquo compris (`ciblesDePhobieDuNoir`), dans l'ordre de `groups.json` ; un porteur non surfacé prend le premier Groupe de la plus récente, ou, si elle n'en offre aucun, le premier des plus fréquents. Lecture contraire : toujours la cause la plus récente ; ou, à fréquence égale, aucun Groupe n'est « le plus souvent » subi et seule la plus récente s'offre.
- Terreur sans créature pour cause (Terreur d'auteur, `inflictPsychology`), lecture recommandée, révisable (#3045) : ses États *Brisé* comptent au seuil, sa cause n'offre aucun Groupe ; tant qu'aucune cause mémorisée n'offre de Groupe, aucune Phobie ne vient et le compteur reste. Lecture contraire : une Phobie de la situation elle-même.
- Un Groupe mémorisé puis retiré de `groups.json` ne compte ni comme cause la plus récente ni comme la plus fréquente.
- Terreur résistée (Calme réussi, aucun État *Brisé*), lecture recommandée, révisable (#3045) : elle ne se mémorise pas, « souffre de *Terreur* » se lisant comme les États *Brisé* subis (`ADE II 31 l.5`). Lecture contraire : toute Terreur affrontée compte comme cause pour « le plus souvent », avec zéro État *Brisé*.
- Phobie déjà possédée envers la Cible retenue, lecture recommandée, révisable (#3045) : une seconde Phobie s'acquiert. Lecture contraire : la Phobie possédée suffit et rien ne s'acquiert, ou son Indice augmente (« Vous pouvez vouloir augmenter l'*Indice* de *Peur* si la *Phobie* est particulièrement forte. » — `LDB 21 l.87`).

**Sources RAW** :
- `LDB 21 l.85-89` — définition ; traitement comme Peur 1
- `ADE II 31 l.5-7` — Phobie du noir : seuil, cause, remise à zéro

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiephobie)

---

### Trauma

Conséquence d'une expérience traumatisante. Peut se manifester de diverses façons (cauchemars, Haine, Phobie, flash-backs, Hostilité).

**Exemple RAW** :
- Un personnage traumatisé par un incendie doit réussir un **Test de Calme Intermédiaire (+0)** à la vue d'un personnage *En flammes* ; sur un échec, gagne un État *Sonné* + un État *Sonné* par DR négatif.
- Chaque nuit : Test de **Calme Facile (+40)** ; sur un échec, gain de l'État *Exténué* (cauchemars).

**Après une nuit de Terreurs** (option de *L'Ennemi dans l'Ombre*) : compte les Tests de Terreur ratés pendant le final. L'aventure finie, un Test de **Calme Intermédiaire (+0)** réussi retire 1 au total, et 1 de plus par DR. S'il en reste, le Personnage développe un Trauma. (`EDO 69 l.139`)

**Sources RAW** :
- `LDB 21 l.91-95` — description + exemple de Trauma (incendie, cauchemars)
- `EDO 69 l.139` — option Trauma : les Terreurs ratées d'une aventure

**Voir aussi** : `src/data/traumatisme.md` (`traumatisme.md` pour les Blessures Critiques)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologietrauma)

---

### Yenlui

Équilibre spirituel des elfes entre l'ombre et la lumière (règle optionnelle `yenlui`, aux deux éditions). Trois états : Sombre, Équilibré, Clair.

> « Yenlui is tracked as a Psychology Trait. If an Elf behaves with moderation or balances the light and dark sides of their nature, there is no need to note Yenlui. » — `HEPG 16 l.13`

> « The GM may decide that Yenlui is altered as the result of a dramatic act. They may also review an Elf 's general behaviour at the end of each month or at the commencement of any downtime period and adjust Yenlui accordingly. » — `HEPG 16 l.15`

**Ce qui déplace l'état** (`HEPG 16 l.17-26`) :

| Vers le Sombre | Vers le Clair |
|---|---|
| Acte de cruauté | Acte de bonté exceptionnelle |
| Excès de plaisirs | S'abstenir des plaisirs |
| Gain d'un Point de Corruption | Méditation profonde avec un éclat de pierre gardienne, ou au sanctuaire d'un dieu Cadai |

**Effets, en DR, selon l'âge** (`HEPG 16 l.42-46`, `l.56-64`, `l.66-74`) ; l'état Équilibré ne change rien. Le modificateur d'Incantation et celui des autres Tests sont deux colonnes : le second ne touche pas l'Incantation.

| État | Âge | Incantation | Autres Tests |
|---|---|---|---|
| Sombre | jusqu'à 350 ans | Haute Magie −2 | Endurance et Force Mentale −1 |
| Sombre | plus de 350 ans | Haute Magie −3 | Endurance et Force Mentale −2 ; Sociabilité −1 |
| Sombre | plus de 870 ans | Haute Magie −4 | Endurance, Force Mentale et Sociabilité −3 ; Agilité, Dextérité et Intelligence −2 |
| Clair | jusqu'à 350 ans | Magie noire −2 | Endurance et Initiative −1 |
| Clair | plus de 350 ans | Magie noire −3 | Endurance et Initiative −2 ; Sociabilité −1 |
| Clair | plus de 870 ans | Magie noire −4 | Endurance, Initiative et Sociabilité −3 ; Capacité de Combat, Capacité de Tir et Force −2 |

**Éclat de pierre gardienne** (700 CO, Enc 0, Rare, `HEPG 09 l.174`) :

> « A bearer of a wayshard may use it to aid in Yenlui meditation (page 46) and may make a **Challenging (+0) Pray** Test in order to sense the direction of the nearest waystone. » — `HEPG 09 l.188`

**Jeu sans meneur** (valeurs maison, `src/data/jauges.json`) : chaque conduite se note et toutes jouent ensemble, d'un pas chacune, à la fin du mois ou à l'ouverture de l'interlude. Le joueur choisit l'excès, l'abstinence et la méditation comme des Activités ; une scène note la cruauté, la bonté et le sanctuaire. « Dark Magic » couvre le Dhar, la Nécromancie et la Démonologie.

**Voir aussi** : l'Activité que doit un elfe hors de cette règle, [`../5e/activites.md`](../5e/activites.md#duties--responsibilities--burdens-of-power-elves-and-yenlui)

**Sources RAW** :
- `HEPG 16 l.5-9` — origine et sens
- `HEPG 16 l.11-26` — suivi et facteurs
- `HEPG 16 l.28-46` — états et effets
- `HEPG 16 l.48-52` — interprétation, sans règle
- `HEPG 16 l.54-74` — elfes âgés

**Implémente :** [État calculé](../implemente.generated.md#4epsychologieyenlui)

---

### Obsessions

Une Ambition à long terme prise comme une fixation (même règle optionnelle `yenlui`) : elle rapporte ce que rapporte l'Ambition à long terme, donne un bénéfice une fois par séance, et a son revers.

> « When selecting a Long-term Ambition, you may, with the GM's approval, make it an Obsession instead. » — `HEPG 17 l.9`

> « Once per session, a player may point out that passing or failing a Psychology Test would go against the spirit of their Obsession. Provided the GM agrees, the player may decide on the result of that Psychology Test without needing to roll. » — `HEPG 17 l.21`

> « The GM may impose a penalty of –2 SL on any Test a Character takes that they feel ought to be compromised by the Obsession. » — `HEPG 17 l.42`

| État de Yenlui (`HEPG 17 l.15-17`) | Bénéfice | Revers |
|---|---|---|
| Clair | oui | aucun |
| Équilibré | oui | un pour chaque bénéfice pris |
| Sombre | oui | possible même sans bénéfice pris |

> « Unlike a Long-term Ambition, an Obsession cannot be freely discarded once a character has one. » — `HEPG 17 l.48`

**Jeu sans meneur** (valeurs maison, `src/data/traits.json`, `src/data/sortesDAmbition.json`, `src/data/activities.json`) : tout Test de Psychologie se décide ainsi une fois par séance ; le Test compromis est le suivant du héros ; en Yenlui sombre, un de plus par semaine. S'en défaire coûte une Activité et un Test de **Calme Complexe (-10)** réussi.

**Voir aussi** : Ambition à long terme, [`creation.md`](creation.md#ambitions)

**Sources RAW** :
- `HEPG 17 l.3-9` — nature, prise à la place d'une Ambition à long terme
- `HEPG 17 l.11-21` — états et bénéfice
- `HEPG 17 l.23-36` — dix exemples
- `HEPG 17 l.40-44` — revers
- `HEPG 17 l.46-48` — abandon

**Implémente :** [État calculé](../implemente.generated.md#4epsychologieobsessions)

---

### Rêves

Le rêve prémonitoire d'un haut-elfe (même règle optionnelle `yenlui`) prend la place de son Ambition à court terme.

> « If the Character chooses, they can replace their current Short-term Ambition with the Dream. Otherwise, it is forgotten. » — `HEPG 18 l.7`

> « During the foretold events, any successful Tests made by the Character benefit from an additional +1 SL. The length of time this period lasts should be no shorter than an encounter and no longer than a day. » — `HEPG 18 l.9`

> « After a Character's Dream comes true, they may choose a new Short-term Ambition at the end of the session. » — `HEPG 18 l.11`

**Jeu sans meneur** (valeurs maison, `src/data/sortesDAmbition.json`) : le rêve s'offre au carnet, le joueur le prend ou non et dit quand il se réalise ; le bénéfice dure un jour. En 5e, qui n'a pas d'Ambition à court terme, il prend la place de l'Ambition à long terme.

**Sources RAW** :
- `HEPG 18 l.3-13` — règle
- `HEPG 18 l.15-28` — dix exemples

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiereves)

---

## Traits de créature psychologiques

### Règle

#### Être immunisé › Créatures sans Peur

- ***Immunité Psychologique*** et ***Nuée*** : la créature ignore toute la Psychologie. (LDB 85 l.179, LDB 85 l.253)
- ***Belliqueux*** : elle l'ignore tant qu'elle a plus d'Avantages que son adversaire. (LDB 85 l.51)

### Preuves

### Animosité (Cible) — créature

> « La créature n'aime pas la *Cible*. Voir page 190 pour les règles concernant l'*Animosité*. » — `LDB 85`

Applique les mêmes règles que le Trait Psychologique Animosité (section ci-dessus).

**Sources RAW** : `LDB 85 l.23` — renvoi LDB 21

---

### Belliqueux

> « La créature adore combattre. Tant qu'elle a plus d'Avantages que son adversaire, elle gagne Immunité Psychologique. » — `LDB 85 l.51`

L'immunité est conditionnelle : elle ne s'applique que si la créature a **plus d'Avantages** que l'adversaire ciblé.

**Sources RAW** : `LDB 85 l.51` — condition d'immunité

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiebelliqueux)

---

### Effrayé (Cible)

> « La créature a *Peur* 0 de la *Cible*. Voir **Psychologie** dans le **Chapitre 5 : Règles** à la page 190 pour les règles concernant la *Peur*. » — `LDB 85 l.122`

La créature est sujette à la Peur envers la Cible désignée, avec un Indice de 0 (seuil minimal).

**Sources RAW** : `LDB 85 l.122` — Peur 0 de la Cible

---

### Frénésie — créature

> « La créature peut entrer en *Frénésie*. Voir page 190. » — `LDB 85 l.150`

Applique exactement les mêmes règles que la Frénésie des personnages (section ci-dessus).

**Sources RAW** : `LDB 85 l.150` — renvoi LDB 21

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiefrenesie-creature)

---

### Haine (Cible) — créature

> « La créature hait profondément la *Cible*. Voir *Haine* à la page 190. » — `LDB 85 l.166`

Applique les mêmes règles que la Haine des personnages (section ci-dessus).

**Sources RAW** : `LDB 85 l.166` — renvoi LDB 21

---

### Immunité Psychologique

> « Peu importe que la créature soit téméraire, extrêmement stupide ou juste dans le feu de l'action, elle n'a peur de rien. Elle ignore les règles de la Psychologie. Voir page 190. » — `LDB 85 l.179-180`

La créature ignore **toutes** les règles de Psychologie sans Test.

**Sources RAW** :
- `LDB 85 l.178-179` — définition

**Implémente :** [État calculé](../implemente.generated.md#4epsychologieimmunite-psychologique)

---

### Nuée — immunité psy

> « Elles ignorent les règles de Psychologie (voir page 190)… » — `LDB 85 l.253`

Les nuées ignorent automatiquement la Psychologie, au même titre que les créatures avec Immunité Psychologique.

**Sources RAW** : `LDB 85 l.253`

---

### Peur (Indice) — créature

> « La nature de la créature engendre de la *Peur* surnaturelle chez les autres créatures, égale à *Indice*. Voir page 190. » — `LDB 85 l.266`

La créature cause la Peur (Indice) aux adversaires. Applique les règles de Peur (Indice) décrites ci-dessus.

**Sources RAW** : `LDB 85 l.266` — renvoi LDB 21 + Indice défini dans le statbloc

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiepeur-indice-creature)

---

### Préjugé (Cible) — créature

> « La créature n'apprécie pas la *Cible*. Voir page 190 pour les règles concernant les *Préjugés*. » — `LDB 85 l.274`

Applique les mêmes règles que le Préjugé des personnages.

La *Cible* peut être un groupe de COMPORTEMENT, que ni l'espèce ni la carrière ne confèrent (`groups.json`) :

> « **Traits :** À distance (Arbalète) +9 (60), Arme (Épées) +7, Armure (Veste de cuir) 1, Préjugé (Criminels, Personnes qui ne leur offrent rien) » — `EDO 19 l.94`

> « **Traits :** Arme (Poings) +3, Préjugé (Rustres et Idiots) » — `EDO 19 l.120`

**Sources RAW** : `LDB 85 l.274` — renvoi LDB 21 ; cibles de comportement `EDO 19 l.94`, `EDO 19 l.120`

---

### Rage

> « La créature peut entrer dans une rage dévorante. Elle peut dépenser tous ses Avantages (minimum 1) pour que celui devienne *Haine* envers ses adversaires en combat rapproché. Elle peut aussi dépenser tous ses Avantages (minimum 3) pour entrer en *Frénésie*. Voir page 190. » — `LDB 85 l.282`

Deux options de dépense d'Avantages :
- **Minimum 1 Avantage** : Avantages remplacés par *Haine* vs adversaires en mêlée.
- **Minimum 3 Avantages** : entrée directe en *Frénésie*.

**Cible de la Haine**, lecture recommandée, révisable (#3045) : une seule *Haine*, envers le Groupe relatif `adversaires-engages` (`groups.json`, `relatif: engagesAvecPorteur`) : tout combattant Engagé avec la créature tant que dure la *Haine*, sans filtre de camp (Q12 B). Pas de nouvelle dépense tant que cette *Haine* est active, ni sans adversaire Engagé. Lecture contraire, citable : les seuls individus Engagés au moment de la dépense.

**Sources RAW** : `LDB 85 l.282`

---

### Terreur par Taille

Les créatures agressives de grande Taille inspirent automatiquement Peur ou Terreur aux créatures plus petites, **même sans trait Peur/Terreur explicite** dans leur statbloc.

> « Si la créature est considérée comme agressive, elle provoquera la *Peur* chez toute créature plus petite qu'elle, et de la *Terreur* à toute créature plus petite qu'elle d'au moins deux catégories. Le niveau de *Peur* ou de *Terreur* égale la différence de catégories de Taille. Ainsi, si elle est de catégorie Grande et son adversaire de catégorie Petite, elle lui cause *Terreur* 2. » — `LDB 85 l.383-384`

**Table des catégories de Taille** (pour référence) :

| Catégorie | Exemples |
|-----------|----------|
| Minuscule | Papillon, souris, pigeon |
| Très petite | Chat, faucon, bébé humain |
| Petite | Rat géant, halfling, enfant humain |
| Moyenne | Nain, elfe, humain |
| Grande | Cheval, ogre, troll |
| Énorme | Griffon, vouivre, manticore |
| Monstrueuse | Dragon, géant, Prince démon |

**Règle d'effet** :
- Écart ≥ 1 catégorie → **Peur** (Indice = écart de catégories)
- Écart ≥ 2 catégories → **Terreur** (Indice = écart de catégories)

**Sources RAW** :
- `LDB 85 l.382-383` — règle Peur/Terreur par Taille

**Implémente :** [État calculé](../implemente.generated.md#4epsychologieterreur-par-taille)

---

### À Sang-Froid

> « La créature est à sang-froid et lente à réagir. Elle peut inverser tous ses Tests de **Force Mentale** échoués. » — `LDB 85 l.13`

Un Test de FM raté est relu avec ses chiffres inversés (ex. 91 → 19) ; si le résultat inversé est un succès, le Test est considéré réussi.

**Sources RAW** : `LDB 85 l.13`

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiea-sang-froid)

---

## Talents liés à la Psychologie

### Règle

#### Être immunisé › Les Talents qui comptent

- ***Sans peur*** : un seul Test de Calme Accessible (+20) te fait ignorer l'Intimidation, la Peur et la Terreur de l'ennemi choisi. (LDB 10 l.1047)
- ***Frénésie*** : tu peux entrer en Frénésie. (LDB 10 l.504)
- ***Contrôle de la Frénésie*** : tu en sors avec un Test de Calme réussi à la fin du Round. (LDB 10 l.253)
- ***Effrayant*** : tu inspires la Peur, avec un Indice égal au nombre de fois où tu l'as pris. (LDB 10 l.396)
- ***Haine*** : tu hais un groupe de ton choix. (LDB 10 l.546)

### Preuves

### Contrôle de la Frénésie

**Maxi** : Bonus de Force Mentale

**Tests** : Corps à corps quand en Frénésie

> « Vous êtes davantage en mesure de contrôler votre *Frénésie* en combat. Vous pouvez y mettre fin avec un Test de Calme réussi à la fin du Round. » — `LDB 10 l.253`

Par défaut (sans ce Talent), la Frénésie ne peut pas être terminée volontairement.

**Sources RAW** : `LDB 10 l.253`

---

### Effrayant

**Maxi** : Bonus de Force

> « Toute personne saine d'esprit réfléchit à deux fois avant de vous approcher. Si vous le souhaitez, vous avez un *Indice* de Peur de 1 (voir page 190). Ajoutez +1 à cet *Indice* par nombre de fois supplémentaires que vous avez pris ce Talent. » — `LDB 10 l.396`

Un personnage avec ce Talent peut activer un Indice de Peur de 1+ (selon les niveaux du Talent).

**Sources RAW** : `LDB 10 l.396`

---

### Frénésie (talent)

**Maxi** : 1

> « Vous pouvez entrer en *Frénésie* comme décrit à la page 190. » — `LDB 10 l.504`

Confère le Trait de créature *Frénésie* (`confereTrait`, `talents.json`), lu par le même chemin que le Trait posé (`traitsConferes`, `isFrenzyCapable`).

**Sources RAW** : `LDB 10 l.504`

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiefrenesie-talent)

---

### Haine (Groupe) (talent)

**Maxi** : Bonus de Force Mentale

**Tests** : Force Mentale (Groupe à combattre)

> « Vous êtes consumé par la haine pour quelque chose dans le Vieux Monde, comme décrit à la page 190. Chaque fois que vous prenez ce Talent, vous développez une certaine haine envers un nouveau groupe. » — `LDB 10 l.546`

Exemples de groupes : hommes-bêtes, peaux-vertes, monstres, hors-la-loi, sigmarites, morts-vivants, Sorciers dissidents.

Confère le Trait *Haine* (`confereTrait`, `talents.json`), sa spécialisation pour Cible : un Groupe de `groups.json` (`specsSource: ciblesPsy`), dérivé à la lecture par le même chemin que le Trait posé (`traitsConferes`, `parsePsychTraits`), pour un héros comme pour un PNJ. Sous un effet de suppression des Traits psy (Baume pour un esprit blessé, `LDB 43 l.70`), un Trait conféré n'est plus effectif.

- Pluriel ramené au Groupe : Morts-vivants → `mort-vivant` (`MDG 92 l.32`), Cultistes → `cultiste` (`EDOC 059 l.107`), Suivants du Chaos → `chaos` (`MDG 52 l.45`).
- Groupes de culte, portés par le culte (`gods.json`, `grantGroups`) : Manannites → `manannite` (`MDG 52 l.45`), Suivants de Stromfels → `stromfelsien` (`MDG 46 l.53`).
- Hérétiques (`LDB 08 l.1752`), lecture recommandée, révisable (#3045) : le Groupe `heretiques` inclut les cultistes, adorateurs des Puissances de la Ruine. Lecture contraire : les seuls porteurs déclarés du Groupe.

**Sources RAW** : `LDB 10 l.546` ; effets à la page 190 = `LDB 21 l.37-39`

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiehaine-groupe-talent)

---

### Vice (Cible) (talent et trait)

Talent qui confère le Trait psychologique *Vice* ; sa Cible est un vice (alcool, nourriture, stupéfiants, plaisir) : Test de Psychologie à la confrontation, abandon au Vice jusqu'à la perte de connaissance, État *Exténué*, –20 cumulatif aux Tests de Psychologie par jour complet sans s'y adonner.

**Sources RAW** : `ADE II 08 l.157-164` (Talent) ; `ADE II 08 l.166-168` (Trait)

**Implémente :** [État calculé](../implemente.generated.md#4epsychologievice-cible-talent-et-trait)

---

### Sans Peur (Ennemi)

**Maxi** : Bonus de Force Mentale

**Tests** : Calme pour s'opposer à l'Intimidation, la *Peur* et la *Terreur* de l'Ennemi

> « Vous êtes suffisamment courageux ou fou pour que la peur de certains ennemis ne soit qu'un lointain souvenir. Avec un seul Test de **Calme Accessible (+20)**, vous pouvez ignorer les effets d'Intimidation, de *Peur* ou de *Terreur* de l'ennemi spécifié quand vous le rencontrez. » — `LDB 10 l.1047`

**Ennemis courants** : hommes-bêtes, peaux-vertes, hors-la-loi, vampires, gardes, Sorciers dissidents.

**Mécanique** : ce Talent ne confère **pas** l'immunité automatique — il accorde **un seul Test de Calme Accessible (+20)** pour ignorer les effets. En cas d'échec, le personnage est sujet aux règles normales de Peur (avec Tests à Intermédiaire +0 les Rounds suivants).

- Moment, lecture recommandée, révisable (#3045) : le Test allégé se joue au début du Round de la rencontre et tient lieu du Test étendu de la Peur pour ce Round (pas de second Test à sa fin). Lecture contraire : un Test en plus du pas de fin de Round.

**L'Ennemi est un Groupe**, lecture recommandée, révisable (Q13 A, #3045) : la spécialisation de Sans Peur est un id de `groups.json` hors des Groupes relatifs (source `groupesDAppartenance`, la sous-liste `CIBLE_D_APPARTENANCE`), lue par `sansPeurVs` comme une Cible de Groupe.
- Pluriel ramené au Groupe existant : Criminels → `criminel`, Gardes → `garde`, Hommes-bêtes → `homme-bete`, Morts-vivants → `mort-vivant`, Peaux-vertes → `peau-verte`.
- Groupes de spécialisation : Animaux (`LDB 08 l.3558`), Hors-la-loi (`LDB 08 l.1882`, `LDB 10 l.1047`), Hérétiques (`LDB 08 l.1766`), Intrus (`LDB 08 l.1231`), Miliciens (`LDB 08 l.490`), Naufrageurs (`LDB 08 l.2968`), Patrouilleurs fluviaux (`LDB 08 l.2618`), Patrouilleurs routiers (`LDB 08 l.3163`), Primes (`LDB 08 l.1591`), Rats (`LDB 08 l.608`), Sorciers dissidents et Vampires (`LDB 10 l.1047`), Sorcières (`LDB 08 l.1937`), Chaos (`AA 16 l.43`), Cavalerie (`AA 21 l.154`), Grandes bêtes (`ADE II 15 l.31`).
- Composites (`inclut`) : Animaux = bêtes et animaux domestiques ; Animaux sauvages = bêtes, hormis les animaux domestiques et les monstres (`LDB 78 l.5`, `LDB 79 l.5`), donc hormis toute bête Dressée ; Chaos = démons, cultistes et mutants. Tout Groupe-cible, joker ou composite, retranche les porteurs de ses Groupes exclus (`exceptGroups`). Lecture contraire : les hommes-bêtes dans Chaos (« les véritables enfants du Chaos », `LDB 83 l.11`).
- Cavalerie : tout combattant monté (`mountId`), dérivée comme Mutants. Lecture contraire : un Groupe déclaré par les seules troupes montées du bestiaire.
- Choix du joueur, lecture révisable (#3045) : le pool propose toute cette sous-liste, étiquettes du Tableau des Obsessions comprises (feu, eau, pauvreté, bonheur, richesse, objets inanimés, `EDOC 084 l.119`), qui ne sont pas des ennemis au sens de « l'ennemi spécifié quand vous le rencontrez » (`LDB 10 l.1047`). Lecture contraire : un pool restreint aux Groupes de personnes et de créatures.

**Sources RAW** :
- `LDB 10 l.1047` — définition, Test Accessible (+20), liste d'ennemis courants

**Implémente :** [État calculé](../implemente.generated.md#4epsychologiesans-peur-ennemi)

---

## État Brisé — lien avec la Psychologie

L'État *Brisé* est l'état principal produit par les mécanismes de Psychologie :
- Un Test de Peur raté quand la **source s'approche** → 1 État Brisé (`LDB 21 l.27`).
- Un Test de Terreur raté → nombre d'États Brisé = **Indice + |DR négatifs|** (`LDB 21 l.54-56`).

La **récupération** de l'État Brisé se fait par Test de Calme (Difficulté selon les circonstances), ou en se cachant hors de vue un Round entier. Voir description complète dans `etats.md` → section Brisé.

**Sources RAW** :
- `LDB 21 l.27` — Peur (approche source) → Brisé
- `LDB 21 l.54-56` — Terreur → Brisé (formule)
- `LDB 16 l.50-58` — récupération de l'État Brisé (cf. `etats.md`)

**Voir aussi** : `etats.md` → Brisé

---

## Détermination contre la Psychologie

### Règle

#### Être immunisé › Avec un Point de Détermination

**Tu ignores la Psychologie** jusqu'à la fin du prochain Round. (LDB 17 l.59)

### Preuves

Un Point de **Détermination** permet d'être immunisé à la Psychologie jusqu'à la fin du prochain Round.

> « Détermination (LDB 17 l.59) : immunité à la Psychologie jusqu'à la fin du prochain Round. » — commentaire `psychology.ts`

Cette immunité ne supprime pas les afflictions déjà actives de façon permanente — elle **retarde** les déclencheurs : à expiration, les effets psy reprennent si la source est toujours présente.

**Sources RAW** :
- `LDB 17 l.59` — Détermination vs Psychologie

**Voir aussi** : `destin.md` (Détermination)
**Implémente :** [État calculé](../implemente.generated.md#4epsychologiedetermination-contre-la-psychologie)

---

## Table récapitulative

| Trait | Test requis | Difficulté | Sur succès | Sur échec | Fin de l'effet |
|-------|-------------|-----------|------------|-----------|----------------|
| **Animosité** | Calme | MJ | -20 Sociabilité seul. | Doit s'en prendre au groupe (+1 DR offensif) | Re-test fin de Round ou groupe absent/Sonné/Inconscient |
| **Peur (Indice)** | Calme (étendu) | Intermédiaire (+0) | DR cumulé ≥ Indice → vaincue | -1 DR vs source ; ne peut approcher (Test +0) ; source approche → Brisé (Test +0) | Vaincue quand DR cumulé ≥ Indice |
| **Terreur (Indice)** | Calme (unique) | Intermédiaire (+0) | Aucun effet supp. ; puis Peur d'Indice équiv. | Brisé × (Indice + |DR négatifs|) ; puis Peur d'Indice équiv. | Test unique à la 1ʳᵉ rencontre |
| **Frénésie** | Force Mentale | Règle maison | Entre en Frénésie (+1BF, attaque gratuite, immunité psy) | Pas de Frénésie | Ennemis LoV neutralisés ou Sonné/Inconscient → Exténué |
| **Haine** | Calme | MJ | Interaction limitée ; -0 (comportement libre) | Doit détruire (+1 DR Combat, immunité Peur/Intimidation sauf Terreur) | Re-test fin de Round ou groupe mort/disparu/Inconscient |
| **Préjugé** | Calme | MJ | -10 Sociabilité seul. | Doit insulter la cible à voix haute | Re-test au Round suivant ou groupe disparu/Sonné/Inconscient |
| **Phobie** | Calme (étendu) | Intermédiaire (+0) | — | Comme Peur 1 (ou Indice supérieur) | Même que Peur |
| **Amour/Camaraderie** | — | — | — | Obligation d'aide, +1 DR, immunité Peur/Intimidation (Amour) | Selon circonstances |

**Immunités croisées** :

| Trait actif | Immunisé contre |
|-------------|-----------------|
| Frénésie | Tous autres Traits Psychologiques |
| Haine | Peur et Intimidation du groupe haï (pas Terreur) |
| Amour (défense) | Peur et Intimidation |
| Immunité Psychologique (trait) | Tout |
| Belliqueux (si + Avantages) | Tout |
| Animosité active | Annulée par Peur et Terreur |

**Sources RAW récapitulatives** :
- `LDB 21 l.5-95` — toutes les règles de Psychologie (Traits courants + personnalisés)
- `LDB 85 l.178-179` — Immunité Psychologique
- `LDB 85 l.382-383` — Peur/Terreur par Taille
- `LDB 10 l.1047` — Talent Sans Peur (Ennemi)
- `LDB 17 l.59` — Détermination vs Psychologie

**Implémente :** [État calculé](../implemente.generated.md#4epsychologietable-recapitulative)

---

## Créatures — instances à consulter

Les créatures qui portent les traits Peur, Terreur, Immunité Psychologique, Frénésie, Haine ou Animosité dans leur statbloc sont listées dans le bestiaire du jeu. Ce document couvre la **règle** ; les **instances** (quelle créature porte quel Indice) appartiennent au futur `bestiaire.md`.

**Voir aussi** : futur `bestiaire.md`

---
