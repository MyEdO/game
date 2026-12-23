# Atlas RAW — Déplacement & Voyage (hors combat)

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite sa source `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : voir [`sources.md`](../sources.md).
>
> **Périmètre de ce fichier** : Mouvement hors combat (règles générales), voyage entre lieux, montures
> et véhicules, Encombrement et fatigue de voyage, poursuites, Calendrier Impérial (le compte des jours),
> essences des forêts du Reikland traversées.
> Les règles de Charge, Désengagement, Fuite, Escalade, Saut et Chute *en combat* sont dans
> [`combat.md`](combat.md) §§ correspondants — ce fichier les renvoie sans les re-transcrire.
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Tableau des Mouvements (valeurs de base)](#tableau-des-mouvements)
- [Course hors combat (sprint)](#course-hors-combat)
- [Escalade, Saut, Chute — voir combat.md](#escalade-saut-chute)
- [Voyage à pied : vitesse, durée, marche forcée](#voyage-à-pied)
- [Forêts du Reikland (couleur locale) : les essences](#forêts-du-reikland-couleur-locale)
- [Transports payants : Diligence, Barge, Fiacre, Ferry](#transports-payants)
- [Monter et conduire](#monter-et-conduire)
- [Montures : allures, endurance, incidents, sellerie](#montures)
- [Véhicules tirés : conduite, incidents, tableau](#véhicules)
- [Dégâts infligés aux véhicules (EDOC)](#dégâts-infligés-aux-véhicules-edoc)
- [Encombrement et fatigue de voyage](#encombrement-et-fatigue-de-voyage)
- [Se repérer, camper et trouver à manger](#se-repérer-camper-et-trouver-à-manger)
- [Nager](#nager)
- [Péripéties de voyage (LdB)](#péripéties-ldb)
- [Système par Étapes (EDOC — optionnel)](#système-par-étapes-edoc--optionnel)
- [Poursuites](#poursuites)
- [Calendrier Impérial (EDO) : mois, semaine, jours intercalés](#calendrier-impérial-edo)
- [Ramer et tenir la voile](#ramer-et-tenir-la-voile)
- [Navigation fluviale — Tests de Navigation (MSRC)](#navigation-fluviale--tests-de-navigation-msrc)
- [Vent sur un fleuve (MSRC)](#vent-sur-un-fleuve-msrc)
- [Dégâts et Coups Critiques d'un bateau fluvial (MSRC)](#dégâts-et-coups-critiques-dun-bateau-fluvial-msrc)
- [Dangers et accidents du fleuve (MSRC)](#dangers-et-accidents-du-fleuve-msrc)
- [Écluses et péages (MSRC)](#écluses-et-péages-msrc)
- [Voir aussi](#voir-aussi)
- [Implémente](#implémente)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- Navigation maritime — Tests de Navigation (MDG)
- Progression d'un navire (MDG)
- Forcer le rythme et épuisement (MDG)
- Manœuvres et vitesses maximum (MDG)
- Salissures de coque (MDG)
- Météo de la Mer des Griffes (MDG)
- Vents (MDG)
- Orientation et phares (MDG)
- Course-poursuite navale (MDG)
- Collisions de navires (MDG)
- Périls en mer (MDG)
- Détroits et tourbillons (MDG)
- Réparer un navire (MDG)
- Tests d'équipage (MDG)
- Moral de l'équipage (MDG)
- Maladies et provisions en mer (MDG)
- Provisions et équipement de navigation (MDG)
- Longs voyages : résolution et vitesse (MDG)
- Humeur de Manann et événements en mer (MDG)
- Activités en mer (MDG)
- Entretien du navire (Activité en mer) (MDG)
- Commerce maritime (MDG)
- [Voyage en pleine nature : partir — DSLF 107, 108, 110, 111, 115](#voyage-en-pleine-nature--partir--dslf-107-108-110-111-115)
- [Voyage en pleine nature : chaque Étape — DSLF 116, 117, 118](#voyage-en-pleine-nature--chaque-étape--dslf-116-117-118)
- [Voyage en pleine nature : le soir au camp — DSLF 117, 119](#voyage-en-pleine-nature--le-soir-au-camp--dslf-117-119)
- [Voyage en pleine nature : les événements — DSLF 113](#voyage-en-pleine-nature--les-événements--dslf-113)
- [Voyage en pleine nature : ruines, monolithes et tombes — DSLF 114](#voyage-en-pleine-nature--ruines-monolithes-et-tombes--dslf-114)
- [Voyage souterrain — LSS 34 à 37](#voyage-souterrain--lss-34-à-37)
- [Véhicules à vapeur nains — DPG 21, 28 à 30](#véhicules-à-vapeur-nains--dpg-21-28-à-30)
- [Voyager en Sylvanie — SYL 09, 10, 11](#voyager-en-sylvanie--syl-09-10-11)
- [Piloter un dirigeable — EER 014](#piloter-un-dirigeable--eer-014)
- [Le Carroburg, bateau de la Marine — EER 066](#le-carroburg-bateau-de-la-marine--eer-066)

---

## Tableau des Mouvements

**Source :** LDB 15 l.19-31

Le Tableau des Mouvements donne la distance couverte *en mètres* pour un tour de combat selon la
caractéristique **M** (Mouvement). Pour le voyage, les valeurs de marche/course en mètres/tour
*ne sont pas directement utilisées* — seul **M exprimé en km/h** sert (voir § Voyage à pied).

| Mouvement | Marche (m/tour) | Course (m/tour) |
|:---------:|:---------:|:--------:|
| 0 | 0 | 0 |
| 1 | 2 | 4 |
| 2 | 4 | 8 |
| 3 | 6 | 12 |
| 4 | 8 | 16 |
| 5 | 10 | 20 |
| 6 | 12 | 24 |
| 7 | 14 | 28 |
| 8 | 16 | 32 |
| 9 | 18 | 36 |
| 10 | 20 | 40 |

**Grille (option)** : cases de 3 cm = 2 m en jeu. M 4 = 4 cases par tour. LDB 15 l.12.

> **Règle :** si M = 4, Marche = 4×2 = 8 m, Course = 4×4 = 16 m.
> Formule généralisée : Marche = M×2, Course = M×4.

**Voir aussi :** [`combat.md`](combat.md) § Déplacement en combat pour Charge, Mouvement du tour
et options d'Action.

---

## Course hors combat

**Source :** LDB 15 l.41 (section « Course »)

Utiliser son Action pour courir : Test **Athlétisme Accessible (+20)**.
- Distance couverte EN PLUS du Mouvement normal : **Mouvement de Course + DR** mètres.
- Exemple : M 4, DR +2 → 16 + 2 = 18 m supplémentaires.
- Exemple : M 4, DR −2 → 16 − 2 = 14 m supplémentaires.

---

## Escalade, Saut, Chute

Ces règles s'appliquent en et hors combat.
→ Voir [`combat.md`](combat.md) § Escalade, Saut et Chute (transcription complète là-bas).

---

## Voyage à pied

### Règle

#### La route › Distance par jour

**Ta vitesse.** Le Mouvement du plus lent du groupe, en kilomètres à l'heure. (LDB 51 l.193)

**Ta journée.** 6 heures de route, pauses comprises. Avec un Mouvement de 4, cela fait 24 km. (LDB 51 l.195)

**Aller plus vite ou plus loin.** Test de Résistance. Raté : 1 État Exténué, 2 si tu es trop chargé. (LDB 51 l.195)

### Preuves

### Vitesse

**Source :** LDB 51 l.192-193

> « Utilisez le Déplacement pour déterminer la vitesse du voyage en kilomètre par heure. Ainsi,
> si le Déplacement le plus lent d'un groupe est de 3, il voyagerait approximativement à 3
> kilomètres par heure. »

- **Vitesse (km/h) = M du personnage le plus lent du groupe.**
- M est le **M effectif** (après pénalités d'Encombrement, voir § Encombrement).
- LDB 05 l.449 (définition du Mouvement) dit la même chose : « À plus long terme, il indique
  combien de kilomètres par heure vous pouvez aisément parcourir à pied. »

### Heures de marche par jour sans Test

**Source :** LDB 51 l.195

> « En prenant en compte les temps de repos, les arrêts nécessaires et une topographie standard,
> un groupe peut voyager l'équivalent de **6 heures par jour** sans avoir besoin de Tests de
> Résistance. »

### Marche forcée (au-delà de 6 h/j)

**Source :** LDB 51 l.195

> « S'il voyage plus rapidement ou plus loin, donnez un État *Exténué* à ceux échouant à ce Test,
> et un État *Exténué* supplémentaire si le Personnage est Encombré (voir page 293). »

- Test : **Résistance** (LDB 51 l.195). Sa Difficulté n'est pas nommée : **Intermédiaire (+0) déduite**,
  valeur `maison` de `regles.json › temps-de-voyage` (un Test que le MJ ne modifie pas, LDB 12 l.9 et l.137, se joue
  sans modificateur, Intermédiaire au Tableau, LDB 12 l.148 ; défaut des Tests opposés, LDB 12 l.166, et du Combat,
  LDB 13 l.118).
- Échec → +1 Exténué.
- Échec + Surchargé → +2 Exténué : le +1 de LDB 51 l.195 est celui de LDB 61 l.33, compté une fois (pose générique,
  `extenueSupplementaire` d'`encumbranceTiers.json`).
- Plafond journalier de marche forcée : **non défini par le canon** (paramétrable en jeu : 10 h/j
  par défaut).

### Barges et courant

**Source :** LDB 51 l.197

> « La vitesse d'une barge peut augmenter ou diminuer jusqu'à 30 % si elle est en aval ou en
> amont, si vous jugez que c'est approprié. »

---

## Forêts du Reikland (couleur locale)

**Source :** LDB 52 l.73

> « Des kilomètres de chênes, de pins, d'ormes et de hêtres vertigineux non cartographiés
> dissimulent bien plus que des bandits désespérés et des animaux sauvages. »

- Les quatre essences des forêts du Reikland : chêne, pin, orme, hêtre.

## Vorbergland (couleur locale)

**Source :** LDB 52 l.26

> « Plus au sud, les arbres se dispersent sur les plaines et les collines exposées du fertile
> Vorbergland qui s'étend entre la forêt de Reikwald et les dangereuses Montagnes Grises »

- Les milieux du Vorbergland : plaines (`prairie`) et collines (`colline`), lus par les créatures que le
  livre y place (basilic, LDB 79 l.11 ; peau-de-loup, ZI 07 l.81). MyEdO/game#6550

---

## Transports payants

### Règle

#### La route › Diligence et bateau

| Transport | Vitesse | Prix |
|---|---|---|
| Diligence, à l'intérieur | 6 km/h | 2 sous par km |
| Diligence, à l'extérieur | 6 km/h | 1 sou par km |
| Barge, en cabine | 8 km/h | 5 sous par km |
| Barge, sur le pont | 8 km/h | 2 sous par km |
| Fiacre | 6 km/h | 3 sous par quartier |
| Ferry | 4 km/h | 1 sou par 20 mètres |

(LDB 51 l.180-189)

- **Plus rapide** : +1 km/h, et le prix double. (LDB 51 l.178)
- **Plus lent** : −1 km/h, et moitié prix. (LDB 51 l.178)
- **En première classe** : dix fois le prix, ou plus. (LDB 51 l.174)

**Repas, lit et fourrage.** À payer en plus. Pour un long trajet, la diligence et le bateau de voyageurs les comptent dans un forfait. Sur certains bateaux, on dort à bord. (LDB 51 l.170)

**Barge.** Le prix se négocie avec le capitaine. Il baisse beaucoup, parfois jusqu'à rien, si tu travailles à bord et connais le métier. (LDB 51 l.172)

**Arrêts d'une barge.** Seulement dans les villes principales. Ailleurs, il faut convaincre ou soudoyer l'équipage, ou monter sur un cargo. (LDB 51 l.166)

**Courant.** Jusqu'à 30 % plus vite vers l'aval, jusqu'à 30 % moins vite vers l'amont. (LDB 51 l.197)

#### La route › Auberges

**Auberges relais.** Le long des routes principales, souvent une tous les 50 km : une journée à pied par beau temps, une demi-journée à cheval ou en diligence. (EDOC 06 l.65)

#### La route › Péages

**Où.** Sur les routes principales, tous les 30 à 60 km, là où l'on ne peut pas les contourner : pont, gué, défilé. (EDOC 10 l.30)

**Prix.** 1 à 4 sous par jambe qui passe. Bien plus pour un grand pont ou une écluse, souvent moins sur une route très fréquentée. (EDOC 10 l.32)

### Preuves

### Table des Coûts de Trajet

**Source :** LDB 51 l.177-190 (verbatim)

> « Tous les coûts listés ici sont par kilomètre parcouru, et sont seulement des indications
> approximatives. Les diligences et les barges les plus rapides coûtent généralement deux fois
> plus. Les modèles plus lents coûtent deux fois moins cher. Augmentez ou diminuez le Mouvement
> de +/-1 pour des modèles plus rapides ou plus lents. »

| Transport | Déplacement (km/h) | Coût |
|---|:---:|---|
| **Diligence** | 6 | |
| — Intérieur | | –/2 par km |
| — Extérieur | | –/1 par km |
| **Barge** | 8 | |
| — Cabine | | –/5 par km |
| — Pont | | –/2 par km |
| **Fiacre** | 6 | –/3 par quartier |
| **Ferry** | 4 | –/1 par 20 mètres |

Notes d'application :
- Les prix **n'incluent pas** les repas, l'hébergement ou le fourrage. LDB 51 l.170.
- Barge de passagers haut de gamme : peut coûter ×10 ou plus. LDB 51 l.174.
- Passage contre travail, LDB 51 l.172 : « Le coût des voyages sur des barges doit être négocié individuellement avec
  les capitaines. Souvent, un tel passage peut être effectué à un prix franchement réduit, voire même gratuitement, si le
  passager est disposé à travailler et qu'il sait ce qu'il fait. » Règle optionnelle maison `passage-contre-travail`
  (part `passage-contre-travail-part`, défaut 0) : sait ce qu'il fait le passager qui a augmenté Voile ou Ramer selon
  la propulsion du bateau (LDB 09 l.442, l.569-571).

### Contexte narratif

**Source :** LDB 51 l.157-166

- Route : option la plus **dangereuse** mais la moins chère.
- Rivière : souvent plus sûre et relaxante ; les barges n'acceptent pas toujours les escales hors
  des villes principales (pot-de-vin ou persuasion nécessaire). LDB 51 l.166.
- Auberges relais espacées d'environ 50 km (½ journée à cheval, 1 journée à pied). EDOC 06 (ch.3).

### Compagnies de diligences (couleur locale)

**Source :** EDOC 06 l. (ch.3 Les routes et grandes routes)

Les Quatre Saisons, Lignes Rochet, Lignes Cartak (Altdorf), Diligences Flèche rouge (Averheim),
Diligences de la Tour du Roc (Middenheim), Diligences du Loup coureur (Middenheim), Cannon Ball
Express, L'Express impérial (Nuln), Diligences du Tunnel (Talabheim).

---

### Auberges relais et péages

**Source :** EDOC 06 l.65 ; EDOC 10 l.30, l.32

> « Elles sont souvent espacées de cinquante kilomètres, ce qui représente environ une demi-journée de voyage en diligence ou à cheval, ou, pour les plus courageux, une journée complète de voyage à pied par temps raisonnable. »

> « On les trouve généralement tous les 30 à 60 kilomètres, et leur emplacement est choisi pour que les voyageurs ne puissent pas les éviter facilement : sur les ponts ou les chaussées, à proximité des gués, au bout d'un défilé étroit et rocheux, etc. »

> « Le coût d'un péage est généralement de 1 à 4 sous de cuivre par jambe qui traverse, mais peut être beaucoup plus élevé le long des merveilles d'ingénierie, ponts, écluses et autres, disséminées dans l'Empire. »

## Monter et conduire

### Règle

#### En selle › Quand faire un Test

**Aucun Test** pour avancer si tu as Chevaucher pour cet animal. (LDB 09 l.112)

**Test de Chevaucher** pour une course, un terrain dangereux ou un dressage. Aussi pour courir ou sauter, à la place d'Athlétisme, avec le Mouvement de la monture. (LDB 09 l.112, LDB 09 l.114)

**Long trajet pressé.** Le MJ peut demander un Test étendu de Chevaucher : plus la route est longue, plus il faut de DR, et le nombre de Tests dit le temps mis. (LDB 09 l.114)

#### Conduire › Quand faire un Test pour conduire

**Aucun Test** par temps et sur route normaux si tu as Conduite d'attelage. Sans elle, même une manœuvre simple peut en demander un. (LDB 09 l.140)

**Test de Conduite d'attelage** sur une mauvaise route ou par mauvais temps. (LDB 09 l.140)

#### Conduire › Échec Stupéfiant du conducteur

| 1d10 | Ce qui arrive |
|---|---|
| 1–2 | Harnais cassé. Un cheval se libère, et le véhicule ralentit d'autant. |
| 3–5 | Cahots. Chaque passager perd 1 Blessure, et la marchandise fragile peut s'abîmer. |
| 6–8 | Roue brisée. Test de Conduite d'attelage à chaque Round pour éviter l'accident. Sur deux roues, l'accident est certain. |
| 9–10 | Essieu cassé. Le véhicule devient incontrôlable et a un accident. |

(LDB 09 l.142-147) <!-- id: panne-ldb -->

**Accident.** 2d10 Dégâts à chaque occupant, réduits par le Bonus d'Endurance et l'armure. Rien, en général, si le véhicule roulait doucement. (LDB 09 l.149) <!-- id: accident-ldb -->

#### Conduire › Réparer un véhicule

**Le remettre en état.** Il faut un Métier adapté, comme Charpentier ou Charron. (LDB 09 l.152)

**Une roue de secours.** N'importe qui la pose, avec un Test de Conduite d'attelage. (LDB 09 l.152)

#### Prix et charge › Animaux et véhicules

| À vendre | Prix | Porte | Disponibilité |
|---|---|---|---|
| Mule | 5 CO | 14 Enc | Commune |
| Poney | 10 CO | 14 Enc | Commune |
| Cheval de trait | 4 CO | 20 Enc | Commune |
| Cheval de selle | 15 CO | 16 Enc | Commune |
| Cheval de guerre léger | 70 CO | 18 Enc | Commune |
| Destrier | 230 CO | 20 Enc | Limitée |
| Selle et harnais, 4 Enc | 6 CO | | Commune |
| Charrette, un conducteur et une bête | 20 CO | 25 Enc | Commune |
| Chariot, un conducteur et deux chevaux | 75 CO | 30 Enc | Commune |
| Diligence | 150 CO | 80 Enc | Rare |
| Chien de chasse | 2 CO | | Rare |
| Pigeon voyageur, 1 Enc | 3 pistoles | | Limitée |
| Poulet, 1 Enc | 5 sous | | Commune |

(LDB 70 l.7-27, LDB 70 l.33, LDB 70 l.35)

Liste : Montures et véhicules

### Preuves

> « C'est la façon dont vous maîtrisez le fait de chevaucher un groupe particulier d'animaux ; Chevaucher (Cheval), par exemple, vous permettra de monter des chevaux, des mules, des ânes et autres animaux similaires. Vous aurez besoin de faire un Test uniquement lorsque vous voudrez effectuer quelque chose d'inhabituel, comme une course, du dressage, traverser un terrain dangereux ou charger en combat. Autrement, si vous possédez la Compétence, vous êtes considéré comme capable de chevaucher sans avoir besoin de Test. » — `LDB 09 l.112`

> « Si vous êtes monté sur un destrier, vous vous déplacez en utilisant les statistiques de Mouvement du destrier ; si vous voulez courir, sauter, ou bondir, vous utilisez votre Compétence Chevaucher, et pas Athlétisme. Un Test de Chevaucher étendu peut être nécessaire si vous vous rendez quelque part, le DR cible dépendant de la longueur du voyage, et le nombre de Tests indiquant combien de temps vous mettez à arriver. Un Test de Chevaucher peut être modifié par les conditions environnementales et le tempérament de la monture. Pour plus d'information sur les montures, voir le **Chapitre 12 : Bestiaire** . » — `LDB 09 l.114`

> « Dans des circonstances normales, si vous possédez la Compétence Conduite d'attelage, aucun Test n'est nécessaire. Si les conditions sont moins idéales – peut-être la route est-elle en mauvais état ou si la météo est détestable –, un Test de Conduite d'attelage est nécessaire. Si vous ne possédez pas la Compétence Conduite d'attelage, un Test sera peut-être nécessaire pour effectuer des manœuvres même basiques. Un Échec Stupéfiant à un Test de Conduite d'attelage signifie que quelque chose de grave s'est produit. Faites un lancer sur le tableau suivant : » — `LDB 09 l.140`

> « **Accident :** Les occupants de véhicules Accidentés subissent généralement 2d10 Points de Blessure modifiées par le Bonus d'Endurance et les PA, sauf si le véhicule roulait doucement (déterminé par le MJ). Les véhicules Accidentés doivent être » — `LDB 09 l.149`

Table des ennuis de conduite : `LDB 09 l.142-147`. Prix des animaux et des véhicules : `LDB 70 l.7-41`.

---

## Montures

**Source :** EDOC 07 (ch.4 Montures et véhicules)

### Règle

#### En selle › Allures

**En voyage.** Multiplie le Mouvement de la bête par 1,5 au pas, 2,5 au trot et 3 au galop : c'est sa vitesse en km/h. Compte d'abord les malus de charge. (EDOC 07 l.140)

| Au combat, en mètres | Mouvement | Pas | Trot | Galop |
|---|---|---|---|---|
| Chien | 4 | 8 | non | 24 |
| Poney, âne ou mule | 4 | 8 | non | 16 |
| Cheval de trait | 5 | 10 | non | 20 |
| Cheval de trait lourd | 4 | 8 | non | 16 |
| Bœuf | 3 | 6 | non | 12 |
| Cheval de monte | 7 | 14 | 21 | 42 |
| Cheval de guerre | 7 | 14 | 21 | 42 |
| Cheval de guerre lourd | 4 | 8 | 12 | 24 |

(EDOC 07 l.119-130)

#### En selle › Combien de temps elle tient

- **Au pas** : 12 heures, puis son Bonus d'Endurance en heures après 1 heure de pause et de l'eau. (EDOC 07 l.142)
- **Au trot** : son Bonus d'Endurance en heures. (EDOC 07 l.144)
- **Au galop** : la moitié de son Bonus d'Endurance en heures. (EDOC 07 l.144)

**Au-delà, à chaque heure.** Elle gagne 1 État Exténué et fait un Test de Résistance (+0). Raté : 1 État Exténué de plus, et un incident de monte. (EDOC 07 l.146)

**Plus d'États Exténué que son Bonus d'Endurance.** Elle s'effondre, Sonnée et À Terre. Dernier Test de Résistance (+0), sans aucun modificateur : raté, elle meurt. (EDOC 07 l.146)

#### En selle › Incidents de monte

| 1d100 | Ce qui arrive |
|---|---|
| 01–40 | Sangle cassée. Test de Chevaucher (−10) ou tu tombes de 2 mètres. −20 à tes Tests de Chevaucher jusqu'à la réparation. |
| 41–85 | Fer perdu. Test de Chevaucher (−10) ou tu tombes de 2 mètres. La bête va au pas jusqu'au maréchal-ferrant ; plus vite, elle devient boiteuse. |
| 86–98 | Boiteuse. Au plus la moitié de sa vitesse au pas, sans cavalier ni charge, et le trajet prend une Étape de plus. La forcer lui coûte 1d10 Blessures, sans compter son Bonus d'Endurance ; sur 8 ou plus, Test de Résistance (+0) ou Blessure Critique à une patte. |
| 99–00 | Patte brisée. Fracture majeure, elle ne bouge plus. Guérie, elle garde la moitié de son Mouvement. |

(EDOC 07 l.150-155, EDOC 07 l.159, EDOC 07 l.163, EDOC 07 l.167, EDOC 07 l.171, EDOC 07 l.174)

#### En selle › Tomber et rester accroché

**Sur un Échec Stupéfiant qui te fait tomber.** Test d'Esquive (+0). Raté : ton pied reste dans l'étrier. (EDOC 07 l.180)

- **La monture est arrêtée** : pour te libérer, Test étendu d'Athlétisme (+0), 3 DR en tout. (EDOC 07 l.180)
- **La monture avance** : tu es À Terre et Empêtré. À chaque Round, 1 Dégât au pas, son Mouvement en Dégâts au trot ou au galop. Avec une lame en main, un Test de Capacité de Combat (−30) coupe la sangle. (EDOC 07 l.182)

#### En selle › Sauter en marche

**Sur un véhicule.** Test d'Athlétisme (+0). Raté : tu tombes de 2 mètres. (EDOC 07 l.328)

**Sur une monture sans cavalier.** Même Test, puis Test de Chevaucher (+0) si elle est Nerveuse. (EDOC 07 l.328)

**Sur une monture déjà montée.** Même Test, puis Test opposé de Chevaucher contre son cavalier. Le perdant tombe de 2 mètres. (EDOC 07 l.328)

- **−20** : tu pars de l'arrêt, ou d'une monture qui ne va pas à la même vitesse. (EDOC 07 l.330)

#### En selle › Soigner une bête

**Test de Soins aux animaux.** Sorts de guérison, Miracles, herbes et potions marchent aussi sur elle. (EDOC 07 l.318, EDOC 07 l.322)

**Une plante toxique pour elle.** Celui qui prépare le remède en met une par erreur sur un Échec Stupéfiant s'il a Soins aux animaux, sur tout échec sinon. La bête fait un Test de Résistance (+0), ou gagne un ou plusieurs États Empoisonné. (EDOC 07 l.322, EDOC 07 l.324)

#### Prix et charge › Animaux et véhicules

| Aussi à vendre | Prix | Porte | Disponibilité |
|---|---|---|---|
| Mouton | 3 pistoles | 2 Enc | Commune |
| Cochon | 4 pistoles | 3 Enc | Commune |
| Chien | 2 CO | 8 Enc | Rare |
| Cheval de trait lourd | 8 CO | 30 Enc | Limitée |
| Bœuf | 15 CO | 30 Enc | Commune |

(EDOC 07 l.99-110)

- **En temps de guerre** : le prix d'un cheval de guerre double ou triple. (EDOC 07 l.112)

### Preuves

### Profils des montures courantes

| Animal | M | CC | F | E | I | Ag | B |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Chien | 4 | 25 | 20 | 20 | 35 | 30 | 7 |
| Poney/âne/mule | 4 | 25 | 30 | 45 | 20 | 30 | 12 |
| Cheval de trait | 5 | 25 | 45 | 45 | 17 | 25 | 26 |
| Cheval de trait lourd | 4 | 25 | 50 | 50 | 15 | 20 | 32 |
| Bœuf | 3 | 25 | 55 | 55 | 15 | 20 | 32 |
| Cheval de monte (Palefroi) | 7 | 25 | 30 | 45 | 20 | 30 | 24 |
| Cheval de guerre léger | 7 | 35 | 45 | 35 | 20 | 30 | 22 |
| Cheval de guerre lourd (Destrier) | 4 | 35 | 50 | 50 | 20 | 20 | 32 |

### Tableau des allures (Mouvement en mètres/tour)

**Source :** EDOC 07 l.115-130

| Animal | M | Pas (m) | Trot (m) | Petit galop (m) |
|---|:--:|:--:|:--:|:--:|
| Chien | 4 | 8 | — | 24 |
| Poney, âne ou mule | 4 | 8 | — | 16 |
| Cheval de trait | 5 | 10 | — | 20 |
| Cheval de trait lourd | 4 | 8 | — | 16 |
| Bœuf | 3 | 6 | — | 12 |
| Cheval de monte (Palefroi) | 7 | 14 | 21 | 42 |
| Cheval de guerre (Courant) | 7 | 14 | 21 | 42 |
| Cheval de guerre lourd (Destrier) | 4 | 8 | 12 | 24 |

### Vitesse de voyage des montures

**Source :** EDOC 07 l.138-140

> « Chaque point de Mouvement équivaut à **1,5 km par heure au pas**, **2,5 km par heure au trot**,
> et **3 km par heure au galop**. »

Formule : vitesse (km/h) = M × facteur d'allure.

| Allure | Facteur | Exemple M 7 |
|---|:--:|:--:|
| Pas | ×1,5 | 10,5 km/h |
| Trot | ×2,5 | 17,5 km/h |
| Petit galop (course) | ×3 | 21 km/h |

### Endurance des allures

**Source :** EDOC 07 l.142-148

- **Pas** : jusqu'à 12 heures sans repos ; ensuite 1 h de pause + eau → BE heures supplémentaires.
- **Trot** : pendant **BE heures**.
- **Petit galop** : pendant **½ BE heures**.

Au-delà de la limite :
- Par heure supplémentaire → +1 Exténué + Test **Résistance Intermédiaire (+0)**.
- Échec → +1 Exténué supplémentaire → jet sur Tableau des Incidents de Monte.
- Exténué > BE → s'effondre (*Sonné* + *À Terre*) + Test Résistance Intermédiaire (+0) ; échec =
  mort de la bête.

### Tableau des Incidents de Monte (1d100)

**Source :** EDOC 07 l.150-155

| 1d100 | Incident |
|:---:|---|
| 01–40 | Sangle cassée |
| 41–85 | Perte d'un fer |
| 86–98 | Boiteux |
| 99–00 | Patte (Jambe) brisée |

**Boiteux** : max ½ vitesse de marche ; impossible d'être monté, portée ou tirée. Prolonger le
trajet augmente la durée d'une Étape. EDOC 07 l.157-159.

**Patte brisée** : Fracture (Majeure) + immobilisation. M divisé par 2 si guérison.
EDOC 07 l.161-163.

**Perte d'un fer** : Test **Chevaucher Complexe (-10)** ou chute (2 m). Déplacement au pas jusqu'au
maréchal-ferrant. EDOC 07 l.165-167.

**Sangle cassée** : Test **Chevaucher Complexe (-10)** ou chute (2 m). −20 à tous futurs Tests
Chevaucher jusqu'à réparation. EDOC 07 l.171-174.

### Coût et disponibilité des animaux

**Source :** EDOC 07 l.97-115

| Animal | Coût | Enc portée | Disponibilité |
|---|:--:|:--:|:--:|
| Poulet | 5 sc | 0 | Commune |
| Mouton | 3 /- | 2 | Commune |
| Cochon | 4 /- | 3 | Commune |
| Chien | 2 CO | 8 | Rare |
| Poney | 10 CO | 14 | Commune |
| Âne ou mule | 5 CO | 14 | Commune |
| Cheval de trait | 4 CO | 20 | Commune |
| Cheval de trait lourd | 8 CO | 30 | Limitée |
| Bœuf | 15 CO | 30 | Commune |
| Cheval de monte (Palefroi) | 15 CO | 16 | Commune |
| Cheval de guerre léger | 70 CO* | 18 | Commune |
| Cheval de guerre lourd (Destrier) | 230 CO* | 20 | Limitée |

\* Prix peut doubler ou tripler en temps de guerre.

### Sellerie — selle et harnais

**Source :** LDB 70 l.7-25 · LDB 08 l.551-557

| Objet | Coût | Enc | Contenu | Disponibilité |
|---|:--:|:--:|:--:|:--:|
| Selle et Harnais | 6 CO | 4 | – | Commune |

Les Possessions d'un Niveau de Carrière monté nomment la bête ET sa sellerie (LDB 08 l.557,
Capitaine de la Milice — Or 1) :

> **Possessions :** cheval de selle avec selle et harnais, chapeau de qualité, arme simple de
> qualité, symbole de grade de qualité

---

## Véhicules

**Source :** EDOC 07 (ch.4 « Véhicules routiers dans l'Empire »)

### Règle

#### Conduire › Vitesse d'un véhicule

**Tiré par des bêtes.** Au pas ou au trot. Porté ou poussé par des gens, au pas seulement. (EDOC 07 l.227)

**Au galop.** Test de Conduite d'attelage (+0) à chaque kilomètre, −10 par kilomètre déjà fait au galop. Raté : les bêtes repassent au pas, et chacune fait un Test de Résistance (+0) ou gagne 1 État Exténué. (EDOC 07 l.229)

**Une bête rate un Test de Résistance.** Sur un Échec Impressionnant, 1 État Exténué de plus. Sur un Échec Stupéfiant, elle perd aussi 1d10 Blessures moins son Bonus d'Endurance, au moins 1. (EDOC 07 l.253)

#### Conduire › Échec Stupéfiant du conducteur

| 1d100 | Ce qui arrive |
|---|---|
| 01–50 | Incontrôlable. Les rênes cassent. Sans personne pour l'arrêter en 1d10 Rounds, il heurte quelque chose : Endommagé s'il allait au pas, Accident s'il allait plus vite. |
| 51–79 | Endommagé. Il ne va plus qu'au pas jusqu'à la réparation. Plus vite, il est Cassé après 1d10 Rounds. |
| 80–95 | Cassé. Il perd 1d10 Blessures moins son Bonus d'Endurance, au moins 1, et ne roule plus. Chaque passager perd 1 Blessure. Tiré par des bêtes, le conducteur fait un Test d'Athlétisme (+0) ou il est arraché de son siège. Plus vite que le pas, c'est un Accident. |
| 96–00 | Accident. Chaque occupant et le véhicule perdent 2d10 Blessures. Le Bonus d'Endurance et l'armure les réduisent, au moins 1. Il ne roule plus avant d'être réparé. |

(EDOC 07 l.259-264, EDOC 07 l.268, EDOC 07 l.272, EDOC 07 l.274, EDOC 07 l.276, EDOC 07 l.280, EDOC 07 l.284) <!-- remplace: panne-ldb accident-ldb -->

**Le conducteur est tué ou empêché.** Le véhicule devient Incontrôlable. (EDOC 07 l.286)

#### Conduire › Réparer un véhicule

**Test de Métier (Charpentier) ou d'un Métier proche.** 1 heure, avec matériaux, outils et atelier : il retrouve 1d10 + DR Blessures. (EDOC 07 l.351, EDOC 07 l.353)

#### Prix et charge › Véhicules en détail

| Véhicule | Prix | Porte | Disponibilité |
|---|---|---|---|
| Charrette | 20 CO | 25 | Commune |
| Chaise à porteurs | 25 CO | 10 | Rare |
| Diligence | 150 CO | 80 | Rare |
| Charrette à bras | 10 CO | 50 | Commune |
| Petite litière | 30 CO | 10 | Commune |
| Grande litière | 45 CO | 20 | Exotique |
| Chariot léger | 75 CO | 30 | Commune |
| Chariot moyen | 100 CO | 60 | Commune |
| Chariot lourd | 125 CO | 100 | Commune |

(EDOC 07 l.233-243)

| Véhicule | Il faut | Endurance | Blessures | Enc |
|---|---|---|---|---|
| Charrette | 1 bête | 25 | 10 | 10 |
| Chaise à porteurs | 2 porteurs | 20 | 8 | 5 |
| Diligence | 2 à 4 bêtes | 45 | 50 | 100 |
| Charrette à bras | 1 ou 2 porteurs | 20 | 8 | 5 |
| Petite litière | 2 porteurs | 30 | 20 | 10 |
| Grande litière | 2 à 4 porteurs | 35 | 35 | 20 |
| Chariot léger | 2 à 4 bêtes | 50 | 35 | 30 |
| Chariot moyen | 2 à 6 bêtes | 50 | 60 | 50 |
| Chariot lourd | 2 à 8 bêtes | 50 | 95 | 75 |

(EDOC 07 l.233-243)

**Sur des roues.** Le tirer ou le pousser compte pour un dixième de son Enc et de son contenu. Une chaise ou une litière pèse tout son poids sur ses porteurs. (EDOC 07 l.248, EDOC 07 l.249)

**Une diligence décorée.** Son prix n'a pas de limite. (EDOC 07 l.250)

### Preuves

### Tableau des Véhicules de l'Empire

**Source :** EDOC 07 l.231-243

| Véhicule | Coût | Enc | Chargement | Dispo | Animaux/Porteurs | Endurance | Blessures |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Charrette | 20 CO | 10 | 25 | Commune | 1 A | 25 | p.10 |
| Chaise (Bordeleaux) | 25 CO | 5 | 10 | Rare | 2 P | 20 | p.8 |
| Diligence | 150 CO | 100 | 80 | Rare | 2-4 A | 45 | p.50 |
| Charrette à bras | 10 CO | 5 | 50 | Commune | 1-2 P | 20 | p.8 |
| Petite litière | 30 CO | 10 | 10 | Commune | 2 P | 30 | p.20 |
| Grande litière | 45 CO | 20 | 20 | Exotique | 2-4 P | 35 | p.35 |
| Chariot léger | 75 CO | 30 | 30 | Commune | 2-4 A | 50 | p.35 |
| Chariot moyen | 100 CO | 50 | 60 | Commune | 2-6 A | 50 | p.60 |
| Chariot lourd | 125 CO | 75 | 100 | Commune | 2-8 A | 50 | p.95 |

A = Animaux ; P = Porteurs. Tirer un véhicule à roues = 1/10 de son Enc total pour l'animal.

### Vitesse des Véhicules

**Source :** EDOC 07 l.227-229

> « Les animaux qui tirent un véhicule ne peuvent que **marcher ou trotter en toute sécurité.** »

Course forcée (galop en tirant) :
- Test **Conduite d'attelages Intermédiaire (+0)** par km, pénalité −10 par km déjà parcouru au
  galop.
- Échec → retour au pas + Test **Résistance Intermédiaire (+0)** de l'animal (échec = Exténué).
- Échec Stupéfiant (−6 DR ou pire) → jet sur Tableau des Problèmes de Véhicule.

### Tableau des Problèmes de Véhicule (1d100)

**Source :** EDOC 07 l.257-264

| 1d100 | Résultat |
|:---:|---|
| 01–50 | Incontrôlable |
| 51–79 | Endommagé |
| 80–95 | Cassé |
| 96–00 | Accident |

**Incontrôlable** : rênes cassées, pas de contrôle ; collision en 1d10 rounds si pas maîtrisé →
Endommagé (pas) ou Accident (plus vite). EDOC 07 l.282-286.

**Endommagé** : ne peut rouler qu'au pas jusqu'à réparation (Métier Charpentier/Charron). Si forcé
plus vite : Cassé après 1d10 rounds. EDOC 07 l.278-280.

**Cassé** : harnais/roue/essieu brisé. Véhicule immobilisé. Conducteur : Test **Athlétisme
Intermédiaire (+0)** pour ne pas être arraché ; échec = chute (+ éventuellement Traîné au sol).
EDOC 07 l.270-276.

**Accident** : collision violente. Occupants : 2d10 Blessures (−BE, −PA, min 1). Véhicule : 2d10
Blessures (−BE, min 1). Réparation obligatoire avant usage. EDOC 07 l.266-268.

---

## Dégâts infligés aux véhicules (EDOC)

**Source :** EDOC 07 l.332-347 ; aiguillage AA 10 l.13-14

### Règle

#### Conduire › Attaquer un véhicule

**Au corps à corps.** Arrêté, tu le touches toujours. En marche, ou à un endroit précis, −20. (EDOC 07 l.314)

**Le conducteur en marche.** Test opposé de Corps à corps, et il peut se défendre avec sa Compétence de conduite. (EDOC 07 l.314)

**À distance.** +20 pour la plupart des véhicules, de Taille Grande. Flèches, carreaux et balles ne font presque rien au bois et à la toile. (EDOC 07 l.332)

**Ses Blessures.** Son Bonus d'Endurance réduit les Dégâts. Il ne subit pas de Blessure Critique, sauf si tu as visé un de ces endroits. (EDOC 07 l.334)

| Endroit visé | Sur une Blessure Critique |
|---|---|
| Harnachement | Les bêtes se détachent. Il devient Incontrôlable. |
| Roues | Une roue tombe, et il ne repart pas sans réparation. Sur deux roues, il se renverse, et ses passagers tombent de 1 mètre. |
| Sièges ou chargement | La moitié des Dégâts touche aussi un passager ou une marchandise au hasard. Une chaise ou une litière tombe et ne repart plus. |

(EDOC 07 l.338, EDOC 07 l.343, EDOC 07 l.347)

**À 0 Blessure, ou touché en marche par une Blessure Critique.** Le conducteur fait un Test de Conduite d'attelage (−20), ou lance sur la table d'un Échec Stupéfiant. (EDOC 07 l.334)

### Preuves

> « Les attaques à distance contre les véhicules sont résolues normalement ; la plupart des véhicules sont des cibles de Taille Grande (+20) et sont assez faciles à atteindre. Cependant, les balles, les flèches et les carreaux ne font généralement pas de Dégâts significatifs au bois et à la toile qui constituent la plupart des véhicules. À la discrétion du MJ, les tirs contre des composants fragiles tels que le harnais du véhicule peuvent déclencher l'un des effets spéciaux décrits ci-dessous. » — `EDOC 07 l.332`

> « Les véhicules ont une caractéristique d'Endurance, à partir de laquelle un Bonus d'Endurance peut être déterminé, et un certain nombre de Blessures, qui fonctionnent exactement de la même manière que pour n'importe quelle autre cible en combat. Les véhicules ne peuvent pas subir de Blessures Critiques, mais si un tir ciblé vers l'un des emplacements ci-dessous obtient une Blessure Critique, l'effet décrit se produit. De plus, si le véhicule est en mouvement lorsqu'il subit une Blessure Critique, ou que ses Blessures sont réduites à 0, le conducteur doit faire un Test de **Conduite d'attelage Difficile (-20)** ou effectuer un jet sur le Tableau des Problèmes de véhicules (voir page 28). » — `EDOC 07 l.334`

| Emplacement | Effet (verbatim) |
|---|---|
| Harnachement | « Les brancards sont brisés, les brides coupées, ou les bêtes sont séparées du véhicule d'une autre manière. Traitez cela comme un Problème de véhicule *Incontrôlable*. » — `EDOC 07 l.338` |
| Roues | « Une roue se casse ou tombe, nécessitant des réparations avant que le véhicule ne puisse poursuivre sa route. Un véhicule à deux roues se renverse, se débarrasse de son chargement et projette ses passagers au sol dans une chute d'1 mètre. » — `EDOC 07 l.343` |
| Sièges/chargement | « L'attaque touche l'endroit où les gens sont assis ou bien là où les marchandises sont stockées, occasionnant un trou important dans le véhicule. La moitié des Dégâts de l'attaque est également infligée à un élément aléatoire du chargement ou à un passager à l'intérieur du véhicule. Une chaise ou une litière a l'un de ses brancards brisé, tombe au sol et demeure immobilisée. » — `EDOC 07 l.347` |

> « mieux vaut utiliser les règles de **L'Ennemi dans l'Ombre - Compagnon** (pour les Dégâts infligés aux véhicules) et de **Mort sur le Reik - Compagnon** (pour les Dégâts infligés aux navires). » — `AA 10 l.13-14`

Navires : MDG 13 l.656.

**Voir aussi :** [Tableau des Problèmes de Véhicule (1d100)](#tableau-des-problèmes-de-véhicule-1d100).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementdegats-infliges-aux-vehicules-edoc)

---

## Encombrement et Fatigue de Voyage

**Source :** LDB 61 l.4-49

### Règle

#### La route › Voyager trop chargé

**Au-delà de ta limite**, Bonus de Force + Bonus d'Endurance, tu finis chaque journée Exténué : 1 État, ou 2 au-delà du double. Seul un long repos les enlève. Le détail est à *Trop chargé*. (LDB 61 l.5, LDB 61 l.38-39, LDB 61 l.48)

### Preuves

### Capacité de charge

- Limite sans pénalité = **Bonus de Force + Bonus d'Endurance**. LDB 61 l.4-5.
- Objets portés (armures, vêtements, bijoux) : Enc −1 (souvent = 0). LDB 61 l.21.
- Monnaie : 1 Enc pour 200 pièces. LDB 61 l.30.

### Seuils de surcharge et pénalités

**Source :** LDB 61 l.35-40 (verbatim)

| Enc | Pénalité |
|---|---|
| Jusqu'à la limite | Pas de pénalité |
| Jusqu'au double de la limite | -1 Mouvement (min : 3), -10 en Agilité, +1 Fatigue du voyage |
| Jusqu'au triple de la limite | -2 Mouvement (min : 2), -20 en Agilité, +2 Fatigue du voyage |
| Plus de x 3 | Vous ne pouvez pas vous déplacer. |

**Au-delà du triple** : LDB 61 l.40 ne chiffre que l'immobilité ; les pénalités du triple (l.39) s'y gardent, valeur
`maison` du palier 3 d'`encumbranceTiers.json`.

**Fatigue du Voyage** : États *Exténué* accumulés à la **fin d'une journée de voyage**, annulés
uniquement par un long repos. LDB 61 l.47-48.

**Cumul avec marche forcée** : LDB 61 l.33

> « chaque fois que vous gagnez un État *Exténué* en étant Surchargé, pour une raison autre que la
> Surcharge, gagnez +1 État supplémentaire. »

Donc marche forcée (Test Résistance raté) + surchargé = +1 (marche forcée) +1 (cumul) = +2 Exténué.
C'est ce que confirme LDB 51 l.195 (« État *Exténué* supplémentaire si Encombré »).

---

## Se repérer, camper et trouver à manger

### Règle

#### La route › Trouver son chemin

**Aucun Test** près d'un chemin connu ou de repères familiers si tu as Orientation. (LDB 09 l.381)

**Perdu, ou loin des sentiers battus.** Test d'Orientation : réussi, tu trouves la bonne direction ou tu évites un ennui. (LDB 09 l.381)

**Long trajet.** Le MJ peut demander un Test étendu d'Orientation, selon la météo, les repères et tes cartes. Plus c'est loin, plus il faut de DR. Chaque Test prend d'une heure à une journée. (LDB 09 l.383)

#### Dormir dehors › Camper

**Test de Survie en extérieur.** +0 sous la pluie, −20 dans une tempête. Réussi : tu as un abri et à manger pour la nuit, et chaque DR en donne autant à un autre personnage. (LDB 09 l.554)

**Raté.** Test de Résistance (+0), ou tu gagnes 1 État Exténué. (LDB 09 l.554)

**Échec Stupéfiant.** Il arrive quelque chose de fâcheux, par exemple une attaque pendant la nuit. (LDB 09 l.554)

#### Dormir dehors › Trouver à manger

**En option.** Le groupe y passe 2 heures et fait un seul Test, avec Soutien. (LDB 09 l.560)

- **Cueillir**, Test de Survie en extérieur : 1 personne nourrie, et 1 de plus par DR. (LDB 09 l.562)
- **Chasser ou pêcher**, même Test, avec arc, lance, canne ou filet : 2 personnes, et 2 de plus par DR. (LDB 09 l.563)
- **Piéger**, Test de Piégeage avec des pièges à animaux : comme chasser. (LDB 09 l.564)
- **Herbes**, Test de Savoir (Herbes) : 1 dose de l'herbe cherchée, et 1 de plus par DR. −10 si elle est Limitée, −20 si elle est Rare, −30 si elle est Exotique. (LDB 09 l.565)

**Talent Œil du chasseur ou Pêcheur.** Sans Test, tu te nourris, toi et autant de personnes que ton niveau du Talent. Il te faut l'équipement et du temps, en pays giboyeux pour l'un, près de l'eau pour l'autre. (LDB 10 l.864, LDB 10 l.915)

### Preuves

> « L'Orientation vous permet de trouver votre chemin dans la nature en utilisant des repères, des corps stellaires ou des cartes. Posséder la Compétence Orientation signifie que vous savez à peu près où vous vous trouvez, et pouvez déterminer votre chemin grâce à des repères bien connus sans effectuer de Test. Un Test est nécessaire uniquement si vous êtes désorienté ou que vous voyagez loin des sentiers battus. Une réussite vous indique alors la bonne direction ou vous permet d'éviter les mésaventures. » — `LDB 09 l.381`

> « Si vous parcourez un long trajet, votre MJ peut vous demander d'effectuer un Test d'Orientation étendu, modifié par les conditions météo, les repères visibles, et l'accès à des informations géographiques fiables. Le DR nécessaire pour réussir dépend de la distance à laquelle se trouve la destination, et chaque Test représente entre une heure et une journée de voyage, en fonction de la nature du trajet. » — `LDB 09 l.383`

> « Quand vous campez, faites un Test de Survie en extérieur, modifié par la rudesse des conditions – par exemple, un Test est **Intermédiaire (+0)** s'il pleut, **Difficile (-20)** lors d'une tempête. Un Test réussi indique que vous pouvez vous procurer de la nourriture et un abri pour la nuit. Chaque DR vous permet de procurer l'équivalent pour un Personnage de plus. Si le Test échoue, vous devez faire un Test de **Résistance Intermédiaire (+0)** ou recevoir l'État *Exténué*. Si vous subissez un Échec Stupéfiant, quelque chose de fâcheux est arrivé, déterminé par le MJ ; peut-être votre camp est-il attaqué pendant la nuit ? » — `LDB 09 l.554`

> « Trouver de la nourriture et des herbes prend en temps normal environ 2 heures. Les équipes de chasse et de recherche de nourriture effectuent un Test de **Survie en extérieur Soutenu** pour le groupe, dont la Difficulté est déterminée par les circonstances. » — `LDB 09 l.560`

> « **Recherche de nourriture :** un succès procure suffisamment de nourriture pour un Personnage. Chaque DR procure assez de nourriture pour une personne de plus. » — `LDB 09 l.562`

> « **Chasser et pêcher :** si vous possédez des arcs, lances, cannes à pêche ou filets appropriés, un Test réussi permet de nourrir deux personnes, et deux personnes supplémentaires par DR. » — `LDB 09 l.563`

> « **Piégeage :** utilisez la Compétence Piégeage pour placer des pièges pour Animaux (voir page 304). Permet de nourrir le même nombre de personnes que **Chasser et pêcher**. » — `LDB 09 l.564`

> « **Savoir (Herbes) :** si vous préférez cueillir des herbes en utilisant Savoir (Herbes), un succès permet de ramasser une dose de l'herbe recherchée (voir page 307), et chaque DR ajoute une dose supplémentaire. Les Tests de cueillette sont modifiés en fonction de la Disponibilité des herbes : Commune (0), Limitée (-10), Rare (-20) ou Exotique (-30). » — `LDB 09 l.565`

> « Quand vous voyagez à travers des régions giboyeuses, vous êtes automatiquement capable de chasser suffisamment de gibier pour vous nourrir vous et un nombre de personnes égal à votre niveau d'Œil du chasseur, tant que vous avez le temps et l'équipement approprié. Vous pouvez fournir plus de nourriture encore en utilisant les règles normales de Recherche de nourriture (voir page 131). » — `LDB 10 l.864`

> « Vous êtes un pêcheur très habile et connaissez les meilleures façons d'attraper du poisson. En supposant qu'une étendue d'eau suffisamment grande soit disponible, vous êtes automatiquement considéré comme capable de pêcher suffisamment de poisson pour vous nourrir vous et un nombre de personnes égal à votre niveau de Pêcheur, en partant du principe que vous choisissez de passer au moins une heure ou deux avec une ligne et des appâts. Vous pouvez fournir plus de poisson en utilisant les règles normales pour la Recherche de nourriture (voir page 131). » — `LDB 10 l.915`

---

## Nager

### Règle

#### Bouger › Nager

**Avec la Compétence Natation.** Tu nages sans Test, à la moitié de ton Mouvement. (LDB 09 l.374, LDB 09 l.376)

**Test de Natation** dans un courant, une poursuite ou devant un danger. Ce que tu portes peut le rendre plus dur. (LDB 09 l.374)

**Au combat dans l'eau.** Natation remplace Athlétisme pour te déplacer. (LDB 09 l.376)

### Preuves

> « C'est votre capacité à nager dans l'eau sans vous noyer. Si vous possédez la Compétence Natation, vous êtes automatiquement en mesure de nager librement sans effectuer de Test. Mais si vous vous trouvez dans des courants difficiles, en course-poursuite, ou que vous fuyez un requin géant envoyé par Stromfels, le dieu de la Noyade, un Test sera nécessaire. Il peut être modifié par les conditions de l'eau, ou par l'encombrement de vos vêtements, de votre armure, ou autre équipement. » — `LDB 09 l.374`

> « Natation est utilisée en combat, uniquement s'il vous arrive de combattre dans l'eau. Alors, elle remplace des Compétences telles que l'Athlétisme pour déterminer le Mouvement. Si une vitesse déterminée est nécessaire, vous nagez à la moitié de votre Caractéristique de Mouvement, en utilisant les règles normales pour se déplacer qui se trouvent à la page 164. » — `LDB 09 l.376`

---

## Péripéties LdB

**Source :** LDB 51 l.200-225

### Règle

#### En chemin › Péripéties

**Quand.** Lance 1d10 par jour de voyage : il se passe quelque chose sur un 8. Ou joue une seule péripétie par trajet. (LDB 51 l.208)

**L'éviter.** Un Test réussi de Perception, de Survie en extérieur ou d'une autre Compétence qui s'y prête. Un transport payant peut suffire. (LDB 51 l.224)

Table : effectTables/peripeties <!-- 4e -->

### Preuves

Mécanisme : le MJ peut lancer **1d10 par jour** de voyage ; événement si résultat **= 8** (le
symbole à 8 pointes du Chaos). Certains MJ préfèrent 1 événement par voyage ≥ 1 jour. LDB 51 l.208.

| 1d10 | Péripétie |
|:---:|---|
| 1 | **Voyage reposant** : guérit toutes Blessures, retire tous les États *Exténué*. |
| 2 | **Quelque chose d'intéressant** : rencontre fortuite, auberge de qualité, ruines. |
| 3 | **À présent, c'est utile !** : ragot, message perdu, scène dont les PJ ne devaient pas être témoins. |
| 4 | **Voyage éreintant** : route bloquée (pont effondré, inondation…). Test **Survie en extérieur Accessible (+20)** pour un itinéraire de remplacement ; sinon +1 jour + *Exténué*. |
| 5 | **Poursuivis !** : un ennemi retrouve la trace des PJ ; confrontation ou détour de quelques jours. |
| 6 | **Voleurs !** : les PJ se font dévaliser. |
| 7 | **Pas encore !** : rival ou contrariété mineure, ennuyeuse mais pas violente. |
| 8 | **Mauvaise influence !** : compagnon de route aux intentions sinistres. |
| 9 | **Même la nature vous déteste !** : danger naturel (animaux, orages, maladies, insectes). |
| 10 | **Attaqués !** : attaque pendant le voyage. Test **Perception Accessible (+20)** raté → embuscade. |

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementperipeties-ldb)

---

## Système par Étapes (EDOC — optionnel)

**Source :** EDOC 08 (ch.5 Voyager) — règles optionnelles qui *enrichissent* LDB 51 sans le remplacer.

### Règle

#### Voyager par Étapes › Nombre d'Étapes

**En option, en plus de la distance par jour.** Le voyage se découpe en Étapes. (EDOC 08 l.9, EDOC 08 l.33)

- **1 Étape** : entre deux villages proches. (EDOC 08 l.40)
- **2 à 4 Étapes** : entre deux grandes villes. (EDOC 08 l.40)
- **Plus loin** : coupe le trajet en plusieurs voyages, avec une halte entre chaque. (EDOC 08 l.40)
- **+1 ou +2** : l'un de vous a un Mouvement de 3 ou moins. (EDOC 08 l.25)
- **Moitié moins, au moins 1** : vous avez tous une monture d'un Mouvement de 6 ou plus. (EDOC 08 l.25)
- **−1, au moins 1** : Test réussi d'Orientation (+0) ou de Savoir de la région. +20 avec une bonne carte. (EDOC 08 l.27)

#### Voyager par Étapes › Jouer une Étape

1. Tire la Météo. (EDOC 08 l.16)
2. Chacun fait une Activité de voyage. (EDOC 08 l.17, EDOC 08 l.131)
3. Joue une Rencontre, rarement plus. (EDOC 08 l.18, EDOC 09 l.5)
4. À la dernière Étape, joue l'Arrivée. (EDOC 08 l.19)

**Manger.** Chaque personnage et chaque monture mange 1 Enc de nourriture par jour, soit 2 pistoles. (EDOC 08 l.46)

#### Voyager par Étapes › Météo

Table : EDOC 08 l.52-59

- **+10 à +30** au jet : au nord du Reikland. (EDOC 08 l.62)
- **−10 à −30** au jet : au sud du Reikland. (EDOC 08 l.62, EDOC 08 l.66)

**Temps sec.** −10 pour s'approvisionner, l'eau est rare. (EDOC 08 l.68)

**Pluie.** On voit à 25 mètres au plus. −10 au tir. (EDOC 08 l.76)

**Pluie diluvienne.** On ne voit presque rien et on n'entend que les cris. −10 aux Tests physiques, −20 au tir, et la poudre à découvert est perdue. Les éclairs effraient les bêtes Nerveuses. (EDOC 08 l.82)

**Neige.** On voit à 45 mètres. Impossible d'aller plus vite qu'au pas. Test de Résistance (+20), ou 1 État Exténué. (EDOC 08 l.86)

**Blizzard.** On ne voit presque rien et on ne tire pas. Impossible d'aller plus vite qu'au pas. Test de Résistance (+0), ou 1 État Exténué. (EDOC 08 l.127)

#### Voyager par Étapes › Attraper froid

**En option, à la fin de chaque Étape sous la pluie ou la neige.** Sans un bon manteau et une tente, ou un autre abri, fais un Test contre le froid. L'effet dure jusqu'à ce que tu te réchauffes à l'abri. (EDOC 08 l.90)

**Pluie diluvienne ou blizzard.** Fais le Test même avec les deux. −10 s'il manque le manteau ou la tente, −20 s'il manque les deux. (EDOC 08 l.90)

**Au printemps ou en hiver.** Si le froid t'a atteint, tu attrapes aussi un Rhume commun. Il se déclare à l'arrivée. (EDOC 08 l.92)

#### Voyager par Étapes › Activités de voyage

**Une par personnage et par Étape.** Un Test raté te donne 1 État Exténué. (EDOC 08 l.131, EDOC 08 l.133)

- **Plein air**, Test de Survie en extérieur (+0) : personne n'a de Test à faire contre le froid. −10 par cran de météo qui sépare du Beau temps. (EDOC 08 l.141)
- **Approvisionnement**, Test de Survie en extérieur : tu trouves à manger, comme en campant. (EDOC 08 l.145)
- **Recueillir des informations**, Test de Ragot (+0), sur une route assez fréquentée : une question au MJ par DR. Il répond comme le ferait un habitant. (EDOC 08 l.153)
- **Rester aux aguets**, Test de Perception (+0) : vous ne pouvez pas être Surpris pendant l'Étape. (EDOC 08 l.157)
- **Établir une carte**, Test étendu de Métier (Cartographe) ou d'Art (Dessin), avec papier, plumes et encre : il faut 2 DR par Étape du voyage. La carte donne +20 pour s'orienter sur ce trajet. Elle se vend de 1 pistole à des centaines de couronnes. (EDOC 08 l.161, EDOC 08 l.163)
- **Pratiquer une Compétence**, Test (+0) de cette Compétence : une fois, plus tard dans le voyage ou dans la prochaine aventure, inverse les dés d'un de ses Tests. (EDOC 08 l.172)
- **Récupérer**, sans Test : l'Étape compte comme un repos pour soigner tes Blessures. Impossible si tu as gagné un État Exténué pendant l'Étape. (EDOC 08 l.176)
- **Monter un camp**, Test de Survie en extérieur ou de Guérison (+0) : chaque DR retire 1 État Exténué à un personnage, ou sert à le soigner. (EDOC 08 l.180)
- **Gagner sa vie**, seulement pour un métier de la route, comme cocher, chasseur ou juge itinérant : l'Activité d'entre deux aventures *Revenus*. (EDOC 08 l.167)

**Une Activité d'entre deux aventures.** Le MJ peut l'accepter. (EDOC 08 l.135)

#### Voyager par Étapes › Rencontres positives

**Quand.** Sur un Succès Impressionnant pendant le voyage, ou pour récompenser une bonne préparation. (EDOC 08 l.188)

Table : effectTables/rencontres-positives

#### Voyager par Étapes › Rencontres fortuites

**Quand.** Une Activité de voyage donne un résultat sans éclat, ou un Échec Impressionnant, ou le MJ en a envie. (EDOC 08 l.203)

Table : effectTables/rencontres-fortuites

#### Voyager par Étapes › Rencontres dangereuses

**Quand.** L'un de vous, ou la plupart d'entre vous, rate son Activité de voyage. (EDOC 08 l.221)

Table : effectTables/rencontres-dangereuses

#### Voyager par Étapes › Arrivée

- **−20 aux Tests de Sociabilité** : tu arrives Exténué, et tu es d'Échelon Or. (EDOC 09 l.19)
- **−10 aux Tests de Sociabilité** : tu arrives Exténué, et tu es d'Échelon Argent. (EDOC 09 l.19)
- **Aucune pénalité** : tu es d'Échelon Bronze, ou tu t'es rendu présentable. (EDOC 09 l.19)

**Maladies.** Celles attrapées en route se déclarent maintenant. (EDOC 09 l.21)

**Trouver le meilleur fournisseur.** Test de Savoir de la région (+20). (EDOC 09 l.23)

**Savoir ce qui se dit.** Test de Ragot (+0). (EDOC 09 l.23)

### Preuves

### Nombre d'Étapes

**Source :** EDOC 08 l.21-27+40 ; Lustria 83 l.17

- Déterminé par le MJ (l.23) ; courts voyages = 1 Étape, villes importantes = 2-4, très longs = divisés (l.40).
  Le jeu lit la base sur la route (`MapRoute.etapes`, valeur de scénario) ; sans elle, une Étape par tranche de
  `voyage-etapes-km-par-etape` km (maison, défaut 50), entre 1 et 4.
- Ces modificateurs vivent sur le **profil de voyage** (`profils-de-voyage.json`, profil `parDefaut` ; une région
  désigne le sien par `Region.profilDeVoyage`, hérité par la lignée), appliqués dans l'ordre sur le total courant
  sous les Conditions `mouvementDuGroupe` et `groupeEnSelle`.
- **M ≤ 3** du plus lent, à pied, à cheval ou dans un véhicule → +1-2 Étapes (l.25 ; 1 en maison,
  `voyage-etapes-groupe-lent`, que le profil lit).
- **M ≥ 6** de toutes les **montures** → ÷2 Étapes (min 1) (l.25) ; le Mouvement d'un véhicule ne divise pas.
  **Arrondi à l'inférieur : valeur maison**, lacune du RAW (EDOC 08 l.25, et la VO « halved to a minimum of 1 », ne
  tranchent pas), tranchée par les règles voisines : la moitié des PX arrondie à l'inférieur (LDB 75 l.11,
  `docs/raw/4e/avancement.md`) ; la Course divisée par 10, arrondie à l'inférieur, minimum 1 (`docs/raw/4e/combat.md`).
- Expérience de voyage plus complexe → +2 Étapes ou plus (l.40) : règle `voyage-etapes-supplementaires`, au nombre
  `voyage-etapes-supplementaires-nombre` (2 à 4, plafond maison), ajouté avant la moitié.
- Test **Orientation Intermédiaire (+0)** ou Savoir (région) réussi → −1 Étape (min 1) (l.27). Joué : le Test
  d'Orientation ou de Savoir du lieu que porte le profil (`orientation`, voies `ou`), tenté au départ par le groupe, qui
  désigne son testeur, avant la Météo de la première Étape ; sa réussite joue l'op `etapes` (−1, min 1). Le Savoir du
  lieu est celui que déclare une région de la lignée de la route (`Region.savoir`, « en rapport avec le lieu, comme
  Savoir (Reikland) ») : une voie par Savoir déclaré, à la même Difficulté. Le Test se jette sur une seule voie
  (LDB 12 l.195), que le groupe retient (réglage `voie`), celle du meilleur candidat présélectionnée.
  En Lustrie, le Test est **Difficile (−10)** (Lustria 83 l.17), Difficulté que le profil porte.
- Carte appropriée d'une région → Test **Accessible (+20)** (l.163). Joué : la Difficulté du Test du profil passe à
  Accessible quand un membre du groupe porte une carte dont le sujet est la route du trajet ou une région de sa lignée
  (Condition `hasItem` à `duTrajet`). Le sujet d'une carte est un lieu de la carte du monde, posé à la naissance de
  l'objet : la route du trajet où elle est dessinée.

### Déroulé des Étapes

**Source :** EDOC 08 l.9, l.33, l.46, l.50, l.90, l.92, l.131, l.230 ; LDB 51 l.193-195, l.208

- Le temps passé sur la route se divise en Étapes (l.9) : le jeu fixe leur nombre N au départ du trajet, et
  l'Étape k (de 0 à N−1) couvre la part du trajet qui va de k·km/N à (k+1)·km/N.
- Un jour de route ouvre chaque Étape dont la part commence avant les km parcourus à son soir, dans l'ordre,
  plusieurs le même jour au besoin. À l'ouverture : Météo (l.50), une Activité par Personnage (l.131),
  Rencontre. Un jour qui n'en ouvre aucune ne tire ni Météo, ni Activité, ni Rencontre : la Météo de
  l'Étape en cours tient. Chaque ouverture se joue après la Rencontre de l'Étape précédente, si bien que
  le décalage du « prochain jet de Météo » (l.230) porte sur la Météo de l'Étape suivante, même ouverte le
  même jour.
- La fin d'une Étape, à l'ouverture de la suivante ou à l'arrivée, joue l'Exposition (l.90) et le rhume
  (l.92), qu'un Personnage ait tenu une Activité ou non.
- Restent par jour : l'horloge du Livre de base (km/h, 6 h de route, LDB 51 l.193-195), les rations
  (EDOC 08 l.46) et les péripéties du jour (LDB 51 l.208), que les Étapes enrichissent (EDOC 08 l.33).

### Météo par Étape

**Source :** EDOC 08 l.50-59 (verbatim du tableau + effets l.62-127)

Jet au début de chaque Étape (d100) :

| Météo | Printemps | Été | Automne | Hiver |
|---|:---:|:---:|:---:|:---:|
| Temps sec | 01–10 | 01–40 | 01–30 | — |
| Beau temps | 11–30 | 41–70 | 31–60 | 01–10 |
| Pluie | 31–90 | 71–95 | 61–90 | 11–60 |
| Pluie diluvienne | 91–95 | 96–00 | 91–98 | 61–65 |
| Neige | 96–00 | — | 99–00 | 66–90 |
| Blizzard | — | — | — | 91–00 |

Ajustements : régions plus au nord → +10 à +30 ; plus au sud → −10 à −30. EDOC 08 l.62.

Au-delà de 100 (le +40 de « Très mauvais temps », EDOC 08 l.230) : le tableau s'arrête à 00 et le texte ne dit pas
la lecture d'un résultat plus haut. **Déduction** des tables à dernière bande ouverte (LDB 40 l.89 ; MDG 15 l.235) :
la dernière rangée de chaque saison s'ouvre en haut (`max: null` dans `weather.json`, lue par `tableOuverte`), un
résultat au-delà de 100 donne la météo la plus rude de la saison.

**Effets météo :**

| Météo | Effets |
|---|---|
| **Temps sec** | −10 à Approvisionnement (eau rare). |
| **Beau temps** | Aucun danger météo. |
| **Pluie** | Visibilité ≤ 25 m ; armes à distance −10. |
| **Pluie diluvienne** | −10 tous Tests physiques ; armes à distance −20 ; poudre inutilisable. |
| **Neige** | Visibilité ≤ 45 m ; max marche ; Test **Résistance Accessible (+20)** ou *Exténué*. |
| **Blizzard** | Visibilité ≈ 0 ; max marche ; armes à distance inutiles ; Test **Résistance Intermédiaire (+0)** ou *Exténué*. |

> **§ Écarts / état de câblage (#341).** Les effets ci-dessus vivent en DONNÉE (`weather.json`
> `conditions`, mêmes formes que `sea-weather.json`). **Câblé :** modificateur météo des Activités
> (`ActivityDef.weatherMod`, plus d'`id` en dur) ; « conditions du jour » en COMBAT ouvert pendant une
> journée de voyage — le tir encaisse la pénalité de temps (Pluie −10 / Pluie diluvienne −20), la poudre
> exposée meurt, le Blizzard rend le tir impossible, et le Corps à corps (Test de CC) encaisse le −10
> « Tests physiques » de la pluie diluvienne, ligne LIBELLÉE « Météo : … » dans le détail du jet
> (`attackEnv`, `src/noyau/combatFlow.ts`). « Tests physiques » = liste MAISON éditable
> (`weather.json` `physicalTestChars` : CC/CT/F/E/Ag/Dex). **Différé (STOP-and-report, seams identifiés) :**
> (a) mod « Tests physiques » sur les Tests d'ACTIVITÉ non-combat (les rangées BATCH d'Activité n'exposent
> pas de breakdown de mods — surface UI à créer) ; (b) Tests de Résistance Neige/Blizzard « ou Exténué »
> au démarrage du jour (données posées, `weatherResistanceTest` ; reste un applier de cascade batch) ;
> (c) éclairs → montures Nerveux (couture `fireTriggers(onStartled, 'noise')` existante, mais la CADENCE
> d'un éclair est RAW-indéfinie et il n'y a pas de contexte de combat pendant la marche) ; (d) plafond de
> visibilité en mètres sur la portée du tir (donnée `visibiliteM` posée ; le cap sur `porteeDeTir`
> attend la résolution de l'échelle tuile↔mètre). Le Blizzard/la Pluie diluvienne (visibilité ≈ 0) sont
> déjà neutralisés côté tir par `rangedUseless` / le −20.

### Option « Attraper Froid »

**Source :** EDOC 08 l.88-92

Fin de chaque Étape : tout PJ exposé à pluie ou neige sans **manteau ET tente** → Test **Exposition**
(LDB 18 l.326-334). Pluie diluvienne/blizzard : Test même avec les deux. Manteau *ou* tente manquant →
Complexe (−10) ; les deux manquants → Difficile (−20). Hiver ou printemps après échec → **Rhume
commun** (EDOC 08 l.110-122).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementoption-attraper-froid)

### Rencontres d'Étape

**Source :** EDOC 08 l.182-233 (règle de tirage par catégorie l.188, l.203, l.221 ; tables l.190-198,
l.205-216, l.223-233) ; EDOC 09 l.3-5 (usage facultatif, nombre par Étape).

- **Quand :** une Rencontre se résout au cours de chaque Étape, après Météo et Activités (EDOC 08 l.9,
  l.15-19).
- **Combien :** « il est rarement conseillé d'utiliser plus d'une Rencontre au cours d'une Étape
  d'un voyage » (EDOC 09 l.5) — un conseil, pas un plafond.
- **Facultatif :** « Leur usage est entièrement facultatif, et les résultats constituent plutôt des
  conseils » ; le MJ peut choisir une autre Rencontre, ou aucune (EDOC 09 l.3).
- **Déclencheurs par catégorie** (au MJ ou au résultat des Tests ; les trois textes se recoupent) :
  - Positives : Succès Impressionnant ou mieux lors d'un voyage, ou récompense du MJ (EDOC 08 l.188).
  - Fortuites : « si le Personnage n'a pas obtenu un Succès Impressionnant ou a eu un Échec
    Impressionnant lors d'une Activité de voyage », ou couleur locale au gré du MJ (EDOC 08 l.203).
  - Dangereuses : « Si l'un des Personnages, ou la majorité des Personnages, échouent dans leur
    Activité de voyage, l'une des mésaventures suivantes peut advenir » (EDOC 08 l.221).

**Rencontres positives (d100)**

| d100 | Rencontre | Réf | Effet |
|:---:|---|---|---|
| 01–25 | **Bonne compagnie** | EDOC 08 l.192 | Voyageurs honnêtes rencontrés ; aucun effet chiffré — au MJ. |
| 26–45 | **Voilà qui est utile !** | EDOC 08 l.193 | Découverte utile à l'aventure (ragot, message, scène) — contenu d'aventure, au MJ. |
| 46–60 | **Un merveilleux hébergement** | EDOC 08 l.194 | Contre « quelques pièces » (montant non chiffré), auberge-relais : corps guéri de tout État persistant. La VO dit de même « healed of any lingering Conditions ». |
| 61–75 | **Temps libre** | EDOC 08 l.195 | Chaque Personnage peut effectuer une Activité de voyage supplémentaire (op du groupe `activiteDeVoyageSupplementaire` : un choix par héros parmi les Activités de voyage, ou renoncer, puis une bande et un bilan supplémentaires avant les Expositions de fin d'Étape ; Récupérer exclue après un Exténué de l'Étape, EDOC 08 l.176). |
| 76–90 | **Un mot gentil** | EDOC 08 l.196 | Au moins un PNJ de la destination a une bonne opinion d'eux — au MJ. |
| 91–95 | **Raccourci** | EDOC 08 l.197 | Ils peuvent sauter l'Étape suivante. |
| 96–00 | **Voyage tranquille** | EDOC 08 l.198 | Ils peuvent guérir toutes les Blessures et récupérer de tous les États *Exténué*. |

**Rencontres fortuites (d100)**

| d100 | Rencontre | Réf | Effet |
|:---:|---|---|---|
| 1–10 | **Environnement suspect** | EDOC 08 l.207 | Ambiance ; aucun effet chiffré — au MJ. |
| 11–20 | **Champ de bataille** | EDOC 08 l.208 | Site de bataille à piller ; coupables à proximité incertaine — au MJ. |
| 21–30 | **Déplacement de masse** | EDOC 08 l.209 | Procession pouvant cacher une menace — au MJ. |
| 31–40 | **Oh non, pas eux !** | EDOC 08 l.210 | Rival ou source d'ennui ; renvoi à Delberz Trötte (page 52) — contenu d'aventure, au MJ. |
| 41–50 | **Tentations sur la route** | EDOC 08 l.211 | Détour tentant, dangers cachés — au MJ. |
| 51–65 | **Mauvaise influence !** | EDOC 08 l.212 | Un voyageur lésé répand des rumeurs sur le groupe ; aucun effet chiffré — au MJ. |
| 66–75 | **Route à péage** | EDOC 08 l.213 | Péage aux frais « en fonction de leur Statut social », ou évasion ; renvoi Postes de péages (page 40). |
| 76–80 | **La chose qui ne devrait pas être** | EDOC 08 l.214 | Phénomène étrange, rumeurs — au MJ. |
| 81–90 | **La Providence** | EDOC 08 l.215 | Présage divin ; Test de Savoir (Théologie) possible pour plus d'informations (difficulté non dite). |
| 91–00 | **Un ami dans le besoin** | EDOC 08 l.216 | Voyageurs à aider ou escorter ; gratitude à l'arrivée — au MJ. |

**Rencontres dangereuses (d100)**

| d100 | Rencontre | Réf | Effet |
|:---:|---|---|---|
| 1–10 | **Voyage fatigant !** | EDOC 08 l.225 | Route bloquée : un Personnage fait un Test de **Survie en extérieur Accessible (+20)** ; sinon tout le monde reçoit un État *Exténué*. |
| 11–20 | **Voleurs !** | EDOC 08 l.226 | Biens dérobés ; le voleur est revu pendant la Phase d'arrivée ; renvois Wolmar Rotte (page 47), Wilhelm Kind (page 53) — au MJ. |
| 21–30 | **Territoire hostile** | EDOC 08 l.227 | Traverser : chaque Personnage réussit un Test de **Discrétion (Rural) Intermédiaire (+0)** ou tombe dans une embuscade ; contourner : État *Exténué*. Ligne Source défectueuse (« en sans quoi »). Jouée : choix du groupe ; traverser, un Test que chaque héros fait (`chacun`), un seul échec pose l'embuscade de la route (op du trajet `embuscadeDeRoute`) ; contourner, un Exténué pour chacun. |
| 31–40 | **Terre empoisonnée** | EDOC 08 l.228 | Approvisionnement, achats ou séjour prolongé exposent à poisons, maladies, peut-être Corruption — non chiffré, au MJ. |
| 41–50 | **Même la nature vous déteste !** | EDOC 08 l.229 | Danger naturel : affrontement, État ou confrontation mineure, au choix ; créatures des Bêtes du Reikland (LDB 78) suggérées — au MJ. |
| 51–70 | **Très mauvais temps** | EDOC 08 l.230 | +40 au prochain jet de Météo (op du groupe `meteoDuProchainJet`, servie une fois à la Météo de l'Étape suivante, perdue avec le trajet) ; à la dernière Étape, les intempéries frappent la destination (narratif, aucun effet chiffré). |
| 71–80 | **Équipement essentiel endommagé** | EDOC 08 l.231 | Un équipement de voyage crucial perdu ou détruit (exemples : ciré, tente, roue) ; réparations, ou Test d'Exposition (WFJDR p.181). Objet non désigné — au MJ. |
| 81–90 | **Conditions répugnantes !** | EDOC 08 l.232 | Tous les Personnages exposés à la Vérole du Tanneur (contraction : LDB 20 l.107-112). |
| 91–00 | **Monture en fuite** | EDOC 08 l.233 | Une monture s'enfuit ; chaque Personnage qui le souhaite part la récupérer, prend un État *Exténué* et fait un Test d'Exposition s'il cherche de nuit, sous la pluie, la neige ou le blizzard. Jouée : une bête en selle d'un héros vivant tirée au dé du monde (op du trajet `montureEnFuite`) ; chaque volontaire prend un Exténué et fait le Test d'Exposition (`testDExposition`, Difficulté sans tente, EDOC 08 l.90 ; aucun sous une Météo clémente ni après un Plein air réussi, l.141) et retrouve la bête (`montureRetrouvee`) ; sans volontaire, elle est perdue (`monturePerdue`) ; sans monture, la rangée est sans effet. |

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementrencontres-d-etape)

### Phase d'arrivée

**Source :** EDOC 09 l.11-29 (section « ARRIVER AVEC… CLASSE ? ») ; place dans le voyage : EDOC 08 l.9, l.19.

- **Quand :** la Phase d'arrivée a lieu lorsque les Personnages atteignent leur destination, à la dernière
  Étape (EDOC 08 l.9, l.19).
- **Exténué à l'arrivée :** un Personnage arrivé avec un État *Exténué* doit « se rendre présentable » ou
  subir une pénalité aux Tests de Sociabilité selon son Échelon : Or −20, Argent −10, Bronze aucune
  (EDOC 09 l.19). Le texte ne dit ni comment se rendre présentable, ni combien de temps dure la pénalité.
- **Maladies en incubation :** toute maladie contractée sur la route avec une période d'Incubation se
  déclare pendant la Phase d'arrivée (EDOC 09 l.21) ; le Rhume commun de l'option « Attraper Froid » y
  renvoie (EDOC 08 l.92).
- **Fournitures et services :** Test de **Savoir (Région) Accessible (+20)** réussi → le meilleur endroit
  pour les trouver est identifié ; sinon, demander autour de soi, sans Test ni effet chiffré (EDOC 09 l.23).
- **Rumeurs :** Test de **Ragot Intermédiaire (+0)** réussi → le Personnage en apprend plus sur les bruits
  qui courent ; le contenu (rumeurs de L'Ennemi dans l'Ombre p.15 et p.57) est renvoyé au MJ (EDOC 09 l.23).
- **Au MJ :** description de l'arrivée, rumeurs qui précèdent le groupe, opinions des habitants,
  retournements ou accueil à la destination (EDOC 09 l.13-17, l.25-29) — conseil de narration, aucun effet
  chiffré. La phrase de l.13 s'arrête sans point dans le Source.

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementphase-d-arrivee)

### Activités de Voyage (1 par Étape)

**Source :** EDOC 08 l.129-180, LDB 09 l.254-261

Échec à un Test pendant une Activité → +1 *Exténué*.

| Activité | Test | Effet réussite |
|---|---|---|
| **Plein Air** | Survie en extérieur Intermédiaire (+0) −10/degré depuis Beau temps | Dispense le groupe du Test d'Exposition. |
| **Approvisionnement** | Survie en extérieur (règle « Trouver nourriture ») | Chaque DR = +1 personne nourrie. |
| **Recueillir des informations** | Ragot Intermédiaire (+0) | Autant de questions au MJ que de DR. |
| **Rester aux Aguets** | Perception Intermédiaire (+0) | Groupe insurprisable cette Étape. |
| **Établir des Cartes** | Test étendu Métier (Cartographe) ou Art (Dessin), DR requis = 2 × nb Étapes | Carte → Tests Savoir/Orientation Accessibles (+20) lors de futurs voyages. |
| **Pratiquer une Compétence** | Test Intermédiaire (+0) d'une compétence praticable en voyage | Peut inverser un jet sur cette compétence lors de la prochaine aventure ou Étape. |
| **Récupérer** | (Aucun test) — condition : pas d'*Exténué* cette Étape | Compte comme repos (guérison de Blessures). |
| **Monter un Camp** | Survie en extérieur ou Guérison Intermédiaire (+0) | Le joueur dépense les DR du campeur pour retirer un *Exténué* par DR ou rendre des PB. Le soin d'un patient vaut le Bonus d'Intelligence du campeur, une fois par test, plus les DR affectés à ce patient ([arbitrage du 2026-11-20][camp-arbitrage]). |

La carte achevée (l.161) va à l'auteur du jet qui atteint les DR requis ; son sujet est la route du trajet. La carte
d'une région n'a pas encore de sujet en jeu : ni celle que dote une carrière (la « carte de la région » du Gardechamps,
AA Annexe I), ni celle vendue ou trouvée en scène (#6581).

L'Activité dure toute l'Étape (EDOC 08 l.131-133). « Rester aux aguets » protège le groupe
jusqu'à la fin de cette Étape (EDOC 08 l.157), sur chacun de ses jours de route, et un Plein air
réussi dispense chacune de ses nuits (EDOC 08 l.141).

Sous vos ordres, les jets sont joués d'office. Le voyage attend la répartition des DR du camp
ou un renoncement explicite.

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementactivites-de-voyage-1-par-etape)

[camp-arbitrage]: https://github.com/MyEdO/game/issues/4158#issuecomment-7035845015

### Provisions en voyage

**Source :** EDOC 08 l.46

> « Les Personnages et leurs montures consomment **1 Encombrement en nourriture par jour**, pour un
> coût de 2/–. »

---

## Poursuites

**Source :** LDB 15 l.88-108

### Procédure en 4 étapes

**Étape 1 — Déterminer la Distance initiale**
Le MJ choisit une valeur de **Distance** (1 à 8) :
- 1 = presque à portée
- 4 = avance confortable
- 8 = presque hors de portée

**Étape 2 — Test de Mouvement**
Chaque participant effectue un Test adapté aux circonstances :
- À pied → **Athlétisme**
- À cheval → **Chevaucher**
- En véhicule → **Conduite d'attelages**

**Étape 3 — Actualiser la Distance**
Comparer le **DR le plus bas** des poursuivis au **DR le plus haut** des poursuivants.
- Si les poursuivis l'emportent : Distance augmente de la différence.
- Si les poursuivants l'emportent : Distance diminue de la différence.

**Étape 4 — Déterminer l'issue**
- Distance ≤ 0 : les poursuivants ont rejoint leur cible. **Trois décisions + un recalcul** (l.94, verbatim) :

  > « Les poursuivis ont alors la possibilité, **pour ce Round**, de sacrifier le plus lent d'entre eux
  > afin de ralentir les poursuivants et de poursuivre leur fuite, **ou ils peuvent s'arrêter et les
  > affronter**. Si le plus lent des poursuivis est abandonné, les poursuivants décident de qui s'arrête
  > pour l'affronter et qui continue la poursuite. Si le pauvre retardataire n'est pas une cible
  > prioritaire, il se peut qu'il soit **purement et simplement ignoré** ! »

  Après l'abandon du plus lent, la Distance se **recalcule** sans lui (l.100-102, exemple) : Distance 2,
  cultistes DR 0/2/2, Sigrid DR 3 → −3 = rattrapés ; le DR 0 abandonné, l'étape 3 se rejoue sur le
  **prochain poursuivi le plus lent** (DR 2) contre Sigrid (DR 3) → Distance 2 − 1 = **1**, et la
  poursuite repart avec un poursuivant de moins (Sigrid s'est arrêtée).
- Distance ≥ 10 : fuite réussie, poursuite terminée.
- Distance 1–9 : retour à l'Étape 2.

### Modificateurs de Mouvement

**Source :** LDB 15 l.106-108

Si un participant a un **M supérieur** aux autres, il gagne autant de **DR bonus** que la différence.

> Exemple : Poursuivant M 5 vs poursuivi M 4 → +1 DR bonus au test de poursuite.
> Exemple : Perdita (cheval M 8) vs Bandit 1 (M 7) vs Bandit 2 (M 9) → Perdita +1 DR, Bandit 2 +2 DR.

---

## Calendrier Impérial (EDO)

**Source :** EDO 12 l.13, EDO 12 l.17, EDO 12 l.19-30, EDO 12 l.32-47, EDO 12 l.60-203

### Règle

#### Le calendrier › La semaine

**Huit jours :** (EDO 12 l.21)

| Jour | Sens du nom |
|---|---|
| Wellentag | Jour du travail |
| Aubentag | Jour des contributions |
| Marktag | Jour de marché |
| Backertag | Jour de fournée |
| Bezahltag | Jour de paie |
| Konistag | Jour du Roi |
| Angestag | Début de la semaine |
| Festag | Jour de fête |

(EDO 12 l.23-30)

#### Le calendrier › L'année

**Douze mois, et six fêtes entre les mois**, qui ne comptent dans aucun mois. En tout, 400 jours. (EDO 12 l.17, EDO 12 l.60-203)

| Mois ou fête | Sens | Jours | Pleine lune |
|---|---|---|---|
| **Hexenstag** | Jour du Nouvel An | 1 | les deux |
| Nachhexen | L'après-Sorcières | 32 | le 25 |
| Jahrdrung | Le tournant de l'année | 33 | le 18 |
| **Mitterfruhl** | Équinoxe de printemps | 1 | |
| Pflugzeit | Les labours | 33 | le 9 |
| Sigmarzeit | Le temps de Sigmar | 33 | les 1 et 26 |
| Sommerzeit | L'été | 33 | le 18 |
| **Sonnstill** | Solstice d'été | 1 | |
| Vorgeheim | L'avant-Mystères | 33 | le 9 |
| **Geheimnistag** | Jour des Mystères | 1 | les deux |
| Nachgeheim | L'après-Mystères | 32 | le 25 |
| Erntezeit | Les récoltes | 33 | le 18 |
| **Mittherbst** | Équinoxe d'automne | 1 | |
| Brauzeit | Les brasseurs | 33 | le 9 |
| Kaldezeit | Le mois glacial | 33 | les 1 et 26 |
| Ulriczeit | Le temps d'Ulric | 33 | le 18 |
| **Mondstille** | Solstice d'hiver | 1 | |
| Vorhexen | L'avant-Sorcières | 33 | le 9 |

(EDO 12 l.17, EDO 12 l.36-47, EDO 12 l.60-203)

#### Le calendrier › Les saisons

| Saison | Premier jour |
|---|---|
| Printemps | 17 Nachhexen |
| Été | 18 Sigmarzeit |
| Automne | 17 Nachgeheim |
| Hiver | 18 Kaldezeit |

(EDO 12 l.66-75, EDO 12 l.107-114, EDO 12 l.138-142, EDO 12 l.172-181)

#### Le calendrier › Les deux lunes

- **Mannslieb**, la grande, est pleine tous les 25 jours. C'est elle que suit le tableau. (EDO 12 l.13)
- **Morrslieb**, la petite, n'a aucun rythme. Les adeptes du Chaos font la fête quand elle est pleine. (EDO 12 l.13-15)
- **Les deux sont pleines** la nuit de Hexensnacht et celle de Geheimnisnacht. Les gens évitent leur lumière. (EDO 12 l.17)

### Preuves

Le Calendrier Impérial (CI) compte les jours de l'année du Monde Connu : **12 mois**, **6 jours
intercalés** entre les mois, et une semaine de **8 jours**. Des 6 jours intercalés, quatre sont les
fêtes des solstices et des équinoxes, deux les jours où les deux lunes sont pleines ensemble
(Hexensnacht, Geheimnisnacht). Mannslieb a un cycle de **25 jours** ; Morrslieb suit un cycle
imprévisible. `EDO 12 l.13`, `EDO 12 l.17`

**Durée de l'année — trois passages côte à côte, non tranchés ici :**

| Passage | Verbatim | Compte |
|---|---|---|
| `EDO 12 l.13` | « Le monde de Warhammer met 400 jours pour évoluer autour de Söll, son soleil, une étoile bien plus grosse et plus chaude que la nôtre. » | 400 jours |
| `EDO 12 l.17` | « Le Calendrier Impérial subdivise les 12 mois de l'année en 400 jours, plus 6 jours additionnels intercalés entre les mois. » | 400 + 6, à la lettre 406 |
| `EDO 12 l.60-203` (table) | Nachhexen finit au 32 (`EDO 12 l.73`), Nachgeheim au 32 (`EDO 12 l.137`), les dix autres mois au 33 (ex. Jahrdrung, `EDO 12 l.79-81` : son Wellentag porte le 33) | 2 × 32 + 10 × 33 = 394, + 6 intercalaires = 400 |

> « Quatre de ces jours excédentaires sont des fêtes qui marquent le tournant des saisons : les solstices d'été et d'hiver, et les équinoxes de printemps et d'automne. Les deux autres indiquent les jours où les deux lunes sont pleines en même temps » — `EDO 12 l.17`

**Jours de la semaine** (`EDO 12 l.23-30`), dans l'ordre : Wellentag « jour du travail », Aubentag
« jour des contributions », Marktag « jour de marché », Backertag « jour de fournée », Bezahltag
« jour de paie », Konistag « jour du Roi », Angestag « début de la semaine », Festag « jour de fête ».

**Mois** (`EDO 12 l.36-47`), dans l'ordre : Nachhexen, Jahrdrung, Pflugzeit, Sigmarzeit, Sommerzeit,
Vorgeheim, Nachgeheim, Erntezeit, Brauzeit, Kaldezeit, Ulriczeit, Vorhexen.

**Jours intercalés, place dans la table** (`EDO 12 l.60-203`) :

| Jour | Titre imprimé | Place |
|---|---|---|
| Hexenstag | « Hexenstag - Jour du Nouvel An » (`EDO 12 l.62`) | avant Nachhexen |
| Mitterfruhl | « Mitterfruhl - Équinoxe de printemps » (`EDO 12 l.92`) | entre Jahrdrung et Pflugzeit |
| Sonnstill | « Sonnstill - Solstice d'été » (`EDO 12 l.90`) | entre Sommerzeit et Vorgeheim (voir ci-dessous) |
| Geheimnistag | « Geheimnistag - Le Jour des Mystères » (`EDO 12 l.129`) | entre Vorgeheim et Nachgeheim |
| Mittherbst | « Mittherbst - Équinoxe d'automne » (`EDO 12 l.155`) | entre Erntezeit et Brauzeit |
| Mondstille | « Mondstille - Solstice d'hiver » (`EDO 12 l.168`) | entre Ulriczeit et Vorhexen (l'extraction l'imprime avant Kaldezeit, voir ci-dessous) |

> ⚠️ Extraction abîmée `EDO 12 l.88-100` : `EDO 12 l.90` place « Sonnstill - Solstice d'été » entre
> Jahrdrung et Mitterfruhl, et la grille de Pflugzeit est effondrée sur `EDO 12 l.92-100`
> (« Wellentag - 8 16 24 32 » l.92, « Aubentag 1 » l.100). La lune tranche la
> place des fêtes : Mannslieb est pleine tous les 25 jours (`EDO 12 l.13`). De Sommerzeit 18 (`l.122`)
> à Vorgeheim 9 (`l.127`), et d'Ulriczeit 18 (`l.186`) à Vorhexen 9 (`l.197`), le mois de 33 jours n'en
> compte que 24 : il faut un jour intercalé, Sonnstill puis Mondstille. De Brauzeit 9 (`l.165`) à
> Kaldezeit 1 (`l.179`), il y en a déjà 25 : aucun jour intercalé n'y tient.

**Suite des jours de la semaine.** Aucune phrase ne dit si un jour intercalé porte un jour de la
semaine ; la table le montre : Jahrdrung finit un Wellentag (`EDO 12 l.81`, jour 33) et Pflugzeit,
après Mitterfruhl, s'ouvre un Aubentag (`EDO 12 l.100`, « Aubentag 1 ») ; la grille de chaque mois
reprend, de Nachhexen à Vorhexen, au jour de semaine qui suit le dernier jour du mois précédent. La
table d'une seule année ne montre pas le passage d'une année à l'autre : Vorhexen finit un Aubentag
(`EDO 12 l.197`, jour 33), Nachhexen s'ouvre un Wellentag (`EDO 12 l.66`).

**Premiers jours de saison** (astérisque de la table) : printemps Nachhexen 17 (`EDO 12 l.66`,
`EDO 12 l.75`), été Sigmarzeit 18 (`EDO 12 l.107`, `EDO 12 l.114`), automne Nachgeheim 17
(`EDO 12 l.138`, `EDO 12 l.142`), hiver Kaldezeit 18 (`EDO 12 l.172`, `EDO 12 l.181`). La pleine
Mannslieb est marquée `•` (`EDO 12 l.77`).

**Voir aussi :** [Système par Étapes (EDOC — optionnel)](#système-par-étapes-edoc--optionnel) (météo par
saison), [Voyage à pied](#voyage-à-pied) (durée en jours), [`catalogue-divers.md`](catalogue-divers.md)
(dates des signes astraux dans le calendrier).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementcalendrier-imperial-edo)

---

## Voir aussi

- [`combat.md`](combat.md) — Charge, Désengagement, Fuite, Avantage, Escalade, Saut, Chute,
  Poursuite en combat, Combat Monté (règles de base).
- [`etats.md`](etats.md) — État *Exténué* (accumulation et récupération).
- [`traumatisme.md`](traumatisme.md) — Blessures Critiques (Fracture Majeure d'une patte).
- [`tests.md`](tests.md) — Difficulté des Tests (Accessible +20, Intermédiaire +0, etc.).

---

## Implémente

| Module | Ce qu'il couvre |
|---|---|
| `src/engine/travel.ts` | Vitesse de groupe (`partyWalkSpeed`), `travelSpeed` (dont allures EDOC en selle / attelage forcé), `travelPlanCalc`, `transportCost`, `forcedMarchTest`/`applyForcedMarch`, `applyTravelFatigue`. Transports payants lus depuis `src/data/vehicles.json`. |
| `src/engine/mountTravel.ts` | Montures en voyage (EDOC 4, règle optionnelle `voyage-allures`) : profils/allures en donnée (`src/data/montures.json`), vitesse M × 1,5/2,5/3 km/h (l.140), endurance des allures 12 h / BE / ½ BE (l.142-144), heures de sur-endurance comptées sur le jour (`heuresDeSurEndurance`, l.146) et séquelles d'un Incident de monte (`ligneDeLaSequelle`, `lameLedCapKmh`, l.157-174). |
| `src/noyau/journeeEnSelle.ts` | La journée en selle au-delà de l'endurance, en étapes (`rythmeEnSelle*`) : par heure de trop, un État Exténué de la bête et son Test de Résistance (l.146) ; échec → second Exténué et tirage des Incidents de monte (l.148-174), Test de Chevaucher du cavalier ou chute ; plus d'États Exténué que le BE → effondrement et dernier Test sans modificateur (l.146). |
| `src/engine/travelStages.ts` | Système par Étapes EDOC : `stageCount` (base de la route `MapRoute.etapes`, sinon règle maison `voyage-etapes-km-par-etape` bornée à 4 ; bonus de la règle `voyage-etapes-supplementaires`, au nombre de `voyage-etapes-supplementaires-nombre` ; puis les modificateurs du profil de voyage de la route, `profilDeVoyageDeLaRoute`), météo (`weatherRanges`), `forageYield`, saisons (calendrier impérial). EFFETS météo en DONNÉE (`weather.json` `conditions` ; l'équipement qui protège d'une température, EDOC 08 l.90, sur `weather.json › temperatures[].equipement`, lu par la fabrique du Test d'Exposition `exposureWaveBand` sur la route d'Étape) : `WeatherCondition`, `weatherAttackLine`, `weatherRangedUseless`, `weatherPowderUseless`, `weatherMovementWalkOnly`, `weatherResistanceTest`, `weatherVisibiliteM`, `weatherLightningNervous`. Le modificateur météo par Activité est désormais DONNÉE (`ActivityDef.weatherMod`). |
| `src/engine/weatherTestMod.ts` | Canal unique des Tests physiques sous la météo (`weatherTestMods`, EDOC 8 l.82) ; le calcul brut y est privé (#2724). |
| `src/engine/provisions.ts` | Faim (LDB 18 l.337-343) : consommation/jour, Test Résistance, malus, Brouet. |
| `src/engine/encumbrance.ts` | `effectiveMovement(c)` (M après pénalités Enc), `encumbrancePenalties()` (tiers + travelFatigue). |
| `src/noyau/travelFlow.ts` | Verdict unique d'un trajet du groupe ou d'une compagnie du tour (`refusDuTrajet`) et son devis (`devisDeTrajet`) : passage payé par passager, à sa part du passage contre travail (`partsDuPassage`, LDB 51 l.172, règle `passage-contre-travail`). Voyage jour par jour, `TravelPlan` + reprise, `TravelRecap`, cascade influençable de marche forcée, sous-système Étapes optionnel (`etapesDuJour` : chaque Étape s'ouvre et se clôt sur sa part du trajet) ; attelage forcé au pas de course (étapes `rythmeForceATerre*` : Test de Conduite d'attelage par km, Échec Stupéfiant → tirage des Problèmes de véhicule, `vehicleOps` et `occupantOps` en GameOp). |
| `src/data/vehicles.json` | Table des transports payants RAW (Diligence/Barge/Fiacre/Ferry, et la Barque au prix des modèles plus lents, LDB 51 l.178), éditable au Compendium. |
| `src/data/montures.json` | Table « Mouvement pour les montures » + Endurance des profils (verbatim EDOC 07), liée aux trappings `animaux-et-vehicules`. |
| `src/data/tables.json` › `peripeties` | Table des péripéties de voyage (`nature: rencontre`, LDB 51 l.210-221), tirée au seuil du jour par `src/noyau/rencontresDeVoyage.ts`. |

### Écarts code ↔ RAW relevés

| Point | RAW | Code | Statut |
|---|---|---|---|
| Budget d'heures PAR JOUR CALENDAIRE | « 6 heures **par jour** sans Test » (l.224) — PAR JOUR, pas par trajet | `store.travelDayHours` (accumulateur UNIQUE keyé sur `dayIndex`, remis à zéro au franchissement de jour) : les trajets à pied/en selle ENCHAÎNÉS le même jour cumulent leur budget → marche forcée dès que le cumul dépasse 6 h (un seul Test/jour, drapeau `marched`), plafond dur au-delà de `forcedMaxHours` (halte forcée) ; endurance de monture comptée sur le jour (`heuresDeSurEndurance`) | **Corrigé #340** (avant : `partirEnVoyage` repartait à neuf par trajet — 3×4 h ne déclenchaient jamais la marche forcée). |
| Heure de départ (terre & fleuve) | Canon muet (le budget/jour ne dit pas quand la journée commence) | Porte maison `voyage-heure-de-depart` (défaut ON) : départ à pied/en selle/fluvial JOUÉ de l'aube au crépuscule ; de nuit → « Attendre l'aube » (nuit jouée) ou annuler (`pendingDeparture`). Mer exemptée. | Valeur maison éditable (#340). |
| Navigation fluviale de nuit (halte au crépuscule) | Canon muet (MSRC 5) | La descente JOUÉE s'arrête au crépuscule (`finishRiverDay`) et reprend à l'aube — même cadence maison que la porte de départ | Re-tag sincérité #340 : valeur maison (ne se croit plus RAW). |
| Privation de sommeil | Canon muet (LDB 18 : Exténué non lié au sommeil manqué) | Règle maison `voyage-privation-de-sommeil` : chaque jour calendaire franchi sans nuit jouée (`lastNightDay`) → +1 Exténué « privation de sommeil » (via `applyOps` condition, retiré au prochain vrai repos) ; sous un tour de campagne, le groupe au monde dort à chaque aube hors combat (`runDailyUpkeep`, #7163) et seule l'aube passée en combat compte | Valeur maison éditable, activée par défaut (`src/data/reglesOptionnelles.json`, décision du 11 juillet 2026) (#340). |
| Voguer de nuit en mer (÷2) | « La distance parcourue par jour suppose que le vaisseau en question est doté d'un équipage assez nombreux et des installations nécessaires pour pouvoir voguer de nuit. Dans le cas contraire, divisez par deux la distance couverte en un jour. » (MDG 15 l.76) | `voguerDeNuit` (`seaVoyageFlow`) lit la règle maison `mer-voguer-de-nuit` (équipage abstrait, MDG 14 l.39) : ON (défaut) = distance pleine ; OFF = ÷2. Lu par la journée détaillée (`applySeaProgress`) et par `millesDeCroisiere`/`joursDeMer`/`dureeDeTraversee` : durée du voyage rapide, jours restants, estimation de la carte du monde | **Câblé #340, #3059** |
| Plafond marche forcée | Canon muet | 10 h/j par défaut (paramétrable) | Choix documenté dans `TRAVEL_DEFAULTS.forcedMaxHours`. |
| Barges + courant | ±30 % | Implémenté via `route.speed[mode]` | Conforme. |
| Péripétie seuil d10 | « événement sur un résultat de 8 » | `perilDie = 8` (0 = désactivé) | Conforme. |
| Vitesse monture en km/h | M × 1,5 / 2,5 / 3 (EDOC 07 l.140) | `mountedSpeedKmh` (bête la plus lente, allure plafonnée par Perte d'un fer / non-trot) | Conforme (règle `voyage-allures`). |
| Endurance monture (allures) | EDOC 07 l.142-146 : 12 h au pas, BE h au trot, ½ BE au galop ; au-delà +Exténué/Tests/effondrement | `allureEnduranceHours` + étapes `rythmeEnSelle` (Exténué journalier des bêtes — la halte de nuit vaut repos) | Conforme. |
| Tableau Incidents de Monte | EDOC 07 l.148-174 | étape à table `rythmeEnSelleIncident` (chute cavalier 2 m, -20 Chevaucher, fer→pas, Boiteux/Patte brisée) — fer/sangle/boiteux REMIS EN ÉTAT à l'arrivée (RAW sans coût ni durée) | Conforme ; remise en état à l'étape = choix documenté. |
| Véhicules (Problèmes de Véhicule) | EDOC 07 l.229 (allure forcée : Test de Conduite d'attelage/km, -10/km au galop) + l.253 (Échec Stupéfiant → table) | étapes `rythmeForceATerre`, `rythmeForceATerreVehicule` et `rythmeForceATerreControle` (travelFlow) ; Incontrôlable non maîtrisé (`nonMaitrise`, l.284) et Cassé (`plusViteQueLaMarche`, l.268) plus vite que le pas → Accident ; Endommagé → cadence de base jusqu'à réparation | Conforme ; après un échec, le galop ne reprend pas le même jour (choix documenté, RAW muet). |

---

## Ramer et tenir la voile

### Règle

#### Avancer › Ramer ou tenir la voile

**Aucun Test** pour ramer sur une eau calme si tu as Ramer, ou pour naviguer par vent calme si tu as Voile et assez d'équipage. (LDB 09 l.442, LDB 09 l.569)

**Test de Ramer ou de Voile** pour une course-poursuite, des rapides, des hauts-fonds ou du mauvais temps. (LDB 09 l.442, LDB 09 l.569)

**Un nœud, ou ligoter quelqu'un.** Voile marche aussi. (LDB 09 l.569)

### Preuves

> « Il s'agir de votre adresse à manier une pagaie et à diriger un bateau sur l'eau. La Compétence Ramer est généralement utilisée lors des courses-poursuites, pour traverser des rapides, éviter désespérément des pieuvres des tourbières, ou pour des prouesses inhabituelles, ou dangereuses, similaires. Quiconque possède la Compétence est automatiquement considéré comme capable de filer habilement sur un étang ou une rivière calme sans Test. Ceux qui ne possèdent pas la Compétence peuvent devoir effectuer un Test, sauf pour les manœuvres de base. » — `LDB 09 l.442`

> « C'est votre capacité à piloter et manœuvrer un voilier – y compris gérer les nœuds, le gouvernail, la mesure du vent, etc. En partant du principe que vous disposez d'un équipage suffisamment entraîné sur votre vaisseau, vous utilisez uniquement la Compétence Voile quand vous devez pousser votre vaisseau pour effectuer une course-poursuite, naviguer sur des hauts-fonds particulièrement dangereux, lutter contre de mauvaises conditions météo, ou lors de difficultés similaires. Naviguer simplement par vent calme ou guider un bateau dans le sens du courant ne nécessite pas de Test pour ceux qui possèdent Voile. La Compétence peut aussi être utilisée pour des activités liées à la voile, comme faire des nœuds ou les utiliser pour ligoter des personnes. » — `LDB 09 l.569`

---

## Navigation fluviale — Tests de Navigation (MSRC)

**Source :** MSRC 7 l.11-17

### Règle

#### Avancer › À la barre

**Test de Navigation.** Voile sur un voilier, fait par la personne à la barre. Ramer sur une barque, fait par le meilleur rameur. (MSRC 07 l.11, MSRC 07 l.13)

**Quand.** Seulement si quelque chose d'inhabituel l'exige. Avec les Étapes de voyage, un Test par Étape. (MSRC 07 l.15)

**Savoir (Voies fluviales).** +1 DR, sur les fleuves, les rivières et les canaux. (MSRC 07 l.13)

**Personne ne sait tenir la voile.** Chaque matin, Test d'Agilité (+0). Raté : 20 % moins vite ce jour-là, ou deux fois moins vite à −6 DR. (MSRC 07 l.17)

### Preuves

> « Sur un bateau à voile, le Test est réalisé par le Personnage à la barre ; sur une barque, c'est le rameur avec le plus de points de Compétence qui s'en occupe. Les Personnages qui disposent de la Compétence Savoir (Voies fluviales) peuvent bénéficier d'un bonus de +1 DR aux Tests de **Navigation**. Ce bonus ne s'applique que sur les fleuves, les rivières et les canaux. » — `MSRC 7 l.13`

> « Ramer est une Compétence de base, ce qui veut dire que tous les Personnages ont le droit de faire des Tests de **Ramer**, qu'ils aient augmenté la compétence ou pas. Ce n'est pas le cas de la Compétence Voile. Les Personnages qui ne l'ont pas ont peu de chance de réussir à faire quoi que ce soit d'utile sur un voilier. Au début de chaque jour de voyage, demandez aux Personnages concernés un Test d'**Agilité Intermédiaire (+0)**. Si le Test est un échec, la vitesse de déplacement du bateau est réduite ce jour-là de 20%. Toutefois, si le résultat est un Échec spectaculaire (-6DR), la vitesse de mouvement du bateau est divisée par deux pour la journée. » — `MSRC 7 l.17`

**Voir aussi :** [Navigation maritime — Tests de Navigation (MDG)](#navigation-maritime--tests-de-navigation-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementnavigation-fluviale-tests-de-navigation-msrc)

---

<!-- MDG-INTEGRATION -->

## Navigation maritime — Tests de Navigation (MDG)

**Source :** MDG 13 l.17-20, l.22-24

### Règle

#### Avancer › À la barre

**Le personnage à la barre** fait les Tests de Navigation. C'est celui qui est le mieux placé pour diriger le navire. Les autres peuvent l'aider. (MDG 13 l.24)

| Le navire avance | La Compétence du Test |
|---|---|
| À la voile | Voile. Sans elle, tu ne peux pas piloter en mer. |
| À la rame | Ramer du meilleur rameur |
| À la vapeur | Métier (Ingénieur) |
| Tiré par une bête captive | Dressage |
| Par une roue à aubes où l'on court | Commandement, ou Intimidation si les coureurs sont forcés |
| Par la magie | Langue (Magick) |

(MDG 13 l.15, MDG 13 l.18-19, MDG 13 l.30-36)

**Savoir (Océans).** Ajoute à ton score le chiffre des dizaines de cette Compétence, en mer seulement. (MDG 13 l.20)

### Preuves

« Test de Navigation » est le terme générique pour les Tests de Compétence assurant qu'un navire progresse et manœuvre correctement. La Compétence dépend du mode de propulsion : **Voile** (Personnage à la barre) pour un voilier, **Ramer** (rameur au score le plus élevé, les autres en Soutien) pour un bateau à avirons. **Savoir (Océans)** donne un bonus sur les Tests de Navigation égal au **premier chiffre** du score (Savoir (Océans) 36 → +3) ; ce bonus ne s'applique que sur l'océan. Contrairement à la navigation fluviale, sans la Compétence **Voile** on ne peut piloter un voilier en mer, et des Tests sont obligatoires pour progresser.

Le **Personnage à la barre** est celui le mieux placé pour influencer le mouvement du vaisseau au moment du Test ; il n'est pas forcément littéralement à la barre (gouvernail, voiles, avirons). Il peut recevoir du **Soutien**.

> « *Tests de Navigation* » est un terme générique pour désigner les Tests de Compétence nécessaires afin de s'assurer qu'un navire progresse sur son trajet et effectue ses manœuvres de manière appropriée. » — `MDG 13 l.17`

Autres formes de propulsion : Propulsion à vapeur → **Métier (Ingénieur)** ; Bête captive → **Dressage** ; Roue à aubes → **Commandement** (coureurs consentants) ou **Intimidation** (non consentants) ; Magie → **Langue (Magick)**. `MDG 13 l.30-36`

**Voir aussi :** [Progression d'un navire (MDG)](#progression-dun-navire-mdg), [Tests d'équipage (MDG)](#tests-déquipage-mdg), [`tests.md`](tests.md) (Soutien, Difficulté).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementnavigation-maritime-tests-de-navigation-mdg)

---

## Progression d'un navire (MDG)

**Source :** MDG 13 l.41-81

### Règle

#### Avancer › Quand faire un Test de Navigation

| Les conditions | Difficulté | Un Test par |
|---|---|---|
| Mer calme | +20 | période de travail |
| Eaux agitées | +0 | période de travail |
| Fort vent et grosses vagues | −10 | heure |
| Le long d'une côte rocheuse | −10 | heure |
| La même côte dans un épais brouillard | −20 | heure |
| Des récifs en pleine tempête | −30 | Round |

(MDG 13 l.85-92)

**Une période de travail** dure 8 heures à la voile, 2 heures à la rame. (MDG 13 l.62)

| DR du Test | Le navire avance de |
|---|---|
| 4 ou plus | son Mouvement + 2 |
| 1 à 3 | son Mouvement + 1 |
| −2 à 0 | son Mouvement |
| −4 à −3 | son Mouvement − 1 |
| −5 ou moins | la moitié de son Mouvement |

(MDG 13 l.68-75)

#### Avancer › Vitesse et distance

| Mouvement | Par Round | En 1 heure | En 2 heures | En 8 heures |
|---|---|---|---|---|
| 1 | 2 m | 1,5 km | 3 km | 13 km |
| 2 | 4 m | 2,5 km | 5 km | 19 km |
| 3 | 6 m | 4 km | 8 km | 32 km |
| 4 | 8 m | 5 km | 10 km | 38 km |
| 5 | 10 m | 6,5 km | 13 km | 51 km |
| 6 | 12 m | 7 km | 14 km | 58 km |
| 7 | 14 m | 9 km | 18 km | 70 km |
| 8 | 16 m | 10 km | 19 km | 77 km |
| 9 | 18 m | 11 km | 22 km | 90 km |
| 10 | 20 m | 12 km | 24 km | 96 km |

(MDG 13 l.47-60)

### Preuves

Comme un personnage, un navire a un Attribut **Mouvement (M)** déterminant sa vitesse. Le Test de Navigation est comparé au tableau de Progression, l'effet modifiant le M utilisé pour le déplacement :

| DR du Test | Effet |
|---|---|
| 4 ou plus | Vitesse maximale : déplacement de **M+2** |
| 1 à 3 | Bonne progression : **M+1** |
| –2 à 0 | Normal : **M** |
| –3 à –4 | Lent : **M–1** |
| –5 ou moins | Lutte : **½ M** (arrondi inférieur) |

Vitesses de Mouvement (extrait) : M = mètres/Round = M×2 ; milles par Période de travail de 2 h ≈ M (M1→2, M5→8, M10→15) ; par Période de 8 h ≈ M×... (M1→8, M5→32, M10→60). `MDG 13 l.47-60`

Les **Périodes de travail** sont des laps liés à la fatigue : rameurs ≈ **2 h** avant Test contre l'épuisement, voiles/barre ≈ **8 h**. `MDG 13 l.62`

Le MJ fixe la fréquence et la difficulté des Tests selon les conditions : Mer calme → **Accessible (+20)**, 1 Test/Période de travail ; Eaux agitées → **Intermédiaire (+0)**, 1/Période ; Fort vent et grosses vagues / côte rocailleuse → **Complexe (–10)**, 1/heure ; côte rocailleuse + épais brouillard → **Difficile (–20)**, 1/heure ; Gueule du dragon en tempête → **Très Difficile (–30)**, 1/Round. `MDG 13 l.85-92`

**Voir aussi :** [Navigation maritime — Tests de Navigation (MDG)](#navigation-maritime--tests-de-navigation-mdg), [Forcer le rythme et épuisement (MDG)](#forcer-le-rythme-et-épuisement-mdg), [Manœuvres et vitesses maximum (MDG)](#manœuvres-et-vitesses-maximum-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementprogression-d-un-navire-mdg)

---

## Forcer le rythme et épuisement (MDG)

**Source :** MDG 13 l.95-111

### Règle

#### Avancer › Aller plus vite

| Pour gagner | À la voile | À la rame |
|---|---|---|
| 1 de Mouvement | Test de Voile (−30) | Test de Ramer (−20) |
| 2 de Mouvement | impossible | Test de Ramer (−30) |

(MDG 13 l.99-105)

**Durée.** Jusqu'à la prochaine période de travail, ou jusqu'au prochain Test de Navigation. Savoir (Océans) n'aide pas. (MDG 13 l.97, MDG 13 l.107)

**Fatigue.** À la fin d'une période de travail, ceux qui ont manœuvré les voiles ou ramé font un Test de Résistance (+20), ou (−10) s'ils ont forcé le rythme. Raté : 1 État Exténué. (MDG 13 l.111)

### Preuves

Un équipage peut tenter d'augmenter sa vitesse via un **Test de Voile ou de Ramer** (ce n'est PAS un Test de Navigation, donc Savoir (Océans) n'aide pas) :
- **+1 M** : Voile **Très Difficile (–30)** ou Ramer **Difficile (–20)**.
- **+2 M** : Voile n/a ; Ramer **Très Difficile (–30)**.

Le bonus dure jusqu'à la prochaine Période de travail (8 h voiles, 2 h avirons) ou jusqu'au prochain Test de Navigation imposé par les circonstances.

**Épuisement** : à la fin d'une Période de travail, chaque membre d'équipage maniant voiles/avirons réussit un **Test de Résistance Accessible (+20)** ou reçoit un État *Exténué*. S'ils ont Forcé le rythme, ce Test devient **Résistance Complexe (–10)**.

> « À la fin d'une Période de travail, les membres d'équipage impliqués dans le maniement des voiles ou des avirons doivent réussir un Test de **Résistance Accessible (+20)** sous peine de recevoir un État *Exténué*. » — `MDG 13 l.111`

**Qui est impliqué** : ceux qui manient voiles ou avirons, pas tout l'équipage.
- « les rameurs travaillent 2 heures avant de devoir effectuer un Test contre l'épuisement tandis que ceux qui ajustent les voiles et dirigent la barre peuvent travailler 8 heures » — `MDG 13 l.62`.
- Rôles d'équipage (MDG 14 l.24-32) : le **Timonier** (Voile) pilote, le **Mousse** (Voile ou Ramer) ; Capitaine (Commandement), Vigie (Perception), Navigateur (Orientation), Artilleur, Cuisinier, Chirurgien, Chansonnier ont une autre Compétence de poste.
- « Ce sont les Mousses qui réduisent la voilure ou qui rament » — `MDG 14 l.69`.
- Celui qui Force le rythme fait un Test de Voile ou de Ramer (MDG 13 l.95-111) : il manie voiles ou avirons.

**Cadence** : une Période de travail dure 8 h aux voiles, 2 h aux avirons (`MDG 13 l.62`).
- La distance d'un jour suppose un navire qui vogue de nuit (`MDG 15 l.76`).
- La valeur **É** d'un navire est l'équipage minimal « pendant une durée relativement courte de navigation rigoureuse, par exemple une Période de travail de huit heures » — `MDG 12 l.41`.
- Le jeu résout un Test par membre impliqué et par jour de voyage (décision #1595, issuecomment-6153021022).

**Voir aussi :** [Progression d'un navire (MDG)](#progression-dun-navire-mdg), [`etats.md`](etats.md) (Exténué).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementforcer-le-rythme-et-epuisement-mdg)

---

## Manœuvres et vitesses maximum (MDG)

**Source :** MDG 13 l.113-142

### Règle

#### Avancer › Manœuvrer

**Éviter un obstacle, pointer ses canons.** Le personnage à la barre fait un Test de Navigation avec la Manœuvre du navire, Man sur sa fiche, en bonus ou en malus. (MDG 13 l.115, MDG 13 l.119)

#### Avancer › Aller trop vite pour la coque

**Jusqu'à 4 de Mouvement en plus de celui du navire.** Aucun risque. (MDG 13 l.125)

**Au-delà.** Le navire fait un Test de Résistance avec son Endurance. Raté : il subit des Dégâts, plus 1 par DR négatif. (MDG 13 l.125, MDG 13 l.142)

| En plus | Difficulté | Un Test par | Dégâts |
|---|---|---|---|
| 5 | +20 | heure | 1 |
| 6 | +0 | heure | 2 |
| 7 | −10 | minute | 3 |
| 8 | −20 | Round | 5 |
| 9 ou plus | −30 | Round | 8 |

(MDG 13 l.129-140)

### Preuves

**Test de Manœuvre** : chaque fois qu'une manœuvre est nécessaire (éviter un obstacle, pointer les canons), le Personnage à la barre effectue un Test de Navigation modifié par la **Caractéristique Man** du bateau. C'est un type de Test de Navigation (tous les modificateurs de Navigation s'y appliquent), mais les facteurs propres aux Manœuvres ne s'appliquent qu'à elles.

**Vitesse maximum** : un navire peut aller jusqu'à **M+4** sans risque. Au-delà, **Test d'Endurance** sous peine de Dégâts (tableau *Ça va lâcher, capitaine !*) :

| Mouvement | Test de Résistance | Régularité | Dégâts |
|---|---|---|---|
| M+5 | Accessible (+20) | 1/heure | 1+X |
| M+6 | Intermédiaire (+0) | 1/heure | 2+X |
| M+7 | Complexe (–10) | 1/minute | 3+X |
| M+8 | Difficile (–20) | 1/Round | 5+X |
| M+9 ou plus | Très Difficile (–30) | 1/Round | 8+X |

X = nombre de DR négatifs du Test de Résistance raté. `MDG 13 l.142`

**Voir aussi :** [Progression d'un navire (MDG)](#progression-dun-navire-mdg), [Collisions de navires (MDG)](#collisions-de-navires-mdg), [`tests.md`](tests.md) (DR).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementman-uvres-et-vitesses-maximum-mdg)

---

## Salissures de coque (MDG)

**Source :** MDG 13 l.144-159

### Règle

#### Avancer › Coque encrassée

**Chaque semaine en mer sans entretien.** Test de Résistance du navire. Raté : 1 niveau de Salissures de plus. (MDG 13 l.148)

| Niveau | Manœuvre | Mouvement | Nettoyage |
|---|---|---|---|
| 1 | −1 DR | – | 5 % de son prix |
| 2 | −1 DR | −1 | 10 % |
| 3 | −2 DR | −1 | 15 % |
| 4 | −2 DR | −2 | 20 % |
| 5 | −3 DR, et −1 DR à tout Test de Navigation | −2 | 25 % |

(MDG 13 l.152-159)

**Nettoyer.** Un petit navire se gratte à la main, échoué sur une plage, ou grâce à un sort bien trouvé. À partir de la Taille Moyenne, il faut une cale sèche. (MDG 13 l.150)

### Preuves

Sans entretien, un navire accumule algues, coquillages, tarets et xylophages. Pour chaque **semaine** en mer sans entretien, **Test de Résistance** pour le vaisseau ; chaque échec ajoute un niveau de Salissures :

| Niveau | Effets | Réparation |
|---|---|---|
| 1 | –1 DR Manœuvres | 5 % du coût de base |
| 2 | –1 DR Manœuvres, –1 M | 10 % |
| 3 | –2 DR Manœuvres, –1 M | 15 % |
| 4 | –2 DR Manœuvres, –2 M | 20 % |
| 5 | –3 DR Manœuvres, –2 M, –1 DR tous Tests de Navigation | 25 % |

Les petits navires peuvent être nettoyés par Compétences/Sorts/Miracles ou en les échouant ; un bateau de Taille Moyenne ou plus doit aller en **cale sèche** pour gratter sa coque. `MDG 13 l.150`

**Voir aussi :** [Réparer un navire (MDG)](#réparer-un-navire-mdg), [Entretien du navire (Activité en mer) (MDG)](#entretien-du-navire-activité-en-mer-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementsalissures-de-coque-mdg)

---

## Météo de la Mer des Griffes (MDG)

**Source :** MDG 13 l.162-243

### Règle

#### Le temps › Météo du jour

**Lance 1d10 pour chaque colonne.** +2 au printemps et en automne, +4 en hiver. Sur une mer plus chaude, −2 à la température et à la vue. (MDG 13 l.164, MDG 13 l.166)

| Jet | Pluie | Température |
| --- | --- | --- |
| 1 | – | caniculaire |
| 2 | – | chaude |
| 3–4 | – | douce |
| 5–6 | – | douce |
| 7–8 | légère | douce |
| 9 | légère | froide |
| 10 | forte | froide |
| 11–12 | très forte | froide |
| 13 | forte | glaciale |
| 14 | – | glaciale |

(MDG 13 l.170-181)

| Jet | Vue | Vent |
| --- | --- | --- |
| 1 | claire | calme plat |
| 2 | claire | légère brise |
| 3–4 | claire | brise fraîche |
| 5–6 | brume | modéré |
| 7–8 | brume | violent |
| 9 | brouillard | tempête |
| 10 | purée de pois | modéré |
| 11–12 | brume | brise fraîche |
| 13 | brume | légère brise |
| 14 | claire | calme plat |

(MDG 13 l.170-181)

#### Le temps › Pluie ou neige

- **Légère** : −10 en Athlétisme, en Escalade et au tir à la poudre noire. (MDG 13 l.191-192)
- **Forte** : −20 aux mêmes, et −10 en Commandement, Orientation, Perception, Ramer et Voile. (MDG 13 l.193-196)
- **Très forte** : −30 aux premiers, −20 aux seconds, −10 à tout le reste. (MDG 13 l.197-200)

#### Le temps › Chaleur et froid à bord

| Température | Test de Résistance | Raté | Eau par jour |
|---|---|---|---|
| Caniculaire | (+0) toutes les 2 heures | la chaleur | 4 litres |
| Chaude | (+20) toutes les 4 heures | la chaleur | 3 litres |
| Froide | (+20) toutes les 4 heures | le froid | |
| Glaciale | (+0) toutes les 2 heures | le froid | |

(MDG 13 l.209, MDG 13 l.213, MDG 13 l.221, MDG 13 l.225)

**Sans cette eau.** L'équipage souffre de la soif. Le froid, la chaleur et la soif sont dans « Voyager par la route ». (MDG 13 l.209, MDG 13 l.213)

#### Le temps › Brume et brouillard

**Au tir, en Orientation et en Perception à la vue**, si la cible est trop loin : (MDG 13 l.235-243)

- **Brume** : −1 DR au-delà de 20 mètres. (MDG 13 l.235-237)
- **Brouillard** : −2 DR au-delà de 10 mètres. (MDG 13 l.238-240)
- **Purée de pois** : −3 DR au-delà de 5 mètres. (MDG 13 l.241-243)

### Preuves

Lancer 1d10 pour chaque aspect (Précipitations, Température, Visibilité, Vents) au tableau *Météo de la Mer des Griffes*. Scores de base = été ; **+2** en automne/printemps, **+4** en hiver. Mer plus chaude : –2 (min 1) sur Température et Visibilité.

**Effets des Précipitations** — périmètre :

> « La présence de pluie et de neige a les effets suivants pour les Personnages sur le pont d'un navire : » — `MDG 13 l.185`

| Précipitations | Effets (`MDG 13 l.187-200`, verbatim) |
|---|---|
| Légères | –10 sur les Tests d'Athlétisme, d'Escalade et de Projectiles (Poudre noire) |
| Abondantes | –20 sur les Tests d'Athlétisme, d'Escalade et de Projectiles (Poudre noire), –10 sur les Tests de Commandement, d'Orientation, de Perception, de Ramer et de Voile |
| Très abondantes | –30 sur les Tests d'Athlétisme, d'Escalade et de Projectiles (Poudre noire), –20 sur les Tests de Commandement, d'Orientation, de Perception, de Ramer et de Voile, –10 sur tous les autres Tests |

**Température** : Caniculaire → Test **Résistance Intermédiaire (+0)** toutes les 2 h (échec = Exposition à la Chaleur), 4 L d'eau/jour sinon Soif ; Chaude → **Résistance Accessible (+20)** toutes les 4 h, 3 L/jour ; Médiane → aucun effet ; Froide → **Accessible (+20)** toutes les 4 h (Exposition au Froid) ; Glaciale → **Intermédiaire (+0)** toutes les 2 h. `MDG 13 l.207-225`

**Visibilité** : Dégagé → rien ; Brume → –1 DR Projectiles/Orientation/Perception à la vue au-delà de 20 m ; Brouillard → –2 DR au-delà de 10 m ; Purée de pois → –3 DR au-delà de 5 m. `MDG 13 l.231-243`

**Voir aussi :** [Vents (MDG)](#vents-mdg), [Orientation et phares (MDG)](#orientation-et-phares-mdg), [`etats.md`](etats.md) (Exposition).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementmeteo-de-la-mer-des-griffes-mdg)

---

## Vents (MDG)

**Source :** MDG 13 l.246-304

### Règle

#### Le temps › Le vent

**D'où il vient.** 1d10 : 1 à 6, le vent dominant, d'ouest sur la Mer des Griffes ; 7, du nord ; 8, du sud ; 9, d'ouest ; 10, d'est. (MDG 13 l.252-260)

**Quand il change.** À l'aube, à midi, au crépuscule et à minuit, lance 1d10. Sur 1, il monte ou baisse d'un cran, une chance sur deux. (MDG 13 l.272)

| À la voile | Vent arrière | Vent de côté | Vent de face |
|---|---|---|---|
| Calme plat | Encalminé | Encalminé | Encalminé |
| Légère brise | – | – | −10 % |
| Brise fraîche | +10 % | virer de bord : +10 % | −25 % |
| Modéré | +25 % | virer de bord : +25 % | −50 % |
| Violent | +25 % | affaler les voiles | affaler les voiles |
| Tempête | affaler les voiles | affaler les voiles | affaler les voiles |

(MDG 13 l.278-286)

**Sans voile.** Rien jusqu'à la brise fraîche. Vent modéré : −10 % de face. Vent violent : +10 % vent arrière, −5 % de côté, −25 % de face. (MDG 13 l.274, MDG 13 l.282-285)

**Ces pourcentages** changent le Mouvement ou la distance, avant tout autre modificateur. (MDG 13 l.274)

- **Encalminé** : la voile ne sert plus. Le courant emporte le navire, le plus souvent à 1 de Mouvement. Une barque peut le remorquer, à 1 de Mouvement et −4 DR en Manœuvre. (MDG 13 l.298, MDG 13 l.300)
- **Virer de bord** : Test de Navigation (+0). Raté : pas de bonus. (MDG 13 l.304)
- **Affaler les voiles** : Test de Navigation (+0). Raté : une Blessure Critique au gréement. Ensuite, jette l'ancre, ou le vent pousse le navire au quart de sa vitesse. (MDG 13 l.292, MDG 13 l.294)

### Preuves

Le vent affecte surtout la voile. **Rose des vents** (1d10) : 1-6 dominant (ouest sur la Mer des Griffes), 7 nord, 8 sud, 9 ouest, 10 est. La direction du vent comparée à celle du bateau donne un Vent de face, arrière ou latéral (bâbord/tribord). `MDG 13 l.250-270`

Force du vent tirée au début, mise à jour à l'aube/midi/crépuscule/minuit (1d10, un 1 = changement d'un cran). **Effet du vent** (% avant la barre = voiles, après = autres moyens) :

| Force | Vent arrière | Vent latéral | Vent de face |
|---|---|---|---|
| Calme plat | Encalminé | Encalminé | Encalminé |
| Légère brise | +0/+0 | +0/+0 | –10/+0 |
| Brise fraîche | +10/+0 | Virement +10/+0 | –25/+0 |
| Vent modéré | +25/+0 | Virement +25/+0 | –50/–10 |
| Vent violent | +25/+10 | Affaler/–5 | Affaler/–25 |
| Tempête | Affaler | Affaler | Affaler |

**Affaler les voiles** : Test **Navigation Intermédiaire (+0)** ; échec = Critique immédiat sur les voiles. Tant que le vent souffle ainsi, jeter l'Ancre ou se déplacer à 25 % de la vitesse dans la direction poussée. **Encalminé** : pas de déplacement à la voile (immobile ou tiré par le courant, M1 en général ; remorquage par embarcation de bord = ensemble M1, –4 DR Man). **Virement de bord** : augmente le M via Test **Navigation Intermédiaire (+0)** réussi. `MDG 13 l.288-304`

**Voir aussi :** [Météo de la Mer des Griffes (MDG)](#météo-de-la-mer-des-griffes-mdg), [Détroits et tourbillons (MDG)](#détroits-et-tourbillons-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementvents-mdg)

---

## Orientation et phares (MDG)

**Source :** MDG 13 l.307-351

### Règle

#### Trouver sa route › Garder le cap

**Test d'Orientation, un par jour** en général. (MDG 13 l.311)

| DR du Test | Ce qui arrive |
|---|---|
| 4 ou plus | Tu sais où va le navire. Avec une carte, tu sais aussi où il est. |
| 0 à 3 | Il va bien où tu crois. |
| −2 à −1 | Petit écart. Rien la première fois, puis lance sur la table. |
| −4 à −3 | Lance sur la table. |
| −5 ou moins | Lance sur la table, avec +2. |

(MDG 13 l.313-320)

| 1d10 | Changement de cap |
|---|---|
| 1–3 | Tu ne sais plus où tu es sur la carte. |
| 4–6 | Le trajet dure 10 % de plus. |
| 7–9 | Le trajet dure 25 % de plus. |
| 10–11 | Le navire a tourné de 90 degrés. |
| 12 | Il a fait demi-tour. |

(MDG 13 l.324-331)

**De quel côté.** 1d10 : 1 à 5 à tribord, 6 à 10 à bâbord. (MDG 13 l.322)

#### Trouver sa route › Phares et cloches

**Voir le phare.** Test de Perception : (+40) jusqu'à 8 km, (+0) jusqu'à 16 km, (−20) jusqu'à 24 km. (MDG 13 l.337, MDG 13 l.339-345)

**Phare en vue.** Ajoute à ton score d'Orientation le chiffre des dizaines de ton Savoir (Océans). S'il est près d'un danger, +20 en Perception pour voir ce danger. (MDG 13 l.335, MDG 13 l.347)

**Une cloche.** Elle porte deux fois moins loin et donne +2 DR en Orientation. Le brouillard ne la gêne pas. (MDG 13 l.351)

### Preuves

Un **Test d'Orientation** par jour de voyage (règle de base). Tableau *Repères* :

| DR | Effets |
|---|---|
| 4 ou plus | Le Navigateur connaît la direction et peut pointer le bateau sur une carte |
| 0 à 3 | Le bateau avance dans la direction supposée |
| –2 à –0 | Légère déviation : sans effet la 1ʳᵉ fois ; si répété → Changement de cap |
| –3 à –4 | Déviation : jet sur Changement de cap |
| –5 ou moins | Forte déviation : Changement de cap +2 |

**Changement de cap** (1d10 ; direction 1-5 tribord, 6-10 bâbord) : 1-3 perd sa position sur la carte (sans conséquence) ; 4-6 +10 % de temps ; 7-9 +25 % ; 10-11 déviation de 90° ; 12 demi-tour. `MDG 13 l.322-331`

**Phares** : visibles, ils donnent un bonus aux Tests d'Orientation = premier chiffre de Savoir (Océans). Voir la lumière = **Test de Perception** : Facile (+40) à ≤5 milles, Intermédiaire (+0) à 5-10, Difficile (–20) à 10-15. Phare près d'un danger : +20 pour repérer ce danger. **Clochers** (ex. Bilbali) : seulement +2 DR à l'Orientation, distances divisées par deux, mais utiles par brouillard. `MDG 13 l.333-351`

**Voir aussi :** [Provisions et équipement de navigation (MDG)](#provisions-et-équipement-de-navigation-mdg) (Boussole +1 DR), [Tests d'équipage (MDG)](#tests-déquipage-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementorientation-et-phares-mdg)

---

## Course-poursuite navale (MDG)

**Source :** MDG 13 l.354-420

### Règle

#### Se poursuivre › Distance entre les navires

**Une Distance de 1** vaut 10 mètres. À 0, le poursuivant touche sa cible, ou la dépasse. (MDG 13 l.362, MDG 13 l.403)

| La cible s'échappe à | Quand |
|---|---|
| 10 | Brouillard épais, dédale de rochers |
| 30 | Faible lumière, fjords ou criques |
| 50 | Brume légère, rochers et bancs de sable proches |
| 70 | Haute mer un peu houleuse |
| 100 | Haute mer calme, temps clair |

(MDG 13 l.364-370)

**Loin l'un de l'autre.** Un Test tous les 10 Rounds, dont le résultat compte dix fois. Un Test par Round dès que les navires peuvent se tirer dessus. (MDG 13 l.356, MDG 13 l.358)

#### Se poursuivre › Un tour de poursuite

**Chaque navire fait un Test de Navigation, par ordre d'Initiative.** Il avance de ses mètres par Round divisés par 10, au moins 1, puis : (MDG 13 l.376, MDG 13 l.381-382)

- **4 DR ou plus** : 1 de plus. (MDG 13 l.380-383)
- **0 à 3 DR** : rien ne change. (MDG 13 l.384-387)
- **−1 à −3 DR** : 1 de moins. (MDG 13 l.388-392)
- **−4 DR ou moins** : 2 de moins. (MDG 13 l.393-397)

**Un navire lent.** −1 DR avec 3 de Mouvement, −2 DR avec 2, −3 DR avec 1. (MDG 13 l.399)

### Preuves

Adaptation des règles de Poursuite terrestres à plus grande échelle. Sauf interaction directe (canons, sorts), demander les Tests de Distance **tous les 10 Rounds** et **×10** le résultat ; revenir au Round normal dès que les équipages peuvent interagir. Chaque bateau = un individu ; on parle de **Cible** et de **Poursuivants**.

**1 — Déterminer la Distance** : avance de la Cible ; 1 point = **10 mètres**. Distance d'échappement selon l'environnement : brouillard/labyrinthe rocheux 10 ; fjords/criques 30 ; brume + rochers 50 ; mer houleuse 70 ; mer d'huile/temps dégagé 100. `MDG 13 l.364-370`

**2 — Test et actualisation** : par ordre d'Initiative, **Test de Navigation** pour le Mouvement ; tableau dédié (m parcourus ÷10, min 1, puis +1 / inchangé / –1 / –2 selon DR). Pénalité de petit M : M3 –1 DR, M2 –2 DR, M1 –3 DR. `MDG 13 l.378-399`

**3 — Déterminer l'issue** : recalculer la Distance, retour à l'étape 2. Distance 0 = Cible attrapée → attaquer ou poursuivre un autre membre. `MDG 13 l.401-403`

**Voir aussi :** [`deplacement.md`](deplacement.md#poursuites) (Poursuite terrestre LdB 15), [Tests d'équipage (MDG)](#tests-déquipage-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementcourse-poursuite-navale-mdg)

---

## Collisions de navires (MDG)

**Source :** MDG 13 l.423-464

### Règle

#### Collisions › Voir un danger à temps

**La vigie a trois chances**, à 100, 50 puis 10 mètres. Quand elle le voit, le personnage à la barre tente de l'éviter. (MDG 13 l.427, MDG 13 l.431-435)

| À | Test de Perception | Test de Manœuvre |
|---|---|---|
| 100 mètres | −20 | +40 |
| 50 mètres | +0 | +20 |
| 10 mètres | +20 | −10 |

(MDG 13 l.429-435)

**Ensuite**, évité ou non, il faut un Test d'Orientation pour retrouver son cap. (MDG 13 l.438)

#### Collisions › Dégâts d'une collision

**Indice de Collision.** Bonus d'Endurance du navire + dizaines des Blessures qui lui restent. (MDG 13 l.444)

**Dégâts.** Chacun subit l'Indice de l'autre + le Mouvement de celui qui percute, à la coque. De front, ajoute le Mouvement des deux. (MDG 13 l.446, MDG 13 l.462, MDG 13 l.464)

- **Le navire touché s'éloigne** : retire son Mouvement aux Dégâts. (MDG 13 l.455)
- **Touché à la poupe** : 2 PA. (MDG 13 l.456)
- **Touché au milieu de la coque** : Dégâts doublés. (MDG 13 l.457)
- **Chaque barreur** peut faire un Test de Manœuvre pour limiter le choc ou l'aggraver. Ses DR s'enlèvent ou s'ajoutent à l'Indice des deux navires. (MDG 13 l.458-461)

### Preuves

La vigie a **trois chances** de repérer une trajectoire de collision ; ensuite le Personnage à la barre fait un **Test de Manœuvre** pour l'éviter. *Gestion des périls* (selon distance) : 100 m → Perception Difficile (–20) / Manœuvre Facile (+40) ; 50 m → Intermédiaire (+0) / Accessible (+20) ; 10 m → Accessible (+20) / Complexe (–10). Après tout péril croisé, un **Test d'Orientation** est nécessaire. `MDG 13 l.429-438`

**Indice de Collision** = Bonus d'Endurance du bateau + ses Blessures restantes (E 20, 15 Blessures → IC 3 : BE 2 + BB 1). En collision, chaque navire reçoit des Dégâts = **IC de l'autre + M du navire qui a causé la collision**. `MDG 13 l.442-446`

**Facteurs** : cible qui s'éloigne → Dégâts –M (min 0) ; touché à la poupe → 2 PA ; touché au milieu de coque → Dégâts ×2 ; manœuvre pour limiter/aggraver → Test de Manœuvre, les DR ±= IC des deux navires ; collision frontale → Dégâts = IC de l'autre + **M total des deux**. Sauf précision, la collision touche la **Coque**. `MDG 13 l.452-464`

**Voir aussi :** [Manœuvres et vitesses maximum (MDG)](#manœuvres-et-vitesses-maximum-mdg), [Périls en mer (MDG)](#périls-en-mer-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementcollisions-de-navires-mdg)

---

## Périls en mer (MDG)

**Source :** MDG 13 l.467-499

### Règle

#### Dangers › Rochers, glace et débris

| Danger | Mouvement | Indice de Collision | Risque |
|---|---|---|---|
| Iceberg | 1 | 25 | |
| Débris | 1 | 3 | 20 % de s'y prendre |
| Rocher | – | 47 | 20 % de s'échouer |
| Bas-fond | – | 10 | 40 % de s'échouer |

(MDG 13 l.479, MDG 13 l.485, MDG 13 l.497, MDG 13 l.499)

**Pris dans des débris.** Jusqu'à la Taille Petite, −2 DR en Manœuvre et −1 de Mouvement. Taille Moyenne ou Grande, −1 DR en Manœuvre. Au-delà, rien. Pour s'en dégager, Test étendu de Force (+20), 10 DR en tout. (MDG 13 l.485, MDG 13 l.487-489, MDG 13 l.491)

**Échoué.** Le navire ne bouge plus. Pour le dégager, Test de Force, avec un malus égal à l'Encombrement du navire et de sa cargaison. Tous ceux qui ont une corde peuvent tirer. (MDG 13 l.473)

### Preuves

**Échouer** :

> « Certains périls peuvent pousser un bateau à s'*Échouer.* Quand un navire s'est *Échoué*, il s'arrête net. Le vaisseau ne peut plus bouger jusqu'à ce qu'il soit dégagé du péril. Cette tâche nécessite un Test de Force avec une pénalité égale au total de points d'Encombrement du navire et de sa cargaison. N'importe quel nombre de Personnages, de bêtes de somme, etc. peut aider s'ils ont tous assez de cordes pour tirer. » — `MDG 13 l.473`

Même règle en navigation fluviale, avec 12 Dégâts de coque :

> « Pour un bateau chargé, cette tâche nécessite un Test de **Force** avec un malus égal au nombre total de Points d'Encombrement du bateau et de sa cargaison. » — `MSRC 7 l.99`

**Icebergs** : M1, Indice de Collision moyen **25**. `MDG 13 l.475-479`

**Débris marins** : M1, IC **3** ; 20 % d'empêtrement selon Taille (Minuscule-Petite : –2 DR Man, –1 M ; Moyenne-Grande : –1 DR Man ; > Grande : aucune pénalité, mais le navire reste empêtré, l'« aucun effet » de l.489 étant un cran de la liste des pénalités, l.485). Dégagement, quelle que soit la Taille = Test étendu **Force Accessible (+20)** pour 10 DR. `MDG 13 l.481-491`

**Rochers et bas-fonds** : Rocher moyen IC **47**, 20 % de chance d'*Échouer* ; Bas-fonds IC **10**, 40 % de chance d'*Échouer*. `MDG 13 l.493-499`

**Voir aussi :** [Collisions de navires (MDG)](#collisions-de-navires-mdg), [Détroits et tourbillons (MDG)](#détroits-et-tourbillons-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementperils-en-mer-mdg)

---

## Détroits et tourbillons (MDG)

**Source :** MDG 13 l.501-564

### Règle

#### Dangers › Courants forts

**À chaque Round, avant de bouger**, le navire est emporté du Mouvement du courant. (MDG 13 l.507)

| Courant | Mouvement | Tests de Navigation |
|---|---|---|
| Faible | 4 | −1 DR |
| Moyen | 8 | −2 DR |
| Fort | 16 | −3 DR |

(MDG 13 l.511)

#### Dangers › Tourbillons

| Tourbillon | Mouvement | Rayon | Jusqu'au centre |
|---|---|---|---|
| Rotation lente | 2 | 15 m | 25 |
| Tourbillon | 4 | 30 m | 50 |
| Puissant vortex | 6 | 45 m | 75 |
| Maelstrom | 8 | 60 m | 100 |
| Maelstrom primordial | 10 | 100 m | 150 |

(MDG 13 l.530-537)

1. **À chaque Round**, le navire avance vers le centre du Mouvement du tourbillon. (MDG 13 l.522)
2. **Pour bouger malgré lui**, réussis un Test de Manœuvre. Hors du rayon, tu es sauvé. (MDG 13 l.522, MDG 13 l.524)
3. **Au centre**, le navire subit les Dégâts d'une collision à chaque Round. (MDG 13 l.526)

**Sortir du centre.** Test étendu de Manœuvre : (MDG 13 l.528)

| Tourbillon | Test pour sortir | Indice de Collision | Manœuvre |
|---|---|---|---|
| Rotation lente | (+20), 10 DR | 4 | – |
| Tourbillon | (+0), 20 DR | 8 | −1 DR |
| Puissant vortex | (−10), 25 DR | 12 | −1 DR |
| Maelstrom | (−20), 35 DR | 20 | −2 DR |
| Maelstrom primordial | (−30), 45 DR | 50 | −2 DR |

(MDG 13 l.530-537)

**Un nageur** fait un Test de Natation (−10), ou il commence à se noyer. (MDG 13 l.522)

### Preuves

**Détroits** : zones de fort courant, dotées d'un M. Le navire est entraîné dans la direction du courant au M du Détroit avant de progresser. Tous les Tests de Navigation y subissent une pénalité : Détroit Faible (M4) –1 DR, Moyen (M8) –2 DR, Fort (M16) –3 DR. `MDG 13 l.501-511`

**Tourbillons** : caractéristiques M / Zone (distance d'attraction en m, puis longueur de spirale en M) / Man (pénalité) / IC (au centre) / Évasion. Entré dans la Zone, le navire se déplace vers le centre au M du Tourbillon chaque Round ; le Personnage à la barre réussit un Test de Manœuvre pour continuer sa route. Un nageur dans la Zone : **Natation Complexe (–10)** ou commence à se noyer. Au centre, le bateau subit des Dégâts de collision (IC) chaque Round jusqu'à évasion. `MDG 13 l.516-528`

| Tourbillon | M | Zone | Man | IC | Évasion (Test étendu Manœuvre) |
|---|---|---|---|---|---|
| Rotation lente | 2 | 15 m/25 | – | 4 | Accessible (+20), 10 DR |
| Tourbillon | 4 | 30 m/50 | –1 DR | 8 | Intermédiaire (+0), 20 DR |
| Puissant vortex | 6 | 45 m/75 | –1 DR | 12 | Complexe (–10), 25 DR |
| Maelstrom | 8 | 60 m/100 | –2 DR | 20 | Difficile (–20), 35 DR |
| Maelstrom primordial | 10 | 100 m/150 | –2 DR | 50 | Très Difficile (–30), 45 DR |

**Voir aussi :** [Vents (MDG)](#vents-mdg) (Encalminé/courant), [Périls en mer (MDG)](#périls-en-mer-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementdetroits-et-tourbillons-mdg)

---

## Réparer un navire (MDG)

**Source :** MDG 13 l.639-651

### Règle

#### Réparer › Pour de bon

**Test de Métier (Constructeur de navires)**, ou (Charpentier) à −10. Chaque réussite prend 1d10 heures et rend 1d10 Blessures. Il faut les outils et les matériaux, et une cale sèche ou un quai pour la coque. (MDG 13 l.641, MDG 13 l.643)

**Au port.** Un constructeur répare pour 1 CO par Blessure. (MDG 13 l.643)

**Un constructeur norse** ne répare bien que les coracles, chaloupes, knarrs, langskips et leurs semblables. (MDG 13 l.645)

#### Réparer › En mer, pour un temps

**Même Test, de (−10) à (−30)** selon les conditions. Chaque réussite prend 1 heure et rend 1d10 Blessures. (MDG 13 l.649)

**Ça peut céder.** Test d'Endurance du navire à chaque jour de voyage et à chaque Test de Manœuvre. Raté : 1d10 − 4 Dégâts. (MDG 13 l.651)

#### Réparer › Une Blessure Critique

**La table dit quel Test faire.** Sans presse, avec les outils et quelqu'un qui s'y connaît, pas de Test : compte autant d'heures que le résultat du d10. (MDG 13 l.692)

### Preuves

Réparation permanente : **Test de Métier (Constructeur de navires)** (ou **Métier (Charpentier)** à **–10**), avec outils et matériaux (planches, poix, toile…). Les Dégâts à la **Coque** ne se réparent définitivement qu'en **cale sèche** ou à quai sec. Un constructeur naval de port répare pour **1 CO par Blessure** restaurée ; chaque Test réussi prend **1d10 heures** et restaure **1d10 Blessures**. Les Norses (coques à clins) ne réparent correctement que coracles, chaloupes, knarrs, langskips et similaires. `MDG 13 l.641-645`

**Réparations temporaires** : sans cale sèche, **Métier (Constructeur de navires/Charpentier)** de **Complexe (–10)** à **Très Difficile (–30)** ; succès = 1 heure, restaure **1d10 Blessures**. Mais le navire fait ensuite un **Test d'Endurance** par jour complet de voyage et à chaque Test de Manœuvre ; chaque échec inflige **1d10–4 Dégâts** (la réparation cède). `MDG 13 l.647-651`

**Réparation par le groupe au chantier** : à quai, le meilleur réparateur du groupe (Soutien compris) fait un Test de **Métier (Constructeur de navires)**, ou de **Métier (Charpentier)** sous la pénalité de –10 ; matériaux = pièces détachées de navire au barème de l'Entretien (**2 Enc par tranche de 5 Blessures**, +50 % sur coque lissée), outils fournis par le chantier (`maison`). `MDG 13 l.641` ; `MDG 15 l.306` ; `MDG 14 l.283` ; `MDG 12 l.295`

> « Si votre bateau a perdu des Blessures, vous pouvez les réparer pour un coût de 2 points d'Encombrement de pièces détachées de navire par tranche de 5 Blessures restaurées. » — `MDG 15 l.306`

**Durée des réparations temporaires** (`maison`) : l'heure de chaque réparation temporaire s'écoule dans la journée de voyage, dont l'horloge court jusqu'au crépuscule, ou de 24 h à l'arrivée ; aucune horloge propre ne s'y ajoute. `MDG 13 l.649`

**Voir aussi :** [Salissures de coque (MDG)](#salissures-de-coque-mdg), [Entretien du navire (Activité en mer) (MDG)](#entretien-du-navire-activité-en-mer-mdg), [Tests d'équipage (MDG)](#tests-déquipage-mdg) (Entretien).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementreparer-un-navire-mdg)

---

## Vent sur un fleuve (MSRC)

### Règle

#### Avancer › Le vent

**Au départ, lance 1d10 pour la force et 1d10 pour la direction.** (MSRC 07 l.21)

| Force, 1d10 | Arrière, 1–3 | De côté, 4–7 | Contraire, 8–10 |
|---|---|---|---|
| 1–2 Calme | dérive | dérive | dérive |
| 3–4 Léger | +5 % | – | −5 % |
| 5–6 Modéré | +10 % | louvoyer : +5 % | −10 % |
| 7–8 Fort | +20 % | louvoyer : +10 % | −20 % |
| 9–10 Très fort | +25 % | chavirer | −25 %, gréement |

(MSRC 07 l.25-33)

**Quand il change.** À l'aube, à midi, au crépuscule et à minuit, lance 1d10. Sur 1, il monte ou baisse d'un cran, une chance sur deux. (MSRC 07 l.21)

- **De côté** : bâbord ou tribord, une chance sur deux. (MSRC 07 l.37)
- **Dérive** : le courant t'emporte au quart de ta vitesse, et −10 en Navigation. (MSRC 07 l.38)
- **Louvoyer** : Test de Navigation (+20). Raté : pas de bonus. (MSRC 07 l.39)
- **Gréement** : Test de Navigation (+20). Raté : une Blessure Critique au gréement, et le bateau dérive au quart de sa vitesse, plus ou moins le vent, avec −20 en Navigation. (MSRC 07 l.41)

#### Avancer › Chavirer

1. **Test de Navigation (+20)** pour rentrer la voile à temps. (MSRC 07 l.40)
2. **Raté** : la voile et le gréement tombent, le bateau se renverse et prend l'eau. (MSRC 07 l.40)
3. **Le redresser** : un Test de Navigation (+20) par Round, −5 par Test déjà raté. (MSRC 07 l.40)
4. **Sinon, il coule** en autant de Tours que son Bonus d'Endurance. (MSRC 07 l.40)

### Preuves

> « Le seul facteur météorologique qui impacte la vitesse de mouvement d'un bateau sur un fleuve ou une rivière est le vent. Lancez 2d10 en début de voyage, et consultez le Tableau des vents pour déterminer sa force et sa direction. Ensuite, lancez un nouveau d10 à l'aube, à midi, au crépuscule, et à minuit : sur un 1, la force du vent change d'une catégorie. Il a autant de chance de s'être affaibli ou renforcé. Un vent *Calme* ne peut que devenir *Léger*, et un vent *Très Fort* ne peut que devenir *Fort*. Vous pouvez avertir les Personnages d'un changement à venir, par exemple en décrivant les nuages qui s'accumulent ou se dispersent, ou en mentionnant que le feuillage des arbres commence à s'agiter. Cela leur permet de se préparer s'ils le souhaitent. Les vents évoluent graduellement, et les Personnages sont rarement pris de court par un changement dans la météo. » — `MSRC 07 l.21`

> « 1. Les vents de côté ont autant de chance de venir de bâbord que de tribord. » — `MSRC 07 l.37`

> « 2. Le bateau dérive en aval à 25 % de sa vitesse de mouvement normale ; les Tests de **Navigation** subissent un malus de –10. » — `MSRC 07 l.38`

> « 3. Cette augmentation de la vitesse n'est possible qu'en faisant louvoyer le bateau ; pour cela, un Test de **Navigation Accessible (+20)** est nécessaire. » — `MSRC 07 l.39`

> « 4. Un Test de **Navigation Accessible (+20)** doit être effectué pour retirer la voile avant que le bateau ne soit renversé. Si le Test échoue, la voile et le gréement tombent, le bateau se renverse et commence à prendre l'eau. Les Personnages peuvent faire un seul Test de **Navigation Accessible (+20)** par Round pour essayer de redresser le bateau ; chaque Test échoué ajoute un malus de -5 au Test suivant. S'il n'est pas redressé, le bateau coule en un nombre de tours égal à son Bonus d'Endurance. » — `MSRC 07 l.40`

> « 5. Un Test de **Navigation Accessible (+20)** est nécessaire pour éviter que la voile et le gréement subissent des dégâts. Si le Test échoue, traitez le résultat comme un Coup Critique au gréement (voir plus bas). Le bateau dérive, hors de contrôle, à 25 % de sa vitesse normale, sans compter la force et la direction du vent qu'il faudra aussi ajouter. Les Tests de **Navigation** pour tenter de diriger le bateau subissent un malus de -20. » — `MSRC 07 l.41`

Tableau des vents : `MSRC 07 l.25-33`.

---

## Dégâts et Coups Critiques d'un bateau fluvial (MSRC)

### Règle

#### Toucher un bateau › Où le coup porte

**Inverse le jet d'attaque, ou lance 1d100.** Le Bonus d'Endurance du bateau réduit les Dégâts. (MSRC 07 l.46, MSRC 07 l.48)

| 1d100 | Barque | Bateau à voile |
|---|---|---|
| 01–30 | Équipage | Équipage |
| 31–50 | Équipage | Gréement |
| 51–60 | Rames | Gouvernail |
| 61–80 | Coque | Coque |
| 81–00 | Coque | Superstructure |

(MSRC 07 l.52-58)

**Le MJ change l'endroit s'il n'a pas de sens.** Un coup de face ne touche pas le gouvernail. (MSRC 07 l.66)

**Équipage.** Un membre exposé est touché. S'il n'y en a pas, le MJ choisit la coque ou la superstructure. Sur un bateau ouvert, la cargaison peut l'être aussi. (MSRC 07 l.70)

#### Toucher un bateau › Blessures Critiques

**Un double sur l'attaque**, ou n'importe quel coup quand le bateau est à 0 Blessure. L'effet dépend de l'endroit : (MSRC 07 l.74)

- **Gréement** : tous ceux qui sont sur le pont font un Test d'Initiative, ou prennent +5 Dégâts et 1 État Empêtré. Le bateau dérive jusqu'à la réparation. (MSRC 07 l.78)
- **Rames** : +5 Dégâts aux rameurs, et le bateau dérive. Le MJ peut n'en casser qu'une. (MSRC 07 l.82)
- **Gouvernail** : +5 Dégâts à la personne à la barre. Tests de Navigation à (−30) jusqu'à la réparation. (MSRC 07 l.86)
- **Coque** : elle est percée. (MSRC 07 l.90)
- **Superstructure** : si la cale est touchée, tous ceux qui s'y trouvent font un Test d'Initiative, ou prennent +5 Dégâts. (MSRC 07 l.94)

**Godiller avec une rame cassée.** Test de Métier (Construction de bateaux) ou (Charpentier) (−10), en quelques Rounds. Réussi : moitié de la vitesse, et Test de Navigation (+0) pour diriger. (MSRC 07 l.82)

#### Toucher un bateau › Coque percée

1. **Il coule** en autant de minutes que son Endurance. (MSRC 07 l.90, MSRC 07 l.103)
2. **À chaque Tour** : 1 % de vitesse en moins, et −10 de plus en Navigation. Une cargaison qui craint l'eau perd 1d10 % de sa valeur. (MSRC 07 l.105)
3. **Bouche le trou** par une réparation temporaire. (MSRC 07 l.103)
4. **Écope**, avec des seaux : deux Tours par minute passée à prendre l'eau. (MSRC 07 l.103)

#### Toucher un bateau › Échoué

**Le bateau s'arrête net**, et sa coque prend 12 Dégâts. (MSRC 07 l.99)

**Le remettre à l'eau.** Test de Force, avec un malus égal à l'Encombrement du bateau et de sa cargaison. Tous ceux qui ont une corde peuvent tirer, bêtes de trait comprises. (MSRC 07 l.99)

#### Toucher un bateau › Bateau en feu

**L'État En flammes** marche comme sur une personne, mais le Bonus d'Endurance du bateau ne le réduit pas. Son armure, si. (MSRC 07 l.148, MSRC 07 l.150)

### Preuves

> « Tout bateau peut subir des dégâts, comme n'importe quel Personnage. Il a un Bonus d'Endurance, qui modifient les dégâts qu'il reçoit, et des points de Blessure, qui indiquent combien il peut en perdre. » — `MSRC 07 l.46`

> « Pour déterminer où le bateau a été touché, vous pouvez inverser le lancer obtenu sur le dé d'attaque comme dans des combats entre Personnages (**WFJDR**, p. 159), ou lancer 1d100, selon la situation. Consultez ensuite la colonne appropriée dans le Tableau de Localisation adapté pour les bateaux. » — `MSRC 07 l.48`

> « Modifiez les résultats selon la provenance de l'attaque ; par exemple, un coup frontal n'endommagera pas le gouvernail. » — `MSRC 07 l.66`

> « Dans le cas des coups à l'équipage, ce sont les membres de l'équipage exposés qui subissent les dégâts, comme dans un combat normal. Si aucun membre de l'équipage n'est exposé, le MJ choisit si le coup atteint la coque ou la superstructure. Un coup qui touche l'équipage sur un bateau ouvert (comme une barque) peut aussi atteindre la cargaison : les conséquences doivent être improvisées en fonction de la nature de l'attaque et celle de la marchandise. » — `MSRC 07 l.70`

> « Quand un double est obtenu au jet de dés, le bateau subit un Coup Critique là où il a été touché. Une fois le bateau réduit à zéro Point de Blessure, chaque nouveau coup reçu est considéré comme Critique. Un Coup Critique au bateau peut entraîner les conséquences suivantes : » — `MSRC 07 l.74`

> « La voile lâche et entraîne avec elle cordes et palans. Toute personne présente sur le pont doit faire un Test d'Initiative ou subir +5 Dégâts, et gagner un État *Empêtré*. Tant que le gréement n'est pas réparé, le bateau ne peut que se laisser dériver. » — `MSRC 07 l.78`

> « Les rames volent en éclat, et les échardes infligent +5 Dégâts aux rameurs. Tant que les rames ne sont pas remplacées, le bateau ne peut que se laisser dériver. Ou alors, un coup critique aux rames n'en détruit qu'une seule, selon la direction de l'attaque. Quelques Rounds sont nécessaires pour y parvenir, mais avec un Test de **Métier (Construction de bateaux** ou **Charpentier) Complexe (–10)**, un Personnage peut utiliser la rame cassée comme une godille improvisée, et la placer à la poupe du bateau pour le diriger et le faire avancer à 50 % de sa vitesse normale. Diriger un bateau grâce à une godille nécessite un Test de **Navigation Intermédiaire (+0)**. » — `MSRC 07 l.82`

> « Le gouvernail vole en éclat, et les échardes infligent +5 Dégâts au timonier. Tant qu'il n'est pas réparé, tous les Tests de **Navigation** pour diriger le bateau sont **Très Difficiles (–30)**. » — `MSRC 07 l.86`

> « Il y a un trou dans le bateau, qui commence à prendre l'eau. Il coule en un nombre de minutes égal à son Endurance (voir *Il y a un trou*, plus bas). S'il y a des marchandises à bord, l'eau peut les endommager, voire les détruire. » — `MSRC 07 l.90`

> « Si le bateau dispose d'une cale, et que cette dernière est touchée, tous les Personnages qui s'y trouvent doivent faire un Test d'**Initiative** ou subir +5 Dégâts à cause des éclats d'échardes. À part ça, le bateau n'est pas affecté. » — `MSRC 07 l.94`

> « Dans certaines circonstances, il est possible qu'un bateau s'échoue ; les chances que cela arrive sont données quand un danger se présente. Quand un bateau s'échoue, il s'arrête soudainement et sa coque subit 12 Dégâts. Il doit être tiré afin d'être remis à l'eau. Pour un bateau chargé, cette tâche nécessite un Test de **Force** avec un malus égal au nombre total de Points d'Encombrement du bateau et de sa cargaison. N'importe quel Personnage ou animal de trait peut contribuer à la tâche, tant qu'il y a assez de cordes pour tout le monde (il est préférable que les Personnages qui aident ne soient pas déjà encombrés par des armures lourdes, des sacs à dos, etc.) » — `MSRC 07 l.99`

> « Un bateau à la coque percée coule en un nombre de minutes égal à son Endurance, à moins que des réparations temporaires soient effectuées (voir plus bas). Une fois que c'est fait, le bateau peut être vidé de son eau (si les Personnages ont accès à des seaux). Pour savoir combien de Tours seront nécessaires, prenez le nombre de minutes durant lesquelles le bateau prenait l'eau et multipliez par deux ce nombre. Par exemple, s'il y a eu 3 minutes entre l'apparition du trou dans la coque et sa réparation, il faudra 6 Tours pour évacuer l'eau. » — `MSRC 07 l.103`

> « Tant qu'aucune réparation, même sommaire, n'est effectuée, un bateau qui prend l'eau perd 1 % de sa vitesse et subit un malus cumulatif de -10 à tous les Tests de **Navigation** à chaque tour qui passe (il devient de plus en plus difficile à manœuvrer à mesure qu'il s'enfonce dans l'eau). Si la cargaison n'est pas étanche, elle perd d10 pourcentage de sa valeur jusqu'à ce qu'elle soit sauvée. » — `MSRC 07 l.105`

> « Tout effet qui provoquerait l'État *En flammes* sur une cible normale provoque le même État sur un bateau. » — `MSRC 07 l.148`

> « Cet État *En flammes* ne tient pas compte du Bonus d'Endurance du bateau, puisque le bois qui le compose ne fait qu'alimenter le feu. L'armure fonctionne normalement. » — `MSRC 07 l.150`

Localisation des coups au bateau : `MSRC 07 l.52-58`.

---

## Dangers et accidents du fleuve (MSRC)

### Règle

#### Dangers › Débris et barrages

**Des troncs à la dérive.** Test de Navigation. Raté : deux coups à la coque, à +10 Dégâts chacun. (MSRC 07 l.125)

**Un barrage.** Endurance de 1d10 × 10, 2d10 Blessures. Foncer dedans : +10 Dégâts au barrage et à ta coque. (MSRC 07 l.128)

**Le dégager à la main**, si l'eau n'est pas trop profonde : 3d10 objets, de 4d10 Enc chacun. (MSRC 07 l.128)

#### Dangers › Rochers et eaux peu profondes

**Tu passes sans Test** si tu as un nautonier, si tu connais le passage, si tu le vois à temps par un Test de Perception, ou si tu as la Compétence de Navigation du bateau. Sinon, Test d'Agilité (+0). (MSRC 07 l.136)

| Tu touches | La coque prend | Et ensuite |
|---|---|---|
| Des rochers | +15 Dégâts | 50 % d'être percée, 20 % de s'échouer |
| Le fond | +5 Dégâts | 40 % de s'échouer |

(MSRC 07 l.140, MSRC 07 l.144)

**Un nautonier** prend 6 pistoles pour un petit bateau, 3 CO pour un grand, et ne se trompe jamais. (MSRC 07 l.134, MSRC 07 l.136)

#### Dangers › Accidents

- **Le gouvernail lâche** : une Blessure Critique au gouvernail. (MSRC 07 l.158)
- **Des cordes rompent** : une Blessure Critique au gréement. (MSRC 07 l.162)
- **Le tangon balaie le pont** : Test d'Esquive (+0), ou 5 Dégâts. Touché, Test d'Athlétisme (+0), ou tu tombes à l'eau. (MSRC 07 l.166)

#### Dangers › Naufrageurs

**De fausses balises, la nuit surtout.** Elles mènent droit sur les rochers ou un banc de sable. (MSRC 14 l.15, MSRC 14 l.17)

**Un faux nautonier.** Test opposé d'Intuition contre son Charme, son Savoir (Voies fluviales) ou son Divertissement (Comédie). Avec Savoir (Voies fluviales) à la place, si le MJ l'accepte, +5 par niveau terminé d'une Carrière de Riverain. (MSRC 14 l.23)

- **Démasqué** : il s'enfuit. (MSRC 14 l.25)
- **Sinon** : il te jette sur les rochers, saute à l'eau, et sa bande arrive. (MSRC 14 l.25)

#### Dangers › Attaque de pirates

1. **Combien** : deux par personnage fait pour le combat, un pour chacun des autres. (MSRC 14 l.159)
2. **La moitié lance des grappins**, les autres tirent. (MSRC 14 l.159)
3. **Vous avez 4 Rounds** pour couper toutes les cordes : Bonus d'Endurance de 3, 8 Blessures chacune. (MSRC 14 l.161)
4. **Sinon, ils montent à bord.** (MSRC 14 l.165)

**Leur chef fait un Test de Commandement** chaque fois qu'un des siens tombe, ou que la magie les frappe : (+20) avant l'abordage, (+0) ensuite. Raté : ils renoncent. (MSRC 14 l.163, MSRC 14 l.165)

**Ils fuient** dès que plus de la moitié de ceux qui sont montés à bord sont morts. (MSRC 14 l.165)

### Preuves

> « De fortes pluies dans les montagnes où le fleuve prend sa source ont provoqué une coulée de débris en aval. Des arbres déracinés et d'autres objets lourds flottent le long du fleuve, et les Personnages doivent agir vite pour éviter les dégâts d'une collision : si le Test de **Navigation** échoue, le bateau subit deux coups à la coque et prend +10 Dégâts par coup. » — `MSRC 07 l.125`

> « Là où le cours d'eau est étroit ou l'eau est peu profonde, les débris se sont peut-être agglomérés et forment un barrage qui doit être dégagé avant de continuer. Ces obstacles ont une Endurance de 1d10 × 10 et 2d10 de Blessures. Essayer de foncer dessus en utilisant le bateau comme un bélier inflige +10 Dégâts au barrage ainsi qu'à la coque du bateau. Pour dégager le barrage à la main (si la profondeur de l'eau le permet), il faut déblayer 3d10 objets. Chaque élément a 4d10 Points d'Encombrement. » — `MSRC 07 l.128`

> « C'est à ces endroits qu'on trouve des nautoniers. Ils partagent souvent des nouvelles ou des rumeurs entendues sur d'autres bateaux, et sont capables d'amener n'importe quelle embarcation à bon bord en toute sécurité. Ce service coûte généralement 6/ pour un petit bateau et 3 CO pour un grand. Dans **Mort sur le Reik**, le bateau des Personnages est considéré comme grand. » — `MSRC 07 l.134`

> « Les nautoniers amènent les bateaux qu'ils guident à bon port à tous les coups. Si le timonier du bateau connaît bien la portion du fleuve où se trouve le danger, ou qu'il le repère à temps grâce à un Test de **Perception**, l'obstacle est franchi sans difficulté. Le succès est automatique pour les Personnages avec la compétence Navigation (selon le type de bateau). Les autres doivent faire un Test d'**Agilité Intermédiaire (+0)**. Percuter des rochers ou le fond de l'eau entraîne les conséquences suivantes : » — `MSRC 07 l.136`

> « Le bateau est touché à la coque, qui subit +15 Dégâts et a 50 % de chance d'être percée. Le bateau a 20 % de chance de s'échouer. » — `MSRC 07 l.140`

> « Le bateau est touché à la coque, qui subit +5 Dégâts. Le bateau a 40 % de chance de s'échouer. » — `MSRC 07 l.144`

> « La barre se brise, ou tombe à cause d'une vis rouillée, et le bateau se retrouve sans gouvernail. Considérez cela comme un Coup Critique infligé au gouvernail (p. 29). » — `MSRC 07 l.158`

> « Certaines des cordes qui contrôlaient les voiles rompent, à cause d'une négligence ou d'un soudain vent violent. Le bateau perd de la vitesse, et les voiles risquent de tomber et d'entraîner le haut du mât et les palans dans leur chute. Considérez cela comme un Coup Critique infligé au gréement (p. 29). » — `MSRC 07 l.162`

> « Un vent de côté soudain change la direction de la voile : le tangon pivote violemment à travers le pont. Les Personnages qui étaient sur son chemin doivent réussir un Test d'**Esquive Intermédiaire (+0)** afin de l'éviter, ou subir 5 Dégâts. Les Personnages percutés par le tangon doivent réussir un Test d'**Athlétisme Intermédiaire (+0)** pour ne pas être éjectés dans l'eau. » — `MSRC 07 l.166`

> « Cette méthode n'est normalement utilisée que la nuit, bien que certains groupes soient connus pour utiliser une variante diurne, notamment en déplaçant les drapeaux installés pour signaler un danger au trafic fluvial. » — `MSRC 14 l.15`

> « Les faux balisages des naufrageurs semblent indiquer une route sûre à travers une série de rochers ou de bancs de sable. En réalité, ils conduisent les bateaux droit sur eux, et une fois qu'un navire s'échoue (en subissant des dégâts comme décrit à la page 30), les naufrageurs sortent de l'ombre et s'emparent de la cargaison. » — `MSRC 14 l.17`

> « Alors que le navire des Personnages s'apprête à aborder un tronçon périlleux de la rivière, un nautonier s'approche dans une petite barque à rames et propose de guider le bateau au tarif normal. Un Test d'**Intuition** réussi, opposé au Charme, au Savoir (Voies Fluviales), au Divertissement (Comédie) ou à toute autre Compétence appropriée du naufrageur révèle que quelque chose, une tournure de phrase ou un détail de l'uniforme, n'est pas tout à fait correct chez ce nautonier. À la discrétion du MJ, les Personnages possédant Savoir (Voies Fluviales) peuvent utiliser cette Compétence pour le Test opposé s'ils le souhaitent, et ils gagnent un bonus de +5 pour chaque niveau d'une Carrière Riverains qu'ils ont complété. » — `MSRC 14 l.23`

> « S'il est défié, le faux nautonier tente de s'enfuir, laissant les Personnages se débrouiller seuls pour traverser la zone dangereuse. En revanche, si la supercherie n'est pas découverte, le naufrageur guide le bateau directement sur les rochers ou le banc de sable (causant des dommages comme décrit à la page 30), sautant par-dessus bord à la dernière minute. Les naufrageurs entoureront alors le bateau comme décrit ci-dessus. » — `MSRC 14 l.25`

> « Les Personnages tombent sur un bateau apparemment abandonné (voir *Bateau à la dérive*, p. 60) qui dérive sur le fleuve. Alors que leur bateau s'approche, un équipage de pirates fait son apparition. Sur le bateau victime se trouveront deux pirates pour chaque Personnage axé sur le combat, et un pour chaque autre Personnage. La moitié des pirates lancent des grappins sur le bateau des Personnages, tandis que les autres tirent des flèches et des carreaux d'arbalète tandis que les deux bateaux se rapprochent. » — `MSRC 14 l.159`

> « Il faut 4 Rounds pour que les embarcations soient réunies, et les Personnages s'échappent s'ils parviennent à couper toutes les lignes de grappin dans ce délai. Chaque corde dispose d'un BE de 3 et de 8 Blessures. Un Personnage qui tente de couper une ligne est exposé aux tirs des pirates. De plus, certains des grappins peuvent être coincés en haut de la voile ou du gréement du bateau ! » — `MSRC 14 l.161`

> « Chaque fois qu'un de leurs membres est tué ou gravement blessé (réduit à zéro Point de Blessure) et chaque fois que la magie est utilisée contre eux, le chef des pirates doit effectuer un Test de **Commandement Accessible (+20)**, interrompant l'attaque si le Test est raté. » — `MSRC 14 l.163`

> « Si les Personnages ne parviennent pas à repousser l'attaque ou à couper les lignes de grappin avant que les deux bateaux ne soient rapprochés, les pirates survivants tentent d'aborder et d'attaquer les Personnages. Pour continuer à se battre, le chef des pirates doit effectuer un Test de **Commandement Intermédiaire (+0)** chaque fois qu'un des leurs est tué ou gravement blessé et chaque fois que la magie est utilisée contre eux. Les pirates s'enfuient automatiquement si plus de la moitié de ceux qui sont montés à bord du bateau victime sont tués. » — `MSRC 14 l.165`

---

## Écluses et péages (MSRC)

### Règle

#### Écluses et péages › Payer

**Un péage tous les 30 à 50 km**, plus souvent sur les terres de plusieurs petits seigneurs. De quelques pistoles à 1 CO pour une petite barge, jusqu'à 6 ou 7 CO pour un grand bateau. (MSRC 06 l.44, MSRC 06 l.48)

**Un contrôle.** Contrebande confisquée, et 5 à 10 CO d'amende. Le MJ peut y ajouter une taxe de 1 % de la valeur de la cargaison. (MSRC 06 l.124)

#### Écluses et péages › Entrer dans une écluse

**Avec une Augmentation en Ramer ou en Voile**, selon le bateau, pas de Test. Sinon, Test d'Agilité (+20). (MSRC 06 l.71)

| Raté, à | Ce qui arrive |
|---|---|
| 0 ou −1 DR | +5 Dégâts au bateau et à une porte, mais il entre. |
| −2 ou −3 DR | +10 Dégâts au bateau et à une porte. Recule et recommence. |
| −4 ou −5 DR | Dans la rive : +10 Dégâts à la coque, 20 % de s'échouer. |
| −6 DR ou moins | Dans le barrage : +15 Dégâts, 30 % de s'échouer. Ou dans des rapides : +20 Dégâts, 40 % de s'échouer. |

(MSRC 06 l.80-85)

**Tu as raté l'entrée.** −10 à −30 aux Tests de Sociabilité avec l'éclusier et ceux que tu retardes, selon les dégâts. (MSRC 06 l.75)

#### Écluses et péages › Casser une porte

**Une porte** a un Bonus d'Endurance de 8 et 4d10 Blessures. Une Blessure Critique la détruit, et l'écluse ne sert plus. (MSRC 06 l.73)

**Réparer.** Test de Métier (Charpentier) (−20). Chaque Test prend 1d10 heures. Réussi : 1d10 Blessures rendues, à 6 pistoles chacune. (MSRC 06 l.73)

**La loi du fleuve.** Le coupable paie les réparations et au moins 1d10 CO d'amende, et reste détenu jusqu'à la fin des travaux. (MSRC 06 l.73)

### Preuves

> « La fréquence des péages varie d'un fleuve à l'autre, mais on en compte généralement un tous les 30 à 50 km. Si une portion de fleuve traverse les terres de plusieurs petits seigneurs, il y aura davantage de péages, tous les quelques kilomètres environ. Cependant, les autorités impériales voient cette pratique d'un mauvais œil, et une forme d'accord commun est généralement imposée. » — `MSRC 06 l.44`

> « Le prix d'un passage peut varier d'une poignée de pistoles à une couronne pour une petite barge, et aller jusqu'à 6-7 CO pour les plus grands bateaux. Comme avec tous les péages, le prix varie également d'une région à l'autre, selon l'importance du trafic et la cupidité des autorités. Les péagers peuvent faire partie de la Patrouille fluviale (voir Chapitre 6), ou alors, ce sont des baillis employés par le seigneur local ou le conseil municipal. » — `MSRC 06 l.48`

> « Les Personnages avec une Compétence augmentée de Navigation (Ramer ou Voile, selon le bateau) n'auront aucun mal à utiliser une écluse. Les autres doivent faire un Test d'**Agilité Accessible (+20)** dès qu'ils s'en approchent. Si le Test échoue, le bateau n'entre pas dans l'écluse, ce qui peut entraîner les conséquences suivantes : » — `MSRC 06 l.71`

> « Les portes des écluses ont un Bonus d'Endurance de 8 plus 4d10 Points de Blessure (22 en moyenne). Gérez les dégâts infligés à la porte comme dans un combat normal. Des dégâts critiques détruisent l'une des deux portes, ce qui rend l'écluse inutilisable jusqu'à ce qu'elle soit réparée. Un Test de **Métier (Charpentier) Difficile (–20)** est nécessaire pour réparer la porte. Chaque Test prend 1d10 heures ; s'il est réussi, il restaure 1d10 Points de Blessure à une porte, au coût de 6/- par point regagné. Selon le code du fleuve, les coupables doivent payer pour les réparations (ainsi qu'une amende d'au moins 1d10 CO), et doivent être détenus jusqu'à la fin des travaux. » — `MSRC 06 l.73`

> « Les Personnages qui n'arrivent pas à entrer dans une écluse avec leur bateau subissent un malus à tous les Tests de **Sociabilité** réalisés pour parler à l'éclusier ou aux voyageurs qu'ils retardent. Selon les dégâts infligés aux portes, ce malus va de –10 à –30. » — `MSRC 06 l.75`

> « Dans tous les cas, les bateaux font la queue de part et d'autre de l'écluse, et les aventuriers doivent attendre leur tour pendant Les éventuels objets de contrebande sont immédiatement confisqués, et une amende de 5 à 10 CO doit être payée, selon l'importance de la marchandise. Si le MJ le désire, les Personnages peuvent être taxés sur leur cargaison restante, à raison de 1 % de la valeur de revente totale. C'est une bonne façon de gérer un groupe qui a accumulé trop d'argent, mais pour les aventuriers plus pauvres, faites preuve de clémence. » — `MSRC 06 l.124`

Tableau des échecs : `MSRC 06 l.80-85`.

---

## Réparer des bateaux (MSRC)

**Source :** MSRC 7 l.107-117

### Règle

#### Réparer › Pour de bon

**Test de Métier (Construction de bateaux)**, ou (Charpentier) à −10. Chaque réussite prend 1d10 heures et rend 1d10 Blessures. Il faut les outils et les matériaux, et sortir le bateau de l'eau pour la coque. (MSRC 07 l.109, MSRC 07 l.111)

**Par un constructeur de bateaux**, à une écluse ou une auberge du fleuve : 1 CO par Blessure. (MSRC 07 l.111)

#### Réparer › Pour un temps

**Même Test, de (−10) à (−30)**, sans sortir le bateau de l'eau. Réussi : 20 minutes, et 1d10 Blessures rendues. (MSRC 07 l.115, MSRC 07 l.117)

**Ça peut céder.** Test d'Endurance du bateau (+20) à chaque jour de voyage. Le MJ peut en demander un autre après de nouveaux Dégâts ou une manœuvre difficile. Raté : 1d10 − 4 Dégâts. (MSRC 07 l.117)

### Preuves

> « Des Dégâts subis par un bateau peuvent être réparés définitivement avec un Test de **Métier (Construction de bateaux)**. Il est possible de remplacer ce Test par un Test de **Métier (Charpentier)**, mais avec un malus de –10 à tous les lancers de dés. » — `MSRC 7 l.109`

> « Bien sûr, il faut pour cela avoir accès aux outils et matériaux appropriés, comme du bois de construction, de la chaux, de la toile, etc. » — `MSRC 7 l.109`

> « Les dégâts à la coque ne peuvent être réparés de façon permanente que si le bateau est tiré hors de l'eau et placé sur une cale sèche, par exemple. » — `MSRC 7 l.109`

Un constructeur de bateaux PNJ (Artisan, Métier (Construction de bateaux)) installé sur les cours d'eau fréquentés répare pour **1 CO par point de Dégât** restauré ; chaque Test réussi prend **1d10 heures** et restaure **1d10 Dégâts**. `MSRC 7 l.111`

**Réparations temporaires** : sans mise au sec, **Métier (Construction de bateaux)** ou **Métier (Charpentier)** de **Complexe (–10)** à **Très Difficile (–30)** ; succès = **20 minutes**, restaure **1d10 Dégâts**. Le bateau fait ensuite un **Test d'Endurance Accessible (+20)** par jour de voyage, chaque échec infligeant **1d10–4 Dégâts**. `MSRC 7 l.115-117`

> « Si le Test est réussi, chaque réparation prend 20 minutes et restaure 1d10 Dégâts. Cependant, le bateau doit faire un Test d'**Endurance Accessible (+20)** par jour de voyage : chaque échec inflige 1d10-4 Dégâts au bateau, là où la réparation temporaire se fragilise. » — `MSRC 7 l.117`

**Durée des réparations temporaires** (`maison`) : les 20 minutes s'écoulent dans la journée de voyage, dont l'horloge court jusqu'au crépuscule, ou de 24 h à l'arrivée. `MSRC 7 l.117`

**Voir aussi :** [Réparer un navire (MDG)](#réparer-un-navire-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementreparer-des-bateaux-msrc)

---

## Tests d'équipage (MDG)

**Source :** MDG 14 l.7-55

Pour un grand vaisseau, remplacer les Tests individuels par un **Test d'équipage** : plusieurs Personnages tiennent des **rôles**, font leur Test individuel, et **tous les DR sont additionnés** (≥ 1 DR = succès ; 0 possible selon le MJ). Un **rôle essentiel** (en italique) compte **double** (ses DR, positifs ou négatifs, sont doublés). Le **Mousse** est le rôle par défaut, mais facultatif si la Compétence est insuffisante. `MDG 14 l.9-19`

Rôles courants : **Capitaine** (Commandement), **Timonier** (Voile), **Vigie** (Perception), **Mousse** (Voile/Ramer), **Navigateur** (Orientation), **Artilleur** (Projectiles (Poudre noire)), **Cuisinier** (Métier (Cuisinier)), **Chirurgien** (Guérison), **Chansonnier** (Divertissement (Chant), peut donner des bonus via la chanson de marin). `MDG 14 l.24-32`

Un Personnage tenant un rôle lance pour tous ceux du même rôle ; si les PJ tiennent les rôles importants, les PNJ ne contribuent pas. Saboteurs : pas de Test, mais **–1 à –5 DR** imposés. **Manque de bras** : cumuler deux rôles = deux jets à **+2 crans de Difficulté** ; sous le minimum d'équipage, **–2 DR** et jamais mieux qu'un Succès Minime (pour les grands navires, par tranche de 10 % d'équipage manquant). `MDG 14 l.39-55`

**Types** (rôle essentiel *en italique*) : Progression (*Capitaine*) ; Progression en Poursuite (*Mousse*) ; Manœuvres (*Timonier*) ; Perception (*Vigie*) ; Orientation (*Navigateur*) ; Affaler les voiles (*Mousse*) ; Extermination des nuisibles (*Mousse* ; test étendu, nid de rats = Intermédiaire (+0)/10 DR ; Ratier en rôle essentiel via Projectiles (Fronde), chat/chien +1 DR) ; **Rude épreuve** (*Cuisinier* ; DR négatifs → réduit le Moral d'autant) ; **Entretien** (*Mousse* ; **–2 DR** s'il remplace Métier (Charpentier/Tailleur)) ; Tir de batterie (*Artilleur*). `MDG 14 l.61-130`

**Durée de l'Extermination des nuisibles** : chaque Test prend **1d10 heures**. `MDG 14 l.100` Comme pour les [réparations temporaires](#réparer-un-navire-mdg), la durée tirée s'écoule dans la journée de voyage, y compris le jour d'arrivée (`maison`).

**Voir aussi :** [Moral de l'équipage (MDG)](#moral-de-léquipage-mdg), [Réparer un navire (MDG)](#réparer-un-navire-mdg), [Course-poursuite navale (MDG)](#course-poursuite-navale-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementtests-d-equipage-mdg)

---

## Moral de l'équipage (MDG)

**Source :** MDG 14 l.133-202

### Règle

#### L'équipage › Moral

**Il commence à 75**, et se recalcule une fois par semaine. Inutile si presque tout l'équipage est joué, ou dévoué à une cause. (MDG 14 l.137, MDG 14 l.141, MDG 14 l.143)

| Moral | Test du capitaine | Test d'équipage | À terre, partent |
|---|---|---|---|
| 101 ou plus | +2 DR | +1 DR | |
| 76 à 100 | +1 DR | | |
| 51 à 75 | | | 4 % |
| 50 ou moins | −1 DR | −1 DR | 16 % |

(MDG 14 l.184-202)

#### L'équipage › Ce qui change le Moral

- **+2d10** : une paie généreuse ; un capitaine compétent. (MDG 14 l.151-152)
- **+1d10** : de quoi plaire à Manann ; un bon présage ; un officier pour 10 marins ou moins ; un capitaine vaillant ; mieux que des rations de base ; une paie régulière ; une permission à terre. (MDG 14 l.153-159)
- **−1d10** : trop peu de bras ; pas de port depuis une semaine ; un mauvais présage ; une paie irrégulière ; des eaux inconnues ; un monstre marin en vue ; rien que des biscuits de mer. (MDG 14 l.160-166)
- **−2d10** : un port sans permission à terre ; des eaux hostiles ; moins d'un officier pour 30 marins ; de quoi déplaire à Manann ; pas assez à manger ; la maladie à bord ; un capitaine lâche, irrespectueux ou incompétent ; une paie chiche. (MDG 14 l.167-176)
- **−3d10** : pas de paie ; moins d'un officier pour 50 marins. (MDG 14 l.177-179)

### Preuves

Le **Moral** mesure la confiance de l'équipage envers son capitaine ; on peut l'ignorer si la majorité est très investie (ex. PJ ou dévotion fervente). Il débute en général à **75** et est **recalculé une fois par semaine**. `MDG 14 l.135-143`

Modificateurs (extrait) : paie généreuse / capitaine compétent → **+2d10** ; faveur de Manann probable, ≥1 officier pour 10, capitaine vaillant, nourriture > rations, bon présage, paie régulière, relâche à terre → **+1d10** ; manque de bras, pas de port depuis une semaine, mauvais présage, paie irrégulière, eaux non cartographiées, monstre marin vu, biscuits seuls → **–1d10** ; pas de relâche après accostage, eaux hostiles, < 1 officier pour 30, déplaisir de Manann, sous-ration, maladie, capitaine lâche/irrespectueux/incompétent, paie chiche → **–2d10** ; pas de paie, < 1 officier pour 50 → **–3d10**. `MDG 14 l.149-179`

**Nourriture** : les trois facteurs de la nourriture s'excluent ; le repas du dernier jour avant le recalcul les choisit : « La nourriture ne se résume pas à de simples rations de base | +1d10 » (`MDG 14 l.156`) quand le seul frais de la cale nourrit tout l'équipage, « La nourriture est uniquement composée de biscuits de mer | –1d10 » (`MDG 14 l.166`) quand ce sont les seuls biscuits, « La nourriture n'est même pas suffisante pour constituer une ration de base | –2d10 » (`MDG 14 l.171`) quand la cale est à court. Règle maison : la dernière nourriture de la semaine compte seule (`groupe` de `jauges.json`), le livre ne disant pas de quel jour elle se juge.

**Paie** : le livre ne chiffre que son effet de Moral ; son coût, en multiple de la solde (généreuse 2, régulière 1, chiche 0,5, aucune 0), est une valeur maison (`maison` de `crew-morale.json`). `MDG 14 l.151-177`

**Maladie** : « La maladie fait rage au sein de l'équipage | –2d10 » (`MDG 14 l.172`) ne dit pas quand il s'applique ; « Si un membre d'équipage souffre d'une maladie comportant le symptôme toux et éternuements, tout le monde à bord y est exposé » (`MDG 14 l.208`). Règle maison `mer-moral-maladie-contagieuse-a-bord` (défaut actif) : le facteur entre au recalcul de la semaine, sans se persister, dès qu'un Personnage vivant porte une maladie contagieuse déclarée (incubation exclue) ; les Personnages comptent au Moral (`MDG 14 l.143`). L'équipage PNJ est un porteur de maladies collectif (`CampaignVessel.porteurDeLEquipage`), qui teste sa Résistance à la valeur maison `mer-resistance-de-l-equipage` ; toute maladie déclarée de ce porteur pose aussi le facteur, par le constat `maladie` de `crew-morale.json`, hors de la règle maison qui ne vise que les Personnages. `MDG 14 l.172`, `MDG 14 l.208-209`, `MDG 14 l.230`

**Effets du Moral** : 101+ → Tests de Commandement du capitaine +2 DR, tous les Tests d'équipage +1 DR ; 76-100 → Commandement +1 DR ; 51-75 → équipage satisfait (1d100 par membre en relâche, ≤04 ne revient pas) ; 50 ou moins → Commandement –1 DR, Tests d'équipage –1 DR, ≤16 ne revient pas en relâche. `MDG 14 l.186-202` Le « capitaine » est une seule personne, le titulaire du rôle Capitaine aux Tests de progression, dont ce rôle est l'essentiel (`MDG 14 l.17-32`) ; son DR joue à chacun de ses Tests de Commandement, réussi ou raté (`paliers[].parRole` de `jauges.json`). Lecture maison : le livre vise la difficulté à motiver l'équipage (`MDG 14 l.181`), le DR ne vaut donc que lorsque le groupe est avec le navire, en mer ou au port où il est à quai. Une coque adverse, sans Moral suivi, ne reçoit rien.

**Voir aussi :** [Tests d'équipage (MDG)](#tests-déquipage-mdg) (Rude épreuve), [Humeur de Manann et événements en mer (MDG)](#humeur-de-manann-et-événements-en-mer-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementmoral-de-l-equipage-mdg)

---

## Maladies et provisions en mer (MDG)

**Source :** MDG 14 l.204-283

### Règle

#### Maladies en mer › Maladies à bord

**Quelqu'un tousse et éternue.** Tout le monde à bord est exposé à sa maladie. (MDG 14 l.208)

**Un malade boit au tonneau.** Peste noire, flux sanglant, courante galopante ou vérole urticante : il fait un Test de Résistance (+0). Raté : quiconque y boit ensuite est exposé. La petite bière ne transmet rien. (MDG 14 l.209)

#### Maladies en mer › Mal de mer

**À ton premier voyage.** Test de Résistance (−10). Raté : malaise et nausée. Refais un Test (+0) après chaque jour en mer. Réussi, tu en es guéri pour toujours. (MDG 14 l.217, MDG 14 l.220, MDG 14 l.222) <!-- 4e -->

**Par vent violent ou plus.** Test de Résistance (+0). Raté : les mêmes symptômes. Refais le Test à chaque heure. (MDG 14 l.218, MDG 14 l.220) <!-- 4e -->

**Les elfes** n'ont jamais le mal de mer. (MDG 14 l.215) <!-- 4e -->

#### Maladies en mer › Scorbut

**Chaque mois sans nourriture correcte.** Test de Résistance (+0), ou (+40) si tu manges souvent de la soupe de chou fermenté. Raté : tu as le scorbut. (MDG 14 l.230)

**Tant que ça dure.** Blessé, intoxication alimentaire, malaise, nausée, et chaque jour 1 % de risque de perdre une dent. (MDG 14 l.234)

**Guérir.** 1d10 jours de fruits et de légumes frais. (MDG 14 l.232)

### Preuves

**Maladies** : un symptôme toux/éternuements expose tout le bord ; un malade de peste noire, flux sanglant, courante galopante ou vérole urticante qui boit dans un tonneau d'eau fait un **Test de Résistance Intermédiaire (+0)** (échec = tonneau contagieux ; la petite bière y échappe). `MDG 14 l.206-209`

**Mal de mer** : les elfes y sont immunisés. Sinon : **Résistance Complexe (–10)** au premier voyage, **Résistance Intermédiaire (+0)** par mauvais temps (Vent violent ou plus). Durée : Test **Intermédiaire (+0)** par jour (succès = guéri à vie de cette forme) ou par heure (cause temporaire). Symptômes : malaise, nausée. `MDG 14 l.211-222`

**Scorbut** : pour chaque mois sans nourriture correcte, **Test de Résistance Intermédiaire (+0)** (**Facile (+40)** si soupe de chou fermenté régulière) ; persiste 1d10 jours après reprise de fruits/légumes frais. Symptômes : blessé, intoxication alimentaire, malaise, nausée ; 1 % de perdre une dent/jour. `MDG 14 l.224-234`

**Provisions** : un **Tonneau d'eau douce** = 145 L ; un marin boit 2-3 L/jour. La **petite bière** remplace l'eau (anti-contamination). **Biscuits de mer** évitent la famine mais régime médiocre, et « ne se gâte pas avant très longtemps » (`MDG 14 l.263`). La nourriture du marché « va vite pourrir » (`MDG 14 l.238`) : sans durée au RAW, la règle maison `mer-vivres-frais-peremption-jours` (défaut 7 jours, voisin LDB 47 l.93-97 Conservation) jette le lot de frais embarqué depuis cette durée. Table : Tonneau d'eau douce 8/6 (Enc 9) ; Tonneau de petite bière 11/– ; ration biscuits 1/– ; ration préservée 2/– ; soupe de chou fermenté 3/– ; Boussole 10/– ; Peau de phoque 1 CO 10/– ; Pièces détachées de navire 10/–. `MDG 14 l.242-255`

**Voir aussi :** [Provisions et équipement de navigation (MDG)](#provisions-et-équipement-de-navigation-mdg), [`traumatisme.md`](traumatisme.md#13-faim-et-soif) (Faim et Soif), [`maladies.md`](maladies.md#provisions-et-privations-en-mer--eau-rations-faim-mdg) (rations en mer).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementmaladies-et-provisions-en-mer-mdg)

---

## Provisions et équipement de navigation (MDG)

**Source :** MDG 14 l.273-302

### Règle

#### L'équipage › Provisions

| À acheter | Prix | Enc | Disponibilité |
|---|---|---|---|
| Tonneau d'eau douce, 145 litres | 8 pistoles 6 sous | 9 | Commune |
| Tonneau de petite bière | 11 pistoles | 9 | Commune |
| Biscuits de mer, 1 jour | 1 pistole | 0 | Commune |
| Nourriture préservée, 1 jour | 2 pistoles | 0 | Commune |
| Soupe de chou fermenté, 1 jour | 3 pistoles | 0 | Limitée |
| Boussole | 10 pistoles | 0 | Limitée |
| Peau de phoque | 1 CO 10 pistoles | 1 | Limitée |
| Pièces détachées | 10 pistoles | 1 | Commune |

(MDG 14 l.242, MDG 14 l.245-255)

- **Eau** : 2 à 3 litres par personne et par jour. (MDG 14 l.242)
- **Petite bière** : elle remplace l'eau. Un tonneau d'eau et un tonnelet de bière en font un tonneau. (MDG 14 l.259)
- **Biscuits de mer** : ils évitent la famine, mais comptent comme une mauvaise nourriture. (MDG 14 l.263)
- **Boussole** : +1 DR en Orientation. (MDG 14 l.275)
- **Peau de phoque** : +1 DR contre le froid. Ses mitaines empêchent tout geste fin. (MDG 14 l.279)
- **Pièces détachées** : dépensées par l'Activité en mer *Entretien du navire*. (MDG 14 l.283)

#### L'équipage › Engager un équipage

| Qui | Par jour | Par semaine | Parts de prise |
|---|---|---|---|
| Mousse | 3 pistoles | 1 CO 4 pistoles | oui |
| Marin | 9 pistoles | 3 CO 12 pistoles | oui |
| Nautonier | 3 pistoles | 1 CO 4 pistoles | non |
| Officier | 15 pistoles | 5 CO | non |
| Mercenaire expérimenté | 9 pistoles | 3 CO 12 pistoles | oui |
| Médecin de bord | 15 pistoles | 5 CO | non |

(MDG 14 l.293-302)

**Parts de prise.** Un butin pris à l'ennemi se partage : 50 % au propriétaire du navire, 10 % au capitaine, 40 % à l'équipage. Les officiers y renoncent souvent. (MDG 14 l.291)

### Preuves

**Boussole** : les Tests d'**Orientation** bénéficient de **+1 DR**. **Peau de phoque** : +1 DR sur les Tests de Résistance contre l'exposition au froid (mais mitaines = pas d'action de dextérité). **Pièces détachées de navire** : planches, poix, cordes, tissu ; consommées par l'Activité *Entretien du navire*. `MDG 14 l.273-283`

**Mercenaires d'équipage** (coût quotidien / hebdomadaire) : Mousse 3/– (1 CO 4/–), Marin 9/– (3 CO 12/–), Nautonier 3/– (1 CO 4/–), Officier 15/– (5 CO), Mercenaire expérimenté 9/– (3 CO 12/–), Médecin de bord 15/– (5 CO). **Parts de prise** : 50 % propriétaire (ou entretien), 10 % capitaine, 40 % répartis entre l'équipage ; officiers et non-combattants y renoncent souvent. `MDG 14 l.285-302`

**Voir aussi :** [Orientation et phares (MDG)](#orientation-et-phares-mdg), [Maladies et provisions en mer (MDG)](#maladies-et-provisions-en-mer-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementprovisions-et-equipement-de-navigation-mdg)

Salaires de l'équipage et parts de prise : `MDG 14 l.285-302`.

---

## Longs voyages : résolution et vitesse (MDG)

**Source :** MDG 15 l.3-78

### Règle

#### Le voyage › Comment il se déroule

1. **Durée** : divise la distance par la vitesse moyenne du navire. (MDG 15 l.13)
2. **Tous les 1d10 jours en mer** : un événement de bord. (MDG 15 l.15)
3. **À chaque port** : un événement de port, dans les 2d10 heures. (MDG 15 l.16)
4. **À chaque semaine complète** : une Activité en mer par personnage. (MDG 15 l.17, MDG 15 l.268)

**Les jours en mer s'additionnent.** Une escale met le compte en pause, sans le remettre à zéro. (MDG 15 l.19)

#### Le voyage › Vitesse moyenne

| Mouvement | Par jour |
|---|---|
| 1 | 29 km |
| 2 | 58 km |
| 3 | 86 km |
| 4 | 115 km |
| 5 | 144 km |
| 6 | 173 km |
| 7 | 202 km |
| 8 | 230 km |
| 9 | 259 km |
| 10 | 288 km |
| 11 | 317 km |
| 12 | 346 km |

(MDG 15 l.57-70)

- **Sans équipage pour voguer de nuit** : moitié moins. (MDG 15 l.76)
- **Test d'équipage pour avancer** : environ 10 % de plus par DR, ou de moins par DR négatif. (MDG 15 l.78)
- **Chargement, vent, calamités** : ils changent le Mouvement du navire. (MDG 15 l.55)

#### Le voyage › Distances sur la Mer des Griffes

| De | À | Distance |
|---|---|---|
| Marienburg | L'Anguille | 1 460 km |
| Marienburg | Salzenmund | 1 600 km |
| Marienburg | Erengrad | 1 920 km |
| Marienburg | Kirkjugarður Langskipa | 1 070 km |
| Marienburg | Skjold | 1 280 km |
| Salzenmund | Erengrad | 880 km |
| Salzenmund | L'Anguille | 2 080 km |
| Salzenmund | Kirkjugarður Langskipa | 960 km |
| Salzenmund | Skjold | 1 840 km |
| Erengrad | L'Anguille | 2 000 km |
| Erengrad | Kirkjugarður Langskipa | 1 310 km |
| Erengrad | Skjold | 2 160 km |
| L'Anguille | Kirkjugarður Langskipa | 1 440 km |
| L'Anguille | Skjold | 690 km |
| Kirkjugarður Langskipa | Skjold | 1 200 km |

(MDG 15 l.40-47, MDG 15 l.74)

#### Le voyage › Un voyage en un seul jet

**Lance 1d10.** −1 par semaine en mer, + les dizaines de l'Humeur de Manann, + les DR d'un Test d'équipage de Rude épreuve. (MDG 15 l.25-28)

Table : table/seaFastVoyage

**Les blessés d'une Blessure Critique du navire** sont déjà comptés dans les pertes. (MDG 15 l.49, MDG 15 l.51)

### Preuves

Pour un voyage de plusieurs semaines : on calcule la vitesse moyenne (modifiée par les vents dominants) pour la distance/jour, on suit l'**Humeur de Manann**, un **événement de bord** tous les **1d10 jours** (les jours en mer ne sont pas forcément consécutifs), un **événement de port** dans les **2d10 heures** après accostage, et une **Activité à bord** par semaine complète. `MDG 15 l.11-19`

**Vitesse moyenne** (milles/jour) : M1→18, M2→36, M3→54, M4→72, M5→90, M6→108, M7→126, M8→144, M9→162, M10→180, M11→198, M12→216. La distance/jour suppose un équipage permettant de voguer de nuit ; sinon **÷2**. Chaque DR du Test d'équipage de Navigation modifie la progression du jour d'environ **±10 %**. `MDG 15 l.57-78`

**Longs voyages très rapides** : durée via distance/vitesse ; noter la dizaine de l'Humeur de Manann ; faire un **Test d'équipage de Rude épreuve** ; lancer 1d10 sur le tableau *Voyage rapide* en **–1 par semaine en mer**, **+** dizaine d'Humeur, **+** DR de Rude épreuve. Résultats : ≤0 désastreux (50 % PNJ manquants, 75 % cargaison perdue, –75 % Blessures, 3 Critiques) … 10+ parfait. `MDG 15 l.21-37`

**Voir aussi :** [Humeur de Manann et événements en mer (MDG)](#humeur-de-manann-et-événements-en-mer-mdg), [Commerce maritime (MDG)](#commerce-maritime-mdg), [Tests d'équipage (MDG)](#tests-déquipage-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementlongs-voyages-resolution-et-vitesse-mdg)

---

## Humeur de Manann et événements en mer (MDG)

**Source :** MDG 15 l.81-263

### Règle

#### Événements › Humeur de Manann

**Un score par navire**, tenu chaque jour en mer. Chaque ligne ne compte qu'une fois, et les sacrifices ne s'ajoutent pas entre eux. (MDG 15 l.85)

| Ce qui lui plaît | Humeur |
|---|---|
| Vaincre des fidèles de Stromfels | +3d10 |
| Grand sacrifice : une vache, un canot, la moitié des provisions | +5 + 2d10 |
| Quelqu'un à bord est né coiffé | +2d10 |
| Sacrifice moyen : un lapin, un gros poisson, une gemme | +5 + 1d10 |
| Prêtre de Manann à bord, sans Point de Péché | +5 + 1d10 |
| Prier à chaque quart, en jouant la prière | +1d10 |
| Mannslieb est pleine | +1d10 |
| Un chat de bord heureux | +1d10 |
| Petit sacrifice : une pièce, un petit poisson | +5 |
| Prier à chaque quart | +5 |
| Prêtre de Manann à bord, 1 à 3 Points de Péché | +5 |
| Quelqu'un à bord est né en mer | +5 |

(MDG 15 l.97-110)

| Ce qui le fâche | Humeur |
|---|---|
| Voguer vers un ciel rouge | −5 |
| Mannslieb décroît | −5 |
| Un chapeau tombe à la mer | −5 |
| Quelqu'un dit « se noyer » ou « au revoir » | −5 |
| Partir un Festag | −1d10 |
| Le navire a changé de nom | −1d10 |
| Le chat est malade, maltraité ou tué | −1d10 |
| Des bananes à bord | −1d10 |
| Prêtre de Manann à bord, 6 Points de Péché ou plus | −10 |
| Invoquer un autre dieu en mer | −5 − 1d10 |
| Partir le treizième jour du mois | −2d10 |
| Insulter la mer | −2d10 |
| Tuer un albatros | −5 − 2d10 |
| Invoquer Stromfels ou les Puissances de la Ruine | −5d10 |

(MDG 15 l.111-124)

#### Événements › Événements de bord

**Tous les 1d10 jours en mer.** Ajoute l'Humeur de Manann au jet. (MDG 15 l.89)

Table : table/seaBoardEvents

#### Événements › Événements de port

**Dès que le navire accoste.** +1 au jet si l'Humeur de Manann est positive, −1 si elle est négative. (MDG 15 l.129)

Table : table/seaPortEvents

### Preuves

Chaque jour en mer, on tient un **total cumulé d'Humeur de Manann** (chaque modificateur une seule fois, sacrifices non cumulatifs) qui modifie les jets sur le **Tableau des événements de bord** (1d10 jours d'intervalle). `MDG 15 l.83-89` Règle maison : de plusieurs sacrifices, seul le meilleur effet obtenu compte (`groupe` et `maison` de `jauges.json`), `MDG 15 l.85` ne disant pas lequel.

**Effet sur l'Humeur** (extrait) : vaincre des suivants de Stromfels +3d10 ; grand sacrifice à Manann +5+2d10 ; coiffe de naissance +2d10 ; prêtre de Manann sans Péché +5+1d10 ; prières à chaque quart +5 à +1d10 ; Mannslieb pleine +1d10 ; chat du navire heureux +1d10 ; ciel rouge –5 ; chapeau perdu par-dessus bord –5 ; voyage commencé un Festag –1d10 ; cargaison de bananes –1d10 ; invoquer d'autres dieux que Manann –(5+1d10) ; insulter la mer –2d10 ; tuer un albatros –(5+2d10) ; invoquer les Puissances de la Ruine/Stromfels –5d10. `MDG 15 l.99-124`

**Événements de bord** (d100 modifié par l'Humeur, extrait) : ≤–65 Triton ; –60/–64 Maelstrom ; –50/–53 Ouragan (Test d'équipage **Affaler les voiles Difficile (–20)** sinon 3 Critiques au Gréement) ; –35/–39 Bateau endommagé (Critique aléatoire) ; –6/–10 Infestation de rats (Test étendu Extermination Intermédiaire (+0)/10 DR) ; 00/05 Collision soudaine ; 06/09 crabes boxeurs (–1 M, –1 DR Man) ; 48/80 Navigation ordinaire ; 96/98 Rafale de Ghyran (+2 DR Focalisation (Ghyran)/Guérison/Résistance) ; 131/134 Vents favorables (+1 M). `MDG 15 l.134-236`

**Infestations** : rats géants (–29/–30), Test d'équipage étendu d'Extermination des nuisibles **Complexe (–10)** pour 25 DR, 3d10 Enc de cargaison gâtés chaque nuit et **30 %** de chances qu'un membre d'équipage teste la fièvre du rongeur ; rats (–6/–10), **Intermédiaire (+0)** pour 10 DR, 1d10 Enc et **15 %**. Le membre tiré au hasard l'est au prorata des âmes à bord, héros vivants et effectif présent, en un seul tirage sur les âmes fois les postes du bord (les inscrits aux registres, ou l'effectif présent s'il est plus nombreux) : chaque héros en tient autant que de postes, chaque poste autant que l'effectif présent, si bien qu'un rôle pèse son compte au registre même quand les inscrits dépassent l'effectif présent. Les registres de l'équipage par rôle (salariés, puis recueillis) remplissent les postes dans leur ordre, un poste par inscrit. Règle maison : un poste hors registre tient le rôle par défaut de Mousse (`parDefaut` de `crew-roles.json`), `MDG 14 l.15` ne le disant que des Personnages. Un membre de l'équipage tiré expose l'équipage collectif, qui fait son Test de Contraction hors bataille. Une étape à DR négatif livre le membre tiré à 1d10 attaques (CC 35, Arme +5 ; ou CC 25, Arme +4) : un membre de l'équipage s'y défend au profil d'un mercenaire de bord (`MDG 14 l.305-380`) ; Règle maison : la correspondance rôle → profil, taguée `maison` dans `crew-roles.json` ; mort, il quitte l'effectif et son rôle au registre ; sinon il retourne à son poste, et ses Blessures, Critiques et États ne persistent pas (l'équipage collectif n'a pas de fiche). Rats géants : « Quiconque est blessé par une telle attaque doit effectuer un Test pour éviter de contracter la fièvre du rongeur. » (l.164) ; un héros blessé par la série teste la fièvre du rongeur à sa fermeture, un membre de l'équipage blessé fait tester l'équipage collectif. `MDG 15 l.159-164, l.174-178`

**Événements d'escale au port** (2d10, ±1 selon Humeur, extrait) : 1 Embrigadement ; 2 Prêtre de Manann ; 3 Contrôle à quai (10 % de douane) ; 4 Tempête ; 9-12 Pas d'événement ; 13 Constructeur de navires itinérant ; 17 Rumeurs commerciales ; 18 Fête de Manann (+2d10 Humeur). `MDG 15 l.129, l.243-263`

**Voir aussi :** [Longs voyages : résolution et vitesse (MDG)](#longs-voyages--résolution-et-vitesse-mdg), [Moral de l'équipage (MDG)](#moral-de-léquipage-mdg).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementhumeur-de-manann-et-evenements-en-mer-mdg)

---

## Activités en mer (MDG)

**Source :** MDG 15 l.266-306

### Règle

#### Activités en mer › Lesquelles

**Une par semaine de 8 jours**, pour chaque personnage. Argent à gaspiller, Avec le pouvoir et Amélioration elfique ne s'appliquent pas. (MDG 15 l.268)

**Celles d'entre deux aventures** qui restent possibles, avec le matériel et l'instructeur voulus : Apprentissage particulier, Artisanat, Entraînement, Entraînement au combat, Invention !, Recherche de savoir, Semer la dissension, et les entraînements d'*Aux Armes !*. (MDG 15 l.270)

**Semer la dissension** contre les officiers retire 2d10 au Moral. (MDG 15 l.272)

#### Activités en mer › Commerce d'opportunité

**Investis** jusqu'à 1 CO par point d'Encombrement libre à bord. Test étendu de Marchandage (−10), 10 DR en trois essais au plus. (MDG 15 l.276)

| Résultat | Tu récupères |
|---|---|
| Échec de 6 DR | rien |
| Échec | la moitié |
| Succès | ta mise + 10 % |
| Succès de 6 DR | ta mise + 20 % |

(MDG 15 l.278-284)

#### Activités en mer › Cartographie

**Test de Métier (Cartographe) (−10), pour le trajet entre deux ports.** Réussi : la carte vaut 1 CO par DR, et donne +2 DR en Orientation entre ces ports. (MDG 15 l.290)

**Cacher un trésor.** Fais aussi, sans la payer, l'Activité *Opérations bancaires : Planque*. Si quelqu'un d'autre prend la carte, la cachette est découverte sur 50 ou moins au lieu de 10. (MDG 15 l.292)

#### Activités en mer › Entraîner l'équipage

**Une Compétence utile à bord.** Test de Commandement (−20), puis Test de cette Compétence (−20). Réussis : l'équipage y gagne autant d'Augmentations que de DR en Commandement, jusqu'à ton propre nombre. (MDG 15 l.296)

**Prix.** 2 pistoles par marin. Seuls les PNJ y gagnent. (MDG 15 l.296)

### Preuves

Pour chaque **semaine (8 jours)** en mer, chaque Personnage peut faire une Activité (hors *Argent à gaspiller*, *Avec le pouvoir*, *Amélioration elfique*). Activités autorisées : Apprentissage particulier, Artisanat, Entraînement, Entraînement au combat, Invention !, Recherche de savoir, Semer la dissension, et les Activités d'entraînement d'*Aux Armes !*. *Semer la dissension* réussie contre les officiers → **–2d10 Moral**. `MDG 15 l.268-272`

- **Commerce d'opportunité** : investir jusqu'à la valeur d'Enc disponible en CO ; **Test étendu Marchandage Complexe (–10)**, 10 DR, 3 tentatives ; Échec de 6 DR = tout perdu, Échec = ½, Succès = +10 %, Succès de 6 DR = +20 %. `MDG 15 l.274-286`
- **Cartographie** : **Métier (Cartographe) Complexe (–10)** entre deux ports ; succès = carte valant en CO le nombre de DR et **+2 DR** d'Orientation entre ces ports. `MDG 15 l.288-292`
  Lecture maison, révisable : les deux ports désignés sont ceux du voyage en cours ; la carte a pour sujet sa route
  maritime, et ses +2 DR ne valent que sur cette route.
- **Entraînement d'équipage** : **Commandement Difficile (–20)** + Test **Difficile (–20)** dans la Compétence ; succès = +DR du Commandement à la Compétence de l'équipage (plafonné à ses propres Augmentations ; seuls les PNJ progressent), 2 pistoles/membre. `MDG 15 l.294-300`

**Entretien du navire** (Activité) : voir topic dédié. `MDG 15 l.302-306`

**Voir aussi :** [Entretien du navire (Activité en mer) (MDG)](#entretien-du-navire-activité-en-mer-mdg), [Commerce maritime (MDG)](#commerce-maritime-mdg), [`deplacement.md`](deplacement.md#activités-de-voyage-1-par-étape) (Activités de Voyage EDOC).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementactivites-en-mer-mdg)

---

## Entretien du navire (Activité en mer) (MDG)

**Source :** MDG 15 l.302-306

### Règle

#### Activités en mer › Entretenir le navire

**Test de Métier (Charpentier) ou (Constructeur de navires) (+0).** En mer −20, dans un port aux grands chantiers +20. Réussi : l'événement Usure est effacé. (MDG 15 l.304)

**Des Blessures perdues.** 2 Enc de pièces détachées pour 5 Blessures. (MDG 15 l.306)

**Une Blessure Critique.** Même Test, à (−20). Réussi : elle est réparée. (MDG 15 l.306)

**Chaque réussite** coûte autant d'Enc de pièces détachées que la Taille du navire, plus du bois pour une Blessure Critique. (MDG 15 l.304, MDG 15 l.306)

### Preuves

**Preuve d’implémentation :** MDG 15 l.304

Activité de réparation/usure, de préférence au port. En mer : **–20** supplémentaire ; vastes installations de chantier : **+20**. **Test de Métier (Charpentier *ou* Constructeur de navires) Intermédiaire (+0)** : succès = dépenser des pièces détachées de navire (Enc = Taille du navire) et retirer l'événement *Usure*. Réparer des Blessures : **2 Enc de pièces détachées pour 5 Blessures** restaurées. Réparer une **Blessure Critique** : **Métier Difficile (–20)** + pièces détachées et bois (Enc = Taille du navire). `MDG 15 l.304-306`

**Voir aussi :** [Réparer un navire (MDG)](#réparer-un-navire-mdg), [Salissures de coque (MDG)](#salissures-de-coque-mdg), [Tests d'équipage (MDG)](#tests-déquipage-mdg) (Entretien).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacemententretien-du-navire-activite-en-mer-mdg)

---

## Commerce maritime (MDG)

**Source :** MDG 15 l.309-436

### Règle

#### Acheter › Une cargaison, pas à pas

1. **Regarde ce que le port vend** : ses colonnes Production et Surplus. « Commerce » ajoute une cargaison au hasard. « Minimum vital » veut dire rien à vendre. (MDG 15 l.321)
2. **Combien.** Ajoute la Taille du port, sa Richesse et son Surplus pour cette marchandise. Multiplie par 1d10 × 10 : c'est l'Encombrement disponible. Sur un 1 au dé, il n'y en a pas. (MDG 15 l.325, MDG 15 l.327)
3. **Le prix.** Encombrement × prix de base. (MDG 15 l.335)
4. **Marchande, si tu veux.** Test opposé de Marchandage : le prix bouge de 10 %, jusqu'à 20 % avec Négociateur. (MDG 15 l.335)

- **Une marchandise en Surplus** : +1 DR à ton Marchandage. (MDG 15 l.341)
- **N'en prendre qu'une partie** : +1 DR au vendeur. (MDG 15 l.339)

#### Acheter › Le marchand d'en face

**Marchandage de 40 + 3d10.** Il a Négociateur si deux dés au moins donnent 10. (MDG 15 l.337)

**À Marienburg et à Lothern** : 55 + 3d10, et Négociateur dès un seul 10. « Commerce » y donne trois cargaisons au hasard. Deux fois la même compte comme un Surplus de 1. (MDG 15 l.347, MDG 15 l.349)

#### Vendre › Trouver un acheteur

**Lance 1d100.** Tu trouves si tu fais au plus : (MDG 15 l.362)

| Le port | Il faut faire au plus |
|---|---|
| ne produit pas ta marchandise | (Taille + Demande) × 10 |
| vit de « commerce » | (Taille + Demande) × 10 + 30 |
| la produit, et tu viens de plus de 160 km | Taille × 10, après un Test de Ragot (−10) |
| en a un Surplus, ou la produit et tu viens de plus près | Taille × 5, après un Test de Ragot (−30) |

(MDG 15 l.360-372)

**Personne n'en veut.** Relance une fois en proposant la moitié, si le port ne produit pas ta marchandise ou vit de « commerce ». (MDG 15 l.360, MDG 15 l.362)

#### Vendre › L'offre

| Richesse + Taille + Demande | On t'offre |
|---|---|
| 1 | la moitié du prix de base |
| 2 | 25 % de moins |
| 3 | 10 % de moins |
| 4 ou plus | le prix de base |

(MDG 15 l.376, MDG 15 l.378-383)

**Marchande, si tu veux**, par un Test opposé de Marchandage. Tu peux aussi refuser l'offre. (MDG 15 l.385)

- **Le port n'en produit pas, ou vit de « commerce »** : +1 DR, et encore +1 DR s'il y a une Demande. (MDG 15 l.387, MDG 15 l.389)
- **Il en produit, sans vivre de « commerce »** : −2 DR. (MDG 15 l.391, MDG 15 l.393)
- **Il en a un Surplus** : −3 DR. (MDG 15 l.395, MDG 15 l.397)

**S'en débarrasser.** Un quart du prix de base, sans chercher, là où il y a « commerce » ou une Demande. (MDG 15 l.399)

#### Marchandises › Prix de base

| CO pour 1 Enc | Print. | Été | Aut. | Hiver |
|---|---|---|---|---|
| Armes | 6 | 5 | 4 | 5 |
| Bois | 1,5 | 0,75 | 1 | 1,5 |
| Céréales | 2 | 1 | 0,5 | 1 |
| Huile | 3 | 2 | 4 | 6 |
| Laine | 0,5 | 0,75 | 1 | 1,5 |
| Métaux | 4 | 4 | 4 | 4 |
| Pièces de navire | 8 | 7 | 6 | 7 |
| Poisson salé | 3 | 2 | 1 | 2 |
| Produits de luxe | 25 | 25 | 25 | 25 |
| Sel | 2 | 3 | 4 | 3 |
| Vin | 3d10 | 3d10 | 3d10 | 3d10 |

(MDG 15 l.422-434, MDG 15 l.436)

**Le vin.** Note son prix en l'achetant. (MDG 15 l.436)

#### Marchandises › Une cargaison au hasard

| 1d100 | Print. | Été | Aut. | Hiver |
|---|---|---|---|---|
| Céréales | 01–05 | 01–09 | 01–18 | 01–09 |
| Armes | 06–08 | 10–12 | 19–21 | 10–12 |
| Produits de luxe | 09–13 | 13–16 | 22–25 | 13–16 |
| Métaux | 14–19 | 17–22 | 26–30 | 17–25 |
| Bois | 20–28 | 23–44 | 31–46 | 26–36 |
| Vin | 29–33 | 45–56 | 47–60 | 37–56 |
| Laine | 34–50 | 57–62 | 61–65 | 57–60 |
| Sel | 51–60 | 63–75 | 66–72 | 61–64 |
| Huile | 61–70 | 76–82 | 73–83 | 65–81 |
| Poisson salé | 71–90 | 83–90 | 84–90 | 82–90 |
| Pièces de navire | 91–00 | 91–00 | 91–00 | 91–00 |

(MDG 15 l.404-418)

#### Marchandises › Ce que vend et cherche chaque port

Liste : Ports et marchandises

### Preuves

Deux actes : **acheter** une cargaison, la **vendre** ailleurs. Chaque port a une **Production**, un **Surplus** (toujours produit) et une **Demande** (toujours acheté).

**Acheter** (3 étapes) : (1) type via colonnes Production/Surplus, ou cargaison aléatoire si « commerce » ; (2) taille = (Taille + Richesse du Lieu + Surplus) × **1d10×10** Enc (un 1 = rien) ; (3) prix = Enc × prix de base, puis **Test opposé de Marchandage**, facultatif (MDG 15 l.335) (±10 %, ±20 % avec *Négociateur*, « décrit en détail en page 291 de WFJDR » = LDB 59 l.43 ; règle effective : cumul de Négociateur, arbitrage #2547 du 2026-10-09, `docs/raw/4e/economie.md`). Marchandage d'un commerçant = 3d10+40 (3d10+55 à Marienburg/Lothern). Acheter moins que disponible ou un Surplus → +1 DR au vendeur. `MDG 15 l.315-349`

**Vendre** : (1) trouver un acheteur via 1d100 ≤ nombre visé = (Taille + Demande)×10 (+30 si « commerce »), un échec sans Ragot préalable laissant proposer la moitié de la cargaison (MDG 15 l.362) ; ne pas produire la cargaison facilite la vente, la produire (–2 DR Marchandage) ou en Surplus (–3 DR) la complique. (2) **Prix d'offre** selon Richesse+Taille+Demande : 1 → –50 %, 2 → –25 %, 3 → –10 %, 4+ → prix de base ; puis Test opposé de Marchandage, facultatif ; au prix proposé, ils peuvent refuser de vendre (MDG 15 l.385). En dernier recours : ¼ du prix de base là où il y a « commerce » ou Demande. `MDG 15 l.355-399`

**Cargaisons aléatoires** (1d100 par saison) et **prix de base** par saison : Céréales, Armes, Produits de luxe, Métaux, Bois, Vin (3d10), Laine, Sel, Huile, Poisson salé, Pièces détachées de navire. Prix en CO par point d'Enc. `MDG 15 l.404-436`

**Distances** entre ports (milles, ≥10 milles de la côte) et **Index des ports** (Taille, Richesse, Production, Surplus, Demande) figurent dans le chapitre. `MDG 15 l.40-47, l.439-507`

**Voir aussi :** [Longs voyages : résolution et vitesse (MDG)](#longs-voyages--résolution-et-vitesse-mdg), [Activités en mer (MDG)](#activités-en-mer-mdg) (Commerce d'opportunité), [`merchantFlow.ts`](../../../src/noyau/merchantFlow.ts) (Marchandage).

**Implémente :** [État calculé](../implemente.generated.md#4edeplacementcommerce-maritime-mdg)

---

## Voyage en pleine nature : partir — DSLF 107, 108, 110, 111, 115

**Source :** DSLF 107 l.5-15, DSLF 108 l.5-7, DSLF 108 l.11-22, DSLF 108 l.28-38, DSLF 110 l.5, DSLF 110 l.9-39, DSLF 110 l.43-55, DSLF 111 l.9, DSLF 111 l.17-21, DSLF 111 l.27-29, DSLF 111 l.33, DSLF 115 l.5-17, DSLF 115 l.32-35

### Règle

#### Partir › Dans l'ordre

**Loin des routes, là où personne ne t'indique le chemin.** (DSLF 107 l.7)

1. **Préparez le voyage**, si vous en avez le temps. (DSLF 107 l.9)
2. **Le MJ fixe le nombre d'Étapes**, souvent d'après la distance d'une journée. (DSLF 107 l.10, DSLF 108 l.5)
3. **Il tire la météo** et dit quel terrain vous traversez. (DSLF 107 l.11, DSLF 107 l.12)
4. **À chaque Étape**, chacun fait une Activité de voyage. (DSLF 107 l.13)
5. **Le MJ regarde s'il arrive quelque chose.** (DSLF 107 l.14)
6. **Le soir**, chacun peut faire une Activité de camp. (DSLF 107 l.15)

#### Partir › Distance d'une Étape

Une journée de 8 heures de marche, en km, avec le temps de chasser, de se reposer et de monter le camp : (DSLF 108 l.5, DSLF 108 l.28, DSLF 108 l.30)

| Mouvement | Collines, plaines | Forêt | Marais, montagnes |
|---|---|---|---|
| 1 | 10 | 7 | 5 |
| 2 | 19 | 14 | 10 |
| 3 | 30 | 22 | 14 |
| 4 | 38 | 29 | 19 |
| 5 | 49 | 36 | 24 |
| 6 | 58 | 43 | 29 |
| 7 | 68 | 50 | 34 |
| 8 | 77 | 58 | 38 |
| 9 | 87 | 65 | 43 |
| 10 | 96 | 72 | 48 |

(DSLF 108 l.11-22)

Le trajet serpente : ce n'est pas la distance à vol d'oiseau. Les passages difficiles arrêtent les chariots, et parfois les chevaux. (DSLF 108 l.34)

#### Partir › Préparer le voyage

**Avec des cartes, des journaux ou quelqu'un qui connaît la route.** Chacun fait un Test de Survie en extérieur ou de Recherche Intermédiaire (+0). Pendant le voyage, chaque DR achète une de ces choses : (DSLF 115 l.32)

- **Le MJ relance un événement.** Le second résultat compte. (DSLF 115 l.34)
- **Tu relances un Test** d'une Activité de voyage ou de camp. (DSLF 115 l.35)

#### Partir › Quoi emporter

- **À manger** : une ration par personne et par jour. (DSLF 111 l.27)
- **À boire** : une outre suffit là où l'eau abonde. Il en faut plus en terrain sec ou par forte chaleur. L'eau des marais ne se boit pas. (DSLF 111 l.29)
- **Pour une bête** : du bon fourrage, et quatre fois plus d'eau que pour un Humain. (DSLF 111 l.9)
- **Des tentes** : monter le camp devient Accessible (+20) au lieu d'Intermédiaire (+0). (DSLF 111 l.33)
- **Des vêtements chauds**, de bonnes bottes, un manteau et de quoi garder la poudre au sec. (DSLF 111 l.17, DSLF 111 l.21)

#### Partir › La météo

**Lance 1d10 par colonne, une fois par jour.** +2 au printemps et en automne, +4 en hiver, +2 dans un pays froid ou en altitude. (DSLF 110 l.5)

| 1d10 | Température | Pluie ou neige | Visibilité | Vent |
|---|---|---|---|---|
| 1 | Torride | – | Claire | Nul |
| 2 | Chaude | – | Claire | Léger |
| 3–5 | Agréable | – | Claire | Moyen |
| 6–8 | Agréable | Faible | Brume | Fort |
| 9–10 | Fraîche | Forte | Brouillard épais | Très fort |
| 11 | Fraîche | Très forte | Brume | Moyen |
| 13 | Glaciale | Forte | Brume | Léger |
| 14 ou plus | Glaciale | – | Claire | Nul |

(DSLF 110 l.43-51)

Le livre ne donne rien pour un 12. (DSLF 110 l.49-50)

#### Partir › Ce que fait la météo

- **Chaude** : 4,5 litres d'eau par jour. S'il faut un Test contre la chaleur, un par Étape. (DSLF 110 l.15)
- **Torride** : 9 litres d'eau par jour, et un Test de Résistance (+0) contre la chaleur par Étape. Deux si vous êtes mal préparés. (DSLF 110 l.19)
- **Fraîche** : sans vêtements chauds, Test de Résistance (+0) contre le froid. Un autre pour la nuit, sans camp ni feu. (DSLF 110 l.23)
- **Glaciale** : au moins un Test contre le froid, deux si vous êtes mal équipés, un autre pour la nuit sans très bon abri ni feu. Il faut des gants, qui donnent −2 DR aux tâches de Dextérité. (DSLF 110 l.27)

Pluie ou neige. Le MJ peut aussi donner −10 aux Tests contre le froid : (DSLF 110 l.33)

| Force | Athlétisme, Escalade, tir à la poudre | Le reste |
|---|---|---|
| Faible | −1 DR | – |
| Forte | −2 DR | – |
| Très forte | −3 DR | −1 DR |

(DSLF 110 l.35-37)

Visibilité, pour l'Orientation, le tir et la Perception à vue : (DSLF 110 l.53)

| Visibilité | Cible à plus de | Tests |
|---|---|---|
| Brume | 20 mètres | −1 DR |
| Brouillard | 10 mètres | −2 DR |
| Brouillard épais | 5 mètres | −3 DR |

(DSLF 110 l.53-55)

**Pas concernés** : Morts-vivants et *Fabriqués* par la température, créatures *Amphibies* par la pluie. Un Fimir gagne même 1 DR en Calme dans le brouillard, 2 s'il est épais. (DSLF 110 l.29, DSLF 110 l.39, DSLF 110 l.54, DSLF 110 l.55)

### Preuves

> « There will be plenty to do on such a journey and these rules are designed to give everyone in the party a role. More expertise might be required for hunting, cooking, and navigating, for example, but anyone can forage, look for water, or keep watch at night, and these roles are just as vital. » — DSLF 107 l.5

> « When travelling through wilderness areas the GM can use these rules to represent the relative hardship of jouneying off the beaten track. In order to undertake wilderness travel following factors must be considered. » — DSLF 107 l.7

> « The party may make a Planning Endeavour if the journey is about to begin » — DSLF 107 l.9

> « GM determines number of Stages » — DSLF 107 l.10

> « GM determines Weather Effects » — DSLF 107 l.11

> « GM determines Terrain Type » — DSLF 107 l.12

> « Players resolve Travel Endeavours each Stage » — DSLF 107 l.13

> « GM tests for a Wilderness Travel Event each Stage » — DSLF 107 l.14

> « Players resolve Camp Endeavours each Stage » — DSLF 107 l.15

> « A journey is divided into Travel Stages representing the journey's progress. The number of Stages is left up to the GM's discretion but can be based on a day's travel. It is assumed that a day's travel is based on 8 hours spent on the move, with the rest of the time spent preparing food, making camp, and resting. » — DSLF 108 l.5

> « The distance to the next stage can be based on the following table. Note that values have been rounded to the nearest 0.5 for convenience, which does make certain smaller values look disproportionate to larger values. The numbers represent good going in moderate weather conditions, and the GM should decide for themselves how many miles are travelled before a stage is complete. » — DSLF 108 l.7

| Movement | Yards per Round | Miles Per Hour (approx.) | Miles per 8 Hour Stage on Hills or Plains | Miles per 8 Hour Stage in Forest or Deep Woodland | Miles per 8 Hour Stage in Wetland, or Mountains | DSLF 108 l.11 |
|---|---|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 | 0 | DSLF 108 l.12 |
| 1 | 2 | 1 | 6.5 | 4.5 | 3 | DSLF 108 l.13 |
| 2 | 4 | 1.5 | 12 | 9 | 6 | DSLF 108 l.14 |
| 3 | 6 | 2.5 | 18.5 | 13.5 | 9 | DSLF 108 l.15 |
| 4 | 8 | 3 | 24 | 18 | 12 | DSLF 108 l.16 |
| 5 | 10 | 4 | 30.5 | 22.5 | 15 | DSLF 108 l.17 |
| 6 | 12 | 4.5 | 36 | 27 | 18 | DSLF 108 l.18 |
| 7 | 14 | 5.5 | 42.5 | 31.5 | 21 | DSLF 108 l.19 |
| 8 | 16 | 6 | 48 | 36 | 24 | DSLF 108 l.20 |
| 9 | 18 | 7 | 54.5 | 40.5 | 27 | DSLF 108 l.21 |
| 10 | 20 | 7.5 | 60 | 45 | 30 | DSLF 108 l.22 |

> « The distances in the table might not sound very long, especially compared to those mentioned in the *WFRP Core Rulebook*, but the journey is assumed to be off-road and to involve pauses to rest, to take stock of the terrain, to make notes or sketch maps, to take minor detours, and to backtrack when the route is unclear, and accommodates hunting, foraging, and the execution of other Endeavours. » — DSLF 108 l.28

> « It also leaves time for making a proper camp at the end of the day. A party ignoring many of these requirements can certainly go faster, as reflected in the Haste Endeavour. » — DSLF 108 l.30

> « The travel distances given in the table assume that a route is being plotted to keep the going reasonably comfortable for the terrain type, with some occasional difficult obstacles when they are unavoidable. » — DSLF 108 l.32

> « Bear in mind, that this will often involve winding and circuitous routes and so the distances travelled will not be as the crow flies. Some of the more difficult routes will preclude the use of carts, and sometimes even horses. » — DSLF 108 l.34

> « Wilderness travel can turn disasterous if provisions run out. When travelling it is important to keep track of provisions, such as water, food, and animal fodder. Unlike travel along roads, where regular stops at coaching inns provide a chance to replenish stocks by taking Hunt, Fish, or Forage Endeavours (see page 125). » — DSLF 108 l.38

> « This table outlines the sort of weather the Empire recieves. Roll separately for each column. Whilst the GM may alter the weather as often as they like, we recommend a single change per day by default. Results on the table assume the jounrey takes place in summer. In spring and autumn add 2 to each roll, and in winter add 4. For colder climates and high altitude also add 2. » — DSLF 110 l.5

> « Modifiers caused by the weather are used at the discretion of the GM. » — DSLF 110 l.9

> « The effects of heat exposure are explained on page 181 of the *WFRP Core Rulebook*. In hot conditions, a Character should drink one gallon of water per day. If they need to test for exposure, do so once per stage. » — DSLF 110 l.15

> « In sweltering conditions, a Character should drink two gallons of water per day. To check for heat exposure, make a **Challenging (+0) Endurance** Test. If the party is suitably equipped and have been sheltering, drinking sensibly, and pacing themselves they should make one test per stage. If they are not well prepared then they should test twice every stage. » — DSLF 110 l.19

> « Characters travelling in chilly conditions that are not well-equipped with warm clothing should make a **Challenging Endurance (+0)** Test or suffer the effects of Cold Exposure as explained on page 181 of the *WFRP Core Rulebook*. If they do not have a decent camp with a fire then they will need to test again for the night. » — DSLF 110 l.23

> « In bitter conditions, Characters must test for Cold Exposure at least once. If their clothing and equipment is lacking, they should test two times. They will also need a very good shelter with a fire or they should test for the night as well. In bitter cold conditions wearing gloves is a requirement. When they are worn, however, tasks involving Dexterity, suffer a penalty of -2 SL. » — DSLF 110 l.27

> « Undead Creatures, and those with the *Construct* Trait, do not suffer penalties for temperature. » — DSLF 110 l.29

> « Rain and snow can make things more difficult. If am GM wishes to compound the penalties, precipitation can also give Endurance Tests to resist Cold Exposure a -10% modifier in the Temperature section above. » — DSLF 110 l.33

> « **Light** -1 SL to Athletics, Climb, and Ranged (Blackpowder) Tests. » — DSLF 110 l.35

> « **Heavy** -2 SL to Athletics, Climb, and Ranged (Blackpowder) Tests. » — DSLF 110 l.36

> « **Very Heavy** -3 SL to Athletics, Climb, and Ranged (Blackpowder) Tests. -1 SL to other Tests. » — DSLF 110 l.37

> « Creatures with the *Amphibious* Trait, such as River Trolls, do not suffer penalties due to rain. » — DSLF 110 l.39

| 1D10 Roll | Temperature | Precipitation | Visibility | Wind | DSLF 110 l.43 |
|---|---|---|---|---|---|
| 1 | Sweltering | None | Clear | Still | DSLF 110 l.44 |
| 2 | Hot | None | Clear | Light | DSLF 110 l.45 |
| 3–5 | Comfortable | None | Clear | Medium | DSLF 110 l.46 |
| 6–8 | Comfortable | Light | Mist | Strong | DSLF 110 l.47 |
| 9–10 | Chilly | Heavy | Thick Fog | Very Strong | DSLF 110 l.48 |
| 11 | Chilly | Very Heavy | Mist | Medium | DSLF 110 l.49 |
| 13 | Bitter | Heavy | Mist | Light | DSLF 110 l.50 |
| 14+ | Bitter | None | Clear | Still | DSLF 110 l.51 |

> « **Mist** -1 SL to Navigation, Ranged, and Perception Tests based on sight if the target is over 20 yards away. » — DSLF 110 l.53

> « **Fog** -2 SL to Navigation, Ranged, and Perception Tests based on sight if the target is over 10 yards away. Fimir benefit from +1 SL to Cool Tests. » — DSLF 110 l.54

> « **Thick Fog** -3 SL to Navigation, Ranged, and Perception Tests based on sight if the target is over 5 yards away. Fimir benefit from +2 SL to Cool Tests. » — DSLF 110 l.55

> « If the party are using mounts or pack animals then they should not forget these need care and food. After a day's hard travel, a horse needs more than being tied up by a patch of grass to keep it healthy and energised for the next day. The owner needs to bring along good fodder or seek it out on the journey. Each pack or riding animal will need at least four times as much water as a human. » — DSLF 111 l.9

> « Carrying things efficiently is important and versatile baggage will reduce the encumbrance of other items and give quicker access to their contents when they are needed in a hurry. Water-carrying equipment will often be vital and should be considered carefully. Again, waterproofing and protection are important. No one wants to find their matches have got wet or their food spoiled because it got too hot in the sun. Blackpowder may be compromised through exposure to either hot or wet conditions. » — DSLF 111 l.17

> « A decent set of walking boots is a requirement for most Characters. A cloak or coat is a must as well. It rains often in the Empire, and it can be an even more dismal place than usual if you are soaked to the skin. Decent warm clothes and gloves are important in cold weather. » — DSLF 111 l.21

> « Every person in the party requires enough for one person per day of the journey. With a large party on a long journey, this can start to add up. Food reserves should be selected precisely because they will last a long time. Dried beans, grains, and nuts work well and require little preparation. Salted meats, pickled vegetables, and candied fruit all last a lot longer than their unprocessed equivalents. » — DSLF 111 l.27

> « Water is heavy and bulky, so thought might be required for its transport. In water-rich areas a single skin is all anyone requires, and Characters can fill up whenever it's convenient. The more arid the land, and the further between each water source, the more water needs to be carried, and the hotter it is, the more water is required per person, per day. In the swamps of the Reikland, such as the Oberschlecht or Furdienst, water may be abundant, but it is peaty and unpotable. » — DSLF 111 l.29

> « The shelter afforded by a good tent can make all the difference to a good night's sleep and have the party fit for the next day's travel. Having tents will mean Make Camp Endeavours become Average instead of Challenging. Making a shelter is not the only factor in making a good camp but having tents will help considerably. » — DSLF 111 l.33

> « Not to be confused with the downtime Endeavours discussed on page 195 of the *WFRP Core Rulebook*, Journey Endeavours are similar in that they abstract some of the play over a set period. The restrictions on those Endeavours, generally, do not apply to Journey Endeavours. Such Endeavours cannot normally be attempted instead of Journey Endeavours, and vice versa. » — DSLF 115 l.5

> « There are three forms of Journey Endeavour. » — DSLF 115 l.7

> « **Planning Endeavour** — The party as a whole can take a Planning Endeavour prior to undertaking their journey. » — DSLF 115 l.9

> « **Travel Endeavours** — Each member of the party may undertake a Travel Endeavour during each stage of the journey. Certain Travel Endeavours only work if all members of the party participate. » — DSLF 115 l.11

> « **Camp Endeavours** — After a stage of the journey is complete each member of the » — DSLF 115 l.13

> « If the party has time for preparations, they can be given a Planning Endeavour before they set off. This can reflect the thought that goes into deciding what to bring on the journey, but it can also involve research about the terrain, its inhabitants, and the destination. It can throw up hints about what might be encountered, where to procure maps and journals, the requirement for NPCs with useful skills, and insight into local customs. » — DSLF 115 l.17

> « Provided the Characters have access to charts or journals from those who have undertaken the journey before, or experienced travellers who have travelled the route, each member of the party may take a **Challenging (+0) Outdoor Survival Test** or **Challenging (+0) Research** Test. Every SL can be traded for one of the following benefits during the subsequent journey: » — DSLF 115 l.32

> « Ask the GM to reroll a Travel Event. The result of the second roll must be accepted, even if it is less desirable than the first result. » — DSLF 115 l.34

> « Reroll any Test that is taken as part of a Journey Endeavour, or Camp Endeavour. » — DSLF 115 l.35

---

## Voyage en pleine nature : chaque Étape — DSLF 116, 117, 118

**Source :** DSLF 116 l.5-13, DSLF 117 l.20-30, DSLF 118 l.7, DSLF 118 l.11, DSLF 118 l.15-19, DSLF 118 l.23-27, DSLF 118 l.31-42, DSLF 118 l.47-52, DSLF 118 l.56-58, DSLF 118 l.62, DSLF 118 l.66, DSLF 118 l.70

### Règle

#### Chaque Étape › Tes Activités

**Une Activité de voyage en route, une Activité de camp le soir.** Si tu fais les deux, réussis un Test de Résistance Difficile (−20), ou gagne un État Exténué. Une bonne nuit suffit à le perdre. Le MJ peut refuser une Activité à qui est déjà pris. (DSLF 116 l.5, DSLF 116 l.7)

- **Dresser une carte et s'orienter** se font à la fois, avec −1 DR à chacun. (DSLF 116 l.13)
- **Trouver de l'eau, chasser, cueillir et éclairer** se font aussi par deux, avec −1 DR à chacun. (DSLF 116 l.13)

#### Chaque Étape › Le terrain

| Terrain | S'orienter | Eau | Cueillir |
|---|---|---|---|
| Bois clairs | – | – | +1 DR |
| Collines | – | −1 DR | −1 DR |
| Forêt profonde | −2 DR | −1 DR | +1 DR |
| Plaines | +1 DR | – | – |
| Marais | – | +2 DR | −1 DR |
| Montagnes | – | – | −2 DR |

(DSLF 117 l.24-30)

| Terrain | Chasser | Pêcher | Camp | Garde |
|---|---|---|---|---|
| Bois clairs | +1 DR | – | +2 DR | – |
| Collines | – | – | – | +1 DR |
| Forêt profonde | −1 DR | – | +1 DR | −1 DR |
| Plaines | +1 DR | – | −1 DR | +1 DR |
| Marais | – | +1 DR | −1 DR | +1 DR |
| Montagnes | −1 DR | −2 DR | −1 DR | – |

(DSLF 117 l.24-30)

Un bon équipement ou une bonne idée peut annuler un malus : une grotte pour dormir en montagne, par exemple. (DSLF 117 l.20)

#### Chaque Étape › S'orienter

**Il faut un navigateur par Étape**, sauf avec un guide du pays. Test d'Orientation Intermédiaire (+0) : (DSLF 118 l.23, DSLF 118 l.25)

| DR | Ce qui arrive |
|---|---|
| +3 ou plus | Un raccourci : une Étape de moins |
| +0 à +2 | L'Étape se passe bien |
| −0 à −2 | Vous vous égarez : une Étape de plus, avec un événement |
| −3 ou moins | Vous êtes perdus : une Étape de plus, avec un événement. −3 DR pour s'orienter, jusqu'à un succès |

(DSLF 118 l.47-52)

| Ce qui compte | DR |
|---|---|
| Tu t'orientes aussi le soir, et ne fais rien d'autre | +1 |
| Tu connais la région | +3 |
| Une carte, un journal ou des conseils corrects | +1 |
| Une très bonne carte, un très bon journal | +3 |
| Une carte ou des conseils trompeurs | −1 à −3 |
| Une carte dressée à l'Étape d'avant | +1 |
| Des outils de navigateur | +2 |
| Un ciel clair et dégagé | +1 |
| Le terrain et la météo | Voir leurs tables |

(DSLF 118 l.31-42)

#### Chaque Étape › Se hâter

**Une Étape de deux fois la distance.** Tout le groupe doit s'y mettre, sans aucune autre Activité de voyage. Chacun fait un Test de Résistance Intermédiaire (+0), ou arrive au camp Exténué. (DSLF 118 l.11)

#### Chaque Étape › Cueillir

**Test de Survie en extérieur ou de Savoir (Herbes) Intermédiaire (+0).** Chaque DR nourrit une personne pour une journée. (DSLF 118 l.7)

- **Maladresse** : la cueillette est mauvaise. Qui en mange est Empoisonné. (DSLF 118 l.7)
- **Fais-la cuire**, ou risque la *Courante Galopante*. (DSLF 118 l.7)

**Pour chasser ou pêcher**, voir le chapitre *Chasser et braconner*. (DSLF 118 l.15)

#### Chaque Étape › Trouver de l'eau

**Test de Survie en extérieur Intermédiaire (+0)**, là où elle est rare. Réussi, il y en a pour toute l'expédition. (DSLF 118 l.70)

**Échec critique** : elle peut être souillée. Un Test de Perception Intermédiaire (+0) le remarque. Qui en boit risque le *Flux Sanglant*. (DSLF 118 l.70)

#### Chaque Étape › Éclairer

**Test de Perception Intermédiaire (+0).** Réussi, vous êtes prévenus des mauvais événements. Vous pouvez éviter une menace en faisant un détour de deux Étapes. (DSLF 118 l.62)

#### Chaque Étape › Dresser une carte

**Un Test à chaque Étape**, de Métier (Cartographe) Accessible (+20) ou d'Art (Dessin) Intermédiaire (+0). Réussi, +1 DR pour s'orienter à l'Étape suivante. (DSLF 118 l.56)

- **Y travailler aussi le soir** : +1 DR, et aucune autre Activité. (DSLF 118 l.58)
- **La vendre** : 3 pistoles par Étape. Le double si elle est bien faite, avec des DR en trop. (DSLF 118 l.58)

#### Chaque Étape › Suivre quelqu'un

**Au lieu de t'orienter**, suis sa piste. Test de Pistage Accessible (+20). S'il se sait suivi, il s'oppose avec Discrétion (Rurale). (DSLF 118 l.66)

**Raté** : revenez au dernier endroit sûr, et réessayez. (DSLF 118 l.66)

### Preuves

> « Usually, a Character undertakes two Endeavours during each stage of a journey: one on route (the Travel Endeavour), and one at the end of the day (the Camp Endeavour). The GM may disallow Endeavours when the Character is busy doing other things. For example, if a character is guarding a prisoner, they may not go hunting, and if they are busy researching information about their destination, they won't have time to help cook. » — DSLF 116 l.5

> « If a character does both a travel endeavour and a camp endeavour, they must pass a **Hard (-20) Endurance** Test or gain a *Fatigued* Condition. Fortunately for them, they should be just about to have a good night's rest, and so, provided their sleep is peaceful and uninterrupted, they can wake up in the morning refreshed and ready for the next stage of their journey. » — DSLF 116 l.7

> « Some of the Endeavours are affected by the weather, terrain, and other circumstances. The Weather Table (see page 114) and Terrain Table (see page 124) show some of these modifiers. The GM can add their own. For example, should a Character have to walk all day in wet clothes, that will hamper them, and if they are hungry or thirsty tasks become trickier. In places such as the heights of the Grey Mountains and depths of the Furdienst, such discomforts become extreme. » — DSLF 116 l.11

> « Certain Endeavours involve similar activities and so can be done simultaneously. The same Character can do a Map Endeavour and a Navigate Endeavour with a -1 SL penalty to both tests. Similarly, two of the Water, Hunt, Forage, and Scout Endeavours can be attempted by the same Character with a -1 SL penalty to each. » — DSLF 116 l.13

> « Here is a list of suggested modifiers for certain Endeavours depending on the terrain. Some of these penalties may be mitigated if the party have access to particular equipment or magic. As an example, the penalty to the Navigation Endeavour in Deep Forest is imposed as a result of being unable to easily see the sky or landmarks, but a party with a ladder or flying Wizard will not suffer from this particular problem. The penalty to the Make Camp Endeavour in Mountains is due to the Characters being exposed on the rocky cliffs. However, if they can find a convenient cave to sleep in this will mitigate the issue. » — DSLF 117 l.20

| Terrain Table | Navigation | Water | Foraging | Hunt/Fish | Make Camp | Watch | DSLF 117 l.24 |
|---|---|---|---|---|---|---|---|
| Light Woodland | – | – | +1 SL | +1 SL/– | +2 SL | – | DSLF 117 l.25 |
| Hills | – | -1 SL | -1 SL | –/– | – | +1 SL | DSLF 117 l.26 |
| Deep forest | -2 SL | -1 SL | +1 SL | -1 SL/– | +1 SL | -1 SL | DSLF 117 l.27 |
| Temperate Plains | +1 SL | – | – | +1 SL/– | -1 SL | +1 SL | DSLF 117 l.28 |
| Wetland | – | +2 SL | -1 SL | –/+1 SL | -1 SL | +1 SL | DSLF 117 l.29 |
| Mountains | – | – | -2 SL | -1 SL/-2 SL | -1 SL | – | DSLF 117 l.30 |

> « Foraging involves collecting food that grows naturally. Depending on the terrain, this can involve mushrooms, honey, herbs, wild vegetables, fruit, insects, and shellfish. The Forage Endeavour requires a **Challenging (+0) Outdoor Survival**, **Lore (Herbs)**, or similar Test. Every SL results in enough food for one person for one day. A Fumble could mean the food is tainted in some way, or has been misidentified and is poisonous. Any Character eating such food recieves a *Poisoned* Condition. Note that foraged food must be cooked with a Cook Endeavour in order to avoid the risk of contracting the Galloping Trots. » — DSLF 118 l.7

> « A Haste Endeavour doubles the distance covered in that stage of the journey. Everyone in the party must take this Endeavour if they are to stay together, so no other Travel Endeavours are possible. In addition, everyone in the party must make a **Challenging (+0) Endurance** Test or begin the Camp Endeavour with a *Fatigued* Condition. » — DSLF 118 l.11

> « In general, a Hunt or Fish Endeavour provides enough food to keep two people fed for a day for every SL of a **Challenging (+0) Outdoor Survival** Test. » — DSLF 118 l.15

> « A Character with *Hunter's Eye* or *Fisherman* receives the usual bonus for this Talent as long as they are within Light Woodland, Hills, Deep Forest, Temperate Plains or Wetland. » — DSLF 118 l.17

> « Note that any food acquired through hunting or fishing will have to be cooked with a Cook Endeavour in order to avoid the risk of contracting the Galloping Trots. » — DSLF 118 l.19

> « At each stage of the journey at least one member of the group must make a Navigate Endeavour in order to avoid becoming lost. A Character should make a **Challenging (+0) Navigation** Test to attempt to find a suitable route toward the destination. » — DSLF 118 l.23

> « If the party is employing a local guide, then they do not need to make a Navigate Endeavour but this places them at the mercy of the guide. They have little choice but to go wherever they are led, so it may benefit them to do their own navigation to double check. » — DSLF 118 l.25

> « A Navigate Endeavour can be done as a Double Endeavour. This means that the navigator is working on this role throughout the journey, as a Travel Endeavour, but also spending time on the matter during the evenings, as a Camp Endeavour. This extra effort brings a +1 SL modifier but the navigator cannot do anything else. » — DSLF 118 l.27

| Factor | Result | DSLF 118 l.31 |
|---|---|---|
| Undertaking the Navigate Endeavour as a Double Endeavour | +1 SL | DSLF 118 l.32 |
| Terrain | See page 124 | DSLF 118 l.33 |
| Weather | See page 114 | DSLF 118 l.34 |
| Navigator familiar with area | +3 SL | DSLF 118 l.35 |
| Lost | -3 SL | DSLF 118 l.36 |
| Adequate Map or Journal of area or route, or advice from locals | +1 SL | DSLF 118 l.37 |
| Quality Map or Journal of area or route, or advice from locals | +3 SL | DSLF 118 l.38 |
| Misleading Map or Journal of area or route, or advice from locals | -1 to -3 SL | DSLF 118 l.39 |
| Map Endeavour carried out successfully during previous Stage | +1 SL | DSLF 118 l.40 |
| Navigator possesses Trade Tools (Navigator) | +2 SL | DSLF 118 l.41 |
| Unobscured view of clear skies | +1 SL | DSLF 118 l.42 |

| SL | Result | DSLF 118 l.47 |
|---|---|---|
| +3 or more | The navigator is able to find an ingenious shortcut, reduce the total number of Stages needed to finish the journey by one. | DSLF 118 l.49 |
| +0 to +2 | The navigator is able to guide the party through the current Stage. | DSLF 118 l.50 |
| -0 to -2 | The navigator leads the party astray. Add a further Stage to the journey and generate a Travel Event to occur during the next Stage. | DSLF 118 l.51 |
| -3 or less | The navigator is lost. Add a further Stage to the journey and generate a Travel Event which will occur during the next Stage. Future Navigate Endeavours suffer from -3 SL until the navigator succeeds a Navigation Endeavour. | DSLF 118 l.52 |

> « A Map Endeavour charts the progress of the journey. To create a map that imparts a bonus to those following it subsequently, a Character must make an **Average (+20) Trade (Cartography)** or **Challenging (+0) Art (Drawing)** Test. The test must be made at every stage of the journey. A success also brings a +1 SL bonus to the next Stage's Navigate Endeavour. » — DSLF 118 l.56

> « A Map Endeavour is usually done as a Travel Endeavour but can be undertaken as a Double Endeavour, meaning the mapper is spending time on the journey and in camp engaged in the task, and cannot perform any other Endeavours. This brings a +1 SL bonus to the test. A simple chart made in this way could fetch 3 shillings for every stage it covers. Any SL above the minimum required results in a well-drawn map that fetches double this price, and a cartographer with a reputation for accuracy may command higher fees. » — DSLF 118 l.58

> « Scouting requires a **Challenging (+0) Perception** Test. A success means the party are given advance warning of any adverse Travel Events they are due to encounter. If they are able to warn their fellow travellers of a threat that could be avoided by taking another route, the Event can be avoided by adding two further stages to the journey. » — DSLF 118 l.62

> « An alternative to navigating across the wilderness is to follow another's course. This can be done with a Track Endeavour. All that is required to follow an oblivious quarry (or one that is not covering its tracks) is an **Average (+20) Tracking** Test. If the quarry is aware of the pursuers they can be allowed an Opposed Test using Stealth (Rural) to throw their pursuers off the scent. If the test fails, then the party can be given another chance to test once they realise they have lost track of their quarry. This involves backtracking to their last reliable location. » — DSLF 118 l.66

> « In some environments water is scarce and its collection is vital. In this case, it requires a **Challenging (+0) Outdoor Survival** Test. A success provides enough water to replenish the entire expedition. Travellers should beware of contaminated water. This might occur on a Critical Failure. A Character can be given a **Challenging (+0) Perception** Test to spot this. Consuming contaminated water requires a test for the Bloody Flux (page 186 of the **WFRP Core Rulebook**). » — DSLF 118 l.70

---

## Voyage en pleine nature : le soir au camp — DSLF 117, 119

**Source :** DSLF 117 l.5-7, DSLF 117 l.11-16, DSLF 111 l.33, DSLF 119 l.7, DSLF 119 l.11, DSLF 119 l.15-21, DSLF 119 l.25-27, DSLF 119 l.33-35, DSLF 119 l.39-41, DSLF 119 l.45-49, DSLF 119 l.55

### Règle

#### Le soir au camp › Monter le camp

**Test de Survie en extérieur Intermédiaire (+0)**, ou Accessible (+20) avec des tentes. (DSLF 119 l.33, DSLF 111 l.33)

- **Réussi** : vous dormez bien, et la chaleur ou le froid ne vous atteignent pas. Pour guérir pendant la nuit, le Test de Résistance reste Intermédiaire (+0). (DSLF 119 l.33)
- **Succès critique** : il redevient Accessible (+20). (DSLF 119 l.33)
- **Raté** : le sommeil n'est pas réparateur. (DSLF 119 l.35)
- **Maladresse** : un vrai problème, comme un camp inondé dans la nuit ou posé sur le terrain de chasse d'un griffon. (DSLF 119 l.35)

#### Le soir au camp › Cuisiner

**Test de Métier (Cuisinier) Accessible (+20)**, ou de Survie en extérieur Intermédiaire (+0). Raté, chaque DR en moins gâche une journée de nourriture d'une personne. (DSLF 119 l.7, DSLF 119 l.11)

**Échec critique**, lance 1d10 : (DSLF 119 l.11)

| 1d10 | Le plat est |
|---|---|
| 1–3 | **Infect.** Test de Résistance (+20) pour l'avaler |
| 4–5 | **Gâché.** Il faut trouver et préparer autre chose |
| 6–7 | **Brûlé.** Tout est perdu, et la fumée noire se voit de loin |
| 8 | **Malsain.** Un État Empoisonné par DR d'échec, à tous ceux qui en mangent |
| 9 | **Infecté.** Test de Résistance (+40), ou le *Flux Sanglant* |
| 10 | **Contaminé.** Test de Résistance (+20), ou la *Courante Galopante* |

(DSLF 119 l.15-21)

#### Le soir au camp › Poser des pièges

**Test de Piégeage Intermédiaire (+0).** Au matin, chaque DR nourrit une personne pour une journée. Il faut faire cuire la viande. (DSLF 119 l.47, DSLF 119 l.49)

- **Succès critique** : peut-être le double. (DSLF 119 l.47)
- **Maladresse** : l'appât ou les cris attirent un grand prédateur. (DSLF 119 l.47)

#### Le soir au camp › Se reposer

**Pour perdre tes États Exténué et guérir.** C'est raté si tu en gagnes un dans la journée, ou si le groupe se dépense beaucoup. Rester un jour sur place peut valoir la peine. (DSLF 119 l.39, DSLF 119 l.41, DSLF 117 l.16)

#### Le soir au camp › Monter la garde

**C'est une Activité en plus des deux autres**, si tu veux. Elle te donne alors un État Exténué de plus. (DSLF 119 l.55)

- **Trois heures ou moins** : la fin de la nuit suffit à te reposer. Au-delà, non. (DSLF 119 l.55)
- **Déjà Exténué** : Test de Force Mentale Accessible (+20), ou tu t'endors. (DSLF 119 l.55)

#### Le soir au camp › Tenir un journal

**Il faut le Talent *Lire/Écrire*.** Test d'Art (Écriture) Accessible (+20) pour un récit palpitant, ou de Langue pour un compte rendu. Il aide surtout ceux qui prendront la même route. (DSLF 119 l.25, DSLF 119 l.27)

#### Le soir au camp › Ce qui vous manque

| Sans | Il faut | Sinon |
|---|---|---|
| Nourriture | Chasser, pêcher, cueillir ou piéger | La faim |
| Plat cuit | Cuisiner | La *Courante Galopante* |
| Abri | Monter le camp | Le froid, la chaleur, une guérison plus dure |
| Eau | Trouver de l'eau | La soif |
| Repos | Se reposer | Tu gardes tes États Exténué et tes Blessures |

(DSLF 117 l.11-16)

### Preuves

> « One of the problems with wilderness travel is that there isn't always enough time to make good headway whilst performing the other tasks necessary to sustain good health. If the travellers are well-provisioned, they will avoid too much hardship, but should they run out of vital resources, more time will have to be spent on ensuring the Characters benefit from basic amenities. » — DSLF 117 l.5

> « Here is a list of common shortfalls and the Travel Endeavours and Camp Endeavours that can mitigate them. If the party have food they do not need to undertake Hunt or Forage Endeavours to feed themselves, though it might not hurt to have fresh provisions to dig into rather than eat more precious rations. Page 181 of the **WFRP Core Rulebook** has rules for exposure to heat and cold, thirst, and starvation. » — DSLF 117 l.7

| The Party Lack | Consequence | DSLF 117 l.11 |
|---|---|---|
| Food | A member of the party must find food by making Hunt, Fish, or Forage Travel Endeavours, or a Trap Camp Endeavour, or start to suffer from Starvation | DSLF 117 l.12 |
| Cooked Food | A member of the party must make a Cook Camp Endeavour or Test to avoid contraction of Galloping Trots | DSLF 117 l.13 |
| Adequate Shelter | A member of the party must make a Make Camp Endeavour or suffer from Exposure to Heat or Cold or penalties to Tests made to Heal overnight | DSLF 117 l.14 |
| Water | A member of the party must find water by making Water Endeavours or start to suffer from Thirst | DSLF 117 l.15 |
| Rest and Recuperation | Party members with Fatigued Conditions or Wounds will need to find time to relax and heal by taking a Recuperate Endeavour. | DSLF 117 l.16 |

> « The shelter afforded by a good tent can make all the difference to a good night's sleep and have the party fit for the next day's travel. Having tents will mean Make Camp Endeavours become Average instead of Challenging. Making a shelter is not the only factor in making a good camp but having tents will help considerably. » — DSLF 111 l.33

> « Foraging and hunting may well supply enough raw ingredients, but if Characters do not want to have to test for contraction of the Galloping Trots a member of the party must make a Cook Endeavour whilst the food is still fresh. Most of the time however, an **Average (+20) Trade (Cook)**, or **Challenging (+0) Outdoor Survival** Test, is required to create a meal. A successful test should result in compliments to the chef at a level equal to the SL. It would certainly be rude not to! » — DSLF 119 l.7

> « In addition, one person-day of food is lost or spoiled for every level of failure. If food supplies are not low, it might be prudent to cook with a couple more person-days of food to account for any lost to poor cooking. If a Critical Failure was rolled then the GM can roll on the Cooking Critical Failure Table. » — DSLF 119 l.11

| D10 | Result | DSLF 119 l.15 |
|---|---|---|
| 1-3 | Disgusting: The food is barely edible. Anyone wanting to eat will need to make an Average (+20) Endurance Test or not be able to stomach it. | DSLF 119 l.16 |
| 4-5 | Spoiled: The food is completely spoiled and if the party are to eat, more needs to be found and prepared | DSLF 119 l.17 |
| 6-7 | Burned: All the food is completely spoiled, and if there are enemies anywhere in the vicinity, they should have a very good view of a billowing cloud of black smoke. | DSLF 119 l.18 |
| 8 | Food Poisoning: Everyone eating the food gets a number of Poisoned Conditions equal to the level of failure of the test. | DSLF 119 l.19 |
| 9 | The Bloody Flux: Make an Easy (+40) Endurance Test or contract the Bloody Flux (WFRP Core Rulebook, page 186) | DSLF 119 l.20 |
| 10 | Galloping Trots: Make an Average (+20) Endurance Test or contract the Galloping Trots (WFRP Core Rulebook, page 187) | DSLF 119 l.21 |

> « It can be useful to keep a detailed account of the entire expedition, either for a Character's own record or for others — an expedition's sponsors want to know where their money went. It could be a valuable resource to those who wish to follow in the party's footsteps and is often more useful than a map. Perhaps a publisher might even be interested in making it available to the wider public. This could turn into a Character's Magnum Opus. » — DSLF 119 l.25

> « A Character must possess the Read/Write Talent to undertake the Endeavour. The GM might feel that it is worth testing to see how good the journal is. Although it will have little bearing on the current expedition, it might be worth knowing how well the thing is written and whether it contains any inadvertent errors or ambiguities. This involves an **Average (+20) Art (Writing)** Test for a rip-roaring tale, or a **Language (Any)** Test for a more prosaic account. » — DSLF 119 l.27

> « The character should make a **Challenging (+0) Outdoor Survival** Test. Any success prepares the ground for a restful night's sleep. Usually, overnight Healing requires an **Average (+20) Endurance** Test. To reflect the difficult conditions of a makeshift camp this should be changed to Challenging. If the Make Camp Endeavour results in a Critical Success, however, this goes back to Average. A succesful Make Camp Endeavour also protects the Characters from Exposure to Heat or Cold if they are making camp in sweltering or chilly conditions. » — DSLF 119 l.33

> « On a failure the camp is flawed in some way and the sleep is not restful. Perhaps the ground is uncomfortable, the shelter leaks or collapses, or the location has a strangely ominous air. On a Fumble the GM can make up some crucial flaw in the camp which could result in more serious problems. Perhaps some equipment is lost or damaged. Maybe the camp was set up in a gully and in the middle of the night it is flooded. Even worse, they may have inadvertently made camp next to a popular hunting spot for large predators. Griffons, Hippogryphs, and Pegasi are occasionally encountered by travellers in the Hagercrybs and the Grey Mountains. » — DSLF 119 l.35

> « Most journeys will be hard going and physically draining after sustained periods. Sometimes it can be prudent to simply not travel for a day, taking advantage of an established camp and pleasant conditions. This can bolster morale and be an opportunity to get rid of any *Fatigued* Conditions. » — DSLF 119 l.39

> « This Endeavour is spoiled if any *Fatigued* Conditions are earned during the day, or if the party ends up exerting themselves significantly. Some party members may undertake other Camp Endeavours while others spend their time recuperating. » — DSLF 119 l.41

> « This involves setting traps around the camp area, usually for small mammals, but bird and fish traps are common enough. Trapping is too sedentary to be effective on the move of course, so Trap Endeavours must be performed during the camp. » — DSLF 119 l.45

> « This requires a **Challenging (+0) Set Trap** Test. With a bit of fortune, the trapper will find quarry in their traps come the morning, hopefully in time for breakfast. Each SL results enough food for a single person for a day. A Critical Success could result in double that. A Fumble may result in the bait, or cries of a captured animal, attracting a large predator. » — DSLF 119 l.47

> « Note that any food acquired through trapping will have to be cooked with a Cook Endeavour in order to avoid the risk of contracting the Galloping Trots. » — DSLF 119 l.49

> « This can be done as an extra Endeavour in addition to the Travel and the Camp ones, but if it is then the watcher will incur an extra *Fatigued* Condition during the watch. Watching for three hours or less allows the Character enough rest to remove their fatigue. If they have to watch for longer than that they will not get enough sleep to shake any fatigue they may have gained. If they do go on watch whilst suffering a *Fatigued* Condition, they will need to make an **Average (+20) Willpower** Test or fall asleep on duty. » — DSLF 119 l.55

---

## Voyage en pleine nature : les événements — DSLF 113

**Source :** DSLF 113 l.5-11, DSLF 113 l.17-27, DSLF 113 l.31-37, DSLF 113 l.41-47, DSLF 113 l.51-57

### Règle

#### Ce qui arrive › Y a-t-il un événement ?

**À chaque Étape, le MJ lance 1d10.** Sur 8 ou plus, il tire un événement sur la table du terrain. Il peut l'ignorer s'il gêne l'histoire. (DSLF 113 l.5, DSLF 113 l.7)

Une rencontre ne finit pas toujours en combat : on peut se cacher, parler ou s'allier. (DSLF 113 l.9, DSLF 113 l.11)

#### Ce qui arrive › Bois clairs, collines et plaines

| 1d10 | Événement |
|---|---|
| 1 | **Chemin barré.** Un lac, une rivière ou une gorge : un détour de deux Étapes, sauf si vous savez voler ou bâtir un passage |
| 2 | **Tertre.** Des pierres levées autour d'une butte. Un Test de Savoir (Histoire) ou (Local) (+40) y reconnaît une tombe |
| 3 | **Monolithe.** Une grande pierre seule, ou un cercle |
| 4 | **Ruine.** Les restes de vieux bâtiments |
| 5 | **Bête malade.** Une de vos bêtes, au hasard. Test de Soin aux animaux (−20), ou elle souffre comme d'une *Blessure Purulente*. Une seconde fois, elle meurt |
| 6 | **Objet usé.** Un objet d'un Personnage, au hasard. Test de Métier (Charpentier, Tanneur, Tailleur ou Forgeron) (−20). Raté, le métal prend le Défaut *Bâclé*, et le cuir, la toile ou le bois tombe en morceaux |
| 7 | **Autres voyageurs.** 4 à 6 colporteurs ou villageois, à aborder ou à éviter |
| 8 | **Source.** De l'eau pour tous, sans Test |
| 9 | **Animaux.** Six loups ou deux ours. Ils n'attaquent pas un groupe, mais suivent un traînard ou une bête seule |
| 10 | **Ennemis.** 4 à 6 Gobelins, Ungors ou hors-la-loi |

(DSLF 113 l.17-27)

#### Ce qui arrive › Montagnes

| 1d10 | Événement |
|---|---|
| 1–5 | Tire sur la table des bois clairs, collines et plaines |
| 6 | **Mal des montagnes.** Test de Résistance (+0), ou *Malaise* et *Nausée* jusqu'à la descente ou un Test réussi. Ni les Ogres, ni les Nains, ni les bêtes d'altitude |
| 7 | **Éboulis.** Un détour de deux Étapes, ou un Test d'Athlétisme (+0) chacun. Raté, une chute de 1d10 mètres. +2 DR aux bêtes à quatre pattes |
| 8 | **Blizzard.** Température glaciale, neige très forte, brouillard épais et vent très fort, jusqu'à la fin de l'Étape |
| 9 | **Antre d'un monstre.** Un griffon, sinon une manticore, un pégase ou une vouivre. Lance 1d10 plus bas |
| 10 | **Ennemis.** Des Orcs et des Gobelins, des hors-la-loi, ou deux Trolls de pierre |

(DSLF 113 l.31-37)

Le monstre est-il chez lui ? (DSLF 113 l.36)

| 1d10 | Le monstre |
|---|---|
| 1–3 | Il est là, *Territorial* : il attaque tant que vous êtes à moins de 50 mètres |
| 4–5 | Il meurt de faim : Force et Endurance baissées de 20, les autres Caractéristiques de 10, 3d10 Blessures de moins |
| 6–7 | Il est là et se bat à mort |
| 8–9 | Il est sorti : 3 % de chances par Round qu'il revienne |
| 10 | Il est sorti |

(DSLF 113 l.36)

**Son butin** : tire deux fois dans la colonne Butin des tombes. (DSLF 113 l.36)

#### Ce qui arrive › Forêt profonde

| 1d10 | Événement |
|---|---|
| 1–5 | Tire sur la table des bois clairs, collines et plaines |
| 6 | **Bosquet de plantes étrangleuses.** Un Test de Savoir (Herbes) (+40) ou de Survie en extérieur (+0) l'évite. Sinon, 3d10 mètres à traverser : Test d'Esquive (−20) à chaque Round, ou un coup de 5 Dégâts au hasard |
| 7 | **Herbes rares.** Un Test de Savoir (Herbes) (+40) les reconnaît |
| 8 | **Petits esprits malfaisants.** Personne ne dort bien : un État Exténué chacun, jusqu'à une Activité de repos réussie |
| 9 | **Araignées géantes.** 4 à 6 de *Taille (Petite)*, dont une de *Taille (Grande)*. Elles se battent à mort |
| 10 | **Ennemis.** Des Gobelins des forêts, des Ungors et des Gors, ou des hors-la-loi |

(DSLF 113 l.41-47)

#### Ce qui arrive › Marais

| 1d10 | Événement |
|---|---|
| 1–5 | Tire sur la table des bois clairs, collines et plaines |
| 6 | **Fièvre des marais.** Une morsure de sangsue : Test de Résistance (+0) |
| 7 | **Boue mouvante.** Un détour de deux Étapes, ou un Test étendu de Force (+0), 15 DR, pour chacun et chaque bête. Une Maladresse : tu suffoques, et recommences à zéro. Seul celui qui est sorti peut aider |
| 8 | **Air vicié.** Une poche de 2d10 mètres, décrite plus bas |
| 9 | **Antre d'un monstre.** Comme en montagne |
| 10 | **Ennemis.** Six Gobelins, deux Trolls des Rivières ou trois Fimirs |

(DSLF 113 l.51-57)

**Dans l'air vicié**, Test de Résistance Accessible (+20) à chaque Round, ou l'effet de l'alcool. (DSLF 113 l.55)

- **Qui s'évanouit** meurt en autant de Rounds que son Bonus d'Endurance, sauf si on le sort de là. Un point de Résilience l'en sort aussi. (DSLF 113 l.55)
- **Une fois dehors**, un Test de Résistance Accessible (+20) toutes les 5 minutes fait passer l'effet. (DSLF 113 l.55)

### Preuves

> « Overy time the Characters undertake a stage the GM should roll 1D10. If the result is an 8 or more something unexpected has occured. This is a similar system as the Travel Events described in the **WFRP Core Rulebook** (page 263), however events that occur in the wilderness are more likely to be inconveniencing and dangerous than those that occur on journeys on roads and rivers. » — DSLF 113 l.5

> « As with regular Travel Events it is up to the GM to decide on whether or not a Wilderness Travcl Event occurs. If the event generated would overcomplicate the plot or ruin the fun, it ought to be ignored. » — DSLF 113 l.7

> « The GM should also decide on the import of any result generated. Coming across a bandit camp may mean a fight to the death, but may just result in an uncomfortable stand off or even an alliance of convenience if the Characters possess goods or skills the Outlaws could make use of. » — DSLF 113 l.9

> « Encountering a threat such as a band of Goblins may mean little more than having to hide as a small warband makes its way past the Characters, or being involved in a protracted conflict with a large tribe who claim dominance over the locality. The Spiderclaw and Shadoweb Forest Goblin tribes are a persistent threat in the Reikwald. » — DSLF 113 l.11

| D10 | Result | DSLF 113 l.17 |
|---|---|---|
| 1 | Pathway Blocked. A lake, river, or gorge blocks the Characters' path. It is impossible to navigate around using mundane means, so unless the Characters possess some means to fly over and engineer their way across, they must find another route, adding a further two stages to their journey. | DSLF 113 l.18 |
| 2 | Barrow. The Characters pass by a series of eerie standing stones surrounding a small hill. Any Character passing an Easy (+40) Lore (History) or Lore (Local) Test will recognise this as a barrow. See the Ancient Tomb Table (page 121) for more information. | DSLF 113 l.19 |
| 3 | Monolith. The Characters notice a large single standing stone or ancient circle of menhirs. See the sidebar on Monoliths (page 120) for more information. | DSLF 113 l.20 |
| 4 | Ruin. The Characters notice the remains of old buildings as they pass by. See the sidebar on Ruins (page 119) for more information. | DSLF 113 l.21 |
| 5 | Ailing Animal. Randomly select one of the animals accompanying the party. This animal is ailing. If a member of the party passes a Hard (-20) Animal Care Test there is no effect. If not impose the penalties for a Festering Wound (WFRP page 187) to the animal. If this result is generated a second time for the same animal, it passes away. | DSLF 113 l.22 |
| 6 | Worn Out Item. A piece of equipment suffers wear and tear. Randomly determine a Character and one of their trappings. If a member of the party passes a Hard (-20) Trade (Carpenter, Leather Worker, Tailor, or Smith) Test there is no effect. If not, a metal item gains the Shoddy Flaw or an item of leather, canvas, or wood falls apart. | DSLF 113 l.23 |
| 7 | Fellow Travellers. The Characters spot a band of fellow travellers ahead of them. These travellers may be avoided or approached. The travellers are a group of 4–6 Pedlars or Villagers. Use the Victim Quirk Table on page 29 to help determine how they might behave. For the profiles of the travellers, use the Outlaw profile on page 103. | DSLF 113 l.24 |
| 8 | Spring. Clear, fresh water bubbles from the ground. The party may replenish their stocks of water as if they succeeded a Water Endeavour with no need to test. | DSLF 113 l.25 |
| 9 | Animals Encountered. A pack of 6 wolves or pair of bears forage not far from the Characters. They are unlikely to make an aggressive moves against a group, but may trail the party and attack a straggler or stray pack animal. | DSLF 113 l.26 |
| 10 | Enemies Encountered. A small group of 4–6 enemies crosses the Characters' path. In the hillsides, light woodlands, and temperate plains of the Reikland suitable enemies may be tribes of Goblins, herds of Ungors, or a band of Outlaws (see page 103). | DSLF 113 l.27 |

| D10 | Result | DSLF 113 l.31 |
|---|---|---|
| 1–5 | Wilderness Event. Roll on the Wilderness Travel Events Table 1 - Light Woodland, Hills and Temperate Plains. | DSLF 113 l.32 |
| 6 | Mountain Sickness. This sometimes afflicts those travelling at high altitudes before they can get used to the lack of oxygen in the air. Characters should make a Challenging (+0) Endurance Test or be subject to Mountain Sickness. ; Contraction: Upon failing Endurance Test ; Incubation: Immediate ; Duration: Ends as soon as exposure ends, or until a successful test ; Symptoms: Malaise, Nausea ; Ogres, Dwarfs, and animals that are used to life at high altitude do not need to test for Mountain Sickness. | DSLF 113 l.33 |
| 7 | Scree Slope. The Characters path is blocked by a steep slope of small loose stones. They can either cross or add two stages to the journey. If they cross each member must pass a Challenging (+0) Athletics Test. Those who fail suffer a fall of D10 yards. Quadrupeds, such as mounts and pack animals, benefit from +2 SL when taking this test. | DSLF 113 l.34 |
| 8 | Blizzard. The weather changes dramatically for the worse. Refer to the Weather Rules on page 114 and apply the following factors: Temperature: Bitter, Precipitation: Very Heavy, Visibility: Thick Fog, Wind: Very Strong. Once the stage is complete reroll the weather conditions as the blizzard abates. | DSLF 113 l.35 |
| 9 | Beast Lair. The Characters come across the lair of a monstrous beast. In the mountains of the Reikland this is likely to be a Griffon, but it may be a Manticore, Pegasus, or Wyvern. Roll 1 D10. 1–3: The beast is home and possesses the Territorial Trait, it will attack the Characters as long as they are within 50 yards of the lair. 4–5: The beast is starving, reduce Strength and Toughness by 20, all other Characteristics by 10, and Wounds by 3D10. 6–7: The beast is home and will fight Characters to the death. 8–9: TThe beast is absent, but in each round, there is a 3% chance that it will return. 10: The beast is absent. To determine whether there is anything of value in the lair roll twice on the loot column of the Ancient Tomb Table (page 121). | DSLF 113 l.36 |
| 10 | Enemies Encountered. A small group of enemies crosses the Characters' path. In the mountains of the Reikland suitable enemies may be tribes of Orcs and Goblins, a band of Outlaws, or a pair of Stone Trolls. | DSLF 113 l.37 |

| D10 | Result | DSLF 113 l.41 |
|---|---|---|
| 1–5 | Wilderness Event. Roll on the Wilderness Travel Events Table 1 - Light Woodland, Hills and Temperate Plains. | DSLF 113 l.42 |
| 6 | Bloodsedge Grove. The Characters wander into an area within which Bloodsedge bushes grow. These predatory plants grasp and strangle prey with their thorny branches. A Character can identify (and avoid) Bloodsedge by passing an Easy (+40) Lore (Herbs) or Challenging (+0) Outdoor Survival Test. If the GM has access to a copy of Lustria the rules for Grasping Creeper Vine could be used in place of Bloodsedge. Otherwise, the Characters must cross an area of 3D10 Yards, making a Hard (-20) Dodge Test every Round they spend in the area. Any time a Character fails the Test they take a Damage 5 Hit to a randomly determined location. | DSLF 113 l.43 |
| 7 | Herbs. The Characters cross a glade within which valuable herbs grow. These plants can be identified by passing an Easy (+40) Lore (Herbs) Test. The herbs may be Weirdroot or Moonflower from the WFRP Core Rulebook, or any of the herbs described in the Enemy in Shadows Companion. | DSLF 113 l.44 |
| 8 | Spites. This area of the forest is plagued by Spites. If the GM has access to Salzenmund: City of Salt and Silver they could use the rules presented there to represent the Spites. If not, each Character is unable to sleep soundly whilst in the area and must take a Fatigued Condition that lasts until they make a successful Recuperate Endeavour. | DSLF 113 l.45 |
| 9 | Spiders. The Characters come across the lair of 4–6 Giant Spiders. Most of these creatures will be Size (Small), but one will be Size: Large. The spiders will seek to attack and entangle the Characters and will fight to the death. | DSLF 113 l.46 |
| 10 | Enemies Encountered. A small group of enemies crosses the Characters' path. In the forests of the Reikland suitable enemies may be tribes of Forest Goblins, a herd of Beastmen consisting of Ungors and Gors, or a band of Outlaws. | DSLF 113 l.47 |

| D10 | Result | DSLF 113 l.51 |
|---|---|---|
| 1–5 | Wilderness Event. Roll on the Wilderness Travel Events Table 1 - Light Woodland, Hills and Temperate Plains. | DSLF 113 l.52 |
| 6 | Swamp Fever. This is transmitted by bites from creatures like bog leeches and sea slugs. The bites often go unnoticed, especially when the victim is wading through murky swamp water. The disease is characterised by a painful, raw, red patch around the bite and sudden bouts of fever. ; Contraction: A Challenging (+0) Endurance Test ; Incubation: 1d5 days ; Duration: 1d10 days ; Symptoms: Malaise, Fever, Flux (Moderate) | DSLF 113 l.53 |
| 7 | Quick Mud. The area of the swamp is particularly treacherous, with soft mud flats that threaten to engulf any travellers who stray into it. The Characters can either skirt the mudflats by adding two stages to their journey, or risk crossing them. To cross the mudflats each Character and accompanying animal must make an Extended Challenging (+0) Strength Test to a total of 15 SL. If any fumbles are generated in the test the Character in question must test for Suffocation (WFRP page 181) and start the process from the start to escape the mud flats. Characters may only assist their companions in these tests if they have already escaped the hazard. | DSLF 113 l.54 |
| 8 | Foul Air. The Characters wander into an area of suffocating gas. The gas pocket is 2d10 yards long and anyone crossing must make an Average (+20) Endurance Test each turn or suffer the effects. This is like becoming drunk, so refer to the rules for Consume Alcohol, WFRP page 121 (though it is the Endurance Test, rather than a Consume Alcohol Test, that must be passed to avoid impairment). If a Character passes out within the gas pocket they must be rescued or succumb to the gas and die in TB rounds. A point of Resilience may be spent in order to escape the gas pocket. Once free of the area an Average (+20) Endurance Test may be made every 5 minutes: the effects wear off once this test is passed. There is no hangover. | DSLF 113 l.55 |
| 9 | Beast Lair. The Characters come across the lair of a monstrous beast. | DSLF 113 l.56 |
| 10 | Enemies Encountered. A small group of enemies crosses the Characters' path. In the wetlands of the Reikland, suitable enemies may be a band of six Goblins, a pair of River Trolls, or a band of three Fimir. | DSLF 113 l.57 |

---

## Voyage en pleine nature : ruines, monolithes et tombes — DSLF 114

**Source :** DSLF 114 l.21-33, DSLF 114 l.48-52, DSLF 114 l.56-62, DSLF 114 l.66-76

### Règle

#### Ce qu'on découvre › Une ruine

| 2d10 | Dans la ruine |
|---|---|
| 2 | **Une sorcière.** Focalisation et Langue (Magick) à 35 + 4d10, 4 Sorts mineurs et 4 de Sorcellerie. Méfiante, pas forcément hostile |
| 3 | **Un ancien comptoir.** Test étendu de Perception (+0), 15 DR : 1d10 CO de pièces et de babioles |
| 4–5 | **Des colons.** Repliés sur eux-mêmes, froids mais polis |
| 6–7 | **2d10 Snotlings.** Ils se cachent le jour et volent la nuit. 5d10 pistoles dans leur trou |
| 8–14 | **Des gravats.** Rien de plus |
| 15–16 | **Un bâtiment solide.** +5 DR pour y monter le camp |
| 17–18 | **6 à 8 hors-la-loi.** Tire deux fois leur butin dans la table des tombes |
| 19 | **Trois Trolls.** Lance 1d10 plus bas |
| 20 | **La tour d'un sorcier.** Focalisation et Langue (Magick) à 35 + 4d10, 4 Sorts mineurs et 4 de son Domaine. Il a sans doute un service à demander, et parfois un secret |

(DSLF 114 l.21-33)

Les Trolls sont-ils chez eux ? (DSLF 114 l.29)

| 1d10 | Les Trolls |
|---|---|
| 1–3 | Ils attaquent, sauf si vous leur donnez à manger une créature de *Taille (Moyenne)* ou plus |
| 4–5 | Ils meurent de faim : Force et Endurance baissées de 20, les autres Caractéristiques de 10, 3d10 Blessures de moins |
| 6–7 | Ils sont là et se battent à mort |
| 8–9 | Ils sont sortis : 3 % de chances par Round qu'ils reviennent |
| 10 | Ils sont sortis |

(DSLF 114 l.29)

**Leur butin** : tire deux fois dans la colonne Butin des tombes. (DSLF 114 l.29)

#### Ce qu'on découvre › Un monolithe

| 1d10 | La pierre |
|---|---|
| 1–3 | **Une simple borne.** |
| 4–5 | **Une pierre des hardes.** Exposition Mineure à la Corruption. Le soir, 10 % de chances que viennent un chamane homme-bête et 1d10 Gors et Ungors |
| 6 | **Un cercle d'oghams.** |
| 7–8 | **Une pierre gardienne elfique.** Lance 1d10 pour son Vent |
| 9 | **Une tombe.** L'entrée est tout près |
| 10 | **Un totem orque.** Le soir, 10 % de chances que viennent 1d10 Orcs et Gobelins, qui attaquent |

(DSLF 114 l.56-62)

**À moins de 20 mètres**, +1 DR pour lancer un sort et pour focaliser : (DSLF 114 l.58, DSLF 114 l.59, DSLF 114 l.60)

| Pierre | Magie aidée |
|---|---|
| Pierre des hardes | Magie noire et Chaos |
| Cercle d'oghams | Vie et Magie naturelle |
| Pierre gardienne | Son Vent |

(DSLF 114 l.58-60)

**Vent de la pierre gardienne**, 1d10 : 1 Lumière, 2 Métal, 3 Vie, 4 Cieux, 5 Ombres, 6 Mort, 7 Feu, 8 Bête, 9 deux Vents à tirer, 10 trois Vents à tirer. (DSLF 114 l.60)

#### Ce qu'on découvre › Une tombe ancienne

**Une entrée, un couloir de 3 mètres, une salle de 10 mètres de côté.** Le butin et les occupants sont le plus souvent dans la salle. Lance 1d10 pour chaque table. (DSLF 114 l.48, DSLF 114 l.50, DSLF 114 l.66)

| 1d10 | Entrée |
|---|---|
| 1–2 | Ouverte |
| 3 | Enterrée : Test de Perception (−20) pour la trouver |
| 4 | Porte de chêne renforcé : 4 DR à crocheter, Endurance 50, 20 Blessures |
| 5 | Porte de chêne renforcé : 5 DR à crocheter, Endurance 50, 20 Blessures |
| 6 | Grille de fer : 4 DR à crocheter, Endurance 60, 25 Blessures |
| 7 | Grille de fer : 5 DR à crocheter, Endurance 60, 25 Blessures |
| 8–9 | Dalle : Test étendu de Force (−20), 10 DR. Une Maladresse donne un État Exténué |
| 10 | Lourde dalle : Test étendu de Force (−30), 15 DR. Une Maladresse donne un État Exténué |

(DSLF 114 l.66-76)

| 1d10 | Occupants |
|---|---|
| 1 | Personne |
| 2 | 1d10 Gobelins |
| 3 | Des bandits |
| 4 | Des pilleurs de tombes |
| 5 | Un nécromancien |
| 6–7 | Un Fantôme ou un Spectre |
| 8 | 1d10 Squelettes |
| 9 | 1d10 Squelettes et une Banshee |
| 10 | 1d10 Squelettes et un Spectre de cairn |

(DSLF 114 l.66-76)

| 1d10 | Butin |
|---|---|
| 1–2 | Rien |
| 3 | Des ornements d'or : 2 CO |
| 4 | Des ornements d'or : 1d10 CO |
| 5–6 | Des pièces anciennes : 2d10 CO |
| 7 | Des épées et une armure rouillées, sans vraie valeur |
| 8 | Un objet lourd, statue ou ornement : 3d10 CO, 4 Enc |
| 9 | 4 lances, 4 épées et 4 boucliers anciens, avec l'Atout *Raffiné* |
| 10 | Une arme magique, ou 1d10 potions |

(DSLF 114 l.66-76)

| 1d10 | Particularité |
|---|---|
| 1–2 | Aucune |
| 3 | **Oubliée de Morr.** Ses Morts-vivants ont *Régénération* |
| 4 | **Sarcophage.** Il contient tout ce qui a de la valeur |
| 5 | **Salle noyée.** Test étendu de Natation (−20), 15 DR, pour atteindre le butin |
| 6 | **Six Rats géants**, qui attaquent |
| 7 | **Froid glacial.** Un Test contre le froid dès l'entrée |
| 8 | **Chute de pierres.** Chacun fait un Test de Perception (+0). Le premier qui rate prend 1d10 Dégâts à la tête, moins ses PA et son Bonus d'Endurance |
| 9 | **Moisissure jaune.** Décrite plus bas |
| 10 | **Labyrinthe.** Test étendu d'Orientation (+0), 20 DR. Une Maladresse ramène à l'entrée |

(DSLF 114 l.66-76)

**La moisissure jaune** se repère par un Test de Savoir (Plantes) (+20) ou (Herbes) (+0), et s'évite par un Test de Discrétion (+20). (DSLF 114 l.75)

**Dérangée**, elle lâche un nuage de 5 mètres pour 1d10 Rounds. Chaque Round dedans coûte 1 Blessure et un Test de Résistance (+20). Raté, un État Aveuglé, et un de plus par DR d'échec. (DSLF 114 l.75)

### Preuves

| 2D10 | Features | DSLF 114 l.21 |
|---|---|---|
| 2 | Witch's Lair. A Witch is using the ruin as a hideout. Their abilities are left to the GM, but they should at least have the Channelling and Language (Magick) skills of 35+4d10, 4 Petty Spells, and 4 Spells from the Lore of Witchcraft. The Witch is not necessarily hostile towards the Characters, but will be cautious with them, and quick to defend themself if they are not dealt with diplomatically. | DSLF 114 l.22 |
| 3 | Ruined Trading Post. The ruin was once a trading post but hasn't been used for many centuries. If it is explored a Character who passes an Extended Challenging (+0) Perception Test to a total of 15 SL may fidn coins and trinkets to a total of 1D10 GC. | DSLF 114 l.23 |
| 4–5 | Frontier Outpost. The ruins have recently been settled by a band of people looking to make a new life for themselves or exploit a local resource. They may be small scale farmers or shepherds, wood cutters, a Strigany caravan, or simply subsisting on fish and young bog octopi. These folk are likely insular and may represent a community with radical religious beliefs or political ideas. They are more likely to deal with travellers with chilly formality than overt hostility. | DSLF 114 l.24 |
| 6–7 | Snotlings. The ruins are infested by a band of 2D10 Snotlings and the stench of their dung permeates the area. In daylight hours they are terrified of the Characters and hide from them rather than fight. At night, they become bolder and seek to creep into any nearby camp to steal food and shiny items. If they are confronted, they cannot be reasoned with and fight for their lives. If their den is discovered it comtains a selection of coins and trinkets worth 5D10 Silver Shillings. | DSLF 114 l.25 |
| 8–14 | Rubble. There is nothing of note here other than a few piles of scattered stones. | DSLF 114 l.26 |
| 15–16 | Sound Structure. Amongst the ruins is a sound building that affords the Characters the opportunity to rest for the night. If the Characters stay here any Make Camp Endeavour beneifts from +5 SL. | DSLF 114 l.27 |
| 17–18 | Bandit Camp. The ruins house a band of 6–8 Outlaws. To determine how much loot they have in their possession roll twice on the loot column of the Ancient Tomb Table (page 121). | DSLF 114 l.28 |
| 19 | Trolls. The ruins are inhabited by a trio of Trolls. They have smeared the stones of the ruin with blood and filth and piles of bones and bits of battered equipment lie all around. Roll 1 D10. 1–3: The Trolls are home and will fight the Characters unless provided with a creature of Size: Average or larger to eat. 4–5: The Trolls are starving, reduce Strength and Toughness by 20, all other Characteristics by 10, and Wounds by 3D10. 6–7: The Trolls are home and will fight Characters to the death. 8–9: The Trolls are absent, but each round there is a 3% chance that they will return. 10: The Trolls are absent. To determine whether there is anything of value in the ruin roll twice on the loot column of the Ancient Tomb Table (page 121). | DSLF 114 l.29 |
| 20 | Many wizards prefer secluded locations away from mundane folk and the trivia of their everyday lives. Here they can get on with diligent magical research unhindered by the powers that be, and even the authorities of their own college. Although this is a reasonable aspiration, there might be a more nefarious reason behind their chosen isolation. Some wizards choose isolation to quietly follow the Dark Gods, or research methods of weilding proscribed power. These often pose with the trappings of more legitimate schools to help keep them from the suspicion of those who do stumble upon their dwelling. If the Characters do suspect awizard of malpractice, then they may be better off keeping that to themselves. | DSLF 114 l.31 |

> « A typical ancient tomb consists of an entranceway, a narrow passageway 3 yards long, and a central chamber 10 yards square. » — DSLF 114 l.48

> « Any loot or inhabitants in the tomb are likely to be in the central chamber. Use the table on page 121 to generate the main features of the tomb. » — DSLF 114 l.50

> « When it comes to inhabitants, it is left up to the GM to decide what parts of the tomb they inhabit, and what their reaction to intruders is. Tomb Robbers, Necromancers, and even Ghosts need not be immediately hostile, but it is not likely that they will be friendly. » — DSLF 114 l.52

| D10 | Features | DSLF 114 l.56 |
|---|---|---|
| 1–3 | Simple Marker. Whilst the stone is impressive, it is really nothing more than an ancient boundary marker or ritual site. There is nothing peculiar about the stone. | DSLF 114 l.57 |
| 4–5 | Beastman Herdstone. The monolith is a profane artefact raised by Beastmen. Within 20 yards of the Herdstone spellcasters using the Lore of Dark Magic or any Chaos Lore benefit from +1 SL to Casting Tests and +1 SL Channelling Tests. During the evening there is a 10% chance that the stone attracts Beastmen visitors (a Beastman Shaman with D10 Gors and Ungors as followers) who howl and bray throughout the night and make profane offerings upon it. They will not take kindly to the Characters interfering with their holy site. The Herdstone is a source of Minor Exposure to Corruption. More detail about Herdstones can be found in Winds of Magic. | DSLF 114 l.58 |
| 6 | Ogham Circle. The monolith is part of an ancient circle created by followers of the Old Faith long before the coming of Sigmar. Within 20 yards of the circle, spellcasters using the Lore of Life or Lore of Hedgecraft benefit from +1 SL to Casting Tests and +1 SL Channelling Tests. More detail about Ogham Circles can be found in Winds of Magic. | DSLF 114 l.59 |
| 7–8 | Elven Waystone. The monolith is part of the network of stones set up by the Elves thousands of years ago to help channel excess magical energy to the centre of Ulthuan. Roll D10 to determine what form of magical energy is channelled by the stone. 1: Lore of Light, 2: Lore of Metal, 3: Lore of Life, 4: Lore of Heavens, 5: Lore of Shadows, 6: Lore of Death, 7: Lore of Fire, 8: Lore of Beasts, 9: Roll again to generate two Lores, 10: Roll again to generate three Lores. Within 20 yards of the Waystone spellcasters using the relevant Lore benefit from +1 SL to Casting Tests and +1 SL Channelling Tests. More detail about Waystones can be found in Winds of Magic. | DSLF 114 l.60 |
| 9 | Grave Marker. The stone marks the grave of an important individual from ancient times. A nearby entrance leads to an Ancient Tomb. See the Ancient Tomb Table (page 121) for more information. | DSLF 114 l.61 |
| 10 | Orc Totem. The monolith has been desecrated by Orcs or Goblins, decorated with crude carvings, and besmirched with dung. During the evening there is a 10% chance that the stone attracts a group of D10 Orcs and Goblins who come to celebrate their victories and praise their gods. If the GM has access to Tribes and Tribulations, they will be led by a Shaman. They will attack any Characters at the site. | DSLF 114 l.62 |

| D10 | Entrance | Inhabitants | Loot | Features | DSLF 114 l.66 |
|---|---|---|---|---|---|
| 1 | Open Doorway | None | None | None | DSLF 114 l.67 |
| 2 | Open Doorway | D10 Goblins | None | None | DSLF 114 l.68 |
| 3 | Doorway Buried ; Requires Hard (-20) Perception Test to locate. | Bandits | Golden Ornaments worth 2 GC. | Forsaken by Morr ; Any Undead creatures encountered in the tomb resist final death and possess the Regenerate Trait. | DSLF 114 l.69 |
| 4 | Reinforced Oak Door ; Pick Lock: 4 SL ; Toughness: 50 ; Wounds: 20 | Tomb Robbers | Golden Ornaments worth 1D10 GC. | Sarcophagus ; Anything of value in the tomb is contained in a sarcophagus. | DSLF 114 l.70 |
| 5 | Reinforced Oak Door ; Pick Lock: 5 SL ; Toughness: 50 ; Wounds: 20 | Necromancer | A horde of ancient coins worth 2D10 GC. | Submerged Chamber ; To acquire any available loot, a Character must pass an Extended Hard (-20) Swim Test to a total of 15 SL. | DSLF 114 l.71 |
| 6 | Wrought Iron Gate ; Pick Lock: 4 SL ; Toughness: 60 ; Wounds: 25 | Ghost or Spectre | A horde of ancient coins worth 2D10 GC. | Giant Rats ; A family of six Giant Rats make their home within the tomb and will attack any intruders. | DSLF 114 l.72 |
| 7 | Wrought Iron Gate ; Pick Lock: 5 SL ; Toughness: 60 ; Wounds: 25 | Ghost or Spectre | Rusted swords and armour of historical interest, but no real value. | Freezing Air ; The temperature in the tomb is unnaturally cold. Characters entering the tomb must immediately test for exposure to cold (WFRP page 181). | DSLF 114 l.73 |
| 8 | Stone Covering ; Requires Extended Hard (-20) Strength Test to a total of 10 SL to move. Fumbles during the Test result in a Fatigued Condition. | D10 Skeletons | A bulky item such as a marble statue or golden ornament, worth 3D10 GC, but with 4 Enc. | Rockfall Trap ; A trap has been set whereby rocks will fall on any Characters treading on a loose paving slab. Each member of the party must take a Challenging (+0) Perception Test. The first Character to fail is struck and takes 1d10 Damage to the Head modified by Armour Points and Toughness. | DSLF 114 l.74 |
| 9 | Stone Covering ; Requires Extended Hard (-20) Strength Test to a total of 10 SL to move. Fumbles during the Test result in a Fatigued Condition. | D10 Skeletons and a Banshee | A collection of weapons including 4 spears, 4 swords, and 4 shields. The items are of archaic design and well preserved, with the Fine Quality. | Yellow Mould ; A patch of Yellow Mould is spotted on an Easy (+20) Lore (Plants) or Challenging (+0) Lore (Herbs) Test. Characters can avoid triggering the mould on an Average (+20) Stealth Test. If triggered, it releases a cloud of spores 5 yards wide which lasts 1d10 Rounds. Characters in the area must pass an Average (+20) Endurance Test or gain 1 Blinded Condition, plus a further 1 Blinded Condition per –SL. Characters receive 1 Wound for every round spent in the cloud. | DSLF 114 l.75 |
| 10 | Heavy Stone Covering ; Requires Extended Very Hard (-30) Strength Test to a total of 15 SL to move. Fumbles during the Test result in a Fatigued Condition. | D10 Skeletons and a Cairn Wraith | Magical items, either a weapon (see Archives of the Empire Volume 2) or D10 potions (see Winds of Magic). | Labyrinthine Passageways ; To reach the main burial chamber the Characters must navigate a network of passages. Finding a way through requires an Extended Challenging (+0) Navigation Test to a total of 20 SL. Any fumbles result in the Characters returning to the entrance and having to start again. | DSLF 114 l.76 |

---

## Voyage souterrain — LSS 34 à 37

**Source :** LSS 34 l.5-9, LSS 34 l.13-17, LSS 35 l.7, LSS 35 l.13, LSS 35 l.17-21, LSS 35 l.27, LSS 35 l.35-37, LSS 35 l.45, LSS 35 l.55, LSS 35 l.65, LSS 35 l.75-79, LSS 36 l.7-9, LSS 36 l.15, LSS 36 l.21, LSS 36 l.27, LSS 36 l.31-33, LSS 36 l.39, LSS 37 l.5, LSS 37 l.13-22

### Règle

#### Le trajet › Dans l'ordre

1. **Le MJ compte les Étapes**, souvent une par jour : 20 km en 8 heures de marche. (LSS 34 l.7)
2. **Avant le départ**, l'un de vous fait un Test d'Orientation Intermédiaire (+0), avec +2 DR s'il a une bonne carte. Réussi, une Étape de moins, sans descendre sous une. (LSS 34 l.9)
3. **À chaque Étape**, le MJ tire l'état des tunnels. (LSS 35 l.7)
4. **Chacun fait une Activité.** Un Test raté te donne un État Exténué. Il reste en général jusqu'à la fin du trajet, ou jusqu'à un bon camp. (LSS 36 l.7, LSS 36 l.9)
5. **Le MJ lance 1d10.** Sur 8 ou plus, il tire une rencontre. (LSS 37 l.5)

**Si le trajet sort au grand jour**, passe aux règles du voyage en surface pour ces Étapes. (LSS 35 l.27)

#### Le trajet › Quelques routes

| Route | Étapes |
|---|---|
| Karak Azgaraz à Karak Norn | 12 |
| Karak Norn à Karak Hirn | 20 |
| Karaz-a-Karak à Barak Varr | 25 |
| Karak Kadrin à Karak Azul | 50 |
| La route de Kislev | 95 |

(LSS 34 l.13-17)

#### Le trajet › L'état des tunnels

**Lance 1d10 à chaque Étape**, selon l'endroit : (LSS 35 l.13)

| État | Ungdrin Ankor | Frontière naine | Terriers maudits |
|---|---|---|---|
| Surveillé | 1–2 | 1 | – |
| Entretenu | 3–4 | 2–3 | 1 |
| Désert | 5–6 | 4–5 | 2–4 |
| Croulant | 7–8 | 6–7 | 5–7 |
| Occupé | 9–10 | 8–10 | 8–10 |

(LSS 35 l.17-21)

- **Ungdrin Ankor** : la grande route souterraine des Montagnes du Bord du Monde, de Karak Kadrin à Karak Azul, et ses voies vers Barak Varr. (LSS 35 l.11)
- **Frontière naine** : les Voûtes, les Montagnes Grises, les Montagnes Noires, la Norsca. (LSS 35 l.11)
- **Terriers maudits** : là où les Nains n'ont plus rien, comme le sud des Montagnes du Bord du Monde. (LSS 35 l.11)

#### Le trajet › Ce que l'état change

- **Surveillé** : +10 pour monter le camp. Tu peux te reposer. Le MJ tire deux rencontres et vous choisissez. (LSS 35 l.35)
- **Entretenu** : tu peux te reposer. (LSS 35 l.45)
- **Désert** : +1 DR en Perception à l'oreille, −1 DR en Calme. (LSS 35 l.55)
- **Croulant** : chacun fait un Test d'Athlétisme Intermédiaire (+0). Raté, il choisit : un État Exténué, ou un jet d'effondrement. (LSS 35 l.65)
- **Occupé** : chacun fait un Test de Discrétion (Souterraine) Accessible (+20). Si l'un rate, on vous poursuit, avec une Distance de 2, et 1 de plus par Personnage qui a réussi. (LSS 35 l.75, LSS 35 l.77)

**S'il y a un combat**, l'état donne la lumière et la solidité : (LSS 35 l.23)

| État | Lumière | Solidité |
|---|---|---|
| Surveillé | Éclairé | À toute épreuve |
| Entretenu | Lueur lointaine | À toute épreuve |
| Désert | Noir complet | Usé |
| Croulant | Lueur lointaine | Fragile |
| Occupé | Lueur lointaine | Usé |

(LSS 35 l.39-41, LSS 35 l.47-49, LSS 35 l.57-59, LSS 35 l.67-69, LSS 35 l.81-83)

#### Activités sous terre › Trouver à boire

**Test de Survie en extérieur Intermédiaire (+0).** Réussi, de l'eau pour plusieurs compagnons, pendant 1 jour, et 1 de plus par DR. (LSS 36 l.15)

#### Activités sous terre › Monter la garde

**Test de Perception Intermédiaire (+0).** Réussi, personne n'est Surpris jusqu'à l'Étape suivante, et vous avez +20 contre le danger qui rôde. (LSS 36 l.21)

#### Activités sous terre › Installer le camp

**Test de Guérison ou de Survie en extérieur Intermédiaire (+0).** Réussi, tu retires un État Exténué, à toi ou à un allié, et un de plus par DR. Ou bien ton Test de Guérison soigne comme d'habitude. (LSS 36 l.27)

#### Activités sous terre › Cartographier la route

**Un Test à chaque Étape**, de Métier (Cartographe) Intermédiaire (+0) ou d'Art (Dessin) Complexe (−10). (LSS 36 l.31)

- **Une carte finie** : +20 au Test qui réduit les Étapes, dans un sens ou dans l'autre. (LSS 36 l.33)
- **La vendre** : 1 CO si elle est juste, 3 CO ou plus si tu prends le temps de l'embellir. (LSS 36 l.33)

#### Activités sous terre › Récupérer

**Seulement dans un tunnel Surveillé ou Entretenu, et sans État Exténué.** Tu guéris chaque jour ton Bonus d'Endurance en Blessures de plus. (LSS 36 l.39)

#### Rencontres › La table

| 2d10 | Rencontre |
|---|---|
| 2 | **Un mal oublié.** Malepierre ou démon enchaîné. Test de Résistance (+0) contre une exposition Modérée à la Corruption |
| 3–4 | **Passage bouché.** Dégagez-le : Test de Résistance (+0) chacun, ou un État Exténué. Ou bien un détour, une Étape de plus |
| 5–6 | **Un danger rôde.** Test d'Esquive (+0) chacun, ou 8 Dégâts à un endroit au hasard |
| 7–8 | **Marche pénible.** Test de Résistance ou de Survie en extérieur (+20) chacun, ou un État Exténué |
| 9–12 | **Désorientés.** L'un de vous réussit un Test d'Orientation ou de Signes secrets (Mineur) (+0), ou une Étape de plus |
| 13–14 | **Air ou eau empoisonnés.** Test de Résistance (−10) chacun, ou 1 Blessure, et 1 de plus par DR d'échec |
| 15–16 | **Un gouffre.** Test d'Escalade (+20). Raté, tu passes, mais un objet de valeur tombe au fond |
| 17–18 | **Un tunnel à explorer.** Une Étape de plus. L'un de vous réussit un Test de Savoir (Géologie) ou d'Orientation (+20), et vous trouvez du minerai, un riche à sauver ou vos ennemis |
| 19 | **De vieux morts.** Enterrez-les, ou un Test d'Évaluation (+20) trouve ce qui a de la valeur |
| 20 | **Un raccourci.** L'un de vous réussit un Test d'Orientation ou de Signes secrets (Mineur) (+20), et vous sautez l'Étape suivante |

(LSS 37 l.11-22)

### Preuves

> « A delve is an underground journey between two locations. When you embark on a delve, start by deciding your intended destination (or at least the direction of travel). The GM then breaks the journey into Stages. Each Stage has its own phase for generating Tunnel Conditions, Endeavours, and Encounters. » — LSS 34 l.5

> « The number of Stages is left up to the GM but can be based on a day's travel. It is assumed that this involves 8 hours spent on the move, with the rest of the time spent making camp, cooking, and resting. A party can cover about 13 miles during this time, though journeys through underground tunnels are not efficient ways to cover ground. » — LSS 34 l.7

> « The table provides suggested Stages for some known underground routes. At the start of a delve, one Character can make a **Challenging (+0) Navigation** Test, with a +2 SL bonus if they have a decent map. If they succeed, reduce the number of Stages by 1, to a minimum of 1. » — LSS 34 l.9

| Karak Azgaraz to Karak Norn | 12 | LSS 34 l.13 |
|---|---|---|
| Karak Norn to Karak Hirn | 20 | LSS 34 l.14 |
| Karaz-a-Karak to Barak Varr (via Mad Dog Pass) | 25 | LSS 34 l.15 |
| Karak Kadrin to Karak Azul (via Karaz-a Karak, Mad Dog Pass, and Karak Eight Peaks) | 50 | LSS 34 l.16 |
| The Kislev Run (Red Eye Foothills, to Zhufbar, to Karak Angazbar, to Karak Hirn, to Abasko Mountains) | 95 | LSS 34 l.17 |

> « At the start of each Stage, the GM determines Tunnel Conditions. This gives a general impression of what this part of the delve will be like, and what Characters can expect to encounter in the dark. Its effects are similar to those imposed by weather when undertaking overground travel. » — LSS 35 l.7

> « A delve can move through multiple of these habitats, so always check for the party's location at the start of each Stage. Then roll 1d10 to determine which condition applies until the next Stage. » — LSS 35 l.13

> « **Conditions Ungdrin Ankor Dwarfen Frontier Dread Warrens** Patrolled 1–2 1 – » — LSS 35 l.17

> « Maintained 3–4 2–3 1 Deserted 5–6 4–5 2–4 Crumbling 7–8 6–7 5–7 » — LSS 35 l.19

> « The rules for delves are based on the travel rules in the **Enemy in Shadows Companion** or **Deft Steps Light Fingers**. If a party undertakes a journey with a mix of overground and underground travel (such as crossing the Badlands to explore the Dragonback Mountains), these rules are perfectly compatible with one another. Use Tunnel Conditions/Delving Encounters for underground Stages, and Weather/regular Encounters for overground Stages. If you do not have access to the **Enemy in Shadows Companion** or **Deft Steps Light Fingers**, skip the Tunnel Conditions step for overground travel Stages, and improvise or adapt an appropriate Encounter for the circumstances. » — LSS 35 l.27

> « Characters delving in a *Patrolled* Stage gain +10 on Tests made as part of the *Make Camp* Endeavour and are eligible to select the *Recuperate* Endeavour. In addition, when rolling for Encounters at the end of this Stage, the GM rolls 2d10 and reads both Encounters. The players then choose which Encounter they would like to confront. » — LSS 35 l.35

> « The chance of encountering wandering patrols is left to the GM's discretion, but Characters can improve their odds of meeting sentinels with **Secret Signs (Miner)** or **Track** Tests or improve their odds of slipping unnoticed using the *Stealth (Underground)* Skill. » — LSS 35 l.37

> « The party's route shows signs of having received attention from other delvers in the past few years, with vulnerable caverns buttressed, and torch sconces installed (if now extinguished). The Characters are recommended to proceed with caution. It is even odds whether these furnishings were installed by Dwarfs, Goblins, or Skaven. Characters delving in a *Maintained* Stage are eligible to select the *Recuperate* Endeavour. » — LSS 35 l.45

> « Characters in a *Deserted* Stage are jumpy. They gain +1 SL on all Perception Tests based on hearing, and a −1 SL penalty to Cool Tests until they leave the Stage. » — LSS 35 l.55

> « One at a time, each Character makes a **Challenging (+0) Athletics** Test to carefully make their way through the *Crumbling* Stage. Each Character that fails must choose: either they gain a *Fatigued* Condition, or the tunnel's Instability Rating is increased by 2. Each time the Instability Rating increases, the GM makes an Instability roll as normal. See page 59 for details. » — LSS 35 l.65

> « Every Character makes an **Average (+20) Stealth (Underground)** Test to sneak through the *Occupied* Stage. If every Character succeeds, they avoid further attention from their enemies. » — LSS 35 l.75

> « If any Characters fail, the occupiers give chase. Resolve the action as a pursuit. The starting Distance is 2, +1 for every Character who succeeded on their Stealth (Underground) Test. » — LSS 35 l.77

> « There are far too many enemies in an *Occupied* Stage for a party to combat them alone and live. However, precise use of force in carefully planned engagements may help the party to bypass most of the threat. » — LSS 35 l.79

> « Whilst making their way through the dark, Characters have a chance to complete one Delving Endeavour each, in whatever order the players choose. The Endeavours below reflect actions that are most feasible whilst on the move and beneath the earth. Nonetheless, it can be exhausting to balance extra responsibilities with the physical exertion of a long journey. » — LSS 36 l.7

> « A Character who fails a Test as part of an Endeavour therefore gains a *Fatigued* Condition. Any *Fatigued* Conditions gained as part of a delve cannot usually be removed until the delve is complete, or a Character succeeds on the *Make Camp* Endeavour. » — LSS 36 l.9

> « Make a **Challenging (+0) Outdoor Survival** Test. If you succeed, you find enough water to prevent a number of companions from suffering from thirst for 1 + SL days. » — LSS 36 l.15

> « Make a **Challenging (+0) Perception** Test. If you succeed, no party member can be *Surprised* until the next Stage of the delve, and all Characters gain +20 on Tests to avoid the *Lurking Danger* Encounter (page 56). » — LSS 36 l.21

> « Make a **Challenging (+0) Heal** or **Outdoor Survival** Test. If you succeed, remove 1 *Fatigued* Condition from yourself or an ally, and additional *Fatigued* Conditions equal to the SL. Alternatively, a successful Heal Test provides the usual benefits of that Skill, per **WFRP**, page 123. » — LSS 36 l.27

> « Viable routes for underground travel are rarely consistent, so delvers place a high value on recent, accurate maps that can lead them to their destination. To create a map that imparts a bonus to those following it subsequently, a Character must make a **Challenging (+0) Trade (Cartographer)** or **Difficult (–10) Art (Drawing)** Test. The Test must be made at every Stage of the delve. » — LSS 36 l.31

> « A completed map gives a +20 bonus to Lore or Navigation Tests used to reduce Stages at the start of a delve (see page 52) for Characters travelling along the same route, or its reverse. The creator may also sell the map — by default, maps scrawled on a delve are worth 1 GC if accurate, but the creator can spend time further embellishing the map to raise its value to 3 GC or more. » — LSS 36 l.33

> « For each day that passes, you may heal extra Wounds equal to your Toughness Bonus, as though you were taking it easy (**WFRP**, page 181). You can only choose this Endeavour if the Tunnel Conditions for this Stage are *Patrolled* or *Maintained*. You cannot choose this Endeavour if you have the *Fatigued* Condition. » — LSS 36 l.39

> « Every time the Characters undertake a Stage, the GM should roll 1d10. On an 8+, something unexpected has occurred. » — LSS 37 l.5

| 2 | **Forgotten Evil:** By dreadful chance, the delvers encounter a bedrock of warpstone or a bound Daemon entombed in the abyss, and the malevolent force begins working its baleful magic upon the delvers. Each Character makes a **Challenging (+0) Endurance** Test to resist Moderate Exposure to Corruption (**WFRP**, page 182). Whether the Characters want to interact any further with their discovery is up to them. | LSS 37 l.13 |
|---|---|---|
| 3–4 | **Congestion:** Rockfall, flooding, or enemy barricades block the party’s progress. The Characters can labour to clear the obstacle, but each Character must make a **Challenging (+0) Endurance** Test to do so — any Characters that fail gain a *Fatigued* Condition. Alternatively, the Characters can double back and find another way round, which adds +1 Stage to the delve. | LSS 37 l.14 |
| 5–6 | **Lurking Danger:** Goblin archers, Skaven assassins, or slithering monsters stalk the party’s progress. Instead of attacking in force, they strike when the delvers let their guard down before melting into the shadows. Each Character makes a **Challenging (+0) Dodge** Test or suffers 8 Damage to a random Hit Location. If a Character succeeds on the *Keep Watch* Endeavour at this Stage, every Character gains +20 on this Test. | LSS 37 l.15 |
| 7–8 | **Rough March:** Tight fits, steep elevation, thin air, and oppressive heat make this part of the delve even tougher than usual. Each Character makes an **Average (+20) Endurance** or **Outdoor Survival** Test. Characters that fail gain a *Fatigued* Condition. | LSS 37 l.16 |
| 9–12 | **Turned Around:** It is hard to make one’s way in the dark, especially without landmarks to orient yourself, and when every tunnel looks the same. One Character can make a **Challenging (+0) Navigation** or **Secret Signs (Miner)** Test to keep track of their route — if they fail, the party adds +1 Stage to the delve. | LSS 37 l.17 |
| 13–14 | **Poisoned Earth:** The Characters are breathing pockets of bad air, or drinking water that has been tainted by industrial run-off or Skaven pestilence. Each Character must make a **Difficult (−10) Endurance** Test or suffer 1 Wound, plus additional Wounds equal to the negative SL. | LSS 37 l.18 |
| 15–16 | **Yawning Pit:** A sheer drop into the abyss punctures the party’s route. The Characters can climb around or over the sinkhole with an **Average (+20) Climb** Test. Characters that fail just about make it to safety but drop a valuable trapping that comes loose and slips into the dark. Retrieving these trappings from the seemingly bottomless pit will be perilous. | LSS 37 l.19 |
| 17–18 | **Optional Detour:** The Characters discover a new tunnel just off their route, which shows signs of recent activity. Taking the detour adds an extra Stage to their delve, and requires one Character to make an **Average (+20) Lore (Geology)** or **Navigation** Test. If they succeed, they discover something of value — rare mineral deposits, a rich NPC to rescue, or an opportunity to spy on (or ambush) their enemies. | LSS 37 l.20 |
| 19 | **Archaeological Remains:** The Characters discover the bodies of fallen warriors. They may be ancients interred long ago, or a more recent party of delvers that perished in the dark. Depending on their sentimentality, the Characters could bury the dead properly or make an **Average (+20) Evaluate** Test to identify valuables for looting. Of course, in the Old World, the dead do not always rest easy… | LSS 37 l.21 |
| 20 | **Shortcut:** An unexpected side tunnel, recently opened or excavated, suggests a more direct way forward than planned. One Character can make an **Average (+20) Navigation** or **Secret Signs (Miner)** Test to take advantage of the shortcut — if they succeed, the party skips the next Stage of their delve. | LSS 37 l.22 |

---

## Véhicules à vapeur nains — DPG 21, 28 à 30

**Source :** DPG 21 l.31-33, DPG 28 l.19-25, DPG 28 l.29-33, DPG 28 l.49, DPG 28 l.55, DPG 28 l.61-63, DPG 29 l.21, DPG 29 l.29-36, DPG 29 l.40, DPG 29 l.52-60, DPG 29 l.66, DPG 30 l.37, DPG 30 l.41-49, DPG 30 l.53-55, DPG 30 l.65, DPG 30 l.75, DPG 30 l.85, DPG 30 l.93-95, DPG 30 l.103-105, DPG 30 l.113-121

### Règle

#### Conduire une machine › Lire les tables

- **CO** : le prix. **Éq.**, l'équipage : combien de gens formés il faut pour bien la conduire. (DPG 28 l.19)
- **Charge** : l'Encombrement qu'elle porte sans peine. −1 aux Tests de conduite par tranche de 10 % en trop. (DPG 28 l.19)
- **E**, l'Endurance, et **B**, les Blessures. (DPG 28 l.19)
- **Mvt** : son Mouvement en combat. En voyage, c'est sa vitesse en milles par heure, 1,6 km chacun. (DPG 28 l.19)

#### Conduire une machine › Quand faire un Test

**Rarement en voyage.** Seulement pour aller plus vite, passer un terrain difficile, tenter une manœuvre ou poursuivre quelqu'un. (DPG 28 l.19, DPG 28 l.21)

| Machine | Compétence |
|---|---|
| Sur terre | Conduite d'attelage |
| Dans le ciel | Voile (Engins volants), et il faut au moins une Augmentation |
| Sur l'eau | Voile, une Spécialisation par bateau. Une seule suffit pour lancer les autres comme des Compétences de base |

(DPG 28 l.23, DPG 21 l.33, DPG 30 l.37)

**Voile (Engins volants)** ne te donne pas les autres Voile. (DPG 21 l.33)

#### Conduire une machine › Dégâts et réparations

- **Une machine encaisse comme un Personnage** : son Bonus d'Endurance réduit les Dégâts, et à 0 Blessure elle est détruite. (DPG 28 l.23)
- **La toucher** : elle est Énorme ou Monstrueuse, avec le bonus qui va avec. Au corps à corps, le conducteur se défend avec sa Compétence. (DPG 28 l.23)
- **À l'arrêt, ou si l'attaquant est à bord** : pas de défense, elle compte pour −10 DR. (DPG 28 l.23)
- **Sur un Critique ou une attaque visée**, le MJ invente l'effet, selon ce qui est touché. (DPG 28 l.23)
- **Réparer sur place** : Test de Métier (Ingénieur) Complexe (−10), avec les outils. Rends 1d10 + DR Blessures, ou annule un Critique. La panne revient à la fin de l'aventure : il faut un atelier pour une vraie réparation. (DPG 28 l.25)

#### Sous terre › Foreuse et draisine

| Machine | CO | Éq. | Chg | Mvt | E | B |
|---|---|---|---|---|---|---|
| Foreuse | 200 | 4 | 120 | 3 | 50 | 50 |
| Sa mèche | 40 | – | – | – | 80 | 10 |
| Draisine de mine | 150 | 1 | 200 | 6 | 55 | 60 |

(DPG 28 l.31-33)

- **La foreuse avec sa mèche** perce le roc, avec un Mouvement de 1. Un Critique la bloque sur place, et sa chaudière surchauffe tant qu'on ne la dégage pas. (DPG 28 l.49)
- **La draisine roule sur des rails.** Un Critique la fait dérailler, jusqu'à ce qu'on la remette en place. (DPG 28 l.61)
- **Ajouter des wagons** : chacun donne +100 de charge, et −1 en Mouvement. (DPG 28 l.61)
- **En voyage sous terre**, sur une Étape où passent des rails : Test de Conduite d'attelage Intermédiaire (+0) pour échapper à la rencontre. (DPG 28 l.63)

#### Dans le ciel › Les engins

| Engin | CO | Éq. | Chg | Mvt | E | B |
|---|---|---|---|---|---|---|
| Gyrocoptère | 250 | 1 | 10 | 20 | 40 | 10 |
| Gyrobombardier | 350 | 1 | 20 | 15 | 45 | 10 |
| Ballon de guerre | 800 | 2 | 60 | 4 | 45 | 15 |
| Petit dirigeable | 1 000 | 2 | 60 | 6 | 35 | 15 |
| Dirigeable moyen | 2 000 | 3 | 120 | 6 | 40 | 20 |
| Grand dirigeable | 5 000 | 10 | 180 | 6 | 50 | 30 |

(DPG 29 l.31-36)

**Pour décoller et pour atterrir** : Test de Voile (Engins volants) Accessible (+20), à chaque fois. Raté, vous êtes en retard, ou vous abîmez l'engin, ses occupants ou le terrain. (DPG 29 l.21)

**Un Critique** fait perdre de l'altitude d'un coup, jusqu'au crash s'il y a du relief. (DPG 29 l.21)

#### Dans le ciel › Gyrocoptères

- **Charbon** : pour 8 heures, ou 4 en se servant beaucoup du canon à vapeur. (DPG 29 l.52)
- **Il décolle droit et tient en l'air sur place.** En combat, décoller ou atterrir prend un Mouvement. (DPG 29 l.54, DPG 29 l.58)
- **Pointe de vitesse** : Test de Voile (Engins volants) Intermédiaire (+0), pour aller jusqu'à 5 fois son Mouvement. Raté, il accélère moins ou perd de l'altitude. (DPG 29 l.58)
- **Armes** : un canon à vapeur ou un canon à soufre, et quelques bombes aériennes. Sans arme, son Mouvement passe à 25. (DPG 29 l.54)
- **Gyrobombardier** : une crépiteuse et des bombes Brise-rancune. Sans ses bombes, sa charge passe à 60. (DPG 29 l.56)

| Variante | Ce qui change |
|---|---|
| Rapide | Ni arme ni bombes. 25 % plus vite, 5 en Endurance |
| « Mule » | 300 de charge, 250 si elle est armée. 25 % plus lente |

(DPG 29 l.58, DPG 29 l.60)

#### Dans le ciel › Ballons et dirigeables

- **Ballon de guerre** : du charbon pour une semaine. Peint aux couleurs du ciel, il donne −20 à la Perception pour le repérer. Il monte plus haut qu'un gyrocoptère. Il porte des bombes aériennes. (DPG 29 l.66)
- **Petit dirigeable** : souvent deux canons Briseurs à l'avant. (DPG 29 l.40)
- **Dirigeable moyen** : fait pour le transport, parfois avec des bombes aériennes. (DPG 29 l.40)
- **Grand dirigeable** : porte une troupe entière, avec des canons orgues sur les flancs. (DPG 29 l.40)

#### Sur l'eau › Les bateaux

| Bateau | Prix | Éq. | Charge | Mvt |
|---|---|---|---|---|
| Drakkar | 250 CO | 32 | 100 | 4 |
| Barge à vapeur | 500 CO | 4 | 600 | 3 |
| Canonnière | 750 CO | 8 | 80 | 4 |
| Monitor | 1 000 CO | 20 | 150 | 6 |
| Cuirassé | 2 000 CO | 75 | 500 | 6 |
| Dreadnought | 5 000 CO | 120 | 1 500 | 6 |
| Submersible Nautilus | 2 500 CO | 20 | 150 | 4 |

(DPG 30 l.43-49)

| Bateau | End. | Bless. | Mètres | Dispo. |
|---|---|---|---|---|
| Drakkar | 50 | 60 | 25 | Rare |
| Barge à vapeur | 55 | 90 | 30 | Rare |
| Canonnière | 60 | 120 | 25 | Rare |
| Monitor | 65 | 150 | 35 | Exotique |
| Cuirassé | 70 | 200 | 50 | Exotique |
| Dreadnought | 80 | 300 | 70 | Exotique |
| Nautilus | 60 | 120 | 40 | Exotique |

(DPG 30 l.43-49)

- **Tous marchent à la vapeur**, sauf le drakkar, à voile et à rames. Avec 8 rameurs ou plus, son Mouvement passe à 6. (DPG 30 l.43, DPG 30 l.55)
- **Un Critique** peut gêner la Voile, infliger 9 Dégâts d'éclats de bois à ceux qui sont à bord, ou ouvrir une voie d'eau. (DPG 30 l.37)

#### Sur l'eau › Armes et armure

| Bateau | Armes | PA |
|---|---|---|
| Drakkar | 1 Briseur | – |
| Barge à vapeur | Aucune | – |
| Canonnière | Éperon, et 2 tourelles à couleuvrine ou canon à salves | 2, éperon 5 |
| Monitor | Éperon, 1 tourelle à 2 Briseurs, et jusqu'à 5 Briseurs par bord | 2 |
| Cuirassé | 2 tourelles, chacune à 2 Tempêtes avec 1 Briseur derrière, et 4 Briseurs par bord | 2 |
| Dreadnought | 4 tourelles à 2 Tonnerres, 2 à 1 Tempête, et 5 Briseurs par bord | 2 |
| Nautilus | 2 tourelles à 1 Briseur, et 2 tubes à torpille | – |

(DPG 30 l.53, DPG 30 l.65, DPG 30 l.75, DPG 30 l.85, DPG 30 l.95, DPG 30 l.103, DPG 30 l.113)

- **Canonnière** : la tourelle avant couvre 180° et protège ses servants des tirs à −30. L'arrière couvre 360° et les protège à −20. (DPG 30 l.65)
- **Monitor** : un canon à flammes remplace souvent un Briseur, contre les navires en bois. (DPG 30 l.85)
- **Cuirassé et Dreadnought** : à l'abordage, l'équipage tire par de petits sabords, à la couleuvrine, au canon à salves ou à l'arbalète. (DPG 30 l.95, DPG 30 l.103)

#### Sur l'eau › Les torpilles

- **Quatre par Nautilus**, à tirer en surface ou sous l'eau. (DPG 30 l.151)
- **Une torpille** : portée 1 000 mètres, Dégâts +14, *Dévastatrice*, *Dangereuse*, Recharge 5. Elle vaut 500 CO, Exotique, et pèse 100. (DPG 30 l.157)
- **Tirer** : Projectiles (Ingénierie) (+0). Un échec la fait manquer. Un échec sur un double, c'est un incident : (DPG 30 l.159)

| 1d100 | Incident |
|---|---|
| 01–45 | Le moteur cale. Tu peux réessayer dans 1d3 Rounds |
| 46–85 | Elle n'explose pas |
| 86–00 | Elle se coince dans le tube, amorcée. L'équipage a 2d3 Rounds pour l'éjecter ou arrêter sa minuterie |

(DPG 30 l.165-167)

#### Sur l'eau › Plonger avec le Nautilus

- **Jusqu'à 30 mètres, pendant une heure.** (DPG 30 l.115)
- **Sous l'eau** : Mouvement 2, plus de Briseurs, mais les torpilles tirent. Il ne craint que ce qui attaque sous l'eau ou le force à remonter. (DPG 30 l.115)
- **Après une heure**, l'équipage commence à étouffer. Il faut trois heures en surface avant de replonger. (DPG 30 l.117)
- **Plus bas que 30 mètres** : toutes les 10 minutes environ, le Nautilus fait un Test d'Endurance Intermédiaire (+0), plus dur s'il est très profond. Raté, il perd 30 Blessures. (DPG 30 l.119)
- **Un équipage formé** peut sentir la limite et remonter à temps, par des Tests de Voile (Nautilus) et de Métier (Ingénieur). (DPG 30 l.119)

### Preuves

> « The Skycraft Specialisation is used to fly gyrocopters, airships, war balloons and other flying machines. Like the normal Sail Skill, it is not just used for piloting the vehicle, but for other activities related to the routine operation of the vehicle, like tying knots, or refuelling under fire. Tests of Sail (Skycraft) are only necessary when pushing a machine beyond its usual capabilities, but the experimental nature of skycraft could mean that Tests are necessary more often than for tried-and-true naval designs. Take-off and landing always require an **Average (+20)** Test, with failed Tests delaying departure, or inflicting damage on the vehicle, its occupants, or the landing zone. » — DPG 21 l.31

> « Unlike other Sail Specialisations, the procedures for operating a skycraft are sufficiently exotic that you cannot operate a skycraft unless you have Advances in the Sail (Skycraft) Specialisation. Furthermore, if a Character's only Sail Specialisation is in Skycraft, they do not treat other Sail Specialisations as a Basic Skill. » — DPG 21 l.33

> « The steamcraft, skycraft, and watercraft in this chapter all use the same vehicle profile. Vehicle Crew indicates the number of trained individuals required to operate the vehicle effectively. Encumbrance measures the weight and bulk of the vehicle itself. Carry Capacity states how many Encumbrance points of cargo the vehicle can easily hold (all vehicle handling Tests suffer a –1 penalty for each 10% by which this capacity is exceeded). Movement details how many yards-per-Turn it moves in combat, and miles-per-hour for long distance travel. Testing Drive, Row, or Sail is usually unnecessary when travelling. » — DPG 28 l.19

> « Operators may be required to Test when moving at accelerated speeds, negotiating difficult terrain, attempting an unusual manoeuvre, or engaging in a dangerous pursuit. » — DPG 28 l.21

> « Vehicles suffer Damage in the same way as Characters. Their Toughness Bonus reduces the amount of Damage taken, and their Wounds indicate much Damage they can withstand before destruction. Attacks against vehicles usually gain a bonus due to the vehicle's Enormous or Monstrous Size, and in melee are opposed by the driver's Drive, Row, or Sail Skill (as appropriate). If a melee attack is made against a stationary vehicle, or a vehicle the attacker is on board, the defender does not roll and counts as scoring –10 SL. The effects of Criticals, or called shots, should be improvised according to the vehicle's specific components — you'll find suggestions throughout this chapter. » — DPG 28 l.23

> « Lasting repairs to a vehicle require specialist facilities and a team of professionals, but a Character with appropriate Trade Tools can implement temporary repairs. This is a **Difficult (−10) Trade (Engineering)** Test (or other relevant Trade Specialisation) to restore 1d10+SL Wounds to the vehicle, or undo the effects of a Critical. These problems return at the end of the adventure. » — DPG 28 l.25

| Vehicle | Cost | Crew | Vehicle Enc. | Carry Capacity | Availability | Motive Power | Move | Toughness | Wounds | Length (Yards) | DPG 28 l.29 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Earth Borer Cab | 200 GC | 4 | 60 | 120 | Exotic | Steam Engine | 3 | 50 | 50 | 8 | DPG 28 l.31 |
| Borer Drill Bit | 40 GC | - | 10 | - | Exotic | Steam Engine | - | 80 | 10 | 2 | DPG 28 l.32 |
| Mining Carriage | 150 GC | 1 | 75 | 200 | Exotic | Steam Engine | 6 | 55 | 60 | 10 | DPG 28 l.33 |

> « Earth Borers with a Drill Bit can carve a path directly through solid rock, though they reduce their Move to 1 whilst doing so. A Critical hit against an Earth Borer jams its drilling mechanism, immobilising its progress through the earth, and overloading its steam boiler if the jam is not cleared. » — DPG 28 l.49

> « The Mining Carriage has a driver, who works the gears and tiller to steer it and control the engine. It can carry up to 500 pounds of ore, or a half-dozen wounded Dawi. » — DPG 28 l.55

> « Mining Carriages move along pre-laid rail tracks. A Critical hit against a Mining Carriage derails it, immobilising the vehicle until it is lifted back onto the track. Additional mine carts can be connected to a mining carriage — each cart improves Carry Capacity by 100, but reduces Move by 1. » — DPG 28 l.61

> « If a party is lucky enough to travel along a Stage of a delve via Mining Carriage (which is only possible in a few well-travelled sections of the Underway), they may choose to make a **Challenging (+0) Drive** Test to ignore the effect of a Delving Encounter, by outpacing or circumnavigating the hazard. » — DPG 28 l.63

> « Dwarf Skycraft are piloted with the Sail (Skycraft) Skill (page 80). Unlike other vehicles, the experimental nature of skycraft dictates that the pilot must always take an **Average (+20) Sail (Skycraft)** Test during take-off and landing, with failed Tests delaying arrival/departure, or inflicting damage on the vehicle/its occupants/the landing zone. A Critical hit against a flying vehicle results in a sudden loss of altitude — startling and nauseating the crew at best, triggering a crash with nearby terrain at worst. » — DPG 29 l.21

| Vehicle | Cost | Crew | Vehicle Enc. | Carry Capacity | Availability | Motive Power | Move | Toughness | Wounds | Length (Yards) | DPG 29 l.29 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Gyrocopter | 250 GC | 1 | 40 | 10 | Exotic | Steam Engine | 20 | 40 | 10 | 5 | DPG 29 l.31 |
| Gyrobomber | 350 GC | 1 | 60 | 20 | Exotic | Steam Engine | 15 | 45 | 10 | 8 | DPG 29 l.32 |
| War Balloon | 800 GC | 2 | 100 | 60 | Exotic | Steam Engine, Wind | 4 | 45 | 15 | 15 | DPG 29 l.33 |
| Airship (Small) | 1000 GC | 2 | 120 | 60 | Exotic | Steam Engine, Wind | 6 | 35 | 15 | 15 | DPG 29 l.34 |
| Airship (Medium) | 2000 GC | 3 | 180 | 120 | Exotic | Steam Engine, Wind | 6 | 40 | 20 | 30 | DPG 29 l.35 |
| Airship (Large) | 5000 GC | 10 | 250 | 180 | Exotic | Steam Engine, Wind | 6 | 50 | 30 | 45 | DPG 29 l.36 |

> « Airships are miraculous creations, each one-of-a-kind, with their size, shape, and armament determined by the whims of the Engineer creators. The Skycraft table provides baseline profiles for Dwarf dirigibles of three different sizes. Small airships, such as those docked aboard a *Grudgebreaker*-class battleship, are often surprisingly well-armed for their size, packing a pair of prow-mounted Breaker Cannons. Medium airships, such as the *Sky Wolf* gifted to the city of Middenheim (see **Empire in Ruins**) are more commonly used for transportation, though racks of Aerial Bombs are not uncommon. The largest Airships, such as the *Spirit of Grungni* created by slayer-engineer Malakai Makaisson, can transport whole formations of Dwarf warriors, and are equipped with Organ Gun broadsides. » — DPG 29 l.40

> « The typical gyrocopter is an open frame of metal and wood with a seat for one pilot, who also operates the steam cannon. Fueled by a highly-efficient coal, a small steam engine powers the propellers used for lift and steering, and also generates steam for the cannon. Before takeoff, the engine is primed with enough coal to last eight hours, or four if repeated use is made of the steam cannon. » — DPG 29 l.52

> « Gyrocopters take-off vertically, and are capable of hovering in place. Most are equipped with a Steam Gun, but some variants replace this weapon with a Brimstone Gun, or strip out the weapon entirely (which increases its Move to 25). The craft's stabilisers are also fitted with a small payload of Aerial Bombs. » — DPG 29 l.54

> « Gyrobombers are heavier, double-rotored versions of the Gyrocopter, their increased size improving their capacity for munitions. Most are equipped with bouncing, multi-explosive Grudgebuster Bomb racks, and a lighter Clattergun in place of the Gyrocopter's main weapon. Occasionally, a Gryobomber may be stripped of its bomb racks, and used to deliver emergency relief supplies to besieged holds — this increases its Carry Capacity to 60. » — DPG 29 l.56

> « Though it is fuel-intensive, all Gyrocopters can achieve incredible bursts of speed in combat, moving up to 5 times their Move with a **Challenging (+0) Sail (Skycraft)** Test. Failed Tests may place unexpected pressure upon the vehicle's steam engine, resulting in reduced acceleration or loss of altitude. See the *Flight* Creature Trait (**WFRP Core Rulebook**) for more guidelines about flying combatants, though Gyrocopters cannot take-off and land in combat without expending a Move to do so. The success of the gyrocopter has spawned variations geared to a specific purpose. The 'fast' gyrocopter is a model built for speed. With no cannon or bombs and made of lighter material, it is 25% faster than the standard gyrocopter, but with a **Toughness** of only 5. Its primary use is for reconnaissance and carrying urgent messages between holds. » — DPG 29 l.58

> « A heavier, slower model is lovingly called 'Pack Mule' by its pilots and those to whom it brings needed supplies. Larger than standard, usually unarmed, and with a more powerful steam engine, the undercarriage is fitted with a hook that lets the craft lift a pallet or crate slung by ropes. It can carry up to 300 Enc of packed goods, 250 if armed, but flies 25% slower than the standard gyrocopter. » — DPG 29 l.60

> « The War Balloon is simply a gondola of wicker and light metal suspended beneath a balloon by guy ropes that also form a net to hold the balloon's shape. When powered with an engine and propeller, it is capable of slow flight, even against all but the strongest winds, and carries coal for a week's travel. This enables the War Balloon to go on scouting missions far beyond the edges of the World's Edge Mountains through a judicious use of the winds and the steam engine. War Balloons are primarily used for surveillance and reconnaissance, and are painted in neutral colours that blend into the sky, imposing a –20 modifier on enemy Perception Tests to spot them. Their maximum altitude is much higher than a Gyrocopter, and they can be tethered in mid-air when the weather is agreeable. Despite their name, War Balloons are rarely heavily armed, but may carry a complement of Aerial Bombs, along with Handguns and Crossbows for the crew. » — DPG 29 l.66

> « Dwarf Watercraft are piloted with the Sail Skill. Each Watercraft has its own Specialisation, but a Character with Advances in any Sail Specialisation treats all other Sail Specialisations as Basic Skills. Critical hits against boats might inflict penalties to Sail Tests, deal 9 Damage to occupants due to flying splinters, or even cause the boat to take on water. » — DPG 30 l.37

| Vehicle | Cost | Crew | Vehicle Enc. | Carry Capacity | Availability | Motive Power | Move | Toughness | Wounds | Length (Yards) | DPG 30 l.41 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Longship | 250 GC | 32 | 150 | 100 | Rare | Sail, Oars | 4 | 50 | 60 | 25 | DPG 30 l.43 |
| Steam Barge | 500 GC | 4 | 200 | 600 | Rare | Steam Engine | 3 | 55 | 90 | 30 | DPG 30 l.44 |
| Gunboat | 750 GC | 8 | 200 | 80 | Rare | Steam Engine | 4 | 60 | 120 | 25 | DPG 30 l.45 |
| Monitor | 1000 GC | 20 | 350 | 150 | Exotic | Steam Engine | 6 | 65 | 150 | 35 | DPG 30 l.46 |
| Ironclad | 2000 GC | 75 | 600 | 500 | Exotic | Steam Engine | 6 | 70 | 200 | 50 | DPG 30 l.47 |
| Dreadnought | 5000 GC | 120 | 1000 | 1500 | Exotic | Steam Engine | 6 | 80 | 300 | 70 | DPG 30 l.48 |
| Nautilus Submersible | 2500 GC | 20 | 450 | 150 | Exotic | Steam Engine | 4 | 60 | 120 | 40 | DPG 30 l.49 |

> « Longships remain the favoured watercraft of the Norse Dwarfs, their shallow draft helping to navigate the rivers of Norsca as well as its coast. Though their initial design was not unlike the ships of their Norscan neighbours, new Longships integrate technology traded with the World's Edge Dwarfs, replacing its Bolt Thrower with a Breaker Cannon, reinforcing gunwhales with steel, and installing a 'grubark' gearing system that allows a small group of Dwarfs to power whole banks of oars by themselves. » — DPG 30 l.53

> « Dwarf Longships increase their Move to 6 when at least 8 crew are working the oars. » — DPG 30 l.55

> « Gunboats mount a ram on the prow, which provides 5 Armour Points, and can be used to effectively neutralise boats of similar size by smashing into them. All other parts of the Gunboat have 2 Armour Points of protection. Each Gunboat mounts two turrets, which can be a Swivel Gun or Volley Gun. The forward gun rests in a 'gun pit' with a 180 degree firing arc, which provides hard cover to the crew (a –30 hit modifier on ranged attacks). The rear gun is on a raised platform with a 360 firing arc, providing medium cover (a –20 modifier on ranged attacks). » — DPG 30 l.65

> « Unarmoured, slow, and with only personal weapons for the crew, the steam barge is not made for combat. Instead, travelling in convoys of up to five barges, it relies on the protection of the escorting gunboats during the day and the fortified inns at night. » — DPG 30 l.75

> « Their low freeboard limits their seaworthiness, however, as rough weather can swamp them. Monitors thus mainly serve a coastal defence role. To project power further out to sea, Barak Varr developed the Ironclad. Monitors are fitted with a ram, a turret, and 2 Armour Points of protection (as Gunboats). The turret usually mounts two Breaker Cannons, but replacing one with a Flame Cannon is a popular choice for use against wooden ships. Beyond the turret guns, Monitors are armed with up to five Breaker cannons on each side, for a formidable broadside. » — DPG 30 l.85

> « Ironclads also have many small gun ports on each side for use during boarding actions, when the covering hatches are dropped and crew-dwarfs can sweep the enemy decks with swivel guns, volley guns, or even crossbows. » — DPG 30 l.93

> « Ironclads have 2 Armour Points of protection to all locations, with enclosed turrets to the fore and aft. Each mounts a battery of two Tempest Cannons, with a Breaker Cannon above and behind each turret. Casements provide space for a further four Breaker Cannons on each side. Ironclads also have many small gun ports on each side for use during boarding actions, when the covering hatches are dropped and crew can sweep the enemy decks with swivel guns, volley guns, or crossbows. » — DPG 30 l.95

> « Dreadnoughts have 2 Armour Points of protection to all locations. At the fore and aft, two turrets bear two Thunder Cannons each, for eight Thunder Cannons in total. Each pair of turrets is positioned so that one is above and behind the other. Towards the bridge, two higher, smaller turrets bear a Tempest Cannon each, and five Breaker Cannons on each side provide a broadside. Like Ironclads, Dreadnoughts have small ports used for anti-personnel fire against enemy ships. » — DPG 30 l.103

> « Alternate weapon configurations are common, to suit the preferences of the Engineer who crafted it, and the Admiral in command. For example, *Grudgebreaker*-class battleships mount only one turret of three Thunder Cannons, to make space for the launch pad of a small combat dirigible. » — DPG 30 l.105

> « Nautilus Submersibles are armed with two Breaker Cannon turrets (fore and aft), with two Nautilus Torpedoes ready to fire from a pair of tubes mounted in the bow. » — DPG 30 l.113

> « The Nautilus can safely dive to a depth of 30 yards, and stay there for up to one hour. Whilst underwater, it reduces its Move to 2, and cannot fire its Breaker Cannons. However, it may still fire its Nautilus Torpedoes, and is effectively immune to enemy fire — unless the enemy has a means to launch underwater attacks, or can force the submersible to resurface. » — DPG 30 l.115

> « After one hour, the effects of oxygen depletion and boiler fumes begin to suffocate the Nautilus' crew (**WFRP Core Rulebook**), unless the vessel resurfaces for at least three hours. Consequently, Nautilus captains prefer to travel on the surface, diving only when absolutely necessary. » — DPG 30 l.117

> « A Nautilus Submersible can push itself to greater depths of 30 yards, but doing so places extraordinary pressure upon the vessel's hull. The Nautilus makes a **Challenging (+0) Toughness** Test every 10 minutes or so it spends at lower depths, with increased difficulties for extreme depths. If the Test is failed, the vehicle suffers 30 Wounds from springing leaks and the buckling hull. A trained crew can make Sail (Nautilus) and Trade (Engineer) Tests to anticipate the submersible's limits, safely resurfacing before Toughness Tests become necessary. » — DPG 30 l.119

> « Submersibles normally have a crew complement of 20, but finding sufficient crew can sometimes be difficult. While the Dwarfs of Barak Varr can overcome the traditional Dawi aversion to not being on or under land, the idea of going under the water is too much for most. The assumption is that a Dwarf must be somewhat unhinged to actually want to do this. » — DPG 30 l.121

---

## Voyager en Sylvanie — SYL 09, 10, 11

**Source :** SYL 09 l.35-47, SYL 09 l.51-76, SYL 09 l.102-106, SYL 09 l.130-145, SYL 10 l.25-40, SYL 11 l.29-44

### Règle

#### Quand lancer › Combien de fois par jour

| Tu voyages | Événements |
|---|---|
| **À pied, sur la route** | 1 |
| **En coche ou à cheval** | 2 |
| **Sur un fleuve** | 1 |
| **En forêt ou en vallée** | 2 |
| **En marais** | 2 |

(SYL 09 l.51-55, SYL 09 l.130, SYL 10 l.25, SYL 11 l.29)

#### Événements › Sur la route

| 1d10 | Événement |
|---|---|
| 1 | Un loup égorgé, plein de vers |
| 2 | Une famille de marchands méfiants, arme à portée. Ils commercent et bavardent |
| 3 | Des Nains de Zhufbar, armés et tendus. Ils donnent des nouvelles |
| 4 | Une cabane en ruine : six squelettes de Gobelins autour d'un humain, et 2d10 pistoles dans la boue |
| 5 | Morrsleib paraît, le sol brille de malepierre. S'attarder ou en prendre : Test de Résistance Intermédiaire (+0), ou 1 point de Corruption |
| 6 | Un coche noir et six chevaliers. Dedans, un jeune noble arrogant |
| 7 | Un corps confié à la rivière. Un Test de Savoir (Sylvanie) : c'est pour qu'il ne revienne pas |
| 8 | Six pèlerins qui gardent leurs distances : des mutants en route pour Drakenhof |
| 9 | Un sanctuaire brisé. Un fidèle de Taal, d'Ulric ou de Sigmar qui prie perd 1 point de Péché |
| 10 | Des affamés qui mendient, peut-être en train de devenir goules |

(SYL 09 l.67-76)

#### Événements › Sur le fleuve

| 1d10 | Événement |
|---|---|
| 1 | Des marécages : lance plutôt sur la table des marais |
| 2 | La coque s'encrasse. −1 DR pour manœuvrer et −1 en Mouvement, jusqu'à un nettoyage au mouillage |
| 3 | Un obstacle. Test de manœuvre Complexe (−10) du pilote ; raté, 12 Dégâts plus les DR, et 20 % de chances de s'échouer |
| 4 | Échoué : 12 Dégâts à la coque. Pour repartir, un Test de Force réduit de l'Encombrement total du bateau. Bêtes et gens peuvent aider |
| 5 | Des caisses dans les roseaux : 1d10 d'Encombrement de marchandise ordinaire, à 1 CO par point |
| 6 | Une pieuvre des marais, ou 1 à 3 stirpikes ou trolls des rivières |
| 7 | Deux barges emmêlées, deux équipages qui croient à une embuscade |
| 8 | Quelqu'un suit depuis la rive. La nuit, il monte voler un petit objet |
| 9 | Un filet d'algues plein de cadavres : 4d10 CO à fouiller. Sur 1 avec 1d10, 1d10 zombies montent à bord |
| 10 | Une lueur sous l'eau. Qui s'approche fait un Test de Force Intermédiaire (+0) ; raté, il passe par-dessus bord, *Empêtré* autant que ses DR d'échec, et se noie. Force 45 en face |

(SYL 09 l.136-145)

#### Événements › En forêt et en vallée

| 1d10 | Événement |
|---|---|
| 1 | Un tertre fermé d'une pierre runique, une voix qui supplie. Dedans, un cadavre et un pendentif d'or |
| 2 | Un cercle de pierres levées, plein de magie |
| 3 | Des fortifications en ruine, bonnes pour camper une fois fouillées |
| 4 | Un camp de Striganis qui invitent pour la nuit. Leur nuire : 1 point de Corruption |
| 5 | Des formes suivent entre les arbres |
| 6 | Un homme fiévreux dans une cage. Mal surveillé, il mord : Test de Résistance Intermédiaire (+0), ou *Blessure Purulente* |
| 7 | Un enfant pleure, toujours plus loin. Peut-être un spectre ou une banshee |
| 8 | Des poupées de bois à vos visages, pendues à un arbre |
| 9 | Une source noire et puante |
| 10 | Un brouillard qui sépare le groupe, si personne n'agit tout de suite |

(SYL 10 l.31-40)

#### Événements › Dans les marais

| 1d10 | Événement |
|---|---|
| 1 | Un coffre oublié, qui sent la mort |
| 2 | Une armure sur un épouvantail : plastron et brassards, *Partielle* |
| 3 | Des fleurs jaunes tachées de rouge. En cueillir une : 1 Blessure |
| 4 | Une douzaine de squelettes dans la vase, immobiles |
| 5 | Des esprits prennent leur dîme. Test opposé de Perception contre un Escamotage de 50 ; raté, un petit objet disparaît |
| 6 | Un fantôme en grande armure, qui regarde et s'en va |
| 7 | Un tapis de tritons mutants. Test d'Esquive Intermédiaire (+0), ou 1 point de Corruption |
| 8 | Des yeux morts dans l'eau. Qui les croise : Test de Calme Intermédiaire (+0), ou Exposition Mineure à la Corruption |
| 9 | Une statue brisée. Un Test d'Orientation Intermédiaire (+0) montre la route d'un village |
| 10 | Un prêtre de Byorlak. Il indique la route et tient à une prière au sanctuaire |

(SYL 11 l.35-44)

#### Bateaux et auberges › Bateaux de Sylvanie

| Bateau | Prix | Équip. | Voile | Rames | Man. |
|---|---|---|---|---|---|
| **Barque à perche** | 4 CO | 2 | – | 3 (1) | – |
| **Barge à fond plat** | 335 CO | 4 | 3 (3) | 3 (4) | – |
| **Péniche strigani** | 825 CO | 4 | 4 (3) | 4 (4) | +2 DR |

(SYL 09 l.104-106)

- **Barque à perche** : taille 12, Endurance 30, 10 Blessures, porte 40. (SYL 09 l.104)
- **Barge à fond plat** : taille 25, Endurance 45, 75 Blessures, porte 400. (SYL 09 l.105)
- **Péniche strigani** : taille 30, Endurance 45, 90 Blessures, porte 500. Sa coque est lissée. (SYL 09 l.106)

#### Bateaux et auberges › Prix des auberges

| Article | Prix | Disponibilité |
|---|---|---|
| Pinte de bière | 5 sous | Commune |
| Tonnelet de bière | 5 pistoles | Commune |
| Repas | 1 pistole 6 sous | Commune |
| Rations, 1 jour | 3 pistoles 1 sou | Limitée |
| Chambre commune, la nuit | 15 sous | Commune |
| Chambre privée, la nuit | 1 pistole 10 sous | Limitée |
| Écurie, la nuit | 1 pistole 3 sous | Commune |
| Verre d'alcool | 6 sous | Commune |
| Bouteille d'alcool | 2 pistoles | Limitée |
| Verre de vin | 6 sous | Commune |
| Bouteille de vin | 1 pistole | Limitée |

(SYL 09 l.37-47)

### Preuves

| Item | Cost | Enc | Availability | SYL 09 l.35 |
|---|---|---|---|---|
| Ale, Pint | 5d | 0 | Common | SYL 09 l.37 |
| Ale, Keg | 5/– | 2 | Common | SYL 09 l.38 |
| Meal | 1/6 | 0 | Common | SYL 09 l.39 |
| Rations, 1 day | 3/1 | 0 | Scarce | SYL 09 l.40 |
| Room, common/night | 15d | – | Common | SYL 09 l.41 |
| Room, private/night | 1/10 | – | Scare | SYL 09 l.42 |
| Spirits, bottle | 2/– | 0 | Scarce | SYL 09 l.43 |
| Spirits, drink | 6d | 0 | Common | SYL 09 l.44 |
| Stables/night | 1/3 | – | Common | SYL 09 l.45 |
| Wine, bottle | 1/– | 0 | Scarce | SYL 09 l.46 |
| Wine, drink | 6d | – | Common | SYL 09 l.47 |

> « When the Characters are travelling by road, roll on the Sylvania » — SYL 09 l.51

> « Road Events Table for each day they are travelling on foot. If » — SYL 09 l.53

> « travelling by coach or horse, roll twice instead. » — SYL 09 l.55

> « The Characters arrive at The Crooked House coaching inn after a hard day's travel. Like many Sylvanian coaching inns, it is spread over two storeys with the lower storey beneath ground level. There is an unsettling feeling within — Characters with *Second Sight* can see a wisps of Shyish rising from the surfaces. The inn is half full of travellers and locals, all served by the Kruger family, headed by Ilsa and Siegfried. Despite the modest bustle, the atmosphere remains subdued, overshadowed by a rough-looking group occupying a corner. The locals know they are bandits but are unwilling to speak out against them for fear of violence. » — SYL 09 l.59

> « The locals believe the inn is haunted by the spirit of a traveller, an Altdorf cloth merchant, killed in a recent fight. Some guests have gone missing since the death, but the Krugers have managed to keep this quiet from the travellers so far. In truth, the inn is built upon a barrow, and the cellar leads down into the tomb where a restless Cairn Wraith rises at night to take its due from the living — the Krugers are generational stewards of this restless spirit. » — SYL 09 l.61

| D10 | Result | SYL 09 l.65 |
|---|---|---|
| 1 | **Carcass.** The maggot filled carcass of a wolf, its throat ripped out, lies on the side of the road. | SYL 09 l.67 |
| 2 | **Traders.** Hailing the Characters warily, a family of itinerant traders passes by on their wagon. Made of thick wood, there are symbols of protection hidden in the brightly painted panels, and bunches of wild garlic and daemonsroot hang from the side. They are willing to trade and talk but weapons are always near to hand. | SYL 09 l.68 |
| 3 | **Dwarfs Abroad.** A group of heavily armed dwarfs wearing the heraldry of the thanes of Zhufbar march towards the Characters, their hands on their weapons. They are tense and wary, but willing to share news of the road. | SYL 09 l.69 |
| 4 | **Ruins.** The ruins of a woodsman’s cottage stand by the side of the road. The doorway has been blocked by debris, although it is easily pushed aside. The bones of six goblins lie scattered around a human skeleton, and 2D10 silver shillings can be seen in the dirt. | SYL 09 l.70 |
| 5 | **Corrupted Land.** The afternoon sky suddenly turns dark, the ghost of Morrsleib appearing large, glaring balefully down. In its light, cracks of faint green can be seen running across the ground. The ground here is infused with warpstone. If a Character tries to obtain the warpstone or spends too long here, they must make a Challenging (+0) Endurance Test or gain 1 Corruption Point. | SYL 09 l.71 |
| 6 | **Coach.** A black coach, its windows covered with thick red velvet, escorted by six knights, thunders past. Its occupant is a young noble, arrogant and aggressive, his head full of tales of the vampire counts, or the pressing need to deny their existence. | SYL 09 l.72 |
| 7 | **Funeral.** A group of villagers, praying and holding religious icons, stand atop an old stone bridge crossing a fast-flowing river. Stopping their prayers, they lower a body, wrapped in linen, into the river where it is swept away. The villagers stand aside to let the Characters pass, staring at them. They do not move until the Characters are out of sight. Any Character who passes a Lore (Sylvania) Test knows this is a rite intended to send the spirit of the dead far away lest they rise again. | SYL 09 l.73 |
| 8 | **Pilgrims.** Six pilgrims clad in heavy robes and waving censors pass the Characters on the road, but stay as far away as they can. These travellers, afraid and naïve, are mutants heading to Drakenhof for a new life. | SYL 09 l.74 |
| 9 | **Shrine.** A roadside shrine, common outside of Sylvania, still stands by the side of the road. Its religious iconography has been smashed away, and the walls are cracked and broken. Even so, offerings have been left and those inside feel at peace — Characters pledged to Taal, Ulric, or Sigmar who stop and pray lose one Sin Point. | SYL 09 l.75 |
| 10 | **A Penny Sir.** A pack of starving locals emerge from the side of the road, begging for alms — their drawn appearances and bloodstained clothes could be a result of the various sores… or they could be beginning to devolve into ghouls. | SYL 09 l.76 |

| Boat | Cost | Crew | M (Sail) | M (Oar) | Man | Size | T | W | Carries | Traits | SYL 09 l.102 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Punt | 4 GC | 2 | - | 3 (1) | - | 12 | 30 | 10 | 40 | – | SYL 09 l.104 |
| Flat Bottomed Barge | 335 GC | 4 | 3 (3) | 3 (4) | - | 25 | 45 | 75 | 400 | – | SYL 09 l.105 |
| Strigani Narrowboat | 825 GC | 4 | 4 (3) | 4 (4) | +2 SL | 30 | 45 | 90 | 500 | Smoothing | SYL 09 l.106 |

> « When the Characters are travelling by river, roll on the Sylvania River Events Table once for each day they are travelling. » — SYL 09 l.130

| 1D10 | Result | SYL 09 l.134 |
|---|---|---|
| 1 | **Marshland.** The river widens across a wide flood plane and becomes choked with muddly shallows. Roll instead on the Sylvania Marshes and Fens Events Table (page 27). | SYL 09 l.136 |
| 2 | **Fouling.** Heavy clumps of river weed and other less pleasant river detritus have begun to accumulate on the hull. The boat suffers -1 SL to Boat Handling Tests, and -1 Movement Characteristic until it can be properly cleaned at a suitable mooring. | SYL 09 l.137 |
| 3 | **Collision.** A Character spots a sharp obstruction jutting out of the river channel. The pilot must pass an immediate Difficult (-10) Manoeuvre Test (a Row or Sail Test appropriate to the craft, modified by the boat’s Man rating). If failed, the boat suffers 12 + SL damage. In addition, there is a 20% chance of becoming Grounded (see below). | SYL 09 l.138 |
| 4 | **Grounded.** The boat comes to a shuddering halt, taking 12 Damage to the hull (modified by Toughness and Armour). The vessel needs to be dragged clear of the obstruction in order to be refloated. This requires a successful Strength Test with a penalty equal to the total Encumbrance of the boat and its cargo. Any number of characters and draft animals can assist. | SYL 09 l.139 |
| 5 | **Jetsam.** Some crates are spotted snared in reeds along the bank. If fished out they contain 1D10 Encumbrance of a common trade cargo (wool, timber, ore, or wine). These goods can be traded in a sufficiently large settlement at a value of 1 GC per Encumbrance. | SYL 09 l.140 |
| 6 | **River Monsters.** The vessel comes under attack from a bog octopus. Alternatively, use 1-3 Stirpike or River Trolls (see Imperial Zoo, pages 36 and 49). | SYL 09 l.141 |
| 7 | **Argy-Bargy.** Two barges have collided ahead and become entangled. Both crews are belligerent, paranoid, and convinced the other is setting them up for an ambush, which the arrival of the Characters appears to confirm. | SYL 09 l.142 |
| 8 | **Observer.** Someone — or something — is following the boat along the riverbank. Whoever is watching them is content to watch for now, but when the characters stop for the night, they clamber aboard and try to make off with some small item. | SYL 09 l.143 |
| 9 | **Ensnared.** The boat snags on a dense mesh of river weeds, which drags it to a sudden halt. As the tangled mass is pulled from the water, it reveals a grisly haul of decomposed body parts caught within the webbing. Freeing the vessel will take several minutes of cutting, though anyone with a strong stomach could use the time to sift through the remains and recover valuables worth 4d10 GC. Roll a d10 — on a result of 1, the dead do not lie still and 1d10 zombies begin to climb up through the mesh, hauling themselves aboard the vessel. | SYL 09 l.144 |
| 10 | **Lighting the Depths.** A Character’s attention is drawn to what looks like a light beneath the surface. If they attempt to investigate, spectral hands reach out and grab the unlucky individual. The Character must pass a Challenging (+0%) Strength Test or be pulled overboard, receive a number of Entangled Conditions equal to the number of SL of the failed Test, and begin drowning. The Character must use the Grapple rules to attempt to free themselves, and other Characters can only assist by jumping overboard themselves. All opposed Tests are made against an entity with a Strength Characteristic of 45. | SYL 09 l.145 |

> « When the Characters are travelling cross country roll twice on the Sylvania Forests and Valleys Events Table for each day they travel. » — SYL 10 l.25

| 1D10 | Result | SYL 10 l.29 |
|---|---|---|
| 1 | **Barrow.** The Characters pass a small hill with an entrance barred by a rune-carved stone. A whispering voice calls out from within, pleading for help. If the Characters move the stone blocking the entrance and explore the barrow, they discover a withered corpse bearing a glistening gold pendant, seemingly untouched by time. | SYL 10 l.31 |
| 2 | **Standing Stones.** The Characters notice an ancient circle of menhirs. Those who go near it can feel the crackle of magic on their fingertips, as if the land remembers the power within. | SYL 10 l.32 |
| 3 | **Ruin.** The Characters notice the remains of an old fortification. The ruin would provide a reasonably defensible camp, but must be properly searched to ensure it is secure. | SYL 10 l.33 |
| 4 | **Strigani Camp.** A number of brightly painted wagons are stopped in a circle around a roaring fire. Half a dozen armed but friendly Strigani invite the Characters to spend the night with them. The Strigani invoke Guest Rights, placing the Characters under their protection for the night. Should any Character abuse this protection to bring deliberate harm to the Strigani, they gain a Corruption Point. | SYL 10 l.34 |
| 5 | **Dark Wildlife.** The Characters see shapes moving through the trees, trailing the party. They might attack, they might merely watch, but their presence is always felt. | SYL 10 l.35 |
| 6 | **Victim?** A rusted iron gibbet hangs from a tall post, an emaciated man slumped within. He is feverish and incoherent, but if he can be kept safely restrained until the next settlement, someone recognises the individual and takes him in. Until then, however, if the Characters are lax with their security, he will attempt to bite an unwary victim. The recipient of such a bite must pass a Challenging (+0%) Endurance Test or contract a Festering Wound. | SYL 10 l.36 |
| 7 | **Lost in the Dark.** A child’s sobbing can be heard in the darkness of the forest, just beyond sight. Whenever the Characters draw near, the sound seems to go further into the forest. This may only waste the Characters’ time, or lead to an encounter with a spectre or banshee. | SYL 10 l.37 |
| 8 | **Cursed Effigies.** The Characters see a skeletal tree, hanging from which are wooden effigies in human shapes. Upon close inspection, the face of each resembles a party member contorted in pain. | SYL 10 l.38 |
| 9 | **Tainted Spring.** A thick black liquid oozes from the ground, smelling of rotting vegetable matter and something bitter and alcoholic. It portends nothing good. | SYL 10 l.39 |
| 10 | **Shapes in the Fog.** A thick mist descends, which deadens and misdirects sounds and reduces visibility to a few paces. Unless steps are immediately taken, the Characters become separated, following unknown shapes in the fog. | SYL 10 l.40 |

> « When the Characters are travelling through marshes and fens roll twice on the Sylvania Marshes and Fens Events Table for each day they travel. » — SYL 11 l.29

| 1D10 | Result | SYL 11 l.33 |
|---|---|---|
| 1 | **Lost Luggage.** Just off the beaten path and sunk into the swampy marsh is a chest — clearly a relic lost and forgotten after falling from a coach. It appears completely normal, though it reeks of death and decay. | SYL 11 l.35 |
| 2 | **Knight Error.** A knight appears to loom out of the fog, until the Characters get closer and realise that it is merely a rusted suit of armour propped up by a scarecrow. The armour consists of a Breastplate and Bracers (see Warhammer Fantasy Roleplay Core Rulebook), but with the pitting and rust they have the Partial Armour Quality. | SYL 11 l.36 |
| 3 | **Killer Flora.** All along the road are delightfully cheery looking yellow flowers. They look almost like a Talabecland daisy, aside from the red flecks on the petals. Picking one will cause a Wound as acid burns on the fingertips. | SYL 11 l.37 |
| 4 | **Those Who Came Before.** There is a crunch underfoot and one of the Characters spots a humerus. Propped up in the muck are a dozen skeletons, eerily appearing as if they are reaching out of the mire, but they remain still even as the party passes them by. | SYL 11 l.38 |
| 5 | **The Accursed Spirits.** Spites make the marshes their home and they take a tax when mortals cross into their realm. One Character must make an Opposed Awareness/Slight of Hand Test against an opponent with a Slight of Hand of 50. Upon a failure, they notice that one small item from their inventory has gone missing. | SYL 11 l.39 |
| 6 | **The Fallen Dead.** Hel Fenn alone harbours the souls of countless dead who put their lives on the line against the undead, and millions more are scattered across the marshes and fens of Sylvania. A ghostly shape in once grand armour emerges seemingly from the groundwater, regarding the Characters before slinking away. | SYL 11 l.40 |
| 7 | **Sylvanian Creatures.** Many creatures of the marshes have been morphed by the strange winds of magic that blow through the province. On the path before the party, a writhing mass of newt-like creatures carpets the ground. Characters must make a Challenging (+0) Dodge Test to navigate through without touching them. On a failure, a Character gains 1 Corruption Point. | SYL 11 l.41 |
| 8 | **They See.** For the last hour, the party has felt watched. Nobody is following them, nobody is even around for as far as they can see, and yet each Character feels the itch of eyes locked right on the back of their head. As they peer into the waters below them, a pair of dead human eyes stare back. Any character who catches this thing’s gaze must make a Challenging (+0) Cool Test or be exposed to Minor Corruption. | SYL 11 l.42 |
| 9 | **Time Claims All.** A broken stone statue emerges from the muck, marking some forgotten path or lost route. Characters can make a Challenging (+0) Navigation Test — on a success they discover the direction that leads to a nearby settlement. | SYL 11 l.43 |
| 10 | **Death Devotee.** A stranger dressed in black and with a noose hanging around their neck is paused in prayer at a junction where the path through the marsh meets the last of a cobbled pathway. If interrupted, they introduce themself as a Priest of Byorlak. They give directions to the nearest town or village and insist that the Characters make peace with the god of marshes at the shrine there. | SYL 11 l.44 |

---

## Piloter un dirigeable — EER 014

**Source :** EER 014 l.7-115

### Règle

#### Piloter › Tenir la barre

**Test de Voile** pour diriger le dirigeable. Sans la Compétence Savoir (Ingénierie), −3 DR. (EER 014 l.7)

**Trop chargé** : −1 DR par tranche de 10 % au-dessus de sa Contenance. (EER 014 l.37)

**Il vole d'habitude à 30 mètres du sol.** (EER 014 l.11)

#### Piloter › Le vent

**Au départ**, lance 1d10 pour la direction et 1d10 pour la force. Le vent change la vitesse : (EER 014 l.13)

| Force, 1d10 | De dos, 1–3 | De côté, 4–7 | De face, 8–10 |
|---|---|---|---|
| 1–2 Calme | – | – | – |
| 3–4 Léger | 5 % de plus | – | 5 % de moins |
| 5–6 Modéré | 10 % de plus | 5 % de plus † | 10 % de moins |
| 7–8 Fort | 20 % de plus | 10 % de plus † | 20 % de moins |
| 9–10 Très fort | 25 % de plus | Danger | Danger |

(EER 014 l.17-23)

**†** : seulement en louvoyant, avec un Test de Voile réussi. (EER 014 l.28)

**À l'aube, à midi, au crépuscule et à minuit**, lance 1d10. Sur 1, la force change d'un cran, une fois sur deux vers le haut. Un Test de Perception Intermédiaire (+0) le voit venir. (EER 014 l.13)

**Danger** : un Test de Voile pour atterrir et démonter ce qui est fragile. (EER 014 l.29)

- **Sans pouvoir atterrir** : Test de Voile Complexe (−10). Raté, un Critique à un endroit au hasard, et 2d10 × 30 centimètres d'altitude en moins. (EER 014 l.29)
- **Se tourner dos au vent** évite ces dégâts, mais il t'emporte jusqu'à ce qu'il faiblisse. (EER 014 l.29)

#### Piloter › Le moteur à vapeur

- **Sans moteur** : Mouvement 2, même face au vent. (EER 014 l.41)
- **Avec** : Mouvement 6, pour 10 Enc de charbon toutes les 6 heures. (EER 014 l.43)
- **Pour esquiver, ou tenir contre un vent Très fort** : 1 Enc de charbon par Round. (EER 014 l.43)
- **Monter jusqu'à 600 mètres** : au-dessus de 150 mètres, 2 Enc de charbon par heure et par tranche de 150 mètres. (EER 014 l.45)

#### Le dirigeable touché › Où le coup porte

**Inverse le jet d'attaque**, ou lance 1d100. L'Endurance réduit les Dégâts. (EER 014 l.49)

| 1d100 | De l'avant | De côté | De l'arrière |
|---|---|---|---|
| 01–50 | Coque | Ballon | Moteur |
| 51–60 | Pont | Pont | Pont |
| 61–70 | Moteur | Moteur | Coque |
| 71–00 | Ballon | Coque | Ballon |

(EER 014 l.53-58)

#### Le dirigeable touché › Critiques

**Un double**, ou n'importe quel coup quand il est à 0 Blessure : (EER 014 l.62)

- **Coque** : une brèche. 1 Enc de cargaison tombe par Round et par Critique. (EER 014 l.66)
- **Pont** : des éclats de bois. Test d'Athlétisme Intermédiaire (+0) pour qui s'y tient, ou une attaque à 6 Dégâts. (EER 014 l.83)
- **Moteur** : 25 % de vitesse en moins, et −1 DR à tous les Tests de Voile. (EER 014 l.99)
- **Ballon** : 150 mètres d'altitude maximum en moins. Au quatrième, il redescend au sol. (EER 014 l.103)

**Une explosion sur le pont** : un Test d'Esquive pour y échapper, selon son Indice. (EER 014 l.85)

| Indice d'Explosion | Esquive |
|---|---|
| 1 ou 2 | Accessible (+20) |
| 3 ou 4 | Intermédiaire (+0) |
| 5 ou plus | Complexe (−10) |

(EER 014 l.89-93)

#### Le dirigeable touché › Le feu

1. **Un projectile enflammé sur une cargaison qui brûle** : autant d'États En Flammes que de Dégâts. (EER 014 l.68)
2. **À chaque Round**, le dirigeable subit ce nombre en Dégâts, et le même Enc de charbon part en fumée. (EER 014 l.68)
3. **À la fin du Round**, lance ici. Sur le pont ou le ballon, retire 1 au dé. (EER 014 l.68, EER 014 l.95, EER 014 l.105)

| 1d10 | Le feu |
|---|---|
| 1 | Faiblit de 1d10 |
| 2–4 | Reste stable |
| 5–8 | Grandit de 1d10 |
| 9–10 | Reste stable et prend sur le pont, avec 1d10 États En Flammes |

(EER 014 l.72-77)

- **Un bidon d'eau** : Test de Métier (Ingénieur) Accessible (+20), 2d10 de moins. Il sert une fois. (EER 014 l.79)
- **Une bâche humide** : Test d'Athlétisme Complexe (−10), 1d10 de moins. Elle sert trois fois. (EER 014 l.79)
- **Sur le ballon**, il faut d'abord grimper au gréement : Test d'Athlétisme Intermédiaire (+0). (EER 014 l.105)

#### Le dirigeable touché › S'écraser

**S'il perd de l'altitude au-dessus d'arbres ou de rochers**, il s'écrase. (EER 014 l.109)

- **Chacun à bord** : Test de Dextérité Intermédiaire (+0), ou une chute de 20 mètres. Pour 1 Point de Destin, tu restes accroché sans mal, à 2d10 mètres du sol. (EER 014 l.109)
- **Sous l'épave** : 1d10+2 Blessures. (EER 014 l.111)

#### Le dirigeable touché › Réparer

**Un Critique** : 15 minutes, des outils, et un Test de Métier (Ingénieur) Difficile (−20). À bord, il y a de quoi réparer trois fois. (EER 014 l.115)

### Preuves

> « Pour diriger le ballon, il faut manipuler des instruments près du moteur afin de contrôler plusieurs gouvernails qui modifient la direction et l'altitude du ballon. Cette procédure a des points communs avec le pilotage d'un bateau à voile, mais est plus complexe. Quelqu'un qui sait piloter un navire pourrait être capable de piloter le ballon. Cependant, le véhicule est aussi un appareil d'ingénierie sophistiqué. Pour représenter cet aspect, chaque fois qu'un Test de **Voile** est nécessaire pour diriger le ballon, vérifiez si le Personnage qui effectue le Test possède ou non la Compétence **Savoir (Ingénierie)** en plus de la Compétence Voile. Si ce n'est pas le cas, tous les Tests de **Voile** effectués pour contrôler le dirigeable subissent une pénalité de –3 DR. Cela simule le fait que quelqu'un qui s'y connaît en navigation à voile est certes capable de piloter le ballon, mais que pour une réelle maîtrise du processus, il faut des connaissances en ingénierie. » — EER 014 l.7

> « L'aéronef est équipé de turbines à vapeur, mais compte également sur l'usage d'ailerons articulés pour louvoyer contre un vent de face. Le dirigeable avance à une allure assez lente, à peine plus rapidement que la vitesse de marche d'un homme, mais peut aller bien plus vite s'il a le vent en poupe. Sauf s'il est décidé de voler plus haut, partez du principe que le ballon vole à 30 mètres d'altitude. » — EER 014 l.11

> « Faites un jet dans le Tableau des vents au début du voyage pour déterminer la force et la direction du vent ; ensuite, vérifiez s'il change à l'aube, à midi, au crépuscule et à minuit en lançant un d10. Un résultat de 1 indique que la force du vent a changé d'une catégorie, avec 50 % de chances de se renforcer et 50 % de chances de faiblir. Un vent *Calme* ne peut devenir que *Léger* et un vent *Très fort* ne peut devenir que *Fort*. Un observateur peut faire un Test de **Perception Intermédiaire (+0)** pour remarquer des phénomènes tels que les arbres qui oscillent ou les nuages qui se dispersent, indiquant que les vents augmentent ou diminuent. » — EER 014 l.13

| Direction (d10) Force (d10) | 1-3 Vent arrière | 4-7 Vent latéral1 | 8-10 Vent de face | EER 014 l.17 |
|---|---|---|---|---|
| 1-2. Calme | – | – | – | EER 014 l.19 |
| 3-4. Léger | +5 % | – | -5 % | EER 014 l.20 |
| 5-6. Modéré | +10 % | +5 %2 | -10 % | EER 014 l.21 |
| 7-8. Fort | +20 % | +10 %2 | -20 % | EER 014 l.22 |
| 9-10. Très fort | +25 % | –3 | –3 | EER 014 l.23 |

Notes : `EER 014 l.25`.

> « 1. Les vents latéraux ont 50 % de chances de venir de bâbord et 50 % de venir de tribord. » — EER 014 l.27

> « 2. L'augmentation de déplacement indiquée ne peut être obtenue qu'en louvoyant, ce qui nécessite un Test de **Voile** réussi. » — EER 014 l.28

> « 3. Il faut réussir un Test de **Voile** pour faire atterrir le ballon et démonter ses composants les plus fragiles avant qu'il soit endommagé par les vents violents. Si le ballon ne peut pas atterrir, il faut réussir un Test de **Voile Complexe (–10)** pour le diriger de façon à ce qu'il ne subisse pas de dommages. En cas d'échec, faites un jet dans le tableau de Localisation des Dégâts du ballon et appliquez un Coup Critique à la Localisation en question. Le dirigeable perd aussi 2d10 x 30 centimètres d'altitude. Ce problème peut être atténué en tournant l'aéronef de façon à ce que le vent souffle sur sa poupe, mais dans ce cas, le dirigeable fonce dans la direction concernée jusqu'à ce que le vent faiblisse. » — EER 014 l.29

| Objet | Encombrement du véhicule1 | Contenance1 | Force motrice | Mouvement | Endurance | Blessures | Longueur (mètres) | EER 014 l.33 |
|---|---|---|---|---|---|---|---|---|
| Dirigeable nain moyen | 180 | 120 | Ailettes et ailerons ou turbines à vapeur | 2 ou 6 | 40 | 20 | 30 | EER 014 l.35 |

> « 1**L'Encombrement du véhicule** fait référence au poids et à la masse du dirigeable. Le terme **Contenance** indique le poids en marchandises qu'il peut contenir. Le Test de **Voile** subit une pénalité de -1 DR pour chaque tranche de 10% d'excédent de capacité. » — EER 014 l.37

> « Grâce à sa conception ingénieuse, le ballon vole lentement (M 2), même face au vent, en raison de la forme de ses ailettes et de ses ailerons. Cependant, s'il veut gagner de la vitesse, il doit utiliser ses turbines. » — EER 014 l.41

> « Le moteur à vapeur est puissant et peut augmenter la vitesse du dirigeable (M 6). Mais il consomme beaucoup de charbon. L'aéronef contient 90 Enc de charbon quand les Personnages embarquent à bord. Le moteur à vapeur consomme 10 Enc de charbon par tranche de 6 heures d'utilisation. Il brûle aussi du charbon plus rapidement si l'aéronef est forcé d'effectuer une manœuvre d'esquive ou de continuer de voler avec un vent latéral ou de face *Très fort*. S'il est poussé à ces extrémités, le moteur devient très peu efficace et brûle 1 Enc de charbon par Round. » — EER 014 l.43

> « Le *Loup du Ciel* peut utiliser son moteur à vapeur pour chauffer le gaz dans son ballon, grimpant ainsi à une altitude de 600 mètres. Pour chaque heure passée au-dessus de 150 mètres, le moteur consomme 2 Enc de charbon par tranche de 150 mètres supplémentaire. » — EER 014 l.45

> « L'aéronef possède un score d'Endurance qui modifie les Dégâts subis et un score de Blessures indiquant quelle quantité de Dégâts il peut encaisser. Pour déterminer la Localisation des Dégâts, inversez le résultat du dé d'attaque ou lancez 1d100 dans le tableau ci-dessous. La Localisation dépend en partie de la direction générale dont venait l'attaque. » — EER 014 l.49

| d100 | Avant | Côté | Arrière | EER 014 l.53 |
|---|---|---|---|---|
| 01-50 | Coque | Ballon | Moteur | EER 014 l.55 |
| 51-60 | Pont | Pont | Pont | EER 014 l.56 |
| 61-70 | Moteur | Moteur | Coque | EER 014 l.57 |
| 71-00 | Ballon | Coque | Ballon | EER 014 l.58 |

> « Si l'attaquant obtient un double, l'aéronef subit un Coup Critique correspondant à la Localisation touchée. De plus, tous les coups qui touchent une fois que le score de Blessures du ballon est tombé à zéro infligent des Blessures Critiques. » — EER 014 l.62

> « Les Coups Critiques ouvrent des brèches dans la coque et la cargaison commence à se déverser vers le sol en dessous. Elle sort des cales à un rythme d'1 Enc par Round par Coup Critique que la coque a subi. » — EER 014 l.66

> « Une cargaison inflammable touchée par des projectiles enflammés se met aussi à brûler, et comme la cargaison du dirigeable est constituée de charbon, cela devient un problème majeur. Pour savoir à quel point le feu prend, déterminez l'intensité initiale de l'incendie : un nombre d'États *En flammes* égal à la quantité de Dégâts infligés par l'attaque. À chaque Round, le *Loup du Ciel* subit de nouveau cette quantité de Dégâts et le même Enc de charbon est consumé. À la fin de chaque Round, faites un jet sur le Tableau d'évolution du feu pour voir s'il empire. » — EER 014 l.68

| d10 | Effet | Notes | EER 014 l.72 |
|---|---|---|---|
| 1 | Faiblissante | Lancez 1d10 et retirez le résultat de l'intensité de l'incendie. La nouvelle intensité est le nombre d'États *En flammes* à appliquer à partir du prochain Round. | EER 014 l.74 |
| 2-4 | Stable | L'intensité de l'incendie se maintient. | EER 014 l.75 |
| 5-8 | Intense | Lancez 1d10 et ajoutez le résultat à l'intensité de l'incendie. La nouvelle intensité est le nombre d'États *En flammes* à appliquer à partir du prochain Round. | EER 014 l.76 |
| 9-10 | Se répand | L'intensité de l'incendie se maintient, mais le feu prend aussi sur le pont et y éclate avec 1d10 États *En flammes*. | EER 014 l.77 |

> « Des précautions anti-incendie sont présentes à bord : deux bidons d'eau pressurisés et deux lourdes bâches humides avec un revêtement imperméable. Ces objets sont stockés près des moteurs. Un Personnage peut employer un bidon en réussissant un Test de **Métier (Ingénieur) Accessible (+20)**. Dans ce cas, le bidon réduit l'intensité d'un incendie de 2d10, mais il est désormais vide. Un Personnage peut utiliser une bâche en réussissant un Test d'**Athlétisme Complexe (–10)**. Dans ce cas, réduisez l'intensité de l'incendie d'1d10. Chaque bâche peut être utilisée trois fois avant de devenir inefficace. » — EER 014 l.79

> « Des éclats de bois volent dans tous les sens, car le pont cède. Les Personnages qui se tiennent dessus doivent réussir un Test d'**Athlétisme Intermédiaire (+0)** sous peine de subir une attaque infligeant Dégâts +6 à cause des échardes projetées. » — EER 014 l.83

> « Si une attaque portée avec une arme dotée de l'Atout *Explosion* touche le pont, les Personnages vont sans doute être pris dans le souffle. Ils peuvent effectuer des Tests d'**Esquive** pour éviter l'explosion, dont la Difficulté dépend de l'Indice de celle-ci. » — EER 014 l.85

| Indice de l'explosion | Difficulté de l'Esquive | EER 014 l.89 |
|---|---|---|
| Explosion +1 à Explosion +2 | **Accessible (+20)** | EER 014 l.91 |
| Explosion +3 à Explosion +4 | **Intermédiaire (+0)** | EER 014 l.92 |
| Explosion +5 ou plus | **Complexe (–10)** | EER 014 l.93 |

> « Les incendies sur le pont restent un problème, mais en raison de l'absence de charbon à cet endroit, ils sont plus faciles à contrôler. Si un incendie éclate sur le pont, faites un jet dans le Tableau d'évolution du feu, mais retirez 1 au résultat. Si le feu se répand, il ajoute un État *En flammes* à la coque. » — EER 014 l.95

> « La partie arrière du pont est occupée par un moteur à vapeur qui actionne les deux turbines du vaisseau. Le moteur est composé d'une chaudière en fer et de mécanismes en cuivre. Les Coups Critiques infligés au moteur réduisent la vitesse du dirigeable de 25 % et imposent –1 DR à tous les Tests de Voile ultérieurs. Les incendies ne peuvent pas se répandre dans le moteur. Tout ce qui est inflammable ici est déjà en train de brûler. » — EER 014 l.99

> « Le ballon est en fait composé de plusieurs sacs de taille plus modeste, remplis de gaz rassemblés à l'intérieur d'une énorme enveloppe en cuir renforcé. L'enveloppe est robuste et ignifugée. Pour chaque Coup Critique que subit le ballon, l'altitude maximum qu'il peut atteindre est réduite de 150 mètres. Ce qui signifie qu'après quatre Coups Critiques, le ballon redescend jusqu'au sol. » — EER 014 l.103

> « Les feux dans cette zone restent problématiques, notamment parce qu'escalader le gréement pour les éteindre nécessite un Test d'**Athlétisme Intermédiaire (+0)**. Si un incendie éclate ici, faites un jet dans le Tableau d'évolution du feu, mais retirez 1 au résultat. » — EER 014 l.105

> « Si une perte brutale d'altitude fait entrer le dirigeable en contact avec des cimes d'arbres ou des rochers pointus, le vaisseau s'écrase. Tous les Personnages et PNJ à bord doivent réussir un Test de **Dextérité Intermédiaire (+0)** sous peine de passer par-dessus bord quand la gondole heurte les cimes ou les rochers. Dans ce cas, ils font une chute de 20 mètres jusqu'au sol ou ils doivent dépenser un Point de Destin pour atterrir dans les branches (ou autres) sans se blesser, mais à 2d10 mètres du sol. » — EER 014 l.109

> « Le sac à gaz dégonflé s'enroule autour de la gondole et des arbres environnants, faisant tomber des fragments de métal et de cuir un peu partout. Tous les Personnages et PNJ situés directement sous l'épave subissent d10+2 Blessures à cause des débris qui chutent. » — EER 014 l.111

> « Les effets d'un Coup Critique peuvent être atténués si quelqu'un qui dispose des bons outils passe 15 minutes à réparer et réussit un Test de **Métier (Ingénieur) Difficile (–20)**. Le vaisseau contient assez de matériaux pour trois réparations maximum. » — EER 014 l.115

---

## Le Carroburg, bateau de la Marine — EER 066

**Source :** EER 066 l.5-15, EER 066 l.81-100

### Règle

#### Le Carroburg › Sa fiche

| Enc | Contenance | Mvt | E | B | Longueur |
|---|---|---|---|---|---|
| 180 | 120 | 10 | 60 | 140 | 35 m |

(EER 066 l.87-89)

- **Voiles et avirons** : jusqu'à 28 rameurs. (EER 066 l.5)
- **Pas de chevaux à bord.** (EER 066 l.102)

| Arme | Portée | Dégâts | Atouts et Défauts |
|---|---|---|---|
| 2 petits canons | 100 | +10 | Dangereuse, Dévastatrice, Explosion 2, Recharge 4 |
| 8 pierriers | 30 | +14 | Dangereuse, Explosion 2, Recharge 4 |

(EER 066 l.91, EER 066 l.95-98)

- **Vers l'avant** : 4 pierriers. **De chaque côté** : 4 pierriers et 1 canon. (EER 066 l.91)
- **Ses servants** ont 55 en Projectiles (Ingénierie). (EER 066 l.100)

#### Le Carroburg › Sans les règles des bateaux

**Si tu n'as pas *Mort sur le Reik Compagnon***, reprends celles du dirigeable, avec ces changements : (EER 066 l.7)

- **Le ballon** devient les voiles : un Critique retire 25 % de vitesse. (EER 066 l.9)
- **Métier (Ingénieur)** devient Métier (Charpentier). (EER 066 l.11)
- **Ce qui ferait perdre de l'altitude** ouvre une brèche. À chaque Round, l'eau monte d'autant que de brèches. À l'Endurance du navire, il coule. (EER 066 l.15)
- **Écoper** : 1 de moins par Round et par personne. (EER 066 l.15)
- **Boucher** : tous les 10 Rounds, Test de Métier (Charpentier) Accessible (+20), une brèche par DR. (EER 066 l.15)

### Preuves

> « Pour leur voyage jusqu'au col du Feu noir, les Personnages reçoivent les services du *Carroburg*, l'un des derniers modèles de bateau impérial de patrouille rapide. Ces navires, susceptibles d'entrer dans les cités, sont la fierté de la Marine impériale, peuvent compter jusqu'à 28 rameurs et seraient les vaisseaux les plus rapides sur le Reik, que ce soit par grand vent ou par calme plat. » — EER 066 l.5

> « Vous trouverez les règles concernant les bateaux dans le **Mort sur le Reik - Compagnon** (pages 28-29). Si vous ne possédez pas cet ouvrage, vous pouvez utiliser des règles simplifiées en adaptant les règles concernant les dirigeables volants du *Chapitre 1* comme suit. » — EER 066 l.7

> « Considérez les coups qui touchent le ballon comme des coups qui touchent les voiles. Les Coups Critiques touchant les voiles réduisent la vitesse de 25 %. » — EER 066 l.9

> « Tout Test de **Métier (Ingénieur)** effectué pour réparer le vaisseau doit être remplacé par un Test de **Métier (Charpentier)**. » — EER 066 l.11

> « Le vaisseau ne peut pas prendre de hauteur. » — EER 066 l.13

> « Tout Coup Critique ou État qui devrait faire perdre de la hauteur au vaisseau doit être remplacé par une brèche dans la coque par laquelle l'eau inonde le bateau. L'eau augmente à un rythme égal au nombre de fois que la coque a subi une brèche. Tenez un total cumulé de ce chiffre et quand il devient supérieur ou égal à l'**Endurance** du navire, l'embarcation coule. N'importe quel Personnage peut écoper de l'eau hors du bateau, réduisant alors ce nombre de 1 par Round et par Personnage qui écope. Un Test de **Métier (Charpentier) Accessible (+20)** est réalisable tous les 10 Rounds et s'il est réussi, il répare autant de brèches que de DR. » — EER 066 l.15

> « Le *Carroburg* est équipé de deux rangées de sept avirons de chaque côté. Cela lui donne une vitesse inégalée par temps calme. Une compagnie de soldats de la Marine sert de puissance de ramage et de puissance de feu à bord. Il est assez clair que les militaires préfèrent largement la deuxième tâche à la première. Le bateau est étroit et élancé et, pour sa taille, remarquablement rapide dans le vent. L'équipage redoute les jours de calme où il doit ramer. Les officiers peu expérimentés adorent faire la démonstration de la vitesse inégalée des bateaux de patrouille à rames par temps calme, et se mettent ainsi leurs hommes à dos, mais Grissen est assez intelligente pour ne donner l'ordre de ramer à fond qu'en cas d'urgence. » — EER 066 l.81

> « Tous les navires susceptible d'entrer dans les cités, comme *Le Carroburg*, font partie de la Marine impériale. Et s'il y a bien une chose que son équipage déteste, c'est d'être confondu avec un détachement de la patrouille fluviale impériale, dont les vaisseaux sont similaires pour le profane, mais généralement plus petits et plus lents. Les soldats de la Marine impériale méprisent ceux de la patrouille fluviale impériale, de la même manière qu'un soldat professionnel pourrait mépriser un simple patrouilleur routier. » — EER 066 l.83

| Objet | Encombrement du véhicule | Contenance | Force motrice | Mouvement | Endurance | Blessures | Longueur (mètres) | EER 066 l.87 |
|---|---|---|---|---|---|---|---|---|
| Bateau de patrouille rapide de la Marine impériale | 180 | 120 | Avirons/Voiles | 10 | 60 | 140 | 35 | EER 066 l.89 |

> « *Le Carroburg* rappelle le bateau de patrouille lourd qu'utilisent certains patrouilleurs fluviaux locaux, sauf qu'il est légèrement plus petit et manifestement taillé pour la vitesse, plus élancé, mais sans réel blindage. Il est garni de deux sabords de chaque côté (et de deux canons), avec huit pierriers répartis sur le pont. Les ennemis à l'avant du bateau pourraient être ciblés par quatre d'entre eux et les ennemis sur chaque flanc par quatre pierriers et un canon, prénommé Bernard par les marins, ou Bernie, quand Bauermann n'est pas là pour écouter). Les avirons sont disposés en deux rangées de sept de chaque côté, et la grand-voile arbore fièrement une tête de mort impériale dorée. » — EER 066 l.91

| Arme | Portée | Dégâts | Atouts/Défauts | EER 066 l.95 |
|---|---|---|---|---|
| Canon (petit) | 100 | +10 | Dangereuse, Dévastatrice, Explosion 2, Recharge 4 | EER 066 l.97 |
| Pierrier | 30 | +14 | Dangereuse, Explosion 2, Recharge 4 | EER 066 l.98 |

> « Ces armes appartiennent au groupe d'armes Ingénierie et tous les soldats de la Marine à bord sont formés à leur utilisation avec une Compétence **Projectiles (Ingénierie) de 55**. » — EER 066 l.100
