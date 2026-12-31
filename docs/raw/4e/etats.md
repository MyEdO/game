# Atlas RAW — États

> Référentiel autosuffisant des règles WFRP4 (RAW). Chaque règle cite `LDB NN l.X-Y` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Principes généraux](#principes-généraux)
- [États multiples et cumul](#états-multiples-et-cumul)
- [États et Détermination](#états-et-détermination)
- [Assourdi](#assourdi)
- [À Terre](#à-terre)
- [Aveuglé](#aveuglé)
- [Brisé](#brisé)
- [Empêtré](#empêtré)
- [Empoisonné](#empoisonné)
- [En Flammes](#en-flammes)
- [Exténué](#exténué)
- [Hémorragique](#hémorragique)
- [Inconscient](#inconscient)
- [Sonné](#sonné)
- [Surpris](#surpris)
- [Paniqué](#paniqué)
- [Table récapitulative](#table-récapitulative)

---

## Principes généraux

### Règle

#### Subir un État

- **Tu perds tous tes Avantages** dès que tu en reçois un. (LDB 16 l.7)
- **Chaque État dit combien il dure.** Un sort ou une Blessure critique peut en décider autrement. (LDB 16 l.5)

### Preuves

Les États représentent les effets des événements survenant au cours des aventures. Ils peuvent être notés sur la feuille de personnage ou symbolisés par des pions.

La durée de chaque État est précisée dans sa description ; cependant, certaines causes (sort, Blessure critique) peuvent modifier cette durée.

> « Si vous subissez un État quel qu'il soit, vous perdez immédiatement tout Avantage. » — `LDB 16 l.7`

**Sources RAW** :
- `LDB 16 l.5-7` — définition des États + perte d'Avantage immédiate

**Voir aussi** : Avantage (`combat.md`), Détermination (`destin.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsprincipes-generaux)

---

## États multiples et cumul

### Règle

#### En avoir plusieurs

- **Le même plusieurs fois** : les malus s'ajoutent. Trois États Exténué donnent −30 à tous tes Tests. (LDB 16 l.11)
- **Des États différents** : seul le plus fort malus compte. Exténué et À Terre donnent −20, pas −30. (LDB 16 l.13)
- **À Terre, Inconscient et Surpris** : tu l'es ou tu ne l'es pas. (LDB 16 l.37, LDB 16 l.115, LDB 16 l.137)

### Preuves

Deux règles de cumul s'appliquent selon que l'on parle du **même** État ou d'États **différents** :

### Même État : cumul additif des pénalités

Un personnage peut subir plusieurs fois le même État. Les pénalités s'accumulent.

> « Si vous avez 3 États _Hémorragique_, vous perdez 3 Points de Blessure par Round ; de même, si vous avez 3 États _Exténué_, vous subissez une pénalité de -30 à tous vos Tests. » — `LDB 16 l.11`

### États différents : on n'applique que la pénalité la plus forte

> « Vous pouvez également être sous l'emprise d'États différents simultanément. Lorsque cela se produit, les effets _ne se cumulent pas_ ; vous choisissez la pénalité la plus importante et vous l'appliquez. Donc, si vous êtes sous l'emprise des États _Exténué_ et _À Terre_, vous ne subirez qu'une pénalité de -20 à vos Test, et non de -30. » — `LDB 16 l.13`

**Note RAW importante** : cette règle de non-cumul s'applique aux **pénalités aux Tests**. Les autres effets distincts (dégâts périodiques d'Hémorragique, contraintes de mouvement d'À Terre, etc.) s'appliquent bien simultanément.

**Exceptions au cumul** : plusieurs États **ne se cumulent pas du tout** (un seul pion possible) :
- **À Terre** (LDB 16 l.37 : « soit vous êtes *À Terre*, soit vous ne l'êtes pas »)
- **Inconscient** (LDB 16 l.115 : « L'État *Inconscient* ne se cumule pas – soit vous êtes *Inconscient*, soit vous ne l'êtes pas. »)
- **Surpris** (LDB 16 l.137 : « L'État *Surpris* ne se cumule pas, et donc vous ne pouvez pas en subir plusieurs, même si, techniquement, vous pouvez être surpris plus d'une fois dans un même Round. »)

**Sources RAW** :
- `LDB 16 l.11-13` — règle de cumul (même État = additif ; États différents = pénalité la plus forte seule)
- `LDB 16 l.37` — À Terre ne se cumule pas
- `LDB 16 l.115` — Inconscient ne se cumule pas
- `LDB 16 l.137` — Surpris ne se cumule pas

**Implémente :** [État calculé](../implemente.generated.md#4eetatsetats-differents-on-n-applique-que-la-penalite-la-plus-forte)

---

## États et Détermination

### Règle

#### S'en défaire tout de suite

**Dépense un point de Détermination** : tu retires un État. Si c'est À Terre, tu regagnes 1 Blessure en te relevant. (LDB 16 l.21, LDB 17 l.61)

### Preuves

Un État peut être annulé en dépensant un Point de Détermination.

**Sources RAW** :
- `LDB 16 l.19-21` — mention générale ; renvoi p. 171

**Voir aussi** : Détermination (`destin.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsetats-et-determination)

---

## Assourdi

### Règle

#### Effets

- **−10 aux Tests où il faut entendre.** (LDB 16 l.29)
- **On te frappe à +10** au corps à corps, de côté ou par derrière, en plus des autres bonus. Avoir plusieurs États Assourdi n'y change rien. (LDB 16 l.29)

#### S'en défaire

**Tout seul** : un de moins à la fin de chaque Round, sauf le premier. (LDB 16 l.29)

### Preuves

**Comment l'obtenir** : bruit tonitruant, coup à la tête.

**Effets** :
- Pénalité de **-10** à tous les Tests impliquant l'audition.
- Tout adversaire attaquant en combat rapproché **par le flanc ou par derrière** gagne un bonus supplémentaire de **+10** pour toucher.

> « ce bonus n'est pas augmenté avec de multiples États _Assourdi_ » — `LDB 16 l.29`

**Retrait** : 1 pion retiré **à la fin de chaque Round après le premier**.

**Cumul** : oui (plusieurs pions possibles, mais le bonus de flanc/derrière ne s'augmente pas).

**Sources RAW** :
- `LDB 16 l.29` — effets + retrait

**Voir aussi** : Aveuglé (état analogue pour la vue)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsassourdi)

---

## À Terre

### Règle

#### Effets

- **Ton Mouvement** sert à te relever, ou à ramper de la moitié de ton Mouvement en mètres. À 0 Blessure, tu ne peux que ramper. (LDB 16 l.35)
- **−20 aux Tests où tu bouges.** (LDB 16 l.35)
- **On te frappe à +20** au corps à corps. (LDB 16 l.35)

#### S'en défaire

**Relève-toi**, avec ton Mouvement. (LDB 16 l.35, LDB 16 l.39)

### Preuves

**Comment l'obtenir** : plus aucun Point de Blessure disponible, chute, coup d'une chose très grande.

**Effets** :
- Pendant le tour : le Mouvement ne peut servir qu'à **se relever** ou à **ramper** (½ Mouvement en mètres).
  - Si aucune Blessure restante : on ne peut **que ramper**.
- Pénalité de **-20** à tout Test impliquant un déplacement quelconque.
- Tout adversaire en Combat au Corps à corps gagne **+20** pour toucher.

**Retrait** : en se **relevant** (action de mouvement).
- **VERROU à 0 Point de Blessure** (`LDB 18 l.15`) : « Jusqu'à ce que vous puissiez au moins guérir 1 Point de Blessure, vous ne pourrez pas vous débarrasser de cet État ».
- **Par un Point de Détermination** (`LDB 17 l.61`) : « Retirez un État : si vous retirez l'État à Terre, regagnez 1 Point de Blessure lorsque vous vous mettez debout. » — la Blessure rendue lève le verrou ci-dessus.
- **Survit à la fin de la rencontre tant que le verrou tient** (`LDB 18 l.15`) : la fin de la rencontre ne le relève pas ; seul un État qui dure la rencontre (`LDB 18 l.53`) en tombe. Code : `etatsDeRencontre` (`src/engine/persistence.ts`).

**Cumul** : **non** — soit on est À Terre, soit on ne l'est pas.

**Sources RAW** :
- `LDB 16 l.33-39` — effets, contraintes de mouvement, retrait, non-cumul
- `LDB 17 l.61` — retrait par Détermination, et le Point de Blessure regagné en se mettant debout
- `LDB 18 l.15` — gagner l'État À Terre à 0 PB, et le verrou tant qu'aucune Blessure n'est guérie

**Voir aussi** : Traumatisme (`traumatisme.md`), Inconscient
**Implémente :** [État calculé](../implemente.generated.md#4eetatsa-terre)

---

## Aveuglé

### Règle

#### Effets

- **−10 aux Tests où il faut voir.** (LDB 16 l.45)
- **On te frappe à +10** au corps à corps. (LDB 16 l.45)

#### S'en défaire

**Tout seul** : un de moins à la fin de chaque Round, à partir du suivant. (LDB 16 l.47)

### Preuves

**Comment l'obtenir** : éclair lumineux, liquide dans les yeux.

**Effets** :
- Pénalité de **-10** à tous les Tests impliquant la vue.
- Tout adversaire attaquant en combat rapproché gagne **+10** pour toucher.

**Retrait** : 1 pion retiré **à la fin de chaque Round, à partir du prochain Round**.

**Sources RAW** :
- `LDB 16 l.43-47` — effets + retrait

**Voir aussi** : Assourdi
**Implémente :** [État calculé](../implemente.generated.md#4eetatsaveugle)

---

## Brisé

### Règle

#### Effets

- **Tu fuis** avec ton Mouvement et ton Action, le plus vite possible, jusqu'à être à l'abri et hors de vue. Là, ton Action sert à mieux te cacher. (LDB 16 l.52)
- **−10 à tous les Tests**, sauf pour courir ou te cacher. (LDB 16 l.52)

#### S'en défaire

- **À la fin du Round, si tu n'es pas Engagé** : Test de Calme. Réussi, retires-en 1, et 1 de plus par DR. Accessible (+20) si tu es bien caché loin du danger, Très Difficile (−30) si la menace est tout près. (LDB 16 l.54)
- **Un Round entier caché**, hors de vue de tout ennemi : 1 de moins. (LDB 16 l.56)
- **Le dernier retiré**, prends 1 État Exténué. (LDB 16 l.58)

### Preuves

**Comment l'obtenir** : terreur, défaite psychologique, panique — principalement via les règles de Psychologie (Peur, Terreur).

**Effets** :
- Mouvement et Action **doivent être utilisés pour fuir** aussi loin et aussi vite que possible, hors de vue de l'ennemi ; une fois à l'abri, l'Action peut servir à se dissimuler.
- Pénalité de **-10** à tous les Tests **autres** que ceux impliquant la **course** ou la **dissimulation**.

**Retrait** :
- **Engagé** avec un ennemi : aucun Test de récupération possible.
- **Non Engagé** : à la fin de chaque Round, Test de **Calme** (Difficulté selon les circonstances) ; chaque DR retire 1 État Brisé supplémentaire.
- Passer un Round entier **caché hors de vue** de tout ennemi : retire **1 État Brisé**.

> « il est plus facile de vous reprendre pour recouvrer vos esprits si vous vous cachez derrière un tonneau au fond d'une impasse située loin du danger (Accessible +20) plutôt que lorsque vous vous trouvez à trois enjambées d'un démon salivant qui réclame votre sang (Très difficile -30). » — `LDB 16 l.54`

**Cumul** : oui (plusieurs pions, chacun retiré séparément).

**Sources RAW** :
- `LDB 16 l.50-58` — effets, contraintes de comportement, retrait

**Voir aussi** : Psychologie (`psychologie.md`), Exténué
**Implémente :** [État calculé](../implemente.generated.md#4eetatsbrise)

---

## Empêtré

### Règle

#### Effets

- **Pas de Mouvement.** (LDB 16 l.64)
- **−10 aux actions où tu bouges**, Empoignade comprise. (LDB 16 l.64)

#### S'en défaire

**Ton Action** : Test opposé de Force contre ce qui te tient. Réussi, retires-en 1, et 1 de plus par DR. (LDB 16 l.66)

### Preuves

**Comment l'obtenir** : cordes, toile d'araignée, empoignade, tout ce qui restreint le déplacement.

**Effets** :
- Pendant le tour : **Mouvement nul** (impossible de se déplacer).
- Toute action impliquant un déplacement subit une pénalité de **-10** (dont l'Empoignade).

**Retrait** : Test opposé de **Force** contre la source de l'empêtrement (Action) ; chaque DR retire 1 État Empêtré supplémentaire.

**Lecture maison révisable** (#7629). Le livre parle d'une seule source (`LDB 16 l.66`) et ne dit pas quoi opposer quand plusieurs tiennent la même victime. Le Test affronte la plus dure de celles qui tiennent encore : le DR exigé d'un filet (`ZI 13 l.51`) avant toute Force, puis le plus grand DR exigé ou la plus grande Force, et à égalité la dernière posée. Les États Empêtré retirés sont d'abord ceux de cette source, puis ceux des autres. Une source hors de combat n'oppose rien, sauf la Force que sa pose a fixée. Les Dégâts d'un filet barbelé (`ZI 13 l.53`) tombent à toute tentative tant qu'un de ses États tient ; l'échec n'ajoute un État que face au filet.

**Cumul** : oui.

**Sources RAW** :
- `LDB 16 l.60-66` — définition et effets de déplacement
- `LDB 16 l.72` — retrait par Test de Force opposé (chaque DR retire un État _Empêtré_ supplémentaire)

> « Vous pouvez utiliser votre Action pour retirer l'État _Empêtré_ en réussissant un Test opposé **de Force** contre la source de cet empêtrement, et chaque DR obtenu permet de retirer un État _Empêtré_ supplémentaire. » — `LDB 16 l.66`

**Voir aussi** : Empoignade (`combat.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsempetre)

---

## Empoisonné

### Règle

#### Être empoisonné › Chaque Round

**Tant que tu es *Empoisonné*** : −10 à tous tes Tests. (LDB 16 l.72)

1. **À la fin du Round, perds 1 Blessure** par État *Empoisonné*, sans rien retrancher. (LDB 16 l.11, LDB 16 l.72)
2. **Fais un Test de Résistance.** Le poison en fixe la Difficulté. Un Test de Guérison donne le même résultat. (LDB 16 l.70, LDB 16 l.76)
3. **Réussi** : retire 1 État *Empoisonné*, et 1 de plus par DR. (LDB 16 l.76)
4. **Le dernier retiré**, prends 1 État *Exténué*. (LDB 16 l.78)

#### Être empoisonné › À 0 Blessure

- **Tu ne peux rien soigner** tant qu'il te reste un État *Empoisonné*. (LDB 16 l.74)
- **Tu tombes *Inconscient*** : après autant de Rounds que ton Bonus d'Endurance, Test de Résistance, ou la mort. (LDB 16 l.74)

#### Soigner un empoisonné › Le nécessaire antipoison

**Un Test de Guérison réussi avec lui retire tous les États *Empoisonné*.** Il faut au moins 2 Rounds. Prix : 3 CO, Disponibilité Limitée. (LDB 67 l.13, LDB 67 l.42)

### Preuves

**Comment l'obtenir** : ingestion ou injection de poison ou venin.

**Effets** :
- **À la fin de chaque Round** : perte de **1 Point de Blessure**, en ignorant tous les modificateurs.
- Pénalité de **-10** à tous les Tests.
- À **0 PB** en étant Empoisonné : impossible de soigner des Blessures tant que des États Empoisonné subsistent.
- **Inconscient** en étant Empoisonné : Test de Résistance après un nombre de Rounds égal au Bonus d'Endurance — en cas d'échec, mort dans d'horribles souffrances.

**Retrait** :
- À la fin de chaque Round : Test de **Résistance** ; succès = retire 1 État Empoisonné (+ 1 par DR).
- Test de **Guérison** réussi : même résultat.
- La difficulté dépend du poison ou venin en question.
- Une fois tous les États Empoisonné retirés : **gain de 1 État Exténué**.

**Cumul** : oui (1 dégât par pion par Round).

**Sources RAW** :
- `LDB 16 l.68-78` — définition, effets, retrait, conséquences à 0 PB et Inconscient

**Voir aussi** : Traumatisme (`traumatisme.md`), Exténué, Drogues et poisons (`LDB 71`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsempoisonne)

---

## En Flammes

### Règle

#### Effets

**À la fin du Round, tu subis 1d10 Dégâts**, +1 par État En Flammes après le premier. Retranche ton Bonus d'Endurance et l'armure de ton endroit le moins protégé. Au moins 1 Blessure. (LDB 16 l.84)

#### S'en défaire

**Test d'Athlétisme.** Réussi, retires-en 1, et 1 de plus par DR. Plus facile dans le sable, plus dur dans une cuisine pleine d'huile. (LDB 16 l.84)

### Preuves

**Comment l'obtenir** : contact avec le feu (si le personnage est inflammable — vêtements, etc.) ; certains effets magiques ou divins peuvent enflammer même les non-combustibles.

**Effets (fin de chaque Round)** :
- Subir **1d10 Points de Blessure**, modifié par le **Bonus d'Endurance** (BE) et les **PA de la localisation la moins protégée** (minimum 1 Blessure).
- Pour chaque État En flammes **supplémentaire** : **+1 aux Dégâts** subis.

> « si vous avez 3 États _En flammes_, vous subissez 1d10+2 Points de Blessure. » — `LDB 16 l.84`

Formule : `max(1, 1d10 + (pions - 1) - BE - PA_min)`

**Retrait** : Test d'**Athlétisme** (Difficulté selon les circonstances : rouler dans du sable = plus facile, cuisine pleine d'huile = plus difficile) ; succès = retire 1 État En flammes (+ 1 par DR).

**Sources RAW** :
- `LDB 16 l.80-84` — condition d'inflammabilité, dégâts, formule, retrait

**Voir aussi** : Traumatisme (`traumatisme.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsen-flammes)

---

## Exténué

### Règle

#### Effets

**−10 à tous tes Tests.** (LDB 16 l.90)

#### S'en défaire

- **Du repos.** Le MJ décide combien : un Round, une heure ou deux, ou une longue nuit. (LDB 16 l.92, LDB 16 l.101)
- **Un sort ou un effet divin.** (LDB 16 l.92)
- **En ôtant la cause**, par exemple une charge trop lourde. (LDB 16 l.92)

#### Se fatiguer à la tâche <!-- option: Se fatiguer à la tâche -->

**Pour un effort épuisant :** (LDB 16 l.97)

1. **Tiens autant de Rounds** que ton Bonus d'Endurance. (LDB 16 l.97)
2. **Fais un Test de Résistance.** Raté, prends 1 État Exténué. (LDB 16 l.97)
3. **Réussi**, tes DR retardent d'autant de Rounds le Test suivant. (LDB 16 l.97)

### Preuves

**Comment l'obtenir** (plusieurs sources) :
- Une fois tous les États Brisé dissipés : **gain de 1 État Exténué**.
- Une fois tous les États Sonné dissipés : **gain de 1 État Exténué** (si pas déjà Exténué).
- Une fois tous les États Hémorragique retirés : **gain de 1 État Exténué**.
- Une fois tous les États Empoisonné retirés : **gain de 1 État Exténué**.
- Une fois l'État Inconscient levé : **gain de 1 État Exténué** (avec À Terre).
- **Option MJ** : échouer un Test de Résistance après (BE) Rounds d'actions exténuantes.
- **Encombrement** excessif (voir LDB 61).
- **Cauchemars** (LDB 21) : Test de Calme Facile (+40) raté → 1 État Exténué.
- **Frénésie** (LDB 21) : quand la Frénésie prend fin (plus d'ennemi en ligne de vue, ou gain d'État Sonné/Inconscient) → **gain de 1 État Exténué** immédiat. `LDB 21 l.33`

**Effets** :
- Pénalité de **-10** à tous les Tests (par pion ; 3 États Exténué = -30).

**Retrait** : **repos** (durée laissée au MJ selon le style de partie), sort ou effet divin ; dans certains cas (Encombrement), modifier la charge peut suffire.

> « C'est le MJ qui va décider du temps nécessaire pour retirer un État _Exténué_, et ce, bien souvent en fonction du type de partie que vous jouez. » — `LDB 16 l.101`

Valeur `maison`, règle optionnelle `extenue-recuperation` : une nuit de repos les retire tous (défaut) ; au choix de la table s'y ajoute, hors combat, un État retiré toutes les deux heures (« une heure ou deux »), ou par Round. MyEdO/game#6866

> « C'est le MJ qui va décider du temps nécessaire pour retirer un État _Exténué_. » — `LDB 16 l.101`

**Cumul** : oui (chaque pion ajoute -10 ; pas de plafond RAW précisé).

**Sources RAW** :
- `LDB 16 l.86-101` — définition, effets, retrait, option MJ Se fatiguer, durée de repos
- `LDB 21 l.33` — Frénésie : gain Exténué à la fin de la Frénésie

**Voir aussi** : Brisé, Sonné, Hémorragique, Empoisonné, Inconscient, Traumatisme (`traumatisme.md`), Psychologie (`psychologie.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatsextenue)

---

## Hémorragique

### Règle

#### Effets

- **Perds 1 Blessure à la fin du Round**, sans rien retrancher. (LDB 16 l.105)
- **−10 aux Tests** contre une Blessure purulente, une Infection mineure ou une Infection du sang. (LDB 16 l.105)

#### À 0 Blessure

1. **Tu ne perds plus de Blessures**, et tu tombes Inconscient tout de suite. (LDB 16 l.105) <!-- id: tombe -->
2. **À la fin du Round, lance 1d100** : tu meurs si tu fais 10 ou moins par État Hémorragique. Avec trois, c'est 30 ou moins. (LDB 16 l.105) <!-- id: meurt -->
3. **Un double te sauve un peu** : 1 État Hémorragique de moins. (LDB 16 l.105) <!-- id: double -->

**Tu ne te réveilles pas** tant qu'il en reste. (LDB 16 l.105) <!-- id: reveil -->

#### S'en défaire

- **Test de Guérison** : réussi, 1 de moins, et 1 de plus par DR. (LDB 16 l.107) <!-- id: soin -->
- **Un sort ou une prière qui soigne** : 1 de moins par Blessure guérie. (LDB 16 l.107) <!-- id: priere -->
- **Le dernier retiré**, prends 1 État Exténué. (LDB 16 l.109) <!-- id: dernier -->

### Preuves

**Comment l'obtenir** : Blessures critiques (saignement), certains sorts ou poisons, effets de créature.

**Effets (fin de chaque Round)** :
- Perte de **1 Blessure par pion** (en ignorant tous les modificateurs).
- Pénalité de **-10** aux Tests pour résister à une *Blessure Purulente*, *Infection Mineure* ou *Infection du Sang* (LDB 16 ; cf. maladies.md).
- À **0 PB** : plus de perte de PB supplémentaires, mais **chute Inconsciente** immédiate (gain État Inconscient).
- **Jet de mort** : à la fin du Round, **10 % de chance de mourir par pion** Hémorragique (3 pions → mort sur 1-30 au d100).
- **Double sur le jet de mort** : coagulation — perd 1 État Hémorragique (le double prime sur la mort).

**Retrait** :
- Test de **Guérison** réussi : retire 1 État Hémorragique (+ 1 par DR).
- Sort ou Prière qui guérit des Points de Blessure : 1 État retiré par Point de Blessure guéri.
- Une fois tous les États Hémorragique retirés : **gain de 1 État Exténué**.

**Cumul** : oui.

**Note** : impossible de reprendre conscience tant que tous les États Hémorragique ne sont pas retirés.

**Sources RAW** :
- `LDB 16 l.103-109` — effets, jet de mort, coagulation (double), retrait, transition vers Exténué

**Voir aussi** : Inconscient, Traumatisme (`traumatisme.md`), Maladies (`maladies.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatshemorragique)

---

## Inconscient

### Règle

#### Effets

- **Tu ne fais rien** et tu ne sais rien de ce qui se passe. (LDB 16 l.113)
- **Au corps à corps**, celui qui t'attaque choisit le résultat de son jet au lieu de lancer. S'il fait un Coup critique, il choisit aussi l'endroit. Le MJ peut dire que l'attaque te tue. (LDB 16 l.113, LDB 17 l.68)
- **Un tir te touche** toujours, comme à bout portant. (LDB 16 l.113)

#### S'en défaire

- **Cela dépend de la cause.** (LDB 16 l.117)
- **Avec un point de Détermination** : si la cause est toujours là, tu retombes Inconscient à la fin du Round. (LDB 16 l.117)
- **Au réveil**, tu es À Terre et Exténué. (LDB 16 l.119)

### Preuves

**Comment l'obtenir** : 0 PB depuis plus de (Bonus d'Endurance) Rounds (héros/importants), Mort Subite à 0 PB (figurants), certains sorts ou effets.

**Effets** :
- **Aucune action** possible ; pas de conscience de l'environnement.
- Un attaquant qui cible le personnage bénéficie de la règle **Je ne faillirai pas !** sans dépenser de Point de Résilience ; **ou** (si le MJ préfère) : attaque en combat rapproché = **mort automatique**.
- Toute attaque à distance est un **succès automatique** avec les mêmes dégâts qu'à bout portant.

**Retrait** : selon les circonstances ayant causé l'inconscience (renvoi aux Traumatismes, LDB p. 172).
- Si un Point de Détermination est dépensé pour lever l'État Inconscient mais que la cause persiste : nouvel État Inconscient à la fin du Round.
- En levant l'État Inconscient : gain des États **À Terre** et **Exténué**.
- **Inconscience à 0 Point de Blessure** (`LDB 18 l.15`) : « si vous n'êtes pas guéri avant un nombre de Rounds égal à votre Bonus d'Endurance, vous perdrez connaissance, et gagnerez l'État *Inconscient*. Et vous ne reviendrez pas à vous avant de guérir d'au moins 1 Point de Blessure ».

**Cumul** : **non** — soit on est Inconscient, soit on ne l'est pas.

**Sources RAW** :
- `LDB 16 l.111-119` — effets, attaque facilité, retrait, transition vers À Terre + Exténué
- `LDB 18 l.15` — perte de connaissance à 0 PB après BE Rounds, et retour à soi seulement une Blessure guérie

**Voir aussi** : Traumatisme (`traumatisme.md`), Hémorragique, Empoisonné, À Terre, Exténué
**Implémente :** [État calculé](../implemente.generated.md#4eetatsinconscient)

---

## Sonné

### Règle

#### Effets

- **Pas d'Action**, et la moitié de ton Mouvement. (LDB 16 l.125)
- **−10 à tous tes Tests.** Tu peux encore te défendre, mais pas avec Langue (Magick). (LDB 16 l.125)
- **Qui te frappe au corps à corps** gagne d'abord +1 Avantage. (LDB 16 l.125)

#### S'en défaire

- **À la fin du Round** : Test de Résistance Intermédiaire (+0). Réussi, retires-en 1, et 1 de plus par DR. (LDB 16 l.127)
- **Le dernier retiré**, prends 1 État Exténué si tu n'en as pas. (LDB 16 l.129)

### Preuves

**Comment l'obtenir** : coup sur la tête, désorientation, confusion.

**Effets** :
- **Action impossible** pendant le tour.
- Mouvement réduit à **½ Mouvement**.
- Peut se défendre lors de Tests opposés **sauf** ceux utilisant **Langue (Magick)**.
- Pénalité de **-10** à tous les Tests.
- Tout adversaire tentant de frapper en Combat au Corps à corps gagne **+1 Avantage** avant son attaque.

**Retrait** : à la fin de chaque Round, Test de **Résistance Intermédiaire (+0)** ; succès = retire 1 État Sonné (+ 1 par DR). Une fois tous les États Sonné retirés : **gain de 1 État Exténué** (si pas déjà Exténué).

**Cumul** : oui.

**Sources RAW** :
- `LDB 16 l.123-129` — effets, langue magick, -10 tests, +1 avantage attaquant, retrait, transition Exténué

**Voir aussi** : Exténué, Magie (`magie.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatssonne)

---

## Surpris

### Règle

#### La Surprise › Être Surpris

- **Tu ne fais rien** à ton Tour : ni Mouvement, ni Action. (LDB 16 l.135)
- **Tu ne te défends pas** dans un Test opposé. (LDB 16 l.135)
- **On te frappe à +20** au corps à corps. (LDB 16 l.135)
- **Il ne se cumule pas.** (LDB 16 l.137)
- **Il s'en va** à la fin du Round, ou après la première attaque contre toi. (LDB 16 l.139)

### Preuves

**Comment l'obtenir** : pris au dépourvu, embuscade, début de combat après surprise.

**Effets** :
- **Ni Mouvement ni Action** possibles pendant ce tour.
- **Impossible de se défendre** lors de Tests opposés.
- Tout adversaire attaquant en Combat au Corps à corps gagne **+20 à la CC**.

**Retrait** :
- **À la fin de chaque Round**, ou
- **Après la première tentative de toucher** (même si elle échoue).

**Cumul** : **non** — un seul pion possible (techniquement, on peut être surpris plusieurs fois dans un Round, mais l'État ne s'empile pas).

**Sources RAW** :
- `LDB 16 l.131-139` — effets, retrait, non-cumul

**Voir aussi** : Initiative et Surprise (`combat.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatssurpris)

---

## Paniqué

### Règle

#### Le recevoir

**Test de Calme raté** dans un lieu sinistre ou une situation inquiétante, ou après avoir été intimidé. Il sert quand rien ne menace assez pour être Brisé. (EER 084 l.79, EER 084 l.81)

#### Effets

- **+10 aux Tests de Perception.** (EER 084 l.81)
- **−10 à tous les autres Tests.** (EER 084 l.81)
- **Il ne se cumule pas.** (EER 084 l.83)

#### S'en défaire

- **Ce qui te trouble s'arrête**, ou tu deviens Brisé. (EER 084 l.83)
- **Si cela dure** : Test de Calme Accessible (+20) toutes les demi-heures. (EER 084 l.83)
- **Tout ce qui retire l'État Brisé** le retire aussi. (EER 084 l.85)

### Preuves

État propre à *L'Empire en Ruine*, hors des 12 États du LDB : un phénomène perturbant, sans menace susceptible d'infliger l'État *Brisé* (`EER 084 l.79`).

**Comment l'obtenir** : Test de **Calme** raté dans un environnement sinistre ou une situation inquiétante, ou après avoir été intimidé (`EER 084 l.81`).

**Effets** (`EER 084 l.81`) :
- **+10** aux Tests de Perception.
- **-10** à tous les autres Tests.

**Retrait** :
- Un État *Brisé* reçu, ou la fin du phénomène (`EER 084 l.83`).
- Présence qui persiste longtemps : Test de **Calme Accessible (+20)** toutes les demi-heures (`EER 084 l.83`).
- Toute Compétence, sort ou autre effet capable de retirer l'État *Brisé* (`EER 084 l.85`).

**Cumul** : **non** (`EER 084 l.83`).

> « Cet État ne se cumule pas : soit vous êtes *Paniqué*, soit vous ne l'êtes pas. » — `EER 084 l.83`

**État du code** : `panique` (`src/data/etats.json`) porte les deux modificateurs, le non-cumul, le retrait par *Brisé* reçu et le Test de Calme, offert tous les 30 Rounds (valeur maison de la demi-heure). La pose et la fin du phénomène reviennent à l'auteur de la scène. Dette ouverte, #7422 : les effets qui retirent *Brisé* ne retirent pas *Paniqué*.

**Sources RAW** :
- `EER 084 l.77-85` — obtention, effets, retrait, non-cumul
- `CQF 08 l.175-181, l.183` — *Ce qui frappe* : même État, mêmes modificateurs, même Test de Calme à +20 toutes les demi-heures, même retrait par ce qui annule *Brisé*.

**Voir aussi** : [Brisé](#brisé), Psychologie (`psychologie.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatspanique)

---

## Table récapitulative

| État | Pénalité Tests | Bonus attaquant mêlée | Mouvement | Action | Défense | Durée/Retrait | Cumul | Conséquence retrait |
|---|---|---|---|---|---|---|---|---|
| **Assourdi** | -10 (audition) | +10 flanc/derrière* | — | — | — | Fin de Round (auto -1) | Oui | — |
| **À Terre** | -20 (déplacement) | +20 | Se relever ou ramper ½M | — | — | En se relevant (≥ 1 PB, `LDB 18 l.15`) ou Détermination (+1 PB, `LDB 17 l.61`) | Non | — |
| **Aveuglé** | -10 (vue) | +10 | — | — | — | Fin de Round (auto -1) | Oui | — |
| **Brisé** | -10 (sauf course/discrétion) | — | Fuir obligatoire | Fuir/se cacher obligatoire | — | Test Calme (fin Round, si non Engagé) ou 1 Round caché | Oui | 1 Exténué |
| **Empêtré** | -10 (déplacement) | — | Nul | — | — | Test Force opposé (Action) | Oui | — |
| **Empoisonné** | -10 | — | — | — | — | Test Résistance (fin Round) ou Guérison | Oui | 1 Exténué |
| **En Flammes** | — | — | — | — | — | Test Athlétisme (1+DR) | Oui | — |
| **Exténué** | -10/pion | — | — | — | — | Repos / sort / divin | Oui | — |
| **Hémorragique** | -10 (résist. infection) | — | — | — | — | Guérison ou sort/prière | Oui | 1 Exténué |
| **Inconscient** | — | Résilience gratuite† | Néant | Néant | Aucune | Selon circonstances/Traumatisme | Non | À Terre + Exténué |
| **Sonné** | -10 | +1 Avantage‡ | ½ Mouvement | Impossible | Oui (sauf Langue Magick) | Test Résistance (+0, fin Round) | Oui | 1 Exténué |
| **Surpris** | — | +20 CC | Néant | Néant | Aucune | Fin Round ou 1ʳᵉ tentative de toucher | Non | — |
| **Paniqué** (EER) | -10 (sauf Perception : +10) | — | — | — | — | Fin du phénomène, *Brisé* reçu, ou Test Calme (+20, toutes les demi-heures) | Non | — |

\* Le bonus Assourdi par flanc/derrière ne se cumule pas avec plusieurs pions Assourdi.
† L'attaquant bénéficie de « Je ne faillirai pas ! » gratuitement ; ou mort automatique en corps à corps (au choix du MJ).
‡ +1 Avantage pour l'attaquant avant son jet (non cumulable).

**Dégâts périodiques (fin de Round)** :
| État | Dégâts | Formule |
|---|---|---|
| Hémorragique | 1 PB / pion | Fixe (ignore modificateurs) |
| Empoisonné | 1 PB / pion | Fixe (ignore modificateurs) |
| En Flammes | variable | `max(1, 1d10 + (pions-1) - BE - PA_min)` |

**Sources RAW** :
- `LDB 16 l.15-17` — liste complète des 12 États
- `LDB 16 l.27-139` — descriptions individuelles
- `EER 084 l.77-85` — Paniqué

**Implémente :** [État calculé](../implemente.generated.md#4eetatstable-recapitulative)

---

## États avec durée modifiée ou retrait conditionnel

### Durées en heures (hors Rounds)

Le LDB 16 exprime toutes les durées en Rounds. Plusieurs sources introduisent des durées en **heures** ou des retraits conditionnels atypiques :

**EDO (L'ennemi dans l'Ombre), Appendice 2 — Symptôme « Délire »** :
- Sur 3-5 au d10 : gain d'**1 État Inconscient** pendant l'heure suivante + **1 État Exténué** pendant 1d10 heures.
- Sur 6-9 : gain d'**1 État Sonné** pendant l'heure qui suit.
- Sur 10 : gain de **+1 État Sonné** pendant 1d10 heures.

> 3-5 : « Sommeil agité : vous vous tournez et vous retournez, endormi mais pas reposé. Vous gagnez 1 État Inconscient pendant l'heure suivante et 1 État Exténué pendant les 1d10 heures suivantes. » — `EDO 81 l.32`

> 6-9 : « Confusion : en proie à des visions étranges et déformées, vous gagnez un État Sonné pendant l'heure qui suit. » — `EDO 81 l.33`

**LDB 46 (Règles magiques) — Imparfaites (contrecoups mineurs d100)** :
- **16-20 Cérumen** : **État Assourdi** qui ne peut être retiré que lorsque quelqu'un nettoie les oreilles via un Test de Guérison réussi. Retrait conditionnel (compétence tierce, non par Test propre). `LDB 46 l.38`
- **26-30 Rupture** : gain de **1d10 États Hémorragique** instantanément (cumul massif inhabituel). `LDB 46 l.41`
- **36-40 Secousse spirituelle** : gain de l'**État À Terre**. `LDB 46 l.42`
- **46-50 Tenue indisciplinée** : État **Enchevêtré** (= Empêtré) avec une **Force de 1d10 × 5** pour résister. La valeur de Force est aléatoire et variable à chaque occurrence (non standard : LDB 16 ne fixe pas la Force de la source pour un sort). `LDB 46 l.45-46`
- **56-60 Drain de l'âme** : **État Exténué** qui dure **1d10 heures** (durée en heures, pas en Rounds). `LDB 46 l.47`
- **61-65 Distraction** : si Engagé en combat, gain de l'**État Surpris** ; sinon simple déconcentration sans État. (L'État Surpris peut donc être infligé en cours de combat, pas seulement à l'initiative.) `LDB 46 l.48`
- **66-70 Visions impies** : **État Aveuglé** ; Test de **Calme Intermédiaire (+0)** ou gain d'un deuxième État Aveuglé. `LDB 46 l.49-50`
- **76-80 L'horreur !** : Test de **Calme Difficile (-20)** ou gain de **1 État Brisé**. `LDB 46 l.51`

> 16-20 — « Cérumen : vos oreilles se bouchent instantanément à cause d'une cire épaisse. Gagnez 1 État Assourdi, qui ne peut être retiré jusqu'à ce que quelqu'un les nettoie pour vous (en utilisant avec succès la Compétence Guérison). » — `LDB 46 l.41`

> 56-60 — « Drain de l'âme : gagnez 1 État Exténué, qui dure 1d10 heures. » — `LDB 46 l.49`

**LDB 46 (Règles magiques) — Contrecoups Majeurs (d100 séparé)** :
- **06-10 Regard maudit** : **État Aveuglé** ne peut être retiré **d'aucune façon** pendant 1d10 heures. `LDB 46 l.65`
- **11-15 Choc aethyrique** : 1d10 Blessures ignorant BE et PA ; Test de **Résistance Accessible (+20)** ou gain de **1 État Sonné**. `LDB 46 l.64`
- **21-25 Rébellion intestinale** : **État Exténué** qui ne peut être retiré **tant que le personnage ne peut pas changer de vêtements et se nettoyer** (retrait conditionnel narratif — aucun Test possible). `LDB 46 l.66`
- **26-30 Feu de l'âme** : gain de l'**État Enflammé** (= En flammes, terme du LDB 46 pour En flammes). `LDB 46 l.67`
- **41-45 Poupée de chiffon** : projeté à 1d10 m, 1d10 Blessures ignorant PA, **État À Terre**. `LDB 46 l.71`
- **66-70 Régurgitation** : **État Sonné** qui dure **1d10 Rounds** (durée fixe, pas de Test de Résistance pour retrait anticipé). `LDB 46 l.77`
- **71-75 Secousse du Chaos** : toutes créatures dans un rayon de 1d100 m : Test d'**Athlétisme Accessible (+20)** ou **État À Terre** (effet de zone). `LDB 46 l.78`
- **81-85 Terrible affaiblissement** : 1 Point de Corruption + **État À Terre** + **État Exténué** simultanément. `LDB 46 l.81`
- **96-00 Contre-réaction aethyrique** : toutes créatures dans un rayon (Bonus FM) mètres : 1d10 Blessures ignorant BE et PA + **État À Terre** (zone entière). `LDB 46 l.83`

> 06-10 — « Regard maudit : vos yeux prennent une couleur anormale associée à votre Domaine pendant 1d10 heures. Tant que vos yeux gardent cette couleur, vous possédez 1 État Aveuglé qui ne peut être retiré d'aucune façon. » — `LDB 46 l.65`

> 66-70 — « Régurgitation : vous vomissez de façon incontrôlable bien plus de rejets nauséabonds que votre corps ne peut en contenir. Gagnez l'État Sonné, qui dure 1d10 Rounds. » — `LDB 46 l.77`

**LDB 40 (Colère des dieux) — cas complémentaires** :
- **01-05** : Test de **Résistance Accessible (+20)** sinon gain de **1 État Sonné**. `LDB 40 l.56`
- **16-20** : **État À Terre** qui ne peut être retiré qu'en réussissant un Test de **Prière Accessible (+20)** (retrait conditionnel liturgique). `LDB 40 l.59`
- **36-40** : Test de **Résistance Accessible (+20)** sinon gain de **1 État Sonné**. `LDB 40 l.63`
- **41-45** : les **cibles** (pas le lanceur) gagnent l'**État À Terre** et ne peuvent plus être soignées par la divinité pendant 1d10 + Péchés jours. `LDB 40 l.64`
- **51-55** : Test de **Résistance Intermédiaire (+0)** sinon **1 État Sonné**. `LDB 40 l.66`
- **61-65** : gain de **1 + (Points de Péché) États Hémorragique** (cumul variable selon la piété). `LDB 40 l.68`
- **66-70** : **État À Terre** + **1 + (Points de Péché) États Aveuglé**, ces États Aveuglé **ne peuvent être retirés que par un Test de Prière Intermédiaire (+0)** (1 + DR États retirés). `LDB 40 l.69`
- **71-75** : Test de **Résistance Complexe (-10)** sinon **1 État Sonné**. `LDB 40 l.70`
- **81-87** : « Effectuez aussi un Test de Résistance Difficile (-20). Sur un échec, vous gagnez 1 État Sonné. Si vous échouez avec -4 DR ou moins, gagnez 1 État Inconscient qui dure un minimum de 1d10 Rounds. » `LDB 40 l.72` — retrait par Détermination : « Si vous dépensez un Point de Détermination pour vous débarrasser d'un État *Inconscient*, mais que vous êtes toujours sujet aux causes de cette inconscience, vous gagnez un nouvel État *Inconscient* à la fin du Round. » `LDB 16 l.117`
- **89-95** : gain de **1 + (Points de Péché) États Brisé** (cumul variable selon la piété). `LDB 40 l.74`
- **101-105** : PB réduits à 0 + **État Inconscient** qui ne peut être retiré **qu'après récupération d'au moins 1 PB** (déjà documenté). `LDB 40 l.76`
- **126-130** : PB réduits à 0 + gain de l'**État Enflammé** (= En flammes). `LDB 40 l.81`
- **131-135** : gain de **1 + (Points de Péché) États Hémorragique chaque matin** jusqu'à accomplissement d'une Pénitence (durée indéfinie/permanente jusqu'à condition remplie). `LDB 40 l.82`

**Sources RAW** :
- `EDO 81 l.29-34` — délire : durées en heures pour Inconscient, Exténué, Sonné
- `LDB 46 l.38` — Imparfaites Cérumen : Assourdi non retirable sans Guérison tierce
- `LDB 46 l.41-42` — Imparfaites Rupture (1d10 Hémorragique) + Secousse spirituelle (À Terre)
- `LDB 46 l.45-46` — Imparfaites Tenue indisciplinée : Enchevêtré/Empêtré Force 1d10×5
- `LDB 46 l.47` — Imparfaites Drain de l'âme : Exténué 1d10 heures
- `LDB 46 l.48` — Imparfaites Distraction : Surpris si Engagé
- `LDB 46 l.49-50` — Imparfaites Visions impies : Aveuglé + Test Calme
- `LDB 46 l.51` — Imparfaites L'horreur ! : Test Calme (-20) sinon Brisé
- `LDB 46 l.65` — Contrecoup Majeur Regard maudit : Aveuglé inamovible 1d10h
- `LDB 46 l.64` — Contrecoup Majeur Choc aethyrique : Sonné
- `LDB 46 l.66` — Contrecoup Majeur Rébellion intestinale : Exténué non retirable sans changement de vêtements
- `LDB 46 l.67` — Contrecoup Majeur Feu de l'âme : En flammes
- `LDB 46 l.71` — Contrecoup Majeur Poupée de chiffon : À Terre
- `LDB 46 l.77` — Contrecoup Majeur Régurgitation : Sonné 1d10 Rounds fixe
- `LDB 46 l.78` — Contrecoup Majeur Secousse du Chaos : À Terre zone
- `LDB 46 l.81` — Contrecoup Majeur Terrible affaiblissement : À Terre + Exténué
- `LDB 46 l.83` — Contrecoup Majeur Contre-réaction : À Terre zone (rayon BFM)
- `LDB 40 l.56, l.63, l.66, l.70` — Colère des dieux : États Sonné (tests Résistance variés)
- `LDB 40 l.59` — Colère des dieux 16-20 : À Terre non retirable sans Test Prière
- `LDB 40 l.64` — Colère des dieux 41-45 : cibles gains À Terre
- `LDB 40 l.68` — Colère des dieux 61-65 : 1+Péchés Hémorragique
- `LDB 40 l.69` — Colère des dieux 66-70 : À Terre + Aveuglé non retirables sans Prière
- `LDB 40 l.72` — Colère des dieux 81-87 : Sonné + « 1 État Inconscient qui dure un minimum de 1d10 Rounds »
- `LDB 40 l.74` — Colère des dieux 89-95 : 1+Péchés Brisé
- `LDB 40 l.81` — Colère des dieux 126-130 : En flammes
- `LDB 40 l.82` — Colère des dieux 131-135 : Hémorragique quotidien jusqu'à Pénitence

**Implémente :** [État calculé](../implemente.generated.md#4eetatsdurees-en-heures-hors-rounds)

---

### États verrouillés par Blessures Critiques

Les tableaux de Blessures Critiques (LDB 18) génèrent des États dont le **retrait est conditionnel** à un soin spécifique — comportement atypique par rapport aux règles générales du ch. 16 :

- **En plein front** (46-50 Tête) : État Aveuglé qui ne peut pas être retiré tant que tous les États Hémorragique n'ont pas été éliminés.
- **Blessure majeure à l'œil** (56-60 Tête) : **État Aveuglé** qui ne peut être soigné **que lorsqu'on applique Aide Médicale** (retrait conditionnel médical, pas par Test propre). `LDB 18 l.70`
- **Commotion cérébrale** (76-80 Tête) : **État Exténué** qui dure **1d10 jours** (durée calendaire — non pas en Rounds ni en heures). Si une autre Blessure critique à la tête est reçue pendant cet État Exténué : Test de Résistance Accessible (+20) ou État Inconscient. `LDB 18 l.74`
- **Épaule luxée** (76-80 Bras) : **État Sonné** qui persiste **jusqu'à Aide Médicale** (non retirable par Test de Résistance standard) ; après Aide Médicale : bras utilisable mais nécessite Test étendu de Guérison Accessible (+20) DR 6 pour récupérer l'usage complet. `LDB 18 l.120`
- **Cage thoracique perforée** (91-93 Torse) : État Sonné qui ne peut être retiré que par Aide Médicale.
- **Clavicule cassée** (94-96 Torse) : État Inconscient jusqu'à Aide Médicale.
- **Hémorragie interne** (97-99 Torse) : État Hémorragique qui ne peut être retiré que par Chirurgie.

> « Gagnez 1 État Sonné qui ne peut être retiré que par Aide Médicale » (91–93 Cage thoracique perforée, Torse) — `LDB 18 l.150`

> « Gagnez 1 État Hémorragique qui ne peut être retiré que par Chirurgie » (97–99 Hémorragie interne, Torse) — `LDB 18 l.152`

> « Gagnez également 1'État Exténué qui va durer 1d10 jours » (76-80 Commotion cérébrale, Tête) — `LDB 18 l.74`

**Note** : la liste ci-dessus est illustrative (cas à retrait le plus inhabituels), pas exhaustive — les tableaux complets LDB 18 génèrent de nombreux États standards.

**Sources RAW** :
- `LDB 18 l.68` — En plein front : Aveuglé verrouillé sur Hémorragique
- `LDB 18 l.70` — Blessure majeure à l'œil : Aveuglé non retirable sans Aide Médicale
- `LDB 18 l.74` — Commotion cérébrale : Exténué 1d10 jours (calendaire)
- `LDB 18 l.120` — Épaule luxée : Sonné jusqu'à Aide Médicale
- `LDB 18 l.150` — Cage thoracique perforée : Sonné non retirable sans Aide Médicale
- `LDB 18 l.151` — Clavicule cassée : Inconscient jusqu'à Aide Médicale
- `LDB 18 l.152` — Hémorragie interne : Hémorragique non retirable sans Chirurgie

**Voir aussi** : Traumatisme (`traumatisme.md`), section Blessures Critiques
**Implémente :** [État calculé](../implemente.generated.md#4eetatsetats-verrouilles-par-blessures-critiques)

---

## Hémorragique — variante Aux Armes

### Règle

#### À 0 Blessure

1. **Tu ne perds plus de Blessures**, mais fais un Test de Résistance Intermédiaire (+0) à la fin de chaque Tour. Raté, tu tombes Inconscient. (AA 42 l.5) <!-- remplace: tombe meurt double reveil --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->
2. **Inconscient, lance 1d100 à la fin du Round** : tu meurs si tu fais 10 ou moins par État Hémorragique. Avec trois, c'est 30 ou moins. (AA 42 l.7) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->
3. **Un double, si tu survis** : 1 État Hémorragique de moins. (AA 42 l.7) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

**Tu ne te réveilles pas** tant qu'il en reste. (AA 42 l.7) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

#### S'en défaire

- **Test de Guérison Accessible (+20)** : réussi, 1 de moins, et 1 de plus par DR. (AA 42 l.9) <!-- remplace: soin priere dernier --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->
- **Un sort ou une prière qui soigne** : 1 de moins par Blessure guérie. (AA 42 l.9) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->
- **Le dernier retiré**, prends 1 État Exténué. (AA 42 l.11) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

### Preuves

*Section optionnelle (système alternatif de blessures, AA p. 80). Remplace le LDB 18 si le MJ l'adopte.*

Le chapitre « Une Approche Alternative des Blessures » d'**Aux Armes** (AA) propose une **mise à jour de l'État Hémorragique** visant à réduire la complexité du système de base :

**Différence clé par rapport au LDB 16** : au LDB, tomber à 0 PB avec Hémorragique entraîne une **chute Inconsciente immédiate**. Dans la variante AA, à la place, à la fin de chaque Round à 0 PB :
> « Vous devez réussir un Test de **Résistance Intermédiaire (+0)** sous peine de subir immédiatement l'État _Inconscient_. » — `AA 42 l.5`

Cette version ajoute donc un Test de Résistance comme étape intermédiaire avant l'inconscience, laissant une chance de survie Round par Round.

Les autres règles Hémorragique (dégâts périodiques 1 PB/pion, jet de mort 10%/pion si Inconscient + Hémorragique, coagulation sur double, impossibilité de reprendre conscience, transition Exténué après dernier pion) restent **identiques** à LDB 16.

**Différence dans le retrait** : la difficulté du Test de Guérison passe de Intermédiaire (+0) dans le LDB à **Accessible (+20)** dans la variante AA.

> « On peut retirer un État _Hémorragique_ avec un Test de **Guérison Accessible (+20)** réussi, où chaque DR retire un État _Hémorragique_ supplémentaire. » — `AA 42 l.9`

**Sources RAW** :
- `AA 42 l.5-11` — variante complète Hémorragique : test Résistance avant inconscience, Test Guérison (+20)

**Voir aussi** : Hémorragique (section principale ci-dessus), Traumatisme
**Implémente :** [État calculé](../implemente.generated.md#4eetatshemorragique-variante-aux-armes)

---

## Coups Critiques alternatifs et États (AA)

*Système optionnel complet (AA p. 80-82). Si utilisé, remplace LDB 18.*

La variante AA introduit un mécanisme de Coups Critiques déclenché **sur double** (sans nécessiter 0 PB) :
- Double sur le jet d'attaque **ET** succès → Blessure Critique possible même avec des PB restants.
- Localisation : relance 1d100 au lieu d'inverser les chiffres du jet d'attaque.
- Les tableaux de BC d'AA sont distincts de ceux du LDB 18 (ex. résultats 01-03 « blessure spectaculaire » = T blessures + État Hémorragique + cicatrice future, jusqu'à 00+ = mort).

Ces tableaux utilisent tous les États standards (Hémorragique, Sonné, Aveuglé, Assourdi, À Terre, Inconscient, Exténué, Empêtré) selon des combinaisons différentes.

**Sources RAW** :
- `AA 45 l.7-9` — mécanisme de BC sur double
- `AA 46 l.15-112` — tableaux BC par localisation (Tête, Bras, Torse, Jambe) avec États associés

**Voir aussi** : Traumatisme (`traumatisme.md`)
**Implémente :** [État calculé](../implemente.generated.md#4eetatscoups-critiques-alternatifs-et-etats-aa)

---

## Sorts et miracles infligeant des États (hors LDB 16)

Les listes de sorts et miracles (LDB 47-51, 40-43) infligent des États en cours de partie. Ce n'est pas une modification des règles d'États, mais une source de déclenchement. Points notables :

- **Atout Assommante** (LDB 62 l.231-233) : sur touche à la Tête, Test opposé Force/Résistance — succès de l'attaquant → gain d'un État Sonné par la cible. Armes concernées : bâton de combat, marteau de guerre, marteau à bec-de-corbin, masse, matraque, bille de plomb (fronde).
- **Sort Enchevêtrement** (LDB 47) : inflige État Empêtré à la cible. La variante Force Mentale au lieu de Force pour s'en dépêtrer est introduite dans un sort de ZI (Forêt d'épines, voir ci-dessous).
- **Forêt d'épines** (ZI 52 l.914, sort chamanique Gobelin) : traverser la zone nécessite un Test d'**Agilité Difficile (-20)** ; en cas d'échec, la victime gagne **1 État Empêtré** (Force Mentale à la place de Force pour résister) **et 1 État Hémorragique** simultanément.
- **Filets** (ZI 13 l.41/51, groupe d'armes à Entraves) : sur touche réussie, cible gagne 1 État Empêtré. Pour se libérer : Test de **Force Intermédiaire (+0)** avec un nombre de DR **égal à l'Indice du filet** (les DR ne sont pas cumulatifs) ; en cas d'échec, gagne 1 État Empêtré supplémentaire. Filets barbelés (ZI 13 l.53) : infligent automatiquement des Dégâts ignorant l'armure à chaque tentative d'évasion (réussie ou non).
- **Chant de la Sirène** (ZI 41 l.25) : Test de **Force Mentale Complexe (-10)** ou la cible est séduite et compte comme ayant l'État Inconscient sans l'être mécaniquement (elle se rapproche de la source du chant). Si préparé (oreilles bouchées) : test devient Facile (+40). Si victime attaquée : nouveau Test immédiat.
- **Trait Instable** (LDB 85) : les créatures Instables perdent des PB si elles ne parviennent pas à atteindre des points Avantage minimum — indirectement source d'États (via 0 PB → À Terre/Inconscient).
- **Objets magiques** (ADE II 21 l.220, l.228, l.365) : arme Embrasée inflige État En flammes sur touche à une cible inflammable ; arme « Déroutante » inflige État Surpris à toute cible blessée ; armure argentée scintillante force un Test d'Agilité Accessible (+20) en début de Round ou État Aveuglé pour les adversaires en corps à corps.

**Sources RAW** :
- `LDB 62 l.231-233` — Atout Assommante → État Sonné
- `ZI 52 l.914` — Forêt d'épines : Empêtré FM + Hémorragique simultané
- `ZI 41 l.25` — Chant de la Sirène : pseudo-Inconscient narratif
- `ZI 13 l.41/51/53` — Filets : Empêtré avec DR non cumulatifs (≠ LDB Test de Force opposé)
- `ADE II 21 l.220, l.228, l.365` — objets magiques : sources d'État En flammes / Surpris / Aveuglé

**Implémente :** [État calculé](../implemente.generated.md#4eetatssorts-et-miracles-infligeant-des-etats-hors-ldb-16)

---

## Termes non officiels : « État Assommé » et « État Fatigué »

### « État Assommé »

Le Zoo Impérial (ZI) utilise à plusieurs reprises le terme « **État Assommé** » dans la description de traits/attaques de créatures (`ZI 18 l.37`, `ZI 23 l.53`, `ZI 44 l.61`, `ZI 53 l.142/166`). Ce terme **n'existe pas** dans la liste officielle des 12 États du LDB 16.

Interprétation probable : traduction alternative de l'anglais *Stunned* = **Sonné** (État officiel). À traiter comme Sonné si ce trait est importé dans le jeu. Ne pas créer d'état « Assommé » distinct.

Le même terme apparaît dans ADE II (sort ogre du Domaine de la Gueule, `ADE II 13 l.57`) dans le même sens.

### « État Fatigué »

Nuits agitées & dures journées utilise une fois le terme **État Fatigué**, pour les personnages endormis qui tentent de « se réveiller en sursaut avec un État *Fatigué* » (`NADJ 14 l.228`). Ce terme **n'existe pas** dans la liste officielle des 12 États.

Interprétation probable : traduction alternative de **Exténué** (État officiel). À traiter comme Exténué. Le contexte textuel (personnage pas reposé, réveil brutal) est cohérent avec Exténué.

> « Les Personnages endormis peuvent tenter un Test de _Perception Très Difficile (-30)_ pour se réveiller en sursaut avec un État _Fatigué_. » — `NADJ 14 l.228`

---

## Bilan de fidélité

Points vérifiés contre le source `.md` :
- Règle de cumul des pénalités (même État additif, États différents = max) : conforme `LDB 16 l.11-13`.
- Les 3 non-cumulables (À Terre, Inconscient, Surpris) : conformes.
- Formule En Flammes (+1/État supplémentaire, min 1) : conforme `l.77` et `endOfRound`.
- Hémorragique : jet de mort 10%/pion + coagulation sur double : conforme `l.105` et `lireLeDeDAgonie`.
- Sonné : Test Résistance Intermédiaire (+0), puis Exténué si plus aucun : conforme `l.125-127`.
- Poison : dégâts **puis** Test de Résistance (maintenant via hook hors `endOfRound` pour les héros) : conforme architecture cadence-aware.

Points identifiés :
1. **Assourdi** : bonus +10 par le flanc/derrière — l'orientation des combattants n'est pas suivie (`conditions.ts`).
2. **Sonné** (en mêlée) et **Surpris** (`LDB 14 l.202`) : +1 Avantage pour l'attaquant — `incomingAdvantage` (`conditions.ts`), lu par `combat/`.
3. **Brisé** : contrainte comportementale (fuir, se cacher) — gérée par l'IA ennemie/décision joueur, non bloquée mécaniquement par le moteur.
4. **Durées en heures** (EDO 81, LDB 46 Imparfaites, LDB 18 Commotion) : États à durée horaire/calendaire et retraits conditionnels atypiques (Aveuglé inamovible, Exténué 1d10h, Exténué 1d10 jours) — à auditer dans `magic.ts`/`miscast.ts`/`src/noyau/entretien/horloge.ts`.
5. **États verrouillés sur Blessures Critiques** (LDB 18) : verrouillage conditionnel (Aveuglé sur Hémorragique, Aveuglé/Sonné/Inconscient sur Aide Médicale, Hémorragique sur Chirurgie) — non génériques dans `conditions.ts`.
6. **Atout Assommante** → Sonné : à vérifier dans `combat.ts` (chercher `assommante` ou `stunningQuality`).
7. **Empêtré Force variable** (LDB 46 Imparfaites Tenue indisciplinée, 1d10×5) : Force de source aléatoire — non modélisée.
8. **Retraits conditionnels narratifs** (Colère des dieux 66-70 Aveuglé/Prière, 131-135 Hémorragique quotidien/Pénitence ; LDB 46 Rébellion intestinale) : conditions de retrait non mécanique — à gérer via effets scène/campagne ou `lockedUntil`.

**Couverture complète des livres autorisés :**
- ADE I VF : armes naines avec États En flammes / Empoisonné (Annexe II, `ADE I 41 l.60, l.78, l.80`) — sources d'infliction, pas de règle générale nouvelle.
- ADE II VF : objets magiques infligeant États (arme Déroutante = Surpris, arme enflammée = En flammes, armure éblouissante = Aveuglé, Canon à flammes nain = 2+DR En flammes) — documentés ci-dessus ; terme non officiel « Assommé » dans sort ogre.
- EDO : États avec durées en heures dans le Délire (App.2) — documentés ci-dessus.
- EDOC : aucune règle d'État (véhicules, sans extension aux États).
- Middenheim : Spectre → Sonné par DR (trait créature) — pas de règle d'État générale.
- Nuits agitées & dures journées : terme non officiel « Fatigué » (= Exténué) — documenté ci-dessus.
- Aldorf la Couronne de l'Empire : aucune règle d'État.
- Aventures à Ubersreik : aucune règle d'État.
- Mort sur le Reik Compagnon : traits créatures infligeant États — pas de règle générale nouvelle.
- Le Pouvoir Derrière le Trône : hypnotisme → Sonné sur sortie de transe (cas isolé).
- AA : variante Hémorragique + tableau BC alternatif — documentés ci-dessus.
- ZI : terme non officiel « Assommé » (= Sonné), Empêtré FM + Hémorragique (Forêt d'épines), Toile traître (Empêtré + Empoisonné), filets (Empêtré DR non cumulatifs) — documentés ci-dessus.
