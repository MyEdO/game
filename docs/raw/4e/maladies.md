# Atlas RAW — Maladies & Infections

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite sa source `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : voir [`sources.md`](../sources.md).
>
> Scope : possède Maladies/Infections. Renvoie à `competences.md § Guérison` pour les soins.
> **ZÉRO invention** — tout ce qui n'est pas citable est marqué « RAW tronqué » ou absent.
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Cycle de vie d'une maladie](#cycle-de-vie-dune-maladie)
- [Utiliser les maladies (règle de table)](#utiliser-les-maladies-règle-de-table)
- [Litanie de la Pestilence — 9 maladies LDB](#litanie-de-la-pestilence--9-maladies-ldb)
- [Symptômes — 12 kinds LDB 20](#symptômes--12-kinds-ldb-20)
- [Créer une maladie (Remuer le Chaudron de Nurgle)](#créer-une-maladie-remuer-le-chaudron-de-nurgle)
- [Traits de créature liés aux maladies](#traits-de-créature-liés-aux-maladies)
- [Suppléments — EDO : Fièvre Cérébrale Pourpre + 2 symptômes + Contagieux](#suppléments--edo--fièvre-cérébrale-pourpre--2-symptômes--contagieux)
- [Suppléments — EDOC : maladies de l'exposition en voyage (Rhume commun, Pneumonie)](#suppléments--edoc--maladies-de-lexposition-en-voyage-rhume-commun-pneumonie)
- [Maladies et parasites aquatiques — MSRC 53-56](#maladies-et-parasites-aquatiques--msrc-53-56)
- [Pourriture de Nurgle — LRCC 65](#pourriture-de-nurgle--lrcc-65)
- [Vérole des goules — AU3 26](#vérole-des-goules--au3-26)
- [Maladies propres à un lieu — MCLB 44, LRCC 17, DSLF 113](#maladies-propres-à-un-lieu--mclb-44-lrcc-17-dslf-113)
- [Maladies de la Lustrie — Lustria 79](#maladies-de-la-lustrie--lustria-79)
- [Symptômes de la Lustrie — Lustria 79](#symptômes-de-la-lustrie--lustria-79)
- [Herbes de l'Empire — MSRC 06-10](#herbes-de-lempire--msrc-06-10)
- [Herbes qui empoisonnent — MSRC 06-10](#herbes-qui-empoisonnent--msrc-06-10)
- [Guérison et soins (renvoi)](#guérison-et-soins-renvoi)
- [Règle optionnelle « maladie-mode »](#règle-optionnelle--maladie-mode-)
- [Voir aussi](#voir-aussi)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- Maladies à bord — contagion et tonneaux contaminés (MDG)
- Mal de mer (maladie MDG)
- Scorbut (maladie de privation MDG)
- Provisions et privations en mer — eau, rations, faim (MDG)

---

## Cycle de vie d'une maladie

**Sources RAW** : `LDB 20 l.7-15`

### Règle

#### Tomber malade › Du contact à la guérison

1. **Tu t'exposes** : fais le Test écrit à « Contraction ». Réussi, tu n'as rien. (LDB 20 l.11)
2. **Raté : l'Incubation.** Tu ne sens encore rien. (LDB 20 l.12)
3. **Puis la Durée** : tu subis tous les Symptômes. (LDB 20 l.13, LDB 20 l.14)
4. **À la fin de la Durée**, tu es guéri. Si la maladie est *Persistante*, fais d'abord le Test de ce Symptôme. (LDB 20 l.13, LDB 20 l.194)

### Preuves

Chaque maladie est définie par les champs suivants :

| Champ | Description |
|---|---|
| **Nom** | Nom de la maladie |
| *Description* | Contexte narratif/lore |
| **Contraction** | Condition déclenchant un Test de Résistance ; l'échec déclenche l'incubation |
| **Incubation** | Durée (en jours ou heures) avant que les symptômes n'apparaissent |
| **Durée** | Durée des symptômes actifs si la maladie n'est pas traitée. À la fin, la maladie disparaît |
| **Symptômes** | Effets sur la victime pendant la phase active |
| **Effets permanents** | Conséquences durables après guérison (présents uniquement si applicable) |

**Flux :** Contraction → Test raté → Incubation (jours/heures, pas encore actif) → symptômes ACTIFS (Durée) → résolution (`persistant` : Test de fin ; sinon guérison naturelle).

**Incubation « instantanée »** : certaines maladies ont une incubation de 0 (développement depuis un autre symptôme, `LDB 20 l.27`). Par exemple Infection du Sang et la cascade Persistant → Infection du Sang.

---

## Utiliser les maladies (règle de table)

**Sources RAW** : `LDB 20 l.33-35`

> « Certains groupes apprécient les maladies, parce qu'elles apportent une touche sombre et sans concession à leurs aventures… À l'inverse, certains joueurs considèrent les maladies comme des nuisances à oublier rapidement. C'est à vous et à votre groupe de décider comment vous allez utiliser les maladies dans vos parties, mais gardez à l'esprit qu'elles peuvent être très dangereuses, et qu'il n'est jamais agréable d'avoir un PJ cloué au lit, pendant que les autres membres du groupe partent à l'aventure. **Utilisez-les avec parcimonie.** »

**Règle optionnelle implémentée** : le code expose un paramètre `maladie-mode` (voir § [Règle optionnelle « maladie-mode »](#règle-optionnelle--maladie-mode-)).

---

## Litanie de la Pestilence — 9 maladies LDB

**Sources RAW** : `LDB 20 l.19-123`

### Règle

#### Maladies › Blessure purulente

- **Contraction** : Test de Résistance Facile (+40), après un combat contre une créature *Infecté*. Elle peut aussi venir d'une *Infection mineure*. (LDB 20 l.25)
- **Incubation** : 1d10 jours, ou aucune si elle vient d'un autre Symptôme. (LDB 20 l.27)
- **Durée** : 1d10 jours. (LDB 20 l.29)
- **Symptômes** : *Fièvre*, *Persistant* (Intermédiaire), *Malaise*, *Blessé*. (LDB 20 l.31)

#### Maladies › Courante galopante

- **Contraction** : Test d'Endurance Facile (+40), après avoir avalé quelque chose d'infecté. (LDB 20 l.41, LDB 20 l.43)
- **Incubation** : 1d10 heures. (LDB 20 l.43)
- **Durée** : 1d10 jours. (LDB 20 l.43)
- **Symptômes** : *Intoxication alimentaire* (Modérée), *Malaise*, *Nausée*. (LDB 20 l.45)

#### Maladies › Fièvre du rongeur

- **Contraction** : Test de Résistance Accessible (+20), après avoir été blessé par un rongeur ou un skaven *Infecté*. Test de Résistance Facile (+40), si quelque chose d'infecté a touché ta bouche. (LDB 20 l.51)
- **Incubation** : 3d10 + 5 jours. (LDB 20 l.54)
- **Durée** : 3d10 + 10 jours. (LDB 20 l.54)
- **Symptômes** : *Blessé*, *Convulsions*, *Démangeaisons*, *Fièvre*, *Malaise*, *Persistant* (Accessible). (LDB 20 l.56)

#### Maladies › Flux sanglant

- **Contraction** : Test d'Endurance Facile (+40), après avoir avalé quelque chose d'infecté. (LDB 20 l.62, LDB 20 l.64)
- **Incubation** : 2d10 jours. (LDB 20 l.66)
- **Durée** : 1d10 jours. (LDB 20 l.66)
- **Symptômes** : *Fièvre*, *Intoxication alimentaire* (Grave), *Malaise*, *Nausée*, *Persistant* (Intermédiaire). (LDB 20 l.68)

#### Maladies › Infection du sang

- **Contraction** : elle suit une autre maladie, ou une Blessure critique. (LDB 20 l.74, LDB 20 l.76)
- **Incubation** : aucune. (LDB 20 l.76)
- **Durée** : 1d10 jours. (LDB 20 l.78)
- **Symptômes** : *Fièvre* (Grave), *Malaise*, *Toxine*. (LDB 20 l.80)

#### Maladies › Infection mineure

- **Contraction** : Test de Résistance Très Facile (+60), après un combat où tu as reçu une Blessure critique. (LDB 20 l.86) <!-- 4e et 5e -->
- **Incubation** : 1d10 jours. (LDB 20 l.88) <!-- 4e et 5e -->
- **Durée** : 1d10 jours. (LDB 20 l.88) <!-- 4e et 5e -->
- **Symptômes** : *Blessé*, *Malaise*, *Persistant* (Facile). (LDB 20 l.90) <!-- 4e et 5e -->

#### Maladies › Peste noire

- **Contraction** : Test de Résistance Accessible (+20), à chaque heure entamée dans la zone infectée, ou au contact de fluides infectés. (LDB 20 l.96)
- **Incubation** : 1d10 minutes. (LDB 20 l.98)
- **Durée** : 3d10 jours. (LDB 20 l.98)
- **Symptômes** : *Bubons*, *Fièvre*, *Gangrène*, *Malaise*, *Toxine*. (LDB 20 l.100)

#### Maladies › Vérole du Tanneur

- **Contraction** : Test de Résistance Facile (+40), après avoir touché un animal, une peau ou un cadavre infectés. (LDB 20 l.106)
- **Incubation** : 1d10 jours. (LDB 20 l.108)
- **Durée** : 5d10 jours. (LDB 20 l.108)
- **Symptômes** : *Démangeaisons*, *Persistant* (Intermédiaire). (LDB 20 l.110)

#### Maladies › Vérole urticante

- **Contraction** : Test de Résistance Accessible (+20), quand tu touches un malade, ou à chaque heure près de quelqu'un qui tousse. (LDB 20 l.117)
- **Incubation** : 1d10 jours. (LDB 20 l.119)
- **Durée** : 1d10 + 7 jours. (LDB 20 l.119)
- **Symptômes** : *Démangeaisons*, *Toux et éternuements*. (LDB 20 l.121)
- **Une seule fois** : qui l'a eue ne l'attrape plus. (LDB 20 l.123)

### Preuves

> « Voici quelques exemples des différentes infections, pestes et épidémies qui se développent aux quatre coins du Vieux Monde et sont présentées ici comme source d'inspiration pour inventer vos propres maladies. »

### Table récapitulative

| id (`maladies.json`) | Nom | Contraction (Test) | Incubation | Durée | Symptômes |
|---|---|---|---|---|---|
| `infection-mineure` | Infection Mineure | Résistance Très Facile (+60) après Blessure critique | 1d10 j | 1d10 j | blessé, malaise, persistant (Facile) |
| `blessure-purulente` | Blessure Purulente | Résistance Facile (+40) après combat vs créature Infecté ; ou développée depuis Infection Mineure | 1d10 j (ou instantanée) | 1d10 j | fièvre, persistant (Intermédiaire), malaise, blessé |
| `infection-du-sang` | Infection du Sang | Développement d'une autre maladie, ou après Blessure critique | Instantanée | 1d10 j | fièvre (Grave), malaise, toxine |
| `courante-galopante` | Courante Galopante | Endurance Facile (+40) après ingestion de matière infectée | 1d10 h | 1d10 j | intoxication alimentaire (Modérée), malaise, nausée |
| `fievre-du-rongeur` | Fièvre du Rongeur | Résistance Accessible (+20) après combat blessé par rongeur Infecté ; ou Résistance Facile (+40) si source infectée en contact bouche | 3d10+5 j | 3d10+10 j | blessé, convulsion, démangeaisons, fièvre, malaise, persistant (Accessible) |
| `flux-sanglant` | Flux Sanglant | Endurance Facile (+40) après ingestion de matière infectée | 2d10 j | 1d10 j | fièvre, intoxication alimentaire (Grave), malaise, nausée, persistant (Intermédiaire) |
| `peste-noire` | Peste Noire | Résistance Accessible (+20) par heure dans la zone infectée, ou contact fluides infectés | 1d10 min | 3d10 j | bubons, fièvre, gangrène, malaise, toxine (Modérée) |
| `verole-du-tanneur` | Vérole du Tanneur | Résistance Facile (+40) après contact avec animal/peau/cadavres infectés | 1d10 j | 5d10 j | démangeaisons, persistant (Intermédiaire) |
| `verole-urticante` | Vérole Urticante | Résistance Accessible (+20) au toucher d'une personne infectée, ou par toux/éternuement (1 Test/heure) | 1d10 j | 1d10+7 j | démangeaisons, toux et éternuements |

**Effet permanent — Vérole Urticante** (`LDB 20 l.123-125`) : « vous ne pouvez pas l'attraper une seconde fois, si vous l'avez déjà contractée dans le passé. »

---

### Fiches détaillées verbatim

#### Blessure Purulente (`LDB 20 l.22-32`)

> Les coupures infectées et les égratignures sont monnaie courante…

**Contraction :** sur un échec d'un Test de **Résistance Facile (+40)** après un combat vous ayant opposé à une créature avec le Trait Infecté. Vous pouvez également développer une infection à partir d'une *Infection Mineure*.

**Incubation :** 1d10 jours, ou instantanée si développée à partir d'autres symptômes.

**Durée :** 1d10 jours.

**Symptômes :** fièvre, persistante (Intermédiaire), malaise, blessé.

---

#### Courante Galopante (`LDB 20 l.38-45`)

**Contraction :** sur un échec d'un Test d'**Endurance Facile (+40)** après avoir ingurgité de la matière infectée.

**Incubation :** 1d10 heures.

**Durée :** 1d10 jours.

**Symptômes :** intoxication alimentaire (Modérée), malaise, nausée.

---

#### Fièvre du Rongeur (`LDB 20 l.47-56`)

**Contraction :** sur un échec d'un Test de **Résistance Accessible (+20)** après un combat où vous avez été blessé par des rongeurs (dont les skavens) possédant le Trait Infecté, ou sur un échec d'un Test de **Résistance Facile (+40)** après qu'une source infectée est entrée en contact avec votre bouche.

**Incubation :** 3d10+5 jours.

**Durée :** 3d10+10 jours.

**Symptômes :** blessé, convulsion, démangeaisons, fièvre, malaise, persistant (Accessible).

---

#### Flux Sanglant (`LDB 20 l.60-68`)

**Contraction :** sur un échec d'un Test d'**Endurance Facile (+40)** après avoir ingéré de la matière infectée.

**Incubation :** 2d10 jours.

**Durée :** 1d10 jours.

**Symptômes :** fièvre, intoxication alimentaire (Grave), malaise, nausée, persistant (Intermédiaire).

---

#### Infection du Sang (`LDB 20 l.71-78`)

**Contraction :** c'est le développement d'une autre maladie, ou cela intervient après une Blessure critique.

**Incubation :** instantanée.

**Durée :** 1d10 jours.

**Symptômes :** fièvre (Grave), malaise, toxine.

---

#### Infection Mineure (`LDB 20 l.82-87`)

**Contraction :** sur un échec d'un Test de **Résistance Très Facile (+60)** après un combat où vous avez subi une **Blessure critique**.

**Incubation :** 1d10 jours.

**Durée :** 1d10 jours.

**Symptômes :** blessé, malaise, persistant (Facile).

---

#### Peste Noire (`LDB 20 l.89-100`)

**Contraction :** effectuer un Test de **Résistance Accessible (+20)** pour chaque heure entamée passée dans la zone infectée, ou lorsque vous vous retrouvez en présence de fluides infectés.

**Incubation :** 1d10 minutes.

**Durée :** 3d10 jours.

**Symptômes :** bubons, fièvre, gangrène, malaise, toxine (Modérée).

---

#### Vérole du Tanneur (`LDB 20 l.103-108`)

**Contraction :** sur un échec d'un Test de **Résistance Facile (+40)** après être entré en contact avec un animal, de la peau, ou des cadavres infectés.

**Incubation :** 1d10 jours.

**Durée :** 5d10 jours.

**Symptômes :** démangeaisons, persistant (Intermédiaire).

---

#### Vérole Urticante (`LDB 20 l.112-123`)

**Contraction :** sur un échec d'un Test de **Résistance Accessible (+20)** lorsque vous touchez une personne infectée ou que vous échouez à ce même Test après qu'un patient contagieux a toussé ou éternué juste à côté de vous (effectuez un Test par heure).

**Incubation :** 1d10 jours.

**Durée :** 1d10+7 jours.

**Symptômes :** démangeaisons, toux et éternuements.

**Effets permanents :** vous ne pouvez pas l'attraper une seconde fois, si vous l'avez déjà contractée dans le passé.

---

## Symptômes — 12 kinds LDB 20

**Sources RAW** : `LDB 20 l.125-208`

### Règle

#### Se soigner › Remèdes du commerce

**Un remède acheté ne marche pas toujours.** « Marche » : tes chances sur 100 d'en acheter un vrai. (LDB 20 l.153, LDB 20 l.166)

| Symptôme | Marche | S'il marche |
|---|---|---|
| Convulsions, 1 CO la dose | 80 | Un degré de moins pendant un jour |
| Démangeaisons, 6 ou 7 sous la semaine | 90 | Test de Calme (+60) pour ne pas te gratter |
| Fièvre, de quelques sous à plusieurs pistoles | 10 | Test de Résistance (+0) : plus de Fièvre. Rien contre une Fièvre (Grave) |
| Intoxication alimentaire, de quelques sous à une petite bourse de pistoles | 10 | Rien pendant ton Bonus d'Endurance en heures |
| Malaise, jusqu'à une poignée de pistoles | 75 | Test de Résistance (+0) : ignoré pendant un jour |
| Nausée, 30 sous | 60 | Test de Résistance (+0) : ignorée pendant ton Bonus d'Endurance en heures |
| Persistant, rarement plus d'une pistole | 10 | Pas de Test à la fin. À prendre le bon jour, qu'un Test de Guérison révèle |

(LDB 20 l.153, LDB 20 l.159, LDB 20 l.166, LDB 20 l.178, LDB 20 l.184, LDB 20 l.190, LDB 20 l.196)

**Fabriquer le remède contre les Convulsions** : Métier (Apothicaire), et jusqu'à 10 pistoles d'ingrédients la dose, ou plus. (LDB 20 l.153)

**Contre la Toux et la Toxine**, rien ne marche. Les temples de Shallya donnent de la crème contre les Démangeaisons. (LDB 20 l.202, LDB 20 l.211, LDB 20 l.159)

#### Symptômes › Blessé (Infection)

- **Une de tes Blessures ne guérit pas**, pour chaque Symptôme *Blessé*. (LDB 20 l.139)
- **Chaque jour**, Test de Résistance Accessible (+20). Raté : *Blessure purulente*, si tu ne l'as pas déjà. (LDB 20 l.139)

**Soin** : un Test de Guérison réussi dans la journée évite ce Test. (LDB 20 l.141)

#### Symptômes › Bubons

- **−10 aux Tests physiques.** (LDB 20 l.145)
- **−10 aux Tests de Sociabilité**, s'ils se voient ou se sentent. (LDB 20 l.145)

**Soin** : un Test de Guérison avec le Talent *Chirurgie* les perce, et le malus disparaît. (LDB 20 l.147)

- **Raté** : *Blessure purulente*. (LDB 20 l.147)
- **Une fois percés** : réussis un Test de Résistance Complexe (−10), ou d'autres poussent. (LDB 20 l.147)

#### Symptômes › Convulsions

- **−10 aux Tests physiques.** (LDB 20 l.151)
- **Modéré** : −20 à la place. (LDB 20 l.151)
- **Grave** : on doit t'attacher, et tu ne peux plus rien faire. (LDB 20 l.151)

#### Symptômes › Démangeaisons

- **−10 aux Tests de Sociabilité.** (LDB 20 l.157)
- **Pour ne pas te gratter** : Test de Calme Accessible (+20). (LDB 20 l.157)

**Quand elles s'arrêtent**, Test de Calme Accessible (+20). Raté : une cicatrice pour toujours. Inverse les deux chiffres du lancer pour savoir où. À la Tête, perds 1 Point de Sociabilité. (LDB 20 l.157)

#### Symptômes › Fièvre

- **−10 aux Tests physiques et de Sociabilité.** (LDB 20 l.164)
- **Grave** : tu es aussi *Inconscient*. Un Point de Détermination te réveille quelques minutes. (LDB 20 l.164)

**Un Test de Guérison réussi** dit combien de temps elle durera. (LDB 20 l.166)

#### Symptômes › Gangrène

1. **Tire une Localisation.** Tête : le nez. Bras : les doigts. Jambe : le pied. Corps : tu y échappes. (LDB 20 l.170)
2. **Chaque jour**, Test de Résistance Accessible (+20). Raté, elle empire. (LDB 20 l.170)
3. **Plus d'échecs que ton Bonus d'Endurance** : la partie est perdue. Suis les règles d'Amputation. (LDB 20 l.170)

**Tant que tu l'as** : −10 aux Tests de Sociabilité, et les Symptômes *Blessé* et *Toxine*. *Toxine* reste, même guéri de la maladie, jusqu'à l'amputation. (LDB 20 l.170)

**Soin** : amputer. (LDB 20 l.172)

#### Symptômes › Intoxication alimentaire

**Quand le MJ le décide**, tu as ton Bonus d'Endurance en Rounds pour trouver un endroit où te soulager. (LDB 20 l.176)

- **Modérée** : deux fois par séance. (LDB 20 l.176)
- **Grave** : trois fois par séance, et tu perds 1 Blessure à chaque fois. (LDB 20 l.176)

#### Symptômes › Malaise

**Un État *Exténué***, que tu gardes jusqu'à la guérison. (LDB 20 l.182)

#### Symptômes › Nausée

**Tu rates un Test où tu te déplaces** : tu vomis, et gagnes un État *Sonné*. (LDB 20 l.188)

#### Symptômes › Persistant

**À la fin de la Durée**, Test de Résistance, de la Difficulté écrite entre parenthèses. (LDB 20 l.194) <!-- 4e et 5e -->

| Raté de | Ce qui arrive |
|---|---|
| 0 ou −1 DR | La maladie dure 1d10 jours de plus |
| −2 à −5 DR | *Blessure purulente* |
| −6 DR ou pire | *Infection du sang* |

(LDB 20 l.194) <!-- 4e et 5e -->

#### Symptômes › Toux et éternuements

**Qui reste près de toi** fait le Test pour ne pas attraper ta maladie, une fois par heure entamée. (LDB 20 l.200)

#### Symptômes › Toxine

**Chaque jour**, souvent en dormant, un Test de Résistance. Raté, tu meurs. (LDB 20 l.206, LDB 20 l.209)

- **Sans degré** : Très Facile (+60). (LDB 20 l.206)
- **Modéré** : Facile (+40). (LDB 20 l.209)
- **Grave** : Accessible (+20). (LDB 20 l.209)

### Preuves

> « Cette section explique la façon dont se manifestent chacun des symptômes des différentes infections. Servez-vous en pour inventer des maladies bien répugnantes. »

### Blessé (`LDB 20 l.138-141`)

Vous avez une blessure ou une plaie ouverte qui ne guérit pas correctement à cause d'une infection. Pour chaque symptôme Blessé dont vous souffrez, **vous ne pouvez pas guérir l'une de vos Blessures**, qui reste donc ouverte et vous fait souffrir. Chaque jour, réussissez un **Test de Résistance Accessible (+20)** ou subissez une *Blessure Purulente* si vous n'en avez pas déjà une.

**Traitement :** un Test de Guérison journalier réussi permet de s'assurer que la Blessure est propre et qu'il n'y a pas besoin d'effectuer de Test de Résistance pour voir si elle s'infecte.

---

### Bubons (`LDB 20 l.143-148`)

Vous êtes victime d'une inflammation des ganglions lymphatiques de l'aine, du cou ou des aisselles. **Pénalité de −10 à tous vos Tests Physiques ainsi qu'à tous vos Tests de Sociabilité** si ces bubons sont apparents (ou peuvent être sentis).

**Traitement :** un succès sur un **Test de Guérison pratiqué par Chirurgie** permet de percer les bubons et d'ôter ainsi la pénalité. Sur un échec, gagnez une *Blessure Purulente*. Si vos bubons sont percés, réussissez un **Test de Résistance Complexe (−10)** ou d'autres les remplaceront.

---

### Convulsions (`LDB 20 l.150-153`)

**Pénalité de −10 à tous les Tests Physiques** alors que votre corps convulse. Si le symptôme est indiqué **(Modéré)**, cette pénalité passe à **−20**. Si le symptôme est indiqué comme **(Grave)**, vous devez être attaché sous peine de risquer de vous blesser tout seul, ce qui vous laisse dans un état d'**incapacité totale**.

**Traitement :** certaines herbes rares et autres mélanges alchimiques permettent d'atténuer les symptômes pendant une journée, transformant Grave en Modéré et Modéré en convulsions normales. Ces mélanges peuvent être composés par quiconque dispose de la Compétence Métier (Apothicaire) et a accès aux ingrédients appropriés (jusqu'à 10 pistoles ou plus par dose). Authentique dans 80 % des cas ; peut être acheté pour une CO/dose chez les Apothicaires.

---

### Démangeaisons (`LDB 20 l.155-159`)

**Pénalité de −10 à tous les Tests de Sociabilité.** Pour vous retenir de gratter, réussissez un **Test de Calme Accessible (+20)**. Lorsque les démangeaisons s'arrêtent, effectuez un **Test de Calme Accessible (+20)** : sur un échec, intervertissez les deux chiffres du résultat → **cicatrice permanente à la Localisation correspondante**. Si la Localisation est la **Tête**, **perdez définitivement 1 Point de Sociabilité**.

**Traitement :** onguents ou huiles. Temples de Shallya : crème gratuite (dons bienvenus). Apothicaires/Herboristes : rarement plus de 6-7 sc/semaine, 90 % d'efficacité. L'utilisation de crème rend les Tests de Calme contre le grattage **Très Facile (+60)**.

---

### Fièvre (`LDB 20 l.165-167`)

**Pénalité de −10 à tous les Tests Physiques et de Sociabilité.** Si la fièvre est indiquée comme **(Grave)**, vous vous retrouvez dans un état de faiblesse totale : gagnez l'**État Inconscient** (la dépense de Points de Détermination peut vous ramener à la conscience pendant quelques minutes).

**Traitement :** nombreux remèdes, souvent inefficaces (seuls **10 %** sont authentiques). Un succès sur un Test de Guérison n'a d'autre effet que d'informer de combien de temps la fièvre persistera. Si le remède est efficace, il supprime les symptômes d'une *Fièvre* (mais **pas d'une Grave**) sur un succès d'un **Test de Résistance Intermédiaire (+0)**.

---

### Gangrène (`LDB 20 l.169-172`)

Effectuez un lancer de pourcentage pour déterminer une **Localisation** (voir Combat). Corps = la Gangrène ne s'est pas propagée. Tête = nez. Bras = doigts. Jambe = pied.

Chaque jour : **Test de Résistance Accessible (+20)**. Sur un succès, la Gangrène est contenue. Sur un échec, elle empire. **Si vous obtenez plus d'échecs que votre Bonus d'Endurance, la Localisation devient totalement inutilisable** → règles d'Amputation (voir Blessures critiques).

Tant que vous souffrez de la Gangrène : **−10 à tous vos Tests de Sociabilité**, symptôme **Blessé**, et **Toxine** (persistant même après guérison de la maladie, tant que le tissu n'est pas amputé).

**Traitement :** le seul traitement vraiment efficace consiste à **amputer** la partie gangrénée.

---

### Intoxication Alimentaire (`LDB 20 l.174-179`)

Le MJ peut décider, n'importe quand au cours de la partie, que vous devez vous isoler. Vous disposez d'un nombre de Rounds équivalent à votre **Bonus d'Endurance** pour trouver un endroit calme. Si l'*Intoxication alimentaire* est **(Modérée)**, le MJ peut vous demander de vous isoler **2 fois** par séance. Si elle est **(Grave)**, **3 fois**, et vous **perdrez une Blessure** à chaque fois.

**Traitement :** traitements efficaces rares (**10 %**). Si efficace, l'*Intoxication alimentaire* peut vous laisser en paix pendant un nombre d'heures équivalent à votre **Bonus d'Endurance**.

---

### Malaise (`LDB 20 l.181-184`)

Vous ne vous sentez pas bien du tout. **Gagnez un État Exténué** dont vous ne pourrez vous défaire qu'une fois votre maladie guérie.

**Traitement :** soignable par des remèdes, généralement efficaces (**75 %**). Si efficace, un **Test de Résistance Intermédiaire (+0)** réussi permet d'ignorer le symptôme durant une journée.

---

### Nausée (`LDB 20 l.187-190`)

Chaque fois que vous échouez à un Test qui implique un déplacement physique, votre nausée prend le dessus et vous vomissez. **Gagnez l'État Sonné** (conséquence des vomissements répétitifs ou de la déshydratation).

**Traitement :** remèdes nombreux et généralement efficaces (**60 %**), environ 30 sc. Si efficace, **Test de Résistance Intermédiaire (+0)** → ignorez les effets de la *Nausée* pendant un nombre d'heures égal à votre **Bonus d'Endurance**.

---

### Persistant (`LDB 20 l.193-196`)

Après que votre maladie est arrivée à la fin de sa Durée, effectuez un **Test de Résistance** (Difficulté indiquée entre parenthèses) :

| Résultat | Conséquence |
|---|---|
| Succès | Guérison |
| Échec Minime (0) | +1d10 jours à la Durée |
| Échec (−2) | Subissez une *Blessure Purulente* |
| Échec Stupéfiant (−6) | Développez *Infection du Sang* |

**Traitement :** légion mais souvent placebos (**10 % authentiques**). Si authentique, pas besoin de Test de Résistance s'il est ingurgité au bon moment (un Test de Guérison réussi détermine le jour exact).

---

### Toux et Éternuements (`LDB 20 l.199-202`)

Vous toussez et éternuez régulièrement, **propageant votre maladie**. Tout Personnage se trouvant dans votre environnement immédiat s'expose à la maladie et doit effectuer un **Test pour éviter la Contraction une fois par heure entamée** d'exposition.

**Dans le jeu**, le temps passé ensemble, en voyage, au repos ou à tout autre pas d'horloge, alimente la même exposition tant que le contact continue. Le groupe, ses bêtes, l'équipage du navire qui les porte et la réserve logée à sa scène partagent un lieu ; les autres membres de la réserve partagent celui de leur logement, ou de leur compagnie (`src/noyau/expositionAMaladie.ts`, #5315) ; une bête possédée est où se tient son maître, ou au lieu où il l'a déposée (`placesDesBetes`, `src/noyau/lieuDeLaReserve.ts`, #7726). Les occupants de chambres séparées interrompent ce contact, pour le groupe et pour la réserve vis-à-vis de lui ; les réservistes logés au même lieu y sont ensemble, chambres comprises. Deux porteurs de la même maladie présents en même temps ouvrent un seul Test par heure entamée pour chaque Personnage exposé. Une séparation effective clôt l'exposition. La reprise du contact ouvre une nouvelle heure. [Arbitrage du 19 novembre 2026](https://github.com/MyEdO/game/issues/4445#issuecomment-7012090924)

**Traitement :** **rien ne fonctionne**.

---

### Toxine (`LDB 20 l.205-209`)

Le RAW est COMPLET (le verbatim intégral vit dans `symptoms.json`, entrée `toxine` : échec du Test quotidien
= mort ; difficulté indexée sur la sévérité — Très Facile +60, Modéré → Facile +40, Grave → Accessible +20).
IMPLÉMENTÉ (#338) : le cycle est un nœud `test` du Flow — sa branche d'échec (`onTick.test.echec`) porte
`{ op: 'kill' }` (Point de Destin sauve, LDB 17 l.29-37, sinon `Combatant.dead`) ;
`onTick.difficultyBySeverity` indexe la difficulté du nœud sur la sévérité de l'instance
(lu par `symptomOnTick`, `src/engine/disease.ts`).

---

## Créer une maladie (Remuer le Chaudron de Nurgle)

**Sources RAW** : `LDB 20 l.130-135`

### Règle

#### Tomber malade › Inventer une maladie

1. **Comment on l'attrape**, et la Difficulté du Test. (LDB 20 l.133)
2. **Son Incubation et sa Durée.** (LDB 20 l.133, LDB 20 l.135)
3. **Quelques Symptômes**, pris dans la liste. (LDB 20 l.133)

**Exemple, la Toux du charançon** : au contact d'un malade, Test de Résistance Accessible (+20). Incubation 1d10 jours, Durée 1d10 jours. Toux et éternuements, Malaise. (LDB 20 l.135)

### Preuves

> « Nurgle, le dieu du Chaos, de la Maladie et du Désespoir, possède un chaudron bouillonnant installé dans le pire coin de son jardin pourrissant, et à l'intérieur duquel il concocte toutes les épidémies qui ont été, ou seront. »

Pour créer une maladie, définir :
1. **Contraction** — comment on la contracte (Test de Résistance + difficulté)
2. **Incubation** — durée avant l'apparition des symptômes
3. **Durée** — combien de temps durent les symptômes
4. **Symptômes** — piochés parmi les 12 (+ 2 EDO)

**Exemple LDB** : *Toux du charançon* — Résistance Accessible (+20) par contact, 1d10 j incubation, 1d10 j durée, symptômes : Toux et Éternuements + Malaise.

---

## Traits de créature liés aux maladies

**Sources RAW** : `LDB 85 p.340`

### Règle

#### Tomber malade › Après un combat

- **Tu as reçu une Blessure critique** : Test de Résistance Très Facile (+60), ou *Infection mineure*. (LDB 20 l.86)
- **Une créature *Infecté* t'a fait perdre des Blessures** : Test de Résistance Facile (+40), ou *Blessure purulente*. (LDB 85 l.187, LDB 20 l.25)
- **C'était un rongeur ou un skaven *Infecté*** : Test de Résistance Accessible (+20), ou *Fièvre du rongeur*. (LDB 20 l.51)
- **La créature a le Trait *Maladie*** : fais le Test de la maladie dite. (LDB 85 l.225)

**Soignée avec un pansement, un cataplasme ou des liquides stériles**, une blessure ne s'infecte pas. (LDB 09 l.260)

**Une créature *Contagieuse* te touche** : fais le Test de la maladie dite, 2 niveaux plus difficile. Raté, tu en souffres tout de suite, sans Incubation. (EDO 82 l.61)

### Preuves

### Infecté

> Un héros blessé par la créature porteuse est exposé à une infection. Après le combat : Test de **Résistance Facile (+40)** ou *Blessure Purulente*.

**Cas Rongeur Infecté** : un rongeur (dont skavens) avec Infecté qui blesse un héros → Tests de **Résistance Accessible (+20)** pour *Fièvre du Rongeur* (en plus du Test Blessure Purulente). Source : `LDB 20 l.51` (Fièvre du Rongeur § Contraction).

**Cas équipage collectif** : la fièvre du rongeur d'une infestation de bord tirée sur un marin se porte par l'équipage collectif du navire, qui fait le Test de Contraction de la maladie. Source : `MDG 79 l.65`, `MDG 79 l.69`.

**Qualité Infecté (arme)** : les munitions portant la qualité Infecté (Aux Armes — ferraille/débris souillés) exposent aussi à la Blessure Purulente.

### Maladie (Type)

La créature est porteuse de la maladie *Type*. Les héros blessés doivent tester leur Contraction selon la difficulté propre à cette maladie.

**Sources RAW** : `LDB 85 l.223-225`

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesmaladie-type)

---

## Suppléments — EDO : Fièvre Cérébrale Pourpre + 2 symptômes + Contagieux

**Sources RAW** : `EDO 80 l.21-23, EDO 81 l.3-68, EDO 82 l.3-54` (fichier `Source/Warhammer v4 - 1.0 L'ennemi dans l'Ombre/11 - APPENDICE 2 - Nouvelles regles.md`)

### Règle

#### Maladies › Fièvre cérébrale pourpre

- **Contraction** : Test d'Endurance Accessible (+20), à chaque heure où tu touches un malade. (EDO 81 l.13)
- **Incubation** : 1d10 heures. (EDO 81 l.15)
- **Durée** : 1d10 jours. (EDO 81 l.17)
- **Symptômes** : *Convulsions*, *Délire*, *Fièvre* (Grave), *Gonflement* (Visage et tête), *Persistant* (Difficile), *Toxine*. (EDO 81 l.19)

#### Symptômes › Délire

**Toutes les heures**, Test de Force Mentale Intermédiaire (+0). Raté, lance 1d10. (EDO 81 l.27)

| 1d10 | Ce qui arrive |
|---|---|
| 1–2 | **Lucide** : tous les États dus au Délire disparaissent |
| 3–5 | **Sommeil agité** : *Inconscient* 1 heure, *Exténué* 1d10 heures |
| 6–9 | **Confusion** : *Sonné* 1 heure |
| 10 | **Hallucinations** : pendant 1 heure, Test contre Terreur 3 toutes les 10 minutes. *Sonné* 1d10 heures |

(EDO 81 l.31, EDO 81 l.32, EDO 81 l.33, EDO 81 l.34)

**Remède** : comme la Fièvre, un sur dix est vrai. Avec un vrai, un Test de Guérison Intermédiaire (+0) chasse les hallucinations pendant 1d10 heures. (EDO 81 l.36)

**Fleur de lune ou lotus noir** : le malade dort mal jusqu'à la fin, bonne ou mauvaise. (EDO 81 l.38)

#### Symptômes › Gonflement

| Où | Ce que tu subis |
|---|---|
| Tête | Tu ne manges plus, tu bois à peine. Parler : 3 niveaux plus difficile |
| Bras | Comme amputé |
| Corps | Tout Test où tu bouges : 3 niveaux plus difficile |
| Jambe | Comme amputée |

(EDO 81 l.50, EDO 81 l.51, EDO 81 l.52, EDO 81 l.53)

**Pour le faire dégonfler**, un Test étendu de Guérison : (EDO 81 l.44)

| Soin | Difficulté | DR | Dégonfle |
|---|---|---|---|
| Bain glacé, 1 heure par Test | Difficile (−20) | 3 | 2d10 heures |
| Saignée, une demi-heure par Test | Impossible (−50) | 4 | 1d10 + Bonus d'Endurance heures |
| Cataplasme, 10 minutes par Test | Complexe (−10) | 5 | 2d10 + Bonus d'Endurance heures |

(EDO 81 l.44, EDO 81 l.46, EDO 81 l.68)

- **Bain** : le malade gagne un État *Exténué* par Test. (EDO 81 l.44)
- **Saignée** : il faut des outils de médecin. Le Test est plus facile d'un niveau par Blessure que le malade a perdue. (EDO 81 l.46, EDO 81 l.66)
- **Cataplasme** : un par Test. (EDO 81 l.68)

### Preuves

> « Cette section ajoute une nouvelle maladie et quelques symptômes supplémentaires pour faciliter vos créations personnelles. »

### Fièvre Cérébrale Pourpre (`EDO 81 l.3-12`)

> La fièvre cérébrale pourpre est une maladie redoutée. La tête gonfle jusqu'à atteindre une taille impressionnante et s'accompagne de fièvres et de délires. Le visage prend une couleur prune effrayante, les yeux sortent de leurs orbites et la langue gonfle jusqu'à ce que la bouche ne puisse plus la contenir. La mort survient généralement au bout d'une semaine.

**Contraction :** si vous échouez à un Test d'**Endurance Accessible (+20)** lors d'un contact physique avec un individu infecté (à raison de **1 Test par heure d'exposition**). **Dans le jeu**, le contact physique suit la cadence des [Poux](#poux--msr-53) (`contagionParContact`, #6326).

**Incubation :** 1d10 heures.

**Durée :** 1d10 jours.

**Symptômes :** Convulsions, Délire, Fièvre (Grave), Gonflement (Visage et tête), Persistant (Difficile), Toxine.

---

### Délire (`EDO 81 l.17-40`)

Faites un **Test de Force Mentale Intermédiaire (+0)** toutes les heures :

| 1d10 | Effet |
|---|---|
| 1-2 | **Épisode lucide** : période de calme reposant. Tous les États acquis à cause du délire sont supprimés. |
| 3-5 | **Sommeil agité** : vous vous tournez et retournez. Gagnez **1 État Inconscient** pendant l'heure suivante et **1 État Exténué** pendant les 1d10 heures suivantes. |
| 6-9 | **Confusion** : en proie à des visions étranges. Gagnez **1 État Sonné** pendant l'heure qui suit. |
| 10 | **Hallucinations** : visions terrifiantes — **Test contre Terreur 3** toutes les 10 minutes pendant l'heure suivante. Gagnez également **+1 État Sonné** pendant les 1d10 heures suivantes. |

**Traitement :** mêmes remèdes que la fièvre, 10 % authentiques. Avec le bon médicament, un **Test de Guérison Intermédiaire (+0)** réussi bannit les hallucinations pendant **1d10 heures**. Tranquillisants (fleur de lune, lotus noir) : sommeil agité jusqu'à rémission ou mort.

---

### Gonflement (Localisation) (`EDO 81 l.42-68, EDO 82 l.3-4`)

Une partie du corps gonfle jusqu'à plusieurs fois sa taille normale, virant au rouge ou au violacé, devenant presque inutilisable.

| Localisation | Effet |
|---|---|
| **Tête** | Manger impossible ; liquides sirotables en petites quantités. Tous les Tests nécessitant la parole sont **3 niveaux plus difficiles**. |
| **Bras** | Le bras et la main gonflent ; articulations immobilisées. Pour la durée du gonflement, le bras est considéré comme **amputé** (WFJDR p.180). |
| **Corps** | Tous les Tests impliquant un mouvement deviennent **3 niveaux plus difficiles**. |
| **Jambe** | La jambe gonfle de façon grotesque. Pour la durée du gonflement, la jambe est considérée comme **amputée** (WFJDR p.180). |

**Traitements :**

- **Bain d'eau glacée** : Test étendu de Guérison Difficile (−20), +3 DR, réduit le gonflement de 2d10 heures. Chaque Test dure 1 heure. Le patient gagne +1 Exténué par Test.
- **Saignées** : Test étendu de Guérison Impossible (−50), +4 DR, réduit de (1d10 + BE du patient) heures. Chaque Test dure ½ heure. *(La Difficulté est réduite d'1 niveau par Blessure subie avant le Test.)*
- **Cataplasmes** : Test étendu de Guérison Complexe (−10), +5 DR, 1 cataplasme/Test, réduit de (2d10 + BE) heures. Chaque Test dure 10 minutes.

---

### Trait Contagieux (Type) (`EDO 82 l.51-52`)

> La créature héberge la maladie indiquée, et elle peut la transmettre au toucher. Dans ce cas, la victime doit tester s'il y a Contraction, mais le **Test est de 2 niveaux plus difficile que la normale**. Si la maladie est contractée, son **incubation est changée en « Instantanée »**.

**Distinction vs Infecté** : Infecté → Blessure Purulente par défaut ; Contagieux → maladie nominée, difficulté aggravée, incubation instantanée.

---

## Suppléments — EDOC : maladies de l'exposition en voyage (Rhume commun, Pneumonie)

**Sources RAW** : `EDOC 052 l.41-75` (fichier `Source/Warhammer v4 - 1.0 L'ennemi dans l'Ombre Compagnon/08 - CHAPITRE 5 - Voyager.md`)

### Règle

#### Maladies › Rhume commun

- **Contraction** : Test de Résistance Intermédiaire (+0), quand tu prends froid, ou quand un malade tousse tout près. (EDOC 052 l.67)
- **En voyage, l'hiver ou au printemps** : si tu as souffert du froid pendant une étape, tu l'attrapes sans Test. Il se déclare à l'arrivée. (EDOC 052 l.45)
- **Incubation** : 20 + 4d10 heures. (EDOC 052 l.69)
- **Durée** : 1d10 jours, et 1d10 de plus si tu reprends la pluie ou la neige. (EDOC 052 l.71, EDOC 052 l.75)
- **Symptômes** : *Toux et éternuements*, *Malaise*. (EDOC 052 l.73)
- **Après 14 jours**, il devient une *Pneumonie*. (EDOC 052 l.75)

#### Maladies › Pneumonie

- **Contraction** : elle suit un *Rhume commun*. (EDOC 052 l.51, EDOC 052 l.75)
- **Incubation** : aucune. (EDOC 052 l.53)
- **Durée** : 3d10 jours. (EDOC 052 l.53)
- **Symptômes** : *Toux et éternuements*, *Fièvre*, *Malaise*. (EDOC 052 l.55)

**Chaque jour où tu fais un effort**, Test de Résistance Intermédiaire (+0). Raté : ta Fièvre devient Grave. (EDOC 052 l.57)

**Tant qu'elle est Grave**, le même Test chaque jour. Raté : tu gagnes aussi *Toxine*. (EDOC 052 l.57, EDOC 052 l.59, EDOC 052 l.61)

### Preuves

Deux maladies liées à l'option de voyage « Attraper Froid ». Elles forment une CHAÎNE : le rhume mue en
pneumonie, laquelle porte un Test de cycle QUOTIDIEN qui aggrave puis étend ses symptômes.

**Exposition** (`EDOC 052 l.43-45`) :

> « À la fin de chaque étape, tout Personnage exposé à la pluie ou à la neige sans un bon manteau et une tente, ou un autre abri, doit faire un Test d'**Exposition** (**WFJDR** page 181). Les Personnages exposés à une averse ou à un blizzard doivent faire le Test même s'ils ont à la fois un manteau et une tente, mais l'absence de l'un ou l'autre rend ce Test **Complexe (-10)**, tandis que l'absence des deux le rend **Difficile (-20)**. »

> « En hiver ou au printemps, tout Personnage ayant souffert de cette exposition aux éléments au cours d'une étape de son voyage contracte également un rhume, dont les effets se manifestent lors de la phase d'arrivée (voir page 38). »

---

### Pneumonie (`EDOC 052 l.47-61`)

> « Cette accumulation de liquide dans les poumons causée par d'autres maladies, provoque une inflammation, de la fièvre et parfois même la mort. La pneumonie est connue sous le nom familier de « hochet de Morr », à cause du bruit émis lorsque la personne infectée tente de respirer profondément. »

**Contraction :** Voir rhume commun

**Incubation :** Instantanée **Durée :** 3d10 jours

**Symptômes :** Toux et éternuements, fièvre, malaise.

**Cycle quotidien** (`EDOC 052 l.57-61`) :

> « Un Personnage atteint de pneumonie doit réussir un Test de **Résistance Intermédiaire (+0)** chaque jour où il fait des efforts en voyage, en combat ou toute autre activité physique. En cas d'échec, le symptôme Fièvre devient Grave. Tant que le symptôme Fièvre (Grave) est en vigueur, le même Test doit être réussi chaque jour, sinon la maladie développe également le symptôme Toxine. »

**Écart d'implémentation** (#674) : la condition « chaque jour où il fait des efforts » n'est pas portée
par le moteur — aucun signal d'effort à l'échelle de la JOURNÉE n'y existe (`Combatant.effortRounds`
compte des Rounds de combat, `LDB 16 l.97`). Le Test est donc roulé à chaque jour d'entretien.

---

### Rhume commun (`EDOC 052 l.63-75`)

> « Saisonnier, comme l'embrasement coloré des feuilles en automne, le rhume est néanmoins un fléau constant du Vieux Monde. Ce qui commence par une faible toux et quelques éternuements peut se transformer en quelque chose de plus grave en quelques jours, si l'on n'y prend garde. »

**Contraction :** si vous échouez à un Test de **Résistance Intermédiaire (+0)** lorsque vous êtes exposé aux éléments, ou lorsqu'une personne infectée éternue ou tousse dans votre voisinage immédiat.

**Incubation :** 20 + 4d10 heures

**Durée :** 1d10 jours

**Symptômes :** Toux et éternuements, malaise.

**Prolongation et MUE** (`EDOC 052 l.75`) :

> « Les Personnages atteints du rhume qui sont à nouveau exposés à la pluie ou à la neige voient la durée de la maladie prolongée de 1d10 jours. Si un Personnage souffre d'un rhume pendant plus de 14 jours, la maladie se transforme en pneumonie. »

**Voir aussi** : [`deplacement.md` § Option « Attraper Froid »](deplacement.md) — le déclencheur d'exposition par étape de voyage.

---

## Maladies et parasites aquatiques — MSRC 53-56

**Sources RAW** : `MSRC 53 l.4-9, MSRC 54 l.3-55, MSRC 55 l.3-78, MSRC 56 l.3-17` (fichier `Source/Warhammer v4 - 2.0 Mort sur le Reik Compagnon/16 - CHAPITRE 14 - Maladies transmises par l'eau.md`)

### Règle

#### Tomber malade › Boire l'eau d'une rivière

**Tu bois de l'eau non bouillie**, ou tu en avales en nageant : fais un Test de Résistance Intermédiaire (+0), avec les malus ci-dessous. (MSRC 53 l.5, MSRC 54 l.5)

- **En nageant** : Test de Natation raté, puis Test de Force Mentale Intermédiaire (+0) raté, et tu bois la tasse. (MSRC 53 l.7)
- **Tu tombes à l'eau avec des plaies ouvertes** : même Test, si le MJ le veut. (MSRC 53 l.9)

| D'où vient l'eau | Au Test |
|---|---|
| Une grande ville, un marais | −30 |
| Moins de 8 km en aval d'une ville ou d'une grande ville | −20 |
| Moins de 3 km en aval d'une ville | −10 |
| La campagne | 0 |
| En amont de toute habitation | +10 |

(MSRC 54 l.21, MSRC 54 l.22, MSRC 54 l.23, MSRC 54 l.24, MSRC 54 l.25)

**Si tu es plongé dedans**, ajoute : (MSRC 54 l.29)

| Ton état | Au Test |
|---|---|
| 1 Blessure restante ou moins | −30 |
| 5 Blessures perdues ou plus | −20 |
| 1 à 4 Blessures perdues | −10 |
| *Hémorragique* | −10 par État |
| *Sonné* ou *Empêtré* | −5 par État |
| *Inconscient* | −20 |

(MSRC 54 l.33, MSRC 54 l.34, MSRC 54 l.35, MSRC 54 l.36, MSRC 54 l.37, MSRC 54 l.38, MSRC 54 l.39)

**Raté : lance 1d100**, +10 par DR négatif. Relance une *Infection mineure* ou une *Blessure purulente* si tu n'es pas blessé. (MSRC 54 l.41, MSRC 54 l.55)

| 1d100 | Maladie |
|---|---|
| 01–40 | *Courante galopante* |
| 41–60 | *Colique* |
| 61–70 | *Infection mineure* |
| 71–75 | *Blessure purulente* |
| 76–80 | *Vers de carie* |
| 81–90 | *Vers du Reik* |
| 91 ou plus | *Flux sanglant* |

(MSRC 54 l.45, MSRC 54 l.53)

#### Maladies › Colique

- **Contraction** : boire de l'eau sale. (MSRC 55 l.48)
- **Incubation** : 2 heures. (MSRC 55 l.50)
- **Durée** : 2d10 jours. (MSRC 55 l.50)
- **Symptômes** : *Crampes abdominales*, *Fièvre*, *Intoxication alimentaire* (Modérée), *Nausée*. (MSRC 55 l.52)
- **Soin** : boire, et attendre. (MSRC 55 l.46)

#### Maladies › Vers de carie

- **Contraction** : boire de l'eau sale, ou manger un aliment avarié. (MSRC 55 l.11)
- **Incubation** : 1d10 + 5 jours. (MSRC 55 l.13)

**La première semaine**, le ver est dans ta bouche : −10 à tous les Tests. (MSRC 55 l.21, MSRC 55 l.23, MSRC 55 l.15)

- **Le remarquer** : Test de Perception Intermédiaire (+0) chaque jour. (MSRC 55 l.21)
- **L'enlever** : Test de Guérison Accessible (+20), ou de Dextérité Intermédiaire (+0) sans formation. Sur toi-même, il faut un miroir, et −10 au Test. Raté : *Hémorragique*. (MSRC 55 l.21)

**Après une semaine**, il monte au cerveau. (MSRC 55 l.25)

- **Le remarquer** : Test de Perception Accessible (+20) chaque jour. (MSRC 55 l.25)
- **L'enlever** : Test de Guérison Complexe (−10), avec le Talent *Chirurgie*. (MSRC 55 l.25)

**Trois jours plus tard**, l'enlever te tue. Chaque jour, Test d'Endurance Accessible (+20). Raté : lance 1d10, +1 par DR négatif. (MSRC 55 l.27)

| Résultat | Pour toujours |
|---|---|
| 1–2 | −1d10 d'Initiative |
| 3–4 | −1d10 d'Intelligence |
| 5–6 | −1d10 de Force Mentale |
| 7–8 | −1d10 de Sociabilité |
| 9 | Trait *Nerveux* |
| 10 | Trait *Stupide* |
| 11–12 | Trait *Bestial* |
| 13 | Tu meurs |

(MSRC 55 l.31, MSRC 55 l.32, MSRC 55 l.33, MSRC 55 l.34, MSRC 55 l.35, MSRC 55 l.36, MSRC 55 l.37, MSRC 55 l.38, MSRC 55 l.40)

**Les œufs éclosent** 1d10 jours après la ponte. Seuls la magie ou un miracle effacent ces pertes. (MSRC 55 l.40)

#### Maladies › Vers du Reik

- **Contraction** : boire de l'eau sale. (MSRC 55 l.62)
- **Incubation** : 1d10 + 85 jours. (MSRC 55 l.64)
- **Durée** : 1 semaine. (MSRC 55 l.66)

1. **Tous les 30 jours d'infection** : −5 à tes Tests de Résistance contre les maladies. Ce malus baisse de 1 par jour une fois le ver mort. (MSRC 55 l.72)
2. **Une cloque se forme** à une Localisation tirée au dé. −5 aux Tests d'Agilité, et −10 aux Tests de Sociabilité si elle se voit. (MSRC 55 l.74)
3. **Le septième jour**, Test de Résistance toutes les heures. Au premier raté, ou à la dernière heure, la cloque éclate : 1 Blessure et un État *Sonné*. (MSRC 55 l.76)
4. **La brûlure dure** jusqu'à des soins. L'eau la calme un moment. (MSRC 55 l.76)

**Aucun soin** ne tue le ver. L'arracher fait plus de mal que de bien. (MSRC 55 l.78)

#### Symptômes › Crampes abdominales

**−20 à tous les Tests.** Et chaque fois que tu en rates un : (MSRC 56 l.9)

- **Raté** : tu ne peux rien faire au Round suivant, et tu gagnes un État *Sonné*. (MSRC 56 l.11)
- **−4 DR ou pire** : Test de Force Mentale, ou tu tombes *À Terre*. (MSRC 56 l.13)
- **−6 DR ou pire** : tu tombes *Inconscient*. (MSRC 56 l.15)

**Remède** : l'écorce de saule donne +10 à tes Tests contre la Colique pendant 1d10 heures. (MSRC 56 l.17)

### Preuves

> « Les voies navigables de l'Empire s'étendent des ruisseaux de montagne étincelants aux marais et marécages fétides. Les rivières qui traversent les villes peuvent être de véritables égouts à ciel ouvert… Chaque fois qu'une personne boit de l'eau de rivière sans la faire bouillir au préalable, elle risque de contracter une maladie ou d'ingérer un parasite. »

**Déclencheurs d'exposition** (`MSRC 53 l.6-9`) :
- **Ingestion volontaire** d'eau de rivière non bouillie → Test de Résistance.
- **Ingestion involontaire** : échec à un Test de Natation → Test de **Force Mentale Intermédiaire (+0)** pour éviter d'avaler de l'eau.
- **Immersion avec blessures ouvertes** : à la discrétion du MJ.

### Tableau d'exposition 1 — Source d'eau (`MSRC 54 l.3-6`)

*S'applique à l'ingestion et à l'immersion.*

| Emplacement | Modificateur |
|---|---|
| Grande ville ; marais | −30 |
| Dans un rayon de 8 km en aval d'une grande ville ou d'une ville | −20 |
| Dans un rayon de 3 km en aval d'une ville | −10 |
| Campagne | 0 |
| En amont de toute habitation | +10 |

### Tableau d'exposition 2 — Blessures et États (`MSRC 54 l.27-39`)

*S'applique uniquement à l'immersion. Tous les modificateurs sont cumulables.*

| État | Modificateur |
|---|---|
| 1 Blessure ou moins restante | −30 |
| 5 Blessures ou plus perdues | −20 |
| 1-4 Blessures perdues | −10 |
| Par État Hémorragique | −10 |
| Par État Assommé | −5 |
| Par État Empêtré | −5 |
| Inconscient | −20 |

**Résolution** (`MSRC 54 l.8-41`) : Test de **Résistance Intermédiaire (+0)**, modifié par les deux tableaux ci-dessus (cumulables). En cas d'échec, lancer 1d100 + (+10 par DR négatif) sur le Tableau des maladies ci-dessous.

### Tableau des maladies transmissibles par l'eau (`MSRC 54 l.43-55`)

| 1d100 | Maladie |
|---|---|
| 01–40 | Courante Galopante *(LDB 20)* |
| 41–60 | Colique *(MSRC 53-56)* |
| 61–70 | Infection Mineure *(LDB 20)* [1] |
| 71–75 | Blessure Purulente *(LDB 20)* [1] |
| 76–80 | Vers de Carie *(MSRC 53-56)* |
| 81–90 | Vers du Reik *(MSRC 53-56)* |
| 91–00 | Flux Sanglant *(LDB 20)* |

[1] Relancez si le Personnage n'est pas blessé.

---

### Vers de Carie (`MSRC 55 l.8-23`)

> « Le ver de carie est un parasite inquiétant qui infeste les eaux sales et les denrées alimentaires avariées. D'une longueur d'environ 2,5 cm et d'une largeur de 6 mm, ce ver a une peau marbrée vert-brun qui forme un étrange motif de crâne au niveau de sa tête. »

**Contraction :** exposition à de l'eau sale ou à des aliments avariés ; Tests comme décrits dans les tableaux d'exposition ci-dessus.

**Incubation :** 5 + 1d10 jours.

**Durée :** 1 semaine.

**Symptômes :** spéciaux (progression en trois phases décrites ci-dessous).

**Phase 1 — Colonisation buccale** (`MSRC 55 l.13`) : Le ver s'enfonce dans les tissus mous de la bouche ou de la gorge, sécrétant un liquide anesthésiant. Tant qu'il demeure, pénalité de **−10 à tous les Tests**.
- Chaque jour : Test de **Perception Intermédiaire (+0)** pour détecter la présence du ver.
- **Retrait (Médecin/Personnage qualifié)** : Test de **Guérison Accessible (+20)**. Les non-qualifiés : Test de **Dextérité Intermédiaire (+0)** ; avec miroir si auto-traitement (−10). Échec → État *Hémorragique*.

**Phase 2 — Migration cérébrale** (`MSRC 55 l.14-16`) : Au bout d'une semaine sans extraction, le ver se dirige vers le cerveau. Détection : Test de **Perception Accessible (+20)** (sang s'écoulant de la bouche). Retrait désormais : Test de **Guérison Complexe (−10)** + Talent **Chirurgie** requis.

**Phase 3 — Ponte irréversible** (`MSRC 55 l.17-23`) : Après trois jours supplémentaires sans extraction, le retrait tue l'hôte. Chaque jour, Test d'**Endurance Accessible (+20)** ; sur un échec : 1d10 + DR négatifs sur le tableau suivant.

| Résultat modifié (1d10) | Effet |
|---|---|
| 1–2 | −1d10 Initiative |
| 3–4 | −1d10 Intelligence |
| 5–6 | −1d10 Force Mentale |
| 7–8 | −1d10 Sociabilité |
| 9 | Gain du Trait Nerveux |
| 10 | Gain du Trait Stupide |
| 11–12 | Gain du Trait Bestial |
| 13 | Mort |

Les œufs éclosent 1d10 jours après la ponte, suintant des narines. Toutes les pénalités sont **permanentes** (seuls des moyens magiques ou miraculeux peuvent les annuler).

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesvers-de-carie-msrc-55-l-8-23)

---

### Colique (`MSRC 55 l.42-52`)

> « Le patient est saisi par des douleurs abdominales aiguës qui donnent son nom à cette maladie. Elles surviennent de manière irrégulière, sans prévenir… »

**Contraction :** exposition à de l'eau sale ; Tests comme décrits dans les tableaux d'exposition ci-dessus.

**Incubation :** 2 heures.

**Durée :** 2d10 jours.

**Symptômes :** Crampes abdominales, Fièvre, Intoxication alimentaire (Modérée), Nausée.

**Traitement** (`MSRC 55 l.45-47`) : Aucun remède à base d'herbes n'est plus efficace qu'un autre. Seul vrai traitement : s'hydrater (compenser la perte de liquides) et attendre.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiescolique-msrc-55-l-42-52)

---

### Vers du Reik (`MSRC 55 l.55-78`)

> « Lorsque la minuscule larve du ver du Reik pénètre dans le corps, elle s'enfonce profondément dans les intestins de son hôte, où elle se nourrit et se développe. Rapidement, le système immunitaire de l'hôte est affaibli, ce qui réduit sa résistance à d'autres maladies. »

**Contraction :** exposition à de l'eau sale ; Tests comme décrits dans les tableaux d'exposition ci-dessus.

**Incubation :** 85 + 1d10 jours.

**Durée :** 1 semaine (phase finale visible).

**Symptômes :** spéciaux (voir ci-dessous).

**Effets progressifs** (`MSRC 55 l.71-78`) :
- **Phase d'incubation** : pour chaque tranche de 30 jours complète d'infection, pénalité de **−5 à tous les Tests de Résistance contre les maladies**. Cette pénalité se réduit de 1 point/jour après la mort du ver.
- **Apparition de l'ampoule** (fin d'incubation) : la localisation est déterminée comme en combat (lancer de localisation). Tant que l'ampoule est présente : **−5 à tous les Tests d'Agilité** ; si visible, **−10 aux Tests de Sociabilité** en sus.
- **Jours 1–6 après l'ampoule** : aucun test requis.
- **Jour 7** : Test de **Résistance** toutes les heures. Au premier échec (ou à la dernière heure si tous réussis) : l'ampoule éclate → **1 Blessure** + État *Sonné*. Persiste jusqu'aux soins, peut être atténué temporairement par immersion dans l'eau froide.

**Traitement** : aucun traitement connu. Toute tentative d'extraction chirurgicale fait plus de mal que de bien.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesvers-du-reik-msrc-55-l-55-78)

---

### Nouveau symptôme — Crampes Abdominales (`MSRC 56 l.6-17`)

*Symptôme utilisé par la Colique. Non présent dans les 12 symptômes LDB 20.*

**Pénalité de base :** −20 à tous les Tests (crampes douloureuses permanentes).

| Résultat du Test raté | Effet supplémentaire |
|---|---|
| Échec (normal ou pire) | Incapable de bouger ou d'agir pendant le prochain Round ; gagne l'État *Sonné* |
| Échec Impressionnant ou pire | Test de **Force Mentale** ou tombe au sol → État *À Terre* |
| Échec Stupéfiant | S'évanouit → État *Inconscient* |

**Traitement** (`MSRC 56 l.17`) : infusion d'écorce de saule → bonus de +10 à tous les Tests résultant de la colique pendant 1d10 heures. Pas d'autre traitement.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesnouveau-symptome-crampes-abdominales-msrc-56-l-6-17)

---

## Poux — MSR 53

**Sources RAW** : `MSR 53 l.17-25`, folio 69 (fichier `Source/Warhammer v4 - 2.0 Mort sur le Reik/53 - Evenements.md`), encadré « Ravi de « poux » rencontrer ».

### Règle

#### Maladies › Poux

- **Contraction** : Test de Résistance Accessible (+20), après être resté tout contre quelqu'un qui en a. (MSR 53 l.21, MSR 53 l.23)
- **Incubation** : 1d10 + 5 heures. (MSR 53 l.23)
- **Durée** : jusqu'au traitement. (MSR 53 l.23)
- **Symptômes** : *Démangeaisons* fréquentes, et la honte. (MSR 53 l.25)
- **Soin** : un peigne très fin, un crâne rasé, ou un savon à la soude. (MSR 53 l.19)

### Preuves

> « Parmi les traitements efficaces, on trouve l'utilisation d'un peigne très fin pour enlever les poux et leurs lentes, le rasage de la tête ou encore l'utilisation d'un savon de soude caustique très rugueux. » (`MSR 53 l.19`)

**Contraction :** sur un échec à un Test de Résistance Accessible (+20) après un contact rapproché avec une personne infectée (`MSR 53 l.21-23`).

**Incubation :** 1d10+5 heures. **Durée :** jusqu'au traitement (`MSR 53 l.23`).

**Symptômes :** démangeaisons fréquentes, honte (`MSR 53 l.25`).

**Implémentation** (#6280) : entrée `poux` de `src/data/maladies.json`, Durée `jusquAuTraitement` (`sansEcheance`, `src/engine/disease.ts`) ; la Honte est un symptôme textuel ; ses trois traitements la guérissent par `cureDisease { disease: 'poux' }`, sur soi ou administrés à un membre ou une bête du groupe : le peigne (`peigne`, `LDB 67 l.46`) et le rasage (`couteau-2`, `LDB 67 l.30`, usage maison) sans être consommés, le savon (`savon`, `VDM 21 l.72`) à raison d'un pain par traitement (#6325). Contagion : `contagionParContact` (#6326), un Test de Contraction par `maladie-contact-heures` entamées de vie commune avec un porteur, dès l'infection, incubation comprise (« une personne infectée », `MSR 53 l.21` ; `cadenceDeContagion`, `src/engine/expositionDeMaladie.ts`), sans en ouvrir un second à une reprise du contact avant ce terme ; l'équipage collectif reste hors de ce contact (`MDG 75 l.7`) ; de même la Fièvre Cérébrale Pourpre, la Fièvre Bilieuse, la Fièvre du Crâne Jaune et, en 5e, la Vérole Urticante.

---

## Pourriture de Nurgle — LRCC 65

**Sources RAW** : `LRCC 65 l.55-84`, folio 77 (fichier `Source/Warhammer v4 - 4.0 Le Rat Cornu Compagnon/65 - L'avenement des Pesticrates Putrides.md`)

### Règle

#### Maladies › Pourriture de Nurgle

- **Contraction** : un Test de Résistance à la fin de chaque jour où tu touches un malade ou un serviteur de Nurgle infecté. (LRCC 65 l.59)
- **Difficulté**, selon la source : un malade à au moins deux symptômes, Facile (+40) ; un Nurgling ou une flaque de bile démoniaque, Accessible (+20) ; un Porte-Peste ou un Pesticrate Putride, Intermédiaire (+0) ; un Grand Impur, Complexe (−10). (LRCC 65 l.63, LRCC 65 l.64, LRCC 65 l.65, LRCC 65 l.66)
- **Incubation** : 1d10 − 5 jours, au moins 1. Puis ta peau se tache et tes yeux jaunissent, sans autre effet. (LRCC 65 l.70, LRCC 65 l.74)
- **Durée** : jusqu'à la mort. Aucun soin ne t'en débarrasse. (LRCC 65 l.72, LRCC 65 l.84)
- **À la fin de chaque semaine** : Test de Résistance Intermédiaire (+0). Raté, tu gagnes le symptôme de ton nombre d'échecs. Si la ligne en dit deux, le MJ choisit. (LRCC 65 l.74)

| Échecs | Tu gagnes |
|---|---|
| **1** | *Toux et éternuements* ou *Fièvre* |
| **2** | *Démangeaisons* ou *Malaise* |
| **3** | *Intoxication alimentaire* ou *Nausée* |
| **4** | *Bubons* ou *Gangrène* |
| **5** | *Convulsions* ou *Blessé* |
| **6** | *Toxine* |
| **7** | tu meurs, un nouveau Porte-Peste naît |

(LRCC 65 l.76, LRCC 65 l.77, LRCC 65 l.78, LRCC 65 l.79, LRCC 65 l.80, LRCC 65 l.81, LRCC 65 l.82)

**Un Point de Destin** t'évite de la contracter. Dépensé une fois infecté, il retarde seulement d'un mois les nouveaux symptômes. (LRCC 65 l.84)

**Si elle te tue**, un Porte-Peste naît dans le Royaume du Chaos. Le MJ peut aussi le faire jaillir de ton corps. (LRCC 65 l.84)

### Preuves

> « **Contraction :** effectuez un Test de **Résistance** après être entré en contact avec un individu ou un serviteur de Nurgle infecté. La Difficulté du Test varie en fonction de la source d'infection. C'est pourquoi vous devez effectuer un Test à la fin de chaque jour d'exposition à la maladie. » — `LRCC 65 l.59`

> « **Incubation :** 1d10 - 5 jours, minimum 1 » — `LRCC 65 l.70`

**Durée** : jusqu'à la mort, sans jet (`LRCC 65 l.72`).

> « La semaine qui suit et à la fin de chaque semaine supplémentaire, la victime doit se soumettre à un Test de **Résistance Intermédiaire (+0)**. En cas d'échec, elle développe un nouveau Symptôme, comme indiqué ci-dessous. Lorsque deux options sont proposées, le MJ peut choisir celle qu'il préfère. » — `LRCC 65 l.74`

> « Toute victime potentielle de la *Pourriture de Nurgle* peut dépenser un Point de Destin pour éviter de la contracter. Cependant, une fois infecté, il est impossible de se débarrasser de la maladie. Les Points de Destin dépensés après l'infection de la victime ne font que retarder d'un mois l'apparition de nouveaux symptômes. » — `LRCC 65 l.84`

**Un seul Test par jour** : plusieurs sources le même jour valent un Test, à la plus dure d'entre elles (`LRCC 65 l.59`, « un Test à la fin de chaque jour d'exposition »).

**Implémentation** (#3040) : entrée `pourriture-de-nurgle` de `src/data/maladies.json`. Les sources qu'elle nomme décalent la Difficulté (`expositionQuotidienne`), la flaque de bile est une exposition de scène (`exposeDisease`, `difficultyShift: 1`) ; la règle `porte-peste-du-corps` fait jaillir le Porte-Peste du corps, à la prochaine scène du groupe quand la mort survient en route. L'équipage collectif, sans fiche, ne la contracte pas (valeur maison).

---

## Vérole des goules — AU3 26

**Source RAW** : `AU3 26 l.23-33` (VO)

### Règle

#### Maladies › Vérole des goules

- **Contraction** : Test de Résistance Accessible (+20), au contact d'un malade ou s'il tousse près de toi (1 Test par heure). (AU3 26 l.27)
- **Incubation** : aucune. (AU3 26 l.29)
- **Durée** : 1d10 + 3 jours. (AU3 26 l.31)
- **Symptômes** : *Toxine*, *Toux et éternuements*, *Persistant*, *Malaise*, *Démangeaisons*. (AU3 26 l.33)

### Preuves

> « If you fail an **Average (+20) Endurance** Test when contact is made with an infected individual or fail the same Test when an infected individual coughs near you (at a rate of about one Test per hour of exposure). » — `AU3 26 l.27`

> « **Symptoms:** Blight, Coughs and Sneezes, Lingering, Malaise, Pox. » — `AU3 26 l.33`

**Implémentation** : entrée `verole-des-goules` de `src/data/maladies.json`.

---

## Maladies propres à un lieu — MCLB 44, LRCC 17, DSLF 113

**Sources RAW** : `MCLB 44 l.136-152`, `LRCC 17 l.108-122`, `DSLF 113 l.53`

### Règle

#### Maladies › Vérole cérébrale à taches vertes

- **Contraction** : Test de Résistance Facile (+40), après un combat où un malade t'a blessé. (MCLB 44 l.140)
- **Incubation** : 3d10 + 5 heures. (MCLB 44 l.142)
- **Durée** : 3d10 + 10 jours. (MCLB 44 l.142)
- **Symptômes** : *Bubons*, *Convulsions*, *Démangeaisons*, *Persistant* (Accessible), *Rage meurtrière*. (MCLB 44 l.144, MCLB 44 l.146)

#### Maladies › Décomposœil sanglante

- **Contraction** : Test d'Endurance Facile (+40), après avoir bu de l'eau infectée. (LRCC 17 l.112, LRCC 17 l.114) <!-- id: oeil-contraction -->
- **Incubation** : 3d10 + 5 jours. (LRCC 17 l.114) <!-- id: oeil-incubation -->
- **Durée** : 3d10 + 8 jours. (LRCC 17 l.114) <!-- id: oeil-duree -->
- **Symptômes** : *Blessé*, *Défaillance d'un organe* (Yeux), *Persistant* (Intermédiaire). (LRCC 17 l.116) <!-- id: oeil-symptomes -->

#### Maladies › Fièvre des marais

- **Contraction** : Test de Résistance Intermédiaire (+0), après une morsure de sangsue ou de limace, qu'on ne sent souvent pas. (DSLF 113 l.53)
- **Incubation** : 1d5 jours. (DSLF 113 l.53)
- **Durée** : 1d10 jours. (DSLF 113 l.53)
- **Symptômes** : *Malaise*, *Fièvre*, *Intoxication alimentaire* (Modérée). (DSLF 113 l.53)

#### Symptômes › Rage meurtrière

**Tu gagnes *Haine* envers tout ce qui vit, et *Frénésie***. Ici, la *Frénésie* ne te protège pas de la *Haine*. (MCLB 44 l.150)

**Tous les 5 Rounds**, refais le Test contre la *Haine*, même si tu l'avais réussi. (MCLB 44 l.150)

**Réussi** : tu peux seulement fuir les autres, ou leur crier de s'écarter. (MCLB 44 l.152)

#### Symptômes › Défaillance d'un organe

**−3 DR aux Tests de Perception** qui se servent de l'organe. (LRCC 17 l.120) <!-- id: organe -->

**Remède** : un onguent, 1 pistole les dix doses. Une dose suffit pour 1d10 heures. (LRCC 17 l.122) <!-- id: onguent -->

### Preuves

**Vérole cérébrale à taches vertes et Rage meurtrière**

> « **Contraction :** Si vous échouez à un Test de **Résistance Facile (+0)** après un combat au cours duquel vous avez été blessé par un porteur de la maladie. » — `MCLB 44 l.140`

> « **Incubation :** 3d10+5 heures. **Durée :** 3d10+10 jours. » — `MCLB 44 l.142`

> « **Symptômes :** Bubons, Convulsions, Démangeaisons, » — `MCLB 44 l.144`

> « Persistant (Moyen), Rage meurtrière » — `MCLB 44 l.146`

> « Vous êtes empli de furie et d'un désir de vous en prendre à tous ceux que vous rencontrez. Vous devenez sujet aux Traits psychologiques *Haine (toutes les choses vivantes)* et *Frénésie* (à l'exception du fait que la frénésie ne vous empêche pas d'être sujet à la *Haine*). Le désir de vous en prendre aux êtres vivants est si puissant que des Tests pour éviter les effets de la *Haine* doivent être effectués tous les cinq Rounds, de sorte que vous puissiez y succomber même après avoir réussi les Tests de Psychologie initiaux. » — `MCLB 44 l.150`

> « Si vous réussissez le Test de Psychologie pour éviter les effets de la *Haine*, vous êtes suffisamment lucide pour pouvoir interagir de manière rudimentaire avec d'autres êtres vivants. Cette interaction se limite à les fuir, ou à les avertir qu'ils doivent s'écarter de votre chemin. » — `MCLB 44 l.152`

La VF écrit « Facile (+0) » : la donnée lit Facile (+40), le nom de la Difficulté.

**Décomposœil sanglante et Défaillance d'un organe**

> « **Contraction :** échec à un Test d'**Endurance Facile (+40)** après avoir bu de l'eau infectée. **Incubation :** 3d10 + 5 jours **Durée :** 3d10 + 8 jours » — `LRCC 17 l.112`

> « **Symptômes :** blessé, défaillance d'un organe (Yeux), persistant (Intermédiaire) » — `LRCC 17 l.116`

> « Une partie de votre organisme est gravement atteinte par la maladie. Pendant la durée de la maladie, tous les Tests de Perception reposant sur cet organe subissent de -3 DR. » — `LRCC 17 l.120`

> « **Traitement :** des onguents apaisants peuvent être achetés chez tous les bons apothicaires (dix doses pour une pistole). L'application d'une dose soulage le symptôme pendant 1d10 heures. » — `LRCC 17 l.122`

**Swamp Fever**

> « Swamp Fever. This is transmitted by bites from creatures like bog leeches and sea slugs. The bites often go unnoticed, especially when the victim is wading through murky swamp water. The disease is characterised by a painful, raw, red patch around the bite and sudden bouts of fever.<br>Contraction: A Challenging (+0) Endurance Test<br>Incubation: 1d5 days<br>Duration: 1d10 days<br>Symptoms: Malaise, Fever, Flux (Moderate) » — `DSLF 113 l.53`

---

## Maladies de la Lustrie — Lustria 79

**Sources RAW** : `Lustria 79 l.5-138`

### Règle

#### Maladies de Lustrie › Qui tombe malade

- **Les maladies du pays** ne touchent pas les hommes-lézards. (Lustria 79 l.7)
- **Celles du clan Pestilens** les touchent souvent très fort. (Lustria 79 l.7)

#### Maladies de Lustrie › Fièvre bilieuse

- **Contraction** : Test de Résistance Facile (+40), au contact d'un malade. (Lustria 79 l.13)
- **Incubation** : 2d10 minutes. (Lustria 79 l.15)
- **Symptômes, l'un après l'autre** : *Nausée* 1d10 jours, puis *Fièvre* 2d10 heures, puis *Malaise* 2d10 jours. (Lustria 79 l.17, Lustria 79 l.19)

#### Maladies › Décomposœil sanglante

- **Contraction** : Test de Résistance Accessible (+20), après avoir bu de l'eau infectée. (Lustria 79 l.25, Lustria 79 l.27) <!-- remplace: oeil-contraction -->
- **Incubation** : 3d10 + 5 jours. (Lustria 79 l.29) <!-- remplace: oeil-incubation -->
- **Durée** : 3d10 + 8 jours. (Lustria 79 l.29) <!-- remplace: oeil-duree -->
- **Symptômes** : *Persistant* (Intermédiaire), *Défaillance d'un organe* (Yeux). (Lustria 79 l.31) <!-- remplace: oeil-symptomes -->

#### Maladies de Lustrie › Crises du ver aveugle

- **Contraction** : la morsure d'un ver aveugle blafard. (Lustria 79 l.37)
- **Incubation** : 1d10 heures. (Lustria 79 l.37)
- **Durée** : jusqu'à la mort du parasite. (Lustria 79 l.39)
- **Symptômes** : *Intoxication alimentaire*, *Nausée*, *Parasitisme*. (Lustria 79 l.41)

#### Maladies de Lustrie › Fièvre des eaux noires

- **Contraction** : Test de Résistance Facile (+40), après avoir bu de l'eau infectée. (Lustria 79 l.47)
- **Incubation** : 1d10 heures. (Lustria 79 l.47)
- **Durée** : 1d10 jours. (Lustria 79 l.47)
- **Symptômes** : *Fièvre*, *Malaise*, *Démangeaisons*. (Lustria 79 l.49)

#### Maladies de Lustrie › Pourriture du cerveau

- **Contraction** : un coup critique à la tête, reçu d'une douve cérébrale. (Lustria 79 l.55)
- **Incubation** : 1d10 jours. (Lustria 79 l.57)
- **Durée** : jusqu'à la mort du parasite. (Lustria 79 l.59)
- **Symptômes** : *Convulsions*, *Désorientation*, *Défaillance d'un organe* (Yeux et nez), *Parasitisme*. (Lustria 79 l.61)

#### Maladies de Lustrie › Fièvre cataleptique

- **Contraction** : Test de Résistance Intermédiaire (+0), après la morsure d'une chauve-souris sanguinaire. (Lustria 79 l.67, Lustria 79 l.69)
- **Incubation** : 1d10 heures. (Lustria 79 l.71)
- **Durée** : 3d10 heures. (Lustria 79 l.71)
- **Symptômes** : *Toxine*, *Convulsions*, *Fièvre*. (Lustria 79 l.73)

#### Maladies de Lustrie › Toux étouffante

- **Contraction** : Test de Résistance Accessible (+20), chaque jour passé dans la jungle la plus humide ou les marais les plus malsains. (Lustria 79 l.79)
- **Incubation** : 2d10 heures. (Lustria 79 l.81)
- **Durée** : 1d10 jours. (Lustria 79 l.81)
- **Symptômes** : *Toux et éternuements*, *Fièvre*, *Persistant*, *Malaise*. (Lustria 79 l.83)

#### Maladies de Lustrie › Invasion de champignons

- **Contraction** : un nuage de spores avide de sang te rend *Hémorragique*, et tu as le sang chaud : Test de Résistance Accessible (+20). (Lustria 79 l.89)
- **Incubation** : 2d10 jours. (Lustria 79 l.91)
- **Durée** : jusqu'à la mort du parasite. (Lustria 79 l.93)
- **Symptômes** : *Désorientation*, *Gangrène*, *Malaise*, *Parasitisme*, *Blessé*. (Lustria 79 l.95)

#### Maladies de Lustrie › Pourriture nécrotique du pied

- **Contraction** : Test de Survie en extérieur Intermédiaire (+0), après une semaine dans la jungle ou les marais, si tu as le sang chaud. (Lustria 79 l.101)
- **Incubation** : 1d10 heures. (Lustria 79 l.103)
- **Durée** : 1d10 + 4 jours. (Lustria 79 l.103)
- **Symptômes** : *Bubons*, *Gangrène* (aux jambes), *Malaise*, *Blessé*. (Lustria 79 l.105)

#### Maladies de Lustrie › Brouillard des pensées

**En apercevant la Lustrie**, lance 1d10 si tu as le sang chaud, et fais le Test tiré. Raté : *Désorientation*, tout de suite. (Lustria 79 l.111, Lustria 79 l.124, Lustria 79 l.128)

| 1d10 | Test |
|---|---|
| 1 | Résistance (+0) |
| 2 | Résistance (−10) |
| 3 | Résistance (−20) |
| 4–6 | Calme (+0) |
| 7–8 | Calme (−10) |
| 9–10 | Calme (−20) |

(Lustria 79 l.117, Lustria 79 l.118, Lustria 79 l.119, Lustria 79 l.120, Lustria 79 l.121, Lustria 79 l.122)

**Chaque semaine**, refais le Test. Réussi, tu en es débarrassé, tant que tu ne quittes pas la Lustrie. (Lustria 79 l.126)

#### Maladies de Lustrie › Fièvre du crâne jaune

- **Contraction** : Test de Résistance Facile (+40), au contact d'un malade. Elle ne touche que les créatures à sang froid. (Lustria 79 l.134)
- **Incubation** : 2d10 heures. (Lustria 79 l.136)
- **Durée** : 2d10 jours. (Lustria 79 l.136)
- **Symptômes** : *Convulsions*, *Fièvre*, *Persistant*. (Lustria 79 l.138)

### Preuves

> « Generally, those maladies which are native to Lustria do not have any effect on Lizardmen, but do trouble warm-blooded visitors. In contrast, plagues designed by Clan Pestilens often have a marked effect on Lizardmen. » — `Lustria 79 l.7`

> **Contraction:** If you fail an **Easy (+40) Endurance** Test after contact is made with an infected individual. — `Lustria 79 l.13`

> « **Incubation:** 2d10 minutes » — `Lustria 79 l.15`

> « **Duration:** 1d10 days of the Nausea symptom followed by 2d10 hours of the Fever symptom, then 2d10 days of the Malaise symptom » — `Lustria 79 l.17`

> « **Symptoms:** Nausea then Fever then Malaise » — `Lustria 79 l.19`

> « **Contraction:** If you fail an **Average (+20) Endurance** » — `Lustria 79 l.25`

> Test after drinking infected water. — `Lustria 79 l.27`

> « **Incubation**: 3d10 + 5 days **Duration:** 3d10 + 8 days » — `Lustria 79 l.29`

> « **Symptoms:** Lingering (Challenging), Organ Failure (Eyes) » — `Lustria 79 l.31`

> « **Contraction:** Blindwyrm Fits may be contracted as a result of being bitten by a Pallid Blindwyrm. **Incubation:** 1d10 hours » — `Lustria 79 l.37`

> **Duration:** The disease lasts until the Parasitization symptom is resolved — `Lustria 79 l.39`

> « **Symptoms:** Flux, Nausea, Parasitization » — `Lustria 79 l.41`

> « **Contraction:** If you fail an **Easy (+40) Endurance** Test after drinking infected water. **Incubation:** 1d10 hours **Duration:** 1d10 days » — `Lustria 79 l.47`

> « **Symptoms:** Fever, Malaise, Pox » — `Lustria 79 l.49`

> « **Contraction:** The disease is contracted if the victim suffers a Critical Hit to the head when attacked by a Brainfluke. » — `Lustria 79 l.55`

> **Incubation:** 1d10 days — `Lustria 79 l.57`

> **Duration:** The disease lasts until the Parasitization symptom is resolved — `Lustria 79 l.59`

> « **Symptoms:** Convulsions, Disorientation, Organ Failure (Eyes and Nose), Parasitization » — `Lustria 79 l.61`

> « **Contraction:** If you fail an **Challenging (+0) Endurance** » — `Lustria 79 l.67`

> « Test after being bitten by a Blood Bat. » — `Lustria 79 l.69`

> « **Incubation:** 1d10 hours **Duration:** 3d10 hours » — `Lustria 79 l.71`

> « **Symptoms:** Blight, Convulsions, Fever » — `Lustria 79 l.73`

> « **Contraction:** Every day spent in the more humid parts of the Lustrian jungle, or the more miasmic area of the Lustrian swamps, a Character should take an **Average (+20) Endurance** Test. If the test is failed they contract **Choking** Lungblight. » — `Lustria 79 l.79`

> « **Incubation:** 2d10 hours **Duration:** 1d10 days » — `Lustria 79 l.81`

> « **Symptoms:** Coughs and Sneezes, Fever, Lingering, Malaise » — `Lustria 79 l.83`

> « **Contraction:** A warm-blooded creature that receives a Bleeding Condition from a Blood Hungry Spore Cloud must take an **Average (+20) Endurance** Test. If the test is failed they suffer from Fungal Takeover. » — `Lustria 79 l.89`

> **Incubation:** 2d10 days — `Lustria 79 l.91`

> « **Duration:** As per the Paratization symptom » — `Lustria 79 l.93`

> « **Symptoms:** Disorientation, Gangrene, Malaise, Paratization, Wounded » — `Lustria 79 l.95`

> « **Contraction:** If a warm-blooded Character spends a week wandering Lustria's swamps and jungles they must make a **Challenging (+0) Outdoor Survival** Test. Failure indicates they have contracted Necrotic Foot Rot. » — `Lustria 79 l.101`

> « **Incubation:** 1d10 hours **Duration:** 4+1d10 days » — `Lustria 79 l.103`

> « **Symptoms:** Buboes, Gangrene (affecting the Legs), Malaise, Wounded » — `Lustria 79 l.105`

> « **Contraction:** Thought Fog affects warm-blooded people who visit Lustria. Not everyone suffers from Thought Fog, though why the wards work in some cases and not in others is a mystery. A Character who arrives in Lustria should Test when they first glimpse sight of the continent. Roll on the table below to see if they succumb. » — `Lustria 79 l.111`

> **Incubation:** Instant. — `Lustria 79 l.124`

> « **Duration:** Thought Fog can become chronic, but most visitors to Lustria grow used to it. Every week a Character spends in Lustria, they should Test to avoid Thought Fog again, if they succeed they are not subject to it unless they spend time away from Lustria, and then return. » — `Lustria 79 l.126`

> **Symptoms:** Disorientation — `Lustria 79 l.128`

> « **Contraction:** If you fail an **Easy (+40) Endurance** Test after contact is made with an infected individual. This disease only affects cold-blooded creatures. » — `Lustria 79 l.134`

> « **Incubation:** 2d10 hours **Duration**: 2d10 days » — `Lustria 79 l.136`

> « **Symptoms:** Convulsions, Fever, Lingering » — `Lustria 79 l.138`

---

## Symptômes de la Lustrie — Lustria 79

**Sources RAW** : `Lustria 79 l.140-169`

### Règle

#### Symptômes › Désorientation

**−1 DR aux Tests d'Agilité, de Dextérité et d'Intelligence.** Rien ne la soigne : elle part avec la maladie. (Lustria 79 l.142, Lustria 79 l.144)

#### Symptômes › Défaillance d'un organe

| Organe | −3 DR |
|---|---|
| Yeux | À la Perception par la vue |
| Nez | À la Perception par l'odorat |
| Oreilles | À la Perception par l'ouïe |
| Bouche | Aux Tests de Langue |

(Lustria 79 l.154, Lustria 79 l.155, Lustria 79 l.156, Lustria 79 l.157) <!-- remplace: organe -->

**Remède** : un onguent, 1 pistole les dix doses. Une dose suffit pour 1d10 heures. (Lustria 79 l.159) <!-- remplace: onguent -->

#### Symptômes › Parasitisme

**Une bête vit dans ton corps.** La maladie dure tant qu'elle n'est pas morte. (Lustria 79 l.163, Lustria 79 l.165)

1. **Empoisonne-toi** : garde un État *Empoisonné* ou plus pendant autant de Rounds que le Bonus d'Endurance du parasite. (Lustria 79 l.167)
2. **Le parasite** fait un Test de Résistance Intermédiaire (+0). Raté, il meurt, et tu es guéri le lendemain. (Lustria 79 l.167)
3. **Réussi**, la maladie continue. Tu peux recommencer. (Lustria 79 l.169)

### Preuves

> « You are suffering from a condition that affects your equilibrium, making it difficult to maintain your balance or your concentration. All Tests based on either Ag, Dex, or Int suffer a penalty of –1SL while you are suffering from Disorientation. » — `Lustria 79 l.142`

> « **Treatment:** There is no treatment, the symptom simply ends when the disease that causes it does. » — `Lustria 79 l.144`

> Eyes : Perception Tests that rely on sight suffer a –3 SL penalty. — `Lustria 79 l.154`

> Nose : Perception Tests that rely on smell suffer a –3 SL penalty. — `Lustria 79 l.155`

> Ears : Perception Tests that rely on hearing suffer a –3 SL penalty. — `Lustria 79 l.156`

> Mouth : Language Tests suffer a –3 SL penalty. — `Lustria 79 l.157`

> « **Treatment:** Soothing unguents can be bought from all good apothecaries — ten doses for a shilling. Application of a dose alleviates the symptom for 1d10 hours. » — `Lustria 79 l.159`

> « Parasitization is not so much a symptom as an underlying cause. The effects of the parasitization are actually the other symptoms listed alongside it. These are caused by the fact that the Character suffering from the disease is playing host to an organism living within their body. » — `Lustria 79 l.163`

> « Diseases involving parasitization can be particularly lengthy and gruelling, and whilst other symptoms of the disease may be treated individually, they will remain a danger until the parasitization itself is resolved. » — `Lustria 79 l.165`

> « **Treatment:** The only reliable way to deal with parasitization is to make the body a hostile environment for the organism using it as a habitat. This involves the host creature suffering from one or more *Poisoned* Conditions for a number of Rounds equal to the Toughness Bonus of the creature that caused the disease. After that number of Rounds has passed, the parasitic creature must make a **Challenging (+0) Endurance** Test, and if this is failed, the parasite is killed. Provided they survive the ordeal, the Character recovers from the disease the following day. » — `Lustria 79 l.167`

> « *Example: The Dwarf Explorer Grum Durisson is bitten by a Blindwyrm, and contracts Blindwyrm Fits. A Blindwyrm has a Toughness of 25, so Grum must suffer from a Poisoned Condition for 2 Rounds, after which the Blindwyrm must score 25 or less on an Endurance Test. If the Blindwyrm fails the Test, it is killed and Grum may begin his recovery. If the Blindwyrm succeeds Grum continues to suffer from the disease, but may try to rid himself of it again by taking yet more poison.* » — `Lustria 79 l.169`

---

## Herbes de l'Empire — MSRC 06-10

**Sources RAW** : `MSRC 10 l.89-144` (fichier `Source/Warhammer v4 - 2.0 Mort sur le Reik Compagnon/10 - Herbes de l'Empire.md`)

### Règle

#### Trouver des herbes › Où et quand

| Herbe | Une dose | Disponibilité | Où et quand |
|---|---|---|---|
| Agurk | = | = | Prairies, automne |
| Alfunas | = | = | Conifères, été et automne |
| Aromage | = | = | Forêt, été |
| Belladone | 3 CO | Rare | Conifères, automne |
| Cervolent | = | = | Marais, automne |
| Faxtoryll | 15/– | Exotique | Montagnes, printemps |
| Feuille d'araignée | = | = | Conifères, automne |
| Feuille de mage | = | = | Collines, printemps |
| Gesundheit | = | = | Forêts mixtes, hiver et printemps |
| Herbuste | = | = | Prairies, été |
| Juck | = | = | Forêts, printemps |
| Racine de terre | 5 CO | Limitée | Prairies, été |
| Racine des tombes | = | = | Clairières et cimetières, automne et hiver |
| Rouille mouchetée | = | = | Collines, printemps |
| Schlafenkraut | = | = | Prairies, printemps |
| Sobriandre | = | = | Forêt, automne |
| Soude commune | 12/– | Commune | Forêts mixtes, automne et hiver |
| Tarrabeth | = | = | Forêts mixtes, été |
| Valériane | = | = | Forêts mixtes, printemps |
| Varena | = | = | Collines, printemps |

(MSRC 07 l.19-38)

**Hors saison**, une herbe devient plus rare d'un cran. Une Exotique est introuvable. (MSRC 07 l.9)

#### Trouver des herbes › L'Activité Récolter

Entre deux aventures, si tu as Savoir (Herbes). (MSRC 08 l.7, MSRC 08 l.11)

1. **Choisis tes herbes** : de saison, et à une journée de voyage au plus. (MSRC 08 l.11)
2. **Fais un Test de Savoir (Herbes) Accessible (+20).** (MSRC 08 l.13)
3. **Dépense tes DR** en doses. Ce qui reste est perdu. (MSRC 08 l.13)

| Disponibilité | DR par dose |
|---|---|
| Commune | 1 |
| Limitée | 2 |
| Rare | 3 |
| Exotique | 4 |

(MSRC 08 l.15-20)

#### Préparer une herbe › Cru, infusion, cataplasme ou potion

Chaque herbe a ses préparations, et l'effet change de l'une à l'autre. (MSRC 09 l.5)

| Préparation | Compétence | Se garde |
|---|---|---|
| Cru | Aucune | Quelques jours |
| Infusion | Métier (Herboriste) | Des années, si l'herbe est bien séchée |
| Cataplasme | Métier (Herboriste) | Un mois |
| Potion | Métier (Apothicaire) | Un an au moins, en fiole scellée |

(MSRC 09 l.11, MSRC 09 l.15, MSRC 09 l.19, MSRC 09 l.23)

- **Pour nuire**, Métier (Empoisonneur) remplace l'autre Métier. (MSRC 09 l.7)
- **Pour cacher un mauvais goût** : Métier (Cuisinier) ou Métier (Empoisonneur). (MSRC 09 l.23)
- **Donner une préparation déjà faite** : presque tout le monde peut le faire. (MSRC 07 l.11)

#### Les herbes de l'Empire › Soigner une blessure

- **Alfunas**, cataplasme : une dose par jour jusqu'à la guérison, et un os cassé ou déboîté guérit deux fois plus vite. (MSRC 10 l.21, MSRC 10 l.23)
- **Cervolent**, cataplasme : retire 1 État *Hémorragique* sur une blessure récente. Dès la deuxième dose, Test de Résistance Intermédiaire (+0), ou les effets de son infusion. (MSRC 10 l.51, MSRC 10 l.55)
- **Feuille d'araignée**, cataplasme sous un bandage serré : retire 1 État *Hémorragique* par DR au Test de Guérison de qui pose le bandage. Crue, elle en retire 1 si ce Test est réussi. (MSRC 10 l.63, MSRC 10 l.65, MSRC 10 l.67)
- **Juck**, cataplasme : rend 1d10 des Blessures perdues à cause du froid. Une fois par jour. (MSRC 10 l.111, MSRC 10 l.115)
- **Tarrabeth**, cataplasme : fait dormir 24 heures, et le Test de Résistance pour regagner des Blessures devient Très facile (+60) ce jour-là. (MSRC 10 l.175, MSRC 10 l.177)
- **Valériane**, infusion : rend 1 Blessure. Une dose par jour, et rien contre une Blessure Critique. (MSRC 10 l.187, MSRC 10 l.189)

#### Les herbes de l'Empire › Soigner une maladie

- **Gesundheit**, cataplasme frais : Test de Résistance Accessible (+20), et une Blessure Purulente dure un jour de moins par DR. Une fois par jour, jusqu'à la guérison. (MSRC 10 l.89, MSRC 10 l.91)
- **Racine des tombes**, cataplasme : +20 aux Tests de la journée contre une Blessure Purulente, seulement si elle vient d'un mort-vivant qui a le Trait *Infecté*. (MSRC 10 l.123, MSRC 10 l.127)
- **Rouille mouchetée**, crue, contre la Vérole du Tanneur : une dose par jour jusqu'à la guérison donne +10 à tous les Tests liés à la maladie. (MSRC 10 l.137, MSRC 10 l.139)
- **Rouille mouchetée**, potion, une fois la Vérole du Tanneur attrapée : 1d10 jours de maladie en moins par dose. Plus d'une dose par jour donne la Nausée pendant 1d10 heures. (MSRC 10 l.137, MSRC 10 l.141)

#### Les herbes de l'Empire › Dormir, veiller, dessoûler

- **Schlafenkraut**, infusion : sommeil au bout de 2d10 + 10 minutes. Pendant 4 heures, un bruit a deux fois moins de chances de te réveiller. Réveillé avant leur fin : Test de Résistance Intermédiaire (+0), ou 3 États *Exténué*. (MSRC 10 l.155, MSRC 10 l.157)
- **Schlafenkraut**, potion : sommeil au bout de 1d10 minutes, et seulement 2 heures difficiles à réveiller. Un Test de Calme Intermédiaire (+0) y résiste, mais il faut encore un Test de Résistance contre l'État *Exténué*. (MSRC 10 l.155, MSRC 10 l.159, MSRC 10 l.161)
- **Herbuste**, infusion : +10 d'Initiative pendant 1d10 + 4 minutes. Ensuite, Test de Résistance Accessible (+20), ou 1 État *Exténué* par DR d'échec. (MSRC 10 l.101, MSRC 10 l.103)
- **Varena**, crue : pendant 1d10 heures, tu comptes comme au repos tout en restant actif. Si tu te reposes, tu en tires le double. Ensuite, 1 État *Exténué* pendant une heure. (MSRC 10 l.199, MSRC 10 l.201)
- **Sobriandre**, crue : +20 aux Tests de Résistance à l'alcool pendant 24 heures. (MSRC 10 l.165, MSRC 10 l.167)

**Le Trait *Immunité (Poison)*** annule la schlafenkraut, et évite l'*Exténué* de l'herbuste sans en ôter le bienfait. (MSRC 10 l.103, MSRC 10 l.161)

#### Les herbes de l'Empire › La magie

- **Feuille de mage**, mangée dans la semaine de sa récolte : +10 à ton prochain Test d'Incantation. Pour chaque dose de plus dans la journée, lance 1d10 : elle ne fait rien si tu obtiens le nombre de doses déjà prises, ou moins. (MSRC 10 l.75, MSRC 10 l.77)
- **Aromage**, infusion : −10 à tes Tests d'Incantation, et +10 à tes Tests contre la magie qui te vise, pendant 10 heures moins ton Bonus d'Endurance. (MSRC 10 l.33, MSRC 10 l.35)
- **Aromage**, potion : les mêmes effets pendant une heure. En plus, ni la Seconde vue ni rien d'autre ne voit de magie sur toi, tant que tu n'en fais pas. (MSRC 10 l.33, MSRC 10 l.37)

### Preuves

> Le chapitre 2 décrit les herbes de l'Empire telles que compilées par Hortensia Flaquepeton dans *La Concordance générale des herbes communes selon les régions*. Seul le volet « maladies » est extrait ici ; l'aspect Guérison des blessures renvoie à `competences.md § Guérison`.

### Préparations — cru, infusion, cataplasme, potion (`MSRC 09 l.3-23`)

Une herbe a une ou plusieurs préparations, chacune avec ses effets. La Compétence de préparation est exigée du groupe, pas de celui qui prend la dose :

| Préparation | Compétence | Réf |
|---|---|---|
| Cru | aucune | `MSRC 09 l.23` |
| Infusion | Métier (Herboriste) | `MSRC 09 l.15` |
| Cataplasme | Métier (Herboriste) | `MSRC 09 l.11` |
| Potion | Métier (Apothicaire) | `MSRC 09 l.19` |

> « Des traitements ou des poisons à base de plantes préparés correctement peuvent être administrés par quasiment n'importe qui, et nécessitent rarement des Compétences spéciales. » — `MSRC 07 l.11`

Non modélisés : la voie Métier (Empoisonneur) des préparations nocives (`MSRC 09 l.7`), la conservation des préparations, les outils professionnels.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiespreparations-cru-infusion-cataplasme-potion-msrc-09-l-3-23)

### Table récapitulative — Herbes à usage médical

| Herbe | Préparation | Maladie/symptôme ciblé | Effet | Disponibilité | Saison | Coût |
|---|---|---|---|---|---|---|
| Gesundheit | Cataplasme | Blessure Purulente | Test Résistance Accessible (+20) ; −1 jour par DR ; 1 fois/jour | Limitée | Hiver, Printemps | 15/– |
| Racine des Tombes | Cataplasme | Blessure Purulente (créature mort-vivante) | +20 à tous les Tests de résistance à la blessure pendant 1 journée | Rare | Automne, Hiver | 5 CO |
| Rouille Mouchetée | Cru (dose/jour) | Vérole du Tanneur | +10 à tous les Tests liés à la maladie | Rare | Printemps | 2 CO |
| Rouille Mouchetée | Potion | Vérole du Tanneur | −1d10 jours de durée par dose ; >1 dose/jour → Nausée 1d10 h | Rare | Printemps | 2 CO |
| Juck | Cataplasme | Blessures d'Exposition au froid | 1d10 Points de Blessure regagnés, 1 fois/jour | Limitée | Printemps | 1 CO |

---

### Gesundheit (`MSRC 10 l.89-94`)

**Préparation :** Cataplasme.

**Maladie ciblée :** Blessure Purulente.

> « Un cataplasme de feuilles de gesundheit appliqué sur une Blessure Purulente (WFJDR, p. 186) permet au patient de faire un Test de Résistance Accessible (+20) en réduire la durée d'un jour par DR obtenu. Cette opération peut être réalisée seulement une fois par jour, avec un cataplasme frais à chaque fois, et ce jusqu'à ce que la blessure cesse d'être Purulente. »

**Disponibilité** : Limitée. **Saison** : Hiver, Printemps. **Emplacement** : Forêts mixtes. **Coût** : 15/–.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesgesundheit-msrc-10-l-89-94)

---

### Racine des Tombes (`MSRC 10 l.107-129`)

**Préparation :** Cru (sève sur une arme, poison des Mort-vivants : Résistance Complexe (–10) ou *Empoisonné*, `MSRC 10 l.123`), Cataplasme, Potion (pâleur cadavérique et peau froide au toucher pendant 1d10+2 heures, `MSRC 10 l.129`, sans effet de règle).

**Maladie ciblée :** Blessure Purulente causée par une créature **Mort-vivante** portant le Trait Infecté.

> « Un cataplasme de racine des tombes, appliqué à une Blessure Purulente causée par une créature Mort-vivante qui a le Trait Infecté, donne au patient un bonus de +20 à tous les Tests qu'il pourra faire pour résister à sa blessure pendant la journée. Il n'a aucun effet sur les Blessures Purulentes provoquées par des créatures qui ne sont pas mort-vivantes. »

**Disponibilité** : Rare. **Saison** : Automne, Hiver. **Emplacement** : Clairières, Cimetières. **Coût** : 5 CO.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesracine-des-tombes-msrc-10-l-107-129)

---

### Rouille Mouchetée (`MSRC 10 l.141-151`)

**Préparation :** Cru (dose quotidienne) ou Potion.

**Maladie ciblée :** Vérole du Tanneur.

> **Forme crue :** « Si le patient reçoit une dose par jour jusqu'à ce qu'il soit guéri, il bénéficie d'un bonus de +10 à tous les Tests en lien avec la maladie. »
>
> **Forme potion :** « [Elle] peut être utilisée pour la traiter une fois qu'elle est là. Chaque dose réduit la durée de la maladie de 1d10 jours. Prendre plus d'une dose par jour provoque des Nausées (WFJDR, p. 189) pendant les 1d10 heures suivantes. »

*Note :* la potion ne prévient pas la maladie ; elle la traite uniquement après contraction. Les *Nausées* viennent dès la deuxième potion de la journée.

**Disponibilité** : Rare. **Saison** : Printemps. **Emplacement** : Collines. **Coût** : 2 CO.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesrouille-mouchetee-msrc-10-l-141-151)

---

### Juck (`MSRC 10 l.109-115`)

**Préparation :** Cru (démangeaison : –20 à tous les Tests pendant 2d10+40 minutes, `MSRC 10 l.113`) ou Cataplasme.

> **Cataplasme :** « Une dose soigne 1d10 Points de blessure perdus lors d'une Exposition à de basses températures (WFJDR, p. 181). Ce traitement peut être appliqué une fois par jour. »

Seules les Blessures que l'Exposition au froid a coûtées se regagnent, dans la limite de celles qui manquent encore ; un soin d'une autre cause ramène ce compte à ce qui manque.

> **S'en remettre :** « Un Test de **Force Mentale Intermédiaire (+0)** peut être réalisé pour ignorer la démangeaison pendant 10 minutes : un seul DR obtenu réduit le malus de 10, obtenir au moins deux DR annule le malus deux DR. » — `MSRC 10 l.113`

Le Test se tente tant que la démangeaison agit, son malus pesant sur lui aussi ; son effet ne survit pas à elle. Réussi ou raté, il vaut pour ses 10 minutes et ne se retente qu'ensuite (valeur maison : le livre ne dit rien d'un nouvel essai). En combat, il prend l'Action (valeur maison : le livre n'en dit rien ; un État se retire de même, `LDB 16 l.66`).

**Disponibilité** : Limitée. **Saison** : Printemps. **Emplacement** : Forêts. **Coût** : 1 CO.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesjuck-msrc-10-l-109-115)

---

### Schlafenkraut (`MSRC 10 l.153-161`)

**Préparation :** Infusion ou Potion.

- Infusion : sommeil 2d10+10 minutes après la prise ; réveillé pendant les quatre premières heures, Résistance Intermédiaire (+0) ou trois États *Exténué*.
- Potion : sommeil 1d10 minutes après la prise, réveil difficile deux heures.

> « Un Personnage peut résister aux effets de la potion en faisant un Test de Calme Intermédiaire (+0). Même s'il est réussi, un Test de Résistance est nécessaire pour échapper à l'État Exténué. Le Trait Immunité (Poison) annule complètement les effets de la schlafenkraut. »

**[au MJ]** : ni le moment du Test de Calme, ni le nombre d'États *Exténué* de qui résiste. Valeur maison révisable : à la prise, et trois États comme l'infusion.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesschlafenkraut-msrc-10-l-153-161)

---

### Autres herbes de l'Empire (`MSRC 10 l.7-201`)

| Herbe | Préparation | Effet | Réf |
|---|---|---|---|
| Agurk | Infusion | Résistance Intermédiaire (+0) ou Dextérité –20 pendant trois heures | `MSRC 10 l.11` |
| Agurk | Potion | 2 États *Empoisonné*, à la Difficulté Complexe (–10) | `MSRC 10 l.13` |
| Alfunas | Cataplasme | Temps de guérison d'un os cassé ou disloqué divisé par deux, une dose par jour | `MSRC 10 l.23` |
| Aromage | Infusion | –10 à l'Incantation et +10 pour résister à la magie, 10 – BE heures | `MSRC 10 l.35` |
| Aromage | Potion | Les mêmes effets une heure ; invisible à la Seconde vue | `MSRC 10 l.37` |
| Cervolent | Infusion | Résistance Intermédiaire (+0) ou –10 en Intelligence et Force Mentale, 2d10+4 heures, une dose à la fois | `MSRC 10 l.53` |
| Cervolent | Cataplasme | Retire 1 État *Hémorragique* ; dès la deuxième dose, le Test de l'infusion | `MSRC 10 l.55` |
| Feuille d'araignée | Cataplasme | Retire 1 État *Hémorragique* par DR du Test de Guérison de qui pose le bandage | `MSRC 10 l.65` |
| Feuille d'araignée | Cru | Retire 1 État *Hémorragique* si ce Test réussit | `MSRC 10 l.67` |
| Feuille de mage | Cru | +10 au prochain Test d'Incantation ; dose suivante : 1d10, sans effet s'il ne dépasse pas les doses du jour | `MSRC 10 l.77` |
| Herbuste | Infusion | Initiative +10 pendant 1d10+4 minutes, puis Résistance Accessible (+20) ou 1 État *Exténué* par niveau d'échec | `MSRC 10 l.103` |
| Sobriandre | Cru | Résistance à l'Alcool +20 pendant 24 heures | `MSRC 10 l.167` |
| Tarrabeth | Cataplasme | Sur une blessure : 24 heures de sommeil, et la récupération du jour se teste à Très Facile (+60) | `MSRC 10 l.177` |
| Tarrabeth | Étalée sur une arme | Blessé : Résistance Intermédiaire (+0) ou 1 État *Exténué* | `MSRC 10 l.179` |
| Valériane | Infusion | 1 Point de Blessure, une dose par jour | `MSRC 10 l.189` |
| Varena | Cru | Compte comme du repos, qui double si le Personnage se repose ; après 1d10 heures, 1 État *Exténué* une heure | `MSRC 10 l.201` |

Les États que retire la feuille d'araignée s'ajoutent à ceux du Test de Guérison lui-même, et son bandage serré est compris dans la pose (lecture maison révisable).

Lectures maison révisables :

- alfunas : chaque dose quotidienne retire une journée à la convalescence, sur la plus longue des lésions du patient ;
- cervolent : les doses du cataplasme se comptent sur la journée ;
- varena : la dose vaut une journée de repos, le jour où elle est prise.

Non modélisés : l'invisibilité à la Seconde vue de la potion d'aromage (`MSRC 10 l.37`) et la dose de tarrabeth partagée entre trois flèches (`MSRC 10 l.179`), qui enduit ici l'arme employée.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesautres-herbes-de-l-empire-msrc-10-l-7-201)

---

## Herbes qui empoisonnent — MSRC 06-10

### Règle

#### Les herbes qui nuisent › Une herbe à faire avaler

- **Agurk**, vapeurs d'infusion : Test de Résistance Intermédiaire (+0), ou −20 de Dextérité pendant 3 heures. (MSRC 10 l.9, MSRC 10 l.11)
- **Agurk**, potion : 2 États *Empoisonné*, contre lesquels on fait un Test de Résistance Complexe (−10). (MSRC 10 l.9, MSRC 10 l.13)
- **Cervolent**, infusion : Test de Résistance Intermédiaire (+0), ou −10 aux Tests d'Intelligence et de Force Mentale pendant 2d10 + 4 heures. Une dose de plus ne change rien. (MSRC 10 l.51, MSRC 10 l.53)
- **Son goût amer** se remarque dans une boisson par un Test de Perception Complexe (−10). (MSRC 10 l.53)
- **Racine des tombes**, potion : pâleur de cadavre et peau froide pendant 1d10 + 2 heures, rien d'autre. (MSRC 10 l.123, MSRC 10 l.129)

**Le Trait *Immunité (Poison)*** annule l'agurk et le cervolent. (MSRC 10 l.11, MSRC 10 l.53)

#### Les herbes qui nuisent › Une herbe sur la peau <!-- 4e -->

**Juck**, sève crue : au bout de 1d10 minutes, démangeaison et −20 à tous les Tests pendant 2d10 + 40 minutes. (MSRC 10 l.111, MSRC 10 l.113)

**Pour l'oublier 10 minutes** : Test de Force Mentale Intermédiaire (+0). 1 DR réduit ce malus de moitié, 2 DR l'annulent. (MSRC 10 l.113)

#### Les herbes qui nuisent › Une herbe sur une arme

- **Racine des tombes**, sève crue, contre les morts-vivants : Test de Résistance Complexe (−10), ou 1 État *Empoisonné*. (MSRC 10 l.123, MSRC 10 l.125)
- **Tarrabeth** : qui est blessé fait un Test de Résistance Intermédiaire (+0), ou prend 1 État *Exténué*. Une dose suffit à une arme, ou à trois flèches ou carreaux. (MSRC 10 l.179)

### Preuves

> « Inhaler les vapeurs d'une infusion d'agurk provoque de légers tremblements (Dextérité –20) pendant trois heures, sauf si le Personnage réussit un Test de **Résistance Intermédiaire (+0)** ou s'il est immunisé au poison. » — `MSRC 10 l.11`

> « Sous forme de potion, l'agurk est un poison potentiellement mortel. Elle inflige 2 États *Empoisonné*, qui peuvent être combattus par un Test de **Résistance Complexe (–10)**. » — `MSRC 10 l.13`

> « Le cervolent est une neurotoxine très légère. Son infusion a un goût amer, et, si elle est ajoutée à une boisson, son goût pourra être détecté par un Test de **Perception Complexe (–10)**. Un Personnage qui boit une infusion de cervolent doit réussir un Test de **Résistance Intermédiaire (+0)** ou subir un malus de –10 à ses jets d'Intelligence et de Force mentale pendant 2d10+4 heures. Une personne ne peut recevoir qu'une dose à la fois ; toute dose supplémentaire est sans effet. Le Trait Immunité (Poison) annule complètement les effets du cervolent. » — `MSRC 10 l.53`

> « Cette herbe est surtout utilisée pour faire des farces, et elle est particulièrement appréciée des enfants des campagnes. Ils frottent un peu de la sève des feuilles sur la peau de leur pauvre victime, et 1d10 minutes plus tard, la zone touchée commence à la démanger de façon incontrôlable. Le Personnage subit alors un malus de –20 à tous ses Tests pendant 2d10 + 40 minutes, à cause de la distraction que provoquent la démangeaison et le besoin de se gratter. Un Test de **Force Mentale Intermédiaire (+0)** peut être réalisé pour ignorer la démangeaison pendant 10 minutes : un seul DR obtenu réduit le malus de 10, obtenir au moins deux DR annule le malus deux DR. » — `MSRC 10 l.113`

> « Étalée sur une arme, la sève coagulée issue du tubercule de cette plante est nocive pour les créatures qui ont le Trait Mort-vivant, et leur inflige un État *Empoisonné* si elles ne réussissent pas un Test de **Résistance Complexe (–10)**. » — `MSRC 10 l.125`

> « Assez étrangement, toute personne qui consomme une potion de racine de tombes préparée correctement devient soudain d'une pâleur cadavérique, et sa peau devient froide au toucher pendant 1d10+2 heures. Si la potion a d'autres effets plus utiles, la plupart des herboristes l'ignorent. » — `MSRC 10 l.129`

> « Étalée sur une lame, ou, comme c'est plus souvent le cas, sur la pointe d'une flèche, la dose sera trop petite pour provoquer un lourd sommeil, utilisation pour laquelle la plante est connue. Cependant, les personnes blessées par une arme ainsi préparée se sentiront quand même terriblement fatiguées, et devront réussir un Test de **Résistance Intermédiaire (+0)** ou subir un État *Exténué*. Une dose de tarrabeth peut être appliquée sur une seule arme, ou trois flèches ou carreaux. » — `MSRC 10 l.179`

---

## Guérison et soins (renvoi)

**Sources RAW** : `LDB 09 l.262-269` (compétence Guérison), `LDB 10 l.176-182` (Talent Chirurgie), `LDB 41 l.?` (Bénédiction de Convalescence), `LDB 42 l.?` (Miracle Amère Catharsis)

### Règle

#### Se soigner › Soigner un malade

**Un Test de Guérison** reconnaît la maladie. (LDB 09 l.258)

**Chaque journée entière à tes soins** retire 1 jour à la maladie. Il en reste toujours au moins 1. (LDB 09 l.265)

**Pour ne pas l'attraper**, fais un Test de Guérison dans la journée. (LDB 09 l.265)

- **Réussi** : tu es protégé ce jour-là, et une autre personne par DR. (LDB 09 l.265)
- **−6 DR ou pire** : le malade gagne une *Infection mineure*. (LDB 09 l.263)

### Preuves

- **Compétence Guérison** : Test réussi → protège le soignant pour ce jour ; chaque DR protège en outre un autre Personnage qui rencontre le patient ce même jour (`LDB 09 l.265`). Chaque journée complète aux bons soins : **durée maladie −1 (minimum 1)**. Échec stupéfiant : le patient contracte *Infection Mineure*.
- **Talent Chirurgie** : requis pour percer les Bubons (voir § Symptôme Bubons).
- **Talent Résistance (Maladie)** (`LDB 10`) : réussir automatiquement le premier Test de résistance à la Maladie, une fois par séance.
- **Bénédiction de Convalescence** (`LDB 41`) : réduire la durée d'une maladie active d'une journée. Une seule fois par maladie et par personne.
- **Miracle Amère Catharsis** (`LDB 42`) : aspire un poison ou une maladie, la retirant **complètement** de l'organisme.

→ Détails dans `competences.md § Guérison`.

---

## Règle optionnelle « maladie-mode »

Implémentée dans le store (`rule('maladie-mode')`) — contrôle l'activation des tests de Contraction en fin de combat :

| Valeur | Comportement |
|---|---|
| `'full'` | RAW complet : Infection Mineure post-critique (Très Facile +60) + Infecté (Facile +40) + Rongeur (Accessible +20) |
| `'off'` | Aucune contraction post-combat automatique (tous les tests supprimés) |
| *(autre)* | Infecté/Rongeur/Maladie(Type) actifs, mais **pas** l'Infection Mineure post-critique |

Source du choix : `LDB 20 l.33-35` (« Utiliser les maladies »).

---

---

## Voir aussi

- `docs/raw/4e/etats.md` — États Exténué / Inconscient / Sonné / Empoisonné / À Terre
- `docs/raw/4e/traumatisme.md` — Blessures critiques, Blessure Purulente post-critique (l.382), soins de blessures
- `docs/raw/4e/competences.md § Guérison` — règles de soins journaliers, réduction de durée, Chirurgie
- `docs/raw/4e/combat.md § Traits de créature` — Infecté, Maladie (Type) (LDB 85)
- `src/engine/disease.ts` — moteur pur
- `src/data/maladies.json` — données app-owned (9 maladies LDB 20 + MSRC Colique/Vers de carie/Vers du Reik)
- `Source/Warhammer v4 - 2.0 Mort sur le Reik Compagnon/16 - CHAPITRE 14 - Maladies transmises par l'eau.md` — maladies aquatiques + parasites + tableaux d'exposition
- `Source/Warhammer v4 - 2.0 Mort sur le Reik Compagnon/10 - Herbes de l'Empire.md` — herbes médicinales (Gesundheit, Racine des Tombes, Rouille Mouchetée)

---

<!-- MDG-INTEGRATION -->

## Maladies à bord — contagion et tonneaux contaminés (MDG)

**Sources RAW** : `MDG 75 l.3-8`

La promiscuité à bord et la mauvaise qualité de la nourriture et de la boisson font qu'une maladie se répand vite dans un équipage. Deux règles de contagion spécifiques au navire s'ajoutent au cycle de maladie standard du LDB :

- **Symptôme toux et éternuements à bord** : si un membre d'équipage souffre d'une maladie comportant le symptôme *toux et éternuements*, **tout le monde à bord y est exposé** (et non seulement l'environnement immédiat comme dans la règle générale du LDB chap. 20).
- **Tonneau d'eau contaminé** : un membre d'équipage atteint de *peste noire*, de *flux sanglant*, de *courante galopante* ou de *vérole urticante* qui boit dans un tonneau d'eau doit effectuer un Test de **Résistance Intermédiaire (+0)** ; en cas d'échec, le tonneau devient une **source de contagion** pour quiconque y boit ensuite. La *petite bière* échappe à cette règle.

> « Si un membre d'équipage souffre d'une maladie comportant le symptôme toux et éternuements, tout le monde à bord y est exposé. » — `MDG 75 l.7`

> « Si un membre d'équipage souffrant de la *peste noire*, du *flux sanglant*, de la *courante galopante* ou de la vé*role urticante* boit dans un tonneau d'eau, il doit effectuer un Test de **Résistance Intermédiaire (+0)**. En cas d'échec, le tonneau devient une source de contagion pour quiconque boit dedans ensuite. La *petite bière* n'est pas soumise à cette règle. » — `MDG 75 l.8`

**Dans le jeu**, l'équipage PNJ constitue un porteur collectif de maladies (`CampaignVessel.porteurDeLEquipage`). Il utilise la Résistance maison `mer-resistance-de-l-equipage` et joue un Test par heure entamée pour tout l'effectif. Pendant la navigation et le repos à bord, un équipage contagieux expose chaque Personnage à bord, et un Personnage contagieux expose aussi l'équipage. `LDB 20 l.200` `MDG 75 l.7` Seuls la Toux et les Éternuements l'atteignent : une maladie qui passe par contact (`contagionParContact`) ne va ni à lui ni de lui.

Pour le tonneau, chaque porteur d'une maladie déclarée qui contamine l'eau, l'équipage compris, fait le Test de Résistance Intermédiaire (+0). Le lendemain d'un échec, tout porteur qui boit au tonneau est exposé. `MDG 75 l.8`

**Voir aussi** : [Symptômes — 12 kinds LDB 20](#symptômes--12-kinds-ldb-20) (Toux et Éternuements) ; [Litanie de la Pestilence — 9 maladies LDB](#litanie-de-la-pestilence--9-maladies-ldb) (peste noire / flux sanglant / courante galopante / vérole urticante) ; [Provisions et privations en mer — eau, rations, faim (MDG)](#provisions-et-privations-en-mer--eau-rations-faim-mdg) (petite bière) ; `docs/raw/4e/etats.md`.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesmaladies-a-bord-contagion-et-tonneaux-contamines-mdg)

---

## Mal de mer (maladie MDG)

**Sources RAW** : `MDG 75 l.10-21`

Maladie spécifique de la navigation. La plupart des gens en souffrent à leur première sortie en mer, mais s'y accoutument à force de naviguer ; les **elfes y sont immunisés** (au grand agacement des marins nains). Sa Contraction repose sur deux déclencheurs (premier voyage ; mauvais temps), et sa Durée distingue **deux formes** (manque d'expérience ; océan déchaîné / autre effet temporaire) par la fréquence des Tests.

**Contraction** — les Personnages elfes sont immunisés ; pour les autres, éviter le mal de mer exige de réussir :
- un Test de **Résistance Complexe (−10)** lors d'un **premier** voyage en mer ;
- un Test de **Résistance Intermédiaire (+0)** par **mauvais temps** (Vent violent ou plus).

**Durée** :
- forme « manque d'expérience » : Test de **Résistance Intermédiaire (+0)** **après chaque jour** passé en mer ; un succès rend le Personnage définitivement immunisé à cette forme ;
- forme « océan déchaîné / effet temporaire » : Test de **Résistance Intermédiaire (+0)** **par heure**.

**Symptômes :** malaise, nausée.

> « les Personnages elfes sont immunisés au mal de mer. » — `MDG 75 l.14`

> « Un Test de **Résistance Complexe (-10)** s'ils entreprennent pour la première fois un voyage en mer » — `MDG 75 l.16`

> « Pour le mal de mer parce que l'océan est déchaîné ou à cause d'un autre effet temporaire, effectuez un Test de **Résistance Intermédiaire (+0)** par heure. » — `MDG 75 l.19`

> « **Symptômes :** malaise, nausée. » — `MDG 75 l.21`

**Voir aussi** : [Symptômes — 12 kinds LDB 20](#symptômes--12-kinds-ldb-20) (Malaise → Exténué, Nausée → Sonné) ; [Cycle de vie d'une maladie](#cycle-de-vie-dune-maladie) ; `docs/raw/4e/etats.md`.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesmal-de-mer-maladie-mdg)

---

## Scorbut (maladie de privation MDG)

**Sources RAW** : `MDG 75 l.23-33`

Maladie de **privation prolongée** qui frappe ceux qui restent longtemps en mer **sans nourriture correcte**. Progression narrative : fatigue / faiblesse / ennui, puis saignements spontanés et sang trop fluide (plaies ouvertes), enfin fragilisation des os et chute des dents.

**Contraction :** pour **chaque mois passé sans nourriture correcte**, le Personnage effectue un Test de **Résistance Intermédiaire (+0)** ; en cas d'échec, il contracte le scorbut. **Mitigation** — s'il mange régulièrement de la **soupe de chou fermenté**, le Test devient **Résistance Facile (+40)** pour ne pas contracter la maladie.

**Durée :** persiste jusqu'à **1d10 jours après avoir recommencé à manger régulièrement des fruits et des légumes frais** (la durée ne s'écoule pas tant que le régime n'est pas corrigé).

**Symptômes :** blessé, intoxication alimentaire, malaise, nausée. En outre, **1 % de chances de perdre une dent chaque jour**.

> « pour chaque mois passé sans nourriture correcte, le Personnage doit effectuer un Test de **Résistance Intermédiaire (+0)**. En cas d'échec, il a contracté le scorbut. Si le Personnage mange régulièrement de la soupe de chou fermenté, il effectue un Test de **Résistance Facile (+40)**  pour ne pas contracter la maladie. » — `MDG 75 l.29`

> « la maladie persiste jusqu'à 1d10 jours après avoir recommencé à manger régulièrement des fruits et des légumes frais. » — `MDG 75 l.31`

> « **Symptômes :** blessé, intoxication alimentaire, malaise, nausée. 1 % de chances de perdre une dent chaque jour. » — `MDG 75 l.33`

**Dans le jeu** : « nourriture correcte » est un vivre frais, mangé à la cale par l'équipage collectif comme par un Personnage à bord, ou un repas pris par un Personnage. Chaque porteur à bord, Personnage ou équipage collectif, compte ses jours sans vivre frais et fait le Test de contraction au jour de mer où ce compte tombe sur un multiple de 30, jour par jour comme en voyage rapide, où la traversée s'arrête à ce jour pour le jouer avant l'accostage. Le Test est Facile (+40) si le porteur a mangé de la soupe de chou fermenté au moins 15 jours de ce mois. `MDG 75 l.29` Un jour de vivre frais remet les deux compteurs à zéro. La Durée du scorbut décompte un jour par jour de vivre frais mangé, quel que soit le découpage de l'horloge ; à quai, l'équipage mange à terre et chaque jour franchi lui compte un jour de frais. `MDG 75 l.31`

**Voir aussi** : [Provisions et privations en mer — eau, rations, faim (MDG)](#provisions-et-privations-en-mer--eau-rations-faim-mdg) (soupe de chou fermenté ; biscuits de mer ≠ nourriture correcte) ; [Symptômes — 12 kinds LDB 20](#symptômes--12-kinds-ldb-20) (Blessé, Intoxication Alimentaire, Malaise, Nausée) ; `docs/raw/4e/etats.md`.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesscorbut-maladie-de-privation-mdg)

---

## Provisions et privations en mer — eau, rations, faim (MDG)

**Sources RAW** : `MDG 76 l.3-37`, `MDG 76 l.13-18`, `MDG 79 l.67`

Planifier l'approvisionnement est vital pour un long voyage : l'équipage fournit un dur labeur et a besoin de beaucoup d'eau et de nourriture. Acheter n'importe quelle nourriture du marché risque le désastre, car elle **pourrit vite** ; seules les provisions ci-dessous sont prévues pour tenir en mer.

> « se contenter d'acheter n'importe quelle nourriture disponible sur le marché revient à risquer un désastre lors d'une longue expédition, car elle va vite pourrir. » — `MDG 76 l.5`

Le RAW ne chiffre pas la durée : règle maison `mer-vivres-frais-peremption-jours` (défaut 7 jours après l'embarquement, voisin `LDB 47 l.93-97`, Conservation « ils ne pourriront pas »).

**Consommation et eau** — un tonneau d'eau douce contient **145 litres** ; un membre d'équipage **boit 2 à 3 litres d'eau par jour**. La **petite bière** (un tonneau d'eau + un tonnelet de bière) peut remplacer l'eau : si diluée, elle hydrate et **aide à empêcher la contamination de la boisson** (et échappe à la règle du tonneau contaminé, cf. § Maladies à bord).

> « Un tonneau contient 145 litres d'eau. Un membre d'équipage boit 2 à 3 litres d'eau par jour. » — `MDG 76 l.9`

**Qualité du régime et famine** — les **biscuits de mer** suffisent à **éviter la famine**, mais constituent un **régime très médiocre** (ils ne valent pas une « nourriture correcte » pour le scorbut). Hiérarchie des rations : biscuits de mer < nourriture préservée (viande salée, légumes confits) < soupe de chou fermenté (prévient le scorbut, cf. § Scorbut).

> « Les biscuits de mer suffisent à éviter la famine à bord, mais c'est un régime très médiocre. » — `MDG 76 l.29`

**Table des provisions** (`MDG 76 l.13-18`) — coût / Enc / disponibilité :

| Objet | Coût | Enc | Disponibilité |
|---|---|---|---|
| Tonneau d'eau douce | 8/6 | 9 | Commune |
| Tonneau de petite bière | 11/– | 9 | Commune |
| Ration de biscuits de mer (1 jour) | 1/– | 0 | Commune |
| Ration de nourriture préservée (1 jour) | 2/– | 0 | Commune |
| Ration de soupe de chou fermenté (1 jour) | 3/– | 0 | Limitée |

**Avarie des provisions** — pendant un long voyage, la nourriture peut moisir ou être infestée par la vermine : l'événement de bord **Pénurie de nourriture** gâte alors **la moitié des provisions à bord**.

> « Pénurie de nourriture. La nourriture a moisi ou a été infestée par de la vermine pendant le voyage. La moitié des provisions à bord sont gâtées. » — `MDG 79 l.67`

**Dans le jeu** : le RAW ne dit pas d'où vient le repas d'un Personnage en mer ; arbitrage du 2026-11-22 (#4453) : à bord en mer, les Personnages mangent les vivres de la cale comme l'équipage et boivent l'eau de ses tonneaux, quand le navire les suit ; leurs rations portées ne servent qu'à terre. L'équipage mange le jour, les Personnages à leur entretien, après minuit : à court, l'équipage a mangé avant eux. Le voyage rapide avance alors jour par jour, pour le même résultat. Le dernier jour de mer se mange à la cale avant l'accostage, et qui ce repas mène à un multiple de 30 jours sans vivre frais y fait son Test de scorbut. `MDG 76 l.5`, `LDB 18 l.340`

**Voir aussi** : [Scorbut (maladie de privation MDG)](#scorbut-maladie-de-privation-mdg) (soupe de chou fermenté ; biscuits ≠ nourriture correcte) ; [Maladies à bord — contagion et tonneaux contaminés (MDG)](#maladies-à-bord--contagion-et-tonneaux-contaminés-mdg) (tonneau d'eau / petite bière) ; `docs/raw/4e/deplacement.md` (le voyage lui-même). Hors domaine : modificateurs de Moral liés à la nourriture (frais au-dessus des rations / biscuits seuls / ration insuffisante) — `MDG 74 l.26`, `MDG 74 l.36`, `MDG 74 l.41`.

**Implémente :** [État calculé](../implemente.generated.md#4emaladiesprovisions-et-privations-en-mer-eau-rations-faim-mdg)

