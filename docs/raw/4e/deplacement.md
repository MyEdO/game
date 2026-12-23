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

**Ta limite.** Bonus de Force + Bonus d'Endurance, en Points d'Encombrement. (LDB 61 l.5)

| Ta charge | Mouvement | Agilité | À la fin de la journée |
|---|---|---|---|
| Jusqu'à ta limite | normal | normale | rien |
| Jusqu'au double | −1, au moins 3 | −10 | 1 État Exténué |
| Jusqu'au triple | −2, au moins 2 | −20 | 2 États Exténué |
| Au-delà | tu ne bouges plus | – | – |

(LDB 61 l.35-40, LDB 61 l.48)

- **Au-delà de ta limite** : chaque État Exténué gagné pour une autre raison en ajoute 1. (LDB 61 l.33)
- **Pour perdre ces États** : un long repos. (LDB 61 l.48)
- **Pour retrouver Mouvement et Agilité** : pose de l'équipement. (LDB 61 l.44)

**Ce que tu portes sur toi.** Armure, vêtements et bijoux comptent 1 Enc de moins. 200 pièces font 1 Enc. (LDB 61 l.21, LDB 61 l.29)

**Un objet de 4 Enc ou plus.** Un seul à la fois, à deux mains le plus souvent. (LDB 61 l.25)

**Une bête ou un véhicule.** Sa fiche dit ce qu'il porte. Un passager humain compte environ 10 Enc. (LDB 61 l.17)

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
- **Gagner sa vie**, seulement pour un métier de la route, comme cocher, chasseur ou juge itinérant : l'Activité Revenus. (EDOC 08 l.167)

**Une Activité d'entre deux aventures.** Le MJ peut l'accepter. (EDOC 08 l.135)

#### Voyager par Étapes › Rencontres positives

**Quand.** Sur un Succès Impressionnant pendant le voyage, ou pour récompenser une bonne préparation. (EDOC 08 l.188)

Table : effectTables/rencontres-positives

#### Voyager par Étapes › Rencontres fortuites

**Quand.** Une Activité donne un résultat sans éclat, ou un Échec Impressionnant, ou le MJ en a envie. (EDOC 08 l.203)

Table : effectTables/rencontres-fortuites

#### Voyager par Étapes › Rencontres dangereuses

**Quand.** L'un de vous, ou la plupart d'entre vous, rate son Activité. (EDOC 08 l.221)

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
| Sonnstill | « Sonnstill - Solstice d'été » (`EDO 12 l.90`) | **illisible dans l'extraction** (voir ci-dessous) |
| Geheimnistag | « Geheimnistag - Le Jour des Mystères » (`EDO 12 l.129`) | entre Vorgeheim et Nachgeheim |
| Mittherbst | « Mittherbst - Équinoxe d'automne » (`EDO 12 l.155`) | entre Erntezeit et Brauzeit |
| Mondstille | « Mondstille - Solstice d'hiver » (`EDO 12 l.168`) | entre Brauzeit et Kaldezeit |

> ⚠️ Extraction abîmée `EDO 12 l.88-100` : `EDO 12 l.90` place « Sonnstill - Solstice d'été » entre
> Jahrdrung et Mitterfruhl, et la grille de Pflugzeit est effondrée sur `EDO 12 l.92-100`
> (« Wellentag - 8 16 24 32 » l.92, « Aubentag 1 » l.100). La place de Sonnstill et la grille de
> Pflugzeit se relisent au PDF (folio 150).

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

| Moral | Commandement du capitaine | Tests d'équipage | Désertent à terre |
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
- **Pièces détachées** : dépensées par l'Activité *Entretien du navire*. (MDG 14 l.283)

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
4. **À chaque semaine complète** : une Activité par personnage. (MDG 15 l.17, MDG 15 l.268)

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

