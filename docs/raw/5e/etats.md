# Atlas RAW — États

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée)
- [Ablaze — en feu : Damage en fin de Round](#ablaze--en-feu--damage-en-fin-de-round)
- [Besmirched — souillé : Disadvantage en Fellowship](#besmirched--souillé--disadvantage-en-fellowship)
- [Bleeding — hémorragie : Wound perdue par Round et mort à 0 Wounds](#bleeding--hémorragie--wound-perdue-par-round-et-mort-à-0-wounds)
- [Blinded — aveuglé](#blinded--aveuglé)
- [Broken — brisé : fuite et ralliement](#broken--brisé--fuite-et-ralliement)
- [Deafened — assourdi](#deafened--assourdi)
- [Entangled — entravé : STRENGTH OF MATERIALS](#entangled--entravé--strength-of-materials)
- [Fatigued — fatigué : -1 SL et repos](#fatigued--fatigué---1-sl-et-repos)
- [Poisoned — empoisonné : -1 SL, Wound perdue et Endurance](#poisoned--empoisonné---1-sl-wound-perdue-et-endurance)
- [Prone — à terre](#prone--à-terre)
- [Stunned — étourdi : Movement réduit et seuil d'Unconscious](#stunned--étourdi--movement-réduit-et-seuil-dunconscious)
- [Surprised — surpris](#surprised--surpris)
- [Unconscious — inconscient, Helpless et réveil](#unconscious--inconscient-helpless-et-réveil)

---

## CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée

### Règle

#### Subir un État

- **Tu perds l'Élan** dès que tu en reçois un. Tu peux le regagner ensuite. (CRB 042 l.7)
- **Chaque État dit combien il dure.** Un sort ou une Blessure critique peut en décider autrement. (CRB 042 l.5)

#### En avoir plusieurs

- **Le même plusieurs fois** : les malus s'ajoutent. Trois États Exténué donnent −3 DR à tous tes Tests. (CRB 042 l.11)
- **Des États différents** : seul le plus fort malus compte. Deux Exténué et un Sonné donnent −2 DR, pas −3 DR. (CRB 042 l.13)
- **À Terre, Inconscient, Souillé et Surpris** : tu l'es ou tu ne l'es pas. (CRB 042 l.49, CRB 042 l.111, CRB 042 l.125, CRB 042 l.133)

#### S'en défaire tout de suite

**Dépense un point de Chance** : tu retires un État. (CRB 042 l.33, CRB 025 l.11)

### Preuves

Le chapitre **CONDITIONS** (`CRB 042 l.3`) pose les **Conditions** comme la représentation des effets de ce qui peut arriver au personnage en cours d'aventure ; on les note sur une feuille volante ou par des jetons. Chaque Condition porte **dans sa propre description** la durée habituelle de ses effets ; mais la **cause** d'une Condition — un Spell, une Critical Wound — peut **passer outre** cette durée (`CRB 042 l.5`).

> « Conditions represent the effects of things that can happen to you in the course of your adventures. The Conditions you suffer from can be recorded on a scrap sheet of paper, or you can use chits or counters to represent them. Each Condition explains how long any effects usually last in its description; however, it is possible the cause of a Condition — such as a Spell or Critical Wound — may override this. » — `CRB 042 l.5`

Exemples de causes qui réécrivent la durée ou le retrait d'une Condition, tirés des tables de **Critical Wounds** (aire [`traumatisme`](traumatisme.md) — non retranscrites ici) : un *Stunned* pour 1 Round (*Gut Blow*, `CRB 038 l.155`), un *Stunned* qui ne s'ôte que par Medical Attention (*Smashed Rib Cage*, `CRB 038 l.170`), un *Bleeding* qui ne s'ôte que par Surgery (*Internal Bleeding*, `CRB 038 l.172`), un *Fatigued* qui dure 1d10 jours (*Concussive Blow*, `CRB 038 l.117`), un *Blinded* qui ne s'ôte pas tant que les *Bleeding* demeurent (*Struck Forehead*, `CRB 038 l.111`). Le chapitre des Critical Wounds ajoute qu'une Critical Wound ne compte pas comme guérie tant que les Conditions qu'elle inflige ne sont pas retirées (`CRB 038 l.76`).

### Conditions et Momentum

**Acquérir une Condition fait perdre immédiatement le Momentum.** On peut encore **gagner** du Momentum pendant qu'on subit une Condition, sauf si la Condition dit le contraire (`CRB 042 l.7`). Le chapitre **MOMENTUM** énonce la même perte du côté du Momentum (`CRB 037 l.17`) et le chapitre du GM la rappelle comme moyen de priver un ennemi de son Momentum (`CRB 076 l.81`). Le Momentum lui-même relève de l'aire [`combat`](combat.md).

> « When you incur a Condition, you immediately lose Momentum. You can still gain Momentum while suffering from one, unless the Condition states otherwise. » — `CRB 042 l.7`

> « You lose Momentum when you fail a Melee Test — including losing an Opposed Test where you gained some SL, but not enough to beat your opponent — suffer Damage, or have a Condition inflicted upon you. » — `CRB 037 l.17`

> « Remember that Characters can take Momentum from enemies in ways other than winning Opposed Melee Tests. Ranged attacks that inflict a Wound, for example, or anything that inflicts a Condition can also remove Momentum. » — `CRB 076 l.81`

Constat de lecture : parmi les treize Conditions de la liste, **aucune** ne porte la clause « states otherwise » qui interdirait de gagner du Momentum (motif cherché : `Momentum` dans `042 - Conditions.md`, seule occurrence `l.7`). L'interdiction de gagner du Momentum existe pour *Fear*, qui est un Psychological Trait et non une Condition (`CRB 041 l.25`, aire [`psychologie`](psychologie.md)).

### Multiple Conditions — la même Condition s'empile, des Conditions différentes ne se cumulent pas

Deux règles, à ne pas confondre (`CRB 042 l.9-13`) :

- **la même Condition, plusieurs fois** : on peut subir plusieurs fois la même Condition, parfois plusieurs d'un coup par un même événement ; les **pénalités s'additionnent** . Trois *Bleeding* font perdre 3 Wounds par Round ; trois *Fatigued* infligent −3 SL à tous les Tests (`CRB 042 l.11`) ;
- **des Conditions différentes à la fois** : leurs effets **ne se cumulent pas** ; on subit **la plus forte des deux pénalités** et on l'applique. L'exemple du livre : 2 *Fatigued* (−2 SL, `CRB 042 l.93`) et 1 *Stunned* (−1 SL, `CRB 042 l.115`) donnent −2 SL à tous les Tests actifs, pas −3 SL (`CRB 042 l.13`).

> « You can be subject to the same Condition more than once; indeed, sometimes you will receive multiples of the same Condition from a single event. If this occurs, any penalties suffered are stacked. So, if you have 3 *Bleeding* Conditions, you are losing a worrying 3 Wounds per Round; or if you have 3 *Fatigued* Conditions, you suffer -3 SL to all Tests. » — `CRB 042 l.11`

> « You can also be subject to multiple, different Conditions at once. When this occurs, the effects do not stack; you suffer the highest of the two penalties and apply it. So, if you had 2 *Fatigued* and 1 *Stunned* Condition, you would suffer a -2 SL penalty to all active Tests, not -3 SL. » — `CRB 042 l.13`

**Les quatre Conditions qui ne s'empilent pas** — leur propre description déroge au cumul (`CRB 042 l.11`) : *Besmirched* (`CRB 042 l.49`), *Prone* (`CRB 042 l.111`), *Surprised* (`CRB 042 l.125`), *Unconscious* (`CRB 042 l.133`).

### COMPLETE CONDITION LIST — la liste fermée

La liste complète compte **treize** Conditions (`CRB 042 l.15-29`), que définit la **Master Condition List** (`CRB 042 l.35`) : *Ablaze*, *Besmirched*, *Bleeding*, *Blinded*, *Broken*, *Deafened*, *Entangled*, *Fatigued*, *Poisoned*, *Prone*, *Stunned*, *Surprised* et *Unconscious*.

> « - *Ablaze*
> - *Besmirched*
> - *Bleeding*
> - *Blinded*
> - *Broken*
> - *Deafened*
> - *Entangled*
> - *Fatigued*
> - *Poisoned*
> - *Prone*
> - *Stunned*
> - *Surprised*
> - *Unconscious* » — `CRB 042 l.17-29`

Constat : l'index du livre range **douze** des treize sous « (Condition) » aux folios 185-187 (*Ablaze* et *Bleeding* `CRB 121 l.7`, *Besmirched* `l.38` — et « Besmirched Condition 185 » `l.34` —, *Broken* `l.59`, *Entangled* `l.71`, *Fatigued* `l.95`, *Deafened* `l.106`, *Poisoned* `l.234`, *Prone* `l.243`, *Stunned* `l.275`, *Surprised* `l.287`, *Unconscious* `l.313`) ; ***Blinded* n'y a pas d'entrée** (motif cherché : `Blind` dans `121 - Index.md`, seules réponses *Blind Justice* et *Blinding Light*, `l.33`, `l.35`). Le chapitre **USING THE RULES** renvoie au chapitre (« **Conditions**, page 184 », `CRB 026 l.17`).

### CONDITIONS AND FORTUNE — retirer une Condition par un Fortune Point

L'encadré **CONDITIONS AND FORTUNE** (`CRB 042 l.31`) : un **Fortune Point retire une seule instance** de **n'importe quelle Condition**, soit un Fortune Point par instance retirée (`CRB 042 l.33`, verbatim ci-dessous). La dépense est listée au chapitre **FATE AND FORTUNE** (`CRB 025 l.11`, porteur : fiche [`tests`](tests.md#fortune--spend-a-fortune-point-to-et-replenishing-fortune)). La seule restriction propre à une Condition est celle d'*Unconscious* : retiré par Fortune sans que la cause soit résolue, il revient en fin de Round (`CRB 042 l.137`, topic [Unconscious — inconscient, Helpless et réveil](#unconscious--inconscient-helpless-et-réveil)).

> « You may remove a single instance of any Condition with a Fortune Point, so while they are debilitating, they can be managed if you are careful (see page 133). » — `CRB 042 l.33`

### Les Conditions et les 0 Wounds

Le chapitre des Conditions ne pose **aucune règle générale** liant 0 Wounds à une Condition : la règle des Wounds (plancher à 0, Critical Wound au-delà) vient du chapitre **INJURY, HEALING, AND DEATH** (`CRB 038 l.9`, `CRB 038 l.45`, aire [`traumatisme`](traumatisme.md)), et c'est **chaque Condition** qui dit son effet à 0 Wounds :

- *Ablaze* : si ses Damage **réduisent à 0 Wounds**, Critical Wound au **Body** (`CRB 042 l.41`) ;
- *Bleeding* : à 0 Wounds, on **cesse de perdre des Wounds** et on teste chaque Round contre l'*Unconscious* ; inconscient, saignant et à 0 Wounds, on jette le d10 de mort, et atteindre 10 *Bleeding* ou plus dans cet état tue (`CRB 042 l.53-55`) ;
- *Poisoned* : à 0 Wounds, plus aucune Wound ne se soigne tant que des *Poisoned* demeurent (`CRB 042 l.103`) ; aucune clause n'arrête sa perte de Wounds, qui donne alors une Critical Wound par `CRB 038 l.9` (détail au topic *Poisoned*).

> « Wound loss represents minor cuts, bruises, and depleted reserves of energy. Wounds are lost by sustaining Damage (page 164). The lowest number of Wounds you can ever have is 0. If you would be taken to negative Wounds, you instead suffer a Critical Wound. » — `CRB 038 l.9`

Hors du chapitre, plusieurs règles donnent l'*Unconscious* **à 0 Wounds** : suffocation et noyade (`CRB 037 l.51`), froid et chaleur (`CRB 037 l.57`, `l.59`) — aires [`combat`](combat.md) / [`deplacement`](deplacement.md). La mort à l'*Unconscious* quand on porte plus de Critical Wounds que son Toughness Bonus, et le **Sudden Death** du GM à 0 Wounds, sont à l'aire `traumatisme` (`CRB 038 l.92`, `l.94-98`).

### Appendix IV — Conditions Reference, résumé de rappel

L'**Appendix IV** (`CRB 119 l.3-91`) reprend les treize Conditions sous l'intitulé **Conditions Reference** (`CRB 119 l.5`), chacune avec le folio de sa définition au chapitre 042. C'est un **résumé** : il omet des phrases et en reformule d'autres. Chaque Condition a été comparée une à une à son résumé. Les divergences de fond sont nommées au topic de leur Condition (« Écart RAW — Appendix IV … ») :

| Condition | Ce que le résumé d'Appendix IV omet ou change | Réfs |
|---|---|---|
| *Ablaze* | omet la restriction aux créatures inflammables (et son exception magique ou divine) et la clause du GM sur la Difficulty de l'Athletics Test | `CRB 042 l.39`, `l.43` contre `CRB 119 l.9-11` |
| *Bleeding* | omet l'arrêt de la perte de Wounds à 0, la mort à 10 *Bleeding* ou plus en état mourant et **tout le paragraphe de retrait** (Wound récupérée, Heal Test, Bandage) | `CRB 042 l.53-57` contre `CRB 119 l.17-21` |
| *Blinded* | fait de la durée prolongée une exception ferme au retrait, élargie à « other lasting malaise » ; omet « such as Climb or Ride » | `CRB 042 l.61-63` contre `CRB 119 l.25-27` |
| *Broken* | emploie Move **et** Action à Flee, là où le chapitre fait Flee au Move et Sprint à l'Action ; réduit la fuite à « Flee (page 163) and hide », sans sa fin (cachette hors de vue) ni l'Action qui suit ; écrit « Tests » pour « all Tests » ; omet l'interdiction de tester pour se rallier si Engaged | `CRB 042 l.67-69` contre `CRB 119 l.31-33` |
| *Entangled* | omet « On your Turn » et « (including Grappling; see page 167) » ; change le critère de recours à la table | `CRB 042 l.77-79` contre `CRB 119 l.41-43` |
| *Fatigued* | omet les durées de repos ; « encumbered » pour « Overburdened » | `CRB 042 l.95-97` contre `CRB 119 l.59` |
| *Poisoned* | omet la clause « determined by the poison or venom » et le *Fatigued* final | `CRB 042 l.105` contre `CRB 119 l.65` |

Pour les six autres (*Besmirched*, *Deafened*, *Prone*, *Stunned*, *Surprised*, *Unconscious*), le résumé abrège sans changer la mécanique : disparaissent des causes et des phrases d'ambiance, la précision « even should you be technically surprised multiple times in a Round » de *Surprised* (`CRB 042 l.125` contre `CRB 119 l.81`), et « (pages 173–176) » devient « (page 176) » pour *Unconscious* (`CRB 042 l.135` contre `CRB 119 l.89`).

### Silence RAW — Appendix I ne convertit aucune Condition des suppléments

L'**Appendix I** (`CRB 116 l.3-35`), qui liste les changements à connaître pour employer le matériel de la 4e, a quatre entrées : **Creature Traits** (`CRB 116 l.9-11`), **Advantage and Momentum** (`CRB 116 l.13-15`), **Test Difficulty** (`CRB 116 l.17-31`), **Resilience and Resolve** (`CRB 116 l.33-35`). **Aucune ne nomme une Condition** (motifs cherchés dans `116 - Appendix I.md` : les treize noms de la liste, et `Condition`, dont la seule occurrence est le nom commun *under the same conditions*, `CRB 116 l.35`). Une Condition citée par un supplément ne reçoit donc aucune clause de conversion propre ; seules les clauses générales s'appliquent à son texte — l'Advantage gagné, perdu ou dépensé devient du Momentum (`CRB 116 l.15`), une ancienne Difficulty se lit en SL modifier (`CRB 116 l.19`), par exemple *Average (+20)* (`CRB 116 l.27`) — aire `conversion`, fiche à extraire, sans développement ici.

> « In this edition, Advantage refers to swapping the results of a die roll when doing so would benefit you. When older materials refer to Advantage, it means Momentum. If an ability or effect would cause a creature to gain any amount of Advantage, they gain Momentum instead. If it would cause them to lose any amount of Advantage, they lose Momentum instead. If an expenditure of Advantage is required, that creature loses Momentum instead. » — `CRB 116 l.15`

### Écart RAW — non-cumul des Conditions différentes contre cumul des sources de Disadvantage

Le chapitre des Tests fait **cumuler** les sources multiples de Disadvantage (chaque source après la première inflige −1 SL, `CRB 024 l.54`, fiche [`tests`](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)). Le chapitre des Conditions dit que les effets de Conditions **différentes** ne se cumulent pas (`CRB 042 l.13`). Plusieurs Conditions infligent Disadvantage : *Besmirched* (Fellowship Tests, `l.47`), *Blinded* (Melee Attacks et Tests reposant sur la vue, `l.61`), *Prone* (Tests impliquant un mouvement, `l.109`). Un Test touché par deux d'entre elles relève des deux règles à la fois ; le livre ne dit pas laquelle l'emporte.

> « Advantage and Disadvantage cancel each other out. If you have multiple sources of Advantage, each one after the first grants +1 SL, while multiple sources of Disadvantage inflict -1 SL. » — `CRB 024 l.54`

> « You can also be subject to multiple, different Conditions at once. When this occurs, the effects do not stack; you suffer the highest of the two penalties and apply it. » — `CRB 042 l.13`

### Silence RAW — portée du non-cumul entre Conditions différentes

La règle de `l.13` dit « the effects do not stack » mais ne s'illustre que par des **pénalités aux Tests**. Le livre ne dit pas :

- si le non-cumul vaut aussi pour les **pertes de Wounds** de fin de Round (*Ablaze* `l.41`, *Bleeding* `l.53`, *Poisoned* `l.101`, toutes trois Conditions différentes) ou pour les **restrictions de Move** (*Entangled* `l.77`, *Prone* `l.109`, *Stunned* `l.115`, *Surprised* `l.123`) ;
- comment comparer, pour en garder « the highest », une pénalité de SL et un Disadvantage ;
- comment l'appliquer à **plus de deux** Conditions différentes (« the highest of the two penalties ») ;
- ce que recouvre « all active Tests », formule qui n'apparaît qu'à cet exemple (motif cherché : `active Tests` dans le chapitre 042).

### Écart RAW — *Fear* nommée Condition hors de la liste fermée

La liste complète ne compte que treize Conditions (`CRB 042 l.17-29`) et *Fear* est un **Psychological Trait** (`CRB 041 l.21-25`). Le Talent *War Leader* parle pourtant de « *Fear* Conditions ».

> « The effect ends if you die, or while you are subject to *Broken*, *Unconscious*, or *Fear* Conditions. » — `CRB 021 l.720`

**Sources RAW** :
- `CRB 042 l.3-5` — définition des Conditions ; notation ; durée portée par chaque description ; la cause (Spell, Critical Wound) peut la réécrire
- `CRB 042 l.7` — acquérir une Condition fait perdre le Momentum ; on peut encore en gagner, sauf mention contraire
- `CRB 042 l.9-11` — **Multiple Conditions** : la même Condition s'empile, pénalités additionnées
- `CRB 042 l.13` — Conditions différentes : pas de cumul, la plus forte pénalité s'applique ; exemple 2 *Fatigued* + 1 *Stunned*
- `CRB 042 l.15-29` — **COMPLETE CONDITION LIST** : treize Conditions
- `CRB 042 l.31-33` — **CONDITIONS AND FORTUNE** : un Fortune Point retire une seule instance d'une Condition
- `CRB 042 l.35` — **Master Condition List** : titre de la section des définitions
- `CRB 042 l.49`, `l.111`, `l.125`, `l.133` — les quatre Conditions qui ne s'empilent pas
- `CRB 025 l.11` — dépense de Fortune « Remove one Condition »
- `CRB 037 l.17`, `CRB 076 l.81` — perte de Momentum par une Condition — aire `combat`
- `CRB 038 l.9`, `l.45` — plancher de 0 Wounds et Critical Wound au-delà — aire `traumatisme`
- `CRB 038 l.76`, `l.111`, `l.117`, `l.155`, `l.170`, `l.172` — Critical Wounds qui réécrivent durée ou retrait d'une Condition — aire `traumatisme`
- `CRB 024 l.54` — cumul des sources de Disadvantage — fiche `tests`
- `CRB 021 l.720` — *War Leader* et les « *Fear* Conditions » — aire `talents`
- `CRB 119 l.3-91` — **Appendix IV — Conditions Reference** : résumé des treize Conditions
- `CRB 116 l.3-35` — **Appendix I** : aucune entrée sur les Conditions ; `l.15` Advantage → Momentum — aire `conversion`
- `CRB 026 l.17`, `CRB 121 l.87` — renvois au chapitre « Conditions 184 »

**Voir aussi** :

- [Unconscious — inconscient, Helpless et réveil](#unconscious--inconscient-helpless-et-réveil) — retrait par Fortune et rechute
- [Fortune — Spend a Fortune Point to: et Replenishing Fortune](tests.md#fortune--spend-a-fortune-point-to-et-replenishing-fortune) — fiche `tests`
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul) — fiche `tests`
- aire [`combat`](combat.md) — Momentum, `CRB 037`
- aire [`traumatisme`](traumatisme.md) — Wounds, Critical Wounds, mort, `CRB 038`
- aire [`psychologie`](psychologie.md) — *Fear*, *Terror*, *Frenzy*, `CRB 041`
- aire `conversion` (fiche à extraire) — Appendix I, `CRB 116`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-fear-nommee-condition-hors-de-la-liste-fermee)

---

## Ablaze — en feu : Damage en fin de Round

### Règle

#### Effets

**À la fin du Round, tu subis 1d10 Dégâts**, +1 par État En Flammes après le premier. Retranche ton Bonus d'Endurance et l'armure de ton endroit le moins protégé. (CRB 042 l.41)

**Si tu tombes à 0**, tu subis une Blessure critique au corps. (CRB 042 l.41)

#### S'en défaire

**Test d'Athlétisme.** Réussi, retires-en 1, et 1 de plus par DR après le premier. Plus facile dans le sable, plus dur dans une cuisine pleine d'huile. (CRB 042 l.43)

### Preuves

*Ablaze*, c'est **être en feu**. La Condition ne s'applique normalement qu'aux créatures **inflammables** (vêtements combustibles, par exemple), mais certains effets magiques et divins embrasent même l'ininflammable (`CRB 042 l.39`).

**Effet.** À la **fin de chaque Round**, on subit **1d10 Damage**, réduits par le **Toughness Bonus** et par les **Armour Points de la Hit Location la moins protégée**. Chaque *Ablaze* supplémentaire ajoute **+1 Damage** : trois *Ablaze* infligent 1d10 + 2 Damage. Si ces Damage **réduisent à 0 Wounds**, on subit une **Critical Wound au Body** (`CRB 042 l.41`).

**Retrait.** Un **Athletics Test réussi** retire 1 *Ablaze*, plus un par SL après le premier. Le GM module la Difficulty selon les circonstances — étouffer les flammes dans le sable est bien plus facile que dans une cuisine imbibée d'huile (`CRB 042 l.43`).

Texte verbatim complet :

> « You are on fire! This Condition is normally applied only to flammable creatures, such as those wearing combustible clothing, though some magical and divine effects can set even the non-flammable ablaze. » — `CRB 042 l.39`

> « At the end of each Round, you suffer 1d10 Damage, reduced by your Toughness Bonus and the Armour Points on the least protected Hit Location. Each additional *Ablaze* Condition adds +1 Damage, so three *Ablaze* Conditions inflict 1d10 + 2 Damage. If this reduces you to 0 Wounds, you suffer a Critical Wound to the Body. » — `CRB 042 l.41`

> « A successful Athletics Test removes 1 *Ablaze* Condition, and one more for each SL after the first. The GM modifies the Test's Difficulty to reflect the circumstances — for example, smothering flames in sand is much easier than in an oil-soaked kitchen. » — `CRB 042 l.43`

Hors du chapitre : on ne peut **pas retenir ses coups** (*pulling your blows*) avec une arme qui cause des *Ablaze* (`CRB 038 l.59`, aire `traumatisme`).

### Silence RAW — Ablaze : plancher d'1 Wound et Rounds suivants à 0 Wounds

- Le plancher « at least 1 Wound » est posé pour **une attaque** qui inflige des Damage (`CRB 036 l.48`) ; *Ablaze* n'est pas une attaque, et sa définition ne dit pas si des Damage réduits à 0 ou moins font perdre 1 Wound.
- *Ablaze* donne sa Critical Wound au Body quand ses Damage la mènent à 0 Wounds (*If this reduces you to 0 Wounds*, `CRB 042 l.41`) ; la définition ne dit pas ce que font ses Damage les Rounds suivants, quand on est **déjà** à 0 Wounds. La règle générale fait d'une perte sous 0 une Critical Wound (`CRB 038 l.9`), sans Location propre à *Ablaze*.

> « An attack that inflicts Damage always causes at least 1 Wound, even if Toughness Bonus and Armour reduce the total to 0 or less. » — `CRB 036 l.48`

### Écart RAW — Appendix IV sur Ablaze : restriction aux inflammables et Difficulty omises

Le résumé d'Appendix IV omet toute la `l.39` — la Condition « normally applied only to flammable creatures », sauf effets magiques et divins — et la clause par laquelle la GM module la Difficulty de l'Athletics Test (`CRB 042 l.43`) : lu seul, il ne borne pas qui peut être *Ablaze*.

> « You are on fire! At the end of each Round, suffer 1d10 Damage, reduced by your Toughness Bonus and the Armour Points on the least protected Hit Location. Additional *Ablaze* Conditions adds +1 Damage. If this reduces you to 0 Wounds, you suffer a Critical Wound to the Body. » — `CRB 119 l.9`

> « A successful Athletics Test removes 1 *Ablaze* Condition, and one more for each SL after the first. » — `CRB 119 l.11`

**Sources RAW** :
- `CRB 042 l.37-43` — **Ablaze** : définition, Damage de fin de Round, cumul +1 par Condition, Critical Wound au Body à 0 Wounds, retrait par Athletics
- `CRB 119 l.7-11` — résumé d'Appendix IV (écart nommé ci-dessus)
- `CRB 038 l.59` — pas de coups retenus avec une arme à *Ablaze* — aire `traumatisme`
- `CRB 036 l.48` — plancher d'1 Wound d'une attaque — aire `combat`
- `CRB 038 l.9` — Critical Wound sous 0 Wounds — aire `traumatisme`

**Voir aussi** :

- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée)
- aire [`traumatisme`](traumatisme.md) — Critical Wounds au Body, `CRB 038`
- aire `competences` (fiche à extraire) — Athletics

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-appendix-iv-sur-ablaze-restriction-aux-inflammables-et-difficulty-omises)

---

## Besmirched — souillé : Disadvantage en Fellowship

### Règle

#### Effets

- **Tu es couvert d'immondices** : un Désavantage à tous tes Tests de Sociabilité. (CRB 042 l.47)
- **Il ne se cumule pas.** (CRB 042 l.49)

#### S'en défaire

**Lave-toi.** (CRB 042 l.47)

### Preuves

*Besmirched*, c'est être **couvert d'immondices** — effluents, sang fétide, mucus de troll ou autre substance répugnante. Pas une simple crotte de rat sous la semelle : être *Besmirched*, c'est être **saturé** de saleté nocive. **Tant qu'on n'a pas pu se laver**, on subit **Disadvantage à tous les Fellowship Tests** (`CRB 042 l.47`).

**Ne s'empile pas** : on est *Besmirched* ou on ne l'est pas (`CRB 042 l.49`).

Texte verbatim complet :

> « You are covered in effluent, foetid blood, troll mucus, or some other foul substances. More than merely treading in rat droppings or staining your jerkin with food, to be *Besmirched* is to be saturated in noxious gunk. Until you have a chance to clean yourself, you suffer Disadvantage to all Fellowship Tests. » — `CRB 042 l.47`

> « This Condition does not stack — you are either *Besmirched* or you are not, so you do not collect multiple *Besmirched* Conditions. » — `CRB 042 l.49`

Exemple de source : la Critical Wound *Gut Blow* donne *Besmirched* à qui vomit (`CRB 038 l.155`, aire `traumatisme`).

### Silence RAW — ce qui suffit à se laver

Le retrait tient à « a chance to clean yourself » (`CRB 042 l.47`) : ni durée, ni Test, ni moyen ne sont précisés.

**Sources RAW** :
- `CRB 042 l.45-49` — **Besmirched** : définition, Disadvantage aux Fellowship Tests jusqu'au nettoyage, non-cumul
- `CRB 119 l.13-15` — résumé d'Appendix IV
- `CRB 038 l.155` — *Gut Blow* : vomir donne *Besmirched* — aire `traumatisme`

**Voir aussi** :

- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée) — non-cumul des Conditions différentes
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul) — fiche `tests`

**Implémente :** [État calculé](../implemente.generated.md#5eetatssilence-raw-ce-qui-suffit-a-se-laver)

---

## Bleeding — hémorragie : Wound perdue par Round et mort à 0 Wounds

### Règle

#### Effets

**Perds 1 Blessure à la fin du Round**, sans compter ni Bonus d'Endurance ni armure. (CRB 042 l.53)

#### À 0 Blessure

1. **Tu ne perds plus de Blessures**, mais fais un Test de Résistance Intermédiaire (+0 DR) à la fin du Round. Raté, tu tombes Inconscient. (CRB 042 l.53)
2. **Inconscient, lance 1d10 à la fin du Round** : tu meurs si tu fais ton nombre d'États Hémorragique ou moins. (CRB 042 l.55)
3. **Un 10 te sauve un peu** : 1 de moins. (CRB 042 l.55)

**Tu meurs aussitôt** si tu en as dix ou plus. Et tu ne te réveilles pas tant qu'il en reste. (CRB 042 l.55)

#### S'en défaire

- **Chaque Blessure guérie**, par n'importe quel moyen, en retire 1. (CRB 042 l.57)
- **Test de Guérison Intermédiaire (+0 DR)** : réussi, il en retire le Bonus d'Intelligence du soigneur + ses DR. (CRB 042 l.57)
- **Un bandage** : une Action, sans Test, en retire 1. Il peut aller avec le Test de Guérison, même raté. (CRB 042 l.57)

### Preuves

*Bleeding*, c'est **saigner abondamment**.

**Effet.** On perd **1 Wound à la fin de chaque Round**, en ignorant **Toughness Bonus et Armour Points**. **À 0 Wounds**, on **cesse de perdre des Wounds** ; à la place, à la fin de chaque Round, on fait un **Challenging (+0 SL) Endurance** Test pour ne pas tomber *Unconscious* (`CRB 042 l.53`).

**Gain réduit.** Avec le Talent *Implacable*, chaque fois que l'on gagnerait un ou plusieurs *Bleeding*, on en gagne un de moins (`CRB 021 l.332`).

**Mort.** Si l'on est à la fois *Unconscious*, *Bleeding* et à 0 Wounds, on jette **un d10 à la fin de chaque Round** : un résultat **inférieur ou égal au nombre de *Bleeding*** tue ; un **10** retire un *Bleeding*. On **ne peut pas se réveiller** tant que tous les *Bleeding* ne sont pas retirés. Atteindre **10 *Bleeding* ou plus** dans cet état **tue** (`CRB 042 l.55`).

**Retrait** (`CRB 042 l.57`) :
- chaque **Wound récupérée**, par quelque moyen que ce soit, retire un *Bleeding* ;
- un **Challenging (+0 SL) Heal** Test retire **Intelligence Bonus + SL** *Bleeding* ;
- appliquer un **Bandage** demande une **Action mais pas de Test** et retire un *Bleeding* ; on peut appliquer un Bandage dans le cadre d'un Heal Test, **même raté**.

Texte verbatim complet :

> « You are bleeding badly. Lose 1 Wound at the end of every Round, ignoring Toughness Bonus and Armour Points. If you reach 0 Wounds, you no longer lose Wounds; instead, at the end of each Round, make a **Challenging (+0 SL) Endurance** Test to avoid falling *Unconscious*. » — `CRB 042 l.53`

> « If you are *Unconscious*, *Bleeding*, and at 0 Wounds, then at the end of each Round roll a d10. If the result is equal to or less than the number of *Bleeding* Conditions you have, you die. If you roll a 10, remove one *Bleeding* Condition. You cannot wake up until all *Bleeding* Conditions are removed. If you reach 10 or more *Bleeding* Conditions in this state, you die. » — `CRB 042 l.55`

> « For each Wound you recover by any means, remove a *Bleeding*  Condition. A **Challenging (+0 SL) Heal** Test removes Intelligence Bonus + SL *Bleeding* Conditions. Applying a Bandage requires an Action, but no Test, and removes one *Bleeding* Condition — you may apply a Bandage as part of a Heal Test, even if the Test fails. » — `CRB 042 l.57`

Hors du chapitre :
- l'encadré **THE HEAL SKILL AND BLEEDING CONDITIONS** : le Heal ne soigne des Wounds qu'une fois par incident, mais on peut encore l'employer pour retirer des *Bleeding*, un par Wound qui aurait été récupérée (`CRB 038 l.21-23`, aire `traumatisme`) ;
- le trapping **Bandage** retire 1 État *Hémorragique* ; il est alors usé (`CRB 100 l.44`, fiche [`equipement`](equipement.md)) ;
- *Bleeding* est l'une des sources d'*Unconscious* qui, au-delà de Toughness Bonus Critical Wounds, enclenchent la mort du chapitre **Death** (`CRB 038 l.92`, aire `traumatisme`) ;
- les tables de Critical Wounds sont la source principale de *Bleeding* (`CRB 038 l.100-197`, aire `traumatisme`).

### Écart RAW — Difficulty du Heal Test contre *Bleeding*

Le chapitre des Conditions fixe le Heal Test qui retire des *Bleeding* à **Challenging (+0 SL)** (`CRB 042 l.57`) ; le chapitre des soins fait dépendre la Difficulty d'un Heal Test des circonstances et de la blessure, « never easier than Challenging (+0 SL) » en combat (`CRB 038 l.17`).

> « The difficulty of the Test is determined by the circumstances and the nature of the injury — during Combat it is never easier than Challenging (+0 SL). » — `CRB 038 l.17`

### Écart RAW — Appendix IV sur Bleeding : arrêt à 0 Wounds et retrait omis

- Le résumé d'Appendix IV (`CRB 119 l.19`) omet « you no longer lose Wounds; instead » (`CRB 042 l.53`). Lu seul, il laisse *Bleeding* continuer à retirer 1 Wound par Round à 0 Wounds, ce qui, par la règle générale, donne une Critical Wound (`CRB 038 l.9`) ; le chapitre 042 arrête la perte.
- Il omet la mort à **10 *Bleeding* ou plus** en état mourant, dernière phrase de `CRB 042 l.55` : son paragraphe du d10 de mort s'arrête à l'interdiction de se réveiller tant que des *Bleeding* demeurent (`CRB 119 l.21`).
- Il omet **tout le paragraphe de retrait** de `CRB 042 l.57` (Wound récupérée, Heal Test, Bandage) : le résumé (`CRB 119 l.17-21`) ne retire un *Bleeding* que sur le 10 du d10 de l'inconscient (`CRB 119 l.21`).

> « If you reach 0 Wounds, at the end of each Round, make a **Challenging (+0 SL) Endurance** Test to avoid falling *Unconscious*. » — `CRB 119 l.19`

> « If you reach 0 Wounds, you no longer lose Wounds; instead, at the end of each Round, make a **Challenging (+0 SL) Endurance** Test to avoid falling *Unconscious*. » — `CRB 042 l.53`

**Sources RAW** :
- `CRB 042 l.51-57` — **Bleeding** : 1 Wound par Round sans TB ni AP ; arrêt à 0 Wounds et Endurance contre *Unconscious* ; d10 de mort ; pas de réveil tant que des *Bleeding* demeurent ; mort à 10 *Bleeding* ou plus en état mourant ; retrait par Wound récupérée, Heal Test, Bandage
- `CRB 119 l.17-21` — résumé d'Appendix IV (écart nommé ci-dessus)
- `CRB 038 l.17`, `l.21-23` — Heal Skill et *Bleeding* — aire `traumatisme`
- `CRB 038 l.92` — mort par *Unconscious* au-delà de TB Critical Wounds — aire `traumatisme`
- `CRB 100 l.44` — Bandage — aire `equipement`

**Voir aussi** :

- [Unconscious — inconscient, Helpless et réveil](#unconscious--inconscient-helpless-et-réveil)
- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée) — Les Conditions et les 0 Wounds
- [Cheating Death — How Did That Miss? et Not Today!](tests.md#cheating-death--how-did-that-miss-et-not-today) — fiche `tests`
- aire [`traumatisme`](traumatisme.md) — Critical Wounds, Heal, mort, `CRB 038`
- fiche [`equipement`](equipement.md) — Bandage, `CRB 100`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-appendix-iv-sur-bleeding-arret-a-0-wounds-et-retrait-omis)

---

## Blinded — aveuglé

### Règle

#### Effets

- **Tu ne vois rien** : pas de tir, pas de lecture. (CRB 042 l.61)
- **Un Désavantage au corps à corps**, et aux Tests où voir aide beaucoup, comme grimper ou chevaucher. (CRB 042 l.61)
- **On te frappe avec un Avantage** au corps à corps, sauf si l'attaquant est Aveuglé lui aussi. (CRB 042 l.61)

#### S'en défaire

**Tout seul** : un de moins à la fin de ton Tour. Causé par un poison ou une blessure, il peut durer plus. (CRB 042 l.63)

### Preuves

*Blinded* : un éclair aveuglant, du sang dans les yeux ou une terrible blessure empêche de voir (`CRB 042 l.61`).

**Effet** (`CRB 042 l.61`) :
- **impossible** d'entreprendre toute tâche **qui exige la vue**, comme lire ou faire des **Ranged Attacks** ;
- **Disadvantage** aux **Melee Attacks** et aux autres Tests qui **reposent fortement sur la vue sans l'exiger strictement**, comme Climb ou Ride ;
- les **Melee Attacks contre soi** bénéficient d'**Advantage**, sauf si l'adversaire est lui aussi *Blinded*.

**Retrait.** Normalement, **un *Blinded* est retiré à la fin de son Turn** ; un *Blinded* reçu d'un poison ingéré ou d'une blessure peut durer plus longtemps (`CRB 042 l.63`).

Texte verbatim complet :

> « Because of a powerful flash of light, blood in your eyes, or a terrible wound, you cannot see, and cannot undertake any task that requires sight, such as reading or making Ranged Attacks. You suffer Disadvantage to Melee Attacks and other Tests that rely heavily on sight but do not strictly require it, such as Climb or Ride. Melee Attacks against you benefit from Advantage, unless your foe is also *Blinded.* » — `CRB 042 l.61`

> « Normally, one *Blinded* Condition is removed at the end of your Turn. However, if you have received a *Blinded* Condition as a result of imbibing a poison or an injury, it may persist for a longer period. » — `CRB 042 l.63`

**Constat de transcription** : la `l.63` est rendue en blockquote (`> `) dans `042 - Conditions.md`, alors que la même règle est un paragraphe ordinaire dans le résumé d'Appendix IV (`CRB 119 l.27`) ; la forme imprimée n'a pas été vérifiée au PDF (absent du dépôt).

L'obscurité, qui inflige Disadvantage aux Tests fondés sur la vue contre une cible dans le noir, est une **autre règle** (`CRB 024 l.29-31`, fiche [`tests`](tests.md#darkness-and-tests--lobscurité-et-les-tests-fondés-sur-la-vue)).

### Écart RAW — Appendix IV sur Blinded : l'exception au retrait

Le chapitre 042 dit qu'un *Blinded* de poison ou de blessure « may persist for a longer period » (`CRB 042 l.63`) ; le résumé d'Appendix IV en fait une exception ferme au retrait de fin de Turn, et y ajoute « other lasting malaise » (`CRB 119 l.27`).

> « One *Blinded* Condition is removed at the end of your Turn, unless the source is a poison, injury, or other lasting malaise. » — `CRB 119 l.27`

**Sources RAW** :
- `CRB 042 l.59-63` — **Blinded** : pas de tâche exigeant la vue ; Disadvantage aux Melee Attacks et Tests reposant sur la vue ; Advantage aux Melee Attacks contre soi sauf adversaire aveuglé ; retrait d'un *Blinded* en fin de Turn
- `CRB 119 l.23-27` — résumé d'Appendix IV (écart nommé ci-dessus)
- `CRB 024 l.29-31` — **DARKNESS AND TESTS** — fiche `tests`
- `CRB 038 l.106`, `l.109`, `l.111`, `l.114` — Critical Wounds donnant *Blinded* — aire `traumatisme`

**Voir aussi** :

- [DARKNESS AND TESTS — l'obscurité et les Tests fondés sur la vue](tests.md#darkness-and-tests--lobscurité-et-les-tests-fondés-sur-la-vue) — fiche `tests`
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul) — fiche `tests`
- aire [`combat`](combat.md) — Melee et Ranged Attacks, `CRB 036`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-appendix-iv-sur-blinded-l-exception-au-retrait)

---

## Broken — brisé : fuite et ralliement

### Règle

#### Effets

- **Tu fuis** avec ton Mouvement et tu cours avec ton Action, jusqu'à trouver une cachette hors de vue. Là, ton Action sert à mieux te cacher. (CRB 042 l.67)
- **−1 DR à tous les Tests**, sauf pour courir ou te cacher. (CRB 042 l.67)

#### S'en défaire

- **À la fin du Round, si tu n'es pas Engagé** : Test de Calme. Réussi, retires-en 1, et 1 de plus par DR après le premier. (CRB 042 l.69)
- **Un Round entier caché**, hors de vue de tout ennemi : 1 de moins. (CRB 042 l.69)
- **Un allié t'encourage** par un Test de Commandement réussi : 1 de moins, et 1 de plus par DR après le premier. (CRB 037 l.27)

### Preuves

*Broken*, c'est être **terrifié, vaincu, paniqué**, ou autrement convaincu qu'on va mourir (`CRB 042 l.67`).

**Effet** (`CRB 042 l.67`) :
- **à son Turn**, on **doit** employer son **Move pour Flee** et son **Action pour Sprint** (page 163) jusqu'à trouver **une cachette hors de vue de tout ennemi** ; une fois dans la cachette, on peut employer son Action à une Skill qui permet de mieux se cacher ;
- **−1 SL** à tous les Tests **qui n'impliquent pas de courir ni de se cacher**.

**Ralliement et retrait** (`CRB 042 l.69`) :
- **impossible de tester** pour se rallier tant qu'on est **Engaged** avec un ennemi ;
- non Engaged, à la **fin de chaque Round**, on peut tenter un **Cool Test** : un succès retire 1 *Broken*, plus un par SL après le premier ;
- passer **un Round complet caché** hors de vue de tout ennemi retire 1 *Broken*.

Texte verbatim complet :

> « You are terrified, defeated, panicked, or otherwise convinced you are going to die. On your Turn, you must use your Move to Flee and Action to Sprint (page 163) until you find a hiding place beyond the sight of any enemy. When at a hiding place, you can use your Action on a Skill that allows you to hide more effectively. You also receive a -1 SL penalty to all Tests not involving running and hiding. » — `CRB 042 l.67`

> « You cannot Test to rally from being *Broken* if you are Engaged with an enemy (see page 163). If you are not Engaged, at the end of each Round, you may attempt a Cool Test. A success removes 1 *Broken* Condition, and one more for each SL after the first. If you spend a full Round hiding out of sight of any enemy, you lose 1 *Broken* Condition. » — `CRB 042 l.69`

Hors du chapitre :
- **Sprinting** : l'Action de Sprint demande un **Average (+2 SL) Athletics** Test et ajoute à son Move la distance de Run + SL en yards (`CRB 035 l.35-37`, aire `combat`) ;
- **Fleeing** : fuir donne un *Broken* par ennemi avec qui l'on était Engaged (`CRB 035 l.55-57`), et l'on est Engaged dès qu'on attaque ou qu'on est la cible d'une Melee Attack (`CRB 035 l.29-31`) — aire `combat` ;
- **Leadership in Combat** : un allié non *Broken* peut, en Free Action, retirer par un Leadership Test un *Broken* à un allié, plus un par SL après le premier (`CRB 037 l.27`, aire `combat`) ;
- **Terror** : un Psychology Test raté donne autant de *Broken* que le *Terror* Rating, plus un par SL négatif après le premier (`CRB 041 l.43`, aire `psychologie`).

> « When you choose to Flee, each Engaged opponent immediately gains Momentum, which they may lose to make one free Melee Attack against you. You gain 1 *Broken* Condition for each enemy you were Engaged with. » — `CRB 035 l.57`

> « You may use Leadership to encourage an ally, as long as you don't have the *Broken* Condition. As a Free Action, make a Leadership Test to remove a *Broken* Condition from one ally of your choice, plus one additional *Broken* Condition from that ally or another for each SL after the first. » — `CRB 037 l.27`

### Silence RAW — la fuite imposée par Broken et les Broken de Fleeing

*Broken* **impose** de Flee (`CRB 042 l.67`). **Fleeing** reconnaît que la fuite est souvent **involontaire** — causée par *Terror* ou la magie (`CRB 035 l.55`) —, mais ne donne ses *Broken* supplémentaires et l'attaque gratuite des Engaged que dans le cas « When you choose to Flee, each Engaged opponent immediately gains Momentum » (`CRB 035 l.57`). Le livre ne dit pas si une fuite imposée par *Broken*, alors qu'on est Engaged, compte comme ce choix.

> « If you cannot escape otherwise, you may Flee as your Move. Fleeing is often involuntary, caused by *Terror* (page 184) or magic, or may be your only option if you cannot Disengage. You may Flee even if you are Surrounded, throwing yourself into your enemies' blades for the merest chance at escape. » — `CRB 035 l.55`

### Difficulty du Cool Test de ralliement

Le Cool Test de ralliement (`CRB 042 l.69`) ne porte pas de Difficulty : la règle générale le fait **Challenging (+0 SL)** (`CRB 024 l.77`, fiche [`tests`](tests.md#difficulty-and-character-modifiers--difficulty-table)), la Difficulty étant par ailleurs fixée par le GM (`CRB 024 l.60`).

> « If a difficulty is not specified, you should assume it is Challenging (+0 SL). Most Tests made during Combat are Challenging (+0 SL). » — `CRB 024 l.77`

### Écart RAW — Appendix IV sur Broken : fin de la fuite et interdiction de ralliement omises

Le résumé d'Appendix IV emploie le Move **et** l'Action à Flee, là où le chapitre 042 fait Flee au Move et Sprint à l'Action ; il réduit l'obligation à *Flee (page 163) and hide* et perd la fin de la fuite (une cachette hors de vue de tout ennemi) et l'Action qu'on y emploie à mieux se cacher (`CRB 042 l.67`) ; il écrit *Tests* pour *all Tests*. Il omet aussi la phrase « You cannot Test to rally from being *Broken* if you are Engaged with an enemy (see page 163). » (`CRB 042 l.69`), et n'en garde que la condition « If you are not Engaged » du Cool Test.

> « You are terrified and convinced you are going to die. You must use your Move and Action to Flee (page 163) and hide. You suffer a -1 SL penalty to Tests not involving running and hiding. » — `CRB 119 l.31`

> « If you are not Engaged, at the end of each Round, you may attempt a Cool Test. A success removes 1 *Broken* Condition, and one more for each SL after the first. If you spend a full Round hiding out of sight of any enemy, you lose 1 *Broken* Condition. » — `CRB 119 l.33`

**Sources RAW** :
- `CRB 042 l.65-69` — **Broken** : Flee au Move et Sprint à l'Action, obligatoires jusqu'à la cachette ; −1 SL hors course et dissimulation ; pas de ralliement Engaged ; Cool Test de fin de Round ; un Round caché retire 1 *Broken*
- `CRB 119 l.29-33` — résumé d'Appendix IV (écart nommé ci-dessus)
- `CRB 024 l.60`, `l.77` — Difficulty fixée par le GM ; Challenging (+0 SL) faute de précision — fiche `tests`
- `CRB 035 l.29-31`, `l.35-37`, `l.53-57` — Engaged, Sprinting, Fleeing — aire `combat`
- `CRB 037 l.27` — Leadership retire des *Broken* — aire `combat`
- `CRB 041 l.43` — *Terror* donne des *Broken* — aire `psychologie`
- `CRB 021 l.720` — *War Leader* cesse sous *Broken* — aire `talents`

**Voir aussi** :

- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée)
- aire [`combat`](combat.md) — Engaged, Fleeing, Leadership in Combat, `CRB 035`, `CRB 037`
- aire [`psychologie`](psychologie.md) — *Terror*, `CRB 041`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-appendix-iv-sur-broken-fin-de-la-fuite-et-interdiction-de-ralliement-omises)

---

## Deafened — assourdi

### Règle

#### Effets

**Tu ne comprends pas ce qu'on te dit**, sauf si tu peux lire sur les lèvres avec le Talent qui le permet. (CRB 042 l.73)

#### S'en défaire

**Chaque minute, soit 6 Rounds** : Test de Résistance Intermédiaire (+0 DR). Réussi, retires-en 1, et 1 de plus par DR après le premier. (CRB 042 l.73)

### Preuves

*Deafened* : un bruit violent ou un coup à la tête rend **temporairement sourd**. Tant qu'on a un *Deafened*, on **ne comprend pas ce que disent les autres personnages**, sauf à pouvoir employer le Talent ***Lip Reading***. **Toutes les minutes (6 Rounds)**, on peut faire un **Challenging (+0 SL) Endurance** Test : un succès retire 1 *Deafened*, plus 1 par SL au-delà du premier (`CRB 042 l.73`).

Texte verbatim complet :

> « Whether caused by a loud noise or a blow to the head, you are temporarily unable to hear. While you possess a *Deafened*  Condition you cannot understand what other characters are saying unless you can make use of the *Lip Reading* Talent. Every minute (6 Rounds) you may make a **Challenging (+0 SL) Endurance** Test. If successful, remove 1 *Deafened* Condition, plus 1 for every SL past the first. » — `CRB 042 l.73`

Le Talent *Lip Reading* : avec une vue dégagée sur la bouche de l'orateur, un **Challenging (+0 SL) Intuition** Test permet de comprendre ce qu'il dit (`CRB 021 l.384-386`, aire `talents`, fiche à extraire).

> « You can work out what people are saying by watching their lips move. If you have an unobstructed view of the speaker's mouth, you can attempt a **Challenging (+0 SL) Intuition** Test to understand what they are saying. » — `CRB 021 l.386`

### Silence RAW — Deafened : effets hors de la compréhension de la parole

La définition ne porte qu'un effet : ne pas comprendre ce que disent les autres (`CRB 042 l.73`). Elle ne dit rien des Tests fondés sur l'ouïe (Perception, par exemple), et ne donne aucune pénalité de SL ni Disadvantage.

**Sources RAW** :
- `CRB 042 l.71-73` — **Deafened** : pas de compréhension de la parole sauf *Lip Reading* ; Endurance Test par minute (6 Rounds)
- `CRB 119 l.35-37` — résumé d'Appendix IV
- `CRB 021 l.384-386` — *Lip Reading* — aire `talents`
- `CRB 038 l.105`, `l.110`, `l.116`, `l.117`, `l.119` — Critical Wounds donnant *Deafened* — aire `traumatisme`

**Voir aussi** :

- aire `talents` (fiche à extraire) — *Lip Reading*, `CRB 021`
- aire [`traumatisme`](traumatisme.md) — Critical Wounds à la tête, `CRB 038`

**Implémente :** [État calculé](../implemente.generated.md#5eetatssilence-raw-deafened-effets-hors-de-la-comprehension-de-la-parole)

---

## Entangled — entravé : STRENGTH OF MATERIALS

### Règle

#### Effets

- **Pas de Mouvement.** (CRB 042 l.77)
- **−1 DR aux actions où tu bouges**, Empoignade comprise. (CRB 042 l.77)

#### S'en défaire

**Ton Action** : Test opposé de Force contre ce qui te tient. Réussi, retires-en 1, et 1 de plus par DR après le premier. (CRB 042 l.77)

#### Ce qui te tient n'a pas de Force

| Matière | Force |
|---|---|
| Laine | 10 |
| Ficelle | 25 |
| Corde | 45 |
| Menottes | 65 |
| Grosse chaîne de fer | 105 |

(CRB 042 l.85-89)

### Preuves

*Entangled* : on est **pris dans quelque chose qui restreint le mouvement** — cordes, toile d'araignée, ou la poigne ferme d'un adversaire (`CRB 042 l.77`).

**Effet** (`CRB 042 l.77`) :
- à son Turn, on **n'a pas de Move** ;
- toutes les actions impliquant un mouvement, de quelque sorte que ce soit, subissent **−1 SL** (Grappling compris, page 167).

**Retrait** (`CRB 042 l.77`) : en guise d'**Action**, on retire un *Entangled* en **gagnant un Opposed Strength Test contre la source** de l'entrave ; chaque SL après le premier retire un *Entangled* de plus. Si la source **n'a pas de caractéristique Strength**, la table **STRENGTH OF MATERIALS** donne la Strength à opposer (`CRB 042 l.79`).

**Lecture maison révisable** (#7629). Le livre parle d'une seule source (`CRB 042 l.77`) et ne dit pas quoi opposer quand plusieurs tiennent la même victime. Le Test affronte la plus dure de celles qui tiennent encore : la plus grande Strength, et à égalité la dernière posée. Les *Entangled* retirés sont d'abord ceux de cette source, puis ceux des autres. Une source hors de combat n'oppose rien, sauf la Strength que sa pose a fixée. Même lecture en 4e : [4e/etats.md](../4e/etats.md#empêtré).

Texte verbatim complet :

> « You are wrapped in something restricting your movement; it could be ropes, spider's webbing, or an opponent's firm grasp. On your Turn, you may not Move, and all your actions involving movement of any kind suffer a penalty of -1 SL (including Grappling; see page 167). For your Action, you can remove an *Entangled* Condition if you win an Opposed Strength Test against the source of the entanglement, with each SL after the first removing an extra *Entangled* Condition. » — `CRB 042 l.77`

> « If you have an *Entangled* Condition as a result of being caught up with something that doesn't have a Strength characteristic, refer to the **Strength of Materials** Table to decide the Strength to use in an opposed test. » — `CRB 042 l.79`

**STRENGTH OF MATERIALS** (`CRB 042 l.81-89`) :

| Material         | Strength |
|------------------|----------|
| Wool             | 10       |
| Twine            | 25       |
| Rope             | 45       |
| Manacles         | 65       |
| Heavy Iron Chain | 105      |

Hors du chapitre — **Grappling** : gagner l'Opposed Test d'une attaque de Grapple met les deux combattants en Grappling et donne un *Entangled* à l'adversaire ; qui commence son Turn en Grappling fait un Opposed Strength Test en Action, et le gagnant peut notamment donner un *Entangled* de plus par SL après le premier, ou s'en retirer autant (`CRB 036 l.225-229`, aire [`combat`](combat.md)). Le calcul du SL d'un Opposed Test est porté par la fiche [`tests`](tests.md#opposed-tests--les-tests-opposés).

> « Instead of inflicting damage with an unarmed attack, you can attempt to Grapple and immobilise your opponent. You must declare this is your intent before rolling to hit your opponent. If you win the Opposed Test, you and your opponent are Grappling and your opponent gains an *Entangled* Condition (page 186). If you begin your Turn Grappling, you must make an Opposed Strength Test for your Action. If you win, you can do one of the following: » — `CRB 036 l.225`

Hors du chapitre — **Combat Modifiers** : la table **MELEE ATTACK MODIFIERS** donne **+1 SL** à l'attaquant dont la cible est *Entangled* (`CRB 036 l.170`, aire `combat`) ; ces modificateurs ne valent que pour les Attack Tests, pas pour les Tests qui s'opposent à une attaque (`CRB 036 l.151`). La définition de *Entangled* (`CRB 042 l.77`) ne porte pas ce bonus.

> « | Target is Entangled (+1 SL) | » — `CRB 036 l.170` (cellule de table, espaces de colonne réduits)

### Écart RAW — Appendix IV sur Entangled : Turn, Grappling et critère de la table

- Le résumé d'Appendix IV omet « On your Turn » (« You may not Move » sans borne de Turn) et « (including Grappling; see page 167) » de `CRB 042 l.77` (`CRB 119 l.41`).
- Le chapitre 042 renvoie à la table quand la source « doesn't have a Strength characteristic » (`CRB 042 l.79`) ; le résumé, quand on est pris « in some material » (`CRB 119 l.43`).

> « You are wrapped in something restricting your movement. You may not Move, and all your actions involving movement of any kind suffer a penalty of -1 SL. For your Action, you can remove an *Entangled* Condition if you win an Opposed Strength Test against the source of the entanglement, with each SL after the first removing an extra *Entangled* Condition. » — `CRB 119 l.41`

> « If you have an *Entangled* Condition as a result of being caught up in some material, refer to the **Strength of Materials** Table to decide the Strength to use in an opposed test. » — `CRB 119 l.43`

**Sources RAW** :
- `CRB 042 l.75-79` — **Entangled** : pas de Move ; −1 SL aux actions de mouvement, Grappling compris ; retrait par Opposed Strength Test contre la source
- `CRB 042 l.81-89` — table **STRENGTH OF MATERIALS**
- `CRB 119 l.39-53` — résumé d'Appendix IV et même table (écart nommé ci-dessus)
- `CRB 036 l.223-229` — **Grappling** — aire `combat`
- `CRB 036 l.151`, `l.163-170` — **MELEE ATTACK MODIFIERS** : cible *Entangled*, +1 SL à l'attaquant — aire `combat`

**Voir aussi** :

- [OPPOSED TESTS — les Tests opposés](tests.md#opposed-tests--les-tests-opposés) — fiche `tests`
- aire [`combat`](combat.md) — Grappling, `CRB 036`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-appendix-iv-sur-entangled-turn-grappling-et-critere-de-la-table)

---

## Fatigued — fatigué : -1 SL et repos

### Règle

#### Effets

**−1 DR à tous tes Tests.** (CRB 042 l.93)

#### S'en défaire

- **Une nuit de sommeil**, après une journée de travail dur, une marche forcée ou un poison. (CRB 042 l.95)
- **Quelques minutes**, après un combat éprouvant, une Frénésie ou un État Sonné. (CRB 042 l.95)
- **En ôtant la cause**, pour une charge trop lourde, une maladie, le froid ou la chaleur. (CRB 042 l.97)
- **Une prière ou un sort.** (CRB 042 l.93)

### Preuves

*Fatigued*, c'est être **épuisé ou stressé**, et avoir besoin de repos. On subit **−1 SL à tous les Tests**. Un *Fatigued* se retire normalement par **le repos, une Prayer ou un Spell** (`CRB 042 l.93`).

**Repos nécessaire, selon la cause** (`CRB 042 l.95-97`) :

| Cause du *Fatigued* | Retrait | Réf |
|---|---|---|
| une journée de dur labeur, une marche forcée, l'ingestion de poison | une **nuit de sommeil** | `CRB 042 l.95` |
| un combat éprouvant, devenir *Frenzied* ou *Stunned*, un autre effort intense | **quelques minutes** pour reprendre son souffle | `CRB 042 l.95` |
| être Overburdened (page 299), une maladie, l'exposition, un autre effet continu | dès que la circonstance ou l'effet **prend fin** | `CRB 042 l.97` |

Texte verbatim complet :

> « You are exhausted or stressed, and in need of rest. You suffer a -1 SL penalty to all Tests. A *Fatigued* Condition is normally removed by rest, a Prayer, or a Spell. » — `CRB 042 l.93`

> « How much rest is required to remove a *Fatigued* Condition depends on what caused it. One inflicted by a day's hard labour, a forced march, or ingesting poison requires a night's sleep, while one caused by an exacting fight, becoming *Frenzied* or *Stunned*, or other strenuous exertion can be removed with a few minutes to catch your breath. » — `CRB 042 l.95`

> « *Fatigued* Conditions caused by being Overburdened (page 299), disease, exposure, or other ongoing effect are removed once that circumstance or effect ends. » — `CRB 042 l.97`

Sources de *Fatigued* ailleurs dans le livre : la fin de tous les *Stunned* (`CRB 042 l.117`) et de tous les *Poisoned* (`CRB 042 l.105`) ; la fin d'une *Frenzy* (`CRB 041 l.33`, aire `psychologie` ; « becoming *Frenzied* » de `CRB 042 l.95` désigne cet état, que le Creature Trait du même nom dit aussi « While *Frenzied* », `CRB 115 l.114`) ; la chaleur (*Heat*, `CRB 037 l.59`) ; la Critical Wound *Concussive Blow* (`CRB 038 l.117`) ; l'Encumbrance (`CRB 085 l.34`, `l.49-51`, aire `equipement`). À l'inverse, **Thirst and Starvation** empêche de se remettre d'un *Fatigued* par les voies naturelles (`CRB 037 l.63`, aire `deplacement`).

> « Characters without food and water cannot heal Wounds or recover *Fatigued* naturally. » — `CRB 037 l.63`

### Écart RAW — Fatigued d'Encumbrance : fin de la circonstance contre long repos

Le chapitre des Conditions fait cesser les *Fatigued* « caused by being Overburdened » **dès que la circonstance prend fin** (`CRB 042 l.97`) ; le chapitre de l'Encumbrance dit que les *Fatigued* de voyage chargé ne se retirent **que par un long repos** (`CRB 085 l.51`).

> « *Fatigued* Conditions caused by being Overburdened (page 299), disease, exposure, or other ongoing effect are removed once that circumstance or effect ends. » — `CRB 042 l.97`

> « *Fatigued* Conditions are accrued at the end of a day's travel and can only be removed with a long rest. » — `CRB 085 l.51`

### Écart RAW — Appendix IV sur Fatigued : durées omises, « encumbered »

Le résumé d'Appendix IV omet toute la phrase des durées (nuit de sommeil, quelques minutes) et écrit *encumbered* là où le chapitre écrit *Overburdened* (`CRB 119 l.59`).

> « How much rest is required to remove a *Fatigued* Condition depends on what caused it. *Fatigued* Conditions caused by being encumbered (page 299), disease, exposure, or other ongoing effect are removed once that circumstance or effect ends. » — `CRB 119 l.59`

### Silence RAW — « a few minutes » et « a night's sleep »

« a few minutes to catch your breath » (`CRB 042 l.95`) n'est pas chiffré en Rounds, et le livre ne dit pas si plusieurs *Fatigued* de même cause se retirent ensemble par un seul repos.

**Sources RAW** :
- `CRB 042 l.91-97` — **Fatigued** : −1 SL à tous les Tests ; retrait par repos, Prayer, Spell ; repos selon la cause
- `CRB 119 l.55-59` — résumé d'Appendix IV (écart nommé ci-dessus)
- `CRB 085 l.34`, `l.49-51` — Overburdened, Encumbrance and Travel Fatigue — aire `equipement`
- `CRB 041 l.33` — fin de *Frenzy* → *Fatigued* — aire `psychologie`
- `CRB 037 l.59` — *Heat* → *Fatigued* — aire `deplacement`
- `CRB 037 l.63` — **Thirst and Starvation** : pas de récupération naturelle d'un *Fatigued* — aire `deplacement`
- `CRB 038 l.117` — *Concussive Blow* — aire `traumatisme`

**Voir aussi** :

- [Stunned — étourdi : Movement réduit et seuil d'Unconscious](#stunned--étourdi--movement-réduit-et-seuil-dunconscious)
- [Poisoned — empoisonné : -1 SL, Wound perdue et Endurance](#poisoned--empoisonné---1-sl-wound-perdue-et-endurance)
- aire [`equipement`](equipement.md#overburdened--paliers-de-pénalité) — Encumbrance, `CRB 085`
- aire [`psychologie`](psychologie.md) — *Frenzy*, `CRB 041`

**Implémente :** [État calculé](../implemente.generated.md#5eetatssilence-raw-a-few-minutes-et-a-night-s-sleep)

---

## Poisoned — empoisonné : -1 SL, Wound perdue et Endurance

### Règle

#### Être empoisonné › Chaque Round

**Tant que tu es *Empoisonné*** : −1 DR à tous tes Tests. (CRB 042 l.101)

1. **À la fin du Round, perds 1 Blessure**, sans compter le Bonus d'Endurance ni les PA. (CRB 042 l.101)
2. **Fais un Test de Résistance**, Intermédiaire (+0 DR) si le poison n'en dit rien. Un Test de Guérison, par toi ou un autre, donne le même résultat. (CRB 042 l.105)
3. **Réussi** : retire 1 État *Empoisonné*, et 1 de plus par DR après le premier. (CRB 042 l.105)
4. **Le dernier retiré**, prends 1 État *Exténué*. (CRB 042 l.105)

#### Être empoisonné › À 0 Blessure

- **Tu ne peux rien soigner** tant qu'il te reste un État *Empoisonné*. (CRB 042 l.103)
- **Tu tombes *Inconscient*** : un Test de Résistance chaque fois que passent autant de Rounds que ton Bonus d'Endurance, ou la mort. (CRB 042 l.103)

### Preuves

*Poisoned* : on a été **empoisonné** ou on a reçu un **venin** (`CRB 042 l.101`).

**Effet.** Tant qu'on est *Poisoned* : **−1 SL à tous les Tests**, et **1 Wound perdue à la fin de chaque Round**, en ignorant Toughness Bonus et Armour Points (`CRB 042 l.101`).

**À 0 Wounds et inconscient** (`CRB 042 l.103`) :
- atteindre 0 Wounds en étant *Poisoned* empêche de **soigner la moindre Wound** tant que tous les *Poisoned* ne sont pas retirés ;
- tomber *Unconscious* en étant *Poisoned* impose un **Endurance Test tous les Toughness Bonus Rounds**, sous peine d'une mort horrible.

**Retrait** (`CRB 042 l.105`) :
- à la **fin de chaque Round**, on peut tenter un Endurance Test (« **Challenging (+0 SL)** ») : un succès retire 1 *Poisoned*, plus un par SL après le premier ;
- un **Heal Test réussi**, fait par soi ou par un autre, retire 1 *Poisoned*, plus un par SL après le premier ;
- **la Difficulty de ces Tests est fixée par le poison ou le venin** ;
- une fois **tous** les *Poisoned* retirés, on gagne **1 *Fatigued***.

Texte verbatim complet :

> « You have been poisoned or injected with venom. While *Poisoned*, you suffer a -1 SL penalty to all Tests and lose 1 Wound at the end of each Round, ignoring Toughness Bonus and Armour Points. » — `CRB 042 l.101`

> « If you reach 0 Wounds when *Poisoned*, you cannot heal any Wounds until all *Poisoned* Conditions are removed. If you fall *Unconscious* when *Poisoned*, make an Endurance Test every Toughness Bonus Rounds or die horribly. » — `CRB 042 l.103`

> « At the end of each Round, you may attempt an **Challenging (+0 SL) Endurance** Test. A success removes 1 *Poisoned* Condition, and one more for each SL after the first. A successful Heal Test made by you or another Character removes 1 *Poisoned* Condition, and one more for each SL after the first. The Difficulty of these Tests is determined by the poison or venom. Once all *Poisoned*  Conditions are removed, gain 1 *Fatigued* Condition. » — `CRB 042 l.105`

Hors du chapitre : les poisons imposent le plus souvent des *Poisoned*, mais peuvent avoir d'autres effets (`CRB 040 l.7`, [`maladies`](maladies.md#le-test-dendurance) ; catalogue des poisons `CRB 096`, aire `equipement`).

### Écart RAW — Poisoned : Challenging fixé contre Difficulty du poison

Le même paragraphe fixe l'Endurance Test de fin de Round à **Challenging (+0 SL)**, puis dit que la Difficulty « of these Tests » est **déterminée par le poison ou le venin** (`CRB 042 l.105`).

> « At the end of each Round, you may attempt an **Challenging (+0 SL) Endurance** Test. » — `CRB 042 l.105`

> « The Difficulty of these Tests is determined by the poison or venom. » — `CRB 042 l.105`

### Poisoned à 0 Wounds et Endurance Test de l'inconscient

- *Bleeding* arrête sa perte de Wounds à 0 (`CRB 042 l.53`) ; *Poisoned* n'a pas cette clause (`CRB 042 l.101-103`). Rien n'arrête donc la Wound perdue par Round : à 0 Wounds, la perte qui mènerait sous 0 donne une **Critical Wound** par la règle générale (`CRB 038 l.9`).
- L'Endurance Test de l'empoisonné inconscient, tous les Toughness Bonus Rounds, (`CRB 042 l.103`) ne porte pas de Difficulty : il est **Challenging (+0 SL)** par la règle générale (`CRB 024 l.77`), à moins que la clause qui laisse la Difficulty au poison (`CRB 042 l.105`) ne le vise aussi : le livre ne le dit pas.

> « If you would be taken to negative Wounds, you instead suffer a Critical Wound. » — `CRB 038 l.9`

### Silence RAW — Poisoned : Location de la Critical Wound à 0 Wounds, mort et Unconscious

- La Critical Wound que la perte de Wounds de *Poisoned* donne sous 0 n'a **pas de Location** : *Poisoned* n'en nomme aucune (à la différence d'*Ablaze*, « to the Body », `CRB 042 l.41`), et la règle des Critical Wounds par perte sous 0 roule sur la table de la Location frappée (`CRB 038 l.45`), qu'une Condition n'a pas.
- Le livre ne dit pas comment la mort « die horribly » de l'Endurance Test raté (`CRB 042 l.103`) s'articule avec la Condition *Unconscious* ni avec la mort du chapitre **Death** (`CRB 038 l.92`).

> « If Damage would reduce a character to below 0 Wounds, instead reduce them to 0 Wounds and inflict a Critical Wound. Roll a d100 on the relevant **Critical Wounds** table for the struck Location (pages 173–176). » — `CRB 038 l.45`

### Écart RAW — Appendix IV sur Poisoned : clause du poison et Fatigued final omis

Le résumé d'Appendix IV omet la clause « The Difficulty of these Tests is determined by the poison or venom. » et **omet le *Fatigued*** gagné quand tous les *Poisoned* sont retirés (`CRB 042 l.105` contre `CRB 119 l.65`). Son « an Endurance Test » sans Difficulty se lit Challenging (+0 SL) par la règle générale (`CRB 024 l.77`), comme le chapitre 042.

> « At the end of each Round, you may attempt an Endurance Test. A success removes 1 *Poisoned* Condition, and one more for each SL after the first. A successful Heal Test made by you or another Character removes 1 *Poisoned* Condition, and one more for each SL after the first. » — `CRB 119 l.65`

**Sources RAW** :
- `CRB 042 l.99-105` — **Poisoned** : −1 SL, 1 Wound par Round sans TB ni AP ; pas de soin à 0 Wounds ; Endurance tous les TB Rounds si inconscient ; retrait par Endurance ou Heal ; *Fatigued* final
- `CRB 119 l.61-65` — résumé d'Appendix IV (écart nommé ci-dessus)
- `CRB 040 l.7` — les poisons imposent des *Poisoned* — aire `maladies`
- `CRB 038 l.9`, `l.45` — Critical Wound sous 0 Wounds, sur la table de la Location frappée — aire `traumatisme`
- `CRB 024 l.77` — Challenging (+0 SL) faute de Difficulty précisée — fiche `tests`

**Voir aussi** :

- [Fatigued — fatigué : -1 SL et repos](#fatigued--fatigué---1-sl-et-repos)
- [Bleeding — hémorragie : Wound perdue par Round et mort à 0 Wounds](#bleeding--hémorragie--wound-perdue-par-round-et-mort-à-0-wounds)
- [Maladies, Infections & Effets des poisons](maladies.md) — poisons, `CRB 040`
- fiche [`equipement`](equipement.md) — catalogue des poisons, `CRB 096`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsecart-raw-appendix-iv-sur-poisoned-clause-du-poison-et-fatigued-final-omis)

---

## Prone — à terre

### Règle

#### Effets

- **Ton Mouvement** sert à te relever, ou à ramper de la moitié de ta Marche en mètres. (CRB 042 l.109)
- **Un Désavantage aux Tests où tu bouges.** (CRB 042 l.109)
- **On te frappe avec un Avantage** au corps à corps. (CRB 042 l.109)

#### S'en défaire

**Relève-toi**, avec ton Mouvement. (CRB 042 l.109, CRB 042 l.111)

### Preuves

*Prone* : on est **tombé à terre**, parce qu'on a trébuché ou qu'on a été frappé par quelque chose de bien gros (`CRB 042 l.109`).

**Effet** (`CRB 042 l.109`) :
- à son Turn, le **Move** ne peut servir **qu'à se relever ou à ramper à la moitié de son Walking pace** en yards ;
- **Disadvantage** à tous les Tests impliquant un **mouvement** de quelque sorte que ce soit ;
- les **Melee Attacks contre soi** bénéficient d'**Advantage**.

**Ne s'empile pas** ; on perd *Prone* **en se relevant** (`CRB 042 l.111`).

Texte verbatim complet :

> « You have fallen to the ground, possibly because you have tripped, or because you have been hit by something rather large. On your Turn, your Move can only be used to stand up or crawl at half your normal Walking pace in yards. You suffer Disadvantage to all Tests involving movement of any kind, and Melee Attacks against you benefit from Advantage. » — `CRB 042 l.109`

> « *Prone* does not stack — you are either *Prone* or you are not. You lose the *Prone* Condition when you stand up. » — `CRB 042 l.111`

Sources de *Prone* ailleurs : les Critical Wounds aux jambes et au corps (`CRB 038 l.168`, `l.180-197`) et l'Endurance Test raté d'une Amputation (`CRB 038 l.252`) — aire `traumatisme` ; la **chute** dont l'Endurance Test est raté (`CRB 037 l.45`, aire `deplacement`).

> « When you fall, you suffer 3 Damage for each yard, reduced by your Toughness Bonus, but not any Armour you may be wearing. If you lose more Wounds than your Toughness Bonus, make a **Challenging (+0 SL) Endurance** Test. If you fail, you fall *Prone* and suffer an immediate Critical Wound to your Leg. » — `CRB 037 l.45`

### Prone et les Combat Modifiers : Ranged Attacks et attaquant à terre

La définition ne traite que des Melee Attacks contre soi, qui bénéficient d'**Advantage** (`CRB 042 l.109`) ; les tables de **Combat Modifiers** (`CRB 036 l.147-171`, aire `combat`), qui ne valent que pour les Attack Tests (`CRB 036 l.151`), portent le reste :
- **Ranged Attack** contre une cible *Prone* : **−1 SL** (`CRB 036 l.159`) ;
- **Melee Attack** contre une cible *Prone* : la table **MELEE ATTACK MODIFIERS** ne porte **aucun** modificateur ; seul l'Advantage de la définition s'applique (`CRB 036 l.163-171`) ;
- **attaquant *Prone*** en Melee : **−1 SL** (`CRB 036 l.169`).

> « | Target is Surprised (+1 SL) | Target is in cover or Prone (-1 SL) | » — `CRB 036 l.159`

> « | Attacker has high ground (+1 SL) | Attacker is Prone (-1 SL) | » — `CRB 036 l.169`

**Sources RAW** :
- `CRB 042 l.107-111` — **Prone** : Move limité à se relever ou ramper ; Disadvantage aux Tests de mouvement ; Advantage aux Melee Attacks contre soi ; non-cumul ; perdu en se relevant
- `CRB 119 l.67-71` — résumé d'Appendix IV
- `CRB 038 l.168`, `l.180-197`, `l.252` — sources de *Prone* — aire `traumatisme`
- `CRB 037 l.43-45` — **Falling** : Endurance raté → *Prone* — aire `deplacement`
- `CRB 036 l.147-151`, `l.159`, `l.163-171` — **Combat Modifiers** : cible *Prone* −1 SL à distance, aucun modificateur en Melee ; attaquant *Prone* −1 SL — aire `combat`

**Voir aussi** :

- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée) — non-cumul des Conditions différentes
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul) — fiche `tests`
- aire [`combat`](combat.md) — Movement et Walking, `CRB 035`

**Implémente :** [État calculé](../implemente.generated.md#5eetatsprone-et-les-combat-modifiers-ranged-attacks-et-attaquant-a-terre)

---

## Stunned — étourdi : Movement réduit et seuil d'Unconscious

### Règle

#### Effets

- **La moitié de ton Mouvement.** Tu gardes ton Action. (CRB 042 l.115)
- **−1 DR à tous tes Tests.** (CRB 042 l.115)
- **Plus d'États Sonné que ton Bonus d'Endurance** : tu tombes Inconscient. (CRB 042 l.119)

#### S'en défaire

- **À la fin du Round** : Test de Résistance Intermédiaire (+0 DR). Réussi, retires-en 1, et 1 de plus par DR après le premier. (CRB 042 l.117)
- **Le dernier retiré**, prends 1 État Exténué si tu n'en as pas. (CRB 042 l.117)

### Preuves

*Stunned* : on a été **frappé à la tête**, ou autrement désorienté ou embrouillé ; les oreilles sifflent et plus grand-chose n'a de sens (`CRB 042 l.115`).

**Effet.** Le **Movement est divisé par deux** et on subit **−1 SL à tous les Tests** (`CRB 042 l.115`).

**Retrait.** À la **fin de chaque Round**, on peut tenter un **Challenging (+0 SL) Endurance** Test : un succès retire 1 *Stunned*, plus un par SL après le premier. Une fois **tous** les *Stunned* retirés, on gagne **1 *Fatigued*** si l'on n'en a pas déjà un (`CRB 042 l.117`).

**Seuil.** Avoir **plus de *Stunned* que son Toughness Bonus** donne la Condition ***Unconscious*** (`CRB 042 l.119`).

Texte verbatim complet :

> « You have been struck about the head or otherwise disorientated or confused; your ears are likely ringing, and little makes sense. Your Movement is halved and you suffer a -1 SL penalty to all Tests. » — `CRB 042 l.115`

> « At the end of each Round, you may attempt a **Challenging (+0 SL) Endurance** Test. If successful, remove 1 *Stunned* Condition and one more for each SL after the first. Once all *Stunned*  Conditions are removed, gain 1 *Fatigued* Condition if you do not already have one. » — `CRB 042 l.117`

> « If you possess more *Stunned* Conditions than your Toughness Bonus, gain the *Unconscious* Condition. » — `CRB 042 l.119`

Hors du chapitre :
- **assommer** un adversaire : coups retenus, Head Location, arme *Pummel*, et **plus de *Stunned* que le Toughness Bonus** de la cible (`CRB 038 l.61-66`, aire `traumatisme`) ;
- un *Stunned* met fin à une *Frenzy* (`CRB 041 l.33`, aire `psychologie`) ;
- le résultat 10 de l'**Oops Table** peut donner un *Stunned* (`CRB 036 l.92`, aire `combat`) ;
- nombreuses Critical Wounds, dont *Gut Blow*, qui donne un *Stunned* pour 1 Round (`CRB 038 l.155`) — aire `traumatisme`.

### Silence RAW — Stunned au-delà du Toughness Bonus : réveil et Fatigued

Trois phrases se rencontrent sans que le livre dise leur résultat combiné :
- plus de *Stunned* que le Toughness Bonus donne *Unconscious* (`CRB 042 l.119`) ;
- devenir *Unconscious* fait **perdre tous les *Stunned*** (`CRB 042 l.133`) ;
- un *Unconscious* dû à une Condition prend fin quand l'effet qui l'a causé prend fin (`CRB 042 l.135`).

Le livre ne dit pas combien de temps dure un *Unconscious* causé par des *Stunned* aussitôt retirés, ni si leur retrait par *Unconscious* donne le *Fatigued* de « Once all *Stunned* Conditions are removed » (`CRB 042 l.117`).

> « The *Unconscious* Condition does not stack. When you become *Unconscious,* lose all *Stunned* Conditions. » — `CRB 042 l.133`

**Sources RAW** :
- `CRB 042 l.113-119` — **Stunned** : Movement divisé par deux, −1 SL ; Endurance de fin de Round ; *Fatigued* final ; plus de *Stunned* que le TB → *Unconscious*
- `CRB 119 l.73-75` — résumé d'Appendix IV
- `CRB 038 l.61-66` — assommer par *Stunned* — aire `traumatisme`
- `CRB 041 l.33` — *Stunned* met fin à *Frenzy* — aire `psychologie`
- `CRB 036 l.92` — Oops Table, résultat 10 — aire `combat`

**Voir aussi** :

- [Unconscious — inconscient, Helpless et réveil](#unconscious--inconscient-helpless-et-réveil)
- [Fatigued — fatigué : -1 SL et repos](#fatigued--fatigué---1-sl-et-repos)
- [CRITICALS AND FUMBLES — le double](tests.md#criticals-and-fumbles--le-double) — fiche `tests`, Oops Table
- aire [`traumatisme`](traumatisme.md) — coups retenus, Critical Wounds, `CRB 038`

**Implémente :** [État calculé](../implemente.generated.md#5eetatssilence-raw-stunned-au-dela-du-toughness-bonus-reveil-et-fatigued)

---

## Surprised — surpris

### Règle

#### La Surprise › Être Surpris

- **Tu ne fais rien** à ton Tour : ni Mouvement, ni Action. (CRB 042 l.123)
- **Tu ne te défends pas** dans un Test opposé. (CRB 042 l.123)
- **On te frappe à +2 DR** au corps à corps. Le tableau des bonus du même livre dit +1 DR. (CRB 042 l.123, CRB 036 l.168)
- **Il ne se cumule pas.** (CRB 042 l.125)
- **Il s'en va** à la fin du Round, ou après la première attaque contre toi. (CRB 042 l.127)

### Preuves

*Surprised* : on a été **pris au dépourvu**, pas du tout prêt pour ce qui va frapper (`CRB 042 l.123`).

**Effet** (`CRB 042 l.123`) :
- **aucune Action ni aucun Move** à son Turn ;
- **impossible de se défendre** dans les Opposed Tests ;
- tout adversaire qui cherche à frapper au **corps à corps** gagne **+2 SL**.

**Ne s'empile pas**, même surpris plusieurs fois dans un Round (`CRB 042 l.125`).

**Retrait.** À la **fin de chaque Round**, **ou après la première tentative d'attaque** contre soi, on perd *Surprised* (`CRB 042 l.127`).

Texte verbatim complet :

> « You have been caught unawares and you are not at all ready for what is about to hit you. You can take no Action or Move on your Turn and cannot defend yourself in Opposed Tests. Any opponent trying to strike you in melee gains a bonus of +2 SL. » — `CRB 042 l.123`

> « The *Surprised* Condition does not stack, so you do not collect multiple *Surprised* Conditions even should you be technically surprised multiple times in a Round. » — `CRB 042 l.125`

> « At the end of each Round, or after the first attempt to attack you, you lose the *Surprised* Condition. » — `CRB 042 l.127`

Hors du chapitre — **Surprise** : si des embusqués risquent d'être repérés, Opposed Stealth/Perception Test (pire Stealth des embusqués contre meilleure Perception adverse) ; si les embusqués gagnent, chaque adversaire gagne *Surprised* (`CRB 033 l.37-39`, aire [`combat`](combat.md)).

> « If there is a chance the ambushers will be detected, make an Opposed Stealth/Perception Test, usually between the worst Stealth among the ambushers and the best Perception among their opponents. If the ambushers win, each opponent gains the *Surprised* Condition (page 187). Otherwise, combat begins normally. » — `CRB 033 l.39`

### Écart RAW — Surprised : +2 SL contre +1 SL des Combat Modifiers

La définition donne **+2 SL** à l'adversaire qui frappe une cible *Surprised* au corps à corps (`CRB 042 l.123`) ; les tables de **Combat Modifiers** donnent **+1 SL** contre une cible *Surprised*, en Melee (`CRB 036 l.168`) comme à distance (`CRB 036 l.159`), ces modificateurs ne valant que pour les Attack Tests (`CRB 036 l.151`). Le livre ne dit pas si le +2 SL et le +1 SL de mêlée s'additionnent ni lequel prévaut ; le bonus à distance n'existe que dans la table.

> « Any opponent trying to strike you in melee gains a bonus of +2 SL. » — `CRB 042 l.123`

> « | Target is Surprised (+1 SL) | Attacker is in an enclosed space with a weapon of Average (-1 SL) or greater (-2 SL) reach. | » — `CRB 036 l.168`

### Silence RAW — Surprised et Helpless

*Surprised* « cannot defend yourself in Opposed Tests » (`CRB 042 l.123`). La règle des cibles Helpless fait compter comme Helpless qui **peut** s'opposer à une attaque **et choisit** de ne pas le faire (`CRB 036 l.187`), et vise une cible « sleeping, unconscious, or otherwise Helpless » (`CRB 036 l.183`) ; les Combat Modifiers, eux, traitent la cible *Surprised* par un simple bonus de SL (`CRB 036 l.159`, `l.168`), ce qui suppose un jet d'attaque, là où Helpless fait choisir le résultat. Le livre ne dit pas si la cible *Surprised*, qui ne peut pas s'opposer sans l'avoir choisi, compte comme Helpless.

> « If you can Oppose an attack but choose not to, you count as Helpless. » — `CRB 036 l.187`

**Sources RAW** :
- `CRB 042 l.121-127` — **Surprised** : ni Action ni Move ; pas de défense en Opposed Test ; +2 SL aux attaquants au corps à corps ; non-cumul ; perdu en fin de Round ou après la première tentative d'attaque
- `CRB 119 l.77-81` — résumé d'Appendix IV
- `CRB 033 l.35-39` — **Surprise** — aire `combat`
- `CRB 036 l.147-151`, `l.159`, `l.168` — **Combat Modifiers** : cible *Surprised*, +1 SL en Melee et à distance — aire `combat`
- `CRB 036 l.181-187` — **Helpless Targets** — aire `combat`

**Voir aussi** :

- [OPPOSED TESTS — les Tests opposés](tests.md#opposed-tests--les-tests-opposés) — fiche `tests`
- aire [`combat`](combat.md) — Surprise, Helpless Targets, `CRB 033`, `CRB 036`

**Implémente :** [État calculé](../implemente.generated.md#5eetatssilence-raw-surprised-et-helpless)

---

## Unconscious — inconscient, Helpless et réveil

### Règle

#### Effets

- **Tu ne fais rien** et tu ne sais rien de ce qui se passe. (CRB 042 l.131)
- **Au corps à corps ou à bout portant**, celui qui t'attaque choisit le résultat de son jet au lieu de lancer. S'il fait un Coup critique, il choisit aussi l'endroit. Le MJ peut dire que l'attaque te tue. (CRB 042 l.131, CRB 036 l.183, CRB 036 l.185)
- **Tes États Sonné** disparaissent. (CRB 042 l.133)

#### S'en défaire

- **Quand la cause prend fin**, comme une hémorragie ou certaines blessures. (CRB 042 l.135)
- **Sinon, après quelques heures** de sommeil, ou plus tôt avec un grand bruit. (CRB 042 l.135)
- **Avec un point de Chance** : si la cause est toujours là, tu retombes Inconscient à la fin du Round. (CRB 042 l.137)

### Preuves

*Unconscious* : on est **assommé, endormi ou autrement insensible**. On ne peut **rien faire à son Turn** et on n'a **aucune conscience de son environnement**. On est **Helpless** (page 167) (`CRB 042 l.131`).

**Ne s'empile pas.** Devenir *Unconscious* fait **perdre tous les *Stunned*** (`CRB 042 l.133`).

**Réveil** (`CRB 042 l.135`) :
- dans la plupart des cas, on se réveille **après quelques heures de sommeil** ; un bruit fort ou un autre événement peut réveiller plus tôt ;
- un *Unconscious* dû à une **Condition ou une circonstance** — *Bleeding*, certaines Injuries (pages 173–176) — prend fin **quand l'effet qui l'a causé prend fin**.

**Fortune.** Retirer *Unconscious* par un Fortune Point **sans avoir résolu la cause** fait retomber *Unconscious* **à la fin du Round** (`CRB 042 l.137`).

Texte verbatim complet :

> « You are knocked out, asleep, or otherwise insensible. You can do nothing on your Turn and are completely unaware of your surroundings. You are Helpless (see page 167). » — `CRB 042 l.131`

> « The *Unconscious* Condition does not stack. When you become *Unconscious,* lose all *Stunned* Conditions. » — `CRB 042 l.133`

> « In most cases, you wake up after a few hours of sleep, though a loud noise or other event might wake you early. If you are *Unconscious* due to a condition or circumstance, such as *Bleeding*  or certain Injuries (pages 173–176), you wake once the effect that caused you to fall unconscious ends. » — `CRB 042 l.135`

> « If you spend Fortune to remove *Unconscious* but have not resolved the cause of the incapacitation, you fall *Unconscious*  again at the end of the Round. » — `CRB 042 l.137`

**Helpless** (`CRB 036 l.181-187`, aire `combat`) : contre une cible endormie, inconsciente ou autrement Helpless, une Melee Attack (ou une Ranged Attack à Point Blank Range) **choisit son résultat** au lieu de lancer, touche automatiquement et choisit la Hit Location en cas de Critical Hit ; si le GM préfère un jeu plus létal, une telle attaque **tue** simplement.

> « When making a Melee Attack (or a Ranged Attack at Point Blank Range) against a sleeping, unconscious, or otherwise Helpless target, you choose the result of your attack roll instead of rolling. You automatically hit and may choose the Hit Location if you score a Critical Hit. » — `CRB 036 l.183`

> « If the GM prefers a more lethal game, any such attack against a Helpless target simply kills them. » — `CRB 036 l.185`

Sources d'*Unconscious* : *Bleeding* à 0 Wounds (`CRB 042 l.53`), plus de *Stunned* que le Toughness Bonus (`CRB 042 l.119`), suffocation, froid et chaleur à 0 Wounds (`CRB 037 l.51`, `l.57`, `l.59`), Critical Wounds et Amputations (`CRB 038 l.164`, `l.189`, `l.252`). La mort de qui devient *Unconscious* en portant plus de Critical Wounds que son Toughness Bonus vit à l'aire `traumatisme` (`CRB 038 l.92`) ; le Fate Point *Not Today!* à la fiche [`tests`](tests.md#cheating-death--how-did-that-miss-et-not-today).

### Silence RAW — durée d'Unconscious hors des deux cas nommés

Hors des « few hours of sleep » et d'une cause qui prend fin (`CRB 042 l.135`), le livre ne chiffre pas la durée d'un *Unconscious* reçu d'une attaque ou d'un Spell sans cause continue ; le cas d'un *Unconscious* causé par des *Stunned* aussitôt retirés est nommé au topic [Stunned — étourdi : Movement réduit et seuil d'Unconscious](#stunned--étourdi--movement-réduit-et-seuil-dunconscious).

**Sources RAW** :
- `CRB 042 l.129-137` — **Unconscious** : rien à son Turn, Helpless ; non-cumul ; perte de tous les *Stunned* ; réveil après quelques heures ou à la fin de la cause ; rechute après Fortune si la cause demeure
- `CRB 119 l.83-91` — résumé d'Appendix IV
- `CRB 036 l.181-187` — **Helpless Targets** — aire `combat`
- `CRB 038 l.92`, `l.94-98` — mort et Sudden Death — aire `traumatisme`
- `CRB 037 l.51`, `l.57`, `l.59` — *Unconscious* à 0 Wounds par suffocation, froid, chaleur — aires `combat` / `deplacement`

**Voir aussi** :

- [Bleeding — hémorragie : Wound perdue par Round et mort à 0 Wounds](#bleeding--hémorragie--wound-perdue-par-round-et-mort-à-0-wounds)
- [Stunned — étourdi : Movement réduit et seuil d'Unconscious](#stunned--étourdi--movement-réduit-et-seuil-dunconscious)
- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée) — CONDITIONS AND FORTUNE
- [Cheating Death — How Did That Miss? et Not Today!](tests.md#cheating-death--how-did-that-miss-et-not-today) — fiche `tests`
- aire [`traumatisme`](traumatisme.md) — mort, Sudden Death, `CRB 038`
- aire [`combat`](combat.md) — Helpless Targets, `CRB 036`

**Implémente :** [État calculé](../implemente.generated.md#5eetatssilence-raw-duree-d-unconscious-hors-des-deux-cas-nommes)
