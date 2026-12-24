/**
 * Invocation de créatures en combat (champ `SpellSpec.summon`) — Nécromancie (« Réanimation »,
 * « Relever les morts »), Ulric (« Hurlement du loup »), Démonologie (« Manifestation de Démon
 * mineur »), Chaos (« Déchirer l'Aethyr »)…
 *
 * La créature est tirée du bestiaire (`spawnEnemy`), placée sur une case libre près du lanceur,
 * insérée dans l'initiative (juste après le lanceur) et marquée `Combatant.summon`. Elle combat
 * dans le camp du lanceur (`allyOfCaster`, par défaut) — donc CONTRÔLÉE comme un membre du groupe
 * si le lanceur est un héros (`kind: 'heros'`), ou pilotée par l'IA s'il est un ennemi — ou bien
 * HOSTILE (`allyOfCaster: false` — démons « pas sous votre contrôle »). Elle se dissipe au
 * franchissement de Round une fois sa durée écoulée, ou si le lanceur tombe (`despawnIfCasterDown`,
 * minions morts-vivants liés au sorcier).
 */
import type { Combatant, PorteeDInvocation } from '../engine/types';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { PorteurDeFiche } from '../engine/statblock';
import type { BattleState } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { Cloture } from './pendings';
import { pointDeCase, type Pt, tileKey } from './monde/path';
import { Scene } from './monde/scene';
import { corpsEnPlace, occupied, placesEnCercles, tientDebout } from './monde/combatGeometry';
import { footprintN, footprintTiles, rayonDuCorps } from './monde/footprint';
import { ecrireActeur, inBattleId } from './monde/combatants';
import { membreParId } from './compagnies';
import { surfaceTientLaMain } from './modalArbiter';
import { detientLAutoriteDuJeu } from './netOwnership';
import { buildEncounter, idDeLEnnemi } from './monde/encounterAuthoring';
import { registreAvecLesFiches } from './monde/sceneNpc';
import { sceneZonesToBattle } from './monde/zones';
import { idDeLEtapeEnValidation } from './cascade';
import { cloturer, gesteOuvert, MAIN_RENDUE, sequenceEnAttente } from './combatEffects';
import { sortirDeLOrdre } from './combatFlow';
import { journaliser } from './combatLog';
import { removeEntities } from './combatPlacement';
import { sceneDuGroupe } from './magieDuLieu';
import { spawnEnemy, traitsDeLIndividu } from './monde/spawn';
import { grantTrait } from '../engine/grantedTraits';
import { resolveFormula, SERVITEUR_DIVIN, type Formula, type GameOp } from '../engine/ops';
import { culteDe, serviteurDe } from '../engine/magic';
import { ciblePsy } from '../engine/psych/ciblage';
import { entreeEnPresence, sourceDuLot, type Applique } from '../engine/faits';
import { indiceSurLeProfil, slBonus } from '../engine/formule';
import { isOutOfAction, sortirDeLaRencontre } from '../engine/conditions';
import { RNG } from '../engine/dice';
import { battleRng } from './battleRng';
import { chebyshev, distanceEntre, porteeEnCases } from '../engine/grid';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { mirrorPools } from '../engine/advantagePool';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { entreeDeConsequencePerdue, entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Descripteur d'invocation = la charge utile de l'op `summon` du Flow (donnée éditable du sort) ;
 *  le discriminant `op` est superflu pour cette fonction dédiée → l'op complète s'assigne quand même. */
export type Summon = Omit<Extract<GameOp, { op: 'summon' }>, 'op'>;
/** Ce qu'`applySummon` invoque : l'op `summon` (réf. du bestiaire), ou la fiche d'un défunt qui se
 *  reconstitue (`ScheduledRespawn`, #1882). */
export type Invocation = Summon | (Omit<Summon, 'creature'> & { porteur: PorteurDeFiche });

/** Cases d'ancrage LIBRES autour de `center`, en anneaux croissants (≤8), sur l'ÉTAGE de `center` (z-aware, #802) : chaque
 *  case de l'empreinte de `pose` (`footprintN`, LDB 15 l.12) y tient debout (`tientDebout` : marchable, joignable à pied
 *  depuis `center`), parmi les cases `dans` (clés `x,y,z`) quand elles sont données, hors de toute empreinte en bataille et
 *  des empreintes déjà rendues. Au déplacement libre, `placesEnCercles`. Un lanceur posé sur un chemin de ronde `z>0` invoque sur SON étage, jamais au sol en contrebas. */
export function freeTilesNear(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, center: Pt, n: number, pose: Parameters<typeof footprintN>[0], cat: Catalogue, dans?: ReadonlySet<string>): Pt[] {
  if (scene.deplacement === 'libre') {
    const corps = corpsEnPlace(scene, battle.combatants, () => true, cat);
    return placesEnCercles(scene, center, Array.from({ length: n }, () => rayonDuCorps(pose, sceneMetresPerTile(scene), cat)), corps, cat);
  }
  const blocked = occupied(scene, battle, '__summon-placement__', cat); // un id ⇒ toutes les empreintes bloquent
  const z = center.z ?? 0;
  const cote = footprintN(pose, cat);
  const debout = tientDebout(scene, center, blocked, cat);
  const out: Pt[] = [];
  for (let r = 1; r <= 8 && out.length < n; r++)
    for (let dy = -r; dy <= r && out.length < n; dy++)
      for (let dx = -r; dx <= r && out.length < n; dx++) {
        const x = center.x + dx, y = center.y + dy;
        if (chebyshev({ x, y }, center) !== r) continue; // seulement l'anneau de rayon r
        const cases = footprintTiles({ x, y }, cote);
        if (!cases.every((t) => debout(t.x, t.y) && (!dans || dans.has(`${t.x},${t.y},${z}`)))) continue;
        for (const t of cases) blocked.add(tileKey(t.x, t.y, z));
        out.push(pointDeCase(x, y, z));
      }
  return out;
}

/** Le point où tenir debout, à l'étage de `centre` et à pied depuis lui, dont la distance approche le plus `metres` : celui
 *  que `auSort` tire parmi les ex æquo, le plus loin où la scène s'arrête avant. LDB 40 l.76, l.87 */
function pointADistance(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, centre: Pt, metres: number, auSort: (n: number) => number, cat: Catalogue): Pt {
  const echelle = echelleDe(scene), voulue = porteeEnCases(metres, echelle), z = centre.z ?? 0;
  const debout = tientDebout(scene, centre, occupied(scene, battle, '__summon-placement__', cat), cat);
  let retenus: Pt[] = [];
  let ecart = Infinity;
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      const e = Math.abs(distanceEntre(echelle, centre, { x, y }) - voulue);
      if (e > ecart || !debout(x, y)) continue;
      if (e < ecart) { ecart = e; retenus = []; }
      retenus.push(pointDeCase(x, y, z));
    }
  }
  return retenus.length ? retenus[auSort(retenus.length)] : centre;
}

function insertAfter(order: string[], afterId: string | undefined, id: string): void {
  const i = afterId === undefined ? -1 : order.indexOf(afterId);
  if (i >= 0) order.splice(i + 1, 0, id);
  else order.push(id); // sans place nommée dans l'ordre → le combattant agit en fin de Round
}

/** Inscrit `c` en bataille : parmi les combattants, dans l'ordre du Round courant ET dans l'ordre canonique d'où repart
 *  chaque Round (`baseOrder`, `advanceTurn`), juste après `apresId` (en fin d'ordre sans lui), puis dans la réserve
 *  d'Avantage de son camp (AA 11 l.11-13). Mute la bataille. L'invocation et l'outillage de recette l'appellent. */
export function inscrireEnBataille(battle: BattleState, c: Combatant, apresId?: string): void {
  // `baseOrder` peut être LE MÊME tableau que `order` en début de combat : dédoublé, sinon les deux insertions
  // frapperaient le même tableau et l'id y serait DEUX fois (doublon dans l'initiative → clés React en double).
  if (!battle.baseOrder || battle.baseOrder === battle.order) battle.baseOrder = [...battle.order];
  battle.combatants.push(c);
  insertAfter(battle.baseOrder, apresId, c.id);
  insertAfter(battle.order, apresId, c.id);
  if (battle.advantagePools) mirrorPools(battle.advantagePools, [c]);
}

export interface SummonOpts extends PorteeDInvocation {
  rng: RNG;
}

/** Le nom de ce que `op` invoque. */
const nomDeLInvoque = ({ creature: { id } }: Summon, cat: Catalogue) =>
  (id === SERVITEUR_DIVIN ? t('codex.op.invocation.serviteur') : refLabel('creatures', { id }, undefined, cat));

/** La source que nomme l'invocation d'`opts` : son sort, ou le libellé de ce qui l'appelle. */
const sourceDeLInvocation = (opts: PorteeDInvocation) =>
  sourceDuLot({ ...(opts.spellId ? { source: { kind: 'sort', id: opts.spellId } } : {}), ...(opts.label ? { label: opts.label } : {}) });

/**
 * Les créatures de `summon`, chacune sur sa case de `scene` autour de `centre`, ou à sa distance (`aDistance`), hors de
 * `presents`, d'ids `idDe(rang)` et inscrites au Round `round` ; à défaut, l'entrée qui dit pourquoi personne ne vient.
 */
function convoquer(cat: Catalogue, caster: Combatant, summon: Invocation, opts: SummonOpts, { scene, centre: ici, presents, round, idDe }: {
  scene: Scene; centre: Pt; presents: Pick<BattleState, 'combatants' | 'zones'>; round: number; idDe: (rang: number) => string;
}): Combatant[] | EntreeDuJournal {
  const rng = opts.rng;
  const creature = 'porteur' in summon ? undefined
    : summon.creature.id === SERVITEUR_DIVIN ? serviteurDe(opts.divinite ?? culteDe(caster, cat), cat) : summon.creature.id;
  const porteur: PorteurDeFiche | undefined = 'porteur' in summon ? summon.porteur : creature === undefined ? undefined : { ref: creature };
  if (!porteur) return entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque: t('codex.op.invocation.serviteur') });
  const invoque = creature === undefined ? nomDe(caster) : refLabel('creatures', { id: creature }, undefined, cat);
  const tirer = (f: Formula): number => resolveFormula(f, caster, rng, undefined, undefined, undefined, undefined, undefined, undefined, cat);
  const count = Math.max(0, tirer(summon.count) + slBonus(opts, summon.countPerSL));
  if (count === 0) return entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque });
  const hostile = summon.allyOfCaster === false;
  // Camp : allié = même `kind` que le lanceur (contrôlé/IA selon son camp) ; hostile = camp opposé.
  const kind: Combatant['kind'] = hostile ? (caster.kind === 'heros' ? 'ennemi' : 'heros') : caster.kind;
  const invoquer = (i: number): Combatant => {
    const id = idDe(i);
    const c = spawnEnemy(porteur, id, undefined, undefined, cat);
    c.kind = kind;
    if (summon.size) c.size = summon.size;
    for (const t of traitsDeLIndividu(summon.addTraits ?? [], { id, indice: indiceSurLeProfil(c, cat) }, { dejaPortes: c.traits })) grantTrait(c, t, undefined, cat);
    if (summon.envers) c.psychState = [...(c.psychState ?? []), { type: summon.envers.id, cible: ciblePsy.individu(caster.id), active: true }];
    return c;
  };
  const premier = invoquer(0);
  const centre = summon.aDistance === undefined ? ici
    : pointADistance(scene, presents, ici, tirer(summon.aDistance), (sides) => tirer({ dice: { n: 1, sides } }) - 1, cat);
  const places = freeTilesNear(scene, presents, centre, count, premier, cat).map((pos, i) => {
    const c = i === 0 ? premier : invoquer(i);
    c.pos = pos;
    c.summon = {
      byId: caster.id,
      ...(opts.label ? { label: opts.label } : {}),
      ...(opts.rounds != null ? { expiresAtRound: round + opts.rounds } : {}),
      ...(summon.despawnIfCasterDown ? { despawnIfSummonerDown: true } : {}),
      ...(opts.spellId ? { spellId: opts.spellId } : {}),
    };
    return c;
  });
  return places.length ? places : entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) });
}

/** L'entrée en rencontre de chacun des `venus`, sous le sort de `opts` qui les invoque. */
function entreesDesVenus(venus: readonly Combatant[], raison: 'reconstitution' | 'invocation', opts: PorteeDInvocation): EntreeDuJournal[] {
  const source = sourceDeLInvocation(opts);
  return venus.map((c) => entreeEnPresence(c, raison, source));
}

/**
 * Invoque la/les créature(s) de `summon` (`convoquer`) : mute la bataille (combattants et ordre) et rend l'entrée en
 * rencontre de chacune. Un héros hors de la rencontre voit venir la créature hostile une fois le geste en cours résolu
 * (`ouvrirLInvocation`), un héros engagé sans place pour elle garde l'appel sur lui ; toute autre n'est pas posée, et
 * l'entrée le dit. LDB 40 l.76, l.87
 */
export function applySummon(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts): EntreeDuJournal[] {
  const { battle, catalogue: cat } = get();
  if ('porteur' in summon || summon.allyOfCaster !== false || caster.kind !== 'heros') return rejoindreLaRencontre(get, set, caster, summon, opts);
  const { rng: _rng, ...portees } = opts;
  const appel: Appel = { op: summon, opts: portees };
  if (!estEnRencontre(battle, caster.id)) {
    const tenue = idDeLEtapeEnValidation() !== null || sequenceEnAttente(get()) || gesteOuvert(get());
    cloturer(get, set, tenue ? MAIN_RENDUE : undefined, [{ verbe: 'ouvrirLInvocation', casterId: caster.id, ...appel }]);
    return [];
  }
  const lignes = rejoindreLaRencontre(get, set, caster, summon, opts);
  if (!sansPlace(lignes)) return lignes;
  caster.appelsEnAttente = avecLAppel(caster, { ...appel, sansPlace: garanti(get().scene, caster.id, 'scène de la rencontre').id });
  return [...lignes, entreeDeLAttente(caster.id, appel, cat)];
}

/** Les créatures de `summon` posées dans la rencontre où se tient `caster`, l'entrée de chacune, ou pourquoi personne n'y vient. */
function rejoindreLaRencontre(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !caster.pos) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationHorsRencontre' })];
  const base = battle.combatants.length;
  const venus = convoquer(cat, caster, summon, opts, {
    scene, centre: caster.pos, presents: battle, round: battle.round, idDe: (i) => `summon-${caster.id}-${battle.round}-${base + i}-${i}`,
  });
  if (!Array.isArray(venus)) return [venus];
  for (const c of venus) inscrireEnBataille(battle, c, caster.id);
  set({ battle: { ...battle } });
  return entreesDesVenus(venus, 'porteur' in summon ? 'reconstitution' : 'invocation', opts);
}

/** `id` tient-il une place dans la rencontre `battle`, encore disputée ? */
const estEnRencontre = (battle: BattleState | null, id: string): boolean => !!battle && !battle.over && !!inBattleId(battle, id)?.pos;

type Appel = NonNullable<Combatant['appelsEnAttente']>[number];

/** L'invocation dit-elle dans `lignes` que ses créatures n'ont trouvé aucune place ? */
const sansPlace = (lignes: readonly EntreeDuJournal[]): boolean => lignes.some((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'invocationSansCase');

const avecLAppel = (h: Combatant, appel: Appel): Appel[] => [...(h.appelsEnAttente ?? []), appel];

/** L'entrée de l'appel `appel` que `casterId` garde sur lui jusqu'à la prochaine scène. */
const entreeDeLAttente = (casterId: string, { op, opts }: Appel, cat: Catalogue): EntreeDuJournal => ({
  sorte: 'differe', echeance: 'prochaineScene', nom: nomDeLInvoque(op, cat), source: sourceDeLInvocation(opts),
  fait: { genre: 'presence', cible: casterId, camp: 'hostile', raison: 'invocation', valeur: 1 },
});

/** La clôture `ouvrirLInvocation` : l'appel que `casterId` vient de subir se joue, ou reste sur lui (`jouerLAppel`). */
export function ouvrirLInvocation(get: Get, set: SetFn, { casterId, op, opts }: Extract<Cloture, { verbe: 'ouvrirLInvocation' }>, rng: RNG): void {
  jouerLAppel(get, set, casterId, { op, opts }, rng, false);
}

/** Joue l'appel `appel` de `casterId` : il rejoint la rencontre où il se bat, sinon ouvre son combat dans la scène où le
 *  groupe se tient avec lui ; sans l'une ni l'autre, ou sans place pour la créature, l'appel reste sur lui
 *  (`appelsEnAttente`), ce que le journal dit une fois (`dejaDit`). Il ne se perd qu'avec lui, mort ou sorti de la
 *  partie. LDB 40 l.76, l.87 */
function jouerLAppel(get: Get, set: SetFn, casterId: string, appel: Appel, rng: RNG, dejaDit: boolean): void {
  const s = get();
  const { op, opts } = appel;
  const caster = membreParId(s, casterId);
  const dire = (lignes: EntreeDuJournal[]) => journaliser(get, set, lignes, 'information', { actorId: casterId });
  if (!caster || caster.dead) return dire([entreeDeConsequencePerdue({ libelle: nomDeLInvoque(op, s.catalogue) }, 'cible')]);
  const enScene = !s.battle && sceneDuGroupe(s) && s.party.some((h) => h.id === casterId);
  const lignes = estEnRencontre(s.battle, casterId) ? rejoindreLaRencontre(get, set, caster, op, { ...opts, rng })
    : enScene ? ouvrirLeCombatDesInvoques(get, set, caster, op, { ...opts, rng }) : [];
  if (lignes.length && !sansPlace(lignes)) return dire(lignes);
  const garde: Appel = lignes.length ? { op, opts, sansPlace: garanti(s.scene, casterId, 'scène de l’appel').id } : appel;
  set(ecrireActeur(get(), casterId, (h) => ({ ...h, appelsEnAttente: avecLAppel(h, garde) })));
  dire([...(appel.sansPlace === undefined ? lignes : []), ...(dejaDit ? [] : [entreeDeLAttente(casterId, appel, s.catalogue)])]);
}

/** Joue les appels qu'attendent les héros du groupe dès qu'il se tient dans une scène et que rien ne tient la main, à la fin de
 *  chaque appel de la partie (`partie.ts`), sauf ceux que cette scène a déjà laissés sans place. LDB 40 l.76, l.87 */
export function jouerLesAppelsEnAttente(get: Get, set: SetFn): void {
  const s = get();
  const scene = sceneDuGroupe(s);
  const jouable = (a: Appel): boolean => a.sansPlace !== scene?.id;
  const appeles = s.party.filter((h) => h.appelsEnAttente?.some(jouable));
  if (!appeles.length || !scene || !detientLAutoriteDuJeu(s) || s.battle || sequenceEnAttente(s) || surfaceTientLaMain(s)) return;
  set(ecrireActeur(s, appeles.map((h) => h.id), ({ appelsEnAttente = [], ...h }) => {
    const restent = appelsEnAttente.filter((a) => !jouable(a));
    return { ...h, ...(restent.length ? { appelsEnAttente: restent } : {}) };
  }));
  for (const h of appeles) for (const appel of h.appelsEnAttente!.filter(jouable)) jouerLAppel(get, set, h.id, appel, battleRng(), true);
}

/** Ouvre, dans la scène du groupe, le combat des créatures hostiles que `summon` appelle autour de lui : leur rencontre
 *  entre dans la scène avec leurs fiches (`fichesDesPnj`), se lance (`lancerLeCombat`), puis en sort : les invoqués
 *  vivent dans la seule bataille, comme ceux qu'on y appelle. LDB 40 l.76, l.87 */
function ouvrirLeCombatDesInvoques(get: Get, set: SetFn, caster: Combatant, summon: Summon, opts: SummonOpts): EntreeDuJournal[] {
  const { catalogue: cat, partyPos } = get();
  const scene = garanti(sceneDuGroupe(get()), caster.id, 'scène du groupe');
  const rencontre = `invocation-${caster.id}`;
  const venus = convoquer(cat, caster, summon, opts, {
    scene, centre: partyPos, presents: { combatants: [{ ...caster, pos: partyPos }], zones: sceneZonesToBattle(scene.effectZones, scene.dimensions) },
    round: 1, idDe: (i) => idDeLEnnemi(rencontre, i),
  });
  if (!Array.isArray(venus)) return [venus];
  const { entities, encounter } = buildEncounter({
    id: rencontre,
    enemies: venus.map((c) => ({ creature: { id: garanti(c.creatureId, c.id, 'profil de l’invoqué') }, pos: garanti(c.pos, c.id, 'case de l’invoqué'), z: c.pos?.z })),
  });
  set({
    scene: { ...scene, entities: [...scene.entities, ...entities], encounters: [...scene.encounters, encounter] },
    fichesDesPnj: registreAvecLesFiches(get().fichesDesPnj, scene.id, venus),
  });
  get().lancerLeCombat(rencontre);
  removeEntities(get, set, venus.map((c) => c.id));
  set((s) => (s.scene ? { scene: { ...s.scene, encounters: s.scene.encounters.filter((e) => e.id !== rencontre) } } : {}));
  return entreesDesVenus(venus, 'invocation', opts);
}

/**
 * Dissipe les invocations expirées au franchissement de Round : durée écoulée (`round` a dépassé
 * `expiresAtRound`) OU lanceur hors de combat (`despawnIfSummonerDown`). Chacune sort de la rencontre
 * (`sortirDeLaRencontre`, raison `finDInvocation`), puis quitte la bataille (combattants, et ordre par `sortirDeLOrdre`) ;
 * rend leurs faits. LDB 46 l.93 ; LDB 47 l.29 ; LDB 50 l.43, l.94, l.106 ; LDB 43 l.234
 */
export function purgeExpiredSummons(get: Get, set: SetFn, battle: BattleState, round: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const gone = battle.combatants.filter((c) => {
    if (!c.summon) return false;
    if (c.summon.expiresAtRound != null && round >= c.summon.expiresAtRound) return true;
    if (c.summon.despawnIfSummonerDown) {
      const s = inBattleId(battle, c.summon!.byId);
      if (!s || isOutOfAction(s, cat)) return true;
    }
    return false;
  });
  if (!gone.length) return [];
  const a: Applique = [];
  for (const c of gone) sortirDeLaRencontre(c, 'finDInvocation', null, a, cat);
  const goneIds = new Set(gone.map((c) => c.id));
  battle.combatants = battle.combatants.filter((c) => !goneIds.has(c.id));
  sortirDeLOrdre(get, set, battle, goneIds);
  return a;
}
