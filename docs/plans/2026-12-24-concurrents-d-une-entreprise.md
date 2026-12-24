# Les concurrents d'une Entreprise

Ticket : #5481 (lot F, le personnel). Bâti sur `docs/plans/2026-12-24-personnel-des-etablissements.md`.

Sources : ADE3 09 l.28-31 (New Competition), ADE3 12 l.33-35 et l.47-65 (territoire, *Turf Wars*), DSLF 060 l.49-53.
Atlas : `docs/raw/4e/entreprises.md`.

## Cadrage

- **Demande** (laurent, 2026-12-23, #7672) : « s installer dans une maison, monter son entreprise, éliminer la
  concurrence ». Le livre dit le rival « an ongoing threat » sans dire comment ; la rangée ne l'annonçait qu'en prose.
- **Critère de fini** : le rival est un établissement réel de la ville, avec ses gens ; il nuit tant qu'il est ouvert ; les
  héros peuvent le vider de ses gens et le fermer.
- **Ne change pas** : la perte de moitié des Revenus et l'obligation d'en prendre un, que le livre chiffre.

## Modèle

- **Un rival** est, dans la ville d'une Entreprise, un établissement bâti de la même sorte qui n'est l'Entreprise de personne
  et que ni un héros ni le groupe ne tient (`rivalDe`, `src/engine/factions.ts`). Aucun champ ne le marque : celui qu'un auteur pose sur sa carte en est un aussi.
- **Ses gens** sont les marques à poste de sa sorte, celles de son niveau, comme chez une Entreprise à un investisseur. Leur
  Conscience professionnelle ne se tire qu'à leur entrée chez un héros.
- **Op `rivalite`**, un geste par valeur (`src/noyau/rivaux.ts`) : `ouvrir`, `debaucher`, `menacer`, `subir`.
- **Condition `gereUneEntreprise`**, champs `rival` (`ouvert`, ou `peuple` quand il a des gens qu'une Entreprise bâtie peut
  engager) et `employes`.
- **Suite d'un Événement à chaque interlude** (`suiteDEvenement`, `quand: 'chaqueInterlude'`) : elle dure jusqu'à sa levée
  (`suiteLevee`), même quand aucun investisseur n'est là. Les autres se jouent une fois et tombent sans porteur.
- **Un `testMod` en pourcentage** accepte des `groupes` : le moteur les lisait déjà, seul le schéma les refusait.

## Valeurs maison

- Le rival ouvre au niveau de l'Entreprise ; l'Événement tiré de nouveau, il gagne un niveau.
- À chaque interlude suivant, tant qu'il est ouvert et que l'Entreprise a des employés, un Test de Commandement
  Intermédiaire : raté, l'un d'eux, tiré au dé, s'en va ; le concurrent l'engage s'il lui en manque un à ce poste.
- **Débaucher chez un concurrent**, une Activité, Charme Intermédiaire : un de ses gens par DR, au moins un, passe chez le héros.
- **Intimider un concurrent**, une Activité, Intimidation Intermédiaire : chaque DR lui fait fuir un dixième de ses gens, au
  moins un ; sans personne, il perd un niveau.
- Il perd les niveaux dont il n'a plus les gens (la règle d'une Entreprise dépeuplée), sans retour, et ferme au dernier. Il ne
  remplace pas ses partis : il lui faut les prendre.
- **Bande criminelle** : qui riposte peut en finir avec la bande rivale (ADE3 12 l.59) ; elle s'installe alors en ville.
  Le +20 du
  livre, « to interact with local criminals », vaut envers tout criminel. Reculer laisse le parrain du lieu trancher (ADE3 12 l.35).

La mort de ses gens par la force vient avec les méfaits d'un gang, dans le lot suivant.
