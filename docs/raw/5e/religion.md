# Atlas RAW — Religion (Prières, Bénédictions, Miracles)

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #7680 ; chaque citation est recopiée de `Source/`.

Cette fiche couvre l'infraction aux *Strictures* et celles d'Ulric. Le reste des cultes et des Prières est à extraire ; la Colère des dieux de la 5e est portée par #7377.

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM est marqué **[au MJ]** et reçoit un arbitrage.

## Sommaire

- [Strictures — les commandements et le Péché](#strictures--les-commandements-et-le-péché)

---

## Strictures — les commandements et le Péché

> « If you violate any of the cult strictures listed under your god, the GM will award one or more Sin Points depending on the severity of your offence. Every time you receive a Sin Point, it is added to your running total. » — `CRB 065 l.27`

L'infraction et son prix sont laissés **[au MJ]**. Arbitrage révisable : ceux du cœur 4e, fiche [`religion`](../4e/religion.md), sauf ce qu'un dieu du CRB dit autrement.

**Ulric.** Des armes, le CRB n'écarte que la poudre :

> « Blackpowder weapons are not befitting a follower of Ulric. » — `CRB 060 l.41`

La liste de ses *Strictures* (`CRB 060 l.35-41`) ne nomme ni arbalète ni heaume : la variante 5e du dieu (`src/data/gods.json`) ne vise que le Groupe *Blackpowder*.

La Bénédiction de Conscience oblige sa cible à réussir un Test de Calme *Average (+2 SL)* pour enfreindre une *Stricture* du dieu du lanceur ; raté, elle n'accomplit pas l'acte (`CRB 066 l.77`). Le jeu le joue sur les actes que le champ `commandements` du dieu reconnaît. L’échec tient : le même geste contre les mêmes commandements reste refusé jusqu’à la fin du tour en combat, jusqu’au lendemain hors combat (maison).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionstrictures-les-commandements-et-le-peche)
