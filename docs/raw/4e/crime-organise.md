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
- [Activités criminelles (Criminal Endeavours)](#activités-criminelles-criminal-endeavours)
- [Événements criminels (table d100)](#événements-criminels-table-d100)
- [Guerre des gangs (Gang War)](#guerre-des-gangs-gang-war)
- [Obligations des membres (cotisations, territoire)](#obligations-des-membres-cotisations-territoire)
- [Quotas des Petits Rois de Middenheim](#quotas-des-petits-rois-de-middenheim)
- [Crime à grande échelle et arrangements (Large Scale Crime, Dirty Dealings)](#crime-à-grande-échelle-et-arrangements-large-scale-crime-dirty-dealings)
- [Avantages des membres (Perks of Membership)](#avantages-des-membres-perks-of-membership)
- [Honneur entre voleurs : cultes et organisations (Honour Amongst Thieves)](#honneur-entre-voleurs--cultes-et-organisations-honour-amongst-thieves)
- [PNJ : Albrecht 'The Fish' et Gunna von Sperren](#pnj--albrecht-the-fish-et-gunna-von-sperren)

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

## Activités criminelles (Criminal Endeavours)

**Source :** DSLF 040 l.5-37

Quatre Activités d'entre deux aventures, ouvertes à tout Personnage (DSLF 040 l.5). Les lectures ci-dessous sont retenues au plus juste (#7628), révisables.

**Marché noir (Black Market)** — Marchandage Intermédiaire (+0).

> « On a success, their contacts find the item for them with its price increased by twice its usual value. » — DSLF 040 l.11

> « Alternatively, Fences and Bawds may use this Endeavour to sell illicit items, making a **Challenging (+0) Haggle** Test to sell something for half the item's standard value. This is increased by 10% for every additional 2 SL. » — DSLF 040 l.11

- Achat : *increased by twice* se lit « augmenté du double », donc trois fois le prix, dû seulement si l'objet est trouvé. Les objets offerts sont ceux qu'aucun marchand ne tient en stock.
- Vente : réservée aux Carrières de receleur et d'entremetteur ; les 10 % sont des points de la valeur de l'objet, par tranche entière de 2 DR.

**Tripot (Gambling Den)** — Pari Difficile (-20), sur une mise choisie.

> « This Endeavour cannot be carried out after the Banking Endeavour. » — DSLF 040 l.17

> « On a success, the character earns back their stake plus the same amount for each +SL. If they fail they lose the stake, and owe the house a debt equal to the stake for every -SL. » — DSLF 040 l.19

- La mise est versée d'avance. La dette se paie aussitôt sur la bourse ; le livre ne dit pas comment se règle le reste, qui demeure dû et se réclame à la fin de chaque interlude (valeur maison).
- L'interdit vaut pour toute Opération bancaire de l'interlude en cours.

**Identité d'emprunt (Plant Identities)** — Divertissement (Comédie) Complexe (-10).

> « If their chosen identity is of a higher Status than their own, they must spend money equal to their entire *Income* Endeavour per Status level. » — DSLF 040 l.29

> « Should they succeed, any Charm and Performance Tests made as their chosen identity in their next adventure benefit from +2 SL. In addition, any Character who would not normally have the *Secret Identity* Talent counts as having it for their next adventure provided that adventure takes place in the same region as the one in which they established their false identity. » — DSLF 040 l.29

- *Per Status level* se lit par Standing : le maximum des Revenus du Personnage pour chaque Standing qui sépare son Statut de celui de l'identité (cinq par Échelon, LDB 08 l.9).
- Sous le Talent, le Personnage compte aux Tests sociaux le Statut de l'identité quand il vaut mieux que le sien (LDB 10 l.564-570). Qui a le Talent en propre garde ses identités dans toute région, et prête à chaque Niveau du Talent le Statut d'une Carrière choisie, au Niveau qu'il tient dans la sienne : le livre ne dit pas lequel (valeur maison). L'identité d'une personne célèbre, plus difficile au gré du MJ, n'est pas offerte.

**Campagne de rumeurs (Whisper Campaign)** — Charme Difficile (-20).

> « On a success, the rumour spreads through the town, raising or lowering a target's Status by one level for a week. » — DSLF 040 l.37

> « However, for each -2 SL the Test is failed by, people assume the opposite of whatever the rumours suggest, meaning if a Character tries to lower someone's Status, it is raised instead. On an Impressive Failure or worse, the Character gains a reputation for spreading gossip. » — DSLF 040 l.37

- *One level* se lit d'un Standing. Le livre compte la semaine depuis la rumeur ; elle se compte ici depuis le début de l'aventure suivante, seul temps où un Statut se lit (valeur maison).
- Chaque tranche de 2 DR négatifs produit un Standing d'effet inverse. La réputation de colporteur n'est pas chiffrée : -10 en Charme et en Ragot pendant l'aventure suivante, à -4 DR ou pire (valeur maison).
- Les cibles sont les Personnages de l'interlude : aucun PNJ nommé ne porte un Statut qu'un Test lirait. Les détails ajoutés par 2 DR de réussite sont narratifs.

**Implémente :** [État calculé](../implemente.generated.md#4ecrime-organiseactivites-criminelles-criminal-endeavours)

---

## Événements criminels (table d100)

**Source :** DSLF 060 l.3-55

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
