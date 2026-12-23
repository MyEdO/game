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
| *Receleur* | Argent 2 | Vendre ce que tu as volé, mieux s'il te fait confiance. Il commande parfois un vol |
| *Faussaire* | Argent 1 | Faire un faux. Plus c'est rare, long ou surveillé, plus c'est cher |
| *Entremetteur* | Bronze 3 | Vendre des informations : à l'unité, contre une part ou au mois |
| *Racketteur* | Bronze 5 | Faire peur, sans se battre si possible |
| *Tenancier de planque* | Argent 2 | Te cacher, toi et tes biens. Il connaît des passeurs |
| *Charlatan* | Bronze 5 | Une fausse identité : tenue, papiers et leçons |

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

Renvois : *moderate source of corruption* (DSLF 053 l.21), [Exposition Modérée](corruption.md#exposition-modérée-02-pc-selon-dr) ; *Itching Pox* (DSLF 053 l.20), que son nom rapproche de la Vérole Urticante (LDB 20 l.115-128), [Maladies](maladies.md) ; *critical injury* (DSLF 053 l.29), [Blessures Critiques](traumatisme.md#2-blessures-critiques--déclenchement-et-overflow) ; *in gaol* (DSLF 053 l.25), [Condamnés](justice.md#condamnés--protecteurs-et-temps-de-peine-convicted-characters).

*Out of Sight…* ne joue que si le Personnage n'a pas vu son Contact depuis la dernière consultation (DSLF 053 l.24). La table déplace les deux colonnes de qualité : service -1 (*Complacency*, DSLF 053 l.16), service +1 (*On a Learning Curve*, DSLF 053 l.26), relation -1 (DSLF 053 l.24).

Points laissés ouverts : le résultat *Complacency* d'un Contact déjà *Dreadful* ; le montant demandé par *Hard Times* (DSLF 053 l.19) ; les suites d'une rencontre remarquée (*33% chance*, DSLF 053 l.22).

**Implémente :** [État calculé](../implemente.generated.md#4econtactsevolution-du-contact-keeping-contact)

---

## Contacts en exemple (Example Contacts)

**Source :** DSLF 051 l.3-51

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
- **Black Market** (DSLF 040 l.7-11) : Activité ouverte à tout Personnage (DSLF 040 l.5), où *their contacts* trouvent l'objet.

> « For this Endeavour, a Character may make a **Challenging (+0) Haggle** Test to let it be known they are looking for an item and are willing to pay. On a success, their contacts find the item for them with its price increased by twice its usual value. Alternatively, Fences and Bawds may use this Endeavour to sell illicit items, making a **Challenging (+0) Haggle** Test to sell something for half the item's standard value. This is increased by 10% for every additional 2 SL. » — DSLF 040 l.11

*Its price increased by twice its usual value* se lit double ou triple du prix ; le texte ne tranche pas. Il ne demande pas de Contact établi, et n'emploie pas la qualité du service.

- **Carrière Forger** : le niveau Counterfeiter a un *Charlatan Contact* parmi ses possessions (DSLF 041 l.51-57), le texte n'en donne pas la qualité.

Les autres Activités de la section *Criminal Endeavours* (Gambling Den, Plant Identities, Whisper Campaign, DSLF 040 l.13-37) et le reste de la Carrière Forger (DSLF 041) ne traitent pas des Contacts et ne sont pas couverts ici.

**Implémente :** [État calculé](../implemente.generated.md#4econtactsavantages-de-gang-et-autres-emplois-des-contacts)
