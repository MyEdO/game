# Atlas RAW — Contacts criminels (Deft Steps, Light Fingers)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Le système vient de *Deft Steps, Light Fingers* (DSLF), livre VO : ses citations restent en anglais. Difficultés VO
> et VF se rapprochent par leur modificateur (LDB 12 l.141-150) : Average (+20) Accessible, Challenging (+0)
> Intermédiaire, Difficult (-10) Complexe ; DSLF n'énonce pas cette correspondance.
> Table : [Difficulté](tests.md#difficulté--table-complète).
>
> ⚠️ Agent-généré. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Contact occasionnel et Contact durable (Criminal Contacts)](#contact-occasionnel-et-contact-durable-criminal-contacts)
- [Sortes de Contacts et profils](#sortes-de-contacts-et-profils)
- [Établir un Contact (Establishing a Contact)](#établir-un-contact-establishing-a-contact)
- [Qualité du Contact (Contact Quality)](#qualité-du-contact-contact-quality)
- [Évolution du Contact (Keeping Contact)](#évolution-du-contact-keeping-contact)
- [Contacts en exemple (Example Contacts)](#contacts-en-exemple-example-contacts)
- [August Sternwachter comme Contact](#august-sternwachter-comme-contact)
- [Contacts en aventure (Contacts and the GM)](#contacts-en-aventure-contacts-and-the-gm)
- [Avantages de gang et autres emplois des Contacts](#avantages-de-gang-et-autres-emplois-des-contacts)
- [Mener une intrigue — HEPG 51, 52](#mener-une-intrigue--hepg-51-52)
- [Un lieu et son Statut — GMB 33](#un-lieu-et-son-statut--gmb-33)

---

## Contact occasionnel et Contact durable (Criminal Contacts)

**Source :** DSLF 042 l.3-17

### Règle

#### Trouver un Contact › En pleine aventure

**Dis au MJ qui tu cherches, puis fais un Test de Ragot Accessible (+20).** Réussi, tu as le nom de la bonne personne du coin. (DSLF 042 l.9)

- **Plus facile** si on te connaît en bien, ou dans un lieu peuplé. **Plus dur** sinon. (DSLF 042 l.11)
- **Le MJ décide** s'il est bon, honnête et s'il veut t'aider. (DSLF 042 l.11)
- **Les fidèles de Ranald** ne te dénonceront pas. Leurs autels cachent parfois un objet ou un fugitif. (DSLF 042 l.15-17)

### Preuves

Deux voies (DSLF 042 l.5) :

> « In **WFRP**, Rogues have two ways of finding and using criminal contacts. Casual contacts are found during adventures. More significant **Contacts** – those you'll develop a longer-term, profitable relationship with – are found using an Endeavour (see page 130). » — DSLF 042 l.5

**Casual Contacts**, en aventure (DSLF 042 l.9) :

> « During a game, Rogues can attempt to find a criminal contact. Describe to the GM the person or role you seek, and make an **Average (+20) Gossip** Test. If they succeed, they obtain the name of the most appropriate local person to provide the help they have asked for. » — DSLF 042 l.9

**Difficulté et fiabilité** (DSLF 042 l.11) :

> « The GM should modify the difficulty of the test depending on the situation. Generally, it should be easier if the character is known favourably in the area or is in a heavily populated place, and harder if they are unknown or disliked or find themselves in a sparsely populated area. It is up to the GM if the individual recommended is competent, trustworthy, or cooperative. » — DSLF 042 l.11

**Priests of Ranald** (DSLF 042 l.13-17), encadré sans Test : fidèles bien informés, et cachettes possibles.

> « They are well-connected and you can trust they won't beat you up or go to the authorities when you're in a tight spot. » — DSLF 042 l.15

> « Shrines of Ranald may also have hiding places to stash contraband or wanted individuals. » — DSLF 042 l.17

Renvoi faux : *see page 130* (DSLF 042 l.5). Le folio 130 porte *Hunter and Hunted* (DSLF 121 l.3) ; l'Activité est au folio 50 (DSLF 050 l.3) : [Établir un Contact](#établir-un-contact-establishing-a-contact).

**Implémente :** [État calculé](../implemente.generated.md#4econtactscontact-occasionnel-et-contact-durable-criminal-contacts)

---

## Sortes de Contacts et profils

**Source :** DSLF 043 l.3-13, DSLF 044 l.3-27, DSLF 045 l.3-25, DSLF 046 l.3-25, DSLF 047 l.3-29, DSLF 048 l.3-27, DSLF 049 l.3-17

### Règle

#### Trouver un Contact › Ce qu'il peut faire

| Contact | Statut | Il sert à |
|---|---|---|
| *Receleur* | = | Vendre ce que tu as volé, mieux s'il te fait confiance. Il commande parfois un vol |
| *Faussaire* | = | Faire un faux. Plus c'est rare, long ou surveillé, plus c'est cher |
| *Entremetteur* | Bronze 3 | Vendre des informations : à l'unité, contre une part ou au mois |
| *Racketteur* | Bronze 5 | Faire peur, sans se battre si possible |
| *Tenancier de planque* | = | Te cacher, toi et tes biens. Il connaît des passeurs |
| *Charlatan* | = | Une fausse identité : tenue, papiers et leçons |

(DSLF 043 l.5-13, DSLF 044 l.7-27, DSLF 045 l.7-25, DSLF 046 l.7-25, DSLF 047 l.7-29, DSLF 048 l.7-27, DSLF 049 l.7)

### Preuves

Six sortes, chacune une présentation et un profil complet au Source (Traits, Compétences, Talents, Possessions aux lignes citées). L'objet est un résumé, non cité.

| Sorte (section) | Objet | Présentation | Profil | Statut | Lignes du profil |
|---|---|---|---|---|---|
| Fences | écoule les biens volés | DSLF 043 l.5-13 | FENCE | Silver 2 | DSLF 044 l.3-17 |
| Forgers and Counterfeiters | faux documents et objets | DSLF 044 l.19-27 | FORGER | Silver 1 | DSLF 045 l.3-17 |
| Information Brokers | vend des informations | DSLF 045 l.19-25 | BAWD | Brass 3 | DSLF 046 l.3-17 |
| Muscle | intimide, se bat | DSLF 046 l.19-25 | RACKETEER | Brass 5 | DSLF 047 l.3-17 |
| Safe Houses | cache personnes et biens | DSLF 047 l.19-29 | SAFE HOUSE OWNER (TOWNSMAN) | Silver 2 | DSLF 048 l.3-17 |
| Imposters | identité d'emprunt | DSLF 048 l.19-27 | CHARLATAN | Brass 5 | DSLF 049 l.3-17 |

Le lien entre section et profil tient à l'ordre du livre, où chaque profil suit la présentation ; le texte ne l'énonce pas.

**Caractéristiques** copiées des profils :

| Profil | M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | Réf |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FENCE | 4 | 30 | 30 | 30 | 30 | 40 | 40 | 40 | 35 | 30 | 45 | 12 | DSLF 044 l.9 |
| FORGER | 4 | 30 | 30 | 30 | 40 | 40 | 30 | 45 | 40 | 30 | 35 | 14 | DSLF 045 l.9 |
| BAWD | 4 | 30 | 30 | 30 | 30 | 35 | 40 | 45 | 35 | 30 | 45 | 12 | DSLF 046 l.9 |
| RACKETEER | 4 | 40 | 30 | 40 | 40 | 30 | 30 | 35 | 35 | 30 | 40 | 12 | DSLF 047 l.9 |
| SAFE HOUSE OWNER | 4 | 30 | 30 | 30 | 30 | 35 | 40 | 35 | 45 | 30 | 45 | 12 | DSLF 048 l.9 |
| CHARLATAN | 4 | 30 | 30 | 30 | 30 | 40 | 30 | 45 | 35 | 35 | 45 | 12 | DSLF 049 l.9 |

**Ce que chaque sorte rend.** Aucune présentation ne porte de Test ni de prix.

- *Fence* (DSLF 043 l.9-13) : le réseau du receleur fait ses prix et borne ses achats ; la confiance les monte ; il peut commander un vol.

> « The quality of a Fence depends on their network, and this can be a major influence on the prices they can secure for stolen goods. » — DSLF 043 l.9

> « The closer the bond of trust between fence and thief, the higher the prices offered for goods. » — DSLF 043 l.11

- *Forger* (DSLF 044 l.21-27) : le délai et le prix suivent la qualité, les matériaux et l'examen attendu.

> « Added to that, the more time needed to create the object, the more expensive or illegal the materials, and the more unusual the request, all can raise the price of a forgery. » — DSLF 044 l.27

- *Information Broker* (DSLF 045 l.25) :

> « Some share what they know for a fixed fee, others for a share of the profit that an enterprising criminal stands to make, while others have a standing arrangement with local gangs to provide information for a fixed monthly sum. » — DSLF 045 l.25

  Les livres VF chiffrent, sans règle, ce que demandent leurs informateurs ; aucun ne dit au client que l'avis est faux.

> « Sinon, il vend ses informations entre une et dix pistoles ; plus elles sont juteuses, plus il en demande. » — LRC 036 l.75

> « S'il sent que des Personnages de passage ont des histoires intéressantes à raconter, il échange avec eux sur la base d'un *quid pro quo*. » — MCLB 10 l.61

> « Cette information coûte 10 pistoles. » — LRC 036 l.53

> « Alfric en sait peu sur Allavandrel, mais pense qu'il a aidé Rallane à manigancer la création de l'impôt nain. Cet avis erroné peut être acheté pour 3 pistoles. » — PDTC 41 l.89

- *Muscle* (DSLF 046 l.21-25) : l'intimidation d'abord.

> « Often, the goal is to intimidate, to make the other party back off, and to not actually use violence. » — DSLF 046 l.23

- *Safe House* (DSLF 047 l.21-29) : cache, vivres, et souvent des passeurs.

> « Safe House owners often know smugglers prepared to help move people and contraband in secret. » — DSLF 047 l.27

- *Imposter* (DSLF 048 l.21-27) : costume, papiers, leçons ; le client doit y mettre du temps.

> « Only a few customers have the time or money to follow this training well enough to be able to put on a satisfactory performance. » — DSLF 048 l.27

Côté règles du vol et du recel, voir [Avantages de gang et autres emplois des Contacts](#avantages-de-gang-et-autres-emplois-des-contacts).

Défaut du texte : parenthèse en trop dans *Art (Calligraphy 55, Painting) 40)* (DSLF 045 l.13).

**Implémente :** [État calculé](../implemente.generated.md#4econtactssortes-de-contacts-et-profils)

---

## Établir un Contact (Establishing a Contact)

**Source :** DSLF 050 l.3-21

### Règle

#### Trouver un Contact › Un Contact durable

1. **Prends l'Activité *Établir un Contact*.** Dis ce qu'il doit savoir faire, et fixe son Statut avec le MJ. (DSLF 050 l.5-9)
2. **Dépense l'équivalent de son Statut.** (DSLF 050 l.11)
3. **Test de Ragot Complexe (−10).** Raté, tu peux réessayer avec une autre Activité. (DSLF 050 l.11)
4. **Tire sa qualité**, ou laisse le MJ choisir. (DSLF 052 l.7)

### Preuves

Activité entre deux aventures (DSLF 050 l.5) :

> « Characters may use this Endeavour to attempt to establish a Contact between adventures. This requires input from both the player and the GM. » — DSLF 050 l.5

**1. Définir** (DSLF 050 l.9) : le joueur dit ce que le Contact doit pouvoir faire ; son Statut se fixe avec le MJ.

> « Tell your GM what you want the Contact to be able to do for your character. » — DSLF 050 l.9

> « These suggestions help you to agree with the GM the status of the Contact you are trying to make. » — DSLF 050 l.9

**2. Test et coût** (DSLF 050 l.11) :

> « Next, the Character must pass a **Difficult (-10) Gossip** Test and spend money equal to the Contact's status. This represents the Character trying to identify a suitable Contact and build a relationship with them. If they succeed, they have made a connection and can complete the Endeavour. If they fail, they can try again with another Endeavour. » — DSLF 050 l.11

**3. Étoffer** (DSLF 050 l.15-21) : le MJ prend un PNJ existant ou en crée un, spécialisé.

> « If you need to introduce a new NPC, make sure they add flavour to the game and build on the character's skillset rather than solving all their problems for them. Contacts usually specialise in certain fields, though they might have a secondary use if it makes logical sense. » — DSLF 050 l.17

> « You can decide how much detail to go into, but at a minimum need a name, description, who of interest they know and the values of their highest relevant skills (see Contact Quality on page 52). » — DSLF 050 l.21

La qualité du Contact se tire ou se choisit ensuite : [Qualité du Contact](#qualité-du-contact-contact-quality). L'Activité entre dans le cadre VF des [Activités](activites.md#cadre-général--entre-deux-aventures-) ; DSLF 050 ne redonne pas leur plafond (LDB 23 l.5).

Points laissés ouverts : (1) *money equal to the Contact's status* ne dit pas si le Statut se compte en pièces de l'Échelon (Silver 2 = 2 shillings) ou se tire comme la somme gagnée par Standing (LDB 08 l.114-118), que DSLF emploie pour le pot-de-vin (DSLF 096 l.7-11) ; (2) le sort de l'argent en cas d'échec ; (3) un nombre maximal de Contacts.

**Implémente :** [État calculé](../implemente.generated.md#4econtactsetablir-un-contact-establishing-a-contact)

---

## Qualité du Contact (Contact Quality)

**Source :** DSLF 052 l.3-18

### Règle

#### Ton Contact › Sa qualité

**Lance 1d10** pour son travail et pour votre relation : (DSLF 052 l.7)

| 1d10 | Son travail | Ses Tests |
|---|---|---|
| 1 | Nul : ses outils cassent, ses informations sont fausses. Il risque vite d'être arrêté | −2 DR, ou 25 |
| 2–3 | Médiocre : correct, mais vague. Un faux ne passe qu'un coup d'œil. Le Guet se doute de quelque chose | −2 DR, ou 35 |
| 4–7 | Honnête : un faux passe un contrôle normal, le recel est payé au bon prix | normaux |
| 8–9 | Très bon : un faux passe un examen sérieux, le recel paie plus | +1 DR, ou 55 |
| 10 | Excellent : il en dit plus que tu n'en demandes | +2 DR, ou 65 |

(DSLF 052 l.11-18)

Prends le nombre s'il n'a pas de fiche : tous ses Tests se font avec. (DSLF 052 l.14-18)

| 1d10 | Votre relation |
|---|---|
| 1 | Froide : il te dénoncera pour sauver sa peau |
| 2–3 | Douteuse : tu peux à peu près compter sur lui |
| 4–7 | Moyenne : fiable, mais il ne risquera rien pour toi |
| 8–9 | Bonne : il t'aide parfois sans que tu demandes |
| 10 | Solide : il fera tout pour t'aider et ne te trahira jamais |

(DSLF 052 l.11-18)

**Une Activité *Établir un Contact* de plus** avec lui améliore la relation d'un cran. (DSLF 052 l.9)

### Preuves

**Cadre** (DSLF 052 l.5) ; graphie *incompetant* de la source :

> « The GM determines how professional the Contact is, and what they think of the Character. By default, criminal contacts should not be hostile or wildly incompetant, but neither should they be geniuses who are willing to lay down their lives for a Character. The Contact should be useful enough to have made it worth the effort to make their acquaintance. » — DSLF 052 l.5

**Tirage ou choix** (DSLF 052 l.7) :

> « The GM may either roll on the table to randomly determine the qualities of the Contact or choose based on the skill level and attitude they decide the Contact would have. » — DSLF 052 l.7

**Améliorer la relation** (DSLF 052 l.9) :

> « Investing an additional *Establish a Contact* Endeavour in the Contact moves the Quality of Relationship one step down the table, eg. from Iffy to Average. » — DSLF 052 l.9

**Table** (DSLF 052 l.11-18), reproduite telle quelle :

| | CONTACT QUALITY TABLE | |
|---|---|---|
| D10 | Quality of Service | Quality of Relationship |
| 1 | Dreadful: The contact's services are of low quality. Information they provide may prove false, and their lockpicks shatter at inconvenient moments. If they're a fence, they have trouble finding buyers for stolen goods. If they provide a safe house, that shelter is uncomfortable, and if they help to store a stash, that room may be flooded or burgled. The Contact is so inept that they might soon be arrested for their own crimes. To represent their general incompetence, if the Contact is statted out Tests they take suffer from a penalty of -2 SL. If not take Tests on a score of 25. | Chilly: The contact does not much like the Character. They work for them, grudgingly, but have particular feelings towards them beyond a source of occasional opportunities. If interrogated, they would give up the Character's name to save their own skin. Iffy: The Character can generally trust in the contact's information or services, but from time to time they prove unreliable. The contact has no warm regard for the Character. |
| 2 – 3 | Poor: The contact's services are of average quality. They are capable, but mediocre. The information they provide is mostly correct, but lacks detail. Equipment from contacts like these is practical, but imprecise. Forged documents and artworks pass a quick inspection, but are discovered as false by anyone who takes the time to look closely. The watch may already be suspicious of the Contact. To represent their mediocrity if the Contact is statted out Tests they take suffer from a penalty of -2 SL. If not take Tests on a score of 35. | |
| 4 – 7 | Fair: The contact's services are fair. A forger of this level will produce forgeries that can pass a decent inspection, a fence pays a decent price for stolen goods, and any information they provide is broadly accurate. | Average: The bonds between the Character and contact are dependable. The Character can trust the contact, but they won't risk themselves on behalf of the Character. |
| 8 – 9 | Superior: The contact's services are of superior quality. A forger of this level produces forgeries that pass close inspection, a fence is able to pay a premium for the goodssold to them, and information they provide is comprehensive. To represent their general competence, if the Contact is statted out Tests they take benefit from a bonus of +1 SL. If not take Tests on a score of 55. | Good: The contact is genuinely friendly towards the Character. They may even help out without the Character specifically asking for it. |
| 10 | Awesome: This contact's services are top-notch. Their information is accurate, and includes relevant information that hadn't even asked for. The equipment they sell is of superior quality. Their hiding places are secure, and luxurious to boot. To represent their prodical skills, if the Contact is statted out Tests they take benefit from a bonus of +2 SL. If not take Tests ona score of 65. | Solid: The contact regards the Character warmly. They will always try to help the Character out, and will never willingly betray them. |

**Défaut d'extraction ou de mise en page** : la relation *Iffy* est fondue dans la cellule *Chilly* de la ligne 1, et la cellule de la ligne 2 – 3 est vide (DSLF 052 l.14-15). L'exemple *from Iffy to Average* (DSLF 052 l.9) et l'ordre de la colonne placent *Iffy* entre *Chilly* et *Average*, donc à 2 – 3.

**Synthèse mécanique** (déduite de DSLF 052 l.14-18, non citée) :

| D10 | Service | Tests du Contact doté d'un profil | Score sans profil | Relation |
|---|---|---|---|---|
| 1 | Dreadful | -2 SL | 25 | Chilly |
| 2 – 3 | Poor | -2 SL | 35 | Iffy |
| 4 – 7 | Fair | non donné | non donné | Average |
| 8 – 9 | Superior | +1 SL | 55 | Good |
| 10 | Awesome | +2 SL | 65 | Solid |

Points laissés ouverts : (1) *Fair* n'a ni modificateur ni score (DSLF 052 l.16) ; (2) un seul D10 ou un par colonne : le texte dit *roll on the table* (DSLF 052 l.7) ; (3) *Dreadful* et *Poor* portent la même pénalité de -2 SL (DSLF 052 l.14-15) ; (4) si l'Activité réinvestie redemande le Test et le coût de DSLF 050 l.11, et ce qu'elle donne au-delà de *Solid* ; (5) aucune valeur de prix n'accompagne le service d'un receleur.

Autres défauts : *goodssold* (DSLF 052 l.17), *prodical* et *ona* (DSLF 052 l.18) ; l'Activité est nommée *Establish a Contact* (DSLF 052 l.9), son titre est *Establishing a Contact* (DSLF 050 l.3).

**Implémente :** [État calculé](../implemente.generated.md#4econtactsqualite-du-contact-contact-quality)

---

## Évolution du Contact (Keeping Contact)

**Source :** DSLF 053 l.3-29

### Règle

#### Ton Contact › Ce qui lui arrive

**Tous les trois mois et à chaque intermède**, le MJ lance 1d100. Si tu prends soin de lui, il peut ignorer un mauvais résultat : (DSLF 053 l.9)

| 1d100 | Ce qui se passe |
|---|---|
| 01–33 | Rien |
| 34–39 | Il se cache dans la région. Ou bien il se lasse, et son travail baisse d'un cran. Le livre donne les deux : au MJ de choisir |
| 40–44 | Un gang le force à travailler pour lui, et il parle peut-être de toi |
| 45–48 | Il a un client louche : gang rival, nécromant, cultiste, Skaven |
| 49–54 | Il manque d'argent, et peut t'en demander |
| 55–59 | Il a la *Vérole Urticante*, contagieuse 1d10 semaines |
| 60–64 | Il subit une influence corruptrice Modérée |
| 65–69 | On le surveille : 33 % de risque qu'on te voie avec lui |
| 70–73 | Il se met à prier Ranald, une cause, ou pire |
| 74–78 | Tu ne l'as pas vu depuis le dernier jet ? La relation baisse d'un cran |
| 79–83 | En prison pour 2d10 mois |
| 84–89 | Il progresse : son travail monte d'un cran |
| 90–93 | Il part dans une autre ville, et laisse peut-être un signe secret |
| 94–97 | Il devient honnête. Avec une bonne relation, il t'aide encore si tu insistes |
| 98–00 | On l'agresse : une Blessure Critique au hasard, mortelle peut-être |

(DSLF 053 l.11-29)

### Preuves

**Cadence** (DSLF 053 l.9) :

> « The table below should be consulted by the GM once every three months, and during any downtime period, in order to see what befalls a contact. If a Character has been proactive in keeping their contact happy and out of trouble, the GM may ignore certain negative results. » — DSLF 053 l.9

**Table** (DSLF 053 l.11-29), reproduite telle quelle :

| CONTACT DEVELOPMENT TABLE | |
|---|---|
| D100 | Result |
| 01 – 33 | Things are Quiet: There is no significant change in the contact's circumstances. |
| 34 – 39 | Lying Low: The contact has quit their usual residence in order to escape the scrutiny of rivals or authorities. They are likely still in the same city or province, but effort must be made in order to track them down. |
| 34 – 39 | Complacency: The contact's heart isn't in it anymore. Reduce their Quality of Service by 1 level. |
| 40 – 44 | Gang Takeover: Organised criminals pressure the contact to work for them. If the contact was already part of a gang they join a breakaway faction or a rival gang. Depending on the quality of their relationship, they may recommend the Characters as potential associates to the gang (whether the Characters like it or not). |
| 45 – 48 | Dubious Customer: The contact takes on work for a customer who the Character may not wish to associate with. The identity of this customer is left to the GM, but it may be a member of a rival gang, a revolutionary sect, a Necromancer, Chaos cultist, or a species that views humanity with hostility, such as the Skaven. |
| 49 – 54 | Hard Times: The contact grows desperate for money, and may seek the Character out to borrow funds. |
| 55 – 59 | Sick: The contact contracts Itching Pox, and may be a source of contagion for the next d10 weeks. |
| 60 – 64 | Corrupting Influence: During their activities the contact is exposed to a moderate source of corruption. |
| 65 – 69 | Stake Out: Members of the watch or a rival gang are keeping an eye on comings and goings around the contact. If the Character contacts them during this time there is a 33% chance that the meeting is noticed. |
| 70 – 73 | Religious Conversion: Whilst the contact remains a rogue, they have a marked shift in attitude in their approach to crime. If they didn't follow Ranaldan principles before they might take them up, or they devote themselves to a revolutionary cause, or even begin to worship a darker power. |
| 74 – 78 | Out of Sight…: Unless the Character has been in touch with the contact since the last time this table was consulted the contact assumes they have parted ways, and the quality of their relationship becomes one step less close, so a contact with a good relationship to the Character now has an average relationship. |
| 79 – 83 | Jailed: The contact is convicted of a crime, and spends the next 2d10 months in gaol. |
| 84 – 89 | On a Learning Curve: The contact pushes themself to improve. To represent their growth, they move one step down the Quality of Service column of the Quality table, eg. from Fair to Superior Quality. |
| 90 – 93 | Pastures New: The contact has decided to move to a different town or city. They may have left Secret Signs at their old address explaining where they have gone, left news with mutual acquaintances, or simply vanished. |
| 94 – 97 | Going Straight: The contact tires of the criminal life, and tries to find a lawful role in society. If the relationship between the contact and the Character is good the contact may be tempted to perform services for the Character, but they will need to be talked into it. |
| 98 – 00 | Embroiled in Violence: The contact is assaulted by rivals, and suffers a randomly generated critical injury. This may result in the death of the contact. |

**Contradiction de la table** : deux résultats, *Lying Low* et *Complacency*, portent la même tranche 34 – 39 (DSLF 053 l.15-16) ; les tranches voisines (01 – 33, 40 – 44) ne laissent aucun rang libre, et la source ne départage pas.

Renvois : *moderate source of corruption* (DSLF 053 l.21), [Exposition Modérée](corruption.md#exposition-modérée-02-pc-selon-dr) ; *Itching Pox* (DSLF 053 l.20), que son nom rapproche de la Vérole Urticante (LDB 20 l.112-123), [Maladies](maladies.md) ; *critical injury* (DSLF 053 l.29), [Blessures Critiques](traumatisme.md#2-blessures-critiques--déclenchement-et-overflow) ; *in gaol* (DSLF 053 l.25), [Condamnés](justice.md#condamnés--protecteurs-et-temps-de-peine-convicted-characters).

*Out of Sight…* ne joue que si le Personnage n'a pas vu son Contact depuis la dernière consultation (DSLF 053 l.24). La table déplace les deux colonnes de qualité : service -1 (*Complacency*, DSLF 053 l.16), service +1 (*On a Learning Curve*, DSLF 053 l.26), relation -1 (DSLF 053 l.24).

Points laissés ouverts : le résultat *Complacency* d'un Contact déjà *Dreadful* ; le montant demandé par *Hard Times* (DSLF 053 l.19) ; les suites d'une rencontre remarquée (*33% chance*, DSLF 053 l.22).

**Implémente :** [État calculé](../implemente.generated.md#4econtactsevolution-du-contact-keeping-contact)

---

## Contacts en exemple (Example Contacts)

**Source :** DSLF 051 l.3-51, MCLB 10 l.59-63

Quatre exemples narratifs, sans profil, sans Statut et sans qualité :

| Contact | Sorte | Lieu | Réf |
|---|---|---|---|
| Helmgard Trautmann, Innkeeper | information et cache | auberge *The Gloating Boar*, Drakwald, route d'Altdorf à Middenheim | DSLF 051 l.5-13 |
| Udo Morgenscheid, Silversmith and Forger | faussaire | non donné | DSLF 051 l.15-21 |
| Alrik Gottrisson and Fenna Gottrisdottir, Dwarf Thugs | gros bras | Altdorf | DSLF 051 l.23-29 |
| Ulliafor Sunbright, Playwright and Charlatan | identité d'emprunt | non donné | DSLF 051 l.31-41 |

Leur principe, pour les gros bras (DSLF 051 l.29) :

> « whatever you ask of them, you need to spell it out explicitly, or these two thugs are as liable to kill someone as give them the friendly warning that was instructed. » — DSLF 051 l.29

Défauts : le texte des lignes DSLF 051 l.43-51 raconte la légende du *Red-Scarfed Man*, encadré sans titre fondu à la suite d'Ulliafor, étranger aux Contacts ; *he money is good* (DSLF 051 l.21), *She's finds* (DSLF 051 l.41).

**Un informateur de Middenheim** : Alfric « Demi-nez » Brisenclume, maître chanteur de l'Altquartier, échange les rumeurs ou les vend de une à dix pistoles (MCLB 10 l.59-63).

> « S'il sent que des Personnages de passage ont des histoires intéressantes à raconter, il échange avec eux sur la base d'un *quid pro quo*. Sinon, il vend ses informations entre une et dix pistoles ; plus elles sont juteuses, plus il en demande cher. » — MCLB 10 l.61

**Implémente :** [État calculé](../implemente.generated.md#4econtactscontacts-en-exemple-example-contacts)

---

## August Sternwachter comme Contact

**Source :** DSLF 054 l.3-49

### Règle

#### Ton Contact › Un receleur d'Altdorf

***August Sternwachter*** : travail très bon, relation Moyenne. Froide s'il apprend que tu es ami avec le gang des Hooks. (DSLF 054 l.17)

La relation monte d'un cran si tu lui fais rencontrer Franz Baumann, ou si tu lui dis que le Marteau tordu d'Ubersreik est lié à Ranald. (DSLF 054 l.23, DSLF 054 l.33)

### Preuves

Receleur d'Altdorf, noble déchu des von Murmelhausen, proche des Fish (DSLF 054 l.5-13). Seul Contact du livre dont la qualité est donnée (DSLF 054 l.17) :

> « If a Character in Altdorf is looking for a Fence Contact August may be recommended to them. He provides Superior Service and treats new acquaintances with Average Quality of Relationship. However, if he finds out that they have a friendly relationship with members of the Hooks gang, his Quality of Relationship is Chilly. » — DSLF 054 l.17

Ce qui améliore la relation d'un cran :

> « Players who have been there and made the acquaintance of Franz Baumann (**Enemy in Shadows**, page 79) would earn August's gratitude if they could facilitate a meeting between the two men (his Quality of Relationship will improve a level as a result). » — DSLF 054 l.23

> « **Ubersreik:** If Characters inform August the Crooked Hammer (**A Guide to Ubersreik**, page 25) has a Ranaldan connection his Quality of relationship improves a level. » — DSLF 054 l.33

Autres villes de son réseau, sans effet chiffré : Altdorf (DSLF 054 l.21), Kemperbad (DSLF 054 l.25), Marienburg (DSLF 054 l.27), Middenheim (DSLF 054 l.29), Salzenmund (DSLF 054 l.31).

**Profil** AUGUST STERNWACHTER, Master Fence, ex-Noble (Silver 3) (DSLF 054 l.35-49) :

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 4 | 45 | 24 | 28 | 32 | 58 | 47 | 53 | 52 | 32 | 61 | 11 |

> « **Traits:** Weapon (Rapier) +6 » — DSLF 054 l.43

> « **Skills:** Bribery 71, Charm 81, Consume Alcohol 47, Cool 37, Dodge 62, Evaluate 72, Gamble 67, Gossip 81, Haggle 76, Intimidate 38, Language (Classical 62, Tilean 57), Leadership 71, Lore (Art 62, Heraldry 57), Melee (Basic 60, Fencing 60), Perception 68, Play (Lute) 63, Secret Signs (Thief) 57 » — DSLF 054 l.45

> « **Talents:** Briber, Criminal 7, Dealmaker, Etiquette (Criminals, Guilders, Nobles, Servants), Gregarious, Kingpin, Noble Blood, Read/Write, Savvy, Suave » — DSLF 054 l.47

> « **Trappings:** Eye-glass, Purse containing coins to a value of 10 GC, Rapier, Writing Kit, August owns a modest house in Altdorf's Fishemarkt district in which he keeps a small library of books and a leger of contacts written in his own secret code » — DSLF 054 l.49

Il peut payer l'amende d'un condamné : [Condamnés](justice.md#condamnés--protecteurs-et-temps-de-peine-convicted-characters) (DSLF 092 l.17).

Défaut du texte : *leger* (DSLF 054 l.49).

**Implémente :** [État calculé](../implemente.generated.md#4econtactsaugust-sternwachter-comme-contact)

---

## Contacts en aventure (Contacts and the GM)

**Source :** DSLF 055 l.3-21

### Règle

#### Ton Contact › Pendant l'aventure

- **Il te renseigne sans Test de Ragot.** (DSLF 055 l.7)
- **Aide-le** quand il le demande, et vos liens se resserrent. Échoue, et il peut couper les ponts. (DSLF 055 l.17)
- **Menacé**, il peut te mentir ou te piéger, contre son gré. (DSLF 055 l.21)

### Preuves

Conseils au MJ, sans Test ni valeur.

**Information sans Test** (DSLF 055 l.7) :

> « They can divulge information to Characters without having to pass Gossip tests. Informants are an obvious channel for this, but any Contact may know things of interest. » — DSLF 055 l.7

**Amorces d'aventure** (DSLF 055 l.9-15) : le Contact propose un coup, signale un voyageur, ou demande de l'aide.

**Effet sur la relation** (DSLF 055 l.17), non chiffré :

> « When the Characters resolve events like these, it may strengthen the bond between them and that Contact. They may be more willing to help the Characters out in the future. Of course, if the Characters botch the assignment, the contact may want to have nothing to do with them anymore (or, if they fail in crucial bodyguarding duties, their contact may be dead). » — DSLF 055 l.17

**Obstacle** (DSLF 055 l.19) : un Contact peut refuser de parler, et le forcer coûte ses services futurs.

**Faiblesse** (DSLF 055 l.21) :

> « If they are compromised, a Contact could give incorrect information, set the Character up to be attacked, or implicate them in a crime. Use this kind of development very sparingly, and perhaps as something the Contact is coerced to do against their will. » — DSLF 055 l.21

> « Players have invested resources in their Contact, so it's a bit unfair for them to lose access to them for good. » — DSLF 055 l.21

**Implémente :** [État calculé](../implemente.generated.md#4econtactscontacts-en-aventure-contacts-and-the-gm)

---

## Avantages de gang et autres emplois des Contacts

**Source :** DSLF 040 l.7-11, DSLF 041 l.51-57, DSLF 060 l.41, DSLF 066 l.9-35

- **Gang** : la colonne *Facilitate Links to Contacts* ouvre des sortes de Contacts selon le Niveau de l'organisation (DSLF 066 l.29-35). La table et ses limites de recel sont à [Avantages des membres (Perks of Membership)](crime-organise.md#avantages-des-membres-perks-of-membership). Le livre ne dit pas si ce lien dispense de l'Activité de DSLF 050 ou de son Test.
- **Événement criminel 65-70** : le MJ peut en faire l'occasion d'un nouveau Contact (DSLF 060 l.41) : [Événements criminels](crime-organise.md#événements-criminels-table-d100).
- **Black Market** (DSLF 040 l.7-11) : *their contacts* trouvent l'objet, sans qu'un Contact établi soit demandé ni que la qualité de son service compte : [Activités criminelles](crime-organise.md#activités-criminelles-criminal-endeavours).
- **Carrière Forger** : le niveau Counterfeiter a un *Charlatan Contact* parmi ses possessions (DSLF 041 l.51-57), le texte n'en donne pas la qualité. Lecture retenue (#7628) : qui entre en jeu à ce niveau a ce Contact là où il se tient, ses qualités tirées comme pour tout Contact (DSLF 052 l.7-9) ; qui l'atteint en jeu l'établit par l'Activité.

**Implémente :** [État calculé](../implemente.generated.md#4econtactsavantages-de-gang-et-autres-emplois-des-contacts)

---

## Mener une intrigue — HEPG 51, 52

**Source :** HEPG 51 l.5, HEPG 51 l.13, HEPG 51 l.17-25, HEPG 51 l.37, HEPG 51 l.57-63, HEPG 51 l.69, HEPG 51 l.73, HEPG 51 l.77, HEPG 51 l.85, HEPG 51 l.93, HEPG 51 l.99, HEPG 51 l.103, HEPG 51 l.111-137, HEPG 51 l.141-143, HEPG 51 l.149, HEPG 51 l.155-160, HEPG 51 l.164-168, HEPG 51 l.172, HEPG 51 l.180-195, HEPG 51 l.201-219, HEPG 52 l.7-15, HEPG 52 l.19, HEPG 52 l.25-41

### Règle

#### Une intrigue › Ce que c'est

**Amener quelqu'un à soutenir ta cause sans qu'il sache que tu le manipules.** Tu ne proposes rien ouvertement : tu suggères, tu lances une rumeur, tu mets en scène. (HEPG 51 l.5)

Il faut : (HEPG 51 l.17)

- **l'intrigant**, seul ou à plusieurs. (HEPG 51 l.19)
- **la cible**, un PNJ, souvent quelqu'un d'important. (HEPG 51 l.21)
- **la cause** qu'elle doit soutenir. (HEPG 51 l.23)
- **le moyen** : une Compétence, le plus souvent Subornation, Charme, Divertissement (Comédie ou Narration), Ragot, Intimidation ou Commandement. (HEPG 51 l.25)

**Une belle scène de jeu suffit parfois**, et le MJ peut refuser toute intrigue contre un PNJ que rien ne ferait plier. (HEPG 51 l.13)

#### Une intrigue › La difficulté

| Défi | Quand |
|---|---|
| **Mineur** | Un petit changement d'avis, un but clair, à portée de main |
| **Modéré** | Une cause à plusieurs volets, ou un protocole qui oblige à la prudence |
| **Majeur** | Un plan ambitieux, qui demande du temps et du soin |

(HEPG 51 l.69, HEPG 51 l.73, HEPG 51 l.77)

#### Une intrigue › Le Test de persuasion

1. **Choisis ton moyen.** Avec Intimidation, sers-toi de ta Sociabilité, pas de ta Force. (HEPG 51 l.93)
2. **Ajoute le levier et le lieu**, s'il y en a. (HEPG 51 l.193)
3. **Lance le Test à la fin de la scène**, quand tout a été dit. (HEPG 51 l.191)

- **Sans avoir étudié ta cible**, tout autre moyen que le Charme peut valoir un malus. (HEPG 51 l.99)
- **Un Test par 48 heures** contre la même cible, sauf pendant une grande fête ou un moment agité. (HEPG 51 l.187)
- **La cible n'est pas idiote** : elle n'adopte jamais une cause contraire à ce qu'elle est. (HEPG 51 l.195)

| DR | Mineur | Modéré | Majeur |
|---|---|---|---|
| +6 ou plus | Adopte : priorité durable | Adopte : intérêt passager. Devient Mineur | Favorable. Devient Modéré |
| +4 à +5 | Adopte : engagement solide | Favorable. Devient Mineur | Devient Modéré |
| +2 à +3 | Adopte : intérêt passager | Devient Mineur | Devient Modéré |
| +0 à +1 | Favorable | Devient Mineur | +1 DR aux prochains Tests |
| −0 à −1 | Rien | Rien | Rien |
| −2 à −3 | Devient Modéré | Devient Majeur | Découvert |
| −4 à −5 | Devient Majeur | Découvert | Découvert |
| −6 ou moins | Découvert | Découvert | Découvert |

(HEPG 51 l.201-208)

- **Favorable** : la cible parle pour ta cause quand d'autres l'évoquent, sans l'adopter. (HEPG 51 l.201)
- **Découvert** : elle comprend que tu la manipules, et pourquoi. (HEPG 51 l.206)

| La cible adopte | Ce que devient ta cause |
|---|---|
| **Intérêt passager** | Son Ambition à court terme, pour quelques mois |
| **Engagement solide** | Son Ambition à long terme, pour un an environ |
| **Priorité durable** | Une Motivation, sans limite de temps |

(HEPG 51 l.59, HEPG 51 l.61, HEPG 51 l.63)

#### Une intrigue › Savoir si cela a marché

**Tu ne le vois pas tout de suite.** Pour le savoir, observe sa réaction par un Test opposé d'Intuition : (HEPG 51 l.210)

| DR | Ce que tu comprends |
|---|---|
| +4 ou plus | Ce qu'elle pense de ta cause, à quel point elle l'a adoptée, et si l'intrigue peut finir là |
| +0 à +3 | Si elle y est plutôt favorable |
| −0 à −3 | Rien |
| −4 ou moins | Rien, et elle sent que tu prépares quelque chose |

(HEPG 51 l.216-219)

#### Une intrigue › Trouver un levier

**Une faiblesse de la cible qui aide un moyen précis.** Pour la trouver, observe-la : Test combiné d'Intuition et de Perception Difficile (−20), ou Test de Ragot Complexe (−10). (HEPG 51 l.103, HEPG 51 l.137)

| DR | Ce que tu apprends | Mauvaise réaction |
|---|---|---|
| +6 ou plus | Les leviers et leur bonus | aucune |
| +4 à +5 | Les leviers et leur bonus | 5 % |
| +2 à +3 | Les leviers | 10 % |
| +0 à +1 | Un indice | 15 % |
| −0 à −3 | Rien | – |
| −4 ou moins | Ta cible te perce à jour. L'intrigue échoue | – |

(HEPG 51 l.155-160)

- **Mauvaise réaction** : la chance que ce levier l'agace ce jour-là. Son bonus devient un malus. (HEPG 51 l.149)
- **Le MJ peut aussi prévoir** un moyen qui l'ennuie toujours, avec un malus. (HEPG 51 l.143)

**Le MJ choisit les leviers ou les tire au sort** : (HEPG 51 l.105)

| 1d100 | Moyen | La cible | DR |
|---|---|---|---|
| 01–03 | Subornation | a des dettes | +1 |
| 04–10 | Charme | veut paraître ouverte et amicale | +1 |
| 11–12 | Divertissement | aime repérer les allégories | +1 |
| 13–17 | Ragot | préfère parler qu'écouter | +1 |
| 18–20 | Intimidation | gère mal les conflits | +1 |
| 21–24 | Commandement | aime soutenir les chefs | +1 |
| 25–27 | Subornation | vit moins bien qu'avant | +1 |
| 28–34 | Charme | aime la flatterie | +1 |
| 35–36 | Divertissement | cherche à se distraire | +1 |
| 37–40 | Ragot | suit les dernières modes | +1 |
| 41–43 | Intimidation | craint les coups | +1 |
| 44–47 | Commandement | cherche l'inspiration | +1 |
| 48–50 | Subornation | veut financer un projet | +2 |
| 51–57 | Charme | cherche un ami | +2 |
| 58–59 | Divertissement | aime la nouveauté | +2 |
| 60–64 | Ragot | s'inquiète de ce qu'on pense d'elle | +2 |
| 65–67 | Intimidation | cache des secrets honteux | +2 |
| 68–71 | Commandement | cherche un modèle | +2 |
| 72–74 | Subornation | est avide | +3 |
| 75–81 | Charme | veut qu'on la trouve désirable | +3 |
| 82–83 | Divertissement | veut paraître cultivée | +3 |
| 84–88 | Ragot | adore les commérages | +3 |
| 89–91 | Intimidation | craint pour ses proches | +3 |
| 92–96 | Commandement | est perdue, sans vocation | +3 |
| 97–00 | Charme | est d'une vanité sans fond | +4 |

(HEPG 51 l.111-135)

#### Une intrigue › Choisir le lieu et le moment

**Ils peuvent aider ou gêner**, d'habitude de 1 ou 2 DR : parler du Chaos avant Geheimnisnacht aide, critiquer les Nains un jour saint de Sigmar gêne. (HEPG 51 l.164, HEPG 51 l.168)

#### Une intrigue › Continuer

**Après chaque Test, le MJ tire une complication.** Il te dit ou non ce qui a changé. Si tu l'ignores et gardes le même moyen, le Test suivant est plus dur. (HEPG 52 l.19)

| 1d100 | Complication |
|---|---|
| 01–19 | Aucune |
| 20–24 | **Un bienfaiteur.** Un PNJ paie ta cible contre des services. Il te verra en rival si tu veux la suborner |
| 25–30 | **Chantage.** Si tu as fait quelque chose de compromettant et qu'on t'a vu, paie ou sois dénoncé |
| 31–34 | **Tu es repéré.** Laisse la place à un autre intrigant, ou prends −3 DR aux prochains Tests |
| 35–39 | **Une nouvelle faiblesse.** Ta cible a un levier de plus |
| 40–45 | **Elle s'est refaite.** Les leviers de Subornation ne donnent plus rien |
| 46–50 | **Vache à lait.** Si tu l'as subornée, elle et ses proches te réclament encore de l'argent |
| 51–54 | **Un jaloux.** Un de ses amis te hait et veut ta chute |
| 55–59 | **Lasse du monde.** Les leviers de Charme ne donnent plus rien |
| 60–65 | **Mon meilleur ami.** Elle te réclame sans cesse |
| 66–70 | **Au travail.** Les leviers de Divertissement ne donnent plus rien |
| 71–76 | **Roi de la fête.** Si tu l'as divertie, tout le monde attend que tu l'amuses |
| 77–80 | **Assez de ragots.** Les leviers de Ragot ne donnent plus rien |
| 81–86 | **Plus besoin de héros.** Les leviers de Commandement ne donnent plus rien |
| 87–92 | **Elle s'endurcit.** Les leviers d'Intimidation ne donnent plus rien |
| 93–97 | **Contre-intrigue.** Un autre PNJ fait un Test de persuasion pour la tirer de son côté |
| 98–00 | **Contre-intrigue acharnée.** Il en fait un, puis 1d10 autres, un par semaine, tant qu'on ne le démasque pas |

(HEPG 52 l.25-41)

#### Une intrigue › Si tu es découvert

- **Tu passes pour un intrigant maladroit**, rien de plus, dans la plupart des cours. (HEPG 52 l.11)
- **Avec un levier humiliant ou nuisible**, ta cible devient ton ennemie et veut te voir puni. (HEPG 52 l.11)
- **Un Courtisan** ne peut plus faire l'Activité *Revenus* tant qu'il n'a pas regagné le respect des siens. (HEPG 52 l.13)
- **Ta cible peut faire semblant de n'avoir rien vu**, pour apprendre ce que tu cherches. (HEPG 52 l.15)

#### Une intrigue › Entre deux aventures

**Une Activité Intrigue** fait avancer une intrigue de la même façon, avec un Test de persuasion et une complication. Le MJ n'accorde un levier à trouver ou un lieu propice que si une fête ou une habitude te fait croiser ta cible. (HEPG 51 l.172)

### Preuves

> « An Intrigue is an attempt by a Character to persuade another to support a position or course of action without alerting the Target to their manipulations. Intriguers do not make clear and open suggestions as to new policies or plans. Instead, they insinuate, plant ideas, lend tacit support or opposition to the notions of others, or even stage-manage events to help illustrate the wisdom of aligning with their hidden agenda. » — HEPG 51 l.5

> « Nor should the rules in this chapter dictate how events pan out if players perform some inspired argumentation and appropriate roleplaying or if the GM feels that it would not be congruent with the personality of a particular NPC to be vulnerable to a given Intrigue. As noted in the **WFRP Core Rulebook**, the final decision on how to apply rules is left to the GM. » — HEPG 51 l.13

> « Four things are required for an Intrigue to commence. » — HEPG 51 l.17

> « **An Intriguer:** The party seeking to advance the Intrigue. They can be a single person or a group of people conspiring to advance the Intrigue. » — HEPG 51 l.19

> « **A Target:** An NPC the Intriguer hopes to influence. A Target is usually a single prominent person, such as the Prince of Tiranoc or the admiral of Cothique's navy. » — HEPG 51 l.21

> « **Agenda:** The position or course of action the Intriguer wishes the Target to support. » — HEPG 51 l.23

> « **Tactic:** The method used to influence the Target. This Tactic will result in a Skill Test, usually Bribery, Charm, Entertain (Acting or Storytelling), Gossip, Intimidate, or Leadership. » — HEPG 51 l.25

> « However, even if they are successful, the Target's commitment to the cause may vary: » — HEPG 51 l.57

> « **Fleeting Interest:** The Target agrees with the Agenda but does not adopt it with great enthusiasm. The Agenda becomes a Short-term Ambition for the Target. The Target will work to fulfil the Agenda, but if it is not achieved within a matter of months, they will likely adopt a new Short-term Ambition or, if an Elf, experience a Dream that takes its place. » — HEPG 51 l.59

> « **Solid Commitment:** The Target adopts the Agenda as a Long-term Ambition. The Target will work to fulfil the Agenda for a year or so, but after that time, they may adopt a new Long-term Ambition or, if an Elf, develop an Obsession instead. » — HEPG 51 l.61

> « **Lasting Priority:** The Target adopts the Agenda wholeheartedly. It becomes a Motivation or an Obsession. This could persist indefinitely as long as circumstances allow. » — HEPG 51 l.63

> « **Minor Challenge:** A Minor Challenge is one that is easy to resolve. Either it involves a small shift in thinking on behalf of the Target, clear and achievable goals, or an obvious chain of command. » — HEPG 51 l.69

> « **Moderate Challenge:** A Moderate Challenge involves a degree of complexity and ambiguity. Maybe the Agenda has several moving parts or rules of protocol that oblige the Intriguer to tread carefully around the Target. » — HEPG 51 l.73

> « **Major Challenge:** These are ambitious, subtle, and complicated plots that are only likely to succeed if time and care are invested in them. » — HEPG 51 l.77

> « **Bribery:** Bribery is considered an unsophisticated tool of intrigue as those who adopt a new position for gain are more interested in the benefit than the position. On the other hand, Targets do not like to admit to venality, so they may back their position with sincerity even if it was initially adopted for profit. » — HEPG 51 l.85

> « **Intimidate:** Intimidation usually involves a direct threat of force to inspire fear in people. In the context of intrigue it is an ineffective tool, but can be used to imply that dire consequences may occur if an Agenda is ignored. When using Intimidate to further an Intrigue, base it on Fellowship rather than Strength. » — HEPG 51 l.93

> « The GM should consider what approaches are likely to impress the Target. Charm is a fairly safe approach in most circumstances. Other approaches may fail to impress a Target or even annoy them. The GM should feel free to impose penalties on any Persuasion Test unless the Intriguer has researched their target, made appropriate preparations, or defaulted to employing Charm. » — HEPG 51 l.99

> « Targets can have vulnerabilities that make them more susceptible to a particular Tactic. The Intriguer may outrank the Target, possess knowledge that the Target is susceptible to a certain Tactic, or have information with which the Target could be blackmailed. Leverage may be so massive that it would compromise the Target to the extent that they would agree immediately to adopt the Agenda, but because Intrigues are carried out under the assumption of plausible deniability, it would not do for an Intriguer to admit they know about a form of Leverage. This would blow their cover. But if they know about and can choose a tactic to suit, then the GM may provide additional SL to the Persuasion Test. » — HEPG 51 l.103

| 01 to 03 | Bribery | Target owes debts | +1 SL | HEPG 51 l.111 |
|---|---|---|---|---|
| 04 to 10 | Charm | Target seeking to prove themself open and friendly | +1 SL | HEPG 51 l.112 |
| 11 to 12 | Entertain (Acting or Storytelling) | Target enjoys spotting allegories in works of fiction | +1 SL | HEPG 51 l.113 |
| 13 to 17 | Gossip | Target likes to speak rather than listen | +1 SL | HEPG 51 l.114 |
| 18 to 20 | Intimidate | Target unsure of how to handle conflict | +1 SL | HEPG 51 l.115 |
| 21 to 24 | Leadership | Target eager to support the efforts of leaders | +1 SL | HEPG 51 l.116 |
| 25 to 27 | Bribery | Target is facing reduced circumstances | +1 SL | HEPG 51 l.117 |
| 28 to 34 | Charm | Target is open to flattery | +1 SL | HEPG 51 l.118 |
| 35 to 36 | Entertain (Acting or Storytelling) | Target looking for distraction | +1 SL | HEPG 51 l.119 |
| 37 to 41 | Gossip | Target seeks to keep abreast of the latest fashions | +1 SL | HEPG 51 l.120 |
| 41 to 43 | Intimidate | Target is physically cowardly | +1 SL | HEPG 51 l.121 |
| 44 to 47 | Leadership | Target looking for inspiration | +1 SL | HEPG 51 l.122 |
| 48 to 50 | Bribery | Target seeking to back a venture | +2 SL | HEPG 51 l.123 |
| 51 to 57 | Charm | Target looking for a friend | +2 SL | HEPG 51 l.124 |
| 58 to 59 | Entertain (Acting or Storytelling) | Target is open to novel experiences | +2 SL | HEPG 51 l.125 |
| 60 to 64 | Gossip | Target seeks the approval of others or to find out if others disapprove of them | +2 SL | HEPG 51 l.126 |
| 65 to 67 | Intimidate | Target hiding shameful secrets | +2 SL | HEPG 51 l.127 |
| 68 to 71 | Leadership | Target looking for someone to emulate | +2 SL | HEPG 51 l.128 |
| 72 to 74 | Bribery | Target is greedy for wealth | +3 SL | HEPG 51 l.129 |
| 75 to 81 | Charm | Target wishes to be reassured that they are desirable | +3 SL | HEPG 51 l.130 |
| 82 to 83 | Entertain (Acting or Storytelling) | Target seeking to prove themself cultured and open-minded | +3 SL | HEPG 51 l.131 |
| 84 to 88 | Gossip | Target enjoys gossip for its own sake | +3 SL | HEPG 51 l.132 |
| 89 to 91 | Intimidate | Target in fear for friends or family | +3 SL | HEPG 51 l.133 |
| 92 to 96 | Leadership | Target lost in life with no calling of their own | +3 SL | HEPG 51 l.134 |
| 97 to 00 | Charm | Target is as vain as Atharti | +4 SL | HEPG 51 l.135 |

> « If a Character spends some time observing a Target before making a Persuasion Test, they can make a **Hard (–20) Combined Intuition/Perception** Test or a **Difficult (-10) Gossip** Test to figure out what Leverage might work against the Target. » — HEPG 51 l.137

> « There is a small chance that when Leverage is brought to bear on a Target that they behave in an unexpected manner. A Target who is confident that they can attract admirers and is, indeed, a little tired of suitors may be harder to Charm, one who is aggressive and seeks conflict may be harder to Intimidate, and so on. » — HEPG 51 l.141

> « The GM may choose or randomly generate certain types of Leverage that the Target is irritated by or bored by rather than vulnerable to. In this case the associated tactic grants negative SL to Persuasion Tests rather than positive SL. » — HEPG 51 l.143

> « There may also be a small chance that a Target is in the wrong sort of mood at the time of the Persuasion Test and that Leverage that might normally arouse their interest instead arouses their ire. In this case a +1 SL would become a -1 SL even if the Target would normally respond well to the Leverage. *There is a 5% chance that something causes Helborg to react badly to this ploy. Perhaps he has recently heard that Mentheus' tactics led to his death and is currently pondering over whether this historical Elf general was a rash fool. If Daendra decides to employ the Tactic, she runs the risk that it might impose a -1 SL penalty despite her keen intuitions.* » — HEPG 51 l.149

| +6 or more | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. No unexpected reaction. | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. No unexpected reaction. | HEPG 51 l.155 |
|---|---|---|---|
| +4 to +5 | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. 5% chance of unexpected reaction. | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. 5% chance of unexpected reaction. | HEPG 51 l.156 |
| +2 to +3 | Intriguer gets a good idea of what Leverage Factors apply. 10% chance of unexpected reaction. | Intriguer gets a good idea of what Leverage Factors apply. 10% chance of unexpected reaction. | HEPG 51 l.157 |
| +0 to +1 | Intriguer gets a hint of what Leverage Factors apply. 15% chance of unexpected reaction. | Intriguer gets a hint of what Leverage Factors apply. 15% chance of unexpected reaction. | HEPG 51 l.158 |
| -0 to -3 | No effect. | No effect. | HEPG 51 l.159 |
| -4 or less | Target guesses that Intriguer is trying to manipulate them — the Intrigue ends in failure. | Target hears that Intriguer is trying to manipulate them — the Intrigue ends in failure. | HEPG 51 l.160 |

> « A Social Arena is a place or situation in which it might be easier or harder to pursue Intrigue or within which a particular Tactic may be more or less effective. During a religious ceremony or in the public areas of a government building, a Target may feel pressure to behave with conspicuous honour or ensure that they do not misspeak. » — HEPG 51 l.164

> « **Example:** *Daendra Stillwater knows that should she wish to suggest that the Empire do more to confront the forces of Chaos, she might do so in the weeks leading up to Geheimnisnacht, when Humans most fear Daemons and witches. She also knows that were she to voice criticism of the crude politicking of Dwarf ambassadors at court, it might be best to avoid doing so during midsummer or on a Festag, when the Humans commemorate Sigmar, whose alliance with the Dwarfs they so regrettably revere. She would certainly avoid broaching such opinions within the halls of Altdorf 's Grand Cathedral, where Sigmar is worshipped with great zeal.* » — HEPG 51 l.166

> « Suggesting to Humans of the Empire that they do more to defy Chaos in the days before Geheimnisnacht: +1 SL. Suggesting to the Humans of the Empire that they rethink their ties with the Dwarfs on a Holy Day of Sigmar: -1 SL. Doing so within the Grand Cathedral of Sigmar: -2 SL. » — HEPG 51 l.168

> « An Intrigue can be developed during a period of downtime using an *Intrigue* Endeavour. This is worked out exactly as it would be in the course of normal game time. The Intriguer may decide on targets and Agendas as normal. When it comes to Leverage, the GM may decide that the opportunity to make Intuition Tests is not provided unless a particular social event is occurring during the period of downtime at which the Intriguer would have time to assess the Target. The GM may decide that no Social Arenas apply in the case of an *Intrigue* Endeavour unless it is predictable that a Target will attend certain places or honour certain celebrations. For example, if the Target is a well-respected priest of Asuryan who resides in Lothern, it is reasonable to assume they can be encountered at Lothern's shrine of Asuryan during a downtime period. Persuasion Tests and Complications occur as normal. » — HEPG 51 l.172

> « A Persuasion Test can made under four different circumstances: » — HEPG 51 l.180

> « As part of the *Intrigue* Endeavour » — HEPG 51 l.182

> « As a result of certain Events » — HEPG 51 l.183

> « During normal game time, if the GM feels that the Intriguer Character has had adequate opportunity to advance their Intrigue given the circumstances (this may be the case if the Intriguer is an NPC, or if a player carrying out an Intrigue acts in such a way to advance it without announcing that they are doing so) » — HEPG 51 l.184

> « During a game, if a player controls an Intriguer Character and announces that they are trying to actively influence an available Target » — HEPG 51 l.185

> « Normally, only one Persuasion Test can be made during a 48-hour period, as Targets do not make their mind up regarding an Intrigue without thinking it over and coming to their own decisions. During important social events or tumultuous times, the GM may decide that Persuasion Tests can be made more regularly. » — HEPG 51 l.187

> « If a Persuasion Test is carried out in normal game time, it would be best for the GM to wait until the end of a given event or encounter in which the Intriguer is interacting with the Target, so that all their speech and action can be considered before taking the Test. » — HEPG 51 l.191

> « When the GM finds it appropriate the Intriguer should take the Test, modified by any Leverage, Social Arenas, or other factors the GM thinks appropriate to apply. » — HEPG 51 l.193

> « Targets may be manipulated, but they are not necessarily stupid or whimsical. A Target only adopts an Agenda if it is congruent with their personality. A High Elf prince who is generally opposed to the Dark Elves in principle may back a significant new war effort against Naggaroth. However, were that prince to be privately sympathetic with Malerion's cause, he might well pay lip service to such a war effort but would never adopt it, no matter how clever an Intriguer may be. » — HEPG 51 l.195

| +6 or more | The Target adopts the Agenda as a Lasting Priority. | The Target adopts the Agenda as a Fleeting Interest. From now on the Intrigue is treated as a Minor Challenge. | Target is sympathetic to the Agenda, and voices support for it when others mention it, but does not adopt it. From now on, the Intrigue is treated as a Moderate Challenge. | HEPG 51 l.201 |
|---|---|---|---|---|
| +4 to +5 | The Target adopts the Agenda as a Solid Commitment. | The Target is sympathetic to the Agenda, and voices support for it, when others mention it but does not adopt it. From now on, the Intrigue is treated as a Minor Challenge. | From now on the Intrigue is treated as a Moderate Challenge. | HEPG 51 l.202 |
| +2 to +3 | The Target adopts the Agenda as a Fleeting Interest. | From now on, the Intrigue is treated as a Minor Challenge. | From now on, the Intrigue is treated as a Moderate Challenge. | HEPG 51 l.203 |
| +0 to +1 | The Target is sympathetic to the Agenda, and voices support for it when others mention it but does not adopt it. | From now on, the Intrigue is treated as a Minor Challenge. | The Target considers the issue without coming to a conclusion. Future Persuasion Tests benefit from +1 SL. | HEPG 51 l.204 |
| -0 to -1 | The Target is unaffected. | The Target is unaffected. | The Target is unaffected. | HEPG 51 l.205 |
| -2 to -3 | From now on, the Intrigue becomes a Moderate Challenge. | From now on, the Intrigue becomes a Major Challenge. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | HEPG 51 l.206 |
| -4 to -5 | From now on, the Intrigue becomes a Major Challenge. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | HEPG 51 l.207 |
| -6 or less | The Target realises that the Intriguer is trying to manipulate them, and to what end. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | HEPG 51 l.208 |

> « Of course, given that the Intriguer is trying to make their part in the process plausibly deniable, they will not be able to tell right away if Target has adopted their Agenda or to what degree. If the Intriguer wishes to know in the moment whether their efforts are successful they may observe the target's reactions, but this does run the risk of arousing the Target's suspicions. This is worked out through an **Opposed Intuition** Test. » — HEPG 51 l.210

| SL | Result | HEPG 51 l.214 |
|---|---|---|
| +4 or more | Intriguer can intuit how the Target feels about the Agenda, how wholeheartedly they have adopted it, and whether the Intrigue can be concluded. | HEPG 51 l.216 |
| +0 to +3 | Intriguer can intuit whether or not the Target is feeling well-disposed towards the Agenda. | HEPG 51 l.217 |
| -0 to -3 | Intriguer intuits nothing. | HEPG 51 l.218 |
| -4 or less | Intriguer intuits nothing and the Target can intuit that they are up to something. | HEPG 51 l.219 |

> « If the Target comes to adopt the Agenda, then their behaviour over the coming weeks will change as they pursue the Agenda with whatever urgency and resources they are willing to devote to it. » — HEPG 52 l.7

> « If the Target is aware that the Intriguer is trying to manipulate them, it is up to them how to respond. » — HEPG 52 l.9

> « In diplomatic circles, few take attempts to manipulate them personally unless embarrassing or harmful forms of Leverage were involved. In such cases, the Target will likely view the Intriguer as an enemy and seek to see them punished. Otherwise, the worst that is likely to happen to an Intriguer is that they gain a bad reputation for being a clumsy player of foolish games. » — HEPG 52 l.11

> « If the Intriguer is a Courtier, or acting as an envoy or ambassador, they will likely find that their reputation suffers, and they may struggle to find continued employment. A Courtier known to have engaged in Intrigues at court or with members of the nobility as a Target may no longer make *Income* Endeavours until they have regained the respect of their peers. » — HEPG 52 l.13

> « It may suit the Target to pretend not to know they are being manipulated, hoping to learn more about the Intriguer's own motives before taking action. They may even overlook the actions of the Intriguer if they have reason to sympathise with the Agenda. In such cases the Intrigue carries on as if it were developing rather than concluded, though the Target is likely to devote efforts into discovering what the Intriguer is up to. » — HEPG 52 l.15

> « If the Intriguer wishes to continue the Intrigue, unforeseen complications may arise. These are determined by the GM after the Persuasion Test is resolved, and the GM can decide if the Intriguer is aware of complications. If they are ignorant of important changes in circumstance and merely adopt the same tactic again, the Difficulty of the Persuasion Test should increase. » — HEPG 52 l.19

| 01–19 | **No Complication.** The Intrigue may continue with no extra consideration. | HEPG 52 l.25 |
|---|---|---|
| 20–24 | **Unexpected Benefactor**. An NPC realises that the Target needs money, and they are willing to provide wealth in return for favours. They will regard the Intriguer as a rival if the Intriguer tries to bribe the Target. | HEPG 52 l.26 |
| 25–30 | **Blackmail.** If the Intriguer has engaged in any activity that might compromise their own reputation in the course of their Intrigue, and if a bystander has been in a position to spot this, the Intriguer receives word that they will be exposed unless they pay money. | HEPG 52 l.27 |
| 31–34 | **Compromised Intriguer.** Gossip among people adjacent to the Target means that the Intriguer risks ruining everything if they continue their schemes. Either a new Character takes up the role of Intriguer, or future Persuasion Tests suffer from -3 SL. | HEPG 52 l.28 |
| 35–39 | **Developing Insecurity.** The Target develops a new form of Leverage that might be exploited in future if the Intriguer learns about it. Choose a pertinent result or roll randomly on the **Common Forms of Leverage Table**. | HEPG 52 l.29 |
| 40–45 | **Improvement in Fortune**. The Target is able to mitigate financial difficulties that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Bribery*-based Leverage provides no bonus. | HEPG 52 l.30 |
| 46–50 | **Source of Funds.** If the Intriguer used the *Bribery* Skill for their Persuasion Test, they come to be regarded by the Target as someone who trades money for favours. It may be that the Intriguer is bothered by the Target or those close to them, who believe they are willing to pay for information in a general sense. | HEPG 52 l.31 |
| 51–54 | **Jealous Rival.** Whilst the Intriguer plots, one of the Target's friends or advisors feels that the Intriguer is replacing them in the Target's affections. They have become an enemy of this Intriguer and seek their downfall. | HEPG 52 l.32 |
| 55–59 | **Tired of the Scene.** The Target eschews the social needs that may have led to the Intriguer exercising Leverage. In future, trying to use *Charm*-based Leverage provides no bonus. | HEPG 52 l.33 |
| 60–65 | **My New Best Friend.** Any schmoozing performed by the Intriguer has worked a little too well. Now the Target considers them great company and misses them when they are not around. The Intriguers may find that the Target regularly seeks their companionship and asks after them if they are absent from future events. | HEPG 52 l.34 |
| 66–70 | **Need to Focus.** The Target no longer indulges the distractions that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Entertain*-based Leverage provides no bonus. | HEPG 52 l.35 |
| 71–76 | **Master of Revels.** If the Intriguer used the *Entertain* Skill for their Persuasion Test they, gain a reputation as someone who recounts funny stories, or stages entertainments. They may find that they are approached by NPCs under the assumption that they are a source of entertainment. | HEPG 52 l.36 |
| 77–80 | **Ignore the Wagging Tongues.** The Target no longer seeks the sensations that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Gossip*-based Leverage provides no bonus. | HEPG 52 l.37 |
| 81–86 | **No Need for a Hero.** The Target grows out of the dependence that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Leadership*-based Leverage provides no bonus. | HEPG 52 l.38 |
| 87–92 | **Growing a Spine.** The Target girds themselves against the fears that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Intimidate*-based Leverage provides no bonus . | HEPG 52 l.39 |
| 93–97 | **Counter-intrigue.** Another Intriguer is on the scene, and is trying to bring the Target to their own point of view. Choose a suitable NPC with ambitions of their own who then goes on to make their own Persuasion Test against the Intriguer. | HEPG 52 l.40 |
| 98–00 | **Determined Counter-intrigue.** Another Intriguer is on the scene, and is trying to bring the Target to their own point of view. Choose a suitable NPC with ambitions of their own who then goes on to make their own Persuasion Test against the Intriguer. This Intriguer will make a further 1d10 Persausion Tests unless exposed or found out. They do this at a rate of one Test per week. | HEPG 52 l.41 |

---

## Un lieu et son Statut — GMB 33

**Source :** GMB 33 l.21-45

### Règle

#### Entrer là où l'on ne veut pas de toi › Le Statut d'un lieu

**Pour une scène particulière, le MJ donne un Échelon à un lieu** : taverne de dockers, palais, loge de guilde. Les PNJ qui sont de cet Échelon réagissent à ceux qui n'en sont pas. (GMB 33 l.21, GMB 33 l.23)

| Lieu | Toi : Bronze | Toi : Argent | Toi : Or |
|---|---|---|---|
| **Bronze** | – | Préjugé | Animosité |
| **Argent** | Préjugé | – | Préjugé |
| **Or** | Animosité | Préjugé | – |

(GMB 33 l.41-45)

- **Un lieu réservé à un groupe**, comme les criminels, les lettrés ou les nobles : sans le *Savoir-vivre* de ce groupe, tu comptes comme un Échelon plus loin. (GMB 33 l.23, GMB 33 l.25)
- **À trois Échelons d'écart**, c'est de la Haine. (GMB 33 l.25)
- **On n'attaque guère en public** quelqu'un d'un Échelon plus haut. Dehors, dans la ruelle, c'est autre chose. (GMB 33 l.37)
- **Te faire accepter** dans un lieu précis est possible, mais rare. Et les gens de ton propre Échelon peuvent mal le prendre. (GMB 33 l.35)

### Preuves

> « Whilst upper class types might *think* they rule the Old World, the realities of the Empire**'**s cities and towns is far different. It**'**s certainly true that a Brass Status individual would have a hard time getting into a palace, a Gold Status patron might find themselves uncomfortable in a seedy docker**'**s pub. » — GMB 33 l.21

> « In this way, places and situations can have a Status as well, and even have an Etiquette Social Group attached to them (**WFRP**, page 137), though these are only reserved for special scenes. When present, any NPCs who match the location**'**s Status count as being subject to a Psychology (**WFRP**, page 190) against non-members. » — GMB 33 l.23

> « If the space includes an Etiquette that the Character lacks, count their Status as one step removed, in either direction, for the purposes of the above. If this would make a Status three steps removed (e.g. a Gold Status Character moving into a Brass Status space with the Criminal Etiquette), then the occupants of that space gain Hatred instead. » — GMB 33 l.25

> « Changing Status and Standing in the Old World is more difficult than merely finding a new job. To reflect this, you might have achieving new Status and Standing be a gradual process, counting a Career**'**s stated Status and Standing as its upper limit, rather than its new default. » — GMB 33 l.31

> « When a Character changes Careers, the Status and Standing of their new Career is their upper limit, rather than their new default, with their current Status and Standing remaining where it was. Characters must act according to the rules laid out in **Keeping Up Appearances** on page 51 of **Warhammer Fantasy Roleplay** to raise their Status to its new maximum. » — GMB 33 l.33

> « Characters who comport themselves well, and strive to fit into the new crowd, may eventually develop a reputation with a specific space, and forgo these penalties, but this is rare and unlikely. Additionally, if members of the Character**'**s Status discover these transgressions, there may be negative effects within one**'**s own community. » — GMB 33 l.35

> « Also note that people of lower Status are unlikely to publicly attack people of higher Status, as this brings with it a lot of dangerous complications. So whilst a Gold Status Character moving into a Brass Status space with the Criminal Etiquette might find themselves getting murderous glances, they**'**re unlikely to get hurt when eyes are on them**…** however, as soon as they step outside into the alley, things might be very different, indeed. » — GMB 33 l.37

Visitor's Status : `GMB 33 l.39`.

| Location's Status | Brass | Silver | Gold | GMB 33 l.41 |
|---|---|---|---|---|
| Brass | - | Prejudice | Animosity | GMB 33 l.43 |
| Silver | Prejudice | - | Prejudice | GMB 33 l.44 |
| Gold | Animosity | Prejudice | - | GMB 33 l.45 |
