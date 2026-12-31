/** Les coups critiques des essais. */
import { idsDeTest } from './engine/idsDeTest.testkit';
import { beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './noyau/banc.testkit';
import { applyAttackResult } from './noyau/combat/toucheDuCoup';
import { avanceEtapeCascade, naitreDOffice, type ChoisitCle, draineEtapes } from './noyau/cascade.testkit';
import { createHero } from './engine/character';
import { causeDuCoupCritique, localisationRelanceeDe } from './engine/combat';
import { coupAuJet, coupAApplique } from './engine/toucheResolue';
import { type CastResult } from './engine/magic';
import { bus, EVT } from './noyau/bus';
import { recomputeLoadout } from './engine/items/armesDuPorteur';
import { testScene } from './scenes/scene.testkit';
import { spawnEnemy } from './noyau/monde/spawn';
import { type Combatant, type ItemInstance, type Weapon } from './engine/types';
import { LOCALISATIONS_DE_COUP } from './engine/types';
import { blessuresDeBase } from './engine/combattantDeTest.testkit';
import { texteRedige } from './hote/journal.testkit';
import { faitsDe } from './engine/faits';
import { drFixe } from './engine/tests.testkit';
import { PASSE } from './noyau/laissezPasser.testkit';
import { sourceDeLaGraine } from './noyau/rollSeam';
import { poserLesBlessures } from './engine/characteristics';
import { poserLInventaire } from './engine/items/pose';
import { rederivePassiveAttack } from './engine/attaqueSansOpposition';

export let banc: Banc;

/** Le compte des Blessures critiques d'un coup, joué par le noyau : LDB 18 l.17, l.44, l.53 ; AA 45 l.15. */

export const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

export interface Coup { seed?: number; roll?: number; double?: boolean; current?: number; important?: boolean; chanceux?: boolean; pa?: number; endurance?: number; pieces?: ItemInstance[]; de?: number; tenu?: boolean; choisir?: ChoisitCle; martyr?: boolean; demoniaque?: number; arme?: Weapon; retenu?: boolean; vehicule?: string; grapple?: boolean; coque?: number; frappeBlessante?: boolean }

/** Un coup (de double, sauf `double: false`) sur la cible, par la couture du jeu (`rederivePassiveAttack` → `applyAttackResult`),
 *  la cascade drainée au dé `de`, sauf la nouvelle Localisation, que tire la graine `seed`, semée une fois l'Initiative départagée, et au choix `choisir`. `tenu` = un siège MJ tient la cible. `pieces` = l'armure portée par la cible, à la place de sa PA plate.
 *  `martyr` = l'autre ennemi la garde (LDB 43 l.107) ; `demoniaque` = l'Indice de sa sauvegarde (LDB 85 l.98).
 *  `arme` = l'arme du coup ; `retenu` = Retenir ses coups (LDB 18 l.30 ; AA 45 l.37) ; `vehicule` = la cible est ce véhicule, tel que le jeu le fait naître ; `grapple` = une Empoignade (LDB 14 l.157).
 *  `coque` = les Blessures restantes du véhicule ; `frappeBlessante` = l'attaquant a Frappe blessante (LDB 10).
 *  Rend `res`, la touche appliquée qu'émet l'animation du coup, et `lieu`, sa nouvelle Localisation. */
export function coup({ seed = 1199730150, roll = 44, double = true, current = 2, important = true, chanceux = false, pa = 0, endurance, pieces = [], de = 1, tenu = false, choisir, martyr = false, demoniaque, arme = epee, retenu = false, vehicule, grapple = false, coque, frappeBlessante = false }: Coup = {}) {
  banc.getState().ensemencerLeTirage(7);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: tenu ? 'hote' : 'local', mySeat: 0, gmSeat: tenu ? 1 : undefined } });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  naitreDOffice(banc.getState);
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().ensemencerLeTirage(seed);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  if (frappeBlessante) H.talents = [...(H.talents ?? []), { talentId: 'frappe-blessante', times: 1 }];
  const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
  if (vehicule) b.combatants[b.combatants.indexOf(ennemis[0])] = ennemis[0] = spawnEnemy({ vehicule }, ennemis[0].id, ennemis[0].pos!, sourceDeLaGraine);
  const [cible, pretre] = ennemis;
  if (coque != null) poserLesBlessures(cible, { ...cible.wounds, current: coque });
  poserLInventaire(pretre, (pretre.items ?? []).filter((i) => i.kind !== 'armor'));
  pretre.armour = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
  poserLesBlessures(pretre, blessuresDeBase(20, 20, pretre));
  if (martyr) cible.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: pretre.id, ajoutAuBE: { bonusOf: 'endurance' } } }] as never;
  if (demoniaque != null) cible.traits = [...(cible.traits ?? []), { id: 'demoniaque', value: demoniaque }] as never;
  if (!vehicule) {
    poserLInventaire(cible, [...(cible.items ?? []).filter((i) => i.kind !== 'armor'), ...structuredClone(pieces)]);
    cible.armour = { tete: pa, corps: pa, brasG: pa, brasD: pa, jambeG: pa, jambeD: pa };
    if (pieces.length) recomputeLoadout(cible);
    if (endurance != null) cible.characteristics = { ...cible.characteristics, endurance };
    poserLesBlessures(cible, blessuresDeBase(20, current, cible));
    cible.important = important;
    if (chanceux) cible.talents = [...(cible.talents ?? []), { talentId: 'chanceux', times: 1 }];
  }
  const res = rederivePassiveAttack(H, cible, arme, { roll, target: 90, success: true, sl: 0, isDouble: double } as never, 'melee', {}, 'corps', retenu);
  const auJet = { critical: res.critical, woundsLost: res.woundsLost ?? 0, cause: causeDuCoupCritique(res), critLocation: res.critLocation, ligne: texteRedige(coupAuJet(cible, coupAApplique(res, grapple, cible), arme, H).entree) };
  let appliquee = res;
  const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if ((p.kind === 'melee' || p.kind === 'distance') && p.from === H.id && p.to === cible.id) appliquee = p.result; });
  applyAttackResult(banc.getState, banc.setState, H, cible, arme, res, { suite: { passe: PASSE, ...(grapple ? { grapple } : {}) } });
  const kinds: string[] = [];
  const origines: (string | undefined)[] = [];
  const offres = new Map<string, boolean>();
  for (let i = 0; i < 200 && banc.getState().pendingCascade; i++) {
    const p = banc.getState().pendingCascade!;
    const etape = p.participants[p.cursor];
    if (etape?.kind === 'critique') origines.push(etape.reveal?.origine);
    if (etape?.kind === 'deviation') offres.set(etape.id, !!etape.options?.some((o) => o.key === 'devier'));
    const k = avanceEtapeCascade(banc.getState, (e) => (e.kind === 'localisationDuCoup' ? undefined : de), choisir);
    if (k !== undefined) kinds.push(k);
  }
  lache();
  const apres = banc.getState().battle!.combatants;
  return { res: appliquee, lieu: localisationRelanceeDe(appliquee), H, auJet, kinds, origines, offres: [...offres.values()], cible: apres.find((c) => c.id === cible.id)!, pretre: apres.find((c) => c.id === pretre.id)! };
}

export const LOCS = LOCALISATIONS_DE_COUP;
export const piece = (qualites: string[], pa: number, locs: readonly string[] = LOCS): ItemInstance =>
  ({ uid: 'p1', label: 'Pièce', kind: 'armor', equipped: true, pa, locs: [...locs], qualities: qualites.map((id) => ({ id })) }) as unknown as ItemInstance;

export const totalPA = (c: Combatant) => Object.values(c.armour ?? {}).reduce((t, n) => t + n, 0);
export const journal = () => banc.getState().battle!.log.map((l) => texteRedige(l.entree));
/** Les faits d'objet du journal de combat, chacun par sa Localisation et son issue, triés : la seule voix d'une
 *  conséquence d'objet (#4574). */
export const objetsAuJournal = () => faitsDe(banc.getState().battle!.log.map((l) => l.entree))
  .flatMap((f) => (f.genre === 'objet' ? [`${'armure' in f.objet ? f.objet.armure : f.objet.id} ${f.issue}`] : [])).sort();

/** Un sorcier à Carreau face à un ennemi de la rencontre, le combat ouvert par le banc. */
export function carreauEnCombat(): { mage: Combatant; cible: Combatant } {
  const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 3 });
  w.spells = ['carreau'];
  banc.setState({ party: [w], battle: null, pendingCascade: null, suspendedCascades: [] });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  naitreDOffice(banc.getState);
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  banc.getState().ensemencerLeTirage(7);
  const b = banc.getState().battle!;
  const mage = b.combatants.find((c) => c.label === 'W')!;
  const cible = b.combatants.find((c) => c.camp === 'ennemis')!;
  mage.pos = { x: 10, y: 10 };
  cible.pos = { x: 12, y: 10 };
  poserLInventaire(cible, (cible.items ?? []).filter((i) => i.kind !== 'armor'));
  return { mage, cible };
}
export const incantationCritique: CastResult = { cast: true, roll: 20, target: 90, sl: drFixe(4), isCritical: true, isFumble: false };

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
}
