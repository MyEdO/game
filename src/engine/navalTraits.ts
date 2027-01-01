/**
 * EFFETS des **Traits & Améliorations** de navire (MDG 54-58) — couche PURE. Distinction RAW (MDG 54 l.82) :
 * les **Traits** sont intégrés à la construction (fixes, `ship.traits` du type), les **Améliorations**
 * s'ajoutent/retirent plus tard (par INSTANCE, `Combatant.upgrades`). L'appelant (state) concatène les deux ;
 * ce module ne lit que des **réfs par id** (`NavalTraitRef` = `{ id, value?, modele? }`, JAMAIS un libellé) — l'Indice
 * d'un Trait `ranked` vit dans `value`, jamais parsé d'une chaîne au runtime.
 *
 * EFFET = `GameOp[]`, langue UNIQUE (pas de champ ad hoc) : l'effet mécanisé vit dans le `passive` des
 * entrées de `src/data/naval-traits.json` (éditable au Codex via le `GameOpEditor` EXISTANT) — `ap` pour
 * Blindage, `moveMod` pour Lissage, `skillDRBonus` pour Peu maniable : le MÊME vocabulaire que les passifs de
 * trait/mutation. Seul le PORTEUR diffère (réf de coque vs `TraitInstance` du Combattant) → un collecteur
 * naval `navalPassiveOps` (calqué sur `passiveMods` : UN aplatissement + filtres minces), aucun système
 * parallèle. Restent en CHAMP DE DOMAINE les sous-systèmes navire hors vocabulaire combattant : `ram` (Bélier,
 * géométrie de collision) et `structure` (la Structure installée, couvert du pont). Ce module ne fait qu'EXPOSER ces effets
 * là où une brique EXISTANTE les consomme (spawn → PA de coque ; manœuvre → M/DR ; collision → Bélier ; tir → Structure de pont).
 *
 * Anti-double-compte : les colonnes E/B des navires NOMMÉS de `vehicles.json` sont DÉJÀ finales (elles
 * intègrent Renforcé/Solide) → ces Traits-là n'ont PAS de `passive` (desc seule). Man et « Peu maniable » sont
 * en revanche des colonnes DISTINCTES → Peu maniable porte bien son `skillDRBonus` (Voile/Ramer).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { sauveDe, type CoupASauver } from './traits/dispatch';
import type { Id } from '../data/schemas/grammaire/ref';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { ActiveEffect, Combatant, CoverClass, DeckCoverClass, Difficulty, ModLine, NavalTraitRef, VehicleData } from './types';
import { traitsPrives } from './critiquesAuRegistre';
import { valeurSansActeur } from './formule';
import { easeDifficulty } from './tests';
import { effetsAgissants, passifsRecus } from './suspension';
import { couvertDepuisDifficulte, couvertLePlusProtecteur } from './cover';

/** Indice (niveau) du Trait naval `id` dans une liste de réfs : `value` de la réf (défaut 1 si présent sans
 *  Indice explicite), absent → 0. PUR. Source UNIQUE de lecture de l'Indice (jamais un parsing de libellé). */
export function navalTraitLevel(traits: NavalTraitRef[] | undefined, id: string): number {
  const ref = (traits ?? []).find((t) => t.id === id);
  return ref ? ref.value ?? 1 : 0;
}

/** Les Améliorations d'un véhicule de fiche `fiche` : celles de sa conception (`vehicles.json › upgrades`), sauf celles que
 *  `posees` remplace, puis `posees`. EW 04 l.13-30 ; EW 20 l.23-38 */
export function ameliorationsPosees(fiche: Pick<VehicleData, 'upgrades'> | undefined, posees: readonly NavalTraitRef[] | undefined = [], cat: Catalogue = catalogueDuProcessus()): NavalTraitRef[] {
  if (!fiche?.upgrades) return [...posees];
  const ids = new Set(posees.map(({ id }) => id));
  const otees = new Set(posees.flatMap(({ id }) => entreeDe('navalTraits', id, cat)?.remplace ?? []));
  return [...fiche.upgrades.filter(({ id }) => !otees.has(id) && !ids.has(id)), ...posees];
}

/** La fiche du véhicule `vehicleId` sous ses Traits et Améliorations `traits` : ses pièces, ses bords, ses stations, l'Endurance et les Blessures de sa
 *  coque, les Traits qu'elle reçoit et sa marche. Une station que son armement ôté laisse sans pièce se ferme tant qu'une autre place
 *  libre reste à son bord ; une trappe, quand aucun bord ne s'ouvre plus par elle. PUR. EW 16 l.13-15 ; EW 20 l.11, l.23-72 */
export function ficheEquipee(vehicleId: string | undefined, traits: readonly NavalTraitRef[], cat: Catalogue = catalogueDuProcessus()): VehicleData | undefined {
  const fiche = entreeDe('vehicles', vehicleId, cat);
  const ameliorations = fiche ? [...new Set(traits.map(({ id }) => id))].flatMap((id) => entreeDe('navalTraits', id, cat) ?? []) : [];
  if (!fiche || !ameliorations.some((a) => a.armement || a.remplaceLArmement || a.bords || a.passive)) return fiche;
  const ops = ameliorations.flatMap((a) => a.passive ?? []);
  const desarmees = new Set(ameliorations.flatMap((a) => a.remplaceLArmement ?? []));
  const postes = [
    ...(fiche.postes ?? []).filter((p) => !p.station || !desarmees.has(p.station.id)),
    ...ameliorations.flatMap((a) => (a.armement ?? []).map((piece) => ({ ...piece, count: 1 }))),
  ];
  const bords = fiche.bords?.map((b) => ameliorations.flatMap((a) => a.bords ?? []).filter(({ id }) => id === b.id).pop() ?? b);
  const trappes = new Set(bords?.flatMap((b) => b.trappe?.id ?? []));
  let stations = fiche.stations?.filter((s) => trappes.has(s.station.id) || !fiche.bords?.some((b) => b.trappe?.id === s.station.id));
  for (const vide of [...desarmees].filter((id) => !postes.some((p) => p.station?.id === id))) {
    const bord = stations?.find((s) => s.station.id === vide)?.bord?.id;
    if (stations?.some((s) => s.station.id !== vide && s.bord?.id === bord && !s.unParRound && s.count === undefined)) stations = stations.filter((s) => s.station.id !== vide);
  }
  const somme = (valeur: (op: OpPassive) => unknown): number => ops.reduce((n, op) => { const v = valeur(op); return typeof v === 'number' ? n + v : n; }, 0);
  const { hull, marche } = fiche, { num, den } = navalMoveMult([...traits], cat);
  const recus = ops.flatMap((op) => (op.op === 'grantTrait' && 'id' in op.trait ? [{ id: op.trait.id as Id<'trait'>, ...(typeof op.trait.value === 'number' ? { value: op.trait.value } : {}) }] : []));
  return {
    ...fiche, bords, stations, postes: postes.length ? postes : undefined,
    marche: marche && { ...marche, avant: (marche.avant * num) / den, arriere: (marche.arriere * num) / den },
    hull: hull && {
      ...hull,
      char: {
        endurance: hull.char.endurance + somme((op) => op.op === 'charMod' && op.characteristic === 'endurance' && op.mod),
        B: hull.char.B + somme((op) => op.op === 'attrMod' && op.attr === 'wounds' && op.mod),
      },
      ...(recus.length ? { traits: [...(hull.traits ?? []), ...recus] } : {}),
    },
  };
}

/** La fiche de la coque `hull` sous ses Traits et ses Améliorations (`ficheEquipee`). PUR. */
export const ficheDeLaCoque = (hull: CoqueEquipee | undefined, cat: Catalogue = catalogueDuProcessus()): VehicleData | undefined =>
  (hull && ficheEquipee(hull.creatureId, hullNavalTraits(hull, cat), cat));

/** La fiche du véhicule possédé `p` sous ses Améliorations (`ficheEquipee`). PUR. EW 20 */
export const fichePossedee = ({ vehicleId, upgrades }: { vehicleId: string; upgrades?: NavalTraitRef[] }, cat: Catalogue = catalogueDuProcessus()): VehicleData | undefined =>
  ficheDeLaCoque({ creatureId: vehicleId, upgrades }, cat);

/**
 * FOYER UNIQUE de la concaténation « Traits du TYPE puis Améliorations de l'INSTANCE » que
 * MDG 54 l.82, MDG 55 l.63 distingue (« intégrés à la construction » vs « ajoutées plus tard »). L'ORDRE est porteur :
 * `navalTraitLevel` rend la PREMIÈRE réf trouvée, donc le Trait du type prime sur une Amélioration
 * de même id. Les deux porteurs du repo se réduisent au même couple (id de véhicule, améliorations)
 * et n'ont chacun qu'un ADAPTATEUR ci-dessous — aucun site ne réécrit ce spread. PUR.
 */
export function navalTraitsDe(
  vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, criticals: readonly string[] | undefined, cat: Catalogue = catalogueDuProcessus(),
): NavalTraitRef[] {
  const fiche = entreeDe('vehicles', vehicleId, cat);
  const portes = [...(fiche?.ship?.traits ?? []), ...ameliorationsPosees(fiche, upgrades, cat)];
  if (!portes.length) return portes;
  const prives = traitsPrives(criticals, cat);
  return portes.filter(({ id }) => !prives.has(id));
}

/** Contenance de la cale d'un navire, ses Traits et Améliorations compris ; 0 sans profil naval. MDG 54 l.71-76 ; SWC 03 l.1146. PUR. */
export function contenanceDuNavire(vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const pct = navalTraitsDe(vehicleId, upgrades, undefined, cat).reduce((somme, t) => somme + (entreeDe('navalTraits', t.id, cat)?.capacityPct ?? 0), 0);
  return Math.round((entreeDe('vehicles', vehicleId, cat)?.ship?.capacity ?? 0) * (1 + pct / 100));
}

/** Ce que les Traits et Améliorations `traits` d'une coque ajoutent à sa réparation. */
const reparationsAlourdies = (traits: readonly NavalTraitRef[], cat: Catalogue) => traits.flatMap(({ id }) => entreeDe('navalTraits', id, cat)?.reparation ?? []);

/** Le facteur du prix et des pièces d'une réparation de coque sous `traits`. MDG 56 l.99 ; MSRC 39 l.37. PUR. */
export const facteurDeReparation = (traits: readonly NavalTraitRef[], cat: Catalogue): number =>
  1 + reparationsAlourdies(traits, cat).reduce((somme, { surcoutPct }) => somme + surcoutPct, 0) / 100;

/** La Difficulté `base` d'un Test qui répare une coque sous `traits`. MSRC 39 l.37. PUR. */
export const difficulteDeReparation = (base: Difficulty, traits: readonly NavalTraitRef[], cat: Catalogue): Difficulty =>
  easeDifficulty(base, -reparationsAlourdies(traits, cat).reduce((somme, { crans = 0 }) => somme + crans, 0));

/** L'Amélioration de la coque `hull` qui multiplie les Dégâts d'un coup à l'emplacement `lieu`, et par combien. MSRC 39 l.137. PUR. */
export function fragiliteDuLieu(hull: CoqueEquipee, lieu: string | undefined, cat: Catalogue): { amelioration: string; facteur: number } | undefined {
  if (lieu === undefined) return undefined;
  return hullNavalTraits(hull, cat).flatMap(({ id }) => {
    const fragile = entreeDe('navalTraits', id, cat)?.fragile;
    return fragile?.localisation.id === lieu ? [{ amelioration: id, facteur: fragile.facteur }] : [];
  })[0];
}

/** Ce qui dit l'équipement d'une coque en jeu. */
type CoqueEquipee = Pick<Combatant, 'creatureId' | 'upgrades' | 'critEntriesSuffered'>;

/** Réfs navales EFFECTIVES d'une COQUE en jeu (`Combatant` : combat, manœuvre, Critiques, spawn). PUR. */
export function hullNavalTraits(hull: CoqueEquipee, cat: Catalogue = catalogueDuProcessus()): NavalTraitRef[] {
  return navalTraitsDe(hull.creatureId, hull.upgrades, hull.critEntriesSuffered, cat);
}

/** Réfs navales EFFECTIVES du NAVIRE DE CAMPAGNE persisté (`CampaignVessel` : voyage, port, carte).
 *  Typé STRUCTURELLEMENT — ce module PUR ne connaît pas l'état de l'hôte. PUR. */
export function vesselNavalTraits(vessel: { vehicleId: string; upgrades?: NavalTraitRef[]; criticals?: readonly string[] } | null | undefined, cat: Catalogue = catalogueDuProcessus()): NavalTraitRef[] {
  return vessel ? navalTraitsDe(vessel.vehicleId, vessel.upgrades, vessel.criticals, cat) : [];
}

/** Une coque possède-t-elle ce Trait/Amélioration naval ? (présence de l'id, tout Indice ≥ 1). PUR. */
export function shipHasNavalTrait(traits: NavalTraitRef[] | undefined, id: string): boolean {
  return (traits ?? []).some((t) => t.id === id);
}

/** Ce qui porte des passifs navals : une liste de réfs, ou une coque en jeu, ses Traits, ses Améliorations, ses effets actifs et ce qu'il reçoit (`passifsRecus`). */
type PorteurNaval = NavalTraitRef[] | Pick<Combatant, 'creatureId' | 'upgrades' | 'activeEffects' | 'passifsProjetes'> | undefined;

/** Les DR qu'un effet pose à une Compétence en tout Test (`ActiveEffect.drBonus`), dits en ops passives. MDG 50 l.37-39 */
const drPosesDeCoque = (e: Pick<ActiveEffect, 'drBonus'>): OpPassive[] =>
  (e.drBonus ?? []).flatMap((b) => ('skill' in b && b.skill && !b.domaine && !b.milieux && !b.contexte && !b.surReussite ? [{ op: 'skillDRBonus' as const, skill: { ...b.skill }, bonus: b.bonus }] : []));

/** Ce qu'un coup à l'Équipage de la coque `hull` peut toucher à la place d'un marin, du premier de ses Traits navals qui le dit. MDG 68 l.20 ;
 *  MSRC 29 l.27 */
export const cargaisonExposeeDe = (hull: CoqueEquipee, cat: Catalogue): EntreeDuDataset<'navalTraits'>['cargaisonExposee'] =>
  hullNavalTraits(hull, cat).flatMap(({ id }) => entreeDe('navalTraits', id, cat)?.cargaisonExposee ?? [])[0];

/** COLLECTEUR UNIQUE des `GameOp` PASSIFS d'un porteur naval, chaque op répété ×Indice pour un Trait `ranked` (« Renforcé 2 » → bloc `passive` ×2). PUR.
 *  Même FORME que `passiveMods` (un aplatissement → filtres minces) ; vocabulaire `GameOp` PARTAGÉ avec les
 *  passifs de trait/mutation — seul le porteur (réf de coque vs `TraitInstance`) diffère. Les helpers
 *  ci-dessous projettent l'op qui les concerne ; aucun ne ré-itère le catalogue. */
export function navalPassiveOps(porteur: PorteurNaval, cat: Catalogue = catalogueDuProcessus()): OpPassive[] {
  if (porteur && !Array.isArray(porteur)) return [...navalPassiveOps(hullNavalTraits(porteur, cat), cat), ...effetsAgissants(porteur).flatMap((e) => [...(e.passive ?? []), ...drPosesDeCoque(e)]), ...passifsRecus(porteur).map(({ op }) => op)];
  const traits = porteur;
  const out: OpPassive[] = [];
  for (const ref of traits ?? []) {
    const e = entreeDe('navalTraits', ref.id, cat);
    if (!e?.passive?.length) continue;
    const level = e.ranked ? ref.value ?? 1 : 1;
    for (let i = 0; i < level; i++) out.push(...e.passive);
    if (ref.endommagee && e.allure) out.push({ op: 'moveScale', num: e.allure.avarie.vitessePct, den: 100 }); // MSRC 39 l.35
  }
  return out;
}

/** Les sauvegardes que les Traits navals de la coque `hull` lui offrent contre `coup`, une par Trait. SKC 23 l.33 */
export const sauvegardesDeCoque = (hull: Combatant, coup: CoupASauver, cat: Catalogue): { id: string; sauvegarde: NonNullable<EntreeDuDataset<'navalTraits'>['sauvegarde']> }[] =>
  [...new Set(hullNavalTraits(hull, cat).map(({ id }) => id))].flatMap((id) => {
    const sauvegarde = entreeDe('navalTraits', id, cat)?.sauvegarde;
    return sauvegarde && sauveDe(sauvegarde, coup) ? [{ id, sauvegarde }] : [];
  });

/** PA de coque conférés par l'Amélioration **Blindage** — op `ap` sur la Coque (MÊME op que l'armure naturelle
 *  d'une mutation ; MDG 56 l.41/43), sans ceux qui rouillent quand la coque est `salie`. Posés sur `armour.corps`,
 *  mitigés par les dégâts navals. PUR. */
export function hullArmourBonus(traits: NavalTraitRef[] | undefined, salie = false, cat: Catalogue = catalogueDuProcessus()): number {
  const tiennent = salie ? traits?.filter(({ id }) => !entreeDe('navalTraits', id, cat)?.rouille) : traits;
  return navalPassiveOps(tiennent, cat).reduce(
    (n, op) => (op.op === 'ap' && (op.localisation === 'corps' || op.localisation == null) ? n + valeurSansActeur(op.amount, cat) : n),
    0,
  );
}

/** Bonus de Mouvement conféré par l'Amélioration **Lissage** — op `moveMod` (MÊME op qu'une mutation ;
 *  MDG 56 l.97 : M +1). Ajouté au M de base dans la manœuvre. PUR. */
export function navalMoveMod(traits: PorteurNaval, cat: Catalogue = catalogueDuProcessus()): number {
  return navalPassiveOps(traits, cat).reduce((n, op) => (op.op === 'moveMod' ? n + op.mod : n), 0);
}

/** Les points de Mouvement que les Améliorations de `coque` lui donnent dans le sens du courant. MSRC 39 l.73. PUR. */
export const navalMVersLAval = (coque: CoqueEquipee, cat: Catalogue): number =>
  hullNavalTraits(coque, cat).reduce((m, { id }) => m + (entreeDe('navalTraits', id, cat)?.mVersLAval ?? 0), 0);

/** Facteur MULTIPLICATIF du Mouvement — op `moveScale` (MÊME op que la séquelle/sort ; MSRC 39 l.27 :
 *  **Coque de course** « une rapidité équivalente à deux fois sa vitesse de Mouvement normale » → 2/1). Produit
 *  de tous les `moveScale` collectés (défaut neutre 1/1). Appliqué APRÈS les `moveMod` (ordre canonique
 *  d'`effectiveMovement`, `src/engine/encumbrance.ts`) là où le M de manœuvre se calcule (`shipManeuverParams`). PUR. */
export function navalMoveMult(traits: PorteurNaval, cat: Catalogue = catalogueDuProcessus()): { num: number; den: number } {
  let num = 1, den = 1;
  for (const op of navalPassiveOps(traits, cat)) if (op.op === 'moveScale') { num *= op.num; den *= op.den; }
  return { num, den };
}

/** L'Amélioration de la coque `hull` dont l'allure exige un Test, tant qu'elle n'est pas abîmée. MSRC 39 l.35. PUR. */
export function allureExigeanteDe(hull: CoqueEquipee, cat: Catalogue) {
  return hullNavalTraits(hull, cat).flatMap(({ id, endommagee }) => {
    const trait = endommagee ? undefined : entreeDe('navalTraits', id, cat);
    return trait?.allure ? [{ trait, allure: trait.allure }] : [];
  })[0];
}

/** Bonus de DR (négatif = malus) à un Test de Compétence `skillId` conféré par le Trait **Peu maniable** & co —
 *  op `skillDRBonus` (MÊME op qu'un Trait de personnage ; MDG 55 l.67 : −1 DR/niveau aux Tests de
 *  Voile/Ramer). Lu par la manœuvre comme `extraDR` du Test de Navigation. Ne matche QUE les ops portant un
 *  `skill` (une op `crewTestType`-only, #221, n'a pas de `skill` → exclue naturellement). PUR. */
export function navalSkillTestDR(traits: PorteurNaval, skillId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return navalPassiveOps(traits, cat).reduce(
    (n, op) => (op.op === 'skillDRBonus' && op.skill?.id === skillId ? n + valeurSansActeur(op.bonus, cat) : n),
    0,
  );
}

/** Bonus de DR (négatif = malus) des passifs `ops` d'un navire à un TYPE de Test d'équipage `testTypeId`
 *  (`crew-test-types.json`, #221) : l'op `skillDRBonus` à `crewTestType`, ce type ou `tous`. PUR. */
export function drDuTypeDeTest(ops: readonly OpPassive[], testTypeId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return ops.reduce(
    (n, op) => (op.op === 'skillDRBonus' && 'crewTestType' in op && op.crewTestType && (op.crewTestType === 'tous' || op.crewTestType.id === testTypeId) ? n + valeurSansActeur(op.bonus, cat) : n),
    0,
  );
}

/** Le même bonus (`drDuTypeDeTest`) des Traits et Améliorations d'une coque, agnostique de la compétence : une Poursuite se
 *  court à la Voile OU aux avirons. PUR. */
export function navalTestTypeDR(traits: PorteurNaval, testTypeId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return drDuTypeDeTest(navalPassiveOps(traits, cat), testTypeId, cat);
}

/** Bonus de collision du **Bélier** (MDG 56 l.29 ; valeurs en donnée) : `ic` ajouté à l'Indice de Collision
 *  quand le porteur éperonne de sa proue, `ap` = PA frontaux. Champ de DOMAINE `ram` (sous-système collision,
 *  hors vocabulaire combattant) injecté dans `resolveCollision` par l'appelant. PUR — premier porteur trouvé
 *  (un navire ne porte qu'un Bélier). */
export function belierRam(traits: NavalTraitRef[] | undefined, cat: Catalogue = catalogueDuProcessus()): { ic: number; ap: number } {
  for (const ref of traits ?? []) {
    const ram = entreeDe('navalTraits', ref.id, cat)?.ram;
    if (ram) return { ic: ram.ic, ap: ram.ap };
  }
  return { ic: 0, ap: 0 };
}

/** Modificateurs NOMMÉS (points de %) sur la cible du Test de Navigation POUR DIRIGER le bateau, une ligne
 *  par Trait/Amélioration porteur (MSRC 39 l.65 : Bouteur +20 ; l.135 : Gréement de course −10), libellée par
 *  le trait. Champ de DOMAINE `navTestMod` (le +20/−10 vise le Test lui-même, hors vocabulaire combattant
 *  `skillDRBonus`). PUR. */
export function navalNavTestModLines(traits: NavalTraitRef[] | undefined, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return (traits ?? []).flatMap((ref) => {
    const trait = entreeDe('navalTraits', ref.id, cat);
    return trait?.navTestMod ? [{ label: trait.label, value: trait.navTestMod, famille: 'circonstance' as const, ref: { category: 'navalTraits', id: ref.id } }] : [];
  });
}

/** Le Test que le barreur de la coque `coque` ajoute à chaque Test de Navigation pour diriger, et le Trait ou l'Amélioration
 *  qui l'exige ; `undefined` sans lui. PUR. MSRC 39 l.57 */
export function testDeBarreDe(coque: CoqueEquipee, cat: Catalogue = catalogueDuProcessus()) {
  const trait = hullNavalTraits(coque, cat).flatMap(({ id }) => entreeDe('navalTraits', id, cat) ?? []).find((t) => t.testDeBarre);
  return trait?.testDeBarre && { trait, test: trait.testDeBarre };
}

/** COUVERT de pont conféré par les Traits/Améliorations d'une coque : la Pénalité de Couvert de la Structure que
 *  chacun installe (`structure`, barème `couvertDepuisDifficulte`), la plus protectrice ; `none` sans elle. `bord` : celles qui
 *  n'abritent que ce bord d'un véhicule (`bordCouvert`), au lieu de tout le pont. EW 20 l.54, l.58 ;
 *  MDG 56 l.170 ; MSRC 39 l.83 ; MSRC 39 l.107 ; AA 76 l.15. PUR. */
export function navalDeckCover(traits: NavalTraitRef[] | undefined, cat: Catalogue = catalogueDuProcessus(), bord?: string): CoverClass {
  let best: CoverClass = 'none';
  for (const ref of traits ?? []) {
    const amelioration = entreeDe('navalTraits', ref.id, cat);
    const penalite = amelioration?.bordCouvert === bord ? entreeDe('structures', amelioration?.structure?.id, cat)?.couvertPenalty : undefined;
    if (penalite) best = couvertLePlusProtecteur(best, couvertDepuisDifficulte(penalite));
  }
  return best;
}

/** Couvert de qui se tient sur le pont de la coque `hull` : le plus protecteur entre celui du poste qu'il sert (gun-port
 *  authoré, `poste`), celui des Améliorations de la coque (`navalDeckCover`), un Sabord (`ouvreLeMot`) ne couvrant que qui se tient `auSabord`, et la Pénalité de Couvert propre à son
 *  type (`hull.couvertPenalty`). AA 76 l.15 ; AA 76 l.28-30 ; MDG 56 l.168 ; MSRC 39 l.83 ; MSRC 39 l.107. PUR. */
export function couvertDuPoste(hull: Combatant, poste: { cover?: DeckCoverClass } = {}, cat: Catalogue = catalogueDuProcessus(), auSabord = true): CoverClass {
  const coque = entreeDe('vehicles', hull.creatureId, cat)?.hull?.couvertPenalty;
  const traits = hullNavalTraits(hull, cat).filter(({ id }) => auSabord || !entreeDe('navalTraits', id, cat)?.ouvreLeMot);
  const sources: CoverClass[] = [poste.cover ?? 'none', navalDeckCover(traits, cat), coque ? couvertDepuisDifficulte(coque) : 'none'];
  return sources.reduce(couvertLePlusProtecteur);
}
