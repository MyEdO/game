# Design #5232 : le roguelite compose son catalogue

Ticket: #5232

**Statut.** Design relu sur `origin/main` à `dce49bce61`, le 2026-11-30. La ronde 3 tient compte des 16 commits de #5300 arrivés depuis `0c60249286` ; la ronde 4 est relue au même commit, après `git fetch`. C'est une évaluation d'ingénierie, révisable : elle n'invente aucune règle de jeu.

**Méthode.** Je n'ai rien écrit dans l'arbre partagé. La lecture de la ronde 3 se fait par `git show` et `git grep` sur `origin/main`, et par `gh api` en lecture seule. Les sondes de mesure des rondes 1 et 2 ont tourné dans un worktree détaché jetable, retiré depuis ; leurs chiffres ont été pris à `0c60249286`. Entre ce commit et `dce49bce61`, aucun fichier de `src/data` n'a changé : `git diff --name-only 0c60249286 dce49bce61` ne touche ni la donnée ni les schémas.

**Sondes.**

- Emplacement : `/mnt/project-files/audits/2026-11-30-composition-5232/sondes-concepteur/`, avec leurs journaux `*.log`. Les sondes du juge sont dans `/mnt/project-files/audits/2026-11-30-composition-5232/sondes-juge/` (`sondes/` et `r2/`).
- Relance : depuis un worktree de `origin/main` où `node scripts/docs/build-all.mjs --code --quiet` a produit les fichiers générés, lancer `npx vitest run --disable-console-intercept --config /mnt/project-files/audits/2026-11-30-composition-5232/sondes-concepteur/vitest.config.mts <nom>`. La sonde K2 se lance en processus neuf, une fois par mode (`K2=base|doc|lecteurs`).
- L'inventaire des `addIssue` de la ronde 3 se rejoue par `node /mnt/project-files/audits/2026-11-30-composition-5232/sondes-juge/r2/addissue.mjs`, lancé depuis `/home/user/game` : journal `addissue.log`, contexte de chaque site dans `addissue-contexte.log`.

## En bref

1. **Offres et existences.**
   - La composition du roguelite ne retire rien. Elle porte ses règles et trois modifications de libellé d'espèce.
   - Les sélections du roguelite sont des **offres**. Elles passent en donnée de projet avec #5218. Jusque-là, `catalogue.test.ts` les vérifie toutes, sans validateur au lancement.
2. **Emplois.**
   - `'beni'` (`dieuDe`) et `Voie.talent` sont des emplois **du noyau**, déclarés par **L4 du plan**, la table des emplois (ticket (a) à ouvrir), qui porte seul le mécanisme et le refus `emploi-non-lie`.
   - `PRIERE_DE_SOIN` et `GROUPE_DES_REMEDES` sont des emplois **du projet**, déclarés par ses règles d'expédition et de boutique ; ils restent dans #5232 et attendent le mécanisme de (a).
   - Le roguelite **relie** tous ses emplois par une valeur de sa composition. La part RAW de `MAIN_SECONDAIRE` n'est pas un emploi : c'est le prédicat de L3.
3. **Famille d'armes.** Le prédicat « une main et Défensive » rejoint L3, bloqué par #5075 et #5078. La dague et les munitions par défaut restent des valeurs d'adaptation.
4. **Ce que livre L2.** Seulement ce que la production exerce :
   - `regles`, typé `Partial` ;
   - `modifications` ;
   - `Catalogue.composition` ;
   - la fusion unique ;
   - les refus propres aux modifications.

   `JeuOuvert` (#5300) porte la composition : c'est l'unique déclaration d'ouverture d'un projet ; 13 littéraux dans 11 fichiers migrent. `snapshotSave` lit les règles dans le catalogue de la partie.
5. **Ce que livre le reste de #5235** (ouvert), dont le premier consommateur est le choix des livres du jeu de rôle (ticket (b)) :
   - `livres`, `elements`, la cascade, le rapport ;
   - les refus `livre-inconnu`, `element-inconnu`, `hors-livres`, `chaine-cassee` ;
   - la réécriture des invariants de niveau document : 23 sites à purger, sous un contexte typé sans `addIssue` pour `affinerDataset` et `raffinementDeCatalogue` de dataset.
6. **Le mur de réexportation de `hote`.** Il entre dans #5081, le lot qui ouvre `hote` → `data`, avec l'oracle `src/eslint-ordre-total-et-purete.test.ts:330`. Il n'entre pas dans L2.
7. **Le coût de L2.** Il est de 66 à 81 ms à froid, au-dessus de la borne du plan. Je l'assume, et je propose un amendement du plan, l.230.
8. **Rien n'est ouvert pour Clément.**

---

## Réponse au juge, ronde 4

Lu à `origin/main` `dce49bce61`, après `git fetch` le 2026-11-30 : aucun commit neuf depuis la ronde 3.

### 1. Le mur `murs/raffinement-de-collection` est retiré. **Appliqué.**

C'était une garde déguisée : un détecteur syntaxique, contournable, alors que `.claude/rules/gardes-et-hooks.md` n'admet comme structure que les frontières d'import lintées. Il sort du design, du lot de #5235 et du corps du ticket (b).

**Ce qui ferme la classe à la place.** Le contexte typé couvre les **deux** crochets qui jugent au niveau du dataset :

- **`affinerDataset`** (`grammaire/document.ts:400`). Aujourd'hui il reçoit le nœud zod du dataset (`(dataset) => z.ZodType`), et peut donc y poser n'importe quel `.check`. Il reçoit désormais les lectures et un contexte typé : `(lire: LecturesDuRaffinement) => (rangees, ctx: ContexteDuDataset) => void`. Aucun nœud zod n'est exposé : rien ne peut y poser un `superRefine` libre.
- **`raffinementDeCatalogue`** (`grammaire/ref.ts:426`). Il passe aujourd'hui un `z.RefinementCtx` à son juge. Trois defs le posent au niveau du dataset, par `affinerDataset: (dataset) => dataset.check(…)` :
  - `careerLevels.ts:15` (posé l.90) ;
  - `especes-aleatoires.ts:72` (posé l.113-114) ;
  - `cargaisons-aleatoires.ts:19` (posé l.52-53).

  Ces trois juges passent sous le nouvel `affinerDataset`. Ils lisent le catalogue par le même `lire` et écrivent par `ctx.entree`, `ctx.table` ou `ctx.emploi`.

`raffinementDeCatalogue` reste l'outil des raffinements de **nœud**, avec un `z.RefinementCtx` dont le chemin est relatif au nœud, qui remonte à son entrée. On le trouve à `mecanique.ts:844,891`, `reference.ts:266`, `prose.ts:113` et `ref.ts:483,1178`. Comme `affinerDataset` ne rend plus de nœud, un contrôle de catalogue ne peut plus se poser au niveau du dataset.

`ContexteDuDataset` n'a pas d'`addIssue`. Un chemin absent ou `[]` au dataset ne compile donc plus.

**Le reste tient par la règle 1** (ronde 2). Hors du contexte typé, restent les raffinements de propriété ou de nœud, par exemple un `superRefine` sur un tableau d'un document `config` : `land-cargo`, `sea-cargo`, `ship-construction`, `river-perils`. Si une composition y fait naître une faute dont l'unité n'est ni une entrée ni une table, c'est le refus nommé `chaine-cassee`. Il nomme le document, la propriété et le livre exclu. Ce n'est jamais une chute. Les correctifs de la ronde 3 sur ces sites tiennent : la couverture passe par `ctx.table`, et `river-perils` passe en `affinerEntree`. Ils donnent la bonne unité, ils ne servent pas de mur.

### 2. Les appelants de `JeuOuvert`, mesurés maintenant. **Au tableau de L2.**

Commande rejouée : `git grep -nE "JeuOuvert|JEU_DE_TEST|ContenuDUnJeu\b|tailleDuGroupe: [^,]+, *formatDuContenu|formatDuContenu: null, tailleDuGroupe|ouvrirAuGroupe\(|ouvrirLeLancement\(|rouvrirLaSauvegarde\(|ouvrirLaPartie\(|rejouer\(" origin/main -- src hotes projets scripts`. Elle exclut `hotes/godot/recette.mjs` (7 lignes, un homonyme) et les `rejouer` sans rapport (`texture.ts`, `sur-demande-utilisateur.mjs`).

Comme `composition` est un champ requis, deux sortes d'appelants se distinguent :

- **Ceux qui construisent un `JeuOuvert`.** Ils migrent tous : **13 littéraux dans 11 fichiers**.
- **Ceux qui le transmettent.** Ils compilent sans changement. Ils sont listés pour qu'on n'aille pas les chercher.

| Fichier : ligne | Ce qui y est construit | Composition posée |
|---|---|---|
| `projets/jeu-de-role/contenu.ts:16` | le `ContenuDUnJeu` du jeu de rôle | `{ regles: {} }` : ses règles viennent du choix du joueur (`entrees.regles`) |
| `hotes/godot/pont/entree-vide.ts:5` | le contenu vide du pont | `{ regles: {} }` |
| `src/scenes/fixtures/contenuDuCommun.ts:34` | le contenu de test du commun. **Il manquait à l'inventaire du juge.** Il alimente `pont.testkit.ts:30` (défaut `contenuDeTest`), `hotes/texte/hote.testkit.ts:31`, `ids-du-groupe-pose.hors-store.test.ts:19` et les suites texte (`coeur`, `echoppe`, `exploration`, `formes`, `projection`, `voyage`) | `{ regles: {} }` |
| `hotes/texte/compagnies.hors-store.test.ts:38` | littéral passé à `rejouer` | `{ regles: {} }` |
| `projets/malepierre/partie.ts:7` | `JEU` | `{ regles: { 'creation-5e': true } }`, ce qui supprime `REGLES` |
| `scripts/ops/projet.mjs:23` | `JEU` du gabarit | `{ regles: {} }`, ce qui supprime `REGLES` |
| `projets/roguelite/src/noyau/partie.ts:68` | littéral de `ouvrirEcoutee` | `JEU_DU_ROGUELITE` ; `regles` vient de `JEU_DU_ROGUELITE.composition.regles` et non plus de `ruleOverrides()` |
| `scripts/test/banc-rencontre-auto.ts:43` | littéral | `{ regles: {} }` |
| `src/noyau/banc.testkit.ts:97` | `JEU_DE_TEST`, lu par `bestiaire-non-officiel.hors-store.test.ts:67`, `entree-dans-une-scene-construite.hors-store.test.ts:37`, `rencontre.hors-store.test.ts:37,124,180,269` | `{ regles: {} }` |
| `src/noyau/contenu-du-projet.hors-store.test.ts:30` | littéral | `{ regles: {} }` |
| `src/noyau/taille-du-groupe.hors-store.test.ts:34,72,99` | 3 littéraux | `{ regles: {} }` |

Ceux qui transmettent, sans changement :

- `hotes/godot/pont/pont.ts:1313,1318,1334,1430,1949`, qui passent le `contenu: ContenuDUnJeu` ;
- `hotes/texte/partieTexte.ts:107` (`rejouer`) ;
- `hotes/texte/serveur.ts:92` (`Pick<ContenuDUnJeu, 'scenarios'> & JeuOuvert`) ;
- `src/hote/partieDeTest.ts:31-33` ;
- `src/hote/contenu.ts:15` (`extends JeuOuvert`) ;
- `src/hote/partie.ts:140,146`.

`src/hote/sauvegardes.ts:40` ne prend que `Pick<JeuOuvert, 'formatDuContenu'>` : il n'est pas touché.

R6 (§ 7) porte maintenant ce compte, et non plus « au lot ».

### 3. Le cache. **Corrigé.**

Le juge a raison : `{ ...jeu.composition, regles: entrees.regles }` est un objet neuf à chaque appel, donc un cache keyé sur son identité ne frappe jamais. Or le roguelite ouvre une partie jetable à chaque action (`roguelite/src/noyau/partie.ts:68`).

**La clé** combine trois éléments :

- l'identité de la bibliothèque, une valeur depuis #5069 ;
- l'identité de `jeu.composition` ;
- l'**empreinte des `regles`** : les entrées triées par id, en JSON.

```ts
const COMPOSES = new WeakMap<Bibliotheque, WeakMap<Composition, Map<string, ResultatDeComposition>>>();
```

Au niveau 3, `ouvrirAuGroupe` appelle `composerLeJeu(jeu.composition, entrees.regles)`. Elle ne fabrique aucun objet avant le cache : la composition effective n'est construite qu'en cas d'échec du cache. Pour le roguelite, toute partie jetable reçoit `JEU_DU_ROGUELITE` et ses propres règles, donc la même clé : le cache frappe dès la deuxième action.

**Témoins dans L2.**

- Deux appels successifs à `ouvrirEcoutee` donnent le même catalogue (`toBe`).
- Des `regles` différentes donnent un autre catalogue.

**Mutation.** Si la clé redevient l'objet étalé, le premier témoin rougit.

### 4. `snapshotSave` perd son paramètre `rules`. **Appliqué.**

`snapshotSave(etat, savedAt, rules = {})` (`persistance/save.ts:72`) devient `snapshotSave(etat: EtatDeJeu & CatalogueDeLaPartie, savedAt)`. Il écrit `rules: { ...etat.catalogue.composition.regles }`, où `CatalogueDeLaPartie` est défini à `machinerieDuNoyau.ts:175`. Il n'y a plus de second chemin pour les règles.

Les appelants, mesurés par `git grep -n "snapshotSave(" origin/main -- src hotes projets scripts` : **79 appels**.

- **Ceux qui passent un 3ᵉ argument.** Ils le perdent :
  - `pont.ts:1174` : `ruleOverrides()`. #5081 le retire, et L2, qui vient après, retire l'argument ;
  - `projets/malepierre/partie.ts:17` et `scripts/ops/projet.mjs:33` : `REGLES` ;
  - `src/noyau/persistance/save.testkit.ts:15` et `src/hote/entree-dans-une-scene-construite.hors-store.test.ts:75` : `ruleOverrides()` ;
  - `hotes/godot/pont/consequences.hors-store.test.ts:44,74,100,118` : `{}`.
- **Ceux qui passent des règles littérales.** `echoppe.hors-store.test.ts:151` et `save.hors-store.test.ts:51,251` se réécrivent : la partie est ouverte sous une composition qui porte ces règles, et le test lit ce que la sauvegarde en garde.
- **`coop.ts:32` ne lit que `.data`, sur un `EtatDeJeu` sans catalogue.** La copie des clés de jeu (`save.ts:73-81`) est extraite en `donneesDeSave(etat: EtatDeJeu)`, que `snapshotSave` appelle aussi : ce sont ses deux consommateurs réels. `coop.ts:32` et les suites qui ne lisent que `.data` l'appellent directement : `coop.hors-store.test.ts:58,88` et `forme-persistee.hors-store.test.ts:61,65,155`.
- **Les suites qui sauvent un `EtatDeJeu` nu** (`etatInitialDuJeu()`, `base`, `etat`). Le grep en mesure 40 hors `coop.ts`, dont 24 dans `save.hors-store.test.ts`, plus 3 formes multilignes (`gestes-a-l-etat:174`, `sauvegardes:84`, `compagnies:108,130`). Elles reçoivent `{ ...etat, catalogue }` du catalogue de leur banc. Le typecheck tranche les variables déjà typées `JeuDuNoyau` : c'est une borne haute, pas un report.

### 5. Les emplois, selon l'arbitrage. **Appliqué.**

P2 dit que l'emploi est « déclaré par la règle qui en a besoin ».

| Ce qui est nommé | Qui en a besoin | Porteur |
|---|---|---|
| `'beni'` (`dieuDe`, `valeurs.ts:191`) | le noyau | **Emploi du noyau** : L4, ticket (a) |
| `Voie.talent` (`valeurs.ts:113`) | le noyau | Emploi du noyau : L4, ticket (a) |
| `PRIERE_DE_SOIN` (`valeurs.ts:208`) | seulement la règle d'expédition du roguelite (`expedition.ts:183,191`) | **Emploi du projet**, déclaré par cette règle et relié par sa composition. La mécanique ne descend pas au noyau. Reste dans #5232. |
| `GROUPE_DES_REMEDES` (`valeurs.ts:386`) | seulement la règle de boutique du roguelite (`boutiques.ts:80`) | Emploi du projet, comme ci-dessus |
| `MAIN_SECONDAIRE`, part RAW (`valeurs.ts:415`) | aucun emploi | Après L3 : le prédicat `hasQuality(weapon, 'defensive')` à une main, plus l'offre `['dague']`. Retiré de (a) et de L-emplois. |

**L-emplois** reste dans #5232. Le roguelite y déclare ses deux emplois de projet et les relie dans `JEU_DU_ROGUELITE.composition`. Il a besoin du **mécanisme** d'emploi, porté par (a). Il est donc bloqué par (a) pour le mécanisme, pas pour la déclaration.

### 6. Un seul propriétaire du mécanisme d'emploi : le ticket (a). **Appliqué ; L3 tranché : ticket (e).**

- (a) porte le mécanisme d'emploi et le refus `emploi-non-lie`.
- (b) l'étend au choix des livres.
- La purge de #5235 l'emploie pour ses sites d'emploi (`especes-aleatoires:96`, `mutation-nature:48`, `names:77`, `weaponGroups:125`, `materials:165`, `terrains:127`, `merchantFamilies:47`).

**L3 du plan n'est pas porté par #5068 : il reçoit son ticket (e).** Le corps de #5068, l.4, dit : « **Débloque** : L3 du plan (`Id<T>` fermé à la composition) ». #5068 débloque donc L3, il ne le porte pas. Arbitrage de l'orchestrateur : L3 a sa propre preuve de fini (plan l.150, banc de typage), distincte de celle de la table des emplois. Il reçoit donc son propre ticket, (e) au § 8.4, et n'est pas fondu dans (a). (a) est « Bloqué par (e) » (ordre inversé en ronde 5, § 8.5 : (e) vient après (a)). Le corps de #5068 ne nomme `Id<T>` qu'à cette ligne, et le plan l.498 (§ 5.1, dont #5068 est la bascule) dit : « `Id<T>` ne change pas ici. Il reste à L3. » (e) ne recouvre donc rien de #5068.

```
$ gh api repos/MyEdO/game/issues/5068 -q .body | sed -n 4p
**Débloque** : L3 du plan (`Id<T>` fermé à la composition) ; #4933 (Roguelite : ne plus importer la base de données ni les scénarios de test) et #5007 (Jeu de rôle : même titre), pour leur ouverture `data`.
```

### 7. (b) réduit au consommateur, le reste à #5235. **Appliqué.**

(b) devient « le jeu de rôle offre le choix des livres de sa partie », bloqué par #5235 et par (a). Ce que le design donnait à L-livres revient à **#5235**, qui est ouvert : § 4.2, ronde 3 point 1, ronde 4 point 1, G1, G2 et G11. L'étiquette « L-livres » disparaît du design.

**À poster au corps de #5235.** Le texte ci-dessous est prêt à coller.

> **Livré par #5232 (lot L2)** : `regles` (`Partial`, typé par `ValeurDeRegle`), `modifications`, `Catalogue.composition`, la fusion unique `remplacerLesChamps`, les refus `regle-inconnue`, `modification-orpheline`, `modification-invalide` ; module `src/data/schemas/catalogue/composition.ts`. Le roguelite n'exerce que cette part.
>
> **Reste de ce ticket** (design de #5232, § 4.2 et rondes 3-4) :
> - `livres` et `elements` (`{ retenus } | { exclus }`, `exclus?: never`) ; retrait des porteurs à toute profondeur, variantes comprises (sonde A) ;
> - fermeture sur la bibliothèque brute avant les variantes ; l'unité qui tombe est une entrée ou une table ; une faute de propriété ou de document que la composition fait naître est le refus nommé `chaine-cassee`, jamais une chute ;
> - les 23 sites d'invariants sans chemin d'entrée purgés : `affinerDataset` et les trois `raffinementDeCatalogue` de dataset (`careerLevels.ts:15`, `especes-aleatoires.ts:72`, `cargaisons-aleatoires.ts:19`) reçoivent un contexte typé sans `addIssue` (`entree`, `table`, `emploi`) ;
> - rapport des chutes avec leur chaîne, hors du `Catalogue` ;
> - refus `livre-inconnu`, `element-inconnu`, `hors-livres`, `chaine-cassee`.
>
> **DoD ajoutée** : sondes N et P rouges avant, vertes après (0 composition sur 36 qui retire un document d'un livre retenu) ; sonde `actions.json` (`elements.actions.exclus: [<id de l'hôte>]` fait tomber l'action qui le désigne, pas le fichier ; exclure le livre ne l'exerce pas, l'hôte et ses 2 actions sont du même livre) ; témoin `fleche-elfique` ; banc de typage : un `addIssue` au dataset ne compile pas.
>
> **Dépendances** : le DoD « une partie du roguelite se compose ainsi » est tenu par #5232 pour `regles` et `modifications` ; le premier consommateur du reste est le ticket « le jeu de rôle offre le choix des livres de sa partie ». Bloqué par #5232 (module) et par le ticket de la table des emplois (`emploi-non-lie` des sites d'emploi de la purge). Prérequis partagé avec le ticket de provenance des greffes.

---

## Réponse au juge, ronde 3

### 1. G1 partiel : les `addIssue` sans `path`. **Admis, la table est complétée.**

`node r2/addissue.mjs`, rejoué à `dce49bce61`, donne :

```
total addIssue 263 path absent 53 path [] 12
```

Les 53 sites « sans `path` » se classent par leur point d'attache. Je l'ai vérifié en relisant le crochet qui enveloppe chaque site (`addissue-contexte.log`).

| Classe | Sites | Effet sous composition |
|---|---|---|
| **Faux positifs.** Le `path` est bien là, en raccourci `path,` ou dans `...issue` étalé. | `defs-scenes/narratif.ts:146`, `defs/presets-de-personnage.ts:94,134,136`, `grammaire/mecanique.ts:292,2285,2298` (7 sites) | Aucun : la faute porte son chemin. |
| **Niveau entrée.** Dans un `affinerEntree`, le chemin absent est relatif à l'entrée. | `defs/actions.ts:192,195,198,201,204,207,210,213,216,219,222,225`, `defs/activities.ts:312,315`, `defs/names.ts:54,68`, `defs/planDeBestiaire.ts:64`, `defs/reglesOptionnelles.ts:119`, `defs/traits.ts:262` (19 sites) | L'entrée tombe. C'est la bonne unité, et ces invariants structurels ne naissent pas d'un retrait. |
| **Niveau nœud.** Dans un schéma de champ ou de nœud, le chemin est relatif au champ, qui remonte à son entrée. | `defs-scenes/worldmap.ts:119`, `defs/etats.ts:39`, `defs/symptoms.ts:52`, `grammaire/campagne.ts:49`, `grammaire/mecanique.ts:879,1476,2513`, `grammaire/reference.ts:122`, `grammaire/ref.ts:663,666,692,1100,1101,1185,1189,1193` (16 sites) | L'entrée qui porte le champ tombe. C'est la bonne unité. |
| **Niveau document ou propriété : à corriger.** | 11 sites, détaillés ci-dessous | Le document ou la propriété tombe entier. |

Les 11 sites de niveau document ou propriété, et leur correctif :

| Site | Crochet | Ce qu'il juge | Classe | Correctif |
|---|---|---|---|---|
| `defs/actions.ts:236` | `affinerDataset` (l.228) | l'hôte de `a.hote` est absent du registre | **Référence jugée au dataset** | Le chemin devient `[i, 'hote']`. L'action qui vise un hôte absent tombe, pas `actions.json`. |
| `defs/actions.ts:238` | idem | l'hôte est lui-même un geste secondaire | Champ de la cible, jugé au dataset | Le chemin devient `[i, 'hote']`. |
| `defs/especes-aleatoires.ts:56` | `jeuxDeRacesAtteignables`, appelée par `raffinementDeCatalogue` (l.72), au niveau du dataset | `refMorte('regleOptionnelle', id)` sur le `gatedByRule` d'une espèce | **Jugement en double** d'une référence dont `species.json` est propriétaire | Le site est **supprimé**. L'espèce juge sa propre référence et tombe d'abord. Le jeu de races ne voit que les espèces du catalogue. Une règle reliée par `regles` (G2) est une cible valide des références à une règle, donc le document ne tombe plus quand la règle est reliée. |
| `defs/especes-aleatoires.ts:96` | idem | aucun document pour un jeu de races | **Emploi** : le code tire une race par jeu | Refus `emploi-non-lie`, qui nomme le jeu de races. Le site n'est pas un modèle : je retire ce qualificatif de la ronde 2. |
| `defs/astrology.ts:28` | `affinerDataset` | couverture 1-10 des demeures | **M2**, couverture | La couverture est jugée par table. Une table vide est absente. Une table partielle tombe comme une unité, avec sa chaîne. |
| `defs/sea-events.ts:168` | `affinerDataset` | couverture des bandes | M2 | idem |
| `defs/sea-navigation.ts:254` | `affinerDataset` | couverture des rangées | M2 | idem |
| `defs/land-cargo.ts:27` | `superRefine` du tableau `vente.offreParRichesse` | couverture 1-5 | M2, au niveau propriété | idem, l'unité est la table `offreParRichesse` |
| `defs/sea-cargo.ts:31` | `superRefine` du tableau `vente.prixDOffre` | couverture depuis 1 | M2, au niveau propriété | idem |
| `defs/ship-construction.ts:53` | `superRefine` du tableau `standard` | couverture des longueurs depuis 1 m | M2, au niveau propriété | idem |
| `defs/river-perils.ts:66` | `superRefine` du tableau des périls (l.61) | un péril à Test d'évitement sans `onFail` | **Invariant d'entrée** écrit au niveau du tableau | Il passe en `affinerEntree`. Seul le péril fautif tombe. |

**Le compte de la purge.** « 12 sites de defs » était faux. La purge porte sur **23 sites** :

- les 12 `path: []`, aux lignes de `dce49bce61` : `advancementCosts.ts:75`, `careerLevels.ts:26,30`, `materials.ts:165`, `merchantFamilies.ts:47,51,57`, `mutation-nature.ts:48`, `names.ts:77`, `terrains.ts:127,155`, `weaponGroups.ts:125` ;
- les 11 sites sans chemin ci-dessus, dont un est supprimé.

Les trois objets `path: []` de `grammaire/ref.ts` (l.705, 736, 871) ne sont pas des appels à `addIssue`. La sonde du juge ne les compte d'ailleurs pas.

**La fermeture par structure, absence de chemin comprise.**

1. **Contexte typé.** `affinerDataset`, avec les `raffinementDeCatalogue` qu'il pose au dataset, reçoit un contexte typé à la place du `ctx` zod. Ce contexte n'expose pas `addIssue`. Il n'offre que trois gestes :
   - `entree(i, …chemin, message)`, où `i: number` est requis ;
   - `table(chemin, message)` pour une couverture ;
   - `emploi(role, message)`.

   Un appel sans chemin ou avec `[]` ne compile donc plus, faute de méthode qui l'accepte. Les couvertures passent par l'unique aide `table`, que `ecartsDeCouverture` et `couvertureDuDeParDocument` appellent déjà.
2. **Ce que le contexte typé n'atteint pas** (raffinement de propriété ou de nœud) tient par la règle 1 : refus nommé `chaine-cassee`, jamais une chute. Le mur syntaxique proposé ici en ronde 3 est retiré (ronde 4, point 1), et le contexte typé couvre aussi `raffinementDeCatalogue` au dataset.

Tout cela relève du reste de **#5235**. Le témoin rouge est formé des sondes N et P, plus une sonde d'`actions.json` : exclure l'élément hôte d'une action (`elements.actions.exclus: [<id de l'hôte>]`).

### 2. Le § 5 était périmé face à #5300. **Recalé : `JeuOuvert` porte la composition.**

À `dce49bce61`, `src/hote/partie.ts` déclare :

- `JeuOuvert { tailleDuGroupe; formatDuContenu }` (l.16-19) ;
- `EntreesDeLEntete` (l.37) ;
- `ouvrirAuGroupe(entrees, jeu: JeuOuvert, …)` (l.122) ;
- `rouvrirLaSauvegarde(save, jeu, …)` (l.138) ;
- `ouvrirLeLancement(entrees, jeu, …)` (l.145).

Le gabarit de `scripts/ops/projet.mjs` et `projets/malepierre/partie.ts:7` déclarent `const JEU: JeuOuvert`, à côté d'un `REGLES` séparé. Le roguelite passe un `JeuOuvert` littéral (`projets/roguelite/src/noyau/partie.ts:68`).

**Décision.** `JeuOuvert` est l'unique porteur de ce qu'un projet déclare à l'ouverture. Il gagne `composition: Composition`, et la constante `REGLES` disparaît des projets. Le détail est au § 5. Aucune déclaration parallèle n'est créée.

### 3. G8 : le mur de réexportation entre dans #5081. **Appliqué.**

Le mur entre dans le lot qui ouvre `hote` → `data`, c'est-à-dire #5081 (corps, l.12 : « La ligne `hote` de `couches.mjs` importe `data` »). Il n'entre pas dans L2. Ligne à donner au brief de #5081, par courrier :

> Dans le même commit qui ouvre `hote` à `data` et à `schemas` (`couches.mjs:105`), ajoute `hote` à `ZONES_SANS_REEXPORTATION` (`couches.mjs:32`) : sans ce mur, un module de `src/hote` peut réexporter la bibliothèque à un projet, qui importe `hote` librement, et ouvrir `data` aux projets sans ouverture déclarée. Le stock est nul (`git grep -nE "^export (\*|\{[^}]*\}|type \{[^}]*\}) from" -- src/hote` hors tests : 0 ligne). Mets à jour l'oracle `src/eslint-ordre-total-et-purete.test.ts:330`, qui code `['noyau', 'scenes'].includes(zone)` en dur et rougit à l'ajout de `hote` : il doit lire `ZONES_SANS_REEXPORTATION`.

### 4. Les emplois. **Appliqué selon l'arbitrage.**

- La table des emplois est **L4 du plan** (l.151 : « le reste passe par des emplois (P2) »). (e), L3 du plan, vient après elle (§ 8.5) ; elle n'a pas de ticket, comme L5 n'en avait pas avant #5232. Son titre et son corps sont au § 8.4.
- Selon P2 (l.108-110), **l'emploi est déclaré par la règle qui en a besoin**. Précisé en ronde 4, point 5 : une règle du noyau pour `'beni'` et `Voie.talent` (L4) ; la règle d'expédition ou de boutique du roguelite pour `PRIERE_DE_SOIN` et `GROUPE_DES_REMEDES`. Le roguelite relie tous ses emplois par une valeur de sa composition.
- La part « emplois » du point 2 du DoD de #5232 (« `valeurs.ts` ne contient plus que des valeurs d'adaptation ») est donc bloquée par le mécanisme de (a), lui-même bloqué après #5068. Voir le § 8.
- `Voie.talent` (`'magie-des-arcanes' | 'invocation'`, `valeurs.ts:113`) passe de C à **E** : le code y nomme les talents qui ouvrent une voie.

### Mineurs

- **Plan, § 7, ligne `Voie`.** Amendement proposé de « une sélection des sorts du domaine, et ce que la Salle d'armes propose à chaque niveau de carrière, valeur d'adaptation (#4947) » en : « une offre du projet (les sorts du domaine que la Salle d'armes propose à chaque niveau de carrière), en donnée de projet avec #5218 ; le talent qui ouvre la voie est un emploi (L4) ».
- **`voie()`** est aussi appelée à l'exécution par `voieDe` (`valeurs.ts:196`), en plus du chargement de `PROFILS` (l.164, 172). Le § 2 et L3 le notent : `voie(…, cat)` et `voieDe(…, cat)`.
- **Le test F4**, « une entrée modifiée d'un livre de test perd ses `variants` », entre dans les témoins de L2.
- **Fichiers ajoutés à L2.** Trois outils posent les règles par `poserLesReglesDuRoguelite` :
  - `projets/roguelite/balayage.ts:149` (avec écarts `{ 'magie-vdm-incantation': vdm }`) ;
  - `projets/roguelite/equilibrage.ts:172` ;
  - `projets/roguelite/recette/partie-fixe.ts:22`.

  Ils passent à `JEU_DU_ROGUELITE`. `balayage.ts` dérive une composition `{ ...COMPOSITION_DU_ROGUELITE, regles: { ...regles, …écarts } }`.
- **§ 8.** Il sépare désormais les blocages prouvés (ticket ouvert, sonde) des choix de séquence. Les tickets à ouvrir y ont un titre et un corps prêts à poser.
- **`EPREUVES` et `CAMP`.** Aucun ticket existant ne porte leur réécriture en scène. Recherches faites par `gh api -X GET search/issues` :
  - « roguelite EPREUVES » : #5232, #4961 (fermé), #5123 (fermé), #4574 ;
  - « roguelite CAMP scène » : #5200, #5199, #5252, #5197, #5302, #5121 ;
  - « roguelite salles à jet » : #5051, #4947.

  #5051 garantit un camp avant le boss, sans réécriture en scène. #5064 ne parle que de lieux possédés. C'est un choix de séquence (plan, l.152 : « suivent quand le noyau a leur forme, hors de ce plan »), avec un ticket proposé au § 8.4.

---

## Réponse au juge, ronde 2 (tenue, recalée à `dce49bce61`)

### G1 (bloquant) : des fautes de document font tomber la donnée d'un livre retenu. **Admis, complété en ronde 3.**

La sonde P (`p-donnee-retenue`, `p.log`) prend chaque composition et liste les documents qui tombent entiers alors qu'ils portent la provenance d'un livre retenu :

```
LDB seul : sea-events.json(1) advancementCosts.json(15) localisation.json(1) mutation-nature.json(5) careerLevels.json(256) especes-aleatoires.json(1)
sauf core-rulebook-5e : advancementCosts.json(15) careerLevels.json(432)
compositions touchées : 14 sur 36 ; par document : {"sea-events.json":7,"advancementCosts.json":3,"localisation.json":5,"mutation-nature.json":5,"careerLevels.json":11,"especes-aleatoires.json":6,"weaponGroups.json":1,"stars.json":2,"water-exposure.json":1,"sea-cargo.json":1,"sea-perils.json":1}
```

La sonde N du juge confirme : « sauf CRB » et « LDB seul » retirent tout `advancementCosts.json`.

Les mécanismes en cause :

- **M1. Invariants de dataset sans chemin d'entrée** : les 12 `path: []` et les 11 sites sans chemin de la ronde 3.
- **M2. Couverture d'une table** : `ecartsDeCouverture` et `couvertureDuDeParDocument`.
- **M3. Propriété requise sourcée à un autre livre que son conteneur** : `sea-events.manann` et `boardEvents`, `localisation.navire` et `navire-fluvial`, `sea-perils.echouer` et `tourbillonSwim`, `sea-cargo.opportunite`, `water-exposure.test`.

Classement des 12 `path: []` :

| Site (`dce49bce61`) | Classe | Traitement |
|---|---|---|
| `careerLevels.ts:26` (complétude 1-4) et `:30` (marque en double) | Invariant d'**entrée** écrit au dataset | Il passe au def des carrières, avec le chemin de la carrière. La carrière tombe, puis ses niveaux par référence. |
| `mutation-nature.ts:48`, `names.ts:77` | **Emploi** sur l'énumération `RaceKey` | Il itère les races présentes au catalogue. Une race présente sans table donne `emploi-non-lie`. |
| `weaponGroups.ts:125`, `materials.ts:165`, `terrains.ts:127`, `merchantFamilies.ts:47` | Emploi : un rôle que le code adresse | Porteur absent : `emploi-non-lie`. Doublon issu d'une modification : `modification-invalide`. |
| `merchantFamilies.ts:51,57`, `terrains.ts:155` | « Au plus un », **monotone sous retrait** | Seule une modification peut le déclencher, et elle est alors refusée. Le chemin vise le second porteur. |
| `advancementCosts.ts:75` | M2 | Couverture par table. |

Les règles de traitement de la classe :

1. Une faute de document ou de propriété ne fait jamais tomber la donnée d'un livre retenu : hors d'une entrée ou d'une table, c'est le refus nommé `chaine-cassee`.
2. **M2.** Une table vidée est absente. Une table partielle tombe comme une unité, avec sa chaîne. Sous « sauf CRB », la table 5e d'`advancementCosts` est absente, et les 15 rangées 4e restent.
3. **M3.** Une propriété qui porte sa propre `source` est optionnelle par règle de grammaire (`grammaire/document.ts`). Son absence se lit comme une table absente. Quand un système retenu en a besoin, c'est `emploi-non-lie`.
4. La fermeture se fait par structure, comme décrit en rondes 3 et 4 : contexte typé sans `addIssue` au dataset, et refus nommé pour ce qu'il n'atteint pas.

Tout cela est porté par le reste de #5235, avec les témoins N et P.

### G2 (bloquant) : les règles tombées. **Appliqué.**

- Le défaut d'une règle est une donnée de son livre. Sans ce livre, le projet relie la règle par sa valeur dans `regles` (P2, l.108-110), typée par `ValeurDeRegle[I]`. Sinon, c'est le refus `emploi-non-lie` (P4, l.121-122).
- Une règle reliée est une cible valide des références à une règle.
- Le refus `regle-tombee` est retiré.
- Nombre de règles à relier : AA 3, EDOC 5, LDB 40, système seul 60. Le roguelite n'en relie aucune.
- Ce point relève de #5235 (cascade) et de (b) (le choix des livres), sur le mécanisme de (a).

### G3 (bloquant) : L1 lit la base. **Admis.**

`hasQuality` (`src/engine/qualities/dispatch.ts:83`) lit en global par `findWeaponGroupById` (l.67) et `findQualityById` (l.74). La main-gauche tient sa Défensive de son groupe `parade`, et `parryPenalty` (`combat.ts:998`) est sans `cat`. Le prédicat passe dans L3, bloqué par #5075 et #5078.

### G4 : pas de validateur au lancement. **Appliqué.**

`catalogue.test.ts:29-38` s'étend à toutes les offres et à tous les emplois de l'inventaire (§ 2), sous le catalogue de `JEU_DU_ROGUELITE.composition`. C'est provisoire : le test tient jusqu'à ce que les offres passent en donnée (L-offres) et les emplois en liaisons (L-emplois).

### G5 : inventaire de `valeurs.ts`. **Au § 2.**

### G6 : coût. **Remesuré à froid, assumé.**

La sonde K2 tourne en processus neuf, trois passages, `k2-*.log`. Le coût du `composer` seul est de 1 ms. Valider le document modifié prend de 18 à 30 ms ; le document et ses lecteurs, de 66 à 78 ms (81 ms chez le juge).

- Les étapes 1 et 2 n'existent pas dans L2.
- Ne revalider que le document est rejeté : un lecteur juge des champs de sa cible (`refusDeLEntree`).
- Le coût est payé une fois par ouverture de page : il est mémoïsé par l'identité de `JeuOuvert.composition` et l'empreinte des `regles` (ronde 4, point 3), et les parties jetables reçoivent le même `cat`.
- Amendement proposé du plan, l.230 : « la borne d'environ 50 ms vaut pour la recomposition à chaud (4 à 7 ms, sonde K) ; l'ouverture à froid paie la validation des documents modifiés et de leurs lecteurs, de 66 à 81 ms pour le roguelite ».
- L'argument « converge sans faute » est retiré.

### G7 : offres en donnée de projet. **Appliqué.**

Le verbatim 6, P7 et la fiche `campagne-recreable-a-l-editeur` décident que les offres passent dans le livre du projet (#5218), chacune dans la forme qui la porte déjà :

| Offre | Forme |
|---|---|
| Forge, hospice, vivres | `merchants` |
| Profils de recrue | Forme des prétirés (#3884) |
| Adversaires | Rencontres de scène |
| Bâtiments, chambre | #5064 |

La part « offres » du DoD est bloquée par #5218.

### G8, G9, G10, G11, G12, G13 de la ronde 2

| Grief | Traitement en ronde 2 | Ronde 3 |
|---|---|---|
| G8 | Mur de réexportation sur `hote` | Recalé (point 3) |
| G9 | #5081 est bloqué par #5079, ce qu'il déclare au corps, l.3 | — |
| G10 | L4 de ce design attend #5068, sans setup qui lève | — |
| G11 | Refus `hors-livres`, dans le reste de #5235 | — |
| G12 | L2 se limite aux règles et aux modifications ; le reste naît avec le choix des livres du jeu de rôle, sous #4919. Malepierre (#5201, fermé) et #5218 n'en ont pas besoin. | — |
| G13 | `regles` en `Partial` ; écarts `griffes-de-poing` et `poing-de-fer` (sonde M), armes de créatures seules ; test de `parryPenalty` depuis LDB 62 l.150 ; mutation `hands === 1` visée au prédicat du roguelite (hallebarde et épée bâtarde, à deux mains et Défensives) ; témoin `fleche-elfique` pour l'ordre « fermeture A, puis variantes » dans le reste de #5235 | Le gabarit migre `recharger` par `JeuOuvert` (§ 5) |

---

## 1. Offres ou existences

La composition du roguelite garde tous les livres : `livres` est absent, donc tous sont retenus, comme aujourd'hui.

```ts
const COMPOSITION_DU_ROGUELITE: Composition = {
  regles: { 'creation-5e': true, 'magie-vdm-incantation': true, 'armure-regles-rapides': true, 'voyage-privation-de-sommeil': false },
  modifications: { species: { 'humains-reiklander': { label: 'Humain' }, nains: { label: 'Nain' }, halflings: { label: 'Halfling' } } },
};
```

- Elle remplace `REGLES_DU_ROGUELITE` (`projets/roguelite/src/noyau/partie.ts:43-45`) au même endroit, et entre dans `JEU_DU_ROGUELITE` (§ 5).
- `nomDEspece(id, cat)` lit `entreeDe('species', id, cat)?.label`, que liront `ui/fiche.ts:209`, `ui/pieces.ts:106` et `ui/services.ts:144`.
- L'offre d'espèces devient `ESPECES_RECRUTEES` jusqu'à son passage en donnée.
- Le juge tient le partage offres / existences. Poser les offres en `retenus` donne 3 158 fautes, et `catalogue.test.ts:42-51` refuse un sort qui existe pourtant.

---

## 2. Inventaire de `valeurs.ts` (inchangé entre `0c60249286` et `dce49bce61`)

Classes : **O** offre ; **E** emploi (P2, déclaré par la règle qui en a besoin, du noyau par L4 ou du projet, relié par la composition) ; **A** valeur d'adaptation ; **S** contenu propre à réécrire en scène ou en attente d'une forme (plan § 7) ; **D** dérivé figé au chargement ; **C** code ou type.

| Lignes | Export | Classe | Devenir |
|---|---|---|---|
| 5-21 | imports | C | |
| 23-30 | `IdBatiment`, `Apport`, `Batiment`, `phraseDuPalier`, `apport` | S, C | Avec `BATIMENTS` |
| 34-36 | `candidatsAuPalier`, `candidatsDuPalier` | A | Réglage |
| 39-45 | `PRIX_DE_L_HOSPICE`, `PRIX_DES_LARMES`, `PRIX_DU_SOIN_PAR_BLESSURE`, `soinsDuPalier` | A | Prix (#4963) |
| 47-77 | `BATIMENTS` | S | #5064, #4277 |
| 80 | `SORTS_MINEURS` | O | #5218 |
| 86-97 | `SORTS_DES_VOIES` | O | #5218 (amendement du plan § 7) |
| 101-106 | `COMPETENCES_UTILES`, `estUtile` | O, filtre d'affichage | |
| 109 | `TALENTS_HORS_DU_COMBAT` | O, filtre d'affichage | |
| 113 | `Voie` | **E** du noyau pour `talent`, C pour le reste | Le talent qui ouvre la voie est un emploi (L4) |
| 115 | `SortDeVoie` | C | |
| 117-129 | `Role`, `ROLES`, `Rang`, `RANGS`, `RANG_DU_ROLE` | A | |
| 134-139 | `CONSIGNES` | O | Doctrines du noyau, avec libellés |
| 141-153 | `Profil` | C | |
| 156-158 | `voie()` | C, **D** | Lit `nomDeTalent`, donc `refLabel` en global (`carriere.ts:202`). Elle est appelée au chargement (l.164, 172) et à l'exécution par `voieDe` (l.196). Elle devient `voie(…, cat)` (L3). |
| 160-161 | `cac`, `tir` | O | Choix de création (#3884) |
| 163-165 | `college`, `MAGIE_MINEURE` | O | |
| 167-189 | `PROFILS` | O | Forme de #3884, en donnée de projet |
| 191 | `dieuDe` | **E** du noyau | Talent `beni` (L4) |
| 193-200 | `voieDe`, `deviseDe`, `roleDe` | C | `voieDe(…, cat)` |
| 202-205 | `ESPECES`, `nomDEspece` | O, plus une modification | Libellé dans la composition (L2), offre en donnée de projet |
| 208 | `PRIERE_DE_SOIN` | **E** du projet | Miracle `benediction-de-guerison` ; déclaré par la règle d'expédition (`expedition.ts:183,191`) |
| 210-214 | `TypeDeSalle`, `Destination` | C | |
| 215-232 | `DESTINATIONS` | O, A | Rencontres de scène |
| 237-262 | types et aides d'épreuve | S | |
| 266-339 | `EPREUVES` | S | Réécriture en scène (choix de séquence, § 8) |
| 341-346 | `SalleAJet`, `IdActionAJet`, `ACTIONS_A_JET`, `RENCONTRES` | S, D | |
| 349-353 | `CAMP` | S | Réécriture en scène |
| 355 | `SOIN_EN_ROUTE` | A | |
| 359-372 | `BUTIN_DES_SALLES`, `TROPHEES`, `PX_PAR_SALLE`, `OR_INITIAL`, `ECHELLE_DES_PRIX`, `SEMAINE_DE_REPOS`, `GUERISON_DE_L_HOSPICE` | A | Réglages |
| 374 | `CHAMBRE_DU_RELAIS` | S | #5064 |
| 376-377 | `LIEUX_DE_SEJOUR` | A | |
| 380 | `disponibilitesDuPalier` | A | |
| 383-384 | `ARMURES_DE_LA_FORGE` | O | #4966 |
| 386 | `GROUPE_DES_REMEDES` | **E** du projet | Groupe `herbes-et-potions` ; déclaré par la règle de boutique (`boutiques.ts:80`) |
| 389 | `REMEDES_DE_L_HOSPICE` | O | |
| 391 | `VIVRES_DU_DEPART` | O | |
| 393 | `GroupeDeLaForge` | O | Union TypeScript d'ids de groupes |
| 396-410 | `ARMES_DE_LA_FORGE` | O | |
| 412 | `GROUPES_SANS_COMPETENCE` | A, attachée à l'offre | |
| 415 | `MAIN_SECONDAIRE` | O, plus prédicat | La part RAW devient le prédicat `hasQuality(weapon, 'defensive')` à une main (L3) ; l'offre est `['dague']` |
| 417 | `MUNITION_DE_FAMILLE` | O | |
| 419-421 | `MUNITION_DES_ARMES`, `MUNITIONS` | **D** | Fonctions de `cat` (L3) |

---

## 3. La famille d'armes

- **`MAIN_SECONDAIRE`.** Elle ne double pas `isOffHandEligible` (`items.ts:743`) ; le juge le tient.
  - Sur ce que les héros atteignent, elle égale « une main et Défensive » plus la dague (sondes J et M).
  - Le prédicat est extrait de `parryPenalty` (`combat.ts:997-1001`, LDB 62 l.150) : `hasQuality(weapon, 'defensive')` à une main. Ce n'est pas un emploi.
  - L'offre est `['dague']`.
- **`MUNITION_DE_FAMILLE`.** C'est une valeur d'adaptation : 31 armes ont de 2 à 7 candidates, et le livre ne donne pas de défaut (sonde J ; LDB 62 l.112-131).
- **Blocage.** L3, bloqué par #5075 et #5078.

---

## 4. Le schéma de composition (#5235), partagé selon ses consommateurs

### 4.1 Ce que livre L2

```ts
interface Composition {
  readonly regles: { readonly [I in RegleOptionnelleId]?: ValeurDeRegle[I] };
  readonly modifications?: { readonly [K in CleDeListe]?: Readonly<Record<string, ModificationDe<K>>> };
}
```

- `ModificationDe<K>` exclut `id`, `type`, `source`, `alsoIn` et `variants`.
- **Pipeline** :
  1. résolution des variantes sous `regles` ;
  2. modifications appliquées par `remplacerLesChamps`, extraite de `src/engine/variantes.ts:38-39`, l'entrée modifiée perdant `variants` ;
  3. revalidation des documents modifiés et de leurs lecteurs.

  Toute faute est un refus.
- **Refus** :
  - `regle-inconnue` ;
  - `modification-orpheline` ;
  - `modification-invalide`, qui nomme la chaîne quand c'est un lecteur qui casse. Exemple : `skills.art.specs` sans `ecriture` casse `art(ecriture)` (sonde H).
- **`Catalogue.regles` devient `Catalogue.composition`** (`scripts/gen-espaces.mts:438`). Lecteurs à migrer :
  - `regle()` (`catalogue.ts:65`) et `enCatalogue` (`:81`) ;
  - `LivreDeTest` ;
  - `catalogueAvec.testkit.ts:19,24` ;
  - les 5 appels de `catalogue.test.ts` ;
  - les 4 assertions de `catalogue-de-la-partie.hors-store.test.ts`.
- **Module** : `src/data/schemas/catalogue/composition.ts`. `validerMutation` (`atelierDuCodex.ts:326-335`) s'y range. Les exports évitent le préfixe déjà pris par `cataloguesDeComposition` (`noyau/index.ts:192`).
- **Contrat** : `composerLeJeu(composition)` rend `{ ok: true, catalogue } | { ok: false, refus }`. Aucun export n'applique un geste sans contrôle.

### 4.2 Ce que livre le reste de #5235 (design de référence)

**Forme.**

```ts
livres?: readonly string[]
elements?: { [K]: { retenus; exclus?: never } | { exclus; retenus?: never } }
```

**Étape 1 : retrait des porteurs.**

- Les porteurs de provenance sont retirés à toute profondeur, d'après la sonde A : 55 listes de racine, 6 collections à chemin, 8 en profondeur, 39 hors tableau, 27 sans `source`. Les variantes comptent comme porteurs.
- `alsoIn` est restreint sur l'entrée effective, et `source` reste intacte.
- Les refus `livre-inconnu`, `element-inconnu` et `hors-livres` passent avant tout retrait.

**Fermeture A.**

- Elle valide la bibliothèque brute, avant les variantes, jusqu'au point fixe incrémental.
- L'unité qui tombe est une entrée (l'élément de la collection déclarée la plus profonde, puis l'élément de tableau) ou une table. Au dataset, le contexte typé l'impose (rondes 3 et 4, point 1).
- Une faute de propriété ou de document que la composition fait naître est le refus `chaine-cassee`, jamais une chute (règle 1).
- `emploi-non-lie`, porté par (a), vaut pour un emploi de dataset sans porteur ; (b) l'étend à une règle dont le livre est exclu.

**Rapport.** `tombes` donne les ids et leur chaîne, ainsi que les tables et propriétés tombées. Il reste hors du `Catalogue`, et le Compendium le montre (#5081).

**Greffes sans provenance** (sonde E). Exclure VDM fait tomber 70 sorts du LDB (sonde D). Le ticket correspondant est proposé au § 8.4.

**Coût d'un retrait de livres** : de 256 à 1 766 ms (sonde C3).

---

## 5. La couture du catalogue de projet (recalée sur #5300)

### L'unique porteur : `JeuOuvert`

```ts
// src/hote/partie.ts
export interface JeuOuvert {
  readonly tailleDuGroupe: number;
  readonly formatDuContenu: string | null;
  readonly composition: Composition;
}
```

### Qui compose, et quand

- `ouvrirAuGroupe(entrees, jeu, …)` (`src/hote/partie.ts:122`) appelle `composerLeJeu(jeu.composition, entrees.regles)`, mémoïsé par l'identité de la bibliothèque, l'identité de `jeu.composition` et l'empreinte des `regles` (ronde 4, point 3) : aucun objet n'est fabriqué avant le cache.
- Elle passe le catalogue à `creerPartie` par `EntreesDeLaPartie.catalogue`. C'est la tranche de #5081 : aujourd'hui, `proprietaireDuJeu.ts:97` lit encore `catalogueDuProcessus()`.
- Un refus lève l'erreur de catégorie `validation`, qui nomme les refus (`valider`, l.32).
- `src/hote/partie.ts` est dans la zone `hote` : c'est bien l'hôte qui compose, comme le veut le plan § 5.1.

### D'où viennent les règles

- `entrees.regles` est le choix de règles de **cette** partie. Pour une partie neuve, il vient de `jeu.composition.regles`, par `entreesDuJeu(graine, JEU.composition.regles)` (l.61). Pour une reprise, il vient de `SaveGame.rules`, par `rouvrirLaSauvegarde` (l.138), comme le veut #5081 : « l'hôte compose avec `SaveGame.rules` ».
- `jeu.composition` porte tout le reste, à commencer par les modifications.
- La sauvegarde lit les règles dans le catalogue de la partie : `snapshotSave(etat: EtatDeJeu & CatalogueDeLaPartie, savedAt)` écrit `etat.catalogue.composition.regles` ; son paramètre `rules` disparaît (ronde 4, point 4). Il n'y a plus de constante `REGLES` à côté.

### Les projets

**Le gabarit** (`scripts/ops/projet.mjs`, `partieDuProjet`) :

```ts
const JEU: JeuOuvert = { tailleDuGroupe: 4, formatDuContenu: null, composition: { regles: {} } };
export const ouvrir = (graine: number) => ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles), JEU, sansPersistance);
export const sauver = (o: PartieAuGroupe, date: string) => snapshotSave(o.partie.etat(), date);
export const recharger = (save: SaveGame) => rouvrirLaSauvegarde(save, JEU, sansPersistance);
```

`scripts/ops/projet.test.mjs` prouve que le projet engendré compose, sauve et recharge. Cela solde le courrier de #5233.

**Malepierre** (`projets/malepierre/partie.ts:7`) :

```ts
const JEU: JeuOuvert = { tailleDuGroupe: 15, formatDuContenu: null, composition: { regles: { 'creation-5e': true } } };
```

**Le roguelite** (`projets/roguelite/src/noyau/partie.ts`) :

- `const JEU_DU_ROGUELITE: JeuOuvert = { tailleDuGroupe: TAILLE_DU_GROUPE, formatDuContenu: null, composition: COMPOSITION_DU_ROGUELITE }`. Il remplace `REGLES_DU_ROGUELITE` (l.43) et le littéral de `ouvrirEcoutee` (l.68), dont les `regles` ne viennent plus de `ruleOverrides()`.
- Toutes les parties jetables reçoivent le même `JEU_DU_ROGUELITE` et ses `regles`, donc la même clé et le même catalogue mémoïsé.
- Les fonctions du jeu (forge, hospice, dotations, expéditions) reçoivent `cat` en dernier paramètre. `demarrer()` (`main.ts:124-128`) l'obtient par `composerLeJeu(JEU_DU_ROGUELITE.composition, JEU_DU_ROGUELITE.composition.regles)`, qui rend la même valeur. Sur un refus, la page affiche les refus et n'ouvre rien.
- `catalogue.ts`, qui génère `CATALOGUE.md`, `balayage.ts:149`, `equilibrage.ts:172` et `recette/partie-fixe.ts:22` passent au même `JEU_DU_ROGUELITE`.

### Le reste

- Le catalogue ne vit ni dans `Etat` (`etat.ts:38-50`, sauvé entier, `sauvegarde.ts:9-17`) ni dans une `SaveGame`.
- **Règles globales.** Tant que du code non migré lit `ruleOverrides()`, le roguelite pose le global depuis `JEU_DU_ROGUELITE.composition.regles`. #5081 supprime ce global.
- **`COUCHES`** :
  - la ligne `hote` reçoit `data` et `schemas` (`couches.mjs:105`) ;
  - le mur `ZONES_SANS_REEXPORTATION` (l.32) et son oracle sont posés par #5081 (ronde 3, point 3) ;
  - `OUVERTURES_DES_PROJETS` ne change pas, et aucune ouverture de projet n'est ajoutée.

---

## 6. Les lots

### L2 : composition par règles et modifications, et son premier client (une PR, après #5081)

**Fichiers.**

| Côté | Fichiers |
|---|---|
| Schéma | § 4.1, plus `gen-espaces.mts` et les lecteurs de `Catalogue.composition` |
| Hôte | `src/hote/partie.ts` : `JeuOuvert.composition`, `ouvrirAuGroupe` qui compose par le cache à clé composée ; `src/hote/catalogue.ts` s'il n'est pas déjà posé par #5081 |
| Appelants de `JeuOuvert` (13 littéraux, 11 fichiers, ronde 4 point 2) | `projets/jeu-de-role/contenu.ts:16`, `hotes/godot/pont/entree-vide.ts:5`, `src/scenes/fixtures/contenuDuCommun.ts:34`, `hotes/texte/compagnies.hors-store.test.ts:38`, `projets/roguelite/src/noyau/partie.ts:68`, `scripts/test/banc-rencontre-auto.ts:43`, `src/noyau/banc.testkit.ts:97` (`JEU_DE_TEST`), `src/noyau/contenu-du-projet.hors-store.test.ts:30`, `src/noyau/taille-du-groupe.hors-store.test.ts:34,72,99` ; malepierre et le gabarit à la ligne « Autres projets ». Transmettent sans changement : `pont.ts:1313,1318,1334,1430,1949`, `partieTexte.ts:107`, `serveur.ts:92`, `partieDeTest.ts:31-33` |
| Sauvegarde (ronde 4 point 4) | `persistance/save.ts:72` : `snapshotSave(etat, savedAt)` et `donneesDeSave(etat)` ; `coop.ts:32` ; `save.testkit.ts:15` ; `pont.ts:1174` (après #5081) ; les 3ᵉ arguments de `entree-dans-une-scene-construite:75`, `consequences:44,74,100,118` ; `echoppe:151` et `save.hors-store:51,251` réécrits sous composition ; les suites qui sauvent un `EtatDeJeu` nu reçoivent `{ ...etat, catalogue }` |
| Roguelite | `noyau/partie.ts` (`COMPOSITION_DU_ROGUELITE`, `JEU_DU_ROGUELITE`), `main.ts` (`demarrer`), `nomDEspece(id, cat)` et ses trois lecteurs d'interface, `ESPECES_RECRUTEES`, `catalogue.test.ts` étendu, `catalogue.ts`, `balayage.ts:149`, `equilibrage.ts:172`, `recette/partie-fixe.ts:22` |
| Règles du projet | `.claude/rules/roguelite.md` réécrite : composition dans `JEU_DU_ROGUELITE`, offres dans `valeurs.ts` jusqu'à #5218, emplois reliés par la composition (L-emplois), `cat` en paramètre |
| Autres projets | Le gabarit `scripts/ops/projet.mjs` et `projet.test.mjs`, `projets/malepierre/partie.ts` |

**Témoins rouge puis vert.**

- Une modification s'applique champ par champ et garde sa provenance (livre de test).
- **F4** : une entrée modifiée d'un livre de test perd ses `variants`.
- Refus nommés : `modification-orpheline`, `modification-invalide`, `regle-inconnue`.
- Retirer `ecriture` de `skills.art.specs` est refusé, avec la chaîne `art(ecriture)` (scénario de la sonde H).
- Banc de typage : une clé de règle inconnue, ou une modification de l'`id`, ne compile pas.
- La fiche affiche `Nain des collines` sous une modification de test.
- Le projet engendré compose, sauve et recharge.
- `catalogue.test.ts` nomme une offre plantée qui n'existe pas.
- Deux `ouvrirEcoutee` successifs rendent le même catalogue (`toBe`) ; d'autres `regles` en rendent un autre.
- La sauvegarde d'une partie ouverte sous `{ regles: { X: v } }` porte `rules.X === v`, sans argument.

**Mutations.**

| Mutation | Témoin qui rougit |
|---|---|
| Revalider le document modifié sans ses lecteurs | Le test `art(ecriture)` |
| Garder `variants` sur l'entrée modifiée | F4 |
| `nomDEspece` lit l'ancienne table | Le test de la fiche |
| `snapshotSave` lit une constante au lieu de `etat.catalogue.composition.regles` | La sauvegarde sous règles de composition |
| La clé du cache redevient l'objet étalé | Le témoin `toBe` de deux `ouvrirEcoutee` |

**Images de recette.** Elles restent identiques.

### L3 : équipement sous `cat` (après #5075 et #5078 ; `voie()` après #5079)

**Fichiers.**

- Prédicat extrait de `parryPenalty` et exporté par la porte du noyau.
- `boutiques.ts:67-68` : l'offre `['dague']`.
- `munitionsDesArmes(parFamille, cat)` (`equipement.ts:87-95`).
- `valeurs.ts:419-421` et `boutiques.ts:77-80` deviennent des fonctions de `cat`, avec leurs lecteurs (`boutiques.ts:150,237,282`, `expedition.ts:133`).
- `voie(…, cat)` et `voieDe(…, cat)` (`valeurs.ts:156,193-197`).

**Témoins.**

- `parryPenalty`, depuis LDB 62 l.150.
- Une arme Défensive à une main hors du groupe Parade va en main secondaire ; une arme à deux mains n'y va pas.
- Le témoin d'égalité nomme `griffes-de-poing` et `poing-de-fer`.
- Une arbalète sans `carreau` dans le catalogue n'a pas de munition.

**Mutations.**

| Mutation | Effet |
|---|---|
| Retirer `hands === 1` | La hallebarde et l'épée bâtarde vont en main secondaire |
| Remettre la capture au chargement | Le témoin `carreau` rougit |
| Retirer la dague | `forge.test.ts` rougit |

**Images de recette.** Elles restent identiques.

### L-offres : offres en donnée de projet (après #5218, chaque forme après son ticket)

Les offres passent au livre du projet. La part provisoire de `catalogue.test.ts` disparaît. `valeurs.ts` ne garde plus que A et C ; S suit ses formes, et E suit L-emplois.

### L-emplois : le roguelite relie ses emplois (après le mécanisme de (a))

- **Emplois du noyau**, déclarés par L4 du plan (ticket (a)) : le talent qui porte le dieu (`'beni'`) et le talent qui ouvre une voie (`Voie.talent`).
- **Emplois du projet**, déclarés par ses propres règles : la prière de soin en route (règle d'expédition, `expedition.ts:183,191`) et le groupe des remèdes (règle de boutique, `boutiques.ts:80`). La mécanique ne descend pas au noyau.
- La composition du roguelite relie les quatre à ses ids ; la part E de `valeurs.ts` disparaît alors. `MAIN_SECONDAIRE` n'y est pas : c'est L3.

### L4 de ce design : preuve « ne lit pas la base globale » (après #5068)

C'est une preuve structurelle, par `COUCHES`, qui ferme `data` au noyau. Il ne reste qu'à remplacer la façade du roguelite (`careerLabelFor`, `levelsForCareer`, `findCreatureById`, `refLabel`).

### Le reste de #5235 : livres, éléments, cascade, rapport (hors #5232)

Contenu du § 4.2 et des rondes 3 et 4, point 1. Témoins rouges : N, P, la sonde `actions.json` et `fleche-elfique`. Son corps reçoit le texte de la ronde 4, point 7.

---

## 7. Risques

- **R1.** Le coût à froid de L2 est assumé, mais pas mesuré dans un navigateur. Il se mesure dans la PR, sans test chronométré.
- **R2.** Les libellés du noyau passeront à « Humain » quand les familles migreront. Aucun écran actuel ne les affiche.
- **R3.** Les règles sont livrées deux fois (au global et dans `cat`) jusqu'à #5081, mais depuis une seule source.
- **R4.** Une ancienne `Etat` en `localStorage` peut garder un id disparu. Ce risque est inchangé, et relève de #5199.
- **R5.** Un export de valeur depuis `hote` échappe au mur de réexportation. Le type de `composerLeJeu` le ferme, et la surface de `hote` relève de #5081.
- **R6.** `JeuOuvert` gagne un champ requis : 13 littéraux dans 11 fichiers migrent dans L2, mesurés à `dce49bce61` (ronde 4, point 2) ; les transmetteurs compilent sans changement. Un appelant neuf arrivé d'ici L2 est nommé par le typecheck.

---

## 8. Ce qui reste bloqué, et par quoi

À coller au ticket. Lu à `dce49bce61`, le 2026-11-30.

### 8.1 Blocages prouvés (ticket ouvert, sonde positive)

**L2 : composition par règles et modifications.** Bloqué par **#5081**, lui-même bloqué par **#5079**.

```
$ git show origin/main:src/hote/catalogue.ts
fatal: path 'src/hote/catalogue.ts' does not exist in 'origin/main'
$ git show origin/main:scripts/guards/lib/couches.mjs | sed -n '40p;105p'
const DROITS_D_HOTE = Object.freeze({ importe: Object.freeze(['noyau', 'scenes', ...FEUILLES]), portes: Object.freeze({ noyau: SURFACES_DU_NOYAU }), survit: true });
  hote: DROITS_D_HOTE,
$ git show origin/main:src/noyau/proprietaireDuJeu.ts | sed -n 97p
  let etat = preparerLaPublication({ ...etatInitial, ...patchDeLEquipement(etatInitial), ...actions, catalogue: catalogueDuProcessus() });
$ gh api repos/MyEdO/game/issues/5081 -q .body | sed -n 3p
**Bloqué par** : #5069 (Catalogue en valeur, socle), #5070 (Catalogue en valeur, grammaire), #5079 (Catalogue en valeur, codex et désignations).
$ for n in 5081 5079; do gh api repos/MyEdO/game/issues/$n -q .state; done
open
open
```

**L3 : équipement sous `cat`.** Bloqué par **#5075** et **#5078**, et par **#5079** pour `voie()`.

```
$ git show origin/main:src/engine/qualities/dispatch.ts | sed -n '67p;74p'
  const familyQualities = w.noFamilyQualities ? [] : (findWeaponGroupById(groupeDeLArme(w))?.qualities ?? []);
    const data = findQualityById(q.id);
$ git grep -n "export function ammoFamily\b" origin/main -- src/engine/items.ts
origin/main:src/engine/items.ts:1915:export function ammoFamily(subType?: string): string {
$ git show origin/main:src/engine/combat.ts | sed -n 998p
export function parryPenalty(defender: Combatant, weapon: Weapon | undefined, base: number): number {
$ git grep -n "export const nomDeTalent" origin/main -- projets/roguelite
origin/main:projets/roguelite/src/noyau/carriere.ts:202:export const nomDeTalent = (ref: { id: string; spec?: string }): string => refLabel('talents', ref);
$ for n in 5075 5078 5079; do gh api repos/MyEdO/game/issues/$n -q .state; done
open
open
open
```

**DoD point 2, part « offres » (L-offres).** Bloqué par **#5218**, puis par forme : **#3884** (profils) et **#5064** (bâtiments, chambre).

```
$ gh api repos/MyEdO/game/issues/5218 -q .body | grep -n "Bloqué par"
21:- Bloqué par #5069, #5068.
$ for n in 5218 3884 5064; do gh api repos/MyEdO/game/issues/$n -q .state; done
open
open
open
```

**DoD point 3, « ne lit pas la base globale » (L4 de ce design).** Bloqué par **#5068**, qui déclare #5069 à #5081.

```
$ git show origin/main:scripts/guards/lib/couches.mjs | sed -n '99,100p'
  noyau: {
    importe: ['engine', 'data', 'schemas', ...FEUILLES],
$ gh api repos/MyEdO/game/issues/5068 -q .state
open
```

### 8.2 Blocage nommé, ticket à ouvrir par l'orchestrateur

**DoD point 2, part « emplois » (L-emplois).** Bloqué par **L4 du plan, la table des emplois**, ticket à ouvrir (§ 8.4-a), seul propriétaire du mécanisme d'emploi et du refus `emploi-non-lie`. (a) est bloqué par #5068 ; (e), L3 du plan (§ 8.4-e), vient après (a) (§ 8.5). Preuves, les emplois nommés en dur :

```
$ git grep -nE "'beni'|PRIERE_DE_SOIN =|GROUPE_DES_REMEDES =|talent: 'magie-des-arcanes' \| 'invocation'" origin/main -- projets/roguelite/src/jeu/valeurs.ts
… :113 (Voie.talent, noyau), :191 (dieuDe, 'beni', noyau), :208 (PRIERE_DE_SOIN, projet), :386 (GROUPE_DES_REMEDES, projet)
$ gh api repos/MyEdO/game/issues/5068 -q .body | sed -n 4p
**Débloque** : L3 du plan (`Id<T>` fermé à la composition) ; #4933 […] et #5007 […], pour leur ouverture `data`.
$ git show origin/main:docs/plans/2026-11-25-composition-d-un-jeu.md | sed -n 151p | cut -c1-120
| L4 | Les ids en dur deviennent ops ou `Flow` (P1), et le reste passe par des emplois (P2). Par familles, dans l'ordre que donne L0. | L3 | …
```

### 8.3 Choix de séquence (pas des blocages)

- **Le reste de #5235** (livres, éléments, cascade, rapport, refus, invariants G1, G11), ouvert. Son premier consommateur de production est le choix des livres du jeu de rôle (§ 8.4-b). Le roguelite n'en a pas besoin : c'est un choix de séquence, pas un blocage de #5232.
- **`EPREUVES` et `CAMP`.** Leur réécriture en scène suit la forme du noyau (plan, l.152 : « hors de ce plan »). Aucun ticket ne la porte (recherches de la ronde 3). C'est un choix de séquence, avec un ticket proposé (§ 8.4-d).
- **Plus un blocage : #5070 D1.** La sonde H montre que retirer `ecriture` de `skills.art.specs` rend 14 fautes ; #5070 est fermé.

### 8.4 Tickets ouverts le 2026-11-30

(a) #5371, (b) #5372, (c) #5373, (d) #5374, (e) #5375. Leurs corps, ci-dessous, sont ceux qui ont été posés, les renvois par lettre remplacés par les numéros.

**(a) L4 du plan : la table des emplois**

> **Titre** : Composition, L4 du plan : la table des emplois — une règle nomme un rôle, la composition le relie
>
> Lot L4 du plan `docs/plans/2026-11-25-composition-d-un-jeu.md` (l.151, P2 l.108-110), qui n'avait pas de ticket. Seul propriétaire du mécanisme d'emploi et du refus `emploi-non-lie`.
> **Attendu** : la règle qui a besoin d'une entrée déclare un emploi typé (rôle) — règle du noyau, ou règle d'un projet ; le livre de base de l'édition lie les emplois du noyau par défaut ; une composition relie un emploi par sa valeur ; un emploi non lié d'une règle retenue est refusé, nommé `emploi-non-lie` (P4). Premiers emplois du noyau, issus de `projets/roguelite/src/jeu/valeurs.ts` : le talent qui porte le dieu (`'beni'`, l.191) et le talent qui ouvre une voie (`Voie.talent`, l.113) ; puis les ids en dur de `src/engine` et `src/noyau`, par familles.
> **DoD** : une composition « système seul » avec un livre de test joue un combat par le noyau ; une règle de projet déclare un emploi et une composition de test le relie ; typecheck complet vert sans littéral d'id dans `src/engine` et `src/noyau`.
> **Bloqué par** : #5068 (bascule). **Débloque** : (e), L3 du plan (la fermeture d'`Id<T>` vient après la conversion des littéraux, § 8.5) ; #5232 (L-emplois : le roguelite déclare `PRIERE_DE_SOIN` et `GROUPE_DES_REMEDES` par ses règles d'expédition et de boutique, et relie ses quatre emplois), #5235 (sites d'emploi de la purge), le ticket (b). Partie de #4919.

**(b) Le jeu de rôle offre le choix des livres de sa partie**

> **Titre** : Composition : le jeu de rôle offre le choix des livres de sa partie
>
> Premier consommateur de production du reste de #5235 (livres, éléments, cascade, rapport, refus). Verbatim du 2026-11-24 (#4919) : « un dev sera à faire pour décider le contenu qu'on met a disposition ».
> **Attendu** : à la création d'une partie, le jeu de rôle offre le choix des livres retenus et montre le rapport de ce qui tombe ; il étend `emploi-non-lie` (ticket (a)) au choix des livres : une règle dont le livre est exclu se relie par sa valeur dans `regles` (AA 3, EDOC 5, LDB 40, système seul 60) ; la sauvegarde porte les livres choisis et la reprise recompose avec eux.
> **DoD** : une partie ouverte sous « LDB seul » joue, sauve et recharge sous le même choix ; un choix qui laisse une règle retenue sans valeur est refusé et nommé à l'écran ; recette du jeu de rôle verte.
> **Bloqué par** : #5235, le ticket (a). Partie de #4919.

**(c) Une greffe porte la provenance de son livre**

> **Titre** : Données : une greffe d'un livre sur l'entrée d'un autre porte sa propre `source`
>
> Mesuré par le design de #5232 (sondes D et E) : des ajouts d'un livre posés sur l'entrée d'un autre, sans provenance propre, font tomber toute l'entrée quand le livre de la greffe est exclu (exclure VDM fait tomber 70 sorts du LDB).
> **Attendu** : chaque greffe porte la `source` de son livre, au grain de la propriété : `domains.tables.arcaneMark`, `careers.especesALaPlaceDe`, `careers.gatedByRule`, `grantGroups`, la qualité `magique` des sorts ; la grammaire rend optionnelle une propriété qui porte sa propre `source`.
> **DoD** : sous « tous sauf VDM », 0 sort du LDB tombé ; sous « tous sauf AA », 0 espèce du LDB tombée ; aucune prose retranscrite (règle 5).
> **Prérequis partagé avec** #5235 (règle M3 de grammaire). **Débloque** : le ticket (b). Partie de #4919.

**(d) Le roguelite : épreuves et camp réécrits en scène**

> **Titre** : Roguelite : les salles à jet (`EPREUVES`) et le camp (`CAMP`) réécrits en scène du noyau
>
> Plan de composition, § 7 : `EPREUVES`, `ACTIONS_A_JET` et `CAMP` (`projets/roguelite/src/jeu/valeurs.ts:266-353`) doublent `usable.actions`, le `Flow` `test` et les effets `startCombat` et `giveMoney` du schéma de scène.
> **Attendu** : chaque salle à jet et le camp sont une scène du noyau, avec au plus une extension du vocabulaire (qui tente l'action) ; `valeurs.ts` perd ces exports ; rien n'est retranscrit (règle 5).
> **DoD** : `npm run roguelite:recette` passe avec des images identiques ; la suite du roguelite est réécrite depuis les scènes ; typecheck complet vert.
> **Prérequis partagé avec** #5051 (camp avant le boss). **Débloque** : #5232 (DoD point 2, part S). Partie de #4947.

**(e) L3 du plan : `Id<T>` se ferme à la composition**

> **Titre** : Composition, L3 du plan : `Id<T>` se ferme à la composition — un id littéral dans une règle ne compile plus
>
> Lot L3 du plan `docs/plans/2026-11-25-composition-d-un-jeu.md` (l.150, P5 l.123-125), qui n'avait pas de ticket. Le corps de #5068 le **débloque** (l.4) sans le porter ; le plan l.498 : « `Id<T>` ne change pas ici. Il reste à L3. »
> **Attendu** : `Id<T>` (`src/data/schemas/grammaire/ref.ts:51`) cesse d'être l'union globale de la base générée ; une règle de `src/engine` ou de `src/noyau` n'obtient un id que de la donnée composée (le `Catalogue` passé) ou d'un emploi (P5).
> **DoD** (plan l.150) : un id littéral dans une règle de `src/engine` ou de `src/noyau` ne compile pas, prouvé par un banc de typage ; typecheck complet vert, sortie entière lue.
> **Ordre** : (e) vient après (a). P5 donne à une règle un id « de la donnée composée ou d'un emploi » : les emplois doivent exister, et le stock de littéraux être converti, avant que la fermeture ne rende un littéral incompilable. Le plan (l.150-151) est amendé en ce sens (§ 8.5).
> **Bloqué par** : #5068 (bascule : `data` fermé au moteur et au noyau, qui libère `Id<T>` de la base globale) ; le ticket (a) (L4 du plan : emplois et littéraux convertis). Partie de #4919.

### 8.5 Ronde 5, arbitrages de l'orchestrateur

- **Ordre de L3 et L4 inversé.** Le juge (ronde 4, défaut 2) montre que (a) et (e) dépendaient l'une de l'autre : P5 (l.123-125) veut que l'id d'une règle vienne de la donnée composée ou d'un emploi, et les emplois naissent dans (a). Tranché : (a) porte seul le mécanisme d'emploi et `emploi-non-lie`, convertit les littéraux (ops, `Flow`, emplois) et vient d'abord ; (e) ferme ensuite `Id<T>` et rend la conversion structurelle. Le plan l.150-151 s'amende : L4 « Après L2 du plan et #5068 », L3 « Après L4 ». La l.152 (L5) s'amende aussi : « Après L2 ; #5075 et #5078 (famille d'armes) ; L-emplois après L4 ». Évaluation d'ingénierie révisable, aucun verbatim de l'utilisateur ne fixe cet ordre.
- **Témoin `actions.json` corrigé.** Exclure le livre de l'hôte ne l'exerce pas (0 lien `hote` entre deux livres) ; le témoin exclut l'élément hôte (`elements.actions.exclus`).
- **L2 du plan sans ticket, voulu** (plan l.162, « L2 se fond dans L1 ») : la partie tient son catalogue (#5069, fermé), les règles en sauvegarde et en coop (DoD de #5081), les livres en sauvegarde (b). L'absorption des registres narratifs et des champs locaux des ports n'a pas de porteur nommé dans #5068, #5072 ou #5081 : signalée au ticket #4919, hors de #5232.
