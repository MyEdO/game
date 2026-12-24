# Atlas RAW — Objets magiques, potions et runes

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré, citations et tables extraites du livre par script. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Trouver un artefact magique — ADE II 04](#trouver-un-artefact-magique--ade-ii-04)
- [Commander un artefact magique — ADE II 04](#commander-un-artefact-magique--ade-ii-04)
- [Fabriquer soi-même — ADE II 04, ZI 13](#fabriquer-soi-même--ade-ii-04-zi-13)
- [Le produit fini — ADE II 04](#le-produit-fini--ade-ii-04)
- [Particularités et Malédictions — ADE II 04](#particularités-et-malédictions--ade-ii-04)
- [Armes magiques — ADE II 04](#armes-magiques--ade-ii-04)
- [Flèches et carreaux magiques — ADE II 04](#flèches-et-carreaux-magiques--ade-ii-04)
- [Enchantements temporaires — ADE II 04](#enchantements-temporaires--ade-ii-04)
- [Créature aléatoire — ADE II 04](#créature-aléatoire--ade-ii-04)
- [Armures magiques — ADE II 04](#armures-magiques--ade-ii-04)
- [Boucliers magiques — ADE II 04](#boucliers-magiques--ade-ii-04)
- [Parchemins — ADE II 04, VDM 12](#parchemins--ade-ii-04-vdm-12)
- [Bâtons — ADE II 04, VDM 12](#bâtons--ade-ii-04-vdm-12)
- [Robes de sorcier — VDM 12](#robes-de-sorcier--vdm-12)
- [Baguettes — ADE II 04](#baguettes--ade-ii-04)
- [Anneaux et talismans — ADE II 04](#anneaux-et-talismans--ade-ii-04)
- [Objets insolites — ADE II 04](#objets-insolites--ade-ii-04)
- [Artefacts nommés — ADE II 04](#artefacts-nommés--ade-ii-04)
- [Pierres de pouvoir — VDM 12](#pierres-de-pouvoir--vdm-12)
- [Préparer des potions — VDM 12](#préparer-des-potions--vdm-12)
- [Catalogue des potions — VDM 12](#catalogue-des-potions--vdm-12)
- [Consommer des potions — VDM 12](#consommer-des-potions--vdm-12)
- [Effets de détérioration — VDM 12](#effets-de-détérioration--vdm-12)
- [Utiliser des grimoires — VDM 12](#utiliser-des-grimoires--vdm-12)
- [Exemples de grimoires — VDM 12](#exemples-de-grimoires--vdm-12)
- [Objets maudits — VDM 12](#objets-maudits--vdm-12)
- [Objets magiques tirés d'un monstre — ZI 13](#objets-magiques-tirés-dun-monstre--zi-13)
- [Armes et munitions tirées d'un monstre — ZI 13](#armes-et-munitions-tirées-dun-monstre--zi-13)
- [Forger une rune — DPG 21, DPG 32, DPG 33, DPG 26](#forger-une-rune--dpg-21-dpg-32-dpg-33-dpg-26)
- [Runes d'arme — DPG 34](#runes-darme--dpg-34)
- [Runes d'armure — DPG 34](#runes-darmure--dpg-34)
- [Talismans runiques — DPG 34](#talismans-runiques--dpg-34)
- [Runes de protection — DPG 34](#runes-de-protection--dpg-34)
- [Runes d'ingénierie — DPG 34](#runes-dingénierie--dpg-34)
- [Runes du Destin — DPG 34, DPG 26](#runes-du-destin--dpg-34-dpg-26)

---

## Trouver un artefact magique — ADE II 04

### Règle

#### Trouver un objet magique › Le type

**Le MJ le choisit, ou lance 1d100.** (ADE II 04 l.21)

| 1d100 | Objet |
|---|---|
| 01–43 | Une arme |
| 44–45 | Des flèches |
| 46–51 | Une armure |
| 52–55 | Un bouclier |
| 56–60 | Un parchemin |
| 61–65 | Une baguette |
| 66–70 | Un bâton |
| 71–89 | Un anneau |
| 90–97 | Un talisman |
| 98–00 | Un objet insolite |

(ADE II 04 l.23-36)

**Lance ensuite en secret sur la table des Particularités et Malédictions**, sauf pour un parchemin. Un bâton n'y passe que s'il sert la magie noire ou la magie naturelle. (ADE II 04 l.154, ADE II 04 l.436)

### Preuves

> « Le MJ peut décider du type d'objets magiques découverts par les Personnages, mais s'il préfère générer un objet aléatoirement, il peut le faire à l'aide de ce tableau. » — `ADE II 04 l.21`

Tableau de génération, coûts et temps de création (`ADE II 04 l.23-36`) :

| d100 | Résultat | Coût de fabrication | Temps de création | Réf |
|---|---|---|---|---|
| 01–43 | Une arme magique | (Coût de l'arme) × 50 (par capacité) | 2 mois | `ADE II 04 l.27` |
| 44–45 | Une flèche magique | (Coût des flèches) × 30 | 2 semaines pour 6 flèches | `ADE II 04 l.28` |
| 46–51 | Une armure magique | (Coût de l'armure) × 50 (par capacité) | 4 mois | `ADE II 04 l.29` |
| 52–55 | Un bouclier magique | (Coût du bouclier) × 50 (par capacité) | 4 mois | `ADE II 04 l.30` |
| 56–60 | Un parchemin | NI de sort × 10 | 1 semaine | `ADE II 04 l.31` |
| 61–65 | Une baguette | NI de sort × 50 | 3 semaines | `ADE II 04 l.32` |
| 66–70 | Un bâton | – | 4 semaines | `ADE II 04 l.33` |
| 71–89 | Un anneau | NI de sort × 200 | 4 semaines | `ADE II 04 l.34` |
| 90–97 | Un talisman | – | 8 semaines | `ADE II 04 l.35` |
| 98–00 | Un objet insolite | – | – | `ADE II 04 l.36` |

Les prix et délais sont ceux du tableau de génération (`ADE II 04 l.25-36`).

> « Lors de la génération aléatoire d'un artefact, le MJ doit lancer discrètement un dé pour savoir si l'objet a une Particularité ou une Malédiction. Les Particularités et les Malédictions ne s'appliquent pas aux parchemins, et, suivant une longue tradition (disons par courtoisie professionnelle), la plupart des bâtons ne sont pas maudits. » — `ADE II 04 l.154`

> « Lancer le dé sur le *Tableau Particularités et Malédictions* uniquement si le bâton possède une affinité avec l'un des Domaines suivants : Démonologie, Chaos, Magie naturelle, Nécromancie ou Sorcellerie. Ajoutez également +40 au résultat du lancer. » — `ADE II 04 l.436`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquestrouver-un-artefact-magique-ade-ii-04)

---

## Commander un artefact magique — ADE II 04

### Règle

#### Commander un objet magique › Trouver qui le fera

1. **Prends deux Activités** : *Consulter un expert*, puis *Passer commande*. (ADE II 04 l.85)
2. **Convaincs l'artisan.** Il faut un sorcier qui sache aussi le métier voulu, comme forgeron pour une épée, ou un maître des runes nain. (ADE II 04 l.56, ADE II 04 l.58)
3. **Laisse-lui le temps** : au moins le double du délai, si tu passes par les Activités. (ADE II 04 l.83)
4. **Regarde ce qu'il a fait** : le produit fini dit si l'objet est réussi. (ADE II 04 l.87)

- **Mauvaise réputation** : seul un sorcier aux abois acceptera, cher et sans garantie. (ADE II 04 l.69)
- **Un maître des runes** ne travaille guère que pour les siens ou un ami des nains. (ADE II 04 l.67)

#### Commander un objet magique › Prix et délai

| Objet | Prix de fabrication | Délai |
|---|---|---|
| Arme | Son prix × 50 par capacité | 2 mois |
| 6 flèches | Leur prix × 30 | 2 semaines |
| Armure | Son prix × 50 par capacité | 4 mois |
| Bouclier | Son prix × 50 par capacité | 4 mois |
| Parchemin | NI du sort × 10 | 1 semaine |
| Baguette | NI du sort × 50 | 3 semaines |
| Bâton | Selon l'artisan | 4 semaines |
| Anneau | NI du sort × 200 | 4 semaines |
| Talisman | Selon l'artisan | 8 semaines |
| Objet insolite | Selon l'artisan | Selon l'artisan |

(ADE II 04 l.25-36, ADE II 04 l.71)

**Un bon artisan** ne fait que des objets *Raffinés* et *Solides*, ce qui en monte le prix. Un humain peut accepter moins bien. Le demander à un maître des runes est une insulte. (ADE II 04 l.79)

### Preuves

> « Les Personnages peuvent également obtenir des artefacts magiques en passant commande auprès d'un sorcier ou d'un maître des runes expérimenté. L'avantage de cette démarche pour le Personnage est d'avoir son mot à dire lors de sa création et peut prévoir les atouts du produit fini. » — `ADE II 04 l.56`

> « Par exemple, les Personnages à la recherche de quelqu'un pour fabriquer une épée magique doivent trouver un sorcier expérimenté avec des compétences de forgeron. » — `ADE II 04 l.58`

> « il faut respecter le prix demandé par le fabricant, mais des notions approximatives du coût sont proposées dans le tableau ci-après. » — `ADE II 04 l.69`

> « Notez que les objets hautement personnalisés tels que les bâtons, les talismans et les objets insolites sont plus difficiles à commander, et le prix sera celui du créateur, forcément très élevé, et pas forcément qu'en couronnes d'or. » — `ADE II 04 l.71`

> « Les artisans réputés sont fiers de leur travail et ne fabriqueront des objets qu'avec les Atouts Raffiné et Solide (**WFJDR**, page 292). Notez que cela augmente considérablement le prix de l'objet. » — `ADE II 04 l.79`

> « Les Personnages peuvent commander un objet selon les règles des Activités, mais sa fabrication prendra au moins le double du temps habituel. » — `ADE II 04 l.83`

> « Dans ce cas, les Activités *Consulter un expert* et *Passer commande* (**WFJDR**, pages 197 et 199) doivent avoir été complétées avant d'essayer de fabriquer l'objet. » — `ADE II 04 l.85`

> « Une fois que vous avez trouvé un expert et convenu d'un prix, vous pouvez passer à la section *Le produit fini* à la page suivante. » — `ADE II 04 l.87`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquescommander-un-artefact-magique-ade-ii-04)

---

## Fabriquer soi-même — ADE II 04, ZI 13

### Règle

#### Créer un objet magique › Ce qu'il faut

- **Savoir (Magie)**, le Talent *Magie des Arcanes (Domaine)* et le Métier de l'objet. (ZI 13 l.878, ZI 13 l.880)
- **À deux** : un sorcier et un artisan font chacun leur part. Les deux y passent une Activité *Artisanat*. (ADE II 04 l.96)
- **Des matières brutes.** On n'enchante pas pour toujours une arme ou une armure déjà faite. (ADE II 04 l.100)
- **Souvent un ingrédient rare**, à aller chercher. (ADE II 04 l.92)

#### Créer un objet magique › Le Test

1. **Prends l'Activité *Artisanat*.** (ADE II 04 l.92)
2. **Fais deux Tests** : Savoir (Magie) Très difficile (−30), et Métier, à la Difficulté de l'objet. Une arme simple, Commune, demande un Test Accessible (+20). (ADE II 04 l.94)
3. **Ajoute au total le plus faible des deux DR.** (ADE II 04 l.98)
4. **À 20 DR, l'objet est fait.** Il reste à voir le produit fini. (ADE II 04 l.98)

**Un composant rare et bien choisi** rend le Test de Savoir (Magie) plus facile, ou baisse le total de DR à réunir. (ZI 13 l.868, ZI 13 l.884)

### Preuves

> « Un Personnage avec les Compétences requises peut essayer de créer un artefact magique lui-même à l'aide de l'Activité *Artisanat*. » — `ADE II 04 l.92`

> « Lors de l'utilisation de l'Activité *Artisanat*, la création d'un objet magique nécessite généralement 20 DR au Test étendu (**WFJDR**, page 196). Lors de la fabrication d'un objet nécessitant une autre Compétence Métier, comme une lame magique nécessitant Métier (Forgeron), le sorcier concerné doit effectuer un Test de **Savoir (Magie) Très Difficile (–30)** et un Test de **Métier** approprié avec une Difficulté déterminée par la rareté de l'objet à créer. Par exemple, les Armes simples sont Courantes et nécessitent donc un Test de **Métier Accessible (+20)**. » — `ADE II 04 l.94`

> « Il est acceptable pour un sorcier de collaborer avec un artisan qui lui convient pour la création d'un artefact en se concentrant chacun sur sa propre spécialité. Toutefois, dans ce cas, les deux Personnages doivent passer une Activité *Artisanat* à travailler ensemble. » — `ADE II 04 l.96`

> « Une fois que le Personnage a effectué les deux Tests, ajoutez uniquement le DR du résultat le plus faible au total pour le Test étendu. Quand vous avez atteint 20 DR, l'objet est prêt. La Difficulté du Test de Savoir (Magie) peut être réduite en récupérant des ingrédients particulièrement obscurs et exotiques : de la bile d'estomac de géant, une peau de razorgor, etc. » — `ADE II 04 l.98`

> « La création d'un objet magique nécessite de commencer avec les matériaux bruts. Il est impossible d'enchanter une pièce d'armure ou une arme existante de façon permanente, car la magie doit s'imprégner dans l'objet au cours du processus de fabrication. » — `ADE II 04 l.100`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesfabriquer-soi-meme-ade-ii-04-zi-13)

---

## Le produit fini — ADE II 04

### Règle

#### Créer un objet magique › Le produit fini

**L'artisan fait deux derniers Tests**, Savoir (Magie) Intermédiaire (+0) et Métier Intermédiaire (+0), et additionne leurs DR. (ADE II 04 l.104)

| DR | Résultat |
|---|---|
| +6 ou plus | Une œuvre d'art, avec l'Atout *Incassable* |
| +4 à +5 | Réussi, avec un Atout d'objet de ton choix |
| +2 à +3 | Réussi |
| +0 à +1 | Réussi, en moitié plus de temps |
| −0 à −1 | Une Particularité ou une Malédiction : ajoute 40 au lancer. Relance si elle est sans effet ou d'origine naine |
| −2 à −3 | Deux Particularités ou Malédictions : ajoute 40 à chaque lancer. Et un Défaut d'objet de ton choix |
| −4 à −5 | Bâclé et inutile : tout est à refaire |
| −6 ou moins | L'objet explose comme une bombe |

(ADE II 04 l.106-115)

### Preuves

**Le produit fini** (`ADE II 04 l.102-115`) :

> « À la fin du processus, l'artisan doit effectuer deux Tests : un Test de **Savoir (Magie) Intermédiaire (+0)** et un Test de **Métier Intermédiaire (+0)**. Calculez le DR total et consultez le tableau suivant. » — `ADE II 04 l.104`

| DR | Résultat | Conséquences | Réf |
|---|---|---|---|
| +6 ou plus | Succès Stupéfiant | L'objet est une véritable œuvre d'art et possède l'Atout d'objet Incassable. | `ADE II 04 l.108` |
| +4 à +5 | Succès Impressionnant | Un objet d'excellente qualité est créé sans complications. Ajoutez un Atout d'objet de votre choix (WFJDR, page 292). | `ADE II 04 l.109` |
| +2 à +3 | Succès | L'objet est créé sans complications. | `ADE II 04 l.110` |
| 0 à +1 | Succès Minime | L'objet est fabriqué sans défaut, mais le processus prend bien plus longtemps que prévu. La fabrication de l'artefact requiert 50 % de temps supplémentaire. | `ADE II 04 l.111` |
| 0 à -1 | Échec Minime | L'objet est fabriqué, mais possède une Particularité ou une Malédiction. Lancez un dé sur le Tableau Particularités et Malédictions (page 56). Si le résultat indique que l'objet n'a pas d'effet ou a été fabriqué avec des runes naines, relancez le dé en ajoutant +40 au total pour déterminer le résultat. | `ADE II 04 l.112` |
| -2 à -3 | Échec | L'objet possède deux Particularités ou Malédictions. Effectuez deux lancers sur le Tableau Particularités et Malédictions, en ajoutant +40 au total pour déterminer le résultat. En outre, l'objet présente des défauts. Ajoutez un Défaut d'objet de votre choix (WFJDR, page 292). | `ADE II 04 l.113` |
| -4 à -5 | Échec Impressionnant | Le travail est bâclé et l'artefact obtenu est inutile. Le Sorcier doit tout recommencer. | `ADE II 04 l.114` |
| -6 ou moins | Échec Stupéfiant | La création de l'artefact tourne mal. L'objet libère une puissante explosion magique, entraînant un choc semblable à celui d'une bombe (WFJDR, page 295). | `ADE II 04 l.115` |

**Les composants d'un ouvrage** (Zoo impérial) :

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesle-produit-fini-ade-ii-04)

---

## Particularités et Malédictions — ADE II 04

### Règle

#### Particularités et Malédictions › La table

| 1d100 | Effet |
|---|---|
| 01–20 | Rien |
| 21–35 | Forgé avec un prêtre : lueur turquoise à l'usage. L'objet ne marche que pour qui suit les exigences de ce dieu depuis 32 jours |
| 36–40 | Runes naines : *Solide* et *Raffiné*. Un nain te croit voleur et veut le reprendre. Il bourdonne : Tests de Discrétion plus difficiles d'un cran |
| 41–45 | Il faut dire un mot précis, que le MJ choisit |
| 46–50 | À chaque usage, Test de Focalisation Très facile (+60), ou Incantation Imparfaite Mineure. Sans la Compétence, c'est raté d'office |
| 51–63 | La magie disparaît dans 1d100 jours |
| 64–69 | Le porteur mange le double, ou reste *Exténué* |
| 70–75 | D'aspect sinistre : Défaut *Laid*, et soupçons des Répurgateurs |
| 76–78 | Un peu de malepierre : source de Corruption mineure |
| 79–80 | Ne marche que dehors, sous son astre. 1d10 : 1–6 soleil, 7–9 Mannslieb, 10 Morrslieb |
| 81–84 | −1 DR aux Tests avec l'objet en présence d'autrui, +1 DR seul |
| 85–89 | À chaque usage, Test de Résistance Intermédiaire (+0), ou 1 État *Exténué* |
| 90–93 | Défaut *Peu fiable* |
| 94–97 | Qui a la Seconde vue voit l'objet comme un phare, même rangé |
| 98–99 | Il boit chaque matin 1 Blessure de sang. Oublié, il s'éteint, et en réclame 3 pour repartir |
| 100 | Un farfadet y est prisonnier |
| 101–111 | Comme 46–50, avec un Test Accessible (+20) |
| 112–129 | Qui lance un sort à 10 mètres ou moins du porteur subit les Vents Tourbillonnants |
| 130–137 | Comme 46–50, avec un Test Intermédiaire (+0) |
| 138–140 | Beaucoup de malepierre : source de Corruption modérée |

(ADE II 04 l.156-183)

#### Particularités et Malédictions › Le farfadet prisonnier

- **Une fois par jour**, il fait un Test de Crochetage Difficile (−20), avec 58 en Dextérité. (ADE II 04 l.179)
- **Réussi** : pendant 24 heures, il tente jusqu'à trois sorts du Domaine de la Vie, avec 47 en Force Mentale. Il choisit les plus gênants pour le porteur. (ADE II 04 l.179)
- **Libéré**, il peut très bien s'en prendre à ses sauveurs. (ADE II 04 l.179)

### Preuves

| d100 | Effet | Réf |
|---|---|---|
| 01–20 | L'artefact n'a pas de Particularité ou de Malédiction. | `ADE II 04 l.158` |
| 21–35 | L'artefact émet une lueur turquoise étrange dès qu'il est utilisé. L'objet a été forgé avec l'aide de rites miraculeux accomplis par un prêtre de l'un des dieux de l'Empire. Choisissez le dieu en gardant à l'esprit le tempérament de la divinité. Par exemple, Shallya n'aide jamais à la fabrication d'une arme. Les effets magiques ne fonctionnent que si l'utilisateur respecte d'abord les exigences du dieu (WFJDR, Chapitre 7) pendant au moins 32 jours consécutifs. | `ADE II 04 l.159` |
| 36–40 | L'effet est obtenu grâce à des runes gravées par un maître des runes nain. L'objet n'a aucun effet négatif, et bénéficie des Atouts d'objet Solide et Raffiné. Cependant, il est probable que le nain qui a fabriqué cet artefact souhaite le récupérer et considère le porteur comme un voleur. L'artefact émet un faible bourdonnement constant. Cet effet augmente la Difficulté des Tests de Discrétion du porteur d'un niveau, et finit par agacer. | `ADE II 04 l.160` |
| 41–45 | L'artefact ne fonctionne que si son utilisateur prononce un mot précis. Le mot en question dépend du MJ, et l'apprendre peut demander du temps et des efforts au Personnage. | `ADE II 04 l.161` |
| 46–50 | Les Vents de Magie sont étroitement liés à cet artefact. Chaque fois qu'il est utilisé, le porteur doit effectuer un Test de Focalisation Très Facile (+60). S'il échoue, le porteur doit effectuer un lancer sur le Tableau des Incantations Imparfaites (WFJDR, page 234), car les Vents s'échappent de l'artefact. Les Personnages sans la Compétence Focalisation Mineures échouent automatiquement à ce Test. | `ADE II 04 l.162` |
| 51–63 | L'effet a été produit à l'aide d'un enchantement temporaire sur l'objet, la magie utilisée était instable ou la durée de vie utile de l'objet touche à sa fin. Après 1d100 jours, les capacités magiques de l'objet disparaissent. | `ADE II 04 l.163` |
| 64–69 | L'artefact puise dans l'énergie du porteur pour une partie de sa force. Ce dernier a anormalement faim, et doit manger le double de la quantité normale de nourriture, sous peine de subir un État Exténué permanent tant qu'il porte l'objet. | `ADE II 04 l.164` |
| 70–75 | L'effet provient de ciselures sinistres, de fétiches grossiers ou de grotesques gravures sur os de baleines. Cet objet cauchemardesque peut effrayer les gens superstitieux et attirer les soupçons indésirables des Répurgateurs. Cet artefact possède le Défaut Laid. | `ADE II 04 l.165` |
| 76–78 | Une pincée de poussière de malepierre a été utilisée pour la création de cet artefact. Ce dernier est une source de Corruption mineure (WFJDR, page 182). | `ADE II 04 l.166` |
| 79–80 | L'objet tire sa puissance de la lumière du soleil ou de l'une des lunes. Il ne fonctionne que pendant la journée ou la nuit, et ne peut pas être utilisé en intérieur ou sous terre. Lancez 1d10 pour déterminer l'astre : 1–6 le soleil, 7–9 Mannslieb, 10 Morrslieb. | `ADE II 04 l.167` |
| 81–84 | L'artefact a été créé par un ermite qui refuse le contact avec quiconque et dont la nature solitaire a légèrement affecté l'objet. Les Tests impliquant cet objet lorsque d'autres personnes sont présentes subissent -1 DR, tandis que ceux effectués dans la solitude bénéficient de +1 DR. | `ADE II 04 l.168` |
| 85–89 | L'objet puise sa force dans la vitalité de son utilisateur. Chaque fois qu'il est utilisé, son utilisateur doit effectuer un Test de Résistance Intermédiaire (+0). S'il échoue, il subit un État Exténué. | `ADE II 04 l.169` |
| 90–93 | L'individu ayant fabriqué cet objet avait beau être un puissant lanceur de sorts, il était piètre artisan. Cet artefact possède le Défaut Peu fiable. | `ADE II 04 l.170` |
| 94–97 | L'objet est entouré d'énergies sauvages. Une créature ou un Personnage avec le Talent Seconde vue peut voir l'objet aussi clairement qu'un phare, même s'il est rangé dans un fourreau ou un sac à dos. Le porteur ne peut pas espérer se cacher de ceux dotés de Seconde vue. | `ADE II 04 l.171` |
| 98–99 | L'objet est vampirique. Tous les matins, il doit être enduit du sang de l'utilisateur jusqu'à satiété (équivalent à une Blessure) pour que ses effets magiques persistent. Si l'objet devient inactif, l'équivalent en sang de trois Blessures de l'utilisateur est nécessaire pour le réactiver. | `ADE II 04 l.172` |
| 100 | L'objet tire sa puissance d'un farfadet capturé, piégé à l'intérieur d'un ornement imposant ou d'un énorme pommeau. Il est retenu prisonnier par magie, mais peut effectuer un Test de Crochetage Difficile (-20) avec une Dex de 58 une fois par jour. S'il réussit, il prend temporairement le contrôle. Il est toujours piégé physiquement à l'intérieur de l'artefact, mais un bruit métallique se fait entendre tandis qu'il lutte contre ses liens. Au cours des 24 prochaines heures, il peut essayer de lancer trois sorts du Domaine de la Vie à avec une FM de 47. Il choisit les sorts les plus gênants susceptibles d'humilier le porteur (comme soigner un adversaire pendant le combat). Les farfadets sont capricieux et cruels ; s'il est libéré, il peut décider de tourmenter ses sauveurs. | `ADE II 04 l.179` |
| 101–111 | L'énergie magique est faiblement liée à l'artefact. Chaque fois qu'il est utilisé, le porteur doit effectuer un Test de Focalisation Accessible (+20). S'il échoue, le porteur doit effectuer un lancer sur le Tableau des Incantations Imparfaites Mineures (WFJDR, page 234), car la magie sauvage s'évapore. Les Personnages sans la Compétence Focalisation échouent automatiquement ce Test. | `ADE II 04 l.180` |
| 112–129 | L'objet est entouré d'énergie magique. Si quelqu'un lance un sort dans un rayon de 10 mètres du porteur, cette personne subit les Vents Tourbillonnants (WFJDR, page 238). | `ADE II 04 l.181` |
| 130–137 | L'énergie magique est à peine liée à l'artefact. Chaque fois qu'il est utilisé, le porteur doit effectuer un Test de Focalisation Intermédiaire (+0). S'il échoue, le porteur doit effectuer un lancer sur le Tableau des Incantations Imparfaites Mineures (WFJDR, page 234), car la magie sauvage s'évapore. Les Personnages sans la Compétence Focalisation échouent automatiquement ce Test. | `ADE II 04 l.182` |
| 138–140 | Un gros morceau de malepierre a été utilisé pour la création de cet artefact. Ce dernier est une source de Corruption Modérée (WFJDR, page 182). | `ADE II 04 l.183` |

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesparticularites-et-maledictions-ade-ii-04)

---

## Armes magiques — ADE II 04

### Règle

#### Les armes magiques › Ce qu'elles ont toutes

- **Elles blessent** ce que seule la magie blesse, comme une créature *Éthérée*. (ADE II 04 l.214)
- **Un même Atout reçu deux fois** ne se cumule pas. (ADE II 04 l.216)
- **L'utilisateur** se bat avec l'arme. **Le porteur** l'a seulement sur lui. (ADE II 04 l.212)

#### Les armes magiques › Quelle arme

| 1d100 | Arme |
|---|---|
| 01–50 | Arme simple |
| 51–60 | Dague |
| 61–65 | Rapière |
| 66–68 | Hallebarde |
| 69–72 | Lance |
| 73–75 | Épée bâtarde |
| 76–78 | Grande hache |
| 79–83 | Marteau de guerre |
| 84–85 | Zweihänder |
| 86–90 | Hache de lancer |
| 91–98 | Arc |
| 99–00 | Arbalète |

(ADE II 04 l.193-203)

#### Les armes magiques › Quelle capacité

| 1d100 | Capacité |
|---|---|
| 01–19 | **Touchée par les Vents** : rien de plus |
| 20–23 | **Dissimulée dans l'ombre** : les armures non magiques ne protègent pas |
| 24–27 | **Embrasée** : 1 État *En flammes* à une cible inflammable |
| 28–31 | **Funeste** : l'utilisateur inflige *Peur (1)* |
| 32–35 | **D'argent vif** : Atout *Rapide*. À distance, +10 d'Initiative au combat |
| 36–39 | **Taillée dans la rage** : dégainée, elle met l'utilisateur en *Frénésie* |
| 40–43 | **Robuste** : le porteur ignore ses États *Exténué* en se battant avec elle. Atout *Incassable* |
| 44–47 | **Liée au destin** : un Avantage au début de chaque Round de combat |
| 48–51 | **De colère implacable** : Talents *Coup puissant*, *Frappe assommante* et *Frappe blessante*. À distance, *Tireur d'élite*, *Tireur embusqué* et *Tir rapide* |
| 52–54 | **De sorcellerie inflexible** : Atout *Précise* |
| 55–57 | **Déroutante** : 1 État *Surpris* à qui elle blesse |
| 58–60 | **D'aplomb** : le porteur ne craint pas la Peur, et a +2 DR contre la Terreur |
| 61–63 | **De l'immense gueule du loup** : Atout *Dévastatrice* |
| 64–66 | **D'habileté et de ruse** : +20 de Capacité de Combat ou de Tir |
| 67–69 | **De sel et de saumure** : une Action gratuite au premier Round de chaque combat. Atout *Rapide* |
| 70–72 | **De plaies atroces** : Atout *Dévastatrice* |
| 73–75 | **De crocs et de griffes** : une créature *Bestiale* fait un Test de Force Mentale Complexe (−10) avant d'attaquer l'utilisateur |
| 76–78 | **Du bannissement le plus profond** : l'utilisateur compte 3 Avantages de plus face au Trait *Instable* |
| 79–81 | **De matière excessive** : Atouts *Assommante* et *Taille* |
| 82–84 | **De mort languissante** : ses blessures sont des Blessures Purulentes |
| 85–87 | **Du bord le plus tranchant** : Atouts *Empaleuse*, *Perforante* et *Taille* |
| 88–90 | **De fléau** : Blessures doublées contre une créature tirée au sort |
| 91–92 | **De coupure infinie** : 2 Blessures de plus à chaque coup qui en fait |
| 93–94 | **D'or vif** : Atouts *Perforante*, *Précise* et *Rapide* |
| 95–96 | **De blessure grave** : sur un Critique, inverse les dés si c'est pire pour la victime |
| 97–98 | **D'apparence évolutive** : à chaque Round, un Atout au choix entre *Empaleuse*, *Perforante*, *Précise*, *Rapide* et *Taille* |
| 99 | **Lame du givre** : Blessures doublées, plus 4. À distance, ce sont 1d10 munitions |
| 00 | **Légendaire** : lance deux fois. Cinq capacités au plus, sans doublon |

(ADE II 04 l.218-251)

#### Les armes magiques › Son histoire

**L'arme est peut-être connue.** Le porteur ne le découvre que par un Test de Savoir (Histoire) Difficile (−20), ou par des recherches. (ADE II 04 l.256)

| 1d100 | Histoire |
|---|---|
| 01–17 | Aucune |
| 18–29 | **Usée** : un Défaut entre *Bâclé*, *Laid* et *Peu fiable* |
| 30–37 | **Main de maître** : un Atout entre *Léger*, *Pratique*, *Raffiné* et *Solide* |
| 38–44 | **Brandie par un tyran** : *Préjugés* des champions du peuple |
| 45–51 | **Hérétique** : *Animosité* des sigmarites, ou des ulricains |
| 52–56 | **Ensorcelée**, 1d10. 1 : Corruption mineure. 2 à 5 : une Particularité, en ajoutant 40 au lancer. 6 à 10 : *Animosité* de qui la reconnaît |
| 57–73 | **Glorieuse** : qui la respecte te traite comme d'un Échelon au-dessus du sien pour Intimidation, Commandement et Charme |
| 74–80 | **Tristement célèbre** : la *Haine* d'une espèce, 1d10. 1 fimir, 2 elfes noirs, 3 dragons, 4 démons, 5–6 fidèles d'un dieu du Chaos, 7–8 vampires et nécromanciens, 9–10 nains |
| 81–89 | **Héritage** : une riche famille veut la racheter |
| 90–96 | **Recherchée** par le groupe de son ancien propriétaire |
| 97–00 | Lance deux fois |

(ADE II 04 l.260-273)

**Ces effets** ne touchent que ceux qui reconnaissent l'arme sans te connaître, ou qui se méfient déjà de toi. (ADE II 04 l.256)

### Preuves

> « Si vous avez besoin de générer une arme magique aléatoirement, effectuez un lancer sur le tableau ci-contre pour déterminer le type d'arme. » — `ADE II 04 l.191`

Tableau des armes magiques (`ADE II 04 l.193-203`). La page source a perdu ses plages au découpage : elles se lisent au tableau de la VO (`Archives of the Empire - Vol II/06 - A Touch of Magic- Magical Items and Artifice.md` l.204-212).

| d100 | Résultat |
|---|---|
| 01–50 | Arme simple |
| 51–60 | Dague |
| 61–65 | Rapière |
| 66–68 | Hallebarde |
| 69–72 | Lance |
| 73–75 | Épée bâtarde |
| 76–78 | Grande hache |
| 79–83 | Marteau de guerre |
| 84–85 | Zweihänder |
| 86–90 | Hache de lancer |
| 91–98 | Arc |
| 99–00 | Arbalète |

> « Les armes magiques ont souvent une histoire riche, avec leurs propres nom et influence. Si les Personnages trouvent une arme magique, le MJ doit effectuer un lancer sur le tableau suivant pour voir si elle a une réputation. Le Personnage qui est en possession de la lame n'en saura rien à moins de réussir un Test de **Savoir (Histoire) Difficile (–20)** ou consacrer du temps à faire des recherches sur son histoire. Certains effets psychologiques peuvent découler de ce tableau. Ces effets ne s'appliquent qu'à ceux qui reconnaissent l'arme, mais ne connaissent pas le porteur, ou s'en méfient déjà. » — `ADE II 04 l.256`

Tableau de l'histoire des armes magiques (`ADE II 04 l.260-273`) :

| d100 | Historique de l'arme | Réf |
|---|---|---|
| 01–17 | « L'arme n'a aucune importance historique particulière. » | `ADE II 04 l.263` |
| 18–29 | « Usée : l'arme a été émoussée et abîmée après de longues années d'utilisation et de mauvais traitements. Choisissez un Défaut dans la liste suivante et appliquez-le à l'arme : Bâclé, Laid ou Peu fiable. » | `ADE II 04 l.264` |
| 30–37 | « Forgée de main de maître : cette arme a été fabriquée par un artisan mage de renom, comme Volans, l'homme qui a aidé Teclis à fonder les Collèges de Magie, ou le grand Hagmar Wyrmschlager. Choisissez un Atout dans la liste suivante et appliquez-le à l'arme : Léger, Pratique, Raffiné ou Solide. » | `ADE II 04 l.265` |
| 38–44 | « Brandie par un tyran : cette arme était autrefois utilisée par un régent cruel et vil du Vieux Monde. Les Agitateurs, Vérénéens et autres champions du peuple peuvent se souvenir de cet objet comme d'un symbole d'horrible injustice. Si tel est le cas, ils ont un Préjugé envers le porteur (WFJDR, page 190). » | `ADE II 04 l.266` |
| 45–51 | « Hérétique : cette arme est désormais associée à une faction précise de l'Ère des guerres et symbolise la séparation entre les Sigmarites et les Ulricains. Choisissez si l'arme représente un affront pour les Sigmarites ou les Ulricains. Ces individus ressentent de l'Animosité pour le porteur (WFJDR, page 190). » | `ADE II 04 l.267` |
| 52–56 | « Ensorcelée : un nécromancien ou un sorcier impie a autrefois brandi cette arme. Même si celle-ci n'est pas véritablement corrompue, elle pourrait être perçue comme telle. Lancez 1d10 pour déterminer l'effet. 1 : cette arme compte comme une source de Corruption mineure. 2–5 : générez une Particularité ou une Malédiction supplémentaire en effectuant un lancer sur le Tableau Particularités et Malédictions (voir page 56) et en ajoutant +40 au résultat. 6–10 : ceux qui reconnaissent l'arme ressentent de l'Animosité à l'encontre du porteur. » | `ADE II 04 l.268` |
| 57–73 | « Prête au combat : cette arme s'est distinguée au cours d'une illustre bataille contre l'un des nombreux ennemis de l'Empire. Peut-être a-t-elle fait tomber des têtes de skavens à la bataille des Collines hurlantes, fait voler des squelettes en mille morceaux pendant les Guerres des Vampires ou vaincu des nuées de gobelins à la suite de Grom la Panse. Ceux qui reconnaissent et respectent l'origine de l'arme traitent son porteur comme s'il avait un Échelon de Statut (WFJDR, page 49) supérieur au leur (Or au maximum) pour les Tests d'Intimidation, de Commandement et de Charme. » | `ADE II 04 l.269` |
| 74–80 | « Tristement célèbre : cette arme a autrefois vaincu le puissant champion d'une espèce hostile connue pour sa rancune et qui se rappelle encore parfaitement cet événement. Certains membres de l'espèce qui reconnaissent l'arme deviennent sujets à la Haine envers le porteur (WFJDR, page 190). Lancez un d10 pour déterminer qui déteste l'arme : 1 : fimir, 2 : elfes noirs, 3 : dragons, 4 : démons, 5–6 : les fidèles mortels d'un dieu du Chaos à déterminer, 7-8 : vampires et nécromanciens, 9-10 : nains. Les autres membres de cette espèce n'y prêtent pas attention, ou gardent une rancœur envers leur champion vaincu. » | `ADE II 04 l.270` |
| 81–89 | « Héritage : cette arme appartenait autrefois à une famille riche et puissante. Celle-ci se montrerait sûrement très généreuse pour la récupérer, mais pourrait tout aussi bien ne pas apprécier qu'on refuse de la lui vendre. » | `ADE II 04 l.271` |
| 90–96 | « Recherchée : l'ancien propriétaire de cette arme fait partie d'un groupe d'aventuriers mercenaires. Tout juste revenus de leur dernière mission, ils sont désormais à la recherche de l'arme perdue. » | `ADE II 04 l.272` |
| 97–00 | « Chargée d'histoire : faites deux jets sur ce tableau. » | `ADE II 04 l.273` |

> « Notez que certains effets sont décrits comme s'appliquant à un « utilisateur » et d'autres à un « porteur ». L'utilisateur est une personne se servant activement de l'objet comme arme principale en combat, tandis qu'un porteur le transporte dans sa main ou au fourreau. » — `ADE II 04 l.212`

> « Toutes les armes magiques peuvent blesser les créatures normalement immunisées aux attaques non magiques, telles que celles dotées du Trait de créature Éthéré. » — `ADE II 04 l.214`

> « Certaines capacités magiques accordent des Atouts supplémentaires à l'arme. Ces Atouts ne sont pas cumulables. Par exemple, si une arme avec l'Atout Rapide obtient à nouveau cet Atout de manière différente, elle n'inflige pas de pénalité de –20 pour se défendre contre l'attaque. » — `ADE II 04 l.216`

Tables et profils : `ADE II 04 l.193-203`, `ADE II 04 l.218-251`, `ADE II 04 l.260-273`.

Le tableau des armes a perdu ses bandes 01–75 à la conversion de la VF (`ADE II 04 l.197-203`) ; elles viennent de la VO, `Source/Archives of the Empire - Vol II/06 - A Touch of Magic- Magical Items and Artifice.md`, lignes 207 à 212.

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesarmes-magiques-ade-ii-04)

---

## Flèches et carreaux magiques — ADE II 04

### Règle

#### Les armes magiques › Les munitions

| 1d100 | Munition |
|---|---|
| 01–54 | **Flèche magique** : +1 Dégât, et blesse ce que seule la magie blesse |
| 55–74 | **De puissance** : si elle inflige des Dégâts, 1d10 de plus, sans compter l'armure ni l'Endurance |
| 75–91 | **De vol infaillible** : +30 de Capacité de Tir |
| 92–00 | **De grêle funeste** : devient 1d10 flèches en vol, chacune avec son attaque et ses Dégâts, sur la cible ou à 1,50 mètre d'elle, dans ta ligne de vue |

(ADE II 04 l.282-287)

**Une flèche qui touche est détruite.** Ratée, elle se retrouve à 90 %, ou à 50 % au plus dans la pierraille ou le marais. (ADE II 04 l.278)

### Preuves

> « La fabrication d'armes magiques est extrêmement rare, mais la création de munitions magiques l'est encore plus. Enchanter des pointes de flèche est délicat, et les flèches se cassent ou se perdent facilement. Une flèche magique est détruite si elle touche sa cible. Les flèches qui manquent leurs cibles peuvent généralement être récupérées intactes. Il y a 90 % de chances que cela se produise dans des conditions propices, mais cette probabilité est réduite à 50 % ou moins si le terrain est rocheux ou marécageux. » — `ADE II 04 l.278`

Tables et profils : `ADE II 04 l.282-287`.

---

## Enchantements temporaires — ADE II 04

### Règle

#### Les armes magiques › L'enchantement qui s'efface

**Le MJ décide quand un objet en gagne un** : la Flamme éternelle d'Ulric à Middenheim, un dieu, le sang d'un monstre. (ADE II 04 l.291, ADE II 04 l.293)

1. **Lance 1d100 sur la table de l'objet**, et divise le résultat par deux. (ADE II 04 l.293)
2. **L'effet dure 1d100 jours.** (ADE II 04 l.293)

### Preuves

> « Le MJ doit choisir les situations pouvant entraîner un enchantement temporaire sur un objet. À titre indicatif, de tels enchantements ne durent généralement pas plus de 1d100 jours et sont rarement aussi puissants que leur version définitive. Pour déterminer les effets d'un enchantement temporaire, effectuez un lancer sur le tableau associé, mais divisez résultat du dé par deux. L'effet ne dure que 1d100 jours. » — `ADE II 04 l.293`

> « Il obtient 82. Normalement, sa hache recevrait l'effet De mort languissante. Cependant, le résultat est divisé et tombe à 41 : une lame robuste. » — `ADE II 04 l.295`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesenchantements-temporaires-ade-ii-04)

---

## Créature aléatoire — ADE II 04

### Règle

#### Une créature au hasard › Tirer une créature

Pour l'arme de fléau et l'anneau de protection. (ADE II 04 l.120, ADE II 04 l.245, ADE II 04 l.469)

| 1d100 | Créature |
|---|---|
| 01–19 | Gobelins et snotlings |
| 20–29 | Orcs |
| 30–32 | Démons de Tzeentch |
| 33–35 | Démons de Nurgle |
| 36–38 | Démons de Khorne |
| 39–40 | Démons de Slaanesh |
| 41–55 | Tous les démons |
| 56–58 | Hommes-bêtes |
| 59–62 | Squelettes et zombies |
| 63–65 | Morts-vivants éthérés |
| 66–69 | Skavens |
| 70–73 | Vampires |
| 74–75 | Hommes-lézards |
| 76–78 | Trolls |
| 79–81 | Humains |
| 82 | Halflings |
| 83 | Ogres |
| 84 | Nains |
| 85 | Elfes |
| 86 | Géants |
| 87–88 | Farfadets, dryades, lémures, hommes-arbres |
| 89–90 | Bêtes, avec le Trait *Bestial* |
| 91 | Araignées |
| 92 | Mutants |
| 93 | Fidèles, avec les Talents *Béni* ou *Invocation* |
| 94 | Lanceurs de sorts |
| 95 | Araignées géantes |
| 96 | Manticores, chimères |
| 97 | Pégases |
| 98 | Griffons, hippogriffes, demi-griffons |
| 99 | Dragons |
| 00 | Jabberslythes |

(ADE II 04 l.122-133)

### Preuves

> « De nombreux effets magiques s'appliquent uniquement à un type de Créature spécifique. Lors de la détermination d'une créature précise pour ces effets magiques, effectuez un lancer sur le tableau ci-dessous. » — `ADE II 04 l.120`

| d100 | Résultat | Réf |
|---|---|---|
| 0–19 | Gobelins et snotlings | `ADE II 04 l.124` |
| 20–29 | Orcs | `ADE II 04 l.125` |
| 30–32 | Démons de Tzeentch | `ADE II 04 l.126` |
| 33–35 | Démons de Nurgle | `ADE II 04 l.127` |
| 36–38 | Démons de Khorne | `ADE II 04 l.128` |
| 39–40 | Démons de Slaanesh | `ADE II 04 l.129` |
| 41–55 | Démons (Tous) | `ADE II 04 l.130` |
| 56-58 | Hommes-bêtes | `ADE II 04 l.131` |
| 59-62 | Squelettes et zombies | `ADE II 04 l.124` |
| 63-65 | Morts-vivants éthérés | `ADE II 04 l.125` |
| 66-69 | Skavens et leurs infâmes semblables | `ADE II 04 l.126` |
| 70-73 | Vampires | `ADE II 04 l.127` |
| 74-75 | Hommes-lézards | `ADE II 04 l.128` |
| 76-78 | Trolls | `ADE II 04 l.129` |
| 79-81 | Humains | `ADE II 04 l.130` |
| 82 | Halflings | `ADE II 04 l.131` |
| 83 | Ogres | `ADE II 04 l.124` |
| 84 | Nains | `ADE II 04 l.125` |
| 85 | Elfes | `ADE II 04 l.126` |
| 86 | Géants | `ADE II 04 l.127` |
| 87-88 | Farfadets, dryades, lémures, hommes arbres | `ADE II 04 l.128` |
| 89-90 | Bêtes* | `ADE II 04 l.129` |
| 91 | Araignées | `ADE II 04 l.130` |
| 92 | Mutants | `ADE II 04 l.131` |
| 93 | Véritables fidèles** | `ADE II 04 l.124` |
| 94 | Lanceurs de sorts*** | `ADE II 04 l.125` |
| 95 | Araignées géantes | `ADE II 04 l.126` |
| 96 | Manticores, chimères | `ADE II 04 l.127` |
| 97 | Pégases | `ADE II 04 l.128` |
| 98 | Griffons, hippogriffes, demigriffons | `ADE II 04 l.129` |
| 99 | Dragons | `ADE II 04 l.130` |
| 00 | Jabberslythes | `ADE II 04 l.131` |

> « \*Créatures avec le Trait Bestial \*\*Créatures avec les Talents Béni ou Invocation \*\*\*Créatures avec les Talents Magie des Arcanes, Magie mineure ou Sorcier ! ou le Trait Lanceur de sorts. » — `ADE II 04 l.133`

Tables et profils : `ADE II 04 l.245`, `ADE II 04 l.469`, `ADE II 04 l.122-133`.

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquescreature-aleatoire-ade-ii-04)

---

## Armures magiques — ADE II 04

### Règle

#### Les armures magiques › Ce qu'elles ont toutes

- **Premier dégât du jour** : une pièce ignore le premier dégât qui l'abîmerait, comme l'Atout *Taille* ou une Déviation critique. (ADE II 04 l.349)
- **Elles protègent** des attaques qui ignorent une armure non magique. (ADE II 04 l.349)
- **Une capacité ne vaut** qu'à l'endroit couvert par sa pièce, sauf si elle exige l'armure complète. (ADE II 04 l.353)

#### Les armures magiques › Quelle pièce

| 1d100 | Pièce |
|---|---|
| 01–03 | Chausses de mailles |
| 04–10 | Cotte de mailles |
| 11–15 | Coiffe de mailles |
| 16–20 | Chemise de mailles |
| 21–25 | Cotte et chausses de mailles |
| 26–35 | Cotte, chausses et coiffe de mailles |
| 36–38 | Veste de cuir |
| 39–41 | Justaucorps de cuir |
| 42–45 | Jambières de cuir |
| 46–48 | Calotte de cuir |
| 49–51 | Plastron de cuir |
| 52–54 | Veste, jambières, calotte et plastron de cuir |
| 55–70 | Plastron |
| 71–75 | Heaume ouvert |
| 76–80 | Brassards |
| 81–85 | Jambières d'acier |
| 86–90 | Heaume |
| 91–00 | Armure de plates complète |

(ADE II 04 l.308-320)

#### Les armures magiques › À la taille de qui

**Lance 1d10 deux fois**, une pour la race, une pour la taille. (ADE II 04 l.322)

| 1d10 | Race | Taille |
|---|---|---|
| 1 | Humain | Très petite |
| 2–3 | Humain | Petite |
| 4–5 | Humain | Moyenne |
| 6–7 | Elfe | Moyenne |
| 8–9 | Nain | Grande |
| 10 | Halfling | Très grande |

(ADE II 04 l.326-337)

- **Des mailles** s'adaptent un peu. **De la plate** ne va qu'à la bonne taille. (ADE II 04 l.306)
- **Trop grande** : portable, à 1 Encombrement de plus par pièce. (ADE II 04 l.306)
- **Un bon forgeron**, au mieux instruit en magie, peut l'ajuster sans l'abîmer. (ADE II 04 l.306)

#### Les armures magiques › Quelle capacité

| 1d100 | Capacité |
|---|---|
| 01–32 | **Magique** : rien de plus |
| 33–38 | **En gromril** : le nom de sa forteresse y est gravé, et tout nain honnête voudra l'y rendre |
| 39–42 | **En ithilmar** : signée de son premier propriétaire |
| 43–44 | **Offerte** : en gromril ou en ithilmar, à la taille d'un ami des nains, avec la preuve du don |
| 45–51 | **De soulagement** : pour une Blessure Critique, l'attaquant lance deux fois et prend le plus bas |
| 52–58 | **Sans faille**, complète : en mailles, Atout *Impénétrable*. En plates, plus de *Points faibles* |
| 59–65 | **En écailles de dragon** : moitié des Dégâts de feu, et pas d'État *En flammes* |
| 66–76 | **Argentée scintillante**, complète : en pleine lumière, l'adversaire au corps à corps fait un Test d'Agilité Accessible (+20) au début du Round, ou prend 1 État *Aveuglé* |
| 77–88 | **Du farceur** : touché là, lance 1d10. Sur 10, ignore le coup |
| 89–96 | **De résilience**, complète : +5 d'Endurance |
| 97–99 | **De chance** : touché là, lance 1d10. Sur 9 ou 10, ignore le coup |
| 00 | **Légendaire** : lance deux fois. Cinq capacités au plus, sans doublon, jamais gromril et ithilmar ensemble |

(ADE II 04 l.358-371)

#### Les armures magiques › Gromril et ithilmar

- **Plates en gromril** : 3 PA au lieu de 2, et aucune Blessure Critique tant que tu n'es pas à 0 Blessure. (ADE II 04 l.343)
- **Ithilmar** : 2 Encombrement de moins par pièce, au moins 0. (ADE II 04 l.347)
- **Des plates à la taille d'un nain** : le MJ tire leur capacité, ou les dit en gromril. À la taille d'un elfe, en ithilmar. (ADE II 04 l.341, ADE II 04 l.345)
- **Jamais du cuir** : relance. (ADE II 04 l.351)

### Preuves

> « L'influence de la taille de l'armure sur le porteur est laissée à l'appréciation du MJ. L'armure de mailles offre une certaine marge de manœuvre, mais l'armure de plates peut uniquement être portée par un individu de la bonne taille. Une armure fabriquée pour quelqu'un de grand pourrait éventuellement être portée par un individu plus petit au prix d'un Encombrement +1 pour chaque pièce de l'armure, pour représenter l'inconfort engendré. Un forgeron compétent, idéalement instruit en magie, pourrait rajuster l'armure sur mesure sans interférer avec les enchantements. » — `ADE II 04 l.306`

> « Les armures sont fabriquées sur mesure, ainsi une armure magique trouvée a peu de chance d'aller à celui qui la trouve. Si les Personnages découvrent une pièce d'armure magique, effectuez deux lancers sur le tableau suivant pour déterminer respectivement la Race et la taille pour laquelle l'armure a initialement été fabriquée. » — `ADE II 04 l.322`

> « Si les Personnages trouvent une pièce d'armure de plates magique fabriquée pour un nain, le MJ peut générer sa capacité à l'aide du *Tableau Atouts d'Armure magique* ou décider si elle est forgée à partir de gromril. » — `ADE II 04 l.341`

> « Le gromril provient de minerais météoriques. Non seulement il est rare, mais il est également particulièrement difficile à fondre et à travailler. Seuls les nains ont développé les techniques nécessaires au travail du gromril. C'est un métal solide, et les nains, avec leur sens pratique, le réservent presque exclusivement à l'armure de plates. La quasi-totalité des armures en gromril est fabriquée pour les nains, à l'exception de très rares occasions où une armure est créée pour quelqu'un d'autre. L'armure de plates en gromril confère 3 PA au lieu de 2, et immunise le porteur contre les Blessures critiques, sauf si le Personnage a déjà été réduit à 0 Blessure. » — `ADE II 04 l.343`

> « L'armure de plates magique fabriquée pour un elfe peut avoir une capacité du *Tableau d'Armure magique* ou le MJ peut décider qu'elle est forgée à partir d'ithilmar. » — `ADE II 04 l.345`

> « L'ithilmar est un métal argenté peu commun qu'on trouve uniquement dans les mines de l'Enclume de Vaul à Ulthuan. Les armures en ithilmar sont extrêmement rares en dehors des royaumes elfiques, mais des émissaires en apportent parfois comme cadeaux ou pièces d'exposition visant à promouvoir la supériorité de l'artisanat elfique. L'ithilmar est aussi résistant que l'acier, mais pèse bien moins lourd. Réduisez l'Encombrement de toutes les pièces d'ithilmar de 2 jusqu'à un minimum de 0. » — `ADE II 04 l.347`

> « L'ensemble d'une armure magique est imprégné d'enchantements servant à la rendre plus résistante aux dégâts. Chaque fois qu'une pièce d'armure magique reçoit des dégâts pour la première fois de la journée, par exemple infligés par l'Atout Taille ou une Déviation critique (**WFJDR**, voir p. 299), ignorez-les. L'armure magique protège également des attaques qui ignorent les protections des armures non magiques. » — `ADE II 04 l.349`

> « Une armure en cuir ne peut pas être en gromril ou en ithilmar. Effectuez un nouveau lancer si le jet impliquait une pièce d'armure en cuir. » — `ADE II 04 l.351`

> « **Remarque :** certains effets requièrent que l'armure soit complète pour s'activer, tandis que d'autres s'appliquent à une seule pièce, comme un casque ou des chausses. L'effet magique d'une pièce ne s'applique que si le coup frappe à l'endroit où la pièce est portée. » — `ADE II 04 l.353`

Tables et profils : `ADE II 04 l.308-320`, `ADE II 04 l.326-337`, `ADE II 04 l.358-371`.

---

## Boucliers magiques — ADE II 04

### Règle

#### Les armures magiques › Les boucliers

**Tous protègent** des attaques qui ignorent une armure non magique. (ADE II 04 l.385)

| 1d100 | Bouclier |
|---|---|
| 01–64 | Bouclier |
| 65–89 | Grand bouclier |
| 90–00 | Targe |

(ADE II 04 l.380-383)

| 1d100 | Capacité |
|---|---|
| 01–45 | **Magique** : rien de plus |
| 46–56 | **En ithilmar** : 1 Encombrement de moins, au moins 0 |
| 57–68 | **En gromril** : +1 à l'Atout *Protectrice* |
| 69–75 | **De Ptolos** : +2 à l'Atout *Protectrice* contre les projectiles |
| 76–88 | **De sort** : un Projectile magique contre toi échoue sur 30 ou moins à 1d100. +3 DR pour en dissiper un |
| 89–00 | **Enchanté** : son Atout *Défensive* donne +3 DR |

(ADE II 04 l.389-396)

### Preuves

> « Comme l'armure magique, tous les boucliers magiques protègent également des attaques qui ignorent l'armure non magique. D'autres capacités peuvent s'appliquer au bouclier. Effectuez un lancer sur le tableau pour déterminer la capacité. » — `ADE II 04 l.385`

Tables et profils : `ADE II 04 l.380-383`, `ADE II 04 l.389-396`.

---

## Parchemins — ADE II 04, VDM 12

### Règle

#### Les parchemins › S'en servir

1. **Prends une Action** : brandis-le et lis-le à voix haute. (ADE II 04 l.420, ADE II 04 l.422)
2. **Fais un Test de Langue (Magick) Intermédiaire (+0).** S'il est écrit pour un non-sorcier, Test de Langue Difficile (−20), dans la langue du parchemin. (ADE II 04 l.420)
3. **Réussi** : le sort part, et le parchemin est détruit. (ADE II 04 l.422)
4. **Raté** : rien, et tu peux réessayer aux Rounds suivants. (ADE II 04 l.422)

**L'Incantation Imparfaite** reste possible, mais toujours comme avec un Composant. (ADE II 04 l.424)

#### Les parchemins › Quel sort

**Lance deux fois** : le Domaine, puis le NI maximum. Le MJ choisit le sort du Domaine au NI le plus proche, sans le dépasser. S'il n'y en a pas, prends le sort au NI le plus bas. (ADE II 04 l.402)

| 1d100 | Domaine | NI maximum |
|---|---|---|
| 01–03 | Magie mineure | 0 |
| 04–25 | Arcane | 1 |
| 26–33 | Bête | 2 |
| 34–41 | Mort | 3 |
| 42–49 | Feu | 4 |
| 50–57 | Cieux | 5 |
| 58–65 | Métal | 5 |
| 66–73 | Vie | 6 |
| 74–81 | Lumière | 7 |
| 82–89 | Ombres | 8 |
| 90 | Magie naturelle | 9 |
| 91–93 | Sorcellerie | 9 |
| 94–96 | Démonologie | 10 |
| 97–99 | Nécromancie | 11 |
| 00 | Chaos, n'importe quel dieu | 12 |

(ADE II 04 l.404-415)

#### Les parchemins › La Corruption

- **Magie naturelle** : Corruption mineure. (ADE II 04 l.418) <!-- id: parcheminnaturelle -->
- **Démonologie, Nécromancie, Sorcellerie ou Chaos** : Corruption modérée. (ADE II 04 l.418) <!-- id: parcheminnoir -->
- **Sorcellerie** : Exposition mineure à la Corruption. (VDM 12 l.61) <!-- remplace: parcheminnaturelle -->
- **Démonologie, Nécromancie ou Chaos** : Exposition modérée. (VDM 12 l.61) <!-- remplace: parcheminnoir -->

#### Les parchemins › En écrire un

**Entre deux aventures**, avec l'Activité *Artisanat*, comme tout objet magique. (VDM 12 l.73)

**En pleine aventure** : (VDM 12 l.73)

1. **Aie le sort**, en mémoire ou dans un grimoire, de quoi écrire et le Talent *Lire/Écrire*. (VDM 12 l.75, VDM 12 l.76, VDM 12 l.77)
2. **Réunis 20 DR** par un Test étendu de Savoir (Magie) Intermédiaire (+0), un par minute. (VDM 12 l.78)
3. **Lance le sort sans Incantation Imparfaite.** Tu peux focaliser. Réussi, il est sur le parchemin et ne part pas. Raté, le parchemin est détruit. (VDM 12 l.79)

#### Les parchemins › Y mettre un rituel

1. **Aie le rituel**, en mémoire ou dans un grimoire, le Talent *Lire/Écrire*, et ses Conditions et Composants. (VDM 12 l.104, VDM 12 l.105, VDM 12 l.106)
2. **Réunis 40 DR** par un Test étendu d'Art (Écriture) Intermédiaire (+0). (VDM 12 l.107)
3. **Lance-le à NI doublé**, sans Incantation Imparfaite. Raté, le parchemin est détruit, et le rituel peut avoir d'autres suites. (VDM 12 l.108)

### Preuves

> « De nombreuses autres espèces ou cultures pourraient néanmoins produire un travail de qualité similaire. » — `ADE II 04 l.15`

### Tableau des parchemins

> « Le premier jet indique de quel Domaine provient le sort, tandis que le second détermine le Niveau d'Incantation maximum du sort. » — `ADE II 04 l.402`

> « Si les NI d'un Domaine sont trop bas, prenez le sort avec le NI le plus bas. » — `ADE II 04 l.402`

| d100 | Domaine | NI max |
|---|---|---|
| 01–03 | Magie Mineure | 0 |
| 04–25 | Arcane | 1 |
| 26–33 | Bête | 2 |
| 34–41 | Mort | 3 |
| 42–49 | Feu | 4 |
| 50–57 | Cieux | 5 |
| 58–65 | Métal | 5 |
| 66–73 | Vie | 6 |
| 74–81 | Lumière | 7 |
| 82–89 | Ombres | 8 |
| 90 | Magie naturelle | 9 |
| 91–93 | Sorcellerie | 9 |
| 94–96 | Démonologie | 10 |
| 97–99 | Nécromancie | 11 |
| 00 | Chaos (n'importe quel dieu du Chaos) | 12 |

### Lire un parchemin

> « Utiliser un parchemin qui produit un sort du Domaine de la Magie naturelle compte comme une source de Corruption mineure. Utiliser un parchemin qui produit un sort des Domaines de la Démonologie, Nécromancie, Sorcellerie ou Chaos compte comme une source de Corruption modérée. » — `ADE II 04 l.418`

> « Pour lancer le sort, l'utilisateur doit brandir le parchemin et lire les mots de commande, puis réussir un Test de **Langue (Magick) Intermédiaire (+0)**. Si le parchemin est destiné à un non-sorcier, l'utilisateur doit réussir un Test de **Langue Difficile (–20)** dans la langue employée sur le parchemin. » — `ADE II 04 l.420`

> « Effectuer ce Test est une Action. Si l'utilisateur réussit le Test, il lance le sort et le parchemin est détruit. S'il échoue, rien ne se passe et il peut réessayer lors des Rounds suivants. » — `ADE II 04 l.422`

> « Lancer un sort à partir d'un parchemin peut entraîner des Incantations Imparfaites, mais les parchemins sont conçus dans des conditions contrôlées de telle sorte que les sorts contenus à l'intérieur agissent toujours comme s'ils étaient lancés avec des composants » — `ADE II 04 l.424`

> « L'utilisation d'un parchemin qui produit un Sort du Domaine de la Sorcellerie est considérée comme une source d'Exposition Mineure à la Corruption. Ceux qui provoquent un Sort du Domaine de la Démonologie, de la Nécromancie ou de la Magie du Chaos équivalent à une source d'Exposition Modérée à la Corruption. Voir **WFJDR**, page 182 pour plus d'information sur la Corruption. » — `VDM 12 l.61`

> « Il est possible de créer des parchemins en entreprenant l'Activité *Artisanat* comme cela est expliqué dans **Archives de l'Empire Vol. II**. Un lanceur de sorts peut également créer un parchemin en cours de partie selon le procédé suivant : » — `VDM 12 l.73`

> « Il doit avoir accès au Sort qu'il souhaite lier, grâce à sa mémoire ou à l'aide d'un grimoire. » — `VDM 12 l.75`

> « Il doit posséder un nécessaire d'écriture et un parchemin ou du papier vélin. » — `VDM 12 l.76`

> « Il doit effectuer un Test étendu de **Savoir (Magie) Intermédiaire (+0)**, totalisant 20 DR (chaque Test dure 1 minute). » — `VDM 12 l.78`

> « Il doit lancer le Sort sans Incantation Imparfaite et peut se servir de la Focalisation. S'il réussit, le Sort n'est pas lancé, mais est correctement inscrit sur le parchemin. S'il échoue, le parchemin est détruit. » — `VDM 12 l.79`

> « Il doit avoir accès au Rituel qu'il souhaite lier, grâce à sa mémoire ou à l'aide d'un grimoire. » — `VDM 12 l.104`

> « Il doit respecter les Conditions et les Composants requis. » — `VDM 12 l.106`

> « Il doit effectuer un Test étendu d'**Art (Écriture) Intermédiaire (+0)**, totalisant 40 DR. » — `VDM 12 l.107`

> « Étant donné la difficulté de consigner un Rituel sous forme écrite, il doit le lancer sans Incantation Imparfaite et son NI est doublé. S'il réussit, le Rituel n'est pas lancé, mais est correctement inscrit sur le parchemin. S'il échoue, ce dernier est détruit, ce qui peut engendrer d'autres conséquences selon le Rituel. » — `VDM 12 l.108`

Tables et profils : `ADE II 04 l.404-415`, `VDM 12 l.77`, `VDM 12 l.105`.

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiqueslire-un-parchemin)

---

## Bâtons — ADE II 04, VDM 12

### Règle

#### Bâtons, robes et baguettes › Le bâton

- **Un bâton lié à un Domaine** : −1 au NI de ses sorts, au moins 0. (ADE II 04 l.430) <!-- 4e -->
- **Pour un sorcier des Collèges** : −1 au NI de ses sorts d'Arcane aussi. (ADE II 04 l.430) <!-- id: batonarcane -->
- **Les sorts d'Arcane** : −1 au NI, pour tout lanceur de sorts. (VDM 12 l.48) <!-- remplace: batonarcane -->
- **Pour un sort de contact**, il prolonge ton corps. (VDM 12 l.52) <!-- 4e -->
- **Le remplacer** : l'Activité *Passer commande* et 15 CO. (VDM 12 l.42) <!-- 4e -->
- **Un bâton qui attire *Dhar*** : Exposition mineure à la Corruption, et un Test par jour tant que tu le portes. (VDM 12 l.50)
- **Tu en trouves un** : lance son Domaine sur la table des parchemins, et relance Magie mineure et Arcane. (ADE II 04 l.434)
- **Jamais l'œuvre d'un maître des runes nain** : relance. (ADE II 04 l.438)

### Preuves

> « Si un lanceur de sorts utilise un bâton fait pour attirer un Vent de Magie, les sorts du Domaine correspondant ont leur NI réduit de 1 (jusqu'à un minimum de 0). Si le lanceur de sorts a été formé par un Collège de Magie, ce bénéfice s'applique également à tous les sorts d'Arcane qu'il lance. » — `ADE II 04 l.430`

> « Ces artefacts puisent de façon égale dans tous les Vents de Magie pour renforcer ces Domaines moins connus. » — `ADE II 04 l.432`

> « Si les Personnages trouvent un bâton, effectuez un lancer sur le *Tableau Domaines* de la section des parchemins (page 64) pour découvrir à quelle tradition magique il est associé (en relançant les résultats Magie Mineure ou Arcane). » — `ADE II 04 l.434`

> « Relancez le dé pour tout résultat indiquant que le bâton a été fabriqué par un maître des runes nain, car ces derniers n'ont pas le temps de façonner des artefacts aussi délicats. » — `ADE II 04 l.438`

> « Pour les lanceurs de sorts, le bâton symbolise leur pouvoir et leur fonction, tant et si bien que beaucoup d'entre eux en choisissent un quelconque, simplement pour paraître sérieux et professionnels. Le bâton inclus dans les possessions d'un Sorcier novice est un objet banal, mais lorsqu'ils finissent leur apprentissage, la plupart des magisters diplômés reçoivent un bâton enchanté de la part de leur tuteur. Les bâtons perdus ou brisés peuvent être remplacés, mais nécessitent l'Activité Passer commande et coûtent 15 CO. » — `VDM 12 l.42`

> « Tant qu'un lanceur de sorts porte un bâton enchanté, il réduit de 1 le NI des Sorts du Domaine associé, jusqu'à un minimum de 0. Ceci s'applique également à n'importe quel Sort d'Arcane qu'il lance. » — `VDM 12 l.48`

> « Les sorciers elfes peuvent créer des bâtons enchantés qui attirent plusieurs vents, à l'exception de Dhar. Les techniques employées sont jalousement gardées par les mages-forgerons de Saphery et de la Laurelorn. Autrement dit, les sorciers qui manipulent plus d'un vent doivent utiliser un bâton qui est propre à chaque vent, ou bien qui attire Dhar. Ce dernier est source d'Exposition Mineure à la Corruption (**WFJDR**, page 182) et tant que le lanceur de sorts le porte, il doit effectuer un Test contre la Corruption une fois par jour. » — `VDM 12 l.50`

> « > Pour ce qui est des sorts de contact, un bâton enchanté agit comme une extension du corps du lanceur de sorts. » — `VDM 12 l.52`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesbatons-ade-ii-04-vdm-12)

---

## Robes de sorcier — VDM 12

### Règle

#### Bâtons, robes et baguettes › La robe

| Robe | Focalisation | Prix | Enc | Rareté |
|---|---|---|---|---|
| Fonctionnelle | +1 DR | 1 CO | 1 | Rare |
| Ordinaire | +2 DR | 8 CO | 2 | Exotique |
| Élaborée | +3 DR | 30 CO | 4 | Exotique |

(VDM 12 l.11, VDM 12 l.17-21) <!-- 4e -->

- **D'un autre Domaine que le tien** : −1 DR à tes Tests d'Incantation et de Focalisation. (VDM 12 l.23)
- **Où la trouver** : ton Collège t'en donne une à chaque rang. Le marché de l'occasion est illégal. L'Activité *Artisanat* permet d'en faire une. (VDM 12 l.13)

### Preuves

> « Les robes ajoutent un bonus à n'importe quel Test de Focalisation : +1 DR pour les robes Fonctionnelles, +2 DR pour les Ordinaires et +3 DR pour celles qui sont Élaborées. » — `VDM 12 l.11`

> « Les autorités des Collèges donnent des robes aux sorciers selon leurs différents degrés de maîtrise. Un Sorcier obtient une robe Fonctionnelle, un Maître Sorcier en reçoit une Ordinaire et la robe Élaborée est offerte à un Seigneur Sorcier. Les robes d'occasion font l'objet d'un marché parfaitement illégal. Les prix et la disponibilité donnés dans le tableau ci-dessous servent d'orientation très générale. L'Activité *Artisanat* permet également de se procurer une robe. » — `VDM 12 l.13`

> « Un Sorcier de Collège, de village ou dissident qui porte une robe liée à un Domaine de Magie qu'il ne pratique pas subit −1 DR à tous ses Tests d'Incantation et de Focalisation. » — `VDM 12 l.23`

Tables et profils : `VDM 12 l.17-21`.

---

## Baguettes — ADE II 04

### Règle

#### Bâtons, robes et baguettes › Les baguettes

**Tiens-la dans ta main principale** quand tu incantes ou focalises. (ADE II 04 l.442)

| 1d100 | Baguette |
|---|---|
| 01–32 | **De jade** : portée des sorts doublée |
| 33–52 | **De jais** : durée des sorts doublée |
| 53–74 | **Tellurique** : ignore une Incantation Imparfaite Mineure, une fois par 24 heures |
| 75–95 | **Des vents** : ignore les malus des Vents Tourbillonnants pendant 1d10 Rounds, une fois par 24 heures |
| 96–00 | **Interdite** : si ton incantation rate, perds jusqu'à 3 Blessures, et gagne 1 DR par Blessure. Une fois par 24 heures |

(ADE II 04 l.444-452)

### Preuves

### Tableau des baguettes

> « Pour bénéficier des pouvoirs d'une baguette, le sorcier doit la tenir dans sa main principale lorsqu'il effectue un Test d'**Incantation** ou de **Focalisation**. » — `ADE II 04 l.442`

- **01–32** — « Baguette de jade : cette baguette augmente la portée des sorts. Doublez la portée des sorts lancés en tenant la baguette de jade. » — `ADE II 04 l.448`
- **33–52** — « Baguette de jais : cette baguette est utilisée par les lanceurs de sorts pour augmenter la durée de leurs sorts. La durée d'un sort lancé avec une baguette de jais est doublée. » — `ADE II 04 l.449`
- **53–74** — « Baguette tellurique : cette baguette aide à contrôler la dispersion des énergies magiques. Lorsqu'un lanceur de sorts l'utilise, il peut ignorer une Incantation Imparfaite Mineure lors d'un Test d'Incantation ou de Focalisation. La magie non maîtrisée est piégée dans la baguette et lentement évacuée dans la terre au cours des 24 prochaines heures. Pendant ce temps, la baguette ne peut pas être utilisée pour ignorer une autre Incantation Imparfaite Mineure. » — `ADE II 04 l.450`
- **75–95** — « Baguette des vents : la baguette est fabriquée de façon à compenser les moments où le souffle des Vents de Magie est faible. Si un lanceur de sorts se trouve dans une situation où les Vents Tourbillonnants lui infligent des modificateurs négatifs (WFJDR, page 238), il peut ignorer ces modificateurs pendant 1d10 Rounds. Après ce délai, la baguette est déchargée. 24 heures sont nécessaires pour qu'elle régénère ses réserves d'énergie magique. » — `ADE II 04 l.451`
- **96–00** — « Bâton interdit : cet artefact magique dangereux aide à focaliser les Vents de Magie en aspirant la vitalité du porteur. Si un lanceur de sorts tente de lancer un sort et échoue, il peut décider de perdre jusqu'à trois Blessures, en ajoutant +1 DR au Test d'Incantation pour chaque Blessure. Après avoir utilisé cette capacité, le Bâton interdit ne peut plus être utilisé pendant 24 heures. » — `ADE II 04 l.452`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquestableau-des-baguettes)

---

## Anneaux et talismans — ADE II 04

### Règle

#### Anneaux et talismans › Les anneaux

| 1d100 | Anneau |
|---|---|
| 01–37 | **De sort** : lance un sort, tiré comme celui d'un parchemin, sans Test de Langue. Une fois par 24 heures |
| 38–64 | **De coups** : pendant un Tour, *Coup puissant*, *Frappe assommante* ou *Frappe blessante*. Une fois par 24 heures |
| 65–81 | **Rubis de ruine** : lance *Grands feux d'U'Zhul*, trois fois par 24 heures |
| 82–00 | **De protection** : moitié des Blessures reçues d'une créature tirée au sort |

(ADE II 04 l.463-469)

**Un anneau qui lance un sort** le fait en général avec +0 DR. (ADE II 04 l.461)

#### Anneaux et talismans › Les talismans

| 1d100 | Talisman |
|---|---|
| 01–30 | **Pierre d'obsidienne** : un sort hostile contre toi échoue sur 30 ou moins à 1d100. +3 DR pour dissiper la magie hostile |
| 31–45 | **Pierre de l'aube**, fixée à une pièce d'armure : quand la pièce s'abîme, la pierre se brise à sa place |
| 46–58 | **Amulette d'opale** : la première attaque reçue fait 1d10 Blessures de moins. Une fois par 24 heures |
| 59–65 | **Graine de renaissance** : le Trait *Régénération* |
| 66–73 | **Cuivre trois-fois-béni** : 1 Dégât de moins à chaque attaque, +30 aux Tests de Résistance contre l'État *Empoisonné*, et verdit près d'un poison |
| 74–82 | **Argent vertueux** : aucune Peur, et +2 DR contre la Terreur |
| 83–00 | **Charme du voyageur** : ignore le premier État *Exténué* de la journée |

(ADE II 04 l.475-485)

### Preuves

> « De nombreux anneaux permettant à leur porteur de lancer un sort, sont souvent fabriqués pour les non-sorciers et lancent le sort avec +0 DR. » — `ADE II 04 l.459`

> « Les objets insolites sont des artefacts magiques plus rares fabriqués dans un but qui peut ne pas sembler utile d'emblée aux aventuriers. » — `ADE II 04 l.490`

### Tableau des anneaux

- **01–37** — « Anneau de sort : un anneau de sort fonctionne de la même façon qu'un parchemin et permet à son porteur de lancer un seul sort. Contrairement à un parchemin, l'anneau ne se détruit pas une fois qu'il a lancé le sort, et le porteur n'a pas besoin de réussir un Test de Langue. Déterminez le sort contenu dans un anneau de sort avec la même méthode que pour un parchemin. Lorsque le porteur lance le sort, l'anneau ne peut plus être utilisé pendant 24 heures. Les anneaux de sort sont rares dans l'Empire, et sont tous immanquablement appelés « l'Anneau de Volans » (comme s'il n'y en avait qu'un), à la grande frustration des sorciers plus avisés, car les techniques nécessaires aux sorciers humains pour fabriquer ces artefacts ont été initialement enseignées sous la supervision de Volans. » — `ADE II 04 l.465`
- **38–64** — « Anneau de coups : le porteur de cet anneau peut utiliser un pouvoir à la fois pendant un tour, puis doit patienter 24 heures avant de le réutiliser. Chaque pouvoir consiste à conférer le bénéfice de l'un des Talents suivants : coup puissant, Frappe assommante et Frappe blessante. » — `ADE II 04 l.466`
- **65–81** — « Anneau rubis de ruine : l'Anneau rubis de ruine est un type d'anneau de sort pouvant être utilisé pour lancer le sort Grands feux d'U'Zhul (WFJDR, page 248) du Domaine du Feu. Contrairement aux anneaux de sort ordinaires, un Anneau rubis de ruine peut être utilisé trois fois au cours d'une période de 24 heures. » — `ADE II 04 l.467`
- **82–00** — « Anneau de protection : ces anneaux sont enchantés pour protéger le porteur d'une Créature précise. Pour déterminer de quelle Créature il s'agit, effectuez un lancer sur le Tableau Créature aléatoire de la page 55. Les Blessures infligées au porteur par cette Créature sont divisées par deux. » — `ADE II 04 l.468`

### Tableau des talismans

- **01–30** — « Pierre d'obsidienne : ces amulettes sont enchantées pour dissiper les magies hostiles qui ciblent le porteur. Si un sort hostile cible le porteur, lancez un d100 ; si le résultat est inférieur ou égal à 30, le sort échoue. Les tentatives de dissiper la magie hostile en portant cette amulette bénéficient d'un bonus de +3 DR. » — `ADE II 04 l.479`
- **31–45** — « Pierre de l'aube : une pierre de l'aube est souvent fixée sur une pièce d'armure pour l'imprégner d'un niveau de protection supplémentaire. Si la pièce d'armure est endommagée, la pierre de l'aube se brise et permet d'ignorer les dégâts. » — `ADE II 04 l.480`
- **46–58** — « Amulette d'opale : l'amulette d'opale contient un enchantement de guérison puissant. Retirez 1d10 Blessures de la première attaque subie par le porteur. L'amulette peut uniquement être utilisée une fois toutes les 24 heures. » — `ADE II 04 l.481`
- **59–65** — « Graine de renaissance : ces amulettes ressemblent à de simples gravures sur bois, mais sont de puissants artefacts. Le porteur d'une Graine de renaissance compte comme ayant le Trait de créature Régénération (WFJDR, page 341). » — `ADE II 04 l.482`
- **66–73** — « Amulette de cuivre trois-fois-béni : cette amulette réduit les Dégâts de toutes les attaques ciblant le porteur de -1. Le porteur d'une telle amulette reçoit également un bonus de +30 aux Tests de Résistance visant à éliminer l'État Empoisonné. L'amulette devient également verte en présence de poisons. » — `ADE II 04 l.483`
- **74–82** — « Amulette d'argent vertueux : le porteur de cette amulette ne souffre pas des effets de la Peur et bénéficie d'un bonus de +2 DR aux Tests pour résister à la Terreur. » — `ADE II 04 l.484`
- **83–00** — « Charme du voyageur : ces amulettes sont souvent fabriquées par des sorciers de village et sont très appréciées des nomades, marchands ambulants, soldats et vagabonds. Ceux qui les transportent peuvent ignorer le premier État Exténué qu'ils reçoivent chaque jour. » — `ADE II 04 l.485`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquestableau-des-talismans)

---

## Objets insolites — ADE II 04

### Règle

#### Anneaux et talismans › Les objets insolites

| 1d100 | Objet |
|---|---|
| 01–15 | **Chaise percée auto-nettoyante** : +10 aux Tests de Résistance pour ne pas attraper une maladie |
| 16–22 | **Arme illusoire** : semble vraie, ne fait aucun dégât |
| 23–27 | **Luth à accordage automatique** : +10 aux Tests de Musicien (Luth) |
| 28–33 | **Sable de projection**, 4 doses : se jette comme une fléchette. À la tête, 1 État *Aveuglé* |
| 34–42 | **Décret du cinquième domaine** : qui le lit fait un Test de Perception Très difficile (−30), ou y voit le document que tu annonces |
| 43–48 | **Briquet de Dazh** : enflamme tout ce qui peut brûler |
| 49–50 | **Pierre hurlante** : ce petit crâne hurle tant qu'il voit un être vivant, Petit ou plus grand. Perception de 75 |
| 51–64 | **Bottes d'anti-pistage** : −20 aux Tests de Pistage contre toi |
| 65–69 | **Miroirs d'omnivision** : chacun montre ce que voit l'autre, jusqu'à 800 kilomètres. 70 % de chances que quelqu'un ait le second |
| 70–75 | **Tasse belliqueuse**, une fois par jour. De l'eau : ignore le premier État *Hémorragique*. De l'alcool fort : ignore la première Blessure Critique. Le sang frais d'un ennemi vaincu : 100 PX et 1 point de Corruption |
| 76–89 | **Cape elfique** : en pleine nature, −20 aux Tests de Perception et de Capacité de Tir contre toi |
| 90–00 | **Couronne de commandement** : +20 aux Tests de Commandement |

(ADE II 04 l.492-505)

### Preuves

### Tableau des objets insolites

- **01–15** — « Chaise percée auto-nettoyante : ces pièces de poterie en céramique légères sont associées à la ville de Marienburg, où la communauté elfique les offre en cadeau à leurs voisins humains. Un Personnage qui utilise régulièrement un tel dispositif obtient un bonus de +10 aux Tests de Résistance visant à éviter d'attraper une maladie. » — `ADE II 04 l.494`
- **16–22** — « Arme illusoire : occasionnellement fabriquées pour les roublards ou les comédiens, ces armes ressemblent à des vraies, mais n'infligent aucun dégât. Les armes illusoires sont généralement des dagues, mais il en existe de plus grandes, ainsi que des carquois de flèches illusoires. » — `ADE II 04 l.495`
- **23–27** — « Luth à accordage automatique : les puristes musicaux ont beau pinailler, un ménestrel en possession d'un de ces luths peut se concentrer sur sa performance sans s'inquiéter de jouer faux. Un musicien équipé d'un luth à accordage automatique bénéficie d'un bonus de +10 aux Test de Musicien (Luth). » — `ADE II 04 l.496`
- **28–33** — « Sable de projection : cette substance fine, mais abrasive, aurait été fabriquée en Ind. Elle est vendue dans de petites pochettes contenant suffisamment de sable pour quatre utilisations. Ce sable peut être jeté de la même façon qu'une fléchette. Il n'inflige pas de dégât, mais si la cible est touchée à la tête, elle subit un État Aveuglé. » — `ADE II 04 l.497`
- **34–42** — « Décret du cinquième domaine : lorsque ce petit parchemin est présenté à quelqu'un avec une explication le décrivant, qu'il s'agisse d'une licence, d'une charte ou d'une lettre de recommandation, l'interlocuteur doit effectuer un Test de Perception Très Difficile (–30). En cas d'échec, le parchemin semble correspondre exactement à la description de son propriétaire. » — `ADE II 04 l.498`
- **43–48** — « Briquet de Dazh : on raconte que ces petits morceaux de silex ont été bénis par un dieu du feu kislévite. Lorsque cet objet est mis en contact avec une matière inflammable, celle-ci s'enflamme automatiquement. » — `ADE II 04 l.499`
- **49–50** — « Pierre hurlante : la pierre hurlante est un artefact peu commun, même parmi les autres objets insolites, et a l'apparence d'un petit crâne taillé dans du granite blanc poli. Lorsqu'une créature vivante de Taille Petite ou plus grande entre dans le champ de vision de la pierre, celle-ci se met à hurler. Les cris prennent fin lorsque le crâne ne peut plus voir la créature vivante, par exemple si celle-ci sort de son champ de vision ou si les yeux du crâne sont couverts. Si quelqu'un tente de se faufiler sans se faire remarquer par le crâne, traitez ce dernier comme s'il avait une Perception de 75. » — `ADE II 04 l.500`
- **51–64** — « Bottes d'anti-pistage : ces bottes ne laissent aucune trace, ce qui rend la traque d'un Personnage qui les porte particulièrement difficile. Tous les Tests de Pistage effectués contre le Personnage subissent une pénalité de –20. » — `ADE II 04 l.501`
- **65–69** — « Miroirs d'omnivision : ces miroirs sont fabriqués par paires. Au lieu de voir sa propre réflexion dans le miroir, un Personnage voit ce qui se trouve en face du miroir associé. L'effet est annulé si les miroirs sont éloignés l'un de l'autre à plus de 800 kilomètres. Si les Personnages trouvent un miroir d'omnivision, il y a 70 % de chance que quelqu'un d'autre possède son double. » — `ADE II 04 l.502`
- **70–75** — « Tasse belliqueuse : plusieurs sinistres récipients à boisson proviennent de Norsca, et certains arrivent jusqu'à l'Empire. Leur apparence varie : certains sont taillés dans le bois tandis que d'autres sont des crânes humains rendus étanches avec du goudron et de l'argile. Ils sont généralement utilisés au début ou à la fin des combats rituels, et nombreuses sont les malheureuses victimes à avoir fait don de leur crâne pour la création d'une nouvelle tasse. Une personne peut boire dans la tasse une fois par jour. Boire de l'eau dans la tasse permet au buveur d'ignorer le premier État Hémorragique qu'il reçoit ce jour. Boire un alcool fort lui permet d'ignorer la première Blessure Critique qu'il reçoit ce jour. Boire le sang frais d'un ennemi vaincu lui accorde 100 PX et 1 point de Corruption. » — `ADE II 04 l.503`
- **76–89** — « Cape elfique : ces capes sont fabriquées par des mages elfes sylvains et apportent un excellent camouflage à leur porteur dans les environnements ruraux. Les Tests de Perception ou de Capacité de Tir effectués à l'encontre du porteur subissent une pénalité de –20. » — `ADE II 04 l.504`
- **90–00** — « Couronne de commandement : ces cercles dorés ont été fabriqués par des sorciers pour aider les commandants militaires à inspirer leurs soldats. Le porteur de la couronne de commandement bénéficie d'un bonus de +20 aux Tests de Commandement. » — `ADE II 04 l.505`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquestableau-des-objets-insolites)

---

## Artefacts nommés — ADE II 04

### Règle

#### Trouver un objet magique › Trois exemples

- **Égorgeuse** : une rapière qui ignore les PA d'une armure à *Points faibles*. (ADE II 04 l.139)
- **Maille silencieuse**, chausses, cotte et coiffe : pas de malus de Discrétion. Sous la coiffe, on ne peut que chuchoter. (ADE II 04 l.143)
- **Massue brise-tibias** : ajoute 20 au lancer d'une Blessure Critique à la jambe. (ADE II 04 l.147)

### Preuves

**Égorgeuse** :
> « Une Égorgeuse ignore les PA d'une armure ayant le Défaut Points faibles. Sinon, cette arme fonctionne comme une Rapière normale. » — `ADE II 04 l.139`

**Maille silencieuse** :
> « La Pénalité de Discrétion de -10 habituellement imposée aux pièces d'armure de maille ne s'applique pas. Cependant, les sorts utilisés pour créer cette armure ne sont pas tout à fait au point, et ceux qui portent la Coiffe ne peuvent s'exprimer qu'en chuchotant. » — `ADE II 04 l.143`

**Massue brise-tibias** :
> « Les Blessures Critiques infligées par cette arme sur les jambes d'un adversaire bénéficient d'un bonus de +20 au lancer sur la Table des Critiques. Sinon, la massue fonctionne comme une Arme simple normale. » — `ADE II 04 l.147`

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesartefacts-nommes-ade-ii-04)

---

## Pierres de pouvoir — VDM 12

### Règle

#### Les pierres de pouvoir › Laquelle

| Pierre | Vent | Collège |
|---|---|---|
| Saphir véritable | Azyr | Céleste |
| Mortegemme | Shyish | Améthyste |
| Ambrespectre | Ghur | Ambre |
| Luminante | Hysh | Lumière |
| Rubis igné | Aqshy | Flamboyant |
| Pierre d'or | Chamon | Doré |
| Cristal de brume | Ulgu | Gris |
| Vitaellum | Ghyran | Jade |

(VDM 12 l.729-738)

**La reconnaître** : avec la Seconde vue, on voit sa lueur. Elle s'éteint avec son énergie, au bout d'un an ou deux. (VDM 12 l.742)

#### Les pierres de pouvoir › S'en servir

- **Pour lancer un sort de sa couleur** : +3 DR au Test d'Incantation. Tiens-la en main. Elle se désintègre ensuite. Un Composant dans l'autre main compte aussi. (VDM 12 l.744)
- **Pour lier un élémentaire mineur**, par un rituel. Son Talent *Empreint de (Vent)* passe à la pierre. (VDM 12 l.745)
- **Pour garder un sort**, avec un élémentaire lié : la pierre absorbe un sort de sa couleur. Dis son mot de pouvoir, pierre en main, et il part sans Test, avec +0 DR. La pierre reste. (VDM 12 l.746)
- **Brisée**, elle libère l'élémentaire. Il obéit à qui l'a lié, s'il est tout près. (VDM 12 l.747)

### Preuves

> « Les pierres de pouvoir peuvent tenir dans la main. Leurs formes et couleurs varient, mais quiconque possède la Seconde Vue peut les identifier grâce à leur lueur intérieure. Celle-ci disparaît lorsque son énergie s'estompe – généralement au bout d'une année ou deux. » — `VDM 12 l.742`

> « **Lancer des Sorts :** Les pierres de pouvoir peuvent être utilisées pour améliorer de +3 DR le Test d'Incantation d'un Sort d'une couleur associée. La pierre doit être tenue dans la main du lanceur de Sorts et elle se désintègre après usage. Elle peut également être utilisée en même temps que des Composants, si le lanceur les tient dans l'autre main. » — `VDM 12 l.744`

> « **Lier des esprits :** Des élémentaires mineurs peuvent être liés à des pierres de pouvoir à l'aide du rituel page 33. Les élémentaires liés de cette manière conservent leur Talent *Empreint de (Vent)* (voir page 186), qui s'applique à présent aussi à la pierre. » — `VDM 12 l.745`

> « **Dispositifs magiques :** Une pierre de pouvoir, renfermant un élémentaire mineur lié (page 28), peut contenir un Sort de la même couleur que le vent magique utilisé pour la créer. Elle absorbe le Sort et il est gravé dans la mémoire de l'élémentaire. Pour libérer ce Sort, le lanceur doit tenir la pierre et énoncer le mot de pouvoir choisi par celui qui l'a inscrit. Ceci ne demande pas de Test d'Incantation. Le Sort fait effet comme s'il était lancé avec +0 DR et la pierre ne se désintègre pas après l'avoir libéré. Une fois lancé, l'élémentaire l'oublie. » — `VDM 12 l.746`

> « **Libérer des esprits liés :** Un élémentaire mineur lié à une pierre de pouvoir peut être libéré si elle est brisée. Il obéira au lanceur de Sorts qui l'a lié s'il se trouve à proximité, autrement il réagira comme l'entend le MJ. Les élémentaires mineurs ne vivent pas longtemps (voir page 28). » — `VDM 12 l.747`

Tables et profils : `VDM 12 l.729-738`.

---

## Préparer des potions — VDM 12

### Règle

#### Préparer une potion magique › Ce qu'il faut

- **La recette.** Elle se négocie avec qui la possède. (VDM 12 l.358)
- **Le lieu et la Compétence**, selon ta manière : (VDM 12 l.345)

| Manière | Compétence | Lieu |
|---|---|---|
| Magie | Focalisation | Laboratoire |
| Alchimie | Métier (Alchimiste) | Laboratoire |
| Apothicaire | Métier (Apothicaire) | Laboratoire |
| Herboristerie | Métier (Herboriste) | Mortier, pilon et chaudron |

(VDM 12 l.349-354)

| Laboratoire | Prix | Tests de brassage |
|---|---|---|
| Piètre | 50 CO | −1 DR |
| Ordinaire | 100 CO | Normal |
| Bon | 200 CO | +1 DR |

(VDM 12 l.356)

#### Préparer une potion magique › Les ingrédients

- **Les acheter** : dans une grande ville, de Taille et de Richesse 3 ou 4. Les autres manières que la magie paient le double. (VDM 12 l.145, VDM 12 l.362)
- **Les cueillir** : une semaine sur place, et un Test de Savoir (Herbes), à la Difficulté des ingrédients. Raté, compte une semaine de plus. (VDM 12 l.364)
- **Un alchimiste** les achète, sauf s'il a aussi Métier (Herboriste). (VDM 12 l.147)
- **Ils se gardent un mois**, ou un an pour les minéraux d'un alchimiste. (VDM 12 l.368)

#### Préparer une potion magique › Le brassage

1. **Passe trois heures par jour** au laboratoire, pendant tout le temps de création. (VDM 12 l.370)
2. **Fais le Test de brassage**, selon ta Compétence et l'Instabilité de la potion : (VDM 12 l.372)

| Avec | Mineure | Modérée | Majeure | Extrême |
|---|---|---|---|---|
| Focalisation | +40 | +20 | +0 | −10 |
| Apothicaire | +20 | +0 | −10 | −20 |
| Alchimiste | +0 | +0 | −10 | −10 |
| Herboriste | +0 | −10 | −20 | −30 |

(VDM 12 l.380-386)

3. **Ajoute les DR de création** de la potion, et +1 DR si tu as la Seconde vue. (VDM 12 l.151, VDM 12 l.372, VDM 12 l.376)
4. **Réussi** : 1d10 doses, le double sur un Critique. (VDM 12 l.389)
5. **Raté** : la cuvée est perdue, et tu le sais. (VDM 12 l.389)
6. **Maladresse** : lance 1d10, plus tes DR d'échec : (VDM 12 l.389)

| Résultat | Catastrophe |
|---|---|
| 1–3 | Potion avariée : tire un effet de détérioration |
| 4 | Brûlée. Tu sens le soufre pendant des jours |
| 5 | Verrerie cassée : 5 % du prix du laboratoire |
| 6 | Migraine : Test de Résistance Complexe (−10), ou 1 État *Empoisonné* |
| 7 | Acide : 1d10 Dégâts, et une balafre à vie sans soins dans l'heure |
| 8 | Petite explosion : 1d10 + 2 Dégâts, et 10 % du laboratoire |
| 9 | Explosion : 1d10 + 4 Dégâts, et 20 % du laboratoire |
| 10 | Feu : 30 % du laboratoire |
| 11 ou plus | Grosse explosion : 1d10 + 6 Dégâts, laboratoire détruit |

(VDM 12 l.425-435)

- **Un herboriste** n'a pas de laboratoire à perdre, seulement son chaudron. Il prend moitié des Dégâts d'une explosion. (VDM 12 l.391)
- **Un laboratoire rafistolé au rabais** : −1 DR aux Tests de brassage. (VDM 12 l.393)

### Preuves

> « **Coût des ingrédients :** prix des ingrédients pour une cuvée s'ils sont achetés sur le marché d'une grande ville par un sorcier. Les Personnages qui utilisent les Compétences Métier (Alchimiste), Métier (Apothicaire) ou Métier (Herboriste) doivent payer le double. » — `VDM 12 l.145`

> « **Emplacement des ingrédients :** environnements et milieux où se trouvent les ingrédients si le préparateur les récolte lui-même. Les préparateurs qui utilisent la Compétence Métier (Alchimiste) ne peuvent pas procéder ainsi : ils doivent les acheter, sauf s'ils maîtrisent aussi celle de Métier (Herboriste). » — `VDM 12 l.147`

> « **Difficulté de création :** difficulté des Tests pour préparer une cuvée. » — `VDM 12 l.151`

> « Pour essayer de préparer une potion, vous devez remplir les conditions listées dans le tableau ci-dessous : » — `VDM 12 l.345`

> « L'acquisition des locaux et de l'équipement requis pour un laboratoire alchimique coûte 100 CO. Un laboratoire de piètre qualité coûte 50 CO, mais impose −1 DR aux Tests de brassage. Un laboratoire de bonne qualité coûte 200 CO et donne +1 DR aux Tests de brassage. » — `VDM 12 l.356`

> « Un préparateur doit se procurer la recette de la potion qu'il souhaite créer. En obtenir une n'est pas facile – ceux qui en disposent les gardent jalousement. Son prix n'est pas fixe et il doit être négocié avec son propriétaire. Sa réputation est l'unique garantie de l'efficacité de la recette. » — `VDM 12 l.358`

> « L'étape suivante consiste à réunir les ingrédients. Ils peuvent être achetés au prix indiqué pour ceux qui se servent de l'approche magique et ceux qui utilisent les autres approches paient le double. Les ingrédients ne sont disponibles que dans de grandes communautés (de Taille et de Richesse 3 ou 4 répertoriées dans les index géographiques). » — `VDM 12 l.362`

> « L'autre solution consiste à trouver l'endroit où ils poussent naturellement, de passer une semaine à les chercher et à les récolter, et de faire un Test de Savoir (Herbes) modifié par la Difficulté des ingrédients. Si le Personnage réussit, il trouve tous les ingrédients dont il a besoin. S'il échoue, il peut essayer à nouveau en consacrant une autre semaine à leur recherche. » — `VDM 12 l.364`

> « Une fois que le préparateur a rassemblé les ingrédients nécessaires, il doit créer sa potion avant qu'ils ne se gâtent. Les alchimistes qui utilisent des minéraux disposent d'une année pour créer des potions, mais les autres préparateurs n'ont qu'un mois avant que leurs ingrédients ne se détériorent. » — `VDM 12 l.368`

> « Le brassage dure le Temps de création de la potion. Le préparateur doit passer chaque jour au moins trois heures à s'en occuper. » — `VDM 12 l.370`

> « À la fin du Temps de création, il doit faire un Test de brassage. Il s'agit d'un Test de Compétence, caractérisé par trois facteurs : l'approche du préparateur, l'Instabilité de la potion et sa Difficulté de création. » — `VDM 12 l.372`

> « Être capable de voir la magie pendant la préparation d'une potion est une aide précieuse. Ceux qui disposent du Talent Seconde vue bénéficient de +1 DR pour les Tests de brassage. » — `VDM 12 l.376`

> « <span id="page-164-0" data-folio="161"></span>Si le Test de brassage est réussi, lancez 1d10 pour déterminer le nombre de doses que le Personnage est capable de créer. S'il obtient un Critique au Test de brassage, il en crée le double. S'il échoue, il sait que le procédé n'a pas fonctionné, mais s'il commet une Maladresse, cela tourne à la catastrophe. Lancez 1d10, ajoutez le nombre de degrés d'échec, puis consultez le Tableau des Catastrophes de brassage. » — `VDM 12 l.389`

> « Les herboristes ne tiennent pas compte des résultats impliquant la destruction de leur laboratoire puisqu'ils ne s'en servent pas, subissant seulement celle de leur chaudron s'il y a un feu. Dans le cas d'une explosion, ils ne subissent que la moitié des Dégâts indiqués. » — `VDM 12 l.391`

> « Les Personnages qui, par avarice, cherchent à économiser de l'argent en rafistolant un laboratoire partiellement détruit avec du matériel de piètre qualité ont une pénalité de −1 DR aux Tests de brassage. » — `VDM 12 l.393`

Tables et profils : `VDM 12 l.349-354`, `VDM 12 l.380-386`, `VDM 12 l.425-435`.

---

## Catalogue des potions — VDM 12

### Règle

#### Les potions › Ce qu'il faut pour chacune

**Entre parenthèses** : la Difficulté du Test pour cueillir les ingrédients. (VDM 12 l.149)

| Potion | Ingrédients | Création | Instabilité |
|---|---|---|---|
| Ami débauché | 5 CO, prairies (+0) | +0 DR, 1 semaine | Modérée |
| Concentré de pouvoir | 20 CO, forêts (+0) | −3 DR, 2 mois | Extrême |
| Lotion capillaire | 10 CO, côtes (−10) | +0 DR, 1 semaine | Modérée |
| Musc de sanglier | 10 CO, marais (+10) | +0 DR, 2 jours | Mineure |
| Nectar de beauté | 10 CO, forêts (−20) | −1 DR, 2 semaines | Modérée |
| Nectar de véracité | 10 CO, prairies (−20) | −1 DR, 2 semaines | Modérée |
| Nectar de vitalité | 10 CO, marais (−20) | −1 DR, 2 mois | Extrême |
| Panacea Universalis | 6 CO, forêts (−10) | −2 DR, 1 mois | Modérée |
| Potion d'invisibilité | 20 CO, zones saturées (−20) | −2 DR, 2 mois | Extrême |
| Potion de divination | 20 CO, montagnes (−10) | −2 DR, 2 mois | Extrême |
| Potion de focalisation | 20 CO, zones saturées (−10) | −2 DR, 2 mois | Majeure |
| Potion de puissance | 7 CO, forêts (+0) | −1 DR, 1 mois | Mineure |
| Potion de vol | 20 CO, montagnes (−20) | −1 DR, 2 mois | Extrême |
| Tonifiant de lucidité | 10 CO, prairies (−10) | −1 DR, 1 mois | Majeure |

(VDM 12 l.399-622)

**Une zone saturée** : de magie, à un niveau Élevé ou Extrême. (VDM 12 l.550, VDM 12 l.552)

#### Les potions › Ce qu'elles font

- **Ami débauché** : au bout de 1d10 minutes, tu réussis d'office tout Test de Résistance à l'alcool, pendant 1d10 heures. (VDM 12 l.401, VDM 12 l.409)
- **Concentré de pouvoir** : au bout d'un Round, le NI de tes sorts et rituels est réduit de moitié, arrondi au supérieur, pendant 2d10 Rounds. (VDM 12 l.440, VDM 12 l.448)
- **Lotion capillaire** : fait repousser les cheveux en 15 minutes. Une dose couvre un crâne. Bue, elle les fait pousser dans la bouche : −2 DR aux Tests de Sociabilité. (VDM 12 l.452, VDM 12 l.462)
- **Musc de sanglier** : au bout de 2 heures, −2 DR aux Tests de Sociabilité et de Dextérité, et le Trait *Perturbant* pour tous, pendant 1d10 heures. (VDM 12 l.466, VDM 12 l.476)
- **Nectar de beauté** : au bout d'une heure, +1 DR aux Tests de Sociabilité avec qui peut être attiré par toi, pendant 3d10 heures. (VDM 12 l.480, VDM 12 l.488)
- **Nectar de véracité** : au bout d'une heure, un Test de Calme Difficile (−20) pour mentir, pendant 3d10 heures. (VDM 12 l.492, VDM 12 l.500)
- **Nectar de vitalité** : au bout d'un Round, le Trait *Régénération* pendant 1d10 minutes. (VDM 12 l.504, VDM 12 l.514)
- **Potion de divination** : au bout d'un Round, un Test d'Augure Facile (+40). Sans cette Compétence, prends ton Intelligence. (VDM 12 l.562, VDM 12 l.572)
- **Potion de focalisation** : aussitôt, +2 DR aux Tests de Focalisation pendant 1d10 minutes. (VDM 12 l.576, VDM 12 l.584)
- **Potion de puissance** : au bout de 1d10 Rounds, +2 aux Bonus de Force et d'Endurance, et +2 DR aux Tests de Force et d'Endurance, pendant 1d10 heures. (VDM 12 l.588, VDM 12 l.596)
- **Potion de vol** : au bout de 1d10 Rounds, le Trait *Vol (20)* pendant 1d10 minutes. (VDM 12 l.600, VDM 12 l.610)
- **Tonifiant de lucidité** : au bout d'une heure, +1 DR aux Tests d'Intelligence et de Force Mentale, et aucun État *Exténué*, pendant 3d10 heures. Ensuite, 3 États *Exténué*. (VDM 12 l.614, VDM 12 l.624)

#### Les potions › L'invisibilité

**Au bout de 1d10 Rounds, pour 1d10 minutes**, on ne te voit plus. On peut encore t'entendre. (VDM 12 l.544, VDM 12 l.554, VDM 12 l.558)

- **Avec la Seconde vue**, un Test de Perception à −2 DR permet de te voir. (VDM 12 l.554)
- **Tu attaques** : la cible prend 1 État *Surpris*. Au début de chaque Round suivant, elle fait un Test d'Intelligence Complexe (−10), ou en prend un autre. (VDM 12 l.556)
- **Une fois ce Test réussi**, elle se bat normalement, à −3 DR aux Tests de Capacité de Combat et de Capacité de Tir. (VDM 12 l.556)

#### Les potions › La Panacea Universalis

**Au bout de 1d10 Rounds** : (VDM 12 l.518, VDM 12 l.526)

1. **Récupère trois fois ton Bonus d'Endurance** en Blessures. (VDM 12 l.526)
2. **Perds tes États *Hémorragique* et *Exténué*.** (VDM 12 l.526)
3. **Fais un Test de Résistance par Blessure Critique**, pour la guérir. Aucune amputation ne se guérit ainsi. (VDM 12 l.526, VDM 12 l.538)

| Blessure Critique | Test |
|---|---|
| Fracture mineure | Intermédiaire (+0) |
| Fracture majeure | Complexe (−10) |
| Déchirure mineure | Facile (+40) |
| Déchirure majeure | Accessible (+20) |

(VDM 12 l.530-535)

4. **Fais un Test de Résistance Accessible (+20) par maladie**, pour en guérir. (VDM 12 l.540)

### Preuves

> « **Difficulté des ingrédients :** difficulté des Tests pour trouver assez d'ingrédients à l'emplacement adéquat pour une cuvée. » — `VDM 12 l.149`

> « **Temps de réaction :** 1d10 minutes » — `VDM 12 l.401`

> « Le buveur réussit automatiquement n'importe quel Test de Résistance à l'alcool. L'effet disparaît après 1d10 heures. » — `VDM 12 l.409`

> « Le buveur réduit de moitié, arrondi au supérieur, le NI des Sorts et des Rituels. L'effet se dissipe après 2d10 Rounds. » — `VDM 12 l.448`

> « **Temps de réaction :** 15 minutes » — `VDM 12 l.452`

> « Quand elle est appliquée sur une zone, la lotion capillaire entraîne la repousse des cheveux en abondance. Une dose suffit à couvrir un crâne humain. Si la potion est accidentellement ingérée (ou glissée dans le verre d'un buveur qui ne se doute de rien), les cheveux poussent dans la bouche, infligeant une pénalité de −2 DR aux Tests basés sur la Sociabilité. Ces nouveaux cheveux poussent jusqu'à ce qu'ils tombent naturellement ou soient rasés – une entreprise risquée pour celui qui a bu la lotion. » — `VDM 12 l.462`

> « **Temps de réaction :** 2 heures » — `VDM 12 l.466`

> « Quand cette potion est consommée, elle provoque l'apparition de perles d'huile nauséabonde sur la peau du buveur. Ceci impose une pénalité de −2 DR à tous les Tests basés sur la Sociabilité et la Dextérité. Le buveur gagne également le Trait de créature *Perturbant* (**WFJDR**, page 341), qui cible à la fois ses alliés et ses ennemis à portée. L'effet disparaît après 1d10 heures. » — `VDM 12 l.476`

> « La structure du corps et du visage du buveur devient plus symétrique. Ses verrues, poireaux et cicatrices disparaissent. Le buveur gagne un bonus de +1 DR à n'importe quel Test basé sur la Sociabilité envers des Personnages qui seraient d'ordinaire attirés par sa race et son genre. L'effet se maintient pendant 3d10 heures. » — `VDM 12 l.488`

> « Le buveur ressent un besoin irrépressible de dire la vérité. S'il veut mentir, il doit d'abord réussir un Test de **Calme Difficile (−20)**. L'effet persiste pendant 3d10 heures. » — `VDM 12 l.500`

> « Le buveur bénéficie du Trait de créature *Régénération* (**WFJDR**, page 341). Cet effet dure 1d10 minutes. » — `VDM 12 l.514`

> « La Panacea Universalis est un remède de soin d'une remarquable efficacité. Une fois que la potion fait effet, le buveur récupère immédiatement trois fois son Bonus d'Endurance en Points de Blessure. Il se remet également de tout État *Hémorragique* ou *Exténué*. Les Blessures critiques peuvent également être soignées ; reportez-vous au tableau ci-dessous : » — `VDM 12 l.526`

> « <span id="page-166-0" data-folio="163"></span>La Panacea Universalis peut soigner beaucoup de Blessures critiques, mais, malheureusement, les Amputations sortent de son champ de compétences. » — `VDM 12 l.538`

> « Enfin, n'importe quelle maladie est soignée avec un Test de **Résistance Accessible (+20)**. Si le buveur en a plus d'une, effectuez un lancer par maladie. » — `VDM 12 l.540`

> « environnementale Élevée ou Extrême **Difficulté des ingrédients :** −20 **Difficulté de création :** −2 DR **Temps de création :** 2 mois » — `VDM 12 l.552`

> « La potion rend le buveur invisible et il ne peut pas être perçu avec les sens ordinaires. Ceux dotés du Talent *Seconde vue* peuvent tenter de le voir, mais ils subissent une pénalité de −2 DR à leur Test de Perception. Le buveur peut quand même être repéré si des gens l'entendent. » — `VDM 12 l.554`

> « Si le buveur attaque quelqu'un, la cible reçoit l'État *Surpris*. Au début de chaque Round suivant, elle peut faire un Test d'**Intelligence Complexe (−10)**. Si elle réussit, elle comprend qu'elle est attaquée par un adversaire invisible. Elle peut alors attaquer et se défendre normalement, mais subit un malus de −3 DR aux Tests de Capacité de Combat et de Capacité de Tir. Si elle échoue, elle reçoit un autre État *Surpris*. » — `VDM 12 l.556`

> « Le buveur peut faire un Test d'**Augure Facile (+40)** (voir page 44), en utilisant son Intelligence s'il ne possède pas cette Compétence. » — `VDM 12 l.572`

> « **Temps de réaction :** Aucun **Instabilité :** Majeure » — `VDM 12 l.576`

> « Le buveur gagne un bonus de +2 DR à tous ses Tests de Focalisation. L'effet s'estompe après 1d10 minutes. » — `VDM 12 l.584`

> « Le buveur est imprégné de force et de vigueur. Ses Bonus de Force et d'Endurance augmentent de 2 et il gagne +2 DR à n'importe quel Test basé sur la Force ou l'Endurance qu'il effectue. L'effet dure 1d10 heures. » — `VDM 12 l.596`

> « Le buveur bénéficie du Trait de créature *Vol (20)* (**WFJDR**, page 343). L'effet agit pendant 1d10 minutes. La plupart des buveurs retournent vers la terre ferme dès qu'ils le peuvent. » — `VDM 12 l.610`

> « Le buveur reçoit +1 DR à tous les Tests basés sur l'Intelligence et la Force Mentale, et ne peut subir d'État *Exténué*. L'effet perdure pendant 3d10 heures, après quoi il reçoit 3 États *Exténué*. » — `VDM 12 l.624`

Tables et profils : `VDM 12 l.399-622`, `VDM 12 l.550`, `VDM 12 l.440`, `VDM 12 l.480`, `VDM 12 l.492`, `VDM 12 l.504`, `VDM 12 l.562`, `VDM 12 l.588`, `VDM 12 l.600`, `VDM 12 l.614`, `VDM 12 l.544`, `VDM 12 l.558`, `VDM 12 l.518`, `VDM 12 l.530-535`.

---

## Consommer des potions — VDM 12

### Règle

#### Boire une potion magique › Est-elle encore bonne ?

1. **Le MJ lance 1d100 en secret**, selon l'âge de la potion et les DR de son brassage. Il ajoute 10 pour une potion d'alchimiste, et retire 10 pour une potion d'herboriste. (VDM 12 l.159, VDM 12 l.183)
2. **Au premier nombre ou moins** : elle est perdue. Tire un effet de détérioration, selon l'Instabilité de la potion, et rien d'autre. (VDM 12 l.165, VDM 12 l.167)
3. **Au second nombre ou moins** : elle marche, avec un effet de détérioration en plus. (VDM 12 l.165, VDM 12 l.167)
4. **Au-delà** : elle marche. (VDM 12 l.161)

| DR | 1 saison | 2 | 3–4 | 5–8 | 9–16 | 17 et plus |
|---|---|---|---|---|---|---|
| +0 | 11/22 | 22/44 | 33/66 | 45/88 | 50/95 | 65/95 |
| +1 | 10/20 | 20/40 | 30/60 | 40/80 | 50/95 | 50/95 |
| +2 | 9/18 | 18/36 | 27/54 | 36/72 | 45/90 | 50/95 |
| +3 | 8/16 | 16/32 | 24/48 | 32/64 | 40/80 | 50/95 |
| +4 | 7/14 | 13/28 | 21/42 | 28/56 | 35/70 | 42/84 |
| +5 | 6/12 | 13/24 | 18/36 | 24/48 | 30/60 | 36/72 |
| +6 | 5/10 | 10/20 | 15/30 | 20/40 | 25/50 | 30/60 |

(VDM 12 l.170-181)

### Preuves

> « Consommer une potion n'est pas sorcier : il suffit de la boire. Une fois avalée, le MJ effectue un lancer sur le Tableau de Risque de détérioration d'une potion. Ce tableau se sert de l'âge de la potion en saisons et des Degrés de Réussite obtenus lors de sa préparation pour déterminer la probabilité qu'elle ait tourné. » — `VDM 12 l.159`

> « Le MJ effectue un lancer pour savoir si elle est avariée ou non. Si ce n'est pas le cas, la potion fait effet comme prévu. Si c'est le cas, le lancer indique également au MJ si la potion est complètement avariée ou bien si elle s'est gâtée, mais fait toujours effet. » — `VDM 12 l.161`

> « Si le lancer du MJ est inférieur ou égal au premier nombre, la potion est complètement avariée. S'il est inférieur ou égal au second nombre, elle l'est partiellement. » — `VDM 12 l.165`

> « Si la potion est complètement avariée, le MJ effectue un lancer sur le Tableau des Effets de détérioration d'une potion afin de déterminer exactement ce qui se produit. Si elle l'est partiellement, elle a les effets escomptés, mais également un effet de détérioration défini par le même tableau. Le MJ ne doit pas dire aux Joueurs ce qui se produit pendant ces étapes, n'informant les Personnages que du résultat final. Ne pas savoir si une potion va faire effet ou si elle va vous retourner les intestins est déjà assez amusant ! » — `VDM 12 l.167`

> « Si une potion a été élaborée en se servant de la Compétence Métier (Herboriste), soustrayez 10 aux lancers effectués sur ce tableau, mais si elle a été créée avec la Compétence Métier (Alchimiste), ajoutez 10 à ces lancers. » — `VDM 12 l.183`

Tables et profils : `VDM 12 l.170-181`.

---

## Effets de détérioration — VDM 12

### Règle

#### Boire une potion avariée › Instabilité Mineure

| 1d100 | Effet |
|---|---|
| 01–16 | Aucun effet |
| 17–20 | Mauvaise haleine |
| 21–24 | Cors aux pieds |
| 25–28 | Changement haut en couleur |
| 29–32 | Grosses gouttes |
| 33–36 | Éruption cutanée |
| 37–40 | Goitre |
| 41–44 | Crampes abdominales |
| 45–48 | Alopécie |
| 49–52 | Hallucinations |
| 53–56 | Démangeaisons |
| 57–60 | Orbites suintantes |
| 61–64 | Puanteur persistante |
| 65–68 | Voracité |
| 69–72 | Taches |
| 73–76 | Fourmillements |
| 77–80 | Vapeurs |
| 81–84 | Vents impétueux |
| 85–88 | Changement de voix |
| 89–92 | Verrues |
| 93–96 | Kystes |
| 97–98 | Lance sur l'Instabilité Modérée |
| 99–00 | Lance deux fois |

(VDM 12 l.220-272)

#### Boire une potion avariée › Instabilité Modérée

| 1d100 | Effet |
|---|---|
| 01–08 | Aucun effet |
| 09–10 | Mauvaise haleine |
| 11–12 | Cors aux pieds |
| 13–14 | Changement haut en couleur |
| 15–16 | Grosses gouttes |
| 17–18 | Éruption cutanée |
| 19–20 | Goitre |
| 21–22 | Crampes abdominales |
| 23–24 | Alopécie |
| 25–26 | Hallucinations |
| 27–28 | Démangeaisons |
| 29–30 | Orbites suintantes |
| 31–32 | Puanteur persistante |
| 33–34 | Voracité |
| 35–36 | Taches |
| 37–38 | Fourmillements |
| 39–40 | Vapeurs |
| 41–42 | Vents impétueux |
| 43–44 | Changement de voix |
| 45–46 | Verrues |
| 47–48 | Kystes |
| 49–50 | Bubons |
| 51–52 | Hydropisie |
| 53–54 | Hémodilution |
| 55–56 | Mycose |
| 57–58 | Crampes abdominales |
| 59–60 | Hallucinations |
| 61–62 | Perte de contrôle |
| 63–64 | Puanteur persistante |
| 65–66 | Poison |
| 67–68 | Fermentation puissante |
| 69–70 | Gale |
| 71–72 | Perte sensorielle |
| 73–74 | Hurlements |
| 75–76 | Lésions suppurantes |
| 77–78 | Fourmillements |
| 79–80 | Vents impétueux |
| 81–82 | Verrues |
| 83–84 | Kystes |
| 85–88 | Haut-le-cœur |
| 89–90 | Brûlures d'estomac (2) |
| 91–92 | Lance sur l'Instabilité Mineure |
| 93–94 | Lance sur l'Instabilité Majeure |
| 95–98 | Lance deux fois |
| 99–00 | Lance trois fois |

(VDM 12 l.220-272)

#### Boire une potion avariée › Instabilité Majeure

| 1d100 | Effet |
|---|---|
| 01–04 | Aucun effet |
| 05–08 | Bubons |
| 09–12 | Hydropisie |
| 13–16 | Hémodilution |
| 17–20 | Mycose |
| 21–24 | Crampes abdominales |
| 25–28 | Hallucinations |
| 29–32 | Perte de contrôle |
| 33–36 | Puanteur persistante |
| 37–40 | Poison |
| 41–44 | Fermentation puissante |
| 45–48 | Gale |
| 49–52 | Perte sensorielle |
| 53–56 | Hurlements |
| 57–60 | Lésions suppurantes |
| 61–64 | Fourmillements |
| 65–68 | Vents impétueux |
| 69–72 | Haut-le-cœur |
| 73–76 | Brûlures d'estomac (4) |
| 77–78 | Brûlures d'estomac (5) |
| 79–80 | Brûlures d'estomac (6) |
| 81–82 | Brûlures d'estomac (7) |
| 83–84 | Brûlures d'estomac (8) |
| 85–86 | Perte de contrôle |
| 87–88 | Lance sur l'Instabilité Mineure |
| 89–90 | Lance sur l'Instabilité Modérée |
| 91–92 | Lance sur l'Instabilité Extrême |
| 93–96 | Lance deux fois |
| 97–98 | Lance trois fois |
| 99–00 | Mortel ! |

(VDM 12 l.220-272)

#### Boire une potion avariée › Instabilité Extrême

| 1d100 | Effet |
|---|---|
| 01–04 | Bubons |
| 05–06 | Hydropisie |
| 07–08 | Hémodilution |
| 09–10 | Mycose |
| 11–12 | Crampes abdominales |
| 13–14 | Hallucinations |
| 15–16 | Perte de contrôle |
| 17–18 | Puanteur persistante |
| 19–20 | Poison |
| 21–22 | Fermentation puissante |
| 23–24 | Gale |
| 25–26 | Perte sensorielle |
| 27–28 | Hurlements |
| 29–30 | Lésions suppurantes |
| 31–32 | Fourmillements |
| 33–34 | Vents impétueux |
| 35–38 | Retardement |
| 39–40 | Os pourris |
| 41–44 | Corruption |
| 45–46 | Ivresse |
| 47–48 | Ahurissement |
| 49–52 | Mort apparente |
| 53–56 | Crampes abdominales |
| 57–60 | Brûlures d'estomac (4) |
| 61–64 | Brûlures d'estomac (5) |
| 65–66 | Brûlures d'estomac (6) |
| 67–68 | Brûlures d'estomac (7) |
| 69–70 | Brûlures d'estomac (8) |
| 71–72 | Brûlures d'estomac (9) |
| 73–78 | Perte de contrôle |
| 79–84 | Poison |
| 85–86 | Lance sur l'Instabilité Mineure |
| 87–88 | Lance sur l'Instabilité Modérée |
| 89–90 | Lance sur l'Instabilité Majeure |
| 91–94 | Lance deux fois |
| 95–96 | Lance trois fois |
| 97–00 | Mortel ! |

(VDM 12 l.220-272)

#### Boire une potion avariée › Les effets, de A à E

- **Aucun effet** : la potion ne fait rien, même son effet normal. (VDM 12 l.187)
- **Ahurissement** : 1d10 heures. Pour toute action cruciale, Test de Calme Intermédiaire (+0), ou 1 État *Surpris*. (VDM 12 l.193)
- **Alopécie** : tes cheveux tombent le lendemain. Mineure, ils repoussent. Modérée, il reste des trous. (VDM 12 l.195)
- **Brûlures d'estomac** : au bout de 1d10 Rounds, autant de Dégâts que le nombre donné, sans compter l'armure. (VDM 12 l.197)
- **Bubons** : au bout de 1d10 heures, le Symptôme *Bubons* pendant 1d10 heures. Extrême : 1d10 jours. (VDM 12 l.199)
- **Changement de voix** : plus grave ou plus aiguë. Mineure : 1d10 minutes. Modérée : 1 heure. (VDM 12 l.201)
- **Changement haut en couleur** : ta peau change de couleur, et on peut te croire mutant. Mineure : 1d10 heures. Modérée : 1d10 jours. (VDM 12 l.203)
- **Corruption** : une Exposition majeure. (VDM 12 l.205)
- **Cors aux pieds** : au bout de 1d10 heures, −1 de Mouvement. Mineure : 1 heure. Modérée : 1 jour. (VDM 12 l.207)
- **Crampes abdominales** : −1 DR aux Tests de Force Mentale. Mineure : 1 heure. Modérée : 1d10 heures. Majeure : 1 jour. Extrême : 1d10 jours. (VDM 12 l.209)
- **Démangeaisons** : au bout de 1d10 Rounds, −1 DR aux Tests d'Agilité pendant 1 heure. Modérée : 1d10 heures. (VDM 12 l.211)
- **Éruption cutanée** : au bout de 1d10 heures, −1 DR aux Tests de Sociabilité. Mineure : 1d10 heures. Modérée : 1d10 jours. (VDM 12 l.213)

#### Boire une potion avariée › Les effets, de F à M

- **Fermentation puissante** : Test de Résistance à l'alcool Difficile (−20), ou un lancer sur la table d'ivresse. (VDM 12 l.215)
- **Fourmillements** : +1 DR aux Tests d'Endurance, −1 DR à ceux d'Agilité et de Dextérité. Mineure : 1 heure. Modérée : 2d10 heures. Majeure : 1d10 jours. Extrême : 1d10 semaines. (VDM 12 l.275)
- **Gale** : −1 DR aux Tests de Capacité de Combat, de Capacité de Tir, d'Agilité et de Dextérité. Modérée : 2d10 heures. Majeure : 1d10 jours. Extrême : −2 DR pendant 2d10 jours. (VDM 12 l.277)
- **Goitre** : on peut te croire mutant. Mineure : une semaine, sans malus. Modérée : −1 DR à tous les Tests pendant huit jours. (VDM 12 l.279)
- **Grosses gouttes** : tu sues abondamment. Mineure : 1d10 heures. Modérée : 1d10 jours. (VDM 12 l.189)
- **Hallucinations** : au bout d'une heure. Mineure : rien de plus, pendant 1 heure. Sinon, un Test d'Intelligence au début de chaque Round, ou 1 État *Sonné*. (VDM 12 l.281)
- **Ce Test contre les hallucinations** est Facile (+40) pendant 1 heure en Modérée, Accessible (+20) pendant 1d10 heures en Majeure, et Intermédiaire (+0) pendant 1 jour en Extrême. (VDM 12 l.281)
- **Haut-le-cœur** : au bout de 1d10 heures, 1 État *Sonné* à chaque Test physique raté. Modérée : 1 jour. Majeure : 1d10 jours. (VDM 12 l.283)
- **Hémodilution** : pendant 1d10 jours, ton Bonus d'Endurance compte pour moitié contre les Dégâts, arrondi au supérieur. (VDM 12 l.285)
- **Hurlements** : tu cries malgré toi. Modérée : 1 Round. Majeure : 1d10 minutes. Extrême : 1d10 heures, puis tu ne peux que murmurer pendant 1d10 jours. (VDM 12 l.287)
- **Hydropisie** : au bout de 1d10 heures, −1 DR aux Tests de Capacité de Combat, de Capacité de Tir et de Dextérité, pendant 1d10 heures. Extrême : −2 DR, Agilité comprise, pendant 1d10 jours. (VDM 12 l.289)
- **Ivresse** : Test de Résistance à l'alcool Intermédiaire (+0), ou un lancer sur la table d'ivresse. À refaire 1d10 jours plus tard, Accessible (+20), puis tous les 1d10 jours, Facile (+40), jusqu'à cinq réussites de suite. (VDM 12 l.291)
- **Kystes** : 1d10 jours, à un endroit au hasard. Touché là en combat : Test de Résistance Difficile (−20), ou une Blessure Purulente. (VDM 12 l.293)
- **Lésions suppurantes** : sans compter l'armure, 4 Dégâts en Modérée, 6 en Majeure, 8 en Extrême, avec 1 Blessure perdue pour toujours. (VDM 12 l.295)
- **Mauvaise haleine** : −1 DR aux Tests de Sociabilité. Mineure : 1 heure. Modérée : 1 jour. (VDM 12 l.297)
- **Mort apparente** : 1d10 jours. Un Test de Perception Très difficile (−30) montre que tu vis. (VDM 12 l.299)
- **Mortel !** : Test de Résistance Impossible (−50), et 2 États *Empoisonné* par DR négatif. (VDM 12 l.301)
- **Mycose** : au bout de 1d10 jours, pendant 1d10 jours, elle démange. Majeure : −2 DR aux Tests d'Agilité et de Dextérité. Extrême : −4 DR. (VDM 12 l.303)

#### Boire une potion avariée › Les effets, de O à V

- **Orbites suintantes** : 1d10 heures. Mineure : −1 DR aux Tests de Perception et de Capacité de Tir. Modérée : −2 DR. (VDM 12 l.306)
- **Os pourris** : à un endroit au hasard, chaque coup reçu fait 1 Blessure de plus. (VDM 12 l.308)
- **Perte de contrôle** : lance sur la table de Corruption mentale. Modérée : 1 jour. Majeure : 1 semaine. Extrême : 1 mois. (VDM 12 l.310)
- **Perte sensorielle** : lance 1d10. 1–3 la vue, 4–6 l'ouïe, 7–8 l'odorat, 9 le toucher, 10 le goût. (VDM 12 l.322-330)
- **Combien de sens tu perds** : un pendant 1d10 minutes en Modérée, deux pendant 1d10 heures en Majeure, trois pendant 1d10 jours en Extrême. (VDM 12 l.312)
- **Poison, Modérée** : Test de Résistance Difficile (−20), ou 1 État *Empoisonné*. (VDM 12 l.314)
- **Poison, Majeure** : Test de Résistance Très difficile (−30), ou 2 États *Empoisonné*. (VDM 12 l.314)
- **Poison, Extrême** : Test de Résistance Presque impossible (−40), ou 3 États *Empoisonné*. (VDM 12 l.314)
- **Puanteur persistante** : le Trait *Perturbant*, amis compris. Mineure : 1 heure. Modérée : 1d10 heures. Majeure : 1 jour. Extrême : 1d10 jours. (VDM 12 l.316)
- **Retardement** : l'effet vient dans 1d10 jours. Relance sur l'Instabilité Extrême pour savoir lequel. (VDM 12 l.191)
- **Taches** : au bout de 1d10 minutes, −2 DR aux Tests de Perception à la vue. Mineure : 1d10 minutes. Modérée : 1 heure. (VDM 12 l.318)
- **Vapeurs** : un Test de Calme Accessible (+20) avant tout autre Test, sauf pour te défendre. Mineure : 1 heure. Modérée : 1 jour. (VDM 12 l.320)
- **Vents impétueux** : tu bouges ou tu agis, pas les deux. À chaque Round, Test d'Endurance Complexe (−10), ou le Trait *Perturbant*, amis compris. (VDM 12 l.332)
- **Durée des vents** : Mineure, 1 minute. Modérée, 1 heure. Majeure, 1 jour. Extrême, 1d10 jours. (VDM 12 l.332)
- **Verrues** : −1 DR aux Tests de Dextérité. Mineure : 1 jour. Modérée : 1 semaine. (VDM 12 l.334)
- **Voracité** : pendant 1d10 Rounds, à chaque Round, Test de Calme Accessible (+20), ou tu manges la matière organique la plus proche, ami ou fumier compris. Modérée : Test Intermédiaire (+0). (VDM 12 l.336)

### Preuves

> « **Aucun effet :** Même si la potion devrait avoir un effet malgré sa détérioration, elle n'en a aucun. » — `VDM 12 l.187`

> « **À Grosses gouttes :** Le buveur sue abondamment. L'effet Mineur dure 1d10 heures et l'effet Modéré 1d10 jours. » — `VDM 12 l.189`

> « **À Retardement :** L'effet de la détérioration est différé de 1d10 jours. Lancez à nouveau dans la colonne Extrême pour découvrir duquel il s'agit. » — `VDM 12 l.191`

> « **Ahurissement :** Le buveur est ahuri pendant 1d10 heures. Si l'on fait appel à lui pour des actions cruciales pendant ce laps de temps, il doit réussir un Test de **Calme Intermédiaire (+0)** ou recevoir un État *Surpris*. » — `VDM 12 l.193`

> « **Alopécie :** Une journée après avoir bu la potion, le buveur perd ses cheveux. Avec un effet Mineur, ils tombent par touffes, mais repoussent normalement. Avec un effet Modéré, ils repoussent en laissant des zones dégarnies. » — `VDM 12 l.195`

> « **Brûlures d'estomac (X) :** Après 1d10 Rounds, la potion provoque un reflux gastrique douloureux. Le buveur subit X Dégâts qui ignorent l'Armure. » — `VDM 12 l.197`

> « **Bubons :** Après 1d10 heures, le buveur développe des Bubons (**WFJDR**, page 188) alors que des furoncles noirs apparaissent sur ses aisselles, son cou et dans d'autres régions sensibles. Les bubons durent 1d10 heures. L'effet Extrême dure 1d10 jours. » — `VDM 12 l.199`

> « **Changement de voix :** La voix du buveur change de tessiture dans les graves ou les aiguës. Ceci peut amuser ses compagnons, mais n'a pas plus d'effet. Un effet Mineur dure 1d10 minutes, un effet Modéré continue pendant 1 heure. » — `VDM 12 l.201`

> « **Changement haut en couleur :** La peau du buveur prend une teinte choisie par le MJ. L'effet Mineur dure 1d10 heures et l'effet Modéré 1d10 jours. Ceux qui souffrent de ce mal peuvent être considérés à tort comme des mutants. » — `VDM 12 l.203`

> « **Corruption :** La potion est imprégnée de *Dhar*. La boire équivaut à une Exposition Majeure à la Corruption (**WFJDR**, page 183). » — `VDM 12 l.205`

> « **Cors aux pieds :** Après 1d10 heures, des excroissances cornues et douloureuses transpercent les pieds du buveur et imposent une pénalité de −1 à son Mouvement. L'effet Mineur dure 1 heure et l'effet Modéré 1 journée. » — `VDM 12 l.207`

> « **Crampes abdominales :** L'abdomen du buveur se noue. Il subit −1 DR aux Tests basés sur la Force Mentale tant que les crampes persistent. Un effet Mineur dure 1 heure, un effet Modéré se maintient pendant 1d10 heures, un effet Majeur s'étend sur 1 journée et un effet Extrême sur 1d10 jours. » — `VDM 12 l.209`

> « **Démangeaisons :** Après 1d10 Rounds, la peau du buveur devient sèche et irritée. Pendant la prochaine heure, le buveur subit −1 DR aux Tests basés sur l'Agilité. L'effet Modéré dure 1d10 heures. » — `VDM 12 l.211`

> « **Éruption cutanée :** Après 1d10 heures, des cloques renfermant un liquide pâle grossissent sur toute la peau du buveur et le démangent intensément. L'effet Mineur dure 1d10 heures, l'effet Modéré 1d10 jours. Pendant cet intervalle, tout Test basé sur la Sociabilité subit −1 DR. » — `VDM 12 l.213`

> « **Fermentation puissante :** La potion rend le buveur ivre. Lorsqu'il la boit, il doit effectuer un Test de **Résistance à l'alcool Difficile (−20)**. S'il échoue, il doit faire un lancer sur le Tableau d'ivresse (**WFJDR**, page 129). » — `VDM 12 l.215`

> « <span id="page-161-0" data-folio="158"></span>**Fourmillements :** Le buveur s'engourdit. Il bénéficie de +1 DR aux Tests basés sur l'Endurance, mais subit −1 DR aux Tests basés sur l'Agilité ou la Dextérité. L'effet Mineur dure 1 heure, l'effet Modéré se poursuit pendant 2d10 heures, l'effet Majeur continue pendant 1d10 jours et 1d10 semaines pour l'effet Extrême. » — `VDM 12 l.275`

> « **Gale :** La potion engendre de minuscules vermines qui se déplacent sous la peau et creusent la chair. Un effet Modéré est douloureux et inflige une pénalité de −1 DR aux Tests basés sur la Capacité de Combat, la Capacité de Tir, l'Agilité et la Dextérité pendant 2d10 heures. Un effet Majeur inflige la même pénalité, mais pendant 1d10 jours. Un effet Extrême inflige une pénalité de −2 DR aux mêmes Tests pendant 2d10 jours. » — `VDM 12 l.277`

> « **Goitre :** En quelques heures, une masse de chair et de liquide se développe sur le cou du buveur. Un effet Mineur est douloureux, mais disparaît au bout d'une semaine. Un effet Modéré inflige une pénalité de −1 DR à tous les Tests pendant huit jours. Ceux qui souffrent d'un goitre peuvent être pris à tort pour des mutants. » — `VDM 12 l.279`

> « **Hallucinations :** Une heure après avoir bu la potion, le buveur commence à avoir des hallucinations auditives et visuelles. Un effet Mineur n'inflige pas de pénalité et elles s'arrêtent au bout d'1 heure. Un buveur qui subit un effet Modéré doit réussir un Test d'**Intelligence Facile (+40)** au début de chaque Round de l'heure suivante. Si l'effet est Majeur, il doit réussir un Test d'**Intelligence Accessible (+20)** au début de chaque Round durant les 1d10 prochaines heures. Dans le cas d'un effet Extrême, il doit réussir un Test d'**Intelligence Intermédiaire (+0)** au début de chaque Round de la journée suivante. Les Personnages qui échouent reçoivent un État *Sonné*. » — `VDM 12 l.281`

> « **Haut-le-cœur :** Après 1d10 heures, le buveur tombe violemment malade. À chaque fois qu'il échoue à un Test impliquant un mouvement physique, la nausée prend le dessus et il reçoit un État *Sonné* alors qu'il a des haut-le-cœur et vomit. L'effet Modéré dure 1 journée, et l'effet Majeur se poursuit pendant 1d10 jours. » — `VDM 12 l.283`

> « **Hémodilution :** La potion n'a aucun effet apparent, mais elle se mêle au sang du buveur. Durant les prochains 1d10 jours, son Bonus d'Endurance est réduit de moitié (arrondi à l'entier supérieur) pour résister aux Dégâts. » — `VDM 12 l.285`

> « **Hurlements :** La potion force le buveur à crier involontairement. Un effet Modéré dure 1 Round. Un effet Majeur perdure pendant 1d10 minutes. Un effet Extrême se maintient pendant 1d10 heures, après quoi le buveur ne peut que murmurer d'une voix rauque durant 1d10 jours suite à cette crise de hurlements. » — `VDM 12 l.287`

> « **Hydropisie :** La potion fait effet normalement, mais après 1d10 heures la peau du buveur se tend et gonfle à mesure que son corps se remplit de liquide. Un effet Modéré ou Majeur inflige −1 DR aux Tests basés sur la Capacité de Combat, la Capacité de Tir et la Dextérité pendant 1d10 heures. Un effet Extrême inflige −2 DR aux Tests basés sur la Capacité de Combat, la Capacité de Tir, l'Agilité et la Dextérité pendant 1d10 jours. » — `VDM 12 l.289`

> « **Ivresse :** La potion enivre le buveur longtemps après qu'il l'a bue. Lorsqu'il la boit, il doit effectuer un Test de **Résistance à l'alcool Intermédiaire (+0)**. S'il échoue, il doit faire un lancer sur le Tableau d'Ivresse (**WFJDR**, page 129). La potion peut à nouveau agir après 1d10 jours, le buveur doit alors effectuer un Test de **Résistance à l'alcool Accessible (+20)**. Il doit ensuite, faire un Test de **Résistance à l'alcool Facile (+40)** tous les 1d10 jours. Une fois qu'il a réussi 5 Tests de Résistance à l'alcool à la suite, la potion est éliminée. » — `VDM 12 l.291`

> « **Kystes :** La potion entraîne la formation de kystes sur une partie du corps du buveur. Faites un lancer de Localisation pour savoir où ils se forment. Ils subsistent pendant 1d10 jours. Si la Localisation est touchée en combat, le buveur doit effectuer un Test de **Résistance Difficile (−20)**. S'il échoue, il contracte une *Blessure Purulente* (**WFJDR**, page 187). » — `VDM 12 l.293`

> « **Lésions suppurantes :** La potion provoque l'éclatement de la peau du buveur d'où coule du pus jaunâtre. Avec un effet Modéré, le buveur reçoit 4 Dégâts. Un effet Majeur inflige 6 Dégâts L'effet Extrême entraîne la perte permanente d'un Point de Blessure et inflige 8 Dégât. Ces Dégâts ignorent l'Armure. » — `VDM 12 l.295`

> « **Mauvaise haleine :** Quand le buveur expire, il exhale une horrible puanteur d'œufs pourris ou de fumier. L'effet Mineur dure 1 heure et l'effet Modéré, 1 journée. Pendant ce laps de temps, n'importe quel Test basé sur la Sociabilité subit −1 DR. » — `VDM 12 l.297`

> « **Mort apparente :** Le buveur tombe dans un état catatonique. Ceux qui examinent de près le corps et réussissent un Test de **Perception Très Difficile (−30)**  peuvent remarquer des signes de vie. Le buveur émerge de cet état après 1d10 jours, ce qui, il faut l'espérer, n'est pas trop tard pour lui éviter de se réveiller dans un Jardin de Morr. » — `VDM 12 l.299`

> « **Mortel ! :** Le mélange est mortellement toxique. Le Personnage doit effectuer un Test de **Résistance Impossible (−50)** et recevoir 2 États *Empoisonné* pour chaque −1 DR. » — `VDM 12 l.301`

> « **Mycose :** Après 1d10 jours, la potion provoque une mycose sous-cutanée. La région impactée brûle et démange. Cette éruption dure 1d10 jours. Un effet Majeur inflige −2 DR à tous les Tests basés sur l'Agilité et la Dextérité. Un effet Extrême inflige −4 DR à tous les Tests basés sur l'Agilité et la Dextérité. » — `VDM 12 l.303`

> « <span id="page-162-0" data-folio="159"></span>**Orbites suintantes :** Après avoir ingéré la potion, les yeux du buveur commencent à piquer et pleurent des larmes de couleur jaune paille pendant 1d10 heures. L'effet Mineur inflige une pénalité de −1 DR aux Tests de Perception et de Capacité de Tir, et l'effet Modéré −2 DR. » — `VDM 12 l.306`

> « **Os pourris :** La potion ramollit les os d'une partie du corps du buveur. Effectuez un lancer pour déterminer la Localisation de la zone concernée. À chaque fois que celle-ci est touchée par une attaque ou reçoit des Dégâts d'une autre source, le buveur subit une Blessure supplémentaire. » — `VDM 12 l.308`

> « **Perte de contrôle :** La potion fait des ravages dans l'esprit du buveur. Effectuez un lancer sur le Tableau de Corruption mentale (**WFJDR**, page 185). Le buveur subit un effet Modéré pendant 1 journée, et un effet Majeur dure 1 semaine. Un effet Extrême dure un mois. » — `VDM 12 l.310`

> « **Perte sensorielle :** La potion annihile les sens du buveur. Effectuez un lancer sur le Tableau de Perte sensorielle. Un effet Modéré en engourdit un pendant 1d10 minutes, un effet Majeur en impacte deux et se prolonge pendant 1d10 heures, et un effet Extrême en affecte trois et dure 1d10 jours. » — `VDM 12 l.312`

> « **Poison :** La potion est empoisonnée. Dans le cas d'un effet Modéré, le buveur doit réussir un Test de **Résistance Difficile (−20)** ou bien subir un État *Empoisonné*. Dans celui d'un effet Majeur, le Test de **Résistance** est **Très Difficile (−30)** et s'il échoue, le buveur subit 2 États *Empoisonné*. Enfin, pour un effet Extrême, le buveur doit réussir un Test de **Résistance Presque Impossible (−40)**, sans quoi il subit 3 États *Empoisonné*. » — `VDM 12 l.314`

> « **Puanteur persistante :** Le buveur dégage une odeur étrange et dérangeante. Elle lui donne le Trait de créature *Perturbant* (**WFJDR**, page 341) qui cible à la fois ses alliés et ses ennemis. L'effet Mineur dure 1 heure, l'effet Modéré se poursuit pendant 1d10 heures, l'effet Majeur perdure pendant 1 journée et l'effet Extrême durant 1d10 jours. » — `VDM 12 l.316`

> « **Taches :** Le buveur commence à voir des taches 1d10 minutes après avoir bu la potion, entraînant −2 DR aux Tests de Perception impliquant la vue. L'effet Mineur dure 1d10 minutes, l'effet Modéré continue pendant 1 heure. » — `VDM 12 l.318`

> « **Vapeurs :** Le buveur ressent une profonde mélancolie. Indépendamment des Tests de Calme et des Tests effectués pour se défendre contre le danger, le buveur doit réussir un Test de **Calme Accessible (+20)** avant d'entreprendre n'importe quel Test de Compétence. L'effet Mineur dure 1 heure, l'effet Modéré 1 journée. » — `VDM 12 l.320`

> « **Vents impétueux :** Le buveur souffre de flatulences puissantes et embarrassantes. Au début de chaque Round, il doit faire un Test d'**Endurance Complexe (−10)**. S'il échoue, il reçoit le Trait de créature *Perturbant* (**WFJDR**, voir page 341), qui touche à la fois ses alliés et ses ennemis. Il doit également choisir entre se déplacer ou faire une Action par Round, il ne peut pas effectuer les deux. Un effet Mineur dure 1 minute, un effet Modéré se prolonge pendant 1 heure, un effet Majeur se poursuit durant 1 journée et un effet Extrême pendant 1d10 jours. » — `VDM 12 l.332`

> « **Verrues :** Des petites protubérances gênantes de chair épaisse apparaissent sur les mains, le visage et le corps du buveur. Elles infligent une pénalité de −1 DR aux Tests basés sur la Dextérité. Un effet Mineur dure 1 journée, un effet Modéré se prolonge pendant 1 semaine. » — `VDM 12 l.334`

> « **Voracité :** La potion submerge le buveur d'un besoin irrésistible de manger. Avec un effet Mineur, il doit réussir un Test de **Calme Accessible (+20)** à chaque Round durant les prochains 1d10 Rounds. S'il échoue, il doit essayer de manger la matière organique la plus proche, qu'il s'agisse d'une assiette de nourriture, d'un ami, d'un ennemi ou de fumier. Avec un effet Modéré, le buveur doit réussir un Test de **Calme Intermédiaire (+0)**. » — `VDM 12 l.336`

Tables et profils : `VDM 12 l.220-272`, `VDM 12 l.322-330`.

---

## Utiliser des grimoires — VDM 12

### Règle

#### Les grimoires › Lancer un sort du livre

- **Pour un rituel** : le NI est quadruplé. (VDM 12 l.647)
- **Les Composants** marchent comme d'habitude, et l'Incantation Imparfaite aussi. (VDM 12 l.650, VDM 12 l.651)
- **Un grimoire contient** en général quatre sorts ou un rituel. (VDM 12 l.645)

#### Les grimoires › En cas de Maladresse

En plus de l'Incantation Imparfaite, lance 1d100 : (VDM 12 l.660)

| 1d100 | Le livre |
|---|---|
| 01–02 | 1d10 + 1 Dégâts, sans compter les PA, mais tu mémorises le sort |
| 03–10 | 1d10 + 4 Dégâts, sans compter les PA |
| 11–90 | Rien |
| 91–95 | Le sort brûle et disparaît du livre |
| 96–00 | Le grimoire est détruit |

(VDM 12 l.662-667)

#### Les grimoires › Copier un sort

- **Sorcier**, avec le Talent *Lire/Écrire* : 1 heure, plus 1 heure par NI. Un Test de Savoir (Magie) Intermédiaire (+0) retire 1 heure par DR. Raté, tout est à refaire. (VDM 12 l.654)
- **Non-sorcier**, avec le même Talent : même durée, et un Test étendu de Savoir (Magie) Complexe (−10), jusqu'à 5 DR par NI. (VDM 12 l.655)

#### Les grimoires › La loi

- **En avoir un sur soi** est une hérésie, sauf pour un magister diplômé, ses accompagnants, ou un apprenti dans son Collège. (VDM 12 l.639)
- **Un livre qui mêle plusieurs Domaines** est interdit par les Collèges. Sorts mineurs, d'Arcane et d'un seul Domaine vont ensemble. (VDM 12 l.653)

#### Les grimoires › En tirer un au sort

**Lance 1d100 par colonne.** (VDM 12 l.704)

| 1d100 | Forme | Sorts | NI maximum | Domaine |
|---|---|---|---|---|
| 01–20 | Livre | 3 | 3 | Arcane |
| 21–30 | Livre | 3 | 3 | Mineur, ou relance |
| 31–40 | Livre | 3 | 4 | Lumière |
| 41–50 | Livre | 4 | 4 | Métal |
| 51–60 | Livre | 4 | 5 | Vie |
| 61–70 | Livre | 4 | 6 | Cieux |
| 71–80 | Livre | 4 | 7 | Ombres |
| 81–85 | Feuilles volantes | 5 | 8 | Mort |
| 86–90 | Rouleau en longueur | 5 | 9 | Feu |
| 91–95 | Rouleau en largeur | 5 | 10 | Bête |
| 96–00 | Boîte à parchemins, un par sort | 6 | 12 | Magie noire ou Chaos |

(VDM 12 l.706-718)

**Ce qu'il contient :** (VDM 12 l.704)

| 1d100 | Contenu |
|---|---|
| 01–30 | Contient des sorts d'Arcane ou mineurs |
| 31–40 | Mal écrit : +1 au NI |
| 41–50 | Très mal écrit : +1 au NI, et 50 PX de plus pour mémoriser |
| 51–60 | Clair et élégant : −1 au NI, une fois doublé |
| 61–70 | Bien annoté : 50 PX de moins pour mémoriser |
| 71–80 | Plein de notes : secrets, trésors ou divagations |
| 81–85 | Codé : Test étendu de Signes secrets, 40 DR par sort |
| 86–90 | Faux |
| 91–95 | Incomplet : Test étendu de Recherche, 20 DR par sort, un par heure |
| 96–00 | Abîmé : seuls les sorts se lisent |

(VDM 12 l.706-718)

**À quoi il ressemble :** (VDM 12 l.704)

| 1d100 | Aspect |
|---|---|
| 01–20 | Cuir traité contre le feu, l'eau et le reste |
| 21–30 | Verrouillé |
| 31–40 | Verrouillé, avec une alarme magique |
| 41–50 | Couverture richement décorée |
| 51–60 | Volé, et recherché par son propriétaire |
| 61–70 | Relié dans la peau d'une créature rare |
| 71–80 | Pages de vélin, de métal ou de peau |
| 81–85 | Réputé |
| 86–90 | Malepierre cousue dans le dos |
| 91–95 | Piégé, au poison par exemple : Test de Perception Très difficile (−30) pour le voir |
| 96–00 | Relance deux fois |

(VDM 12 l.706-718)

### Preuves

> « Un grimoire se présente sous différentes formes : du simple feuillet à l'épais tome en passant par le livret. Il est parfois bien plus cher à un sorcier que ce que son apparence ne peut le suggérer, même si certains sont minutieusement décorés avec des illustrations et des reliures dorées. Il s'agit vraisemblablement de son bien le plus précieux, propre à son rédacteur, et offre un aperçu sur la façon dont il pense et travaille. Les sorciers craignent que d'autres lanceurs de sorts puissent l'utiliser contre eux et n'en autorisent l'accès qu'à ceux en qui ils ont pleinement confiance. Avoir sur soi un grimoire est jugé hérétique, à moins que son possesseur ne soit un magister diplômé, l'un de ses accompagnants, ou bien un apprenti dans l'enceinte d'un Collège. » — `VDM 12 l.639`

> « Un grimoire contient généralement quatre Sorts ou un Rituel. » — `VDM 12 l.645`

> « Dans le cas d'un Rituel, son NI est quadruplé. » — `VDM 12 l.647`

> « Les Composants peuvent être utilisés normalement. » — `VDM 12 l.650`

> « Un sorcier peut toujours obtenir une Incantation Imparfaite. » — `VDM 12 l.651`

> « Les Collèges proscrivent les grimoires qui contiennent des sorts de différents Domaines, mais autorisent ceux mélangeant des Sorts mineurs, d'Arcane et d'un unique Domaine. » — `VDM 12 l.653`

> « Si un sorcier a le Talent *Lire/Écrire*, retranscrire un Sort ou un Rituel prend 1 heure plus 1 heure par NI. Un Test de **Savoir (Magie) Intermédiaire (+0)** réussi peut réduire le temps 1 heure par DR, mais un échec implique que le sorcier doit recommencer tout depuis le début. » — `VDM 12 l.654`

> « Un Personnage non-sorcier avec le Talent *Lire/Écrire* peut copier un Sort ou un Rituel en réussissant un Test étendu de **Savoir (Magie) Complexe (−10)**, totalisant 5 DR par NI. Ce procédé prend également 1 heure plus 1 heure par NI. » — `VDM 12 l.655`

> « <span id="page-168-0" data-folio="165"></span>Si un sorcier commet une Maladresse lorsqu'il lance un Sort à l'aide d'un grimoire, il effectue un lancer sur le Tableau d'Incantation Imparfaite ci-dessous. Celle-ci s'ajoute à l'Incantation Imparfaite normale. » — `VDM 12 l.660`

> « Pour créer un grimoire aléatoire, faites un lancer pour chacune des six colonnes de ce tableau. » — `VDM 12 l.704`

Tables et profils : `VDM 12 l.662-667`, `VDM 12 l.706-718`.

---

## Exemples de grimoires — VDM 12

### Règle

#### Les grimoires › Quelques livres connus

- **Les Écrits de Sedelmann** : une douzaine de sorts de la Vie. Exposition mineure à la Corruption à chaque usage. (VDM 12 l.677)
- **Les Livres cachés de Chamon** : illisibles sauf quand Chamon souffle fort. (VDM 12 l.689)
- **Le Tome de pouvoir de Krampi** : treize sorts puissants, dont un ou plusieurs piégés. Test de Savoir (Magie) Intermédiaire (+0) pour s'en rendre compte, ou 1d10 Dégâts plus le NI du sort, à la tête, sans compter les PA. (VDM 12 l.699)

### Preuves

> « Dans l'ouvrage, Sedelmann a transcrit une douzaine de Sorts du Domaine de la Vie, mais ils s'accompagnent de descriptions enfiévrées du Royaume du Chaos. Ainsi, chaque fois qu'un lanceur de Sorts utilise le grimoire, il subit une Exposition Mineure à la Corruption. » — `VDM 12 l.677`

> « Les *Livres cachés de Chamon*, également connus, à tort, sous le nom de *Livres de la Saturation*, ont une reliure en chêne doré finement coupé et le symbole de l'Ordre Doré est gravé sur la couverture. Fait exceptionnel pour des grimoires, ce sont des objets magiques de plein droit : le texte ne peut être lu que lorsque *Chamon* souffle fortement dans les alentours. » — `VDM 12 l.689`

> « Treize des Sorts les plus puissants sont écrits à l'intérieur du grimoire. Cependant, un ou plusieurs d'entre eux sont des pièges. Un sorcier qui essaye de lancer un Sort à partir du grimoire peut effectuer un Test de **Savoir (Magie) Intermédiaire (+0)** pour comprendre cette difficulté. Sur un échec, il subit des Dégâts égaux à 1d10 + le NI du Sort à la tête, en ignorant les PA. » — `VDM 12 l.699`

---

## Objets maudits — VDM 12

### Règle

#### Les objets maudits › Comment ils marchent

- **Un Bienfait** : ce que l'objet offre d'ordinaire. **Un Méfait** : ce que la malédiction inflige. **Un Déclencheur** : ce qui la réveille. (VDM 12 l.790)
- **L'Atout *Maudit*** le rend aussi *Magique*. (VDM 12 l.788)
- **La Seconde vue** le montre imprégné de *Dhar*. (VDM 12 l.788)
- **Rien n'oblige à le garder.** (VDM 12 l.782)

#### Les objets maudits › Les armes

- **Arc d'empathie sanglante** : +20 aux Tests de Projectiles (Arc). Si tu touches avec +2 DR ou moins, 1 État *Hémorragique* pour toi. (VDM 12 l.798, VDM 12 l.802)
- **Dague voleuse de chance** : +20 aux Tests de Corps à corps (Base). Si tu touches avec +2 DR ou moins, tu perds 1 point de Chance. (VDM 12 l.829, VDM 12 l.833)
- **Déchireur de sociabilité**, marteau : +30 aux Tests de Corps à corps (Base). Si tu touches avec +3 DR ou moins, un fracas fait 1 Blessure à tous à 6 mètres, toi compris, sans rien retrancher. (VDM 12 l.837, VDM 12 l.839)
- **Son fracas**, la première fois : Test de Résistance Complexe (−10), ou 1 État *Assourdi*. Un casque ou un tissu sur les oreilles en protège. La deuxième fois du combat, 1 État *Hémorragique* aux blessés. (VDM 12 l.841)
- **Épée de retenue** : +20 aux Tests de Corps à corps (Base), et retire 1 PA à l'endroit touché. Avec +2 DR ou moins, ou au premier Critique sur une cible sans armure, elle s'y coince : une Action et un Test de Force Difficile (−20) pour la reprendre. (VDM 12 l.851, VDM 12 l.853, VDM 12 l.855)
- **Fléau d'attention non sollicitée** : +10 aux Tests de Corps à corps (Fléau). Deux ennemis ou plus s'en prennent d'abord à toi, et tu perds *Maîtrise du combat*. (VDM 12 l.876, VDM 12 l.878)
- **Pistolet de solitude involontaire** : +20 aux Tests de Projectiles (Poudre noire). Si tu touches avec +2 DR ou moins, tu empestes 24 heures : −30 de Sociabilité. Un nez fin à 6 mètres fait un Test de Résistance Difficile (−20), ou vomit. (VDM 12 l.902)

#### Les objets maudits › Hache de fureur incessante

1. **À chaque fois qu'elle blesse**, fais un Test de Force Mentale Intermédiaire (+0), à −10 par essai du même combat. (VDM 12 l.894)
2. **Raté** : *Frénésie*. Sans ennemi, tu attaques l'être conscient le plus proche. (VDM 12 l.894)
3. **Elle ne cesse** que si l'on te désarme, t'assomme ou te rend *Inconscient*. (VDM 12 l.894)

#### Les objets maudits › Poings d'ignominie

**Atout *Empaleuse*.** Sur un Coup critique, tu attrapes une maladie, sans Test pour l'éviter : (VDM 12 l.916)

| 1d10 | Maladie |
|---|---|
| 1–2 | Blessure Purulente |
| 3–4 | Vérole Urticante |
| 5–7 | Courante Galopante |
| 8–9 | Vérole du Tanneur |
| 10 | Flux Sanglant |

(VDM 12 l.920-926)

**Elle vient en 1 ou 2 jours**, au pire moment en public, et passe dans les 24 heures qui suivent. (VDM 12 l.918)

#### Les objets maudits › Vêtements et bijoux

- **Bottes du remords soudain** : aucune trace, presque aucun bruit. Mais tout Test de Discrétion devient un Échec Stupéfiant, même bottes au sac. (VDM 12 l.810)
- **Cotte de mailles de bravoure usurpée** : 3 PA au corps et aux bras. À chaque coup encaissé, un Test de Calme : Très facile (+60) au premier, puis un cran plus dur à chaque fois. (VDM 12 l.819, VDM 12 l.821, VDM 12 l.823)
- **Si ce Test de Calme rate**, tu fuis, sans PA, jusqu'à réussir un Test de Force Mentale Intermédiaire (+0). (VDM 12 l.825)
- **Fibule d'attraction non souhaitée** : quand un coup te rate, lance 1d10. Sur 7 ou plus, il touche, avec +1 DR à 7 et 1 de plus par point au-delà. (VDM 12 l.863)

### Preuves

> « Étonnement, la plupart des malédictions dans le Vieux Monde ne causent pas uniquement que des effets néfastes, mais comportent des méfaits tout comme des bienfaits. La raison est d'ordre pratique : le porteur de l'objet maudit doit constamment l'utiliser pour que la malédiction puisse fonctionner sur lui, et il n'y a aucun moyen connu, magique ou autre, pour le forcer à le garder en sa possession. » — `VDM 12 l.782`

> « Chaque objet maudit a l'Atout *Maudit*, ce qui le rend également *Magique*. Les armes maudites qui peuvent blesser des êtres sensibles aux Attaques magiques, comme ceux qui possèdent le Trait *Éthéré*, en sont l'expression la plus fréquente. Quand il est soigneusement examiné par ceux dotés de la Seconde Vue, l'autre effet indésirable d'un objet maudit est manifeste : il semble attirer et être imprégné de *Dhar*, fournissant un indice sur sa véritable nature. » — `VDM 12 l.788`

> « Chaque objet maudit a un Bienfait, capacité qu'il possède en temps normal, un Méfait, malédiction qui frappe l'objet, et un Déclencheur, conditions qui révèlent cette dernière. » — `VDM 12 l.790`

> « **Déclencheur :** une attaque réussie avec +2 DR ou moins **Description :** Cet arc est fabriqué à partir d'un beau bois souple et semble avoir un équilibre et un poids parfaits. Pour les humains, les nains et les halflings, il semble être de facture elfique, mais tout elfe expérimenté dans la fabrication ou le maniement des Arcs elfiques s'apercevra immédiatement du contraire. En combat, l'arc confère +20 à la Compétence Projectiles (Arc). Cependant, lorsqu'une attaque est réussie avec un DR de +2 ou moins – c'est-à-dire, si la cible n'est atteinte que grâce au Bienfait – l'arc se dérègle : il tressaille de manière irrégulière et l'une de ses extrémités frappe l'archer de manière invraisemblable, ou bien la corde se casse net dans sa main, au niveau de son oreille ou de son visage, lui tranche un doigt, etc. L'archer reçoit alors 1 État *Hémorragique*. » — `VDM 12 l.802`

> « **Description :** En marchant normalement, ces somptueuses bottes en cuir finement travaillées ne laissent pas de traces de pas et ont un son presque imperceptible. Elles ne peuvent donc pas être pistées. Cependant, dès que l'on essaye d'être silencieux (à chaque fois que le Personnage qui porte les bottes effectue un Test de Discrétion), elles émettent un grincement sonore qui équivaut à un Échec Stupéfiant, indépendamment du résultat du Test. Curieusement, même si le Personnage enlève les bottes ou les range dans un sac, le bruit se reproduit pour n'importe quel Test de Discrétion : elles émettent un couinement tant que le porteur qui essaye d'être discret les transporte. » — `VDM 12 l.810`

> « **Description :** Cette cotte de mailles semble lustrée jusqu'à un éclat brillant presque irréel. Elle donne 3 PA » — `VDM 12 l.819`

> « de protection au corps et aux bras. » — `VDM 12 l.821`

> « Chaque fois que cette cotte de mailles maudite encaisse les dégâts d'un coup, le porteur doit effectuer un Test de Calme. Au premier coup, il s'agit d'un Test de **Calme Très Facile (+60)**. La difficulté augmente d'un cran à chaque coup suivant : un Test de **Calme Facile (+40)** pour le deuxième, un Test de **Calme Accessible (+20)** pour le troisième et ainsi de suite… » — `VDM 12 l.823`

> « Si le porteur échoue à un Test de Calme, il doit mettre fin au combat et fuir jusqu'à ce qu'il réussisse un Test de **Force Mentale Intermédiaire (+0)**. Tant que ce lâche est en fuite, la cotte de mailles ne donne pas de Points d'Armure contre les dégâts, ce qui peut le conduire à sa perte. » — `VDM 12 l.825`

> « **Déclencheur :** une frappe réussie avec +2 DR ou moins **Description :** Cette dague possède une lame brillante et lustrée en métal poli, et une poignée faite d'un ivoire blanc éclatant. Elle donne +20 en Corps à corps (Base), mais enlève 1 Point de Chance à chaque fois que le bonus fait la différence entre une réussite et un échec, c'est-à-dire lorsqu'une frappe est réussie avec +2 DR ou moins. » — `VDM 12 l.833`

> « **Déclencheur :** une attaque réussie avec +3 DR ou moins **Description :** Ce marteau comporte une étrange rune inscrite et donne +30 en Corps à corps (Base). La rune n'apparaît dans aucune langue connue ou reconnaissable et les nains nient en avoir une quelconque connaissance. Avec une attaque réussie de +3 DR ou moins, le marteau maudit émet à chaque fois un bruit retentissant qui sonne comme des métaux s'entrechoquant, et ce quelle que soit la matière que le marteau frappe. Ce bruit sonore perce les tympans de tous ceux qui se trouvent dans un rayon 6 mètres du porteur, lui y compris, et entraîne 1 Blessure indépendamment de l'Endurance ou de l'Armure portée. » — `VDM 12 l.839`

> « La première fois que cela arrive, tous ceux qui prennent 1 Dégât doivent effectuer un Test de **Résistance Complexe (−10)** ou recevoir l'État *Assourdi*. Porter un casque ou mettre une étoffe quelconque sur les oreilles protège de l'État *Assourdi*, mais pas des Blessures infligées par le bruit. Si ceci se produit deux fois au cours du même combat, tous les personnages qui subissent des Blessures reçoivent également l'État *Hémorragique*. » — `VDM 12 l.841`

> « **Déclencheur :** une attaque réussie avec +2 DR ou moins **Description :** Cette épée dentelée à une main est un objet manifestement antique, à la beauté gâchée par des filets noircis d'ichor au niveau de la base de la lame et de la garde. Ses possesseurs se sont servis de l'arme jusqu'à ce que l'un d'eux frappe et tue un sanguinaire, en la coinçant dans ce corps en lambeaux. Incapable de retirer la lame, le porteur mourut d'une façon horrible aux mains des cohortes du démon. La lame est condamnée à se remémorer encore et encore ces évènements tragiques. Elle possède l'Atout *Taille*, ce qui lui accorde la capacité unique de détruire des armures, du jamais vu pour une épée de cette taille. Elle semble également avoir été forgée avec un grand savoir-faire et accorde au porteur un bonus de +20 en Corps à corps (Base). » — `VDM 12 l.851`

> « À chaque frappe réussie avec cette épée maudite, 1 PA est retiré de l'armure de la victime à la Localisation obtenue, à l'instar de l'Atout *Taille*. Néanmoins, si l'attaque a +2 DR ou moins, alors l'épée se coince également au même endroit. Il faut une Action pour la retirer et un Test de **Force Difficile (−20)** au cours duquel la victime de la malédiction est extrêmement vulnérable aux attaques. » — `VDM 12 l.853`

> « Si l'adversaire ne porte pas d'armure, la lame maudite continue d'accorder +20 en Corps à corps (Base), mais, au premier Coup Critique qu'elle inflige, elle s'enfonce alors dans la chair et les os de l'opposant avec les mêmes effets que ceux listés plus haut. » — `VDM 12 l.855`

> « **Description :** Cette malédiction, l'une des rares sans avantage significatif, est apposée sur une fibule antique simple, mais assez élégante. Cette broche est suffisamment petite pour être glissée dans le bagage, sac à dos ou poche de quelqu'un. La malédiction qui y est rattachée est l'inverse du Trait de créature *Protection* (**WFJDR**, page 341). Si un coup rate le possesseur de cet objet maudit, lancez 1d10. Sur un résultat de 7, le coup s'abat avec +1 DR ; ajoutez +1 DR à chaque nombre supérieur à 7. Beaucoup de gens meurent avant de s'apercevoir que cet objet est maudit. » — `VDM 12 l.863`

> « **Description :** Ce fléau sans ornement augmente la Compétence de Corps à corps (Fléau) de 10, mais pour une curieuse raison, les ennemis du porteur se liguent tous contre lui. Deux opposants ou plus l'attaquent en priorité, même si cela suppose que d'autres Personnages se retrouvent sans adversaire. La supériorité numérique accorde aux attaquants un bonus pour toucher. » — `VDM 12 l.876`

> « Le porteur perd tous ses niveaux du Talent *Maîtrise du combat* quand il manie ce fléau. » — `VDM 12 l.878`

> « À chaque fois que cette hache provoque des Blessures, le Personnage doit effectuer un Test de **Force Mentale Intermédiaire (+0)** modifié de −10 par essai réalisé lors d'un seul Combat. Si le Personnage échoue au Test, il entre en Frénésie spéciale avec tous les effets habituels du Trait, listés à la page 190 de **WFJDR**. Cependant, cet état détestable ne s'arrête pas lorsque tous les ennemis ont été tués. Si ceux-ci viennent à manquer et que le Personnage soumis à cette *Frénésie* est toujours conscient, il doit attaquer l'être conscient le plus proche, quel qu'il soit. Il n'y a que trois moyens de libérer le Personnage de cette abominable *Frénésie* : le désarmer, le sonner ou le rendre inconscient. » — `VDM 12 l.894`

> « **Déclencheur :** une attaque réussie avec +2 DR ou moins **Description :** Le pistolet accorde +20 à la Compétence Projectiles (Poudre noire). À chaque fois qu'une attaque est réussie de +2 DR ou moins avec cette arme, elle émet un nuage nauséabond de poudre noire qui colle au porteur pendant 24 heures. Pendant ce laps de temps, le Personnage a −30 en Sociabilité. Les PNJ chercheront à tout prix à l'éviter et quiconque a un sens de l'odorat développé et se trouve à 6 mètres ou moins de lui doit réussir un Test de **Résistance Difficile (−20)** ou bien vomir. » — `VDM 12 l.902`

> « Toute attaque effectuée avec ces coups-de-poing bénéficie de l'Atout *Empaleuse*. En revanche, lorsqu'ils infligent un Coup critique, leur porteur contracte automatiquement une maladie qu'aucun Test ne peut éviter (voir tableau ci-dessous) – telle est la nature de cette malédiction. » — `VDM 12 l.916`

> « L'apparition est soudaine, en 1 ou 2 jours, et le plus souvent dans un cadre public ou social où sa fulgurance est source d'embarras ou d'humiliation. Contrairement aux maladies d'origine naturelle, celles engendrées par cette malédiction se résorbent dans les 24 heures, après que le Personnage ait eu au moins une interaction sociale gênante. À chaque utilisation de l'Atout *Empaleuse* des coups-de-poing au cours d'un combat, faites un lancer dans le tableau suivant : » — `VDM 12 l.918`

Tables et profils : `VDM 12 l.798`, `VDM 12 l.829`, `VDM 12 l.837`, `VDM 12 l.920-926`.

---

## Objets magiques tirés d'un monstre — ZI 13

### Règle

#### Créer un objet magique › Quelques recettes de monstre

Les DR de la table remplacent les 20 DR d'un objet magique ordinaire. (ZI 13 l.884)

| Objet | DR | Composant |
|---|---|---|
| Broyeur d'os, marteau de guerre | 18 | Os de stégadon (3 Enc) |
| Silence, épée ou dague | 15 | Cheveux de sirène (1 Enc) |
| Vision de vie, bouclier | 14 | Os de revenant (2 Enc) |
| Cape du Loup | 15 | Fourrure de chimère (2 Enc) |
| Gants de l'étrangleur | 19 | Ligaments de géant (1 Enc) |
| Dernière gorgée, tasse | 18 | Crâne d'une chose du Bois mort (1 Enc) |

(ZI 13 l.888, ZI 13 l.890, ZI 13 l.899, ZI 13 l.901, ZI 13 l.911, ZI 13 l.913, ZI 13 l.927, ZI 13 l.929, ZI 13 l.939, ZI 13 l.941, ZI 13 l.954, ZI 13 l.956)

- **Broyeur d'os** : quand il tue, tout vivant à 10 mètres, sauf toi, fait un Test de Résistance Intermédiaire (+0). Raté : 1 État *Assourdi* et 1d10 Blessures. L'armure n'y fait rien, le Bonus d'Endurance oui. (ZI 13 l.892)
- **Silence** : Atout *Dévastatrice*. Ni toi ni ceux qu'elle blesse ne pouvez dire un mot. Si la mèche a été prise de force, ton Talent *Chanceux* ne marche plus. (ZI 13 l.905, ZI 13 l.907)
- **Vision de vie** : tu vois les morts-vivants tels qu'ils étaient vivants. Ils ne te font plus *Peur*, sauf s'ils faisaient déjà peur de leur vivant. Difficile alors de reconnaître l'ennemi. (ZI 13 l.915, ZI 13 l.917)
- **Cape du Loup** : *Peur (2)* aux loups, lions, chèvres et chimères, ou aux bêtes dont la chimère était faite. (ZI 13 l.933)
- **Gants de l'étrangleur** : une Taille de plus pour tes Tests opposés de Force. (ZI 13 l.943)
- **Dernière gorgée** : à chaque gorgée, pendant une minute, tu vois les fantômes, tu les entends et tu leur parles. Le culte de Morr veut la détruire. (ZI 13 l.960)

### Preuves

> « Quand le Personnage a effectué les deux Tests, ajoutez le plus faible DR obtenu sur les deux Tests pour le cumul du Test étendu. Quand vous avez atteint le nombre de DR requis, l'objet est terminé. Le DR requis pour créer un objet magique est généralement de 20, mais vous pouvez vous faciliter la tâche en rassemblant les bons composants. C'est ce que reflète le DR indiqué pour chaque objet. » — `ZI 13 l.884`

> « La tête de ce marteau a été forgée avec les os réduits en poudre d'une grande créature, dont le cri se fait entendre à chaque coup porté. Si le marteau est utilisé pour tuer un ennemi, ce son devient assourdissant. Les créatures vivantes dans un rayon de 10 mètres, à l'exception de l'utilisateur du marteau, doivent effectuer un Test de **Résistance Intermédiaire (+0)** ou subir un État *Assourdi* et 1d10 Blessures qui ignorent l'armure, mais pas le Bonus d'Endurance. » — `ZI 13 l.892`

> « Une fois forgée, la lame se distingue par son tranchant redoutable et obtient l'Atout Dévastatrice. Cependant, l'utilisateur est dans l'incapacité de parler ou de produire le moindre son tant qu'il manie cette arme. Les bruits de pas et autres sons indirects peuvent être entendus, mais aucune tentative de parler ou crier ne sera audible. Cela s'applique également aux personnes blessées par cette arme, quelle que soit la gravité de la plaie. » — `ZI 13 l.905`

> « Si la mèche de cheveux utilisée pour fabriquer cette arme a été donnée de plein gré, il n'y a aucun autre effet. Toutefois, si elle a été prise par la force, l'utilisateur ne pourra pas utiliser le Talent Chanceux tant qu'il tient ou porte Silence. » — `ZI 13 l.907`

> « Ce bouclier est créé à partir de la poudre de cadavres de revenant. Il confère à son porteur la capacité de voir les créatures mort-vivantes telles qu'elles étaient avant leur trépas. Cela neutralise le Trait Peur du mort-vivant, sauf si cette créature le possédait également de son vivant. Le bouclier ne permet pas de communiquer ou de contrôler les morts-vivants, seulement d'observer leur apparence juste avant de mourir. » — `ZI 13 l.915`

> « Cependant, cette capacité a aussi l'inconvénient de compliquer l'identification des ennemis dans le feu de l'action. De nombreux contes parlent de guerriers équipés de ce bouclier qui se sont ensuite retournés contre leurs compagnons et criaient des encouragements à leurs propres victimes. » — `ZI 13 l.917`

> « La Cape du Loup a l'apparence d'une peau de loup classique, mais en y regardant de plus près, on constate la présence d'écailles nacrées sous la fourrure. Le porteur de cette cape provoque *Peur 2* chez les loups, les lions, les chèvres et les chimères. En toute logique, si d'autres exemplaires de cet objet venaient à être créés, l'effet porterait sur les animaux composant la chimère en question. » — `ZI 13 l.933`

> « Ces gants sont dotés de la puissance brute du géant dont les ligaments ont été cousus pour former ces sinistres accessoires. Porter une paire de gants de l'étrangleur confère la force d'une créature plus grande. Dans le cadre de Tests opposés de **Force** et de jets similaires uniquement, la Taille du porteur est supérieure d'une catégorie à sa Taille réelle. Cela lui permettra généralement de l'emporter sur des adversaires de Taille similaire. Reportez-vous à **WFJDR**, p. 342, pour plus d'informations sur les effets de la Taille sur ces Tests. » — `ZI 13 l.943`

> « Ces objets sont créés en liant *Shyish* au crâne de certains types de morts-vivants. Si le culte de Morr avait vent de leur existence, il mettrait certainement tout en œuvre pour localiser et détruire chaque exemplaire. Lorsqu'il boit dans cette tasse (n'importe quel liquide convient), l'utilisateur peut percevoir les esprits, les fantômes et autres entités éthérées normalement invisibles qui n'ont pas encore franchi la porte de Morr. Il peut aussi entendre et communiquer avec ces créatures, qui le considèrent comme un autre esprit. Cet effet ne dure qu'une minute, mais il peut être prolongé en prenant d'autres gorgées dans le crâne. » — `ZI 13 l.960`

Tables et profils : `ZI 13 l.888`, `ZI 13 l.890`, `ZI 13 l.899`, `ZI 13 l.901`, `ZI 13 l.911`, `ZI 13 l.913`, `ZI 13 l.927`, `ZI 13 l.929`, `ZI 13 l.939`, `ZI 13 l.941`, `ZI 13 l.954`, `ZI 13 l.956`.

---

## Armes et munitions tirées d'un monstre — ZI 13

### Règle

#### Les armes de monstre › Prix et composants

**Elles se commandent à un artisan.** Il faut en général lui apporter le composant. (ZI 13 l.761)

| Objet | Prix | Disponibilité | Composant |
|---|---|---|---|
| Dague funeste | 8 CO | Exotique | Serre de cockatrice (1 Enc) |
| Lame à poignée en bois de cerf | 6 CO | Rare | Ramure de grand cerf (1 Enc) |
| Surin de l'aigle | 8 CO | Rare | Serre de grand aigle (1 Enc) |
| Trempe au sang de dragon | 20 CO par Enc | Exotique | Sang de dragon (1 Enc par Enc de l'arme) |
| Armure du léviathan | Selon l'artisan | Selon l'artisan | Écailles de léviathan (1 Enc par Enc) |
| 12 empennages de griffon | 1 CO | Rare | Plumes de griffon (1 Enc) |
| 12 pointes barbelées | 3 CO | Rare | Écailles de dragon barbelé (1 Enc) |
| 6 traits à la sève de trégara | 4 CO | Rare | Sève de trégara (1 Enc) |

(ZI 13 l.769, ZI 13 l.779, ZI 13 l.792, ZI 13 l.804, ZI 13 l.812, ZI 13 l.827, ZI 13 l.835, ZI 13 l.843, ZI 13 l.849-859)

#### Les armes de monstre › Ce qu'elles font

- **Dague funeste** : dès 1 Blessure, 1 État *Empoisonné*, sauf Test de Résistance Complexe (−10) réussi. À chaque usage, le MJ lance 1d10 en secret. Sur 1, le poison est épuisé, et la dague casse la fois suivante. Elle est interdite dans tout l'Empire. (ZI 13 l.783)
- **Lame en bois de cerf, ramure trouvée** : elle ne se brise jamais au combat. (ZI 13 l.796)
- **Lame en bois de cerf, ramure prise de force** : à chaque Blessure Critique, 1 État *Hémorragique* pour la victime et pour toi. (ZI 13 l.798)
- **Surin de l'aigle** : une dague exceptionnelle, surtout faite pour fâcher les elfes sylvains. (ZI 13 l.806)
- **Trempe au sang de dragon** : Atout *Solide*, sans DR de plus à la fabrication. (ZI 13 l.814)
- **Armure du léviathan**, de plates : 1 Encombrement de moins. (ZI 13 l.773)
- **Empennage de griffon** : comme une flèche elfique. (ZI 13 l.829)
- **Pointes barbelées** : dès 1 Blessure, 1 État *Hémorragique*. (ZI 13 l.837)
- **Sève de trégara** : Atout *Perforante*, à tirer dans la journée. (ZI 13 l.845)

### Preuves

- `ZI 13 l.437-468` : Métiers et modificateurs des potions, des onguents et des poisons ; durée de chaque préparation selon l'état de son composant (potion : un an, six mois, un mois ; onguent : un mois, un mois, une semaine ; crue : composant Frais, un jour ou deux).
- `ZI 13 l.386-405` : degrés de conservation d'une pièce, le Test et le matériel qui la conservent, ce qu'elle devient avec les jours et ce que vaut chaque état (`recolte.json`).
- `ZI 13 l.407` : le sort *Conservation* garde 1 à 2 points d'Encombrement de pièces à l'état Conservé sans limite de temps (`spells.json`, op `piecesMaintenues`).
- `ZI 13 l.459-462` : une préparation crue ne demande aucune Compétence ; une pièce Fraîche se prend telle quelle (`usageBrutDe`).
- `ZI 13 l.763-773`, `ZI 13 l.808-818`, `ZI 13 l.855` : les matières d'ouvrage, écailles de léviathan pour des plates et trempe au sang de dragon (`qualities.json`, `matiere`).
- `ZI 13 l.278-385` : rareté et dangerosité des pièces de créature. Valeurs maison pour ce que le tableau n'imprime pas : une variante prend la rareté de son espèce, un monstre nommé est Unique, une autre espèce reçoit une rareté par comparaison (`creatures.json`), et la dangerosité se lit sur la valeur du profil (1 200, 8 000 et 16 000 PX, `recolte.json`). Ne se récoltent pas : les gens, peaux-vertes, skavens, hommes-bêtes, hommes-lézards, animaux domestiques et familiers, démons, morts-vivants éthérés et êtres sans chair.
- `ZI 13 l.761` : composants que fournissent les Personnages.
- `ZI 13 l.864-884` : DR et composants des objets magiques, Difficulté du Savoir (Magie).

> « Les victimes qui subissent au moins 1 Blessure à cause d'une dague funeste reçoivent immédiatement un État *Empoisonné* auquel il est possible de résister avec un Test de **Résistance Complexe (-10)**. Chaque fois que la lame est utilisée, le MJ doit lancer un d10 en secret. Sur un 1, le poison s'est épuisé et la dague se brisera à sa prochaine utilisation. Les dagues funestes sont illégales dans toutes les provinces de l'Empire. » — `ZI 13 l.783`

> « Les cerfs, même les grands cerfs, perdent leur ramure chaque année. Malgré tout, il est extrêmement rare d'en trouver. Une épée dotée d'une telle poignée ne se brisera jamais pendant la bataille. Elle pourra rouiller, se fissurer, plier ou même se casser en mille morceaux suite à une chute en dehors d'un affrontement, mais elle restera toujours intacte tant que son utilisateur la manie. Certains pensent que cela reflète les combats brutaux qui opposent les mâles à l'automne. » — `ZI 13 l.796`

> « Si la ramure a été obtenue par la violence, une épée montée sur cette poignée infligera toujours un État *Hémorragique* à la fois à son utilisateur et à sa victime, chaque fois qu'elle inflige une Blessure Critique. Cette lame porte en elle l'écho de la violence infligée l'une des créatures élues de Taal, et elle se comporte en conséquence. » — `ZI 13 l.798`

> « Les nains des Montagnes Grises prélèvent de temps à autre la serre d'un grand aigle particulièrement majestueux qu'ils ont abattu, pour en faire une arme. Les « lames » façonnées par les forgerons nains à partir de ces serres sont exceptionnelles, mais leur principal intérêt est de contrarier les elfes sylvains d'Athel Loren. » — `ZI 13 l.806`

> « Souvent créés par les maîtres-fléchiers d'Ostermark et utilisés par les chasseurs les plus compétents, ces projectiles très prisés agissent comme des flèches elfiques. » — `ZI 13 l.829`

> « Les écailles acérées recouvrant les dragons barbelés sauvages qui rôdent dans les tunnels les plus profonds du Vieux Monde permettent de créer des pointes redoutables pour des carreaux ou des flèches. Elles sont incroyablement aiguisées et lorsqu'elles sont endommagées, le tranchant disparaît pour révéler une nouvelle pointe tout aussi affûtée. Les attaques effectuées avec ces munitions et qui infligent au moins une Blessure appliquent également un État *Hémorragique*. » — `ZI 13 l.837`

> « La substance utilisée par les trégaras pour réparer leur coquille est conservée dans des jarres hermétiques en terre, car elle durcit au contact de l'air. Une jarre contient assez de « sève » pour couvrir jusqu'à 6 carreaux d'arbalète. Ces derniers doivent ensuite être tirés dans la journée, avant de se fissurer sous l'effet de la sève et de devenir inutilisables. Les carreaux d'arbalète et les flèches traités ainsi gagnent l'Atout Perforante. » — `ZI 13 l.845`

Tables et profils : `ZI 13 l.769`, `ZI 13 l.779`, `ZI 13 l.792`, `ZI 13 l.804`, `ZI 13 l.812`, `ZI 13 l.827`, `ZI 13 l.835`, `ZI 13 l.843`, `ZI 13 l.849-859`.

**Implémente :** [État calculé](../implemente.generated.md#4eobjets-magiquesarmes-et-munitions-tirees-d-un-monstre-zi-13)

---

## Forger une rune — DPG 21, DPG 32, DPG 33, DPG 26

### Règle

#### Forger une rune › Qui sait le faire

- **Un nain** qui a la Compétence Artisanat des runes et le Talent *Magie des runes*. Chaque prise du Talent apprend une rune. (DPG 21 l.23, DPG 21 l.169, DPG 21 l.173)
- **Une rune maîtresse** demande le Talent *Magie des runes maîtresses*. (DPG 21 l.153)
- **Un Seigneur des runes** doit permettre qu'on vende ou qu'on fasse un objet à runes. Pour qui n'est pas nain, il faut aussi l'accord du chef de la forteresse. (DPG 32 l.31)

#### Forger une rune › Le Test étendu

1. **Aie l'objet**, tes outils de forgeron et un atelier. (DPG 33 l.7)
2. **Fais un Test d'Artisanat des runes par semaine**, ou par Activité entre deux aventures : Intermédiaire (+0) pour une rune, Difficile (−20) pour une rune maîtresse. (DPG 33 l.7)
3. **Réunis les DR de la rune.** Elle est alors gravée, et l'objet compte comme *Magique*. (DPG 33 l.7, DPG 33 l.9)

**Sur une Enclume du Destin** : +20 à ces Tests. (DPG 26 l.43)

#### Forger une rune › Bâcler pour aller plus vite

**À la fin d'une Activité**, tu peux laisser un défaut : +5 DR tout de suite, une seule fois par rune. (DPG 33 l.49)

**La première fois que la rune sert** pendant une aventure : (DPG 33 l.51)

| 1d10 | Défaut |
|---|---|
| 1 | Elle marche une minute, puis l'objet est détruit avec toutes ses runes |
| 2–3 | Elle marche une minute, puis elle est perdue |
| 4–5 | Elle marche jusqu'à la fin de l'aventure, puis elle est perdue |
| 6–8 | Elle abîme l'objet de 1 point, puis de 1 de plus au début de chaque aventure |
| 9–10 | Il faut dépenser 1 point de Chance chaque fois qu'on s'en sert |

(DPG 33 l.55-60)

#### Forger une rune › Les quatre interdits

- **Trois runes au plus par objet.** La même rune peut y être deux ou trois fois : ses effets s'ajoutent. (DPG 33 l.17, DPG 33 l.19)
- **Deux objets à la même rune** ne s'ajoutent pas : seul le plus fort compte. (DPG 33 l.19)
- **Une rune va sur l'objet de son genre**, en métal, en pierre ou en joyau, et jamais sur un objet déjà magique, sauf par des runes. Le MJ peut accepter un écart, avec un malus. (DPG 33 l.29, DPG 33 l.31, DPG 33 l.33)
- **Deux objets aux mêmes runes** à 100 mètres ou moins l'un de l'autre : seul le plus ancien marche. (DPG 33 l.37)
- **Une seule rune maîtresse par objet.** À 100 mètres ou moins de la même, seule la plus ancienne marche. (DPG 33 l.43)

### Preuves

> « Runesmithing is used for crafting magical runes, and to harness magic to reawaken or deactivate runes forged by others. It is a difficult, exacting Skill, that requires formidable concentration, with none of the immediate flashy effects of conventional spellcraft. » — `DPG 21 l.23`

> « You have learned the secret rites of creating a master rune… but whether you have the skill to successfully forge one still awaits to be seen. Choose a master rune from pages 127-131. If your Talent specifies a runic form or forms (e.g. Protection Runes), you must choose a master rune from the specified lists. » — `DPG 21 l.153`

> « You are inducted into the secret arcane traditions of the Dwarfs, with the knowledge of crafting magical runes. » — `DPG 21 l.169`

> « You can use the *Forge Rune* Endeavour to inscribe your chosen rune on an item. Each time you purchase this Talent, you learn a new rune you can craft. » — `DPG 21 l.173`

> « Any Character working magical runes upon an Anvil of Doom gains +20 to all Runesmithing Extended Tests. In addition, any Dwarf within 2 yards of an Anvil of Doom gains +20 on Tests to dispel magic with *Magic Resistance* (**WFRP Core Rulebook**). The Anvil of Doom is the only surface upon which a Dwarf can strike a Doom Rune (page 132). » — `DPG 26 l.43`

> « There are strict laws about the creation and possession of runic items, although they can differ from hold to hold. Items inscribed with permanent runes may not be sold to or created for any Dwarf without a Runelord's permission. Creating an item for a non-Dwarf must also have the authority of the leader of the hold. » — `DPG 32 l.31`

> « To forge a rune, choose one of the runes or master runes you have learned through Talents. Runes are always forged onto an existing, physical item, so you need to already own, purchase, or steal the Trapping you're inscribing the rune onto. Runesmithing also requires you to have your own Trade Tools (Smith), and access to a Workshop. If you don't have your own Workshop, you can work in your mentor's forge, or request access to a peer's Workshop as a Minor Favour (**WFRP Core Rulebook**). The actual forging process is resolved as an Extended Test. You can make one Test per week or Endeavour — a **Challenging (+0) Runesmithing** Test if forging a rune, or a **Hard (-20) Runesmithing** Test if forging a master rune. The number of SLs required to complete the process is specified in the rune's description. » — `DPG 33 l.7`

> « If the Extended Test is successful, the rune is successfully inscribed upon the target Trapping, transforming it into a runic item. Runic weapons, armour, etc. all count as magical items. » — `DPG 33 l.9`

> « No runic item can be inscribed with more than three runes. Unless the crafter is possessed of a once-in-a-generation talent, all Tests to inscribe a fourth rune onto an item automatically fail. » — `DPG 33 l.17`

> « A runic item may be inscribed with duplicates of the same rune, unless it is a master rune (see the Rule of Jealousy). The runes listed below explain the effects of a duplicated rune upon a runic item. Note that the effects of duplicate runes on the same runic item stack, but effects of duplicate runes on different runic items do not — creatures are only affected by whichever runic item has the most versions of that rune. » — `DPG 33 l.19`

> « Each of the categories of rune have specific rules about what items they can be forged upon. This is mostly self-explanatory —a weapon rune cannot be forged upon a crown, and so on. » — `DPG 33 l.29`

> « Furthermore, runes can only be applied to materials suitable for permanent inscription, typically metal, stone, or jewels. Runes cannot be traced in sand, or marked with chalk, or painted on a wall. Runes cannot be forged on magical items, except those already marked with a Dwarfen rune magic. It is very rare for a rune to be forged upon an object not crafted by Dwarfen hands. » — `DPG 33 l.31`

> « Runesmiths seldom experiment with new uses for their craft, but if a Character wants to bend the Rule of Form slightly — e.g. affixing a weapon rune to a spear, a talismanic rune to a cloak, or an engineering rune to a flame cannon — the GM may allow them to proceed with a negative modifier on their Runesmithing Tests. » — `DPG 33 l.33`

> « Outside of their apprenticeship, Runesmiths do not like to repeat their work, or imitate the works of others. If a runic item is within 100 yards of another runic item bearing the same combination of runes — including items that both bear the same single rune — then only the oldest runic item continues to function. All other imitators are rendered inert, deactivating their runes until the duplicate runic item is at least 100 yards away. » — `DPG 33 l.37`

> « A runic item may not be inscribed with more than one master rune. If more than one version of the same master rune appears within 100 yards of each other, then only the oldest master rune continues to function. All other iterations of that master rune are rendered inert, as described in the Rule of Pride. » — `DPG 33 l.43`

> « When you conclude a *Forge Rune* Endeavour, you may choose to introduce a Runic Flaw to the rune you're crafting. This provides an immediate +5 SL towards the ongoing Extended Test. A rune can only have one Runic Flaw, and in most instances, it is only worth acquiring one if the rune is needed in time for the next adventure. » — `DPG 33 l.49`

> « A Runic Flaw is slow to materialise, and the Runesmith may not realise they have made a mistake. However, the first time a completed rune with a Runic Flaw activates its effects during an adventure, roll 1d10 and consult the Runic Flaw table to determine its effects. » — `DPG 33 l.51`

Tables et profils : `DPG 33 l.55-60`.

---

## Runes d'arme — DPG 34

### Règle

#### Les runes › Sur une arme de corps à corps

| Rune | DR | Effet, par rune gravée |
|---|---|---|
| Fendoir | 10 | +1 Dégât |
| Coupe | 10 | Ignore 2 PA |
| Rancune | 10 | +10 pour toucher et +1 Dégât contre un ennemi à qui tu voues une Rancune de sang. À la fin de l'aventure, s'il est mort, choisis-en un autre |
| Puissance | 10 | +3 Dégâts contre plus grand que toi |
| Vitesse | 10 | +10 d'Initiative au combat |
| Châtiment | 12 | Ajoute 20 au lancer de ses Blessures Critiques |
| Effroi | 14 | Arme dégainée, *Peur (1)*, et 1 de plus par rune |
| Frappe | 14 | +10 de Corps à corps avec cette arme |
| Fureur | 15 | Un niveau de *Maniement de deux armes*, même avec cette seule arme en main, contre deux cibles |
| Feu | 16 | Éclaire à 20 mètres, et 1 État *En flammes* à qui elle blesse |

(DPG 34 l.13-73)

**Avec deux ou trois runes de Feu**, l'arme tire aussi, par la Capacité de Tir : portée de ton Bonus de Force Mentale, *Explosion 4*, aucun Dégât, mais 1 État *En flammes* par rune. (DPG 34 l.39)

#### Les runes › Maîtresses, sur une arme

| Rune maîtresse | DR | Effet |
|---|---|---|
| Destruction | 20 | Quand elle touche ou pare au corps à corps, elle détruit l'arme magique adverse |
| Vol | 20 | Se lance à trois fois ton Bonus de Force, avec l'Atout *Précise*, et revient dans ta main |
| Tueur | 20 | Contre un genre d'ennemi choisi, inverse les dés de tes attaques et de ses Blessures Critiques |
| Hâte | 20 | Atout *Rapide*, et −30 pour la parer au lieu de −10 |
| Snorri Spangelhelm | 22 | Un Test de Corps à corps raté devient réussi, avec 0 DR |
| Skalf Marteau-Noir | 28 | Chaque attaque réussie est un Coup Critique |
| Alaric le Fou | 30 | Ignore l'armure, ses Atouts et tout ce qu'elle apporte |

(DPG 34 l.75-115)

### Preuves

> « Once drawn, the weapon's blade bursts into flames, providing 20 yards of illumination, and inflicting 1 *Ablaze* Condition on enemies it inflicts damage upon. A weapon with two or three Runes of Fire can be used to make ranged attacks using Ballistic Skill, with a Range equal to the wielder's Willpower Bonus, and the *Blast 4* Quality. This attack deals no Damage, but inflicts 1 *Ablaze* Condition for each Rune of Fire. » — `DPG 34 l.39`

Tables et profils : `DPG 34 l.13-73`, `DPG 34 l.75-115`.

---

## Runes d'armure — DPG 34

### Règle

#### Les runes › Sur une armure

**Seulement sur une armure complète de gromril.** Un heaume de gromril en profite aussi. (DPG 34 l.119)

| Rune | DR | Effet, par rune gravée |
|---|---|---|
| Pierre | 10 | +1 PA. Des armures qui n'ont que des runes de Pierre marchent côte à côte |
| Fer | 12 | +2 Blessures, perdues quand tu l'enlèves |
| Résistance | 12 | +10 pour parer au corps à corps |
| Protection | 12 | 2 Dégâts de moins des tirs et des sorts. À 0, tu ne perds rien |
| Force | 14 | En Charge, des Dégâts en plus, égaux aux PA de ton endroit le mieux couvert |
| Robustesse | 14 | +10 d'Endurance |

(DPG 34 l.121-155)

| Rune maîtresse | DR | Effet |
|---|---|---|
| Gromril | 20 | Plus de *Points faibles*, jamais abîmée, et rien ne baisse ses PA. Ce qui ignore l'armure l'ignore toujours |
| Acier | 20 | 10 Blessures au plus d'un seul coup |
| Adamant | 22 | Inverse les dés de tes Blessures Critiques |

(DPG 34 l.157-173)

### Preuves

> « Armour runes can only be forged upon a Gromril Suit (page 95). If a Character is also wearing a Gromril Helm, Open or Closed, the armour rune extends its benefits to the helm as well. » — `DPG 34 l.119`

Tables et profils : `DPG 34 l.121-155`, `DPG 34 l.157-173`.

---

## Talismans runiques — DPG 34

### Règle

#### Les runes › Sur un talisman

**Sur un bijou ou un objet personnel** : anneau, amulette, ceinture, couronne, cor. (DPG 34 l.177)

| Rune | DR | Effet, par rune gravée |
|---|---|---|
| Vue claire | 8 | Contre l'œil : voit à travers brume et fumée. Deux : même magiques, et dans le noir complet |
| Vérité | 8 | Brille au contact d'un faux. Deux : d'une illusion aussi. Trois : montre comment on a triché |
| Vue lointaine | 10 | Contre l'œil : voit net à 1,6 km. Deux : à 3 km. Trois : à 6 km |
| Fournaise | 10 | Jamais *En flammes* ni gêné par la chaleur, et 4 Dégâts de feu en moins |
| Chance | 10 | 1 point de Chance de plus. L'enlever le fait perdre jusqu'à la séance suivante |
| Guérison | 10 | Après une bonne nuit, ton Bonus d'Endurance en Blessures |
| Brise-sort | 10 | Une fois par aventure, ton Test de *Résistance à la Magie* compte comme un 01 |
| Mange-sort | 10 | Un sort que tu dissipes ainsi ne revient pas avant ton Bonus de Force Mentale en Rounds. Deux : en heures. Trois : en semaines |
| Garde | 15 | −10 aux attaques et aux sorts contre toi |

(DPG 34 l.179-231)

| Rune maîtresse | DR | Effet |
|---|---|---|
| Équilibre | 20 | Quand un ennemi en vue lance un sort, inverse les dés de son Test ou du tien |
| Labeur | 20 | Une Activité de plus entre deux aventures |
| Passage | 20 | Au pas, tu traverses arbres, roche et grilles, sans t'y arrêter. Ni animaux, ni morts-vivants |
| Royauté | 24 | Inverse les dés de Charme, Intimidation et Commandement envers des nains |
| Vengeance | 24 | Qui te blesse au corps à corps prend 2d10 Dégâts, à un endroit au hasard |

(DPG 34 l.233-261)

### Preuves

> « Runic Talismans can only be forged upon jewellery or other personal effects — most commonly rings, for convenience, but also amulets, jewels, belts, crowns, robes, warhorns or, where appropriate, a drinking vessel. » — `DPG 34 l.177`

Tables et profils : `DPG 34 l.179-231`, `DPG 34 l.233-261`.

---

## Runes de protection — DPG 34

### Règle

#### Les runes › Sur un objet de la communauté

**Icône, tonneau de bière, bannière, statue ou porte.** Elles servent à tous les alliés nains à 6 mètres. (DPG 34 l.265)

| Rune | DR | Effet, par rune gravée |
|---|---|---|
| Serrure | 6 | Les serrures proches ne se crochètent plus, sauf par la magie ou la clé. Deux : même par la magie. Trois : même avec la clé, sauf pour l'artisan ou son descendant |
| Alarme | 8 | Hurle quand entre une créature Petite ou plus grande. Deux : dit une phrase. Trois : prévient l'artisan par la pensée |
| Découverte | 8 | Brille près d'un métal ou d'une gemme choisis |
| Détection | 8 | Rougeoie près d'un genre de créature choisi |
| Représailles | 8 | 1 État *En flammes* à qui profane un mort |
| Purification | 10 | +20 contre les poisons de l'air et de l'eau |
| Sanctuaire | 10 | +10 aux Tests de *Résistance à la Magie* |
| Tueur de vermine | 10 | Rongeurs, skavens et rats ogres perdent 2 Blessures en entrant et à chaque Tour, sans rien retrancher |
| Lenteur | 12 | Qui veut engager un allié court 4 mètres de moins, sans descendre sous sa Marche |
| Courage | 14 | +10 aux Tests de Psychologie |
| Bataille | 18 | Un Avantage au début du combat |

(DPG 34 l.267-331)

| Rune maîtresse | DR | Effet |
|---|---|---|
| Purge du Chaos | 20 | Inverse les dés contre la Corruption, la mutation et sur leurs tables. Face à un démon *Instable*, tu comptes 2 Avantages de plus pour les Blessures qu'il perd |
| Stromni Barbe-Rouge | 20 | Un Avantage au début du combat, à 12 mètres, ou 24 sur une bannière |
| Grimnir | 22 | Inverse les dés des tirs ennemis contre les alliés |
| Grungni | 22 | Inverse les dés des sorts ennemis contre les alliés |
| Valaya | 22 | Inverse les dés de *Résistance à la Magie*, contre tout sort en vue, et contre les sorts qui durent |

(DPG 34 l.333-361)

### Preuves

> « Protection runes can only be forged upon items of communal significance, such as religious icons, ale kegs, war banners, or permanent installations (sculptures, gatehouses, etc.). Their creation blurs the line between craft and ceremony, and is often undertaken by a priest of the Ancestor Gods. Unlike other runes, which only apply their effects to the bearer, a Protection Rune's range of effect extends 6 yards, affecting any Dwarf allies within range. Especially well-displayed Protection Runes may extend their benefit further, at the GM's discretion. » — `DPG 34 l.265`

Tables et profils : `DPG 34 l.267-331`, `DPG 34 l.333-361`.

---

## Runes d'ingénierie — DPG 34

### Règle

#### Les runes › Sur une machine de guerre

**Lance-rancune, baliste ou canon à poudre noire**, de facture naine. (DPG 34 l.365)

| Rune | DR | Effet, par rune gravée |
|---|---|---|
| Forge | 10 | Une fois par aventure, annule une Maladresse ou un raté |
| Traque | 10 | +20 pour toucher un ennemi qui vole |
| Vaillant | 10 | +10 de Force Mentale aux servants nains |
| Recharge | 12 | *Recharge* baisse de 2. À 0, le Défaut disparaît, sauf avec l'Atout *Salve*, où il reste à 1 |
| Précision | 14 | +10 pour toucher |
| Pénétration | 14 | +2 Dégâts |
| Résolu | 14 | Un Avantage aux servants nains au début du combat, perdu au corps à corps ou loin de la machine |
| Brûlure | 16 | 1 État *En flammes* à la cible |

(DPG 34 l.367-413)

| Rune maîtresse | DR | Effet |
|---|---|---|
| Défense | 20 | Les servants sont toujours bien à couvert : −30 pour leur tirer dessus |
| Camouflage | 20 | La machine est invisible jusqu'à son premier tir du combat |
| Immolation | 20 | En Action gratuite, un servant la fait exploser : 15 Dégâts et *En flammes* à 6 mètres |
| Embrochement | 22 | Une fois par aventure, ton tir compte comme un 01 et un Coup Critique, à l'endroit de ton choix |

(DPG 34 l.415-437)

### Preuves

> « Engineering runes can only be forged upon Dwarf artillery weapons — specifically Grudge Throwers, Bolt Throwers, or Blackpowder cannons. They are not usually applied to Engineering weapons. » — `DPG 34 l.365`

Tables et profils : `DPG 34 l.367-413`, `DPG 34 l.415-437`.

---

## Runes du Destin — DPG 34, DPG 26

### Règle

#### Les runes › Sur une Enclume du Destin

- **Qui les connaît** : quiconque a appris une rune maîtresse les connaît toutes les trois. (DPG 34 l.443)
- **Les frapper** : une Action, et un Test d'Artisanat des runes Difficile (−20). On peut les dissiper comme un sort. (DPG 34 l.443)
- **Foyer et Demeure** : jusqu'à la fin du prochain Round, les nains à 25 mètres comptent comme ayant fait 01 à leurs Tests de Calme. (DPG 34 l.447)
- **Serment et Acier** : jusqu'à la fin du prochain Round, +2 PA à l'armure de tous les nains à 25 mètres. (DPG 34 l.451)
- **Courroux et Ruine** : 12 Dégâts à tous les ennemis à 25 mètres, à un endroit au hasard. (DPG 34 l.455)
- **L'Enclume elle-même** : *Incassable*, un bon abri pour qui est derrière, et +20 pour dissiper par *Résistance à la Magie* aux nains à 2 mètres. (DPG 26 l.43, DPG 26 l.45)

### Preuves

> « Any Character working magical runes upon an Anvil of Doom gains +20 to all Runesmithing Extended Tests. In addition, any Dwarf within 2 yards of an Anvil of Doom gains +20 on Tests to dispel magic with *Magic Resistance* (**WFRP Core Rulebook**). The Anvil of Doom is the only surface upon which a Dwarf can strike a Doom Rune (page 132). » — `DPG 26 l.43`

> « Characters positioned behind an Anvil of Doom gain the benefit of hard cover. The Anvil of Doom itself is functionally *Unbreakable*, though some disasters have tested and overcome this indestructibility, mostly due to excessive use of Doom Runes within a single battle. » — `DPG 26 l.45`

> « Any Character who has learned a Master Rune also learns all three Doom Runes. Instead of an Extended Test, Doom Runes are activated as an Action, requiring a **Hard (–20) Runesmithing** Test. The effects of a Doom Rune can be Dispelled (**WFRP Core Rulebook**) as though they were a spell. » — `DPG 34 l.443`

> « The blessing of Valaya affirms a Dwarf's resolve to fight and die without fear. All Dwarfs within 25 yards of the Anvil of Doom may count as rolling 01 on any Cool Tests (**WFRP Core Rulebook**) they make until the end of the next Round. » — `DPG 34 l.447`

> « The blessing of Grungni enchants the armour of his children with supernatural resilience. All Dwarfs within 25 yards of the Anvil of Doom improve the AP of any armour they're wearing by 2, until the end of the next Round. » — `DPG 34 l.451`

> « The blessing of Grimnir unleashes the war god's fury in a raging storm of splitting earth and darkening skies. All enemies within 25 yards of the Anvil of Doom are struck for 12 Damage to a random location, reduced by Toughness Bonus and Armour Points. » — `DPG 34 l.455`
