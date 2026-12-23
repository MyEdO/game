# Atlas RAW — Crime organisé (Deft Steps, Light Fingers)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Crime organisé : cadre du chapitre (Organised Crime, Running a Gang)](#crime-organisé--cadre-du-chapitre-organised-crime-running-a-gang)
- [Organisations criminelles nommées et leur Niveau](#organisations-criminelles-nommées-et-leur-niveau)
- [Fonder et agrandir un gang (Assemble the Gang, Build Gang)](#fonder-et-agrandir-un-gang-assemble-the-gang-build-gang)
- [Activités du gang : Organising Crime et Maintain Influence](#activités-du-gang--organising-crime-et-maintain-influence)
- [Événements criminels (table d100)](#événements-criminels-table-d100)
- [Guerre des gangs (Gang War)](#guerre-des-gangs-gang-war)
- [Obligations des membres (cotisations, territoire)](#obligations-des-membres-cotisations-territoire)
- [Quotas des Petits Rois de Middenheim](#quotas-des-petits-rois-de-middenheim)
- [Crime à grande échelle et arrangements (Large Scale Crime, Dirty Dealings)](#crime-à-grande-échelle-et-arrangements-large-scale-crime-dirty-dealings)
- [Avantages des membres (Perks of Membership)](#avantages-des-membres-perks-of-membership)
- [Honneur entre voleurs : cultes et organisations (Honour Amongst Thieves)](#honneur-entre-voleurs--cultes-et-organisations-honour-amongst-thieves)
- [PNJ : Albrecht 'The Fish' et Gunna von Sperren](#pnj--albrecht-the-fish-et-gunna-von-sperren)
- [Vol à la tire — le Test, la bourse et la victime (Pilfering in the Game)](#vol-à-la-tire--le-test-la-bourse-et-la-victime-pilfering-in-the-game)
- [Recel — reconnaître, démarquer, démonter (Fencing Lessons)](#recel--reconnaître-démarquer-démonter-fencing-lessons)
- [Revenus d'un Roublard — les complications par métier (Income Endeavour)](#revenus-dun-roublard--les-complications-par-métier-income-endeavour)
- [Piller une tombe — le Test et ce qu'on trouve (Graverobbery)](#piller-une-tombe--le-test-et-ce-quon-trouve-graverobbery)
- [Détourner l'argent d'un employeur (Embezzlers)](#détourner-largent-dun-employeur-embezzlers)
- [Contrebande — Salzenmund 69, 71](#contrebande--salzenmund-69-71)

---

## Crime organisé : cadre du chapitre (Organised Crime, Running a Gang)

**Source :** DSLF 056 l.3-23, DSLF 057 l.3-9

*Deft Steps, Light Fingers* (DSLF) est un livre VO, autorisé comme source d'un système absent de la VF ; ses citations restent en anglais, sans traduction. Le chapitre ouvre au folio 57 (DSLF 056 l.3) et court jusqu'au folio 69 (DSLF 067 l.33).

**Ouverture.** Le livre pose que le voleur solitaire relève du roman (DSLF 056 l.5) :

> « These tales are largely fictitious – the lone rogue is almost never alone, and organised crime is anything but romantic. » — DSLF 056 l.5

La coopération est nécessaire et des gangs existent dans toute grande agglomération (DSLF 056 l.7) :

> « Many criminal schemes need a range of specialist skills to pull off, so co-operation is essential and crime gangs can be found in every major settlement in the Old World. » — DSLF 056 l.7

Le code d'honneur entre voleurs est tenu par la violence (DSLF 056 l.9) :

> « Potential betrayals make everyone nervous, so the unwritten code of honour among thieves is enforced with lethal violence. » — DSLF 056 l.9

Deux encadrés sans mécanique suivent : *The Holy Hammer of Sigmar*, une auberge d'Altdorf repaire d'assassins (DSLF 056 l.11-13), et *The Guild of Gentlemen Entrepreneurs* de Marienburg (DSLF 056 l.15-23), dont le Niveau d'Organisation est repris au topic [Organisations criminelles nommées](#organisations-criminelles-nommées-et-leur-niveau).

**Running a Gang.** La section ne porte aucune valeur chiffrée ; la mécanique commence à *Assemble the Gang* (DSLF 058 l.3). Le futur chef doit gagner ses hommes de main (DSLF 057 l.5) :

> « An aspiring crime lord needs to win the loyalty of their henchmen through a carefully balanced combination of charm and intimidation. » — DSLF 057 l.5

Le guet frappe les quartiers marchands et riches ; dans les taudis, ce sont les gangs installés qui ne tolèrent pas de rival (DSLF 057 l.7) :

> « In city rookeries an aspiring crime lord may escape their attention, but they must contend with the gangs who already have a foothold in such areas, as they won't suffer a rival to grow so powerful as to contest them. » — DSLF 057 l.7

Gangs dominants nommés par la section : les Hooks et les Fish à Altdorf, les Low Kings à Middenheim, la League of Gentlemen Entrepreneurs à Marienburg (DSLF 057 l.7).

Certaines organisations accueillent des exclus, ce qui peut leur donner un avantage (DSLF 057 l.9) :

> « Some criminal organisations may offer sanctuary to folk that are not tolerated elsewhere, such as mutants, witches, Ogres, and agents of Chaos cults. » — DSLF 057 l.9

La même ligne borne cet accueil par la crainte des Répurgateurs et des voisins (DSLF 057 l.9).

**Rapprochement avec ADE3.** Le gabarit *Criminal Gang* d'*Archives of the Empire III* nomme les mêmes organisations pour Altdorf, Middenheim et Marienburg, et y ajoute Salzenmund et la Smuggler Queen : voir [Gang criminel : guerres de territoire](entreprises.md#gang-criminel--guerres-de-territoire) et ADE3 12 l.63. DSLF présente la Smuggler Queen comme PNJ (DSLF 063 l.3). Aucun des deux livres ne renvoie à l'autre dans les passages lus (motifs cherchés dans DSLF 056-067 : Archives, Enterprise Event, Start-Up).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisecrime-organise-cadre-du-chapitre-organised-crime-running-a-gang)

---

## Organisations criminelles nommées et leur Niveau

**Source :** DSLF 056 l.15-23, DSLF 060 l.57-69, DSLF 061 l.19-31, DSLF 062 l.15, DSLF 063 l.15, DSLF 067 l.7-17

### Règle

#### Être membre › Les gangs connus

| Gang | Ville | Niveau |
|---|---|---|
| La Ligue des gentlemen entrepreneurs | Marienburg | 4 |
| Bleyden | Middenheim | 1 |
| Herla Heiwardt | Middenheim | 2 |
| Le gang de Marienburg | Middenheim | 3 |
| « L'Homme » | Middenheim | 4 |
| Les Roses noires de Seigfriedhof | Sylvanie | 2 |
| Les Roses noires d'Essen | Sylvanie | 3 |
| Les Hooks | Altdorf | 4 |
| Les Fish | Altdorf | 3 |
| Les Fish | Ailleurs | 2 |
| *Albrecht « le Poisson »* | Marienburg | 2 |
| *Gunna von Sperren* | Hargendorf, au Nordland | 3 |

(DSLF 056 l.23, DSLF 060 l.63-69, DSLF 061 l.29-31, DSLF 062 l.15, DSLF 063 l.15, DSLF 067 l.15-17)

### Preuves

Les encadrés du chapitre attribuent un Niveau d'Organisation (*Organisation Level*, libellé de la première colonne de la table *Criminal Enterprises*, DSLF 059 l.17) à des organisations du Vieux Monde. Le chapitre emploie ce Niveau du côté du membre : la cotisation mensuelle se compte par Niveau du gang, avec pour exemple l'Essen Black Rose Lodge (Level 3) (DSLF 061 l.11), et la table CRIMINAL ENTERPRISE PERKS chiffre les avantages des membres par Niveau d'organisation (DSLF 066 l.29-35).

| Organisation | Lieu | Niveau | Réf |
|---|---|---|---|
| The League of Gentlemen Entrepeurs (graphie de la ligne) | Marienburg | 4 | DSLF 056 l.23 |
| Bleyden (Low Kings) | Middenheim | 1 | DSLF 060 l.63 |
| Herla Heiwardt (Low Kings) | Middenheim | 2 | DSLF 060 l.65 |
| The Marienburg Gang (Low Kings) | Middenheim | 3 | DSLF 060 l.67 |
| 'The Man' (Low Kings) | Middenheim | 4 | DSLF 060 l.69 |
| The Seigfriedhof Lodge (Black Rose Lodges) | Sylvanie | 2 | DSLF 061 l.29 |
| The Essen Lodge (Black Rose Lodges) | Sylvanie | 3 | DSLF 061 l.31 |
| The Hooks | Altdorf | 4 | DSLF 067 l.15 |
| The Fish | Altdorf, et ailleurs | 3 à Altdorf, 2 ailleurs | DSLF 067 l.17 |
| Albrecht 'The Fish' | Marienburg | 2 | DSLF 062 l.15 |
| Gunna von Sperren | Hargendorf (Nordland) | 3 | DSLF 063 l.15 |

Le Niveau des Fish dépend du lieu (DSLF 067 l.17) :

> « The Fish - Organisation Level 3 in Altdorf, and 2 where it is getting established elsewhere » — DSLF 067 l.17

**League of Gentlemen Entrepreneurs** (DSLF 056 l.19) :

> « The League of Gentlemen Entrepreneurs, known alternatively as 'The League', 'The Guild', or 'The Guild We Have Never Heard Of', is a coalition of the city's gangs. » — DSLF 056 l.19

Le Conseil (*The Board*) arbitre les conflits entre gangs membres ; la League a connu une guerre interne il y a quinze ans (DSLF 056 l.19-21).

**Low Kings** (DSLF 060 l.59) :

> « The Low Kings are less a single organisation, and more a collective term for the criminal organisations of Middenheim. » — DSLF 060 l.59

Le culte de Ranald n'a aucune influence dans la pègre de Middenheim (DSLF 060 l.61) :

> « The Cult of Ranald holds no influence within the Middenheim underworld, and no conduit exists for an agent of the law to negotiate with the Kings as a single entity » — DSLF 060 l.61

**Black Rose Lodges** : ancienne force expéditionnaire du Stirland devenue organisation criminelle (contrebande, vol de chevaux, enlèvement, extorsion) (DSLF 061 l.23-25).

> « The organisation is split into five localised chapters, each with their own symbology tattooed on their horses and worn as patches on their jackets. » — DSLF 061 l.27

Le livre ne chiffre le Niveau que de deux des cinq chapitres (DSLF 061 l.29-31).

**Hooks et Fish** (DSLF 067 l.9) :

> « In Altdorf, the reverse is true, and it is the dockland gangs that grew in strength and power, becoming the principal criminal organisations in the city. » — DSLF 067 l.9

Les Hooks, menés par Willi Pick, se posent en force d'ordre ; les Fish, sans chef unique, ont essaimé des cellules le long du Reik et du Talabec (DSLF 067 l.11-13).

Défaut du texte : la ligne de Niveau de la League écrit Entrepeurs (DSLF 056 l.23), là où le paragraphe écrit Entrepreneurs (DSLF 056 l.19).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organiseorganisations-criminelles-nommees-et-leur-niveau)

---

## Fonder et agrandir un gang (Assemble the Gang, Build Gang)

**Source :** DSLF 058 l.3-9, DSLF 059 l.3-21

### Règle

#### Ton gang › Le fonder

**Prends l'Activité *Fonder un gang* et paie 10 pistoles.** Tu diriges un gang de niveau 1. (DSLF 058 l.5)

- **À chaque intermède**, il te faut une Activité *Organiser le crime*. Sinon, il perd un niveau. (DSLF 058 l.7)
- **Sois sur place** pour toutes les Activités du gang. Dans une autre ville, tu recommences. (DSLF 059 l.5)

#### Ton gang › L'agrandir

**Paie, puis Test de Commandement Intermédiaire (+0).** Réussi, il monte d'un niveau. Raté, l'argent est perdu. (DSLF 059 l.13)

| Niveau | Prix | Hommes de main | Argent |
|---|---|---|---|
| 1 | 10 pistoles | 2 | 2 pistoles |
| 2 | 1 CO | 1d10 | 4 pistoles |
| 3 | 10 CO | 2d10 | 1 CO |
| 4 | 100 CO | 4d10 | 4 CO |

(DSLF 059 l.15-21)

Tes hommes de main ont la fiche du *Racketteur*. (DSLF 059 l.29)

### Preuves

**Fondation.** Le Personnage entreprend l'Activité (*Endeavour*) *Build Gang* et paie 10 shillings (DSLF 058 l.5) :

> « To begin your underworld ascent, you must take the *Build Gang* Endeavour and pay 10s. » — DSLF 058 l.5

> « You are now the Boss of a Level 1 Criminal Organisation! » — DSLF 058 l.5

Le statut de chef ouvre des Activités propres et une table d'Événements qui s'ajoute à celle de tout Personnage (DSLF 058 l.5) :

> « Now, you have new Endeavours available to you between adventures, and a new table of Events that may occur in addition to those that happen to law abiding Characters. » — DSLF 058 l.5

**Entretien obligatoire** (DSLF 058 l.7) :

> « You must undertake at least one *Organising Crime* Endeavour between adventures to maintain your gang. Otherwise its level decreases by 1. » — DSLF 058 l.7

Le reste (sous-fifres, rackets, place du gang dans le monde) se construit avec le MJ, hors mécanique (DSLF 058 l.9) :

> « Discuss with the GM how your organisation fits into the world, its allies and enemies, and how it fits into their plans for the game. » — DSLF 058 l.9

**Lieu.** Les trois Activités du gang, *Build Gang*, *Organising Crime* et *Maintain Influence* (DSLF 059 l.7-9), exigent d'être sur place (DSLF 059 l.5) :

> « In order to take any of these Endeavours a Character must be in the same location as the gang. » — DSLF 059 l.5

> « If the Character moves to a new city they will have to set up a new criminal organisation. » — DSLF 059 l.5

**Build Gang** (DSLF 059 l.13) : payer le coût, puis un Test de Commandement (*Leadership*) Challenging (+0) fait monter le gang d'un Niveau.

> « Pay the cost, and you can grow your organisation by 1 level provided you take a **Challenging (+0) Leadership** Test. » — DSLF 059 l.13

> « If the test is not successful, the gang will remain at its current size, and the money will be wasted. » — DSLF 059 l.13

**Table des Niveaux** (DSLF 059 l.15-21), reproduite telle quelle :

| CRIMINAL ENTERPRISES |              |                 |           |                                 |                |
|----------------------|--------------|-----------------|-----------|---------------------------------|----------------|
| Organisation Level   | Cost to Grow | Muscle          | Resources | Influence                       | Legal Trouble  |
| 1                    | 10/–         | 2 Racketeers    | 2/–       | Clerk, Guild Journeyman         | Watchman       |
| 2                    | 1 GC         | D10 Racketeers  | 4/–       | Junior Official, Guildsman      | Watch Sergeant |
| 3                    | 10 GC        | 2D10 Racketeers | 1 GC      | City Official, Guild Master     | Watch Captain  |
| 4                    | 100 GC       | 4D10 Racketeers | 4 GC      | Senior Official, Guild Chairman | Judge          |

La notation 10/– du coût de Niveau 1 n'est pas glosée dans le chapitre ; la fondation se paie *10s* selon DSLF 058 l.5. La colonne Muscle renvoie au profil du Racketeer, que le texte situe en *page 48* (DSLF 059 l.29) : c'est le profil RACKETEER (Brass 5) au folio 48 du même livre (DSLF 047 l.3-5) ; voir [Sortes de Contacts et profils](contacts.md#sortes-de-contacts-et-profils).

**Difficultés VO.** Le chapitre nomme ses Difficultés en VO : Challenging (+0), Difficult (-20%), Average (+20%). Par la valeur du modificateur, elles se rapprochent des lignes Intermédiaire +0, Difficile -20 et Accessible +20 du Tableau de Difficulté (LDB 12 l.141-150) ; voir [Difficulté — table complète](tests.md#difficulté--table-complète). DSLF n'énonce pas lui-même cette correspondance.

**Rapprochement avec ADE3.** Le gabarit *Criminal Gang* d'ADE3 est une Entreprise à frais de fondation (5 couronnes d'or, ADE3 12 l.9) et à trois Expansions (ADE3 12 l.21-31), avec Créanciers et intérêts : voir [Type : Gang criminel (Criminal Gang)](entreprises.md#type--gang-criminel-criminal-gang). Le gang de DSLF monte par un Test réussi à chaque *Build Gang* et ne mentionne ni Créancier ni intérêts (DSLF 059 l.11-21). Les deux échelles sont distinctes ; aucun des deux livres ne les met en correspondance.

Ambiguïté : le texte appelle la table *the Criminal Organisation table* (DSLF 059 l.29), alors que son titre imprimé est CRIMINAL ENTERPRISES (DSLF 059 l.15).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisefonder-et-agrandir-un-gang-assemble-the-gang-build-gang)

---

## Activités du gang : Organising Crime et Maintain Influence

**Source :** DSLF 059 l.23-51

### Règle

#### Ton gang › Organiser le crime

**Test de Commandement Intermédiaire (+0).** Raté, le gang perd un niveau. Réussi, choisis pour la prochaine aventure : (DSLF 059 l.25)

- **Tes hommes de main** viennent t'aider une fois, dans la ville du gang. (DSLF 059 l.29)
- **L'argent** de ton niveau, dès le début. (DSLF 059 l.33)

#### Ton gang › Entretenir son influence

**Test d'Intimidation Intermédiaire (+0).** Réussi, choisis, une fois pendant la prochaine aventure : (DSLF 059 l.39-41)

- **Faire pression** sur quelqu'un que tu tiens, sans aller contre ses intérêts. (DSLF 059 l.45)
- **Régler un ennui avec la justice**, si ton homme en a le pouvoir. (DSLF 059 l.49)

| Niveau | Tu tiens | Dans la justice |
|---|---|---|
| 1 | Un clerc, un compagnon de guilde | Un homme du Guet |
| 2 | Un petit fonctionnaire, un membre de guilde | Un sergent du Guet |
| 3 | Un fonctionnaire de la ville, un maître de guilde | Un capitaine du Guet |
| 4 | Un haut fonctionnaire, un chef de guilde | Un juge |

(DSLF 059 l.15-21)

### Preuves

**Organising Crime.** Activité d'entretien du gang (DSLF 059 l.25) :

> « To complete the Endeavour, you must take a **Challenging (+0) Leadership** Test. » — DSLF 059 l.25

> « If the Test is failed (or if the Endeavour is not taken) the size of the gang decreases by 1 level. » — DSLF 059 l.25

> « If the test is passed the gang is maintained and you may choose one of the following actions that you can take during your next adventure: » — DSLF 059 l.25

- *Call on Muscle* (DSLF 059 l.27-29) :

> « Once per adventure, if you are based in the location where you established the gang, you can call on the muscle shown in the Criminal Organisation table for your level. » — DSLF 059 l.29

- *Get Resources* (DSLF 059 l.31-33) :

> « You start the next adventure with the additional money shown in the Criminal Organisation table for your level. » — DSLF 059 l.33

Négliger l'Activité coûte un Niveau, ce que le livre motive par la défection ou une tentative de prise de pouvoir (DSLF 059 l.35) :

> « If you don't take an *Organising Crime* Endeavour during a particular period of downtime, you lose an organisation level. » — DSLF 059 l.35

**Maintain Influence.** Entretenir l'emprise sur les personnes qui protègent le gang (DSLF 059 l.39) ; la phrase du Test porte un *a a* doublé, cité tel quel :

> « To complete the Endeavour you must take a a **Challenging (+0) Intimidate** Test. » — DSLF 059 l.39

> « If the test is passed, you can choose one of the following actions once in your next adventure: » — DSLF 059 l.41

- *Exert Influence* (DSLF 059 l.43-45) :

> « Pressure a person you control to use their authority and resources to further your goals. » — DSLF 059 l.45

> « Depending on the level of your organisation, the actions could have a significant impact, but can't be against the interests of the individual you are leaning on. » — DSLF 059 l.45

- *Resolve Legal Issues* (DSLF 059 l.47-51) :

> « Resolve a single legal issue that the person you have influence over is able to handle. » — DSLF 059 l.49

> « if you run a level 1 organisation, your insider could set you free if you've been thrown in the cells for brawling, but not if you had been caught trafficking warpstone. » — DSLF 059 l.49

> « The Captain (level 3) could release you if you hired a mutant as a henchman, but you'd need to be on level 4 to invoke a Judge's intervention to free you if you've been credibly accused of consorting with a witch. » — DSLF 059 l.51

> « Even then, if it was widely known you'd hired the services of an unlicensed magic user it would attract too much attention for anyone to simply free you » — DSLF 059 l.51

Les exemples de DSLF 059 l.51 (Captain au Niveau 3, Judge au Niveau 4) coïncident avec la colonne Legal Trouble de la table (Watch Captain, Judge : DSLF 059 l.20-21) ; le texte ne dit pas explicitement que les colonnes Influence et Legal Trouble désignent les personnes visées par *Exert Influence* et *Resolve Legal Issues*.

**Rapprochement VF : Activités.** Le chapitre emploie le cadre des Activités entre deux aventures (*Endeavours*, *downtime*) du livre de base sans en redonner le plafond. Côté VF : voir [Activités Répandues (LDB 23)](activites.md#activités-répandues-ldb-23).

« Vous pouvez entreprendre un maximum d'une Activité par semaine, et vous pouvez tenter un *maximum de trois Activités* au total » (LDB 23 l.5)

Le chapitre IV de DSLF ne dit pas si ses Activités de gang entrent dans ce plafond (motifs cherchés dans DSLF 056-067 : per week, maximum, three Endeavours).

Ambiguïtés : DSLF 059 l.25 annonce *one of the following actions* mais seules deux options suivent (DSLF 059 l.27-33). Les Événements criminels emploient d'autres noms pour ces options, Get Muscle (DSLF 060 l.49) et Get Resource (DSLF 060 l.23), au lieu des titres Call on Muscle et Get Resources (DSLF 059 l.27, l.31).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organiseactivites-du-gang-organising-crime-et-maintain-influence)

---

## Événements criminels (table d100)

**Source :** DSLF 060 l.3-55

### Règle

#### Les ennuis du gang › Ton événement

**À chaque intermède, après l'événement ordinaire**, un seul joueur lance 1d100 pour le gang : (DSLF 060 l.5)

| 1d100 | Ce qui se passe |
|---|---|
| 01–04 | **Guet corrompu.** Prends une Activité *Revenus*, à moitié prix. Sinon, ni *Organiser le crime* ni *Entretenir son influence*. Ces rivaux reviendront à la prochaine guerre, et tes Tests contre eux seront à (−20) |
| 05–08 | **Descente du Guet.** −1 niveau pour *Organiser le crime*, pendant 3 aventures ou jusqu'à ce que tu le rachètes. À la guerre, le rival a +1 DR |
| 09–12 | **Trop de succès.** Plus d'*Organiser le crime*, ni de *Revenus* pour les criminels, jusqu'à la fin de la prochaine aventure |
| 13–16 | **Le fisc enquête.** Donne une Activité, ou paie 10 % de ton dernier agrandissement |
| 17–20 | **Un gros coup.** *Organiser le crime* rapporte la moitié en plus, mais t'est interdit à l'intermède suivant |
| 21–24 | **Volé à ton tour.** Tu perds ton objet facile à emporter qui vaut le plus |
| 25–28 | **Une scission.** Un ancien monte son gang. Il peut revenir à la prochaine guerre, avec +10 aux Tests opposés |
| 29–32 | **Marché vide.** Change de source d'argent. Si c'était la seule, compte niveau 1 pour l'argent de cet intermède |
| 33–36 | **Faire un exemple.** +10 en Intimidation et −10 en Charme jusqu'à la fin de la prochaine aventure. Ou sois clément, et le gang perd un niveau d'ici là |
| 37–40 | **Par ricochet.** Un autre Personnage subit un événement ordinaire |
| 41–44 | **Un prêtre de Ranald.** L'argent du gang devient 1d10 pistoles par niveau. Ou chasse-le, et perds 1 point de Chance à la prochaine séance |
| 45–48 | **Un homme dans la place.** Annule un seul futur événement 01 à 20, ou +2 DR à un Test de guerre |
| 49–52 | **Un objet interdit.** Rends-le au Guet, et tu relances ton prochain événement 01 à 20. Le second résultat compte |
| 53–56 | **Mauvais comptes.** Une Activité pour les refaire. Tes autres Activités reçoivent ensuite de l'aide |
| 57–60 | **Bien entouré.** Une Activité réservée à une autre Classe |
| 61–64 | **Un talent.** Un *Entraînement* gratuit. Ou un *Apprentissage particulier* à moitié prix, à (+20) |
| 65–70 | **Un petit oiseau.** +2 DR à la prochaine guerre, et peut-être un Contact |
| 71–75 | **Nouvelles affaires.** L'argent du gang est doublé |
| 76–80 | **Tombé du chariot.** Un objet, de la valeur de ton dernier agrandissement au plus |
| 81–84 | **Le Guet a des soucis.** Il ferme les yeux sur les petits délits, une semaine au moins |
| 85–00 | **Guerre des gangs.** Voir *La guerre* |

(DSLF 060 l.9-55)

### Preuves

**Procédure.** Le tirage criminel s'ajoute au tirage d'Événements ordinaire, une fois par intermède (DSLF 060 l.5) :

> « During each period of Downtime, after rolling for Events, roll a Criminal Event to see how the organisation is faring in between adventures. » — DSLF 060 l.5

> « A single criminal organisation can only be affected by one Event per downtime, so if multiple characters are invested in the same Enterprise, only the most invested character rolls for a Criminal Event. » — DSLF 060 l.5

> « While these Events may be limited to the period of downtime in which they occur, the GM may make them features of ongoing adventures, particularly in the case of Gang War Events. » — DSLF 060 l.7

Le tirage d'Événements ordinaire est, côté VF, le [Tableau des Événements (d100)](activites.md#tableau-des-événements-d100) (LDB 22 l.8-135) :

« Avant de choisir vos Activités, lancez d'abord 1d100 sur le tableau des Événements ci-après. » (LDB 22 l.5)

**Rapprochement avec ADE3.** Le tirage d'Entreprise d'ADE3 *remplace* le tirage ordinaire, au choix du Personnage investi (ADE3 09 l.5), là où le tirage criminel de DSLF s'y *ajoute* (DSLF 060 l.5). Les deux livres limitent l'organisation à un Événement par intermède. Voir [Événements d'Entreprise (table d100)](entreprises.md#événements-dentreprise-table-d100).

« If a Character has invested in an Enterprise, they may choose to instead roll on the Enterprise Events Table » (ADE3 09 l.5)

### Table

Titres copiés de la source ; le résumé en français qui suit chaque titre n'est pas une citation. Les quatre résultats *Gang War* (85-00) sont détaillés au topic [Guerre des gangs](#guerre-des-gangs-gang-war).

**01-04 : Watch - Good Crooks And Bad Constables** (DSLF 060 l.9). Un commandant du guet corrompu empiète sur le territoire.

> « To keep up, the Character must undertake at least one *Income* Endeavour during this downtime period but receives only 50% of the income. » — DSLF 060 l.9

> « If they do not do this, they may not make any *Maintain Influence* or *Organising Crime* Endeavours. » — DSLF 060 l.9

> « The rivals remain an ongoing threat, and the next 'Gang War' result will involve them. » — DSLF 060 l.9

> « Due to the support they can pull from legitimate Watch members, any Test made to oppose them will be Difficult (-20%). » — DSLF 060 l.9

**05-08 : Watch - Someone Must be Found to Pay for the Crime** (DSLF 060 l.11). Descente du guet, repli dans un repaire plus petit ; le Niveau du gang est réduit d'un Niveau pour les seules Activités *Organising Crime*, jusqu'à ce que trois aventures soient passées ou que le Personnage rachète le Niveau perdu (DSLF 060 l.11).

> « The organisation's level for the purpose of *Organising Crime* » — DSLF 060 l.11

> « Endeavours is reduced by one level until three adventures have passed or the character re-purchases the lost level. » — DSLF 060 l.11

> « If a 'Gang War' event occurs during this period, the rival gang/leader gains +1 SL on all Tests. » — DSLF 060 l.11

La phrase porte deux espaces après *Organising Crime* dans l'extraction (DSLF 060 l.11) ; elle est citée en deux morceaux, de part et d'autre.

**09-12 : Watch - Criminals Become Victims of their Own Success** (DSLF 060 l.13).

> « No Character can make *Organising Crime* Endeavours until the end of the next adventure. » — DSLF 060 l.13

> « In addition, characters with Criminal Careers may not perform the *Income* Endeavour at all until the end of the next adventure. » — DSLF 060 l.13

**13-16 : Watch - Are you Sure this is a Legitimate Business?** (DSLF 060 l.15). Enquête d'agents du fisc ; il faut y consacrer une Activité, ou payer 10 % du coût du dernier *Build Gang* en amendes (DSLF 060 l.15).

> « The Character must spend an Endeavour assisting the investigation or pay 10% of the Enterprise's most recent *Build Gang* » — DSLF 060 l.15

**17-20 : Watch - Keep it Quiet** (DSLF 060 l.17).

> « If you use the *Organising Crime* Endeavour during this period of downtime you gain +50% to any resources you collect. » — DSLF 060 l.17

> « However, you cannot use the *Organising Crime* Endeavour during the next period of downtime. » — DSLF 060 l.17

**21-24 : No Honour Among Thieves** (DSLF 060 l.19).

> « One of your Character's Trappings, whatever is most valuable and portable, is stolen. » — DSLF 060 l.19

**25-28 : Factionalism** (DSLF 060 l.21). Un membre déçu fonde son propre gang ; il est remplacé avant la prochaine aventure.

> « the new gang may become an ongoing threat, and the next 'Gang War' result may involve them. » — DSLF 060 l.21

> « this rival receives a bonus of +10 to opposed Tests. » — DSLF 060 l.21

**29-32 : Market Jitters** (DSLF 060 l.23).

> « The organisation's source of income dries up, meaning it must select a new source of income. » — DSLF 060 l.23

> « If this was the organisation's only source of income, the organisation counts as a Level 1 every time it tries to Get Resource during this downtime » — DSLF 060 l.23

**33-36 : Time to Make an Example** (DSLF 060 l.25). Faire un exemple, ou faire preuve de clémence.

> « until the end of the next adventure, the character gains +10 to Intimidate Tests, but -10 to Charm Tests » — DSLF 060 l.25

> « reducing the criminal organisation's level by 1 until the end of the next adventure. » — DSLF 060 l.25

**37-40 : Knock-on Effects** (DSLF 060 l.27).

> « Roll on the Events Table (**WFRP**, page 193) and apply the effect to a different random Character. » — DSLF 060 l.27

Le renvoi WFRP page 193 se résout par le folio : le Tableau des Événements de la VF est au folio 193 (LDB 22 l.10), entrée de l'Atlas [Tableau des Événements (d100)](activites.md#tableau-des-événements-d100).

**41-44 : A Fortunate Friend** (DSLF 060 l.29). Un prêtre de Ranald se lie au gang.

> « If the Character uses Get Resource they receive d10 shillings per level rather than the usual amount. » — DSLF 060 l.29

> « Alternatively, they may chase off the Priest, but doing so earns Ranald's disfavour, and they lose 1 Fortune Point next session. » — DSLF 060 l.29

**45-48 : Our Man on the Inside** (DSLF 060 l.31).

> « This can be used to either negate a single future Watch Event or grant 2 additional SL on a 'Gang War' Test » — DSLF 060 l.31

**49-52 : You Get What You Take** (DSLF 060 l.33). Objet très illégal ou hérétique trouvé (le MJ le choisit) ; le remettre aux autorités permet de relancer le prochain Événement du guet.

> « Next time the character rolls a Watch Event, that Event may be rerolled. The Character must accept the result of the second roll. » — DSLF 060 l.33

**53-56 : Bad Bookkeeping** (DSLF 060 l.35).

> « The Character must spend an Endeavour catching up on all the duties that their underlings have shirked. » — DSLF 060 l.35

> « This does not count as an *Income* Endeavour. » — DSLF 060 l.35

> « any Skill Tests the Character is required to make as part of their other Endeavours they receive an assist with » — DSLF 060 l.35

**57-60 : Keep Your Friends Close…** (DSLF 060 l.37).

> « The Character may perform a single Endeavour usually restricted to a specific Class, even if he is not of that Class. » — DSLF 060 l.37

Côté VF, les Activités réservées à une Classe sont les [Activités de Classe (LDB 23)](activites.md#activités-de-classe-ldb-23), qu'un Personnage hors Classe peut déjà entreprendre à Difficulté accrue (LDB 23 l.197) ; DSLF ne dit pas si cet Événement lève aussi cette pénalité.

« N'importe quel Personnage peut entreprendre n'importe quelle Activité de Classe » (LDB 23 l.197)

**61-64 : Talent Is Forever** (DSLF 060 l.39).

> « One *Training* Endeavour carried out by the organisation can be carried out at zero monetary cost. » — DSLF 060 l.39

> « Alternatively, one Unusual Learning Endeavour can be carried out at half the monetary cost, but at Average Difficulty (+20%). » — DSLF 060 l.39

Rapprochement VF : *Training* et *Unusual Learning* répondent par leur objet à l'[Entraînement](activites.md#entraînement) et à l'[Apprentissage Particulier](activites.md#apprentissage-particulier) ; DSLF n'en donne pas les noms VF. L'Apprentissage Particulier VF se tente à Difficile (-20) (LDB 23 l.72).

« Tentez un Test **Difficile (-20)** en utilisant la Caractéristique ou la Compétence la plus pertinente pour le Talent » (LDB 23 l.72)

**65-70 : A Little Birdie Told Me** (DSLF 060 l.41).

> « This grants the Character +2 SL to any Tests as part of the next Gang War Event. » — DSLF 060 l.41

> « If the GM wishes the Character may take this opportunity to create a new Contact. » — DSLF 060 l.41

**71-75 : Diversification** (DSLF 060 l.43).

> « Any successful attempts to Get Resource this period of downtime result in double the usual amount of money. » — DSLF 060 l.43

**76-80 : Fell Off The Back Of A Cart** (DSLF 060 l.45).

> « This can be any item of value up to the criminal organisation's costs to grow to its current level. » — DSLF 060 l.45

**81-84 : Trouble for the Watch** (DSLF 060 l.47).

> « For a period of the GM's choosing, but no less than a week, they err on the side of caution and turn a blind eye to petty crimes. » — DSLF 060 l.47

**85-88, 89-92, 93-96, 97-00 : Gang War** (DSLF 060 l.49-55) : voir [Guerre des gangs](#guerre-des-gangs-gang-war).

**Rapprochement VF : Revenus.** Plusieurs Événements jouent sur l'Activité *Income* (DSLF 060 l.9, l.13, l.35) ; côté VF, elle répond par son objet aux [Revenus](activites.md#revenus), que DSLF ne nomme pas en VF.

« Certains résultats du Tableau des Événements page 193 peuvent directement affecter vos revenus. » (LDB 23 l.191)

Points de lecture : (1) le gang est appelé *Enterprise* dans les Événements criminels (DSLF 060 l.5, l.15, l.43, l.51) et dans les titres de table CRIMINAL ENTERPRISES (DSLF 059 l.15) et CRIMINAL ENTERPRISE PERKS (DSLF 066 l.29), sans que le chapitre définisse le terme ni renvoie aux Entreprises d'ADE3 ; il parle aussi de co-investisseurs (DSLF 060 l.53) et du personnage le plus investi (DSLF 060 l.5) sans règle d'investissement. (2) 29-32 et 71-75 supposent des sources de revenus du gang (DSLF 060 l.23, l.43), que le chapitre ne définit nulle part ailleurs (motif cherché dans DSLF 056-067 : source of income) ; les *Sources of Income* sont une notion du gabarit ADE3 (ADE3 12 l.15).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisetable)

---

## Guerre des gangs (Gang War)

**Source :** DSLF 060 l.7-55, DSLF 067 l.37-45

### Règle

#### Les ennuis du gang › La guerre

| 1d100 | La guerre |
|---|---|
| 85–88 | **On prend ton territoire.** Recule : pas d'*Organiser le crime* cet intermède. Résiste : 2 hommes de main en moins au prochain appel, mais +2 DR avec les criminels du coin |
| 89–92 | **Guerre ouverte.** Test d'Intimidation opposé, Intermédiaire (+0), avec +1 DR par niveau de ton gang. Un Test par intermède, jusqu'à ce qu'un camp ait 10 DR |
| 93–96 | **On t'achète le gang**, au double de ton dernier agrandissement. Refuse, et c'est le 97–00 |
| 97–00 | **On veut ta place.** Test d'Intimidation opposé, Intermédiaire (+0). Perdu : −1 niveau. Pas d'agrandissement cet intermède |

(DSLF 060 l.49-55)

- **Pendant la guerre ouverte**, tu ne peux pas agrandir le gang. (DSLF 060 l.51)
- **Tu la gagnes** : plus de guerre pendant 5 intermèdes, et l'argent du gang rapporte la moitié en plus. (DSLF 060 l.51)
- **Tu la perds** : le gang disparaît. (DSLF 060 l.51)

### Preuves

**Où le chapitre la traite.** Le chapitre nomme la guerre des gangs à deux endroits : quatre résultats de la table des Événements criminels titrés *Gang War* (DSLF 060 l.49-55), seule mécanique ; un encadré *Gang War* (DSLF 067 l.37-45), narratif et sans règle. Il ne lui consacre pas de section de règles propre. Le MJ peut faire de ces Événements le fil d'aventures suivies (DSLF 060 l.7).

### Les quatre Événements Gang War

**85-88 : Gang War - He's No Longer With Us** (DSLF 060 l.49).

> « Another gang encroaches onto the territory. If the Character backs down, they may not make *Organising Crime* Endeavours during this period of downtime. » — DSLF 060 l.49

> « If the Character fights back, the number of Racketeers who turn up the next time the Character uses Get Muscle is reduced by 2, but the Character gains a +2 SL bonus to interact with local criminals, who respect them for taking a stand. » — DSLF 060 l.49

**89-92 : Gang War - Turning the Heat Up** (DSLF 060 l.51). Guerre ouverte, résolue sur plusieurs intermèdes.

> « A rival gang instigates an all-out war. Make an **Opposed Challenging (+0) Intimidation** Test against the upstart and record the result, adding +1 SL for each level of the gang. » — DSLF 060 l.51

> « The war continues into subsequent downtimes: make a further test each downtime until one side achieves 10 SL. » — DSLF 060 l.51

> « No *Build Gang* Endeavours may be made with the Enterprise while the conflict continues. If the rivals win, the Enterprise is disbanded. » — DSLF 060 l.51

> « If the character wins, all "Gang War" results are ignored for the next 5 downtimes, during which any successful attempts to Get Resource benefit from a 50% increase to earnings. » — DSLF 060 l.51

Tant que dure la guerre, aucune Activité *Build Gang* n'est possible (DSLF 060 l.51) ; 97-00 porte la même interdiction pour l'intermède en cours (DSLF 060 l.55).

**93-96 : Gang War - A Tempting Offer** (DSLF 060 l.53).

> « A member of the Inner Circle, or an underling backed by mysterious sponsors offers to purchase the gang. » — DSLF 060 l.53

> « If the Character and their co-investors accept, they lose control of the gang and they gain wealth equal to double the organisation's most recent cost to grow. » — DSLF 060 l.53

> « However, this offer is not a suggestion, and if the character declines, replace it with **"97-00: Gang War – Regicide"**. » — DSLF 060 l.53

**97-00 : Gang War - Regicide** (DSLF 060 l.55). Un membre, tel un sous-chef, tente de prendre le contrôle.

> « A gang member, such as an underboss, makes a play for control, resulting in a bloody conflict that costs the organisation significant resources. » — DSLF 060 l.55

> « If you lose the organisation's level is reduced by one. » — DSLF 060 l.55

> « Furthermore, no *Build Gang* Endeavours may be made with the organisation during this downtime. » — DSLF 060 l.55

Le Test de 97-00 est, comme en 89-92, un Test opposé d'Intimidation Challenging (+0) contre l'usurpateur (DSLF 060 l.55).

### Événements qui préparent ou modifient la prochaine guerre

- 01-04 : la garde corrompue sera l'adversaire du prochain résultat *Gang War*, et tout Test pour s'y opposer est Difficult (-20%) (DSLF 060 l.9).
- 05-08 : pendant la période réduite, le gang rival gagne +1 DR à tous ses Tests si un Événement *Gang War* survient (DSLF 060 l.11).
- 25-28 : le gang dissident peut être l'adversaire du prochain résultat *Gang War*, avec +10 aux Tests opposés (DSLF 060 l.21).
- 45-48 : l'informateur du guet peut accorder 2 DR de plus à un Test *Gang War* (DSLF 060 l.31).
- 65-70 : l'informateur chez le rival accorde +2 DR aux Tests du prochain Événement *Gang War*, puis rejoint le gang (DSLF 060 l.41).
- 89-92 gagné : les résultats *Gang War* sont ignorés pendant 5 intermèdes (DSLF 060 l.51).

### L'encadré Gang War (narratif)

> « The hardest thing for any criminal organisation is to keep it from erupting into war within itself. » — DSLF 067 l.39

L'encadré décrit ensuite les tensions d'Altdorf après les Fog Riots de 2506 IC (DSLF 067 l.41), le déclin de Bleyden à Middenheim (DSLF 067 l.43), et la guerre que Grossbart prépare à Marienburg (DSLF 067 l.45). L'ouverture du chapitre rappelle la guerre interne passée de la League (DSLF 056 l.21). Aucune de ces lignes ne porte de règle.

### Rapprochement avec les guerres de territoire d'ADE3

ADE3 traite le conflit entre gangs dans son gabarit *Criminal Gang* : voir [Gang criminel : guerres de territoire](entreprises.md#gang-criminel--guerres-de-territoire) et [Type : Gang criminel (Criminal Gang)](entreprises.md#type--gang-criminel-criminal-gang). Les deux livres ouvrent un résultat d'empiètement par une phrase presque identique (« Another gang encroaches onto the territory. », DSLF 060 l.49), avec des effets différents :

> « Another gang encroaches onto your Gang's territory. If you back down, no Characters can use the Enterprise for *Income* » — ADE3 12 l.35

En face, DSLF 85-88 interdit *Organising Crime* (DSLF 060 l.49) ; en cas de riposte, ADE3 donne l'État *Fatigued* et +20 pour traiter avec les criminels locaux (ADE3 12 l.35), DSLF retire 2 Racketeers et donne +2 DR (DSLF 060 l.49).

De même, ADE3 Alternate Event 2 (ADE3 12 l.39) et DSLF 17-20 *Keep it Quiet* (DSLF 060 l.17) partagent le motif du coup qui attire la loi, avec +50 % : ADE3 sur l'*Income*, DSLF sur les ressources d'*Organising Crime*.

> « Your latest score is such a major coup, it draws heat from law enforcement. » — ADE3 12 l.39

ADE3 propose aussi une offre de rachat, *Offer to Buy-Out* (ADE3 09 l.137-139), dont la forme (co-investisseurs, double du dernier coût) est proche de DSLF 93-96 (DSLF 060 l.53) ; pour une Entreprise criminelle, ADE3 remplace ce résultat par le conflit avec un rival (ADE3 12 l.53-55).

> « If the Character and their co-investors accept, they lose any benefits provided by the Enterprise » — ADE3 09 l.139

ADE3 laisse la guerre de territoire menée en aventures sans chiffre (ADE3 12 l.57-59) ; DSLF chiffre une résolution sur plusieurs intermèdes, au seuil de 10 DR (DSLF 060 l.51). Aucun des deux livres n'articule son système avec celui de l'autre.

Ambiguïtés : (1) DSLF 060 l.31 parle d'un *Gang War Test* et DSLF 060 l.41 de *any Tests as part of the next Gang War Event*, mais seuls 89-92 et 97-00 définissent un Test (DSLF 060 l.51, l.55) ; 85-88 et 93-96 n'en ont pas. (2) DSLF 060 l.51 dit *record the result* puis *until one side achieves 10 SL* sans dire si les DR s'additionnent d'un intermède à l'autre. (3) 89-92 dissout *the Enterprise* (DSLF 060 l.51), terme que le chapitre ne définit pas. (4) 93-96 renvoie à 97-00 sous le titre *Gang War – Regicide* (tiret demi-cadratin, DSLF 060 l.53), alors que l'entrée imprime *Gang War - Regicide* (trait d'union, DSLF 060 l.55).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organiserapprochement-avec-les-guerres-de-territoire-d-ade3)

---

## Obligations des membres (cotisations, territoire)

**Source :** DSLF 061 l.3-17

### Règle

#### Être membre › Ta part

**Chaque mois, autant de pièces de ton Statut que le niveau du gang.** Un Voleur de Bronze dans un gang de niveau 3 paie 3 sous. (DSLF 061 l.11)

### Preuves

La section se place du côté du membre d'une organisation, pas du chef (DSLF 061 l.5).

**Paying Your Dues.** Formes possibles de la cotisation (DSLF 061 l.9) :

> « This might be a one-off payment to gain admittance, a monthly or yearly membership fee, or a percentage cut of the rewards of its members' activities (and maybe all of the above). » — DSLF 061 l.9

Règle chiffrée, avec son exemple (DSLF 061 l.11) :

> « Generally speaking, a criminal must pay 1 coin determined by their status for every level of the gang to which they belong, per month. » — DSLF 061 l.11

> « So a Thief (Brass 3) who is a member of the Essen Black Rose Lodge (Level 3) must pay three pennies a month. » — DSLF 061 l.11

Le texte ne nomme la pièce que par l'exemple (pennies pour un Statut Brass) ; il ne donne pas la pièce d'un Statut Silver ou Gold. Les membres du sommet paient relativement moins, selon une hiérarchie féodale ou un fonctionnement de club (DSLF 061 l.13).

**Marking Your Territory** (DSLF 061 l.17) :

> « One of the most important tasks of a criminal organisation is to regulate and coordinate criminal activity within a region » — DSLF 061 l.17

Les grandes organisations divisent leur territoire entre sous-chefs et meneurs (DSLF 061 l.17). L'encadré *The Black Rose Lodges* qui suit est narratif (DSLF 061 l.19-31) ; ses Niveaux sont au topic [Organisations criminelles nommées](#organisations-criminelles-nommées-et-leur-niveau).

Le chapitre ne relie pas cette cotisation aux Activités du chef de gang (motifs cherchés dans DSLF 058-060 : dues, membership fee) : rien ne dit qu'un chef de gang de PJ la perçoit.

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organiseobligations-des-membres-cotisations-territoire)

---

## Quotas des Petits Rois de Middenheim

**Source :** MCLB 06 l.78-88

### Règle

#### Être membre › À Middenheim

**Les Petits Rois** ont leurs propres règles. Cherche leurs hommes dans une taverne, avec un Test de Ragot Facile (+40). (MCLB 06 l.80)

- **Chaque semaine, tu paies ton Statut.** Un Filou, Bronze 3, donne 12 sous par mois. (MCLB 06 l.82)
- **Pris à voler sans payer** : moitié plus cher, aussi longtemps que tu as triché. (MCLB 06 l.84)
- **Tu ne peux pas payer ?** Tu deviens leur rançonneur pour un temps. (MCLB 06 l.88)

### Preuves

*Middenheim : la cité du Loup Blanc* chiffre pour les Petits Rois (*Low Kings*) le quota que DSLF 061 laisse général. Il donne aussi le seul Test qui mène à une organisation (MCLB 06 l.80), dans une taverne de son territoire :

> « Si un Roublard souhaite profiter du parrainage de l'un des Petits Rois, il doit d'abord approcher l'un de ses hommes de main, s'enregistrer auprès de son organisation, et s'accorder avec elle sur un quota. » — MCLB 06 l.80

> « y réussir un Test de **Ragot Facile (+40)** » — MCLB 06 l.80

Le quota est hebdomadaire et ne dépend pas du Niveau de l'organisation (MCLB 06 l.82) :

> « Le quota est égal au Statut du criminel, et doit être payé chaque semaine (bien que les rançonneurs ne viennent généralement le récupérer qu'à la fin de chaque mois). Ainsi, un Filou (Bronze 3) devra payer 12 sous de cuivre par mois, et un receleur (Argent 2) devra payer 8 pistoles d'argent par mois. » — MCLB 06 l.82

Le criminel indépendant découvert peut entrer dans le système contre un supplément (MCLB 06 l.84) :

> « Ce supplément punitif ajoute 50 % au compte pendant une période égale à la durée estimée des opérations du criminel sur le territoire avant de se plier au quota. » — MCLB 06 l.84

Hors du territoire, les agents de « l'Homme » exigent plutôt une amende unique, dont le montant n'est pas donné (MCLB 06 l.86).

Un quota impayé se rembourse par le travail (MCLB 06 l.88) ; ni la durée de ce travail ni la part de dette qu'il efface ne sont chiffrées :

> « Un criminel qui ne parvient pas à payer son quota peut rembourser ses dettes en devenant provisoirement rançonneur pour le compte de son Petit Roi. » — MCLB 06 l.88

**Écart avec DSLF.** DSLF 061 l.11 compte une pièce du Statut par Niveau du gang et par mois ; MCLB 06 l.82 compte le Statut entier, chaque semaine. Aucun des deux passages ne renvoie à l'autre.

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisequotas-des-petits-rois-de-middenheim)

---

## Crime à grande échelle et arrangements (Large Scale Crime, Dirty Dealings)

**Source :** DSLF 064 l.3-19, DSLF 065 l.3-15

Ces deux sections sont descriptives : aucune n'ajoute de Test, de coût ni de table.

**Large Scale Crime** : activités hors de portée du criminel solitaire (DSLF 064 l.5).

- *Protection Rackets* (DSLF 064 l.9) : les paiements ne protègent que des voleurs payés, sauf si une organisation contrôle le quartier.

> « If a district is controlled by an organisation, this can become an efficient means of protection. » — DSLF 064 l.9

- *Smuggling* (DSLF 064 l.13-15) : rentable seulement en gros volume, avec des lieux de stockage sûrs.

> « Smuggling operations involving the movement of contraband, such as Black Lotus or Bretonnian brandy, are only profitable if it is moved in bulk. » — DSLF 064 l.15

- *Entertainments* (DSLF 064 l.19) : maisons de jeu, arènes et fosses servent à cacher l'argent et de lieu de rencontre.

> « Creative accounting can hide illicit funds within the normal, legal, flow of cash. » — DSLF 064 l.19

**Dirty Dealings.**

- *The Watch* (DSLF 065 l.7-9) : arrangement tacite entre guet et organisation.

> « The law might lay off certain members and locations, leaving the organisation to run certain operations without interruption. » — DSLF 065 l.9

> « In return, the organisation shows restraint, avoids messing with those who have influence to put pressure on the watch » — DSLF 065 l.9

- *Guilds* (DSLF 065 l.13-15) : les marchands pauvres cherchent la protection, les riches financent leur propre garde ; certaines organisations criminelles se confondent avec des guildes.

> « A criminal organisation may be so embroiled in guild business that there is little to differentiate the criminal and legitimate organisations. » — DSLF 065 l.15

Ces passages éclairent les colonnes Influence (fonctionnaires, guildes) et Legal Trouble (guet, juge) de la table des Niveaux (DSLF 059 l.17-21), sans que le texte fasse lui-même le lien.

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisecrime-a-grande-echelle-et-arrangements-large-scale-crime-dirty-dealings)

---

## Avantages des membres (Perks of Membership)

**Source :** DSLF 066 l.3-35

### Règle

#### Être membre › Ce que le gang t'apporte

| Niveau | Il te présente | Il te fournit |
|---|---|---|
| 1 | Entremetteur, Racketteur | Plans des lieux publics |
| 2 | Et Charlatan, Receleur | Horaires du Guet |
| 3 | Et Faussaire | Plans des égouts et des grands bâtiments |
| 4 | Tous les Contacts | Clés copiées, complices sur place |

(DSLF 066 l.29-35)

| Niveau | Il vend pour toi, par mois | Il te défend pour un crime |
|---|---|---|
| 1 | 10 CO | Mineur ou Modéré |
| 2 | 20 CO | Mineur ou Modéré |
| 3 | 40 CO | Jusqu'à Grave |
| 4 | 80 CO | Tous |

(DSLF 066 l.29-35)

**Arrêté**, le MJ décide si le gang t'aide. Il peut aussi préférer te faire taire. (DSLF 066 l.25-27)

### Preuves

Quatre avantages, décrits puis chiffrés par Niveau d'organisation dans une table.

- *Training and Specialist Help* (DSLF 066 l.9) : spécialistes fiables, guetteurs, diversions, et Contacts tel un barbier-chirurgien.

> « A gang can put members in touch with specialists whose membership should ensure they can be trusted not to double-cross a rogue mid-heist. » — DSLF 066 l.9

- *News and Rumours* (DSLF 066 l.13-15) : courtiers en informations, plans, horaires de patrouilles, clés copiées.

> « They could provide plans showing sewer networks or secret passages beneath a manor, a schedule of Watch patrols, pre-copied keys to government buildings » — DSLF 066 l.15

- *Fencing* (DSLF 066 l.19-21) : un receleur estime les objets et les fait sortir de la ville.

> « A rogue with access to such specialists can earn considerably more of an item's true value than one who does not. » — DSLF 066 l.21

- *Protection From The Law* (DSLF 066 l.25-27) : faire libérer un membre arrêté, ou le faire taire.

> « if the captured member is not worth the cost and time to be extracted legally from the authorities, a more immediate form of silencing them might be preferred. » — DSLF 066 l.25

Le soutien dépend de la taille et de la gravité du crime, et reste au MJ (DSLF 066 l.27) :

> « It is up to the GM to determine if the organisation helps, and how they do so. » — DSLF 066 l.27

**Table** (DSLF 066 l.29-35), reproduite telle quelle :

| CRIMINAL ENTERPRISE PERKS |                                           |                                       |                                           |                                          |
|---------------------------|-------------------------------------------|---------------------------------------|-------------------------------------------|------------------------------------------|
| Organisation Level        | Facilitate Links to Contacts:             | News and Rumours                      | Will Help Fence:                          | Provide Lawyers for Memebers Accused of: |
| 1                         | Bawd, Racketeer                           | Plans of Public Areas                 | Goods of a value of up to 10 GC per Month | Trivial and Moderate Crimes              |
| 2                         | Bawd, Charlatan, Fence, Racketeer         | Schedules of Watch Patrols            | Goods of a value of up to 20 GC per Month | Trivial and Moderate Crimes              |
| 3                         | Bawd, Charlatan, Fence, Forger, Racketeer | Plans of Sewers and Notable Buildings | Goods of a value of up to 40 GC per Month | Trivial, Moderate and Serious Crimes     |
| 4                         | All Contacts                              | Copied Keys, Friendly Insiders        | Goods of a value of up to 80 GC per Month | All Crimes                               |

Renvois : *see page 96* (DSLF 066 l.27) désigne le folio 96 de DSLF, *Degrees of Punishment* (DSLF 089 l.3), *Typical Punishments* (DSLF 090 l.3) et *Crimes by Career* (DSLF 091 l.3), aux entrées [Peines : degrés et listes](justice.md#peines--degrés-et-listes-degrees-of-punishment-typical-punishments) et [Crimes par Carrière](justice.md#crimes-par-carrière-crimes-by-career). Les Contacts nommés par la colonne Facilitate Links to Contacts (Bawd, Charlatan, Fence, Forger, Racketeer) sont ceux du chapitre des Contacts (DSLF 047 l.3), voir [Contacts](contacts.md#sortes-de-contacts-et-profils).

Défauts du texte : *Memebers* dans l'en-tête de la table (DSLF 066 l.31). La catégorie *Trivial* de la colonne des avocats (DSLF 066 l.32) est absente des pages de folio 96 (motif cherché : Trivial, dans DSLF 089-091) ; le mot reparaît au folio 98, table *Bribery* (DSLF 096 l.17).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organiseavantages-des-membres-perks-of-membership)

---

## Honneur entre voleurs : cultes et organisations (Honour Amongst Thieves)

**Source :** DSLF 067 l.3-35, DSLF 060 l.71-85, DSLF 067 l.47-63

Section descriptive, sans mécanique. Principe (DSLF 067 l.5) :

> « A Rogue is only likely to obey an organisation's rules for as long as it continues to benefit them. » — DSLF 067 l.5

**Hooks et Fish** (DSLF 067 l.7-17) : voir [Organisations criminelles nommées](#organisations-criminelles-nommées-et-leur-niveau).

**Le culte de Ranald** (DSLF 067 l.19-25) : la violence des organisations répugne au culte.

> « No sincere Ranaldan would happily work for those who resort to bloodshed, no matter how much they offered in terms of a cut of the loot. » — DSLF 067 l.23

> « For devotees of Ranald, membership of a criminal gang is intolerable, and they find ways to escape the organisation. » — DSLF 067 l.25

L'exemple est Kurt von Shent, devenu Hans von Kleptor, prêtre de Ranald au Gilt House Temple de Marienburg (DSLF 067 l.25). L'Événement criminel 41-44 fait aussi d'un prêtre de Ranald un ami du gang qui le détourne de la violence (DSLF 060 l.29).

**Criminals and Other Gods** (DSLF 067 l.29-35) : piété de façade ou sincère ; les Hooks affichent leur dévotion à Sigmar et Shallya, les Fish s'en gardent ; le recours au Chaos est rare.

> « The ringleaders of criminal gangs can be sincere believers, even miracle-working priests. » — DSLF 067 l.29

**Gang War** (DSLF 067 l.37-45) : voir [Guerre des gangs](#guerre-des-gangs-gang-war).

**Urban Myths** : deux encadrés de légendes, *The Kid* (DSLF 060 l.71-85) et *Johann the Knife* (DSLF 067 l.47-63), sans règle. Leurs titres sont fondus dans l'extraction (*Urban Myths The Kid*, DSLF 060 l.71 ; *Urban Myths Johann the Knife*, DSLF 067 l.47).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisehonneur-entre-voleurs-cultes-et-organisations-honour-amongst-thieves)

---

## PNJ : Albrecht 'The Fish' et Gunna von Sperren

**Source :** DSLF 062 l.3-27, DSLF 063 l.3-27

### Albrecht 'The Fish' — Gang Boss

Ancien des Fish d'Altdorf revenu à Marienburg, fournisseur de drogues ; allié de confiance d'Adalbert Henschmann, il veut pourtant le renverser et s'est lié à Grossbart, membre de l'Inner Circle (DSLF 062 l.5-11).

> « Silver 3 - Organisation Level 2 » — DSLF 062 l.15

Profil (DSLF 062 l.17-19), reproduit tel quel :

| M   | WS  | BS  | S   | T   | I   | Ag  | Dex | Int | WP  | Fel | W   |
|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|
| 4   | 62  | 33  | 49  | 51  | 42  | 44  | 40  | 58  | 54  | 51  | 196 |

> « **Traits:** Armour 1 (6), Ranged (Crossbow Pistol) +7 (10), Weapon (Boat Hook) +8, Weapon (Sword) +8 » — DSLF 062 l.21

> « **Skills:** Athletics 54, Bribery 66, Climb 59, Charm 66, Consume Alcohol 66, Cool 74, Dodge 54, Endurance 61, Evaluate 73, Gamble 68, Gossip 71, Haggle 71, Intimidate 69, Language (Wasteland) 68, Leadership 66, Lore (Wasteland) 63, Melee (Basic 72, Brawling 77), Perception 52, Ranged (Bow 36, Crossbow 48), Row 59, Sail 54, Secret Signs (Smuggler) 73, Stealth (Urban) 59, Swim 59 » — DSLF 062 l.23

> « **Talents:** Criminal, Dealmaker, Dirty Fighting, Doomed: *"the puppet master is hung by strings of his own"*, Embezzle, Etiquette (Criminals), Etiquette (Guilder), Iron Will, Lightning Reflexes, Menacing, Resistance (Poison), Savvy, Sixth Sense, Strider (Marshes), Strike Mighty Blow, Strike to Stun, Strong Back, Strong Legs, Sturdy, Super Numerate, Tenacious, Very Strong, Warrior Born » — DSLF 062 l.25

> « **Trappings:** Boat Hook, Crossbow Pistol with 10 Bolts, Leather Jack, Purse containing 30 Silver Shillings, Sword, Vial containing three doses of Black Lotus » — DSLF 062 l.27

Défaut : la colonne W porte 196 (DSLF 062 l.19). La même valeur figure dans la couche texte du PDF (relevé d'une session antérieure), ce n'est donc pas un artefact de la conversion en Markdown ; la valeur n'est pas corrigée ici.

### Gunna von Sperren — Smuggler Queen of Nordland

Reine des contrebandiers de Hargendorf, à la tête de sept réseaux confiés à ses enfants (DSLF 063 l.5-11) ; le texte renvoie pour ces réseaux à *Salzenmund: City of Salt and Silver* (DSLF 063 l.9), livre VO présent sous `Source/Salzenmund - City Of Salt & Silver/` et inscrit à `src/data/books.json`, non lu ici.

> « Silver 3 - Organisation Level 3 » — DSLF 063 l.15

Profil (DSLF 063 l.17-19), reproduit tel quel :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 37 | 33 | 34 | 38 | 51 | 52 | 55  | 54  | 55 | 52  | 14 |

> « **Traits:** Ranged (Repeater Pistol loaded with Aqshy-Infused Powder) +10 (10), Weapon (Sword) +7 » — DSLF 063 l.21

> « **Skills:** Animal Care 59, Athletics 57, Bribery 67, Charm 67, Consume Alcohol 43, Cool 65, Drive 62, Evaluate 69, Gamble 59, Gossip 67, Haggle 67, Intimidation 49, Intuition 61, Leadership 72, Language (Guilder 69, Kislev 59, Wastelander 59), Lore (Nordland 69, Riverways 59), Melee (Basic) 47, Perception 66, Ranged (Blackpowder) 38, Row 39, Sail 67, Secret Signs (Smuggler) 69, Stealth (Rural) 62, Swim 44 » — DSLF 063 l.23

> « **Talents:** Blather, Briber, Coolheaded, Criminal, Dealmaker, Doomed: *"beware the ambition of young princes"*, Embezzle, Etiquette (Criminals), Etiquette (Guilder), Fearless (Riverwardens), Kingpin, Luck, Read/Write, Savvy, Strider (Coastal), Suave, Super Numerate » — DSLF 063 l.25

> « **Trappings:** Impeccable dress in the latest fashion, Pet Hyenadon, Purse containing 20 Silver Shillings, Repeater Pistol loaded with Aqshy-Infused Powder (see **Up In Arms**, page 101-102), Sword » — DSLF 063 l.27

Renvoi : la ligne des possessions renvoie à *Up In Arms*, page 101-102 (DSLF 063 l.27). C'est le supplément VF *Aux Armes* (AA). Ses folios 101-102 portent la table des armes à poudre, ligne Pistolet à répétition (AA 08 l.454, folio ouvert à AA 08 l.433), et la table des munitions, ligne Poudre imprégnée d'Aqshy (AA 08 l.500, folio ouvert à AA 08 l.471). La description de la poudre est au folio 104 (AA 08 l.542) : [AA : armes à poudre à canon et munitions — tables](combat.md#aa--armes-à-poudre-à-canon-et-munitions--tables).

« Tout Test raté incluant un 8 ou un 9 sur le dé des dizaines ou celui des unités est considéré comme une Maladresse quand vous utilisez cette poudre. » (AA 08 l.542)

Défauts du texte : le titre du profil dit SMUGGLER KING (DSLF 063 l.13), le titre de section Smuggler Queen (DSLF 063 l.3) ; le nom s'écrit *von Sperran* une fois (DSLF 063 l.11). Le titre de fichier abrège en *The Smuggler Queen* le titre de section *The Smuggler Queen of Nordland* (DSLF 063 l.3).

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organisegunna-von-sperren-smuggler-queen-of-nordland)
## Vol à la tire — le Test, la bourse et la victime (Pilfering in the Game)

**Source :** DSLF 026 l.13, DSLF 027 l.19, DSLF 027 l.31-91

### Règle

#### Faire les poches › Le Test, avec ses résultats

**Test d'Escamotage opposé à la Perception :** (DSLF 027 l.19)

| Tes DR | Résultat |
|---|---|
| +1 ou plus | Tu as l'objet, et personne n'a rien vu |
| Réussi sans DR | Tu as l'objet. Ta victime crie au voleur en 1d10 Rounds au plus |
| Raté sans DR | Tu n'as rien, et elle ne sait rien |
| −1 ou moins | Tu n'as rien, et elle t'a vu |

(DSLF 027 l.21-27)

**Quelqu'un surveille les voleurs dans le coin ?** Fais aussi le Test contre lui. (DSLF 026 l.13)

#### Faire les poches › Une bourse

**Elle contient autant de pièces que le Statut de sa victime** : 5 pistoles pour un Marchand, Argent 5. (DSLF 027 l.31)

**En option**, lance 2d10 : (DSLF 027 l.33)

| 2d10 | Le contenu d'une bourse |
|---|---|
| 2 | Un objet compromettant : lance au tableau suivant |
| 3–4 | Rien |
| 5–6 | Une seule pièce de son Statut |
| 7 | Une paire de dés en os : 10 sous |
| 8–9 | Un mouchoir en taffetas : 1 pistole. Brodé de ses initiales sur 5 ou plus à 1d10 |
| 10–12 | Deux fois l'argent normal |
| 13 | Une bague d'argent au griffon : 3 pistoles |
| 14 | Un mouchoir de soie : 3 pistoles 6 sous. Brodé de ses initiales sur 5 ou plus à 1d10 |
| 15 | De bons gants de cuir : 4 pistoles |
| 16 | Une bague au rubis : 5 pistoles |
| 17 | Un marteau de Sigmar en argent : 6 pistoles 8 sous |
| 18 | Deux fois l'argent normal, et 1d10 pièces |
| 19 | Un flacon de parfum : 10 pistoles |
| 20 | Un collier de perles : 10 pistoles |

(DSLF 027 l.37-53)

**Un objet compromettant ?** Lance encore 2d10 : (DSLF 027 l.40)

| 2d10 | L'objet compromettant |
|---|---|
| 2 | Un morceau de malepierre dans une boîte en plomb : influence corruptrice Modérée, 3 CO |
| 3–4 | L'insigne d'un culte interdit : 6 pistoles 8 sous |
| 5 | Un pamphlet révolutionnaire |
| 6 | Un document codé |
| 7–9 | 1d10 doses de Délice de Ranald : 18 pistoles chacune |
| 10–12 | Une bague au saphir, déjà volée : 5 pistoles |
| 13–15 | L'insigne d'un gang violent : 6 pistoles 8 sous |
| 16–17 | Un os, peut-être pour un rite nécromantique |
| 18 | Une fiole : un alcool rare, ou une potion magique |
| 19 | Une pierre d'elfe, qui contient l'essence d'un mort. Les Elfes récompensent qui la rend |
| 20 | 2 doses de Lotus noir |

(DSLF 027 l.55-68)

#### Faire les poches › Une victime pas comme les autres

**En option**, lance 2d10 : (DSLF 027 l.35)

| 2d10 | Ta victime |
|---|---|
| 2 | Te connaît de vue. Test de Perception Difficile (−20) pour t'en rendre compte |
| 3 | A un don : voyant, devin, apprenti sorcier |
| 4 | A des amis dans la pègre |
| 5 | Est mutilée. 1d10 : 1–3 jambe, 4–6 bras, 7–8 yeux, 9 langue, 10 oreilles |
| 6 | Porte une fausse bourse de 2 sous. Sur 1 à 1d10, une aiguille l'empoisonne : Test de Perception Intermédiaire (+0), ou l'État Empoisonné |
| 7 | Ne se méfie pas : −1 DR à sa Perception |
| 8 | Est ivre ou droguée |
| 9 | Est un vétéran : Trait *Élite* |
| 10 | Est une brute : Trait *Brutal* |
| 11 | Est prudente : elle peut relancer un Test, une fois, contre ton vol |
| 12 | Est maligne : Trait *Intelligent* |
| 13 | Couve la *Vérole Urticante*. Test de Perception Accessible (+20) pour voir les cloques à temps |
| 14 | Te sera utile un jour |
| 15 | Est nerveuse : +1 DR à sa Perception |
| 16 | Vole aussi |
| 17 | A des amis puissants |
| 18 | Te cherchera pour se venger |
| 19 | A la *Peste Noire* et des puces. Test de Perception Intermédiaire (+0) pour le voir à temps |
| 20 | Cache une mutation, que tu peux découvrir. 1d10 : 1–2 pattes de bête, 3–4 obèse, 5–6 très maigre, 7–8 genoux en trop, 9–10 plumes |

(DSLF 027 l.70-91)

### Preuves

> « Usually, when a Character attempts to pick a pocket, they test against the Perception of the person they are trying to steal from. However, if anyone in the area is being vigilant of pickpockets, an Opposed Sleight of Hand/Perception Test must be made against them as well as the victim. If a vigilant bystander spots a thief at work, it is up to them what they do with such information. Most folk do raise the alarm and seek the arrest of a thief. » — DSLF 026 l.13

> « In order to acquire an item from another person a Character needs to pass an **Opposed Sleight of Hand/ Perception** Test. Calculate the SL scored by the Character attempting to pick a pocket and refer to the table below. » — DSLF 027 l.19

> « If a pickpocket lifts a Character's purse, it typically contains coins equal in value to their status. So, the purse of a Merchant (Silver 5) contains five silver shillings, and that of a Villager (Brass 3) contains three pennies. This is representative of the cash most Characters take with them when walking the streets or spending time in a tavern bar. » — DSLF 027 l.31

> « As an option, the GM may roll on The Contents of a Purse Table on page 28 to determine some extra detail about the contents of a victim's purse or other small items of value that may be on their person. » — DSLF 027 l.33

> « Unless they already know the person, they are attempting to rob, the pickpocket may suffer or benefit from a complication resulting from the individual character of their victim. As an option, the GM may consult the Victim Quirk Table on page 29 for ideas about the qualities of a victim that may complicate a theft. » — DSLF 027 l.35

| 2D10 | Result | DSLF 027 l.39 |
|---|---|---|
| 2 | Something Incriminating: The victim carries an item of value, but it is dangerous or incriminating and the pickpocket may prefer not to be in possession of it. Roll on the Incriminating Artefact Table. | DSLF 027 l.40 |
| 3 to 4 | Moths: The purse contains nothing. | DSLF 027 l.41 |
| 5 to 6 | Out of Pocket: The victim possesses a single coin determined by their status. | DSLF 027 l.42 |
| 7 | Set of Bone Dice: This pair of dice is worth 10d. | DSLF 027 l.43 |
| 8 to 9 | Taffeta Handkerchief: A fine handkerchief worth 1/–. Roll D10, on a 5 or more the item is monogrammed. | DSLF 027 l.44 |
| 10 to 12 | Payday: The victim carries twice as much money as they normally would. | DSLF 027 l.45 |
| 13 | Silver Ring with Griffon Decoration: This piece of jewellery is worth 3/–. | DSLF 027 l.46 |
| 14 | Silk Handerkerchief: A fine silk handkerchief worth 3/6. Roll D10, on a 5 or more the item is monogrammed. | DSLF 027 l.47 |
| 15 | Leather Gloves: A pair of well made gloves worth 4/–. | DSLF 027 l.48 |
| 16 | Ruby Ring: A silver ring set with a red precious stone worth 5/–. | DSLF 027 l.49 |
| 17 | Silver Hammer Badge: A small but intricate badge declaring the wearer's devotion to Sigmar worth 6/8. | DSLF 027 l.50 |
| 18 | Big Spender: As well as coins equal to double the owner's status add a further d10 coins. | DSLF 027 l.51 |
| 19 | Bottle of Perfume: A small glass bottle with a silver stopper, containing a musky fluid worth 10/–. | DSLF 027 l.52 |
| 20 | String of Miraglianese Pearls. This necklace is a loop of pearls harvested from the Tilean Sea worth 10/–. | DSLF 027 l.53 |
| 2D10 | Result | DSLF 027 l.57 |
| 2 | Chunk of Warpstone: Kept in a lead-lined case, the stone is a Moderate Corrupting Influence and worth 3 GC. | DSLF 027 l.58 |
| 3 to 4 | Silver Badge: The badge displays the symbol of a profane cult or proscribed god, such as Khaine, Stromfels, or one of the gods of Chaos. Ownership of this artefact may be criminal in itself. It is worth 6/8 to the right buyer. | DSLF 027 l.59 |
| 5 | Seditionary Tract: A pamphlet expousing revolutionary ideals, such as the satirical poems of Altdorf 's Kloszowskiites, or the radical social reforms proposed by Middenheim's New Millennialists. | DSLF 027 l.60 |
| 6 | Mysterious Document: This small scroll contains some sort of secret written in a complex cipher. They could be the notes of a spying organisation, such as Marienburg's Fog Walkers, or an assassin's contract. | DSLF 027 l.61 |
| 7 to 9 | Laughing Powder: D10 doses. Also called Ranald's Delight (WFRP page 306) Each dose may be sold for 18/–. | DSLF 027 l.62 |
| 10 to 12 | Hot Item: The victim is in possession of a sapphire ring worth 5/–. However, they themselves acquired this ring through sharp practice, dodgy dealing, or theft. | DSLF 027 l.63 |
| 13 to 15 | Silver Badge: The badge is worth 6/8.It displays the symbol of a gang with marked violent or criminal tendancies, such as Altdorf 's Hooks or Fish, and people may hate or fear those who display such a sign of affiliation. | DSLF 027 l.64 |
| 16 to 17 | Bone Relic: Whilst this may be nothing more than a grisy trophy, perhaps it was intended for a necromantic rite. | DSLF 027 l.65 |
| 18 | Mysterious Vial: This small glass jar contains a strange liquid. It may be nothing more than a shot of exotic spirit, but may be a magical potion (see Winds of Magic, page 154) | DSLF 027 l.66 |
| 19 | Wayshard: These large gemstones contain the soul essence of dead Elves. Whilst they can aid navigation Elves do not trust them in the hands of others, but may reward those who return it to them. | DSLF 027 l.67 |
| 20 | Vial of Black Lotus: 2 doses of the poison (WFRP page 306) prepared for use as Blade Venom. | DSLF 027 l.68 |
| 2D10 | Result | DSLF 027 l.72 |
| 2 | Already Acquainted: The victim is vaguely familiar with the Character, having met them before or having witnessed their previous antics. The degree to which they know the Character is left to the GM, and the Character may take a Hard (-20) Perception Test to spot the flicker of recognition on their face. | DSLF 027 l.73 |
| 3 | Uncanny Ability: The victim possesses a preternatural ability that makes stealing from them complicated. Perhaps they are a Scryer with the Psychometry Skill (Winds of Magic page 47), a Seer, or an apprentice Wizard or Witch. | DSLF 027 l.74 |
| 4 | Friends in Low Places: The victim has friends in the criminal underworld or pays to a protection racket. The mob will not be happy to learn that their friend has been made a victim of a crime (that they didn't profit from). | DSLF 027 l.75 |
| 5 | Amputated Part: Illness or injury has resulted in a lost or functionless body part. Roll d10. 1–3: Leg, 4–6: Arm, 7–8: Eyes, 9: Tongue, 10: Ears. | DSLF 027 l.76 |
| 6 | Dummy Purse: The victim has encountered Pickpockets before and wears a conspicuous purse which contains two pennies. They keep coins of larger denominations stuffed into their sock or hat band. Roll a further D10. On a score of 1, the Mark has been so vindictive as to leave a poisoned needle in the dummy purse, inflictng a Poisoned Condition on anyone who takes the dummy purse and fails a Challenging (+0) Perception Test. | DSLF 027 l.77 |
| 7 | Unsuspecting: You'd feel bad, if they weren't making this so easy. Their Perception Tests suffer a penalty of -1 SL. | DSLF 027 l.78 |
| 8 | Intoxicated: The victim has drunk too much ale or eaten some Weirdroot. Roll on the Stinking Drunk Table (WFRP page 121) or apply the effects of Weirdroot (WFRP page 306). | DSLF 027 l.79 |
| 9 | Veteran: The victim was once a state trooper of the Empire, apply the Elite Creature Trait (WFRP page 339). | DSLF 027 l.80 |
| 10 | Tough Customer: You might not like to tangle with this fellow, apply the Brute Creature Trait (WFRP page 338). | DSLF 027 l.81 |
| 11 | Cautious: Most folk in the Empire know that criminals prey upon unwary customers in taverns or filtch items from unguarded market stalls. Provide the victim with a Fortune Point that can be spent on rerolling any one Test that might prevent them from falling victim to a criminal act. | DSLF 027 l.82 |
| 12 | Quick Witted: This victim is cool and smart, apply the Clever Creature Trait (WFRP page 338). | DSLF 027 l.83 |
| 13 | Feeling Peaky: The victim is coming down with the Itching Pox (WFRP page 187). On approaching the Mark a Character must pass an Average (+20) Perception Test to notice telltale blisters before they get too close. | DSLF 027 l.84 |
| 14 | Future Patron. The victim may be a person who is in a position to offer the pickpocket a job in the future, or who might prove to supply vital assistance or information in a forthcoming adventure. | DSLF 027 l.85 |
| 15 | This One's Jittery: Getting the better of the victim is tricky. Their Perception Tests benefit from +1 SL. | DSLF 027 l.86 |
| 16 | Cutpurse: The victim also indulges in petty larceny. Perhaps the Pickpocket will be robbed in turn. | DSLF 027 l.87 |
| 17 | Friends in High Places: The victim may not be particularly wealthy or powerful themselves, but they have connections to those who are. Maybe they are a servant in a noble household, or something more exotic like the thrall of a Vampire, a spy for another nation, or a member of a Chaos Cult. This may provide added attractions to those seeking to exploit them but would also mean the victim may be able to find assistance in gaining redress. | DSLF 027 l.88 |
| 18 | Vengeful: This victim is highly motivated to take revenge on anyone who steals from them. When they become aware that they have become the victim of a crime they devote a surprising amount of energy and resource in finding out who stole from them and seeing them brought to justice. Dwarf victims may be considered to be like this by default. | DSLF 027 l.89 |
| 19 | Diseased: The victim is in the early stages of the Black Plague (WFRP page 186) and infested with fleas. On approaching the victim, a Character must pass a Challenging (+0) Percpetion Test to notice symptoms and avoid a test for contraction. | DSLF 027 l.90 |
| 20 | Mutant: The victim is a mutant. Their mutation is concealed under their clothing, but may become obvious to a Pickpocket during the attempt to steal from them. Roll D10 and refer to WFRP page 184: 1–2: Animalistic Legs, 3–4: Corpulent, 5–6: Emaciated, 7–8: Extra Leg Joints, 9–10: Patchy Feathers. | DSLF 027 l.91 |

---

## Recel — reconnaître, démarquer, démonter (Fencing Lessons)

**Source :** DSLF 037 l.5, DSLF 038 l.5-28

### Règle

#### Revendre › On reconnaît l'objet ?

**L'acheteur se méfie : Test de Ragot ou d'Évaluation Intermédiaire (+0)**, changé par : (DSLF 038 l.5)

| Valeur de l'objet | Son Test |
|---|---|
| 11 à 20 CO | +10 |
| 21 à 30 CO | +20 |
| 31 à 40 CO | +30 |
| 41 CO ou plus | +40 |

(DSLF 038 l.7-14)

| Volé il y a | Son Test |
|---|---|
| 1 mois ou moins | +10 |
| 6 à 12 mois | −10 |
| 1 à 2 ans | −20 |
| Plus de 2 ans | −30 |

(DSLF 038 l.7-14)

#### Revendre › Brouiller les pistes

- **Effacer les marques** : Test de Métier, choisi par le MJ. Réussi, l'acheteur a −2 DR. (DSLF 038 l.18)
- **Vendre dans une autre ville** : son Test de Ragot a −3 DR. (DSLF 038 l.28)
- **Le démonter**, s'il est en métal précieux ou en pierres : Test de Métier Intermédiaire (+0). Réussi, les morceaux valent 50 % du prix. Raté, 25 %. Personne ne les reconnaît. (DSLF 038 l.22-24)
- **Prendre ton temps** entre deux aventures : le MJ peut aider tes *Revenus* ou tes *Opérations bancaires*. (DSLF 037 l.5)

### Preuves

> « Fencing may be treated as a downtime activity, and if a Fence has items that are of high value the GM may wish to give them bonuses to Income or Banking Endeavours as appropriate. This is a low risk approach to selling stolen goods, representing that the Character is taking extra care. It may also give the GM ideas for why certain downtime events might occur too. » — DSLF 037 l.5

> « When selling a stolen item, there is always a chance the buyer will realise it is stolen, especially if the seller has made no efforts to launder its reputation. A buyer suspicious of an item's origin may attempt a **Challenging (+0) Gossip** or **Evaluate** Test, modified by the following: » — DSLF 038 l.5

| Item's Value | Modifier | Time Since Theft | Modifier | DSLF 038 l.9 |
|---|---|---|---|---|
| 0-10GC | - | 1 month or less | +10 | DSLF 038 l.10 |
| 11-20GC | +10 | 1 – 6 months | - | DSLF 038 l.11 |
| 21-30GC | +20 | 6 – 12 months | -10 | DSLF 038 l.12 |
| 31-40GC | +30 | 1–2 years | -20 | DSLF 038 l.13 |
| 41GC or more | +40 | 2 years or more | -30 | DSLF 038 l.14 |

> « Guilds, artisans, and private owners may stamp or engrave identifying marks on prized items, from monograms on silk handkerchiefs to inscriptions on the hidden surfaces of jewellery. Such marks need to be removed before an item can be sold on. This requires a steady hand and eye for detail. It is easy to damage the item, reducing its value and revealing its origin. The Character may attempt a **Trade (Any)** Test, with the difficulty and type of trade determined by the GM. On a success, a buyer suffers -2 SL to their Gossip or Evaluate Test. » — DSLF 038 l.18

> « Sometimes, an item is too risky to sell on and needs to be broken down into parts. These materials can be sold without fear but for a lower price. Only items made of precious stones or metals may be treated in this way. » — DSLF 038 l.22

> « A Character may attempt an **Challenging (+0) Trade (Any)** Test. The Trade required is determined by the GM. On a success, the Character gains the object's components, their total value being 50% of that of the original item. On a failure, the components are spoiled, their total value being 25% of that of the original item. These can be sold without risk of recognition. » — DSLF 038 l.24

> « News travels fast, but someone with a good horse may be able to outrun a rumour. For particularly recognisable pieces, such as stolen art, it can be best to take them to a town or city where word of the theft has yet to reach. The buyer's Gossip Test suffers a -3 SL modifier. » — DSLF 038 l.28

---

## Revenus d'un Roublard — les complications par métier (Income Endeavour)

**Source :** DSLF 029 l.7-11, DSLF 029 l.15-31, DSLF 032 l.72-81, DSLF 035 l.7, DSLF 035 l.15-61

### Règle

#### Vivre du crime › Tes Revenus

**Avec l'Activité *Revenus*, prends l'argent.** Tu peux aussi lancer 1d10 dans le tableau de ton métier. (DSLF 029 l.17-20, DSLF 035 l.19-22)

#### Vivre du crime › Voleur

| 1d10 | Ce qui se passe |
|---|---|
| 1 | Des fidèles de Ranald te remarquent : amis si tu suis leur code, farceurs sinon |
| 2 | On enquête sur toi. Au prochain intermède, tu subis d'abord l'événement *Suspect* |
| 3–4 | On te refuse l'entrée d'au moins une boutique ou une auberge |
| 5–6 | Une trouvaille : 1 jet au contenu d'une bourse |
| 7–8 | Quelqu'un sait. Tu lui devras une Faveur Mineure |
| 9 | Un chef de gang veut que tu travailles pour lui |
| 10 | 2 jets au contenu d'une bourse |

(DSLF 029 l.22-31)

#### Vivre du crime › Receleur

| 1d10 | Ce qui se passe |
|---|---|
| 1 | Un acheteur mécontent : Test de Marchandage Complexe (−10), ou la moitié des gains perdue |
| 2 | Le Guet surveille ta boutique. Règle-le, ou tu subis *Suspect* au prochain intermède |
| 3–4 | Un objet très recherché, et ses maîtres te cherchent |
| 5–6 | Une rumeur sur un bon coup |
| 7–8 | De la contrebande : une drogue ou un poison au quart du prix |
| 9 | Un trésor caché : 2 jets au contenu d'une bourse |
| 10 | Un objet maudit : influence corruptrice Modérée |

(DSLF 035 l.24-33)

#### Vivre du crime › Entremetteur

| 1d10 | Ce qui se passe |
|---|---|
| 1 | Tu as trop parlé : tu dois une Faveur Majeure |
| 2 | On te fait chanter : 2 CO avant le prochain intermède |
| 3–4 | Un receleur cherche un acheteur, et partage |
| 5–6 | Une rumeur sur un bon coup |
| 7–8 | Un client fâché te réclamera une Faveur Majeure |
| 9 | +1 DR pour *Établir un Contact* à cet intermède |
| 10 | Quelqu'un de haut placé devient ton ami |

(DSLF 035 l.39-49)

*Répression du crime* et *Nouvelle lune* te touchent aussi. (DSLF 035 l.7)

#### Vivre du crime › Charlatan

| 1d10 | Ce qui se passe |
|---|---|
| 1 | Des fidèles de Ranald te remarquent : alliés si tu suis leur code, voleurs sinon |
| 2 | Un client t'a cru, et un drame arrive. Ses proches seront furieux |
| 3–4 | Un client te suit partout et te dit faiseur de miracles |
| 5–6 | Une rumeur sur un bon coup |
| 7–8 | Une longue arnaque : rien cette fois. Au prochain intermède, si tes *Revenus* réussissent, 1d10 fois la somme |
| 9 | Un complice, pour 1 pistole par intermède. Tes *Revenus* rapportent 20 % de plus, mais sur 10 à 1d10 il s'enfuit avec tout |
| 10 | Un chef de gang t'a remarqué |

(DSLF 035 l.51-61)

**Tu vends de faux remèdes** : l'événement *Maladie pernicieuse* double tes *Revenus*, si tu n'as pas toi-même le *Flux Sanglant*. (DSLF 035 l.15)

#### Vivre du crime › Pilleur de tombes

| 1d10 | Ce qui se passe |
|---|---|
| 1 | Jusqu'au prochain intermède, les fantômes te haïssent |
| 2 | Le vent de la mort s'accroche à toi. Qui a la *Seconde vue* le voit |
| 3–4 | Un client inquiétant te contacte |
| 5–6 | Une trouvaille : 1 jet au tableau des caveaux, pour le butin seulement |
| 7–8 | Quelqu'un sait. Tu lui devras une Faveur Majeure |
| 9 | Des cauchemars. Une semaine sur deux, Test de Calme Intermédiaire (+0), ou 1 État Exténué |
| 10 | 2 jets au tableau des caveaux, pour le butin seulement |

(DSLF 032 l.72-81)

#### Vivre du crime › Quand l'intermède te vise

- ***Allié inculpé*** : ce peut être ton Contact. Tu as jusqu'à la fin du prochain intermède pour l'aider. (DSLF 029 l.9)
- ***Trahison !*** : un complice peut te dénoncer. (DSLF 029 l.11)

### Preuves

> « The most obvious consequence of being a Rogue is the *Crime Crackdown* Event, but the fact that a Character earns money from crime may help the GM flesh out pertinent details of the *Accused Ally*, *Betrayed!* and *Oi! You Spilled my Pint!* events. » — DSLF 029 l.7

> « *Accused Ally.* This Event may well apply to any Contacts a Rogue Character has made (see page 46). A Player may invest significant time and effort into developing a Contact, so the GM should consider carefully any negative consequences that might befall them. The consequences for failing to exonerate an ally should not happen during this period of Downtime in the case of a Contact. There ought to be a chance for the character to act to help them out before the next period of Downtime or for the party to use 3 Endeavours to help them out in the next period of Downtime. If nothing is done to save the Contact by this point, then their fate may be sealed. » — DSLF 029 l.9

> « *Betrayed!* For the purposes of this event, any criminal associates may be counted as friends or family. The betrayal may come in the form of a report to the authorities but could encompass tipping off rivals or letting someone you care about know that you are a thief. » — DSLF 029 l.11

> « Whenever a Thief, Pickpocket, or Burglar Character takes an Income Endeavour, they may decide to either: » — DSLF 029 l.17

> « Take the money as normal. » — DSLF 029 l.19

> « Take the money as normal and roll on the following table to determine if a further consequence results from their thievery. » — DSLF 029 l.20

| D10 | Result | DSLF 029 l.24 |
|---|---|---|
| 1 | Ranaldans Take Note. A local group worshipping Ranald the Night Prowler learn of your activities. They could be good allies if you abide by the Ranaldan code, but may mislead you with deceptions and pranks if you offend them. | DSLF 029 l.25 |
| 2 | Drawing the Heat. You have drawn more heat than you would otherwise like. Whilst the city watch are more concerned with keeping the peace than invesitgating crimes, the cult of Verena do sponsor dedicated investigators. Otherwise, the next time you come to a period of Downtime, the Under Suspicion Event applies to you before anything else is determined. | DSLF 029 l.26 |
| 3 – 4 | Barred. Whilst no one can make an accusation stick, you gain a reputation for stealing. Shopkeepers and landlords decide you are not welcome in their establishments. The GM should decide exactly how many places bar you from entry, but at least one venue bars you. Where many taverns are in close proximity, such as Altdorf's Street of a Hundred Taverns, many may ban you simultaneously. | DSLF 029 l.27 |
| 5 – 6 | Lucky Find. In addition to securing your usual income you make an extra find. Roll once on the The Contents of a Purse Table on page 28. | DSLF 029 l.28 |
| 7 – 8 | A Favour Owed. You think you've gotten away with your crimes when you are contacted by a person who implies that they know what you are up to. They may call in a Minor Favour in time, as the price of keeping your crimes a secret. | DSLF 029 l.29 |
| 9 | Kingpin Takes Notice. Word of the Thief's activities reaches the ear of a local crime lord. Such folk usually make a simple offer: work for me or suffer the consequences. See Organised Crime (page 57) for some ideas about kingpins. | DSLF 029 l.30 |
| 10 | Rich Pickings. In addition to making your usual income you lift a couple of more interesting items. Roll twice on the The Contents of a Purse Table on page 28. | DSLF 029 l.31 |

| D10 | Result | DSLF 032 l.74 |
|---|---|---|
| 1 | Haunted. Unquiet spirits are outraged by your atrocities. Any Undead Creatures with the Ethereal Creature Trait you encounter until the next period of Downtime are also granted the Hatred (Your Character) Creature Trait. | DSLF 032 l.75 |
| 2 | Shyish. Though you are likely unaware of it yourself, the Amethyst Wind of Magic coalesces about you. It does not do so in such quantity to affect spellcasting, but anyone with the Second Sight Talent may perceive it. This effect disippates by the next period of downtime. | DSLF 032 l.76 |
| 3 – 4 | Creepy Customer. You are approached by a secretive and sinister person who may have work for you in the future. The GM should roll on the Creepy Customer Table secretly for ideas. It ought to be noted that any potential customer of a Grave Robber demands extreme discretion, whether they are a curious Physician or diabolical Necromancer. | DSLF 032 l.77 |
| 5 – 6 | Lucky Find. As well as making your usual income you secure an extra prize. Roll once on The Crypt Complications Table on page 35, ignoring details other than any loot you secure. | DSLF 032 l.78 |
| 7 – 8 | A Favour Owed. You think you've gotten away with your crimes when you are contacted by a person who insinuates that they know what you are up to. They may call in a Major Favour in time, as the price of keeping your crimes a secret. | DSLF 032 l.79 |
| 9 | Bad Dreams. You are plagued by nightmares, maybe sent by Morr himself. Between now and the next period of Downtime the GM may call on you to make a Challenging (+0) Cool Test once every other week. Failure results in you suffering from a Fatigued Condition. | DSLF 032 l.80 |
| 10 | Rich Pickings. As well as making your usual income you lift a couple of interesting items. Roll twice on The Crypt Complications Table on page 35, ignoring details other than any loot that you secure. | DSLF 032 l.81 |

> « Bawd Characters are affected by the *Crime Crackdown* and *New Moon* Events even though they are not technically carrying out crimes. These circumstances mean that their customer base dries up, or expands, respectively. » — DSLF 035 l.7

> « A Charlatan who makes their living from selling quack medicine may benefit from the *Malicious Malady* Event. If they themselves do not suffer from the Bloody Flux, then any *Income* Endeavours they make during the same period of Downtime provide twice as much money as they normally would. » — DSLF 035 l.15

> « Whenever a Bawd, Charlatan, or Fence Character takes an Income Endeavour, they may decide to either: » — DSLF 035 l.19

> « Take the money as normal. » — DSLF 035 l.21

> « Roll on the following table to determine if a further consequence occurs because of their activities (in most cases these results do not reduce the amount earned, but some may do). » — DSLF 035 l.22

| D10 | Result | DSLF 035 l.26 |
|---|---|---|
| 1 | Refunds Sought. Just as you think you have gotten away with it a buyer returns unsatisfied. Make a Difficult (-10) Haggle Test or lose half your earnings. | DSLF 035 l.27 |
| 2 | Unsafe House. If you possess or use a particular establishment to store or sell stolen goods, the local watch hear about it and start to consider raiding the venue. If this is not dealt with the next time you come to a period of Downtime the Under Suspicion Event applies before anything else is determined. | DSLF 035 l.28 |
| 3 – 4 | Hot Item. Among the goods you have been handling is an item being desperately sought by those from which it was stolen. The GM may decide on whether they are closing in on you to such a degree that it becomes a feature of your adventures in the future. | DSLF 035 l.29 |
| 5 – 6 | Rumour. You hear of a rumour about a developing opportunity, or a new type of scam. Details are up to the GM, but some ideas are given on the Underworld Rumours Table on page 40. | DSLF 035 l.30 |
| 7 – 8 | Contraband. One of your suppliers needs to dump a load of contraband off quickly with no questions asked. If you are agreeable you may purchase any items from the Drugs and Poisons Table in the Consumer Guide (WFRP page 306) for a quarter of its usual value (so a dose of Spit normally worth 1 GC 5/– would now cost 12/6). | DSLF 035 l.31 |
| 9 | Hidden Finds. One item contains a pouch or compartment containing hidden treasure. As well as any income you make you may roll twice on The Contents of a Purse Table on page 28. | DSLF 035 l.32 |
| 10 | Cursed Item. Among the contraband you have been handling is an artefact you'd sooner not have encountered. It could involve warpstone or malign magical energy, and counts as exposure to a Moderate corrupting influence. | DSLF 035 l.33 |

> « Whilst many of these complications invite the GM to come up with details, they ought to consider the personality and behaviour of the Character when coming up with complications, particularly if they are going to impact play going forward. The GM and player should help each other with complications to help illustrate that the criminal lifestyle does carry consequences, but also to help ensure that the story of a particular Character and their concept is complicated but not totally spoiled as the result of an undesirable dice roll during a Downtime period. » — DSLF 035 l.37

| D10 | Result | DSLF 035 l.41 |
|---|---|---|
| 1 | Major Favour Owed. You have seriously failed to exercise discretion. Maybe a wealthy customer was exposed whilst in your care, or you gossiped too much about a local kingpin. You now owe this person a Major Favour. | DSLF 035 l.43 |
| 2 | Blackmail. You have recieved a letter threatening to reveal compromising information about you or your customers unless you pay 2 Gold Crowns by the next period of Downtime. Details of how to pay, whether the writer has information, and how they can be tracked down is up to the GM. | DSLF 035 l.44 |
| 3 – 4 | Friend in a Low Place. You are approached by a Fence working for a criminal organisation. They need a buyer for some contraband. If you can help out by the next period of Downtime they may provide a share of the profit. | DSLF 035 l.45 |
| 5 – 6 | Rumour. You hear of a rumour about an opportunity, or a scam that worked in a foreign city and has yet to be tried locally. Details are up to the GM, but some ideas are given on page 40. | DSLF 035 l.46 |
| 7 – 8 | A Favour Owed. You have earned the ire of a customer. They may call in a Major Favour in time, as the price for your carelessness. | DSLF 035 l.47 |
| 9 | Contact. Your hustling among the underworld puts you in touch with someone who might make for a significant contact. If you take the Contact Endeavour during this period of Downtime any Tests you make in the course of the Endeavour benefit from +1 SL. | DSLF 035 l.48 |
| 10 | Friend in a High Place. You host an important personage who wishes to take a tour of the local rookeries, perhaps even a Countess or Lector of the Cult of Sigmar. They may wish to indulge in a vice that might compromise them in the eyes of their peers. You play your part well, and as a result establish a friendly acquaintance with this person. | DSLF 035 l.49 |

| D10 | Result | DSLF 035 l.53 |
|---|---|---|
| 1 | Ranaldans Take Note. A local group devoted to Ranald the Deceiver learn of your scams. They could make good confederates if you abide by the Ranaldan code, but if you don't they may target you for their own thefts and tricks. | DSLF 035 l.55 |
| 2 | Tragic Customer. One of your customers puts too much faith in your false promises, and a tragedy results. Maybe they rely on your quack medicine over other medical assistance or believe that a phoney relic protects them from harm. The exact nature of this tragedy and its ramifications are left to the GM, but at the very least there are friends of the customer who will be furious if they discover who is to blame. | DSLF 035 l.56 |
| 3 – 4 | Fanatical Customer. One of your customers is convinced that you work miracles. Perhaps they made a full recovery from Ghoulpox after drinking your snake oil or experienced a prophetic dream upon buying your blessed tin comet pendant. Now, they are devoted to you to an embarrassing degree, following you and proclaiming your genius. How this develops is up to the GM. It may help you find more customers but may also attract unwanted attention. | DSLF 035 l.57 |
| 5 – 6 | Rumour. You hear of a rumour about an opportunity, or a scam that has yet to be tried locally. Details are up to the GM, but some ideas are given on page 40. | DSLF 035 l.58 |
| 7 – 8 | Long Con. Your scams are arousing interest, but customers are cautious. If you are careful and patient this could pay out. You gain no money from the Income Endeavour this time. However, if you take an Income Endeavour during the next period of Downtime and succeed, you make D10 times the normal amount of money. | DSLF 035 l.59 |
| 9 | Potential Confederate. You are approached by a petty thief who insinuates that they know what you are up to and would like to help by providing distractions. If you hire them you must pay a shilling retainer at the start of subsequent periods of Downtime. In future, when taking an Income Endeavour roll 1D10. On a 1 to 9, you earn 20% extra as a result of the confederate's help. On a 10, they abscond with all the money earned. | DSLF 035 l.60 |
| 10 | Kingpin Takes Notice. Your crimes have come to the notice of an underworld boss. If you don't cooperate with them, they might make your life difficult. See Organised Crime (page 57) for some ideas about kingpins. | DSLF 035 l.61 |

---

## Piller une tombe — le Test et ce qu'on trouve (Graverobbery)

**Source :** DSLF 031 l.15-21, DSLF 032 l.19-30, DSLF 032 l.36-45, DSLF 032 l.89-100

### Règle

#### Tombes › Entrer et creuser

**Test étendu, Discrétion et Athlétisme avec le même jet, Difficile (−20).** Il te faut 5 DR. (DSLF 031 l.15)

- **Pas fini en 5 Rounds** : les gardes arrivent. Deux dans une ville, un dans un bourg, souvent aucun au village. (DSLF 031 l.17)
- **Les payer** marche rarement. (DSLF 031 l.17)
- **Fini** : tu as ce que tu cherches. Dans une tombe ordinaire, 2 sous. (DSLF 031 l.19-21)

#### Tombes › Le caveau

**En option, de temps en temps**, le MJ lance 2d10 : (DSLF 031 l.19-21)

| 2d10 | Tu trouves |
|---|---|
| 2 | Un mort percé d'un pieu. Savoir (Mort-vivant) Très Facile (+60) : c'est contre les vampires |
| 3 | Des papiers secrets, et pas de corps |
| 4–6 | Une fosse commune : tu es exposé à la *Peste Noire* |
| 7–9 | Une veste à 9 pistoles et des vêtements à 5 pistoles |
| 10–12 | 2 sous sur ses yeux. Les prendre peut fâcher son esprit |
| 13–15 | Un manteau à 1 CO, des vêtements à 10 pistoles, des bagues d'or pour 4 CO |
| 16–18 | Deux goules à table, et plus rien à voler |
| 19 | Une robe à 4 CO, des vêtements à 2 CO, des bijoux pour 10 CO |
| 20 | Comme 19. Savoir (Héraldique) Difficile (−20) : tu reconnais un notable disparu |

(DSLF 032 l.19-30)

#### Tombes › Le corps

| 2d10 | Le corps |
|---|---|
| 2 | N'est pas mort ! |
| 3 | Se relève en zombie près d'une source de corruption ou d'une Incantation Imparfaite |
| 4–7 | Baigne dans le vent de la mort : +1 DR aux sorts réussis du Domaine de la Mort à 8 mètres ou moins, une seule fois |
| 8–14 | Est facile à reconnaître |
| 15–17 | Pourrit vite, et n'intéresse pas qui le veut frais |
| 18–19 | N'a plus ses organes |
| 20 | A un fantôme, qui te hante jusqu'à une vraie sépulture |

(DSLF 032 l.36-45)

#### Tombes › Un client inquiétant

| 2d10 | Qui achète |
|---|---|
| 2 | Un vampire nécrarque, par un serviteur |
| 3–4 | Un cannibale |
| 5–6 | Un nécromant |
| 7–9 | Un intrigant, pour accuser quelqu'un |
| 10–12 | Un médecin : des corps frais et entiers |
| 13–15 | Un savant |
| 16–17 | Un fugitif, pour faire croire à une mort |
| 18–19 | Un sorcier d'Améthyste, un sorcier Doré ou une sorcière |
| 20 | Un démoniste |

(DSLF 032 l.89-100)

### Preuves

> « Grave robbing is a risky practice. After identifying a site from which to steal a body, the Grave Robber must make their way past guards, find their target in the dead of night, then dig them up and slip away with their valuables (or earthly remains). A Grave Robber must succeed on an **Extended Hard (-20) Combined Stealth and Athletics** Test, requiring 5 SL to pass. » — DSLF 031 l.15

> « If this Test is not passed within 5 Rounds, the Grave Robber must contend with the guardians of the cemetery, either through stealth, violence, or trickery. Bribery is a possibility, though the Black Guards are sincere in their duty, and paying them to go away is not likely to succeed. The number of guards is up to the GM, but generally a city cemetery is patrolled by two guards, and a town cemetery by one. Smaller cemeteries are often unguarded, but Knights of Morr travel between them to provide protection, even if it is only briefly. » — DSLF 031 l.17

> « If the Grave Robber completes the extended test they access the resting place and find what they are looking for. If the GM wishes there may be crypt complications relating to the manner of burial, corpse complicatiuons relating to the state of the body, or both. » — DSLF 031 l.19

> « The content of these tables is not intended to represent the sort of discoveries that happen every time a common grave is broken into. They tend towards rather dramatic consequences and ought to be used sparingly or to inspire a GM to come up with their own ideas. By default, the Pennies result applies to any common grave that is robbed in the hope of profit. » — DSLF 031 l.21

| 2D10 | You Unearth… | DSLF 032 l.21 |
|---|---|---|
| 2 | Stake. The corpse has been impaled with a long stake of ash. What happens if it is removed is up to the GM. Any Character passing a Very Easy (+60) Lore (Undead) Test knows this is intended to prevent a corpse rising again as a Vampire. | DSLF 032 l.22 |
| 3 | Papers. The coffin is filled with papers and no corpse is found. The papers may divulge corrupt business practices, unethical magical experimentation, intrigue between noble houses, or other activity the GM feels is appropriate. | DSLF 032 l.23 |
| 4 – 6 | Mass Grave. You have uncovered a mass grave, filled with those too poor to afford a private plot. You must test for exposure to the Black Plague (WFRP, page 186). | DSLF 032 l.24 |
| 7 – 9 | Fine Clothing. The corpse wears a nice jacket worth 9/- and well-cut clothes worth 5/ | DSLF 032 l.25 |
| 10 – 12 | Pennies. It is a tradition in the Old World to place two pennies on the eyes of a corpse so that it may pay its way into Morr's realm. The theft of the pennies is considered abhorrent; it may result in the spirit of the dead becoming restless and is a primary reason why folk loathe Grave Robbers. | DSLF 032 l.26 |
| 13 – 15 | Rich Grave Goods. The corpse wears a coat worth 1 GC, fine clothes worth 10/-, several gold rings worth 4 GC. | DSLF 032 l.27 |
| 16 – 18 | Ghouls. As you break open the crypt, something hisses back at you. You have disturbed a pair of Ghouls at their feast. Nothing of value remains. | DSLF 032 l.28 |
| 19 | Sumptuous Grave Goods. The corpse wears robes worth 4 GC, sumptuous clothing worth 2 GC, and stunning jewels worth a total of 10 GC. | DSLF 032 l.29 |
| 20 | Notable Person. As above, but on a successful Hard (-20) Lore (Heraldry) Test, you recognise the corpse as local person of significance who disappeared recently. | DSLF 032 l.30 |

| 2D10 | Result | DSLF 032 l.38 |
|---|---|---|
| 2 | Presumptive Interment. The corpse is not dead! Whoever it was who was placed in the grave was only apparently dead as the result of a deep stupor or episode of catalepsy. They may have profoundly mixed feelings about being rescued from their premature burial by a criminal who sells corpses. | DSLF 032 l.39 |
| 3 | Stirring Cadaver. Rites of Morr have not been thoroughly effective when it comes to this corpse. This may mean that the corpse spontaneously manifests as a Zombie if it is exposed to a corrupting influence, or if a magical miscast occurs in its vicinity. | DSLF 032 l.40 |
| 4 – 7 | Suffuse with Shyish. The corpse is suffused with Shyish, which those with Second Sight can perceive gathering around the body in a sombre amethyst cloud. Any successful attempts to cast spells from the Lore of Death within 8 yards of the corpse gain +1 SL. This bonus may be claimed only once, no matter how many sources in the vicinity are suffused with Shyish. | DSLF 032 l.41 |
| 8 – 14 | Familiar Face. The body is in fine condition but may be rather more recognisable than you had anticipated. Anyone who knew this person in life would have no problem recognising their corpse. | DSLF 032 l.42 |
| 15 – 17 | Bloated Corpse. Even though the cadaver may be the remains of someone who died recently, it is decomposing with shocking rapidity, becoming bloated and producing a foul stink. If the customer is expecting a fresh corpse, they will not be impressed. | DSLF 032 l.43 |
| 18 – 19 | Ransacked Remains. The corpse had its internal organs removed before you got to it. If a customer is expecting a corpse with internal organs, they will be disappointed. | DSLF 032 l.44 |
| 20 | Stirring Spirit. Rites of Morr have not been thoroughly effective with this corpse. Its spirit may return to trouble the Grave Robber as a Ghost, which may keep haunting them until its body is given a respectful burial once more. | DSLF 032 l.45 |

| 2D10 | Result | DSLF 032 l.91 |
|---|---|---|
| 2 | Necrarch Vampire. A powerful Vampire with mastery over necromantic powers contacts the Grave Robber through a wretched servant intermediary. | DSLF 032 l.92 |
| 3 – 4 | Cannibal Fiend. This customer could be on their way to becoming a Ghoul but may seek to keep such creatures fed for reasons of their own. | DSLF 032 l.93 |
| 5 – 6 | Necromancer. Looking to improve their mastery of necromantic magic, such people are in constant need of corpses. | DSLF 032 l.94 |
| 7 – 9 | Intriguer. This person wants to put a body to a political end. They may wish to pin a murder on a rival or use news of a death in service of a cause. | DSLF 032 l.95 |
| 10 – 12 | Corrupt Physician. This surgeon wishes to better understand the workings of the human body. They pay for fresh, undamaged bodies only. | DSLF 032 l.96 |
| 13 – 15 | Dubious Scholar. A dusty academic seeks to improve their knowledge of anatomy. | DSLF 032 l.97 |
| 16 – 17 | Fugitive. This person wishes to use a body to fake a death so that they, a family member, or a client can start up a new life elsewhere. | DSLF 032 l.98 |
| 18 – 19 | Mad Mage. This is likely an Amethyst Wizard looking to harvest Shyish, but may be a Gold Wizard looking for alchemical components, or a Witch looking for ingredients for their rituals. | DSLF 032 l.99 |
| 20 | Daemonologist. Whilst living sacrifices make the best ingredients for the pacts of Daemonology, worshippers use body parts for petty favours. | DSLF 032 l.100 |

---

## Détourner l'argent d'un employeur (Embezzlers)

**Source :** DSLF 039 l.29, DSLF 039 l.33, DSLF 039 l.37-53

### Règle

#### Détourner de l'argent › Ta façade

- **On te croit clerc** : Argent 1 pour tes Tests de Sociabilité. Le Talent *Criminel* ne te sert pas, sauf avec qui sait. (DSLF 039 l.29)
- **Sans lien avec d'autres criminels**, tu comptes comme un Citadin : *Répression du crime* et *Nouvelle lune* ne te touchent pas. (DSLF 039 l.39)

#### Détourner de l'argent › Chez qui

**Lance trois fois 1d10**, une fois par colonne, avant de détourner. Tu peux prendre la marchandise à la place de l'argent. (DSLF 039 l.33)

| 1d10 | Marchandise | Par détournement | Intelligence du patron |
|---|---|---|---|
| 1 | Grain | 2d10 + DR sous | 31 |
| 2 | Grain | 2d10 + DR sous | 33 |
| 3 | Bois | 2d10 + DR sous | 35 |
| 4 | Bois | 2d10 + DR sous | 38 |
| 5 | Laine | 2d10 + DR sous | 40 |
| 6 | Laine | 1d10 + DR pistoles | 42 |
| 7 | Armes | 1d10 + DR pistoles | 45 |
| 8 | Métal | 1d10 + DR pistoles | 48 |
| 9 | Vin | 1 + DR couronnes | 50 |
| 10 | Luxe | 1 + DR couronnes | 55 |

(DSLF 039 l.41-53)

### Preuves

> « Embezzlers seek to present a legitimate and respectable image to the world and tend to masquerade as clerks. They count as having the Status of Silver 1 for the purposes of Fellowship Tests. They may not make use of the *Criminal* Talent unless they have made themselves known as a criminal to those they are interacting with. » — DSLF 039 l.29

> « The *Embezzler* Talent (**WFRP**, page 136) suggests that a GM comes up with the nature and wealth of a business an Embezzler skims from. Alternatively, the GM should roll three times on the following table before the embezzler attempts to steal from them. A skilled Embezzler can make away with their employer's wares instead of their wealth. To represent this, when a Character uses the *Embezzle* Talent, they may choose to take goods equivalent to the value rolled if they wish. » — DSLF 039 l.33

> « The Embezzler is a likely exception, in that such thieves tend to work alone and privately. If they are careful they may go undetected and, as far as the wider world is concerned, be nothing other than a diligent clerk. » — DSLF 039 l.37

> « If a player has an Embezzler Character who does not engage with other criminals, then they are counted as Burghers rather than Rogues for all intents and purposes. Events such as *Crime Crackdown* and *New Moon* do not apply to them. » — DSLF 039 l.39

| D10 | Trade Good | Money Earned per Embezzle | Employer Intelligence | DSLF 039 l.43 |
|---|---|---|---|---|
| 1 | Grain | 2d10+SL Pennies | 31 | DSLF 039 l.44 |
| 2 | Grain | 2d10+SL Pennies | 33 | DSLF 039 l.45 |
| 3 | Timber | 2d10+SL Pennies | 35 | DSLF 039 l.46 |
| 4 | Timber | 2d10+SL Pennies | 38 | DSLF 039 l.47 |
| 5 | Wool | 2d10+SL Pennies | 40 | DSLF 039 l.48 |
| 6 | Wool | D10+SL Shillings | 42 | DSLF 039 l.49 |
| 7 | Arms | D10+SL Shillings | 45 | DSLF 039 l.50 |
| 8 | Metal | D10+SL Shillings | 48 | DSLF 039 l.51 |
| 9 | Wine | 1+SL Crowns | 50 | DSLF 039 l.52 |
| 10 | Luxuries | 1+SL Crowns | 55 | DSLF 039 l.53 |

---

## Contrebande — Salzenmund 69, 71

**Source :** Salzenmund 69 l.33, Salzenmund 69 l.37-44, Salzenmund 71 l.9, Salzenmund 71 l.13, Salzenmund 71 l.17, Salzenmund 71 l.25-30, Salzenmund 71 l.34-43, Salzenmund 71 l.53-59, Salzenmund 71 l.63, Salzenmund 71 l.69, Salzenmund 71 l.73-81, Salzenmund 71 l.85-96, Salzenmund 71 l.100, Salzenmund 71 l.102-113

### Règle

#### Faire de la contrebande › Trouver une cargaison

**Demande autour de toi**, avec des Tests de Ragot, ou reçois l'offre d'un fournisseur. Lance 1d100 : quelqu'un a quelque chose à vendre si tu fais au plus (Taille + Richesse) × 10, ou × 10 + 20 dans un lieu de « Commerce ». (Salzenmund 71 l.13, Salzenmund 71 l.43)

| Lieu | Habitants | Taille |
|---|---|---|
| Village | jusqu'à 200 | 1 |
| Petite ville | jusqu'à 1 500 | 2 |
| Ville | jusqu'à 10 000 | 3 |
| Grande ville | plus de 10 000 | 4 |

(Salzenmund 71 l.25-30)

**Richesse** : Misérable 0, Pauvre 1, Moyen 2, Animé 3, Prospère 4, Florissant 5. (Salzenmund 71 l.34-41)

#### Faire de la contrebande › Ce qu'on te propose

| 1d100 | Marchandise | Tu paies |
|---|---|---|
| 01–60 | **Taxée, ordinaire.** Étoffe, laine, vivres secs, minerai | 50 % |
| 61–85 | **Taxée, de luxe.** Bonne eau-de-vie, bon vin, beau tissu, soie, œuvres d'art | 60 % |
| 86–95 | **Interdite, ordinaire.** N'importe quel objet interdit | 70 % |
| 96–99 | **Interdite, spéciale.** Poudre, armes, objet unique volé, écrits hérétiques, objet magique | 80 % |
| 00 | **Trahison !** Nécromancie, démons, Chaos, ou ce qui menace un Électeur | 90 % |

(Salzenmund 71 l.73-79)

- **Le prix de base** est celui de la liste. Le MJ fixe celui des marchandises spéciales et de trahison. (Salzenmund 71 l.81)
- **Marchander** : Test opposé de Marchandage Intermédiaire (+0). Réussi, 10 % de moins encore. Raté, le vendeur ne bouge plus. Pas pour la trahison, qui se joue. (Salzenmund 71 l.81)

#### Faire de la contrebande › Vendre

**Le plus sûr** : avoir l'acheteur et le prix avant d'acheter. Un Test opposé de Marchandage Intermédiaire (+0) peut l'améliorer. (Salzenmund 71 l.55)

**Sinon, cherche un acheteur** là où tu passes, avec le même jet que pour trouver une cargaison. Annonce ton prix, puis fais un Test opposé de Marchandage Intermédiaire (+0) : (Salzenmund 71 l.57, Salzenmund 71 l.59)

| Test | Il paie, par rapport à ton achat | Avec *Négociateur* |
|---|---|---|
| Réussi | 10 % de plus | 20 % de plus |
| Raté | 20 % de moins | 10 % de moins |

(Salzenmund 71 l.59)

**Avant, tu peux faire du charme.** Test de Charme Intermédiaire (+0) : +1 DR réussi, −1 DR raté. (Salzenmund 71 l.59)

#### Faire de la contrebande › Acheter le silence d'un garde

**Test de Subornation**, jamais plus facile qu'Intermédiaire (+0) : (Salzenmund 69 l.33)

| Cargaison | Test |
|---|---|
| Taxée et courante : laine, cuir, bière, papier | Intermédiaire (+0) |
| De luxe : vin fin, soie, parfum | Complexe (−10) |
| Interdite : armes, armures, drogues | Difficile (−20) |
| Trahison ou hérésie : malepierre, livres interdits | Très Difficile (−30) |

(Salzenmund 69 l.37-42)

#### Faire de la contrebande › Entre deux aventures

**Sans jouer chaque cargaison**, fais l'Activité *Revenus*. Un contrebandier tire alors aussi un événement de contrebande, en plus de ses autres événements. (Salzenmund 71 l.63, Salzenmund 71 l.69)

| 1d10 | Événement |
|---|---|
| 1 | **Dénoncé !** Test de Discrétion Difficile (−20), ou tu ne gagnes rien |
| 2 | **Vendeur aux abois.** Moitié de gains en plus. Pourquoi est-il si pressé ? |
| 3 | **Au voleur !** Test de Perception Difficile (−20), ou on te vole tout et tu ne gagnes rien |
| 4 | **Marché saturé.** Moitié de gains en moins |
| 5 | **Trouvaille.** 1d10 CO de plus, cachées dans la marchandise |
| 6 | **Nouveaux associés.** Gains doublés. Test de Charme Complexe (−10), ou un chef de bande en prend 60 % |
| 7 | **Il me le faut !** Test de Marchandage Accessible (+20) : gains doublés, ou triplés avec *Négociateur* |
| 8 | **Entourloupe.** Test d'Évaluation Difficile (−20), ou c'était du faux ou du gâté, et tu ne gagnes rien |
| 9 | **Jour de marché.** Lance tes gains deux fois et garde le meilleur |
| 10 | **Corruption.** Tu ne gagnes rien. Paie 1d10 pistoles, ou plus de *Revenus* avant d'avoir changé de ville |

(Salzenmund 71 l.85-96)

#### Faire de la contrebande › Une rumeur

**Dans un marché ou une taverne**, un Test de Ragot Complexe (−10) réussi donne un tirage. Le MJ ne dit pas ce que la rumeur cache. (Salzenmund 71 l.100)

| 1d10 | On raconte | C'est |
|---|---|---|
| 1 | Une taxe de plus sur les garde-manger des tavernes | Vivres importés, bon vin, eau-de-vie |
| 2 | On s'arrache les objets finis à Middenheim | Objets de luxe |
| 3 | Des mineurs font grève dans les Collines d'argent | Ils veulent des armes et offrent de l'argent |
| 4 | Une reine des contrebandiers a le butin d'un naufrage sur les bras | Objets de luxe |
| 5 | On enrage de ne plus pouvoir couper le bois de Laurelorn | Armes |
| 6 | Un mineur a trouvé un filon étrange. Ses cheveux ont blanchi | Objets très anciens |
| 7 | Des marchandises bloquées par les taxes, des acheteurs qui s'impatientent | Objets courants ou de luxe |
| 8 | Un Sorcier de Jade paie pour qu'on lui rapporte quelque chose de Laurelorn | Ingrédients de sort interdits |
| 9 | Les étudiants de Middenheim font la fête plus que d'habitude | Alcools importés, drogues, liqueur de rêves |
| 10 | Encore une taxe sur les œufs de cane de Marienburg | Mets rares |

(Salzenmund 71 l.102-113)

### Preuves

> « Corruption is a fact of life in the Empire, and sometimes the smuggler's best friend is the watchman with an outstretched palm and mouths to feed at home. In a tight spot, the Bribery Skill (**WFRP**, page 120) is an essential survival tool. As it stands, the Skill suggests the GM adjust the Test to reflect the target's honesty and the risk involved. The table below can help guide your judgement for Bribery tests, based on the item smuggled and keeping in mind relevant Skills and Talents. Barring special circumstances, it is never easier than a **Challenging (+0)** difficulty to convince the authorities to just keep quiet and look the other way. » — Salzenmund 69 l.33

| Difficulty | Modifier | Types of Item | Salzenmund 69 l.37 |
|---|---|---|---|
| Challenging | 0 | Taxed common items such as wool or cloth, leather goods, beer, paper | Salzenmund 69 l.39 |
| Difficult | –10 | Luxury items such as fine wines or liquors, high quality cloth or silks, perfumes, fancy feathers | Salzenmund 69 l.40 |
| Hard | –20 | Banned normal items such as weapons, armour, or intoxicants | Salzenmund 69 l.41 |
| Very Hard | –30 | Treasonous or heretical items, such as anti-Sigmarite tracts, necromantic ingredients, warpstone, or forbidden tomes | Salzenmund 69 l.42 |

> « If caught, the smuggler faces the long arm of the law. » — Salzenmund 69 l.44

> « At its heart, smuggling is just another form of business, operating on many of the same principles: buy low, sell high, keep costs down, but with an added proviso — *'Don't get caught.'* The Trade rules (**Death on the Reik Companion**, page 70) provide Merchants and other Characters means to find, buy, and sell goods legally. In this section, we provide guidelines to adapt those rules to smuggling and a Smugglers campaign, as well as what to do if you wish to handle matters more abstractly. While the guidelines are focused on Nordland, GMs can use them in any part of the Empire. » — Salzenmund 71 l.9

> « The ways a Smuggler finds a cargo to smuggle is similar to how a Merchant obtains goods to sell. Either something arrives from a known supplier, perhaps another Smuggler; someone looking to sell something contacts the Smuggler with an offer; or the Smuggler goes out looking for goods to sell, quietly asking around or chasing down rumours via **Gossip** Tests. While the first two are more likely part of an ongoing campaign, the last fits well with Characters who travel from place to place, and can serve to introduce the next adventure. » — Salzenmund 71 l.13

> « To determine if there is anything available to smuggle in the first place, consult the **Gazetteer of Nordland** on page 112 and note the Community Size and Wealth entries. » — Salzenmund 71 l.17

| Settlement Type | Population Size | Rating | Salzenmund 71 l.25 |
|---|---|---|---|
| Village | 1–200 | 1 | Salzenmund 71 l.27 |
| Small Town | 201–1,500 | 2 | Salzenmund 71 l.28 |
| Town | 1,501–10,000 | 3 | Salzenmund 71 l.29 |
| City | More than 10,000 | 4 | Salzenmund 71 l.30 |

| Wealth | Rating | Salzenmund 71 l.34 |
|---|---|---|
| Squalid | 0 | Salzenmund 71 l.36 |
| Poor | 1 | Salzenmund 71 l.37 |
| Average | 2 | Salzenmund 71 l.38 |
| Bustling | 3 | Salzenmund 71 l.39 |
| Prosperous | 4 | Salzenmund 71 l.40 |
| Wealthy | 5 | Salzenmund 71 l.41 |

> « Add the Size and Wealth ratings together, then multiply that by 10 to find the chance that a particular location has contraband. If the town has 'Trade' listed under the 'Produces' column, add 20% to the chance to reflect the greater likelihood of something being available. For example, Beeckerhoven is a Small Town (Size 2) with a Bustling economy (Wealth 3), giving a base 50% chance of there being something to smuggle. With 'Trade' also listed under 'Produces', add a further 20% for a total of 70%. On a roll of 01–70, our Smuggler finds someone willing to sell something 'under the table'. The question is, what? » — Salzenmund 71 l.43

> « Having found something to smuggle, the Smuggler then must deliver it — hopefully for a profit! Unlike the travelling Merchant, Smugglers don't often buy a cargo without first knowing who is going to buy it and how much they'll pay. The business is too risky already. A Character operating like this can attempt an opposed **Challenging (+0) Haggle** Test to get a better deal from the buyer — *'You want your Dream Wine? Price has gone up. A schilling just doesn't buy what it used to.'* » — Salzenmund 71 l.55

> « More freewheeling Smuggler Characters may try the riskier path, however, travelling from place to place with contraband, hoping to make a sale. To find a buyer, follow the same process as above, adding the Size and Wealth ratings and multiplying by 10 — adding 20 if a Trade town — to obtain the chance of finding a buyer. The Character sets their own sale price. If the Gamemaster thinks it within reason — don't forget the buyer's Evaluate Skill, if present! — then the bargaining begins. » — Salzenmund 71 l.57

> « If the Character is successful with an **Opposed Challenging (+0) Haggle** Test, the buyer's top offer is 10% over what the Character paid, 20% if the Character has the *Dealmaker* Talent. If the Character loses the Test, the buyer offers 20% less than what was paid, 10% if the Character has *Dealmaker*. A Character may improve their result by 1 SL on a successful **Challenging (+0) Charm** Test but suffers –1 SL on a failure. » — Salzenmund 71 l.59

> « If you'd rather just get on with the game, use the *Income* Endeavour (WFRP, page 198) and the Earning rules (WFRP, page 52) to represent an average income. » — Salzenmund 71 l.63

> « During a period of downtime, any Smuggler Character who wishes to make an *Income* Endeavour should also roll on the Smuggling Events Table in addition to any other events that occur during that period. As with the *Income* Endeavour in general, questions raised in Smuggling Events are intended for flavour rather than serious consequences, though the GM may well like to elaborate on any interesting situations in subsequent adventures. » — Salzenmund 71 l.69

| d100 Roll | Type Available | Cost Modifier | Notes | Salzenmund 71 l.73 |
|---|---|---|---|---|
| 01–60 | Taxed, Ordinary | 50% | Everyday trade items such as cloth, wool, dried foods, metal ores | Salzenmund 71 l.75 |
| 61–85 | Taxed, Luxury | 60% | Luxury goods such as fine brandy, good wine, quality cloth, silks, and fine artworks | Salzenmund 71 l.76 |
| 86–95 | Banned, Ordinary | 70% | Any ordinary or luxury item that is banned | Salzenmund 71 l.77 |
| 96–99 | Banned, Special | 80% | Suppressed dangerous items, such as gunpowder or weapons, stolen unique luxury items, heretical tracts, or magic items | Salzenmund 71 l.78 |
| 00 | Treason! | 90% | Anything to do with necromancy, daemonology, or Chaos, or anything that might jeopardise the safety or rule of an Elector | Salzenmund 71 l.79 |

> « Items that are Taxed Ordinary, Taxed Luxury, and Banned Ordinary sell for their list price in the Consumers' Guide (**WFRP**, page 288). The Cost Modifier represents the average price after discount on an item, based on tax rates and legal status. This is what the average Smuggler would expect to pay — the greater the risk, the greater the discount. Items under Banned Special and Treason! should have their price set by the Gamemaster. Regardless, this is the starting point for bargaining. A Character can try an opposed **Challenging (+0) Haggle** Test to obtain an additional 10% off, except for Treason! items. GMs should make bargaining for these a matter of roleplaying. Failure, however, means the seller stands firm. » — Salzenmund 71 l.81

| d10 Roll | Event | Salzenmund 71 l.85 |
|---|---|---|
| 1 | **Ratted Out!** Someone — a competitor, enemy, or even an upstanding citizen — has snitched on you to the law. The heat is on. Make a **Hard (–20) Stealth** Test. If you fail, you earn nothing from the *Income* Endeavour. | Salzenmund 71 l.87 |
| 2 | **Desperate Seller.** Someone is willing to let contraband go for a steal, meaning more profit for you. When determining income you may make 50% extra. But what is the item and why is the seller so anxious? | Salzenmund 71 l.88 |
| 3 | **Help! The Watch!** While stopping to eat or sleep, someone finds your goods and steals them. To whom does a crook turn? Unless you pass a **Hard (–20) Perception** Test you earn nothing from this Endeavour. | Salzenmund 71 l.89 |
| 4 | **Flooded Market.** You arrive in town only to find someone has beaten you to market. Nobody wants what you’re selling. When determining income you may make 50% less. | Salzenmund 71 l.90 |
| 5 | **Lucky Find.** You thought it was ordinary contraband but hidden inside you find something someone would pay a lot for. But where did it come from, and what if you’re caught? Earn d10 GC on top of your normal income. | Salzenmund 71 l.91 |
| 6 | **New Partners.** Your business is successful. Too successful. People have noticed. Earn double the normal amount, but unless you pass a **Difficult (–10) Charm** Test the local crime boss wants a 60% cut as your ‘employer’. | Salzenmund 71 l.92 |
| 7 | **It Must Be Mine!** The buyer wants what you have and is willing to pay. If you pass an **Average (+20) Haggle** Test you double the amount earned. Triple it if you have the *Dealmaker* Talent. | Salzenmund 71 l.93 |
| 8 | **Switcheroo.** This isn't what you paid for. You've been sold worthless fakes or spoiled goods. Unless you pass a **Hard (–20) Evaluate** Test you earn nothing from this Endeavour. | Salzenmund 71 l.94 |
| 9 | **Market Day.** You have several buyers and can take the best offer. Roll Earnings twice and take the highest. | Salzenmund 71 l.95 |
| 10 | **Corruption.** Not only does the Watch take your bribe, but your goods, too. You earn nothing from this Endeavour. Furthermore, unless you pay d10 shillings in bribes, you will be unable to take the *Income* Endeavour again unless you move to another town or city. | Salzenmund 71 l.96 |

> « The enterprising Smuggler always has their ear to the ground, looking for the next lead to a hot cargo or eager buyer … or a setup. The following table provides leads you can give your Characters. Whenever a Character is in a suitable location, such as a bustling market or a lively tavern, they may make a **Difficult (–10) Gossip** Test. If the Test is successful they may roll once on the table. While each rumour hints at the contraband, you decide what it really is — but don't tell the Characters. Let them guess. The table is geared for Nordland, but with a few appropriate changes can be used anywhere in the Empire. » — Salzenmund 71 l.100

| d10 | Rumour | Contraband | Salzenmund 71 l.102 |
|---|---|---|---|
| 1 | They upped the pantry tax on Salzenmund taverns! How am I supposed to make ends meet? | Imported foods, fine wine and brandy | Salzenmund 71 l.104 |
| 2 | Big demand for finished goods in Middenheim. The Silversmiths’ Guild can’t keep up with it. | Luxury items | Salzenmund 71 l.105 |
| 3 | Heard there’s a strike in the Silver Hills. No, not that kind! Miners refusin’ to work! | Wanted: Weapons, armour. Offering: Silver. | Salzenmund 71 l.106 |
| 4 | Up in Hargendorf the Smuggler Queen got stuck with a load that wreckers took off a van Haagen ship. Sellin’ at a markdown. | Luxury items | Salzenmund 71 l.107 |
| 5 | Folks along the Demst are ticked off that they can’t take more wood from Laurelorn. Tempers are getting hot. | Weapons | Salzenmund 71 l.108 |
| 6 | Some miner near Oldenlitz hit a crazy strike. Everyone’s talkin’ about it, but no one knows what it is. They say his hair turned white, though. | Ancient artefacts | Salzenmund 71 l.109 |
| 7 | Goods are held up in Beeckerhoven ‘cause of export taxes, and the Altdorf buyers are getting antsy. | Ordinary or luxury items | Salzenmund 71 l.110 |
| 8 | I hear there’s a guy near Salkalten, a Jade Wizard, who’ll pay for something to be brought from Laurelorn. But I don’t need my neck stretched. | Forbidden sorcerous ingredients | Salzenmund 71 l.111 |
| 9 | Friend in Middenheim says students are partying more than usual. | Imported liquors, weirdroot, Moonflower, Dreamwine | Salzenmund 71 l.112 |
| 10 | Don’t that beat all? Another tax on Marienburg canal duck eggs! Are they trying to strangle the trade? | Rare foodstuffs | Salzenmund 71 l.113 |
