import { hitLocationByShape } from '../engine/localisationDuCoup';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { resolveAttack } from './combat/resolution';
import { fenetreDAttaque } from './fenetreDAttaque';
import { inBattleId } from './monde/combatants';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { toucheSauvee, hitModifiers } from './combat/hitModifiers';
import { createHero } from '../engine/character';
import { woundsAtCritLocation, localisationATirer } from '../engine/combat';
import { coupAuJet, compteDuCoup, apresDeviations, coupAApplique, coupApplique } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { reverseRoll } from '../engine/tests';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { armureUtilisable } from '../engine/pieceDArmure';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { testScene } from '../scenes/scene.testkit';
import { locationLabel, type Combatant, type HitLocation, type ItemInstance, type Weapon } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { redigerLEntree } from '../hote/journal';
import { texteRedige } from '../hote/journal.testkit';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { bus, EVT } from './bus';
import { t } from '../i18n';
import { PASSE } from './laissezPasser.testkit';
import { attaquePosee } from './attaque.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee, jeterLIncantation } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Aperçu au jet, compte au lieu tiré, application : LDB 18 l.44, l.53, l.55 ; LDB 63 l.19, l.21, l.30, l.32, l.76 ; LDB 60 l.50 ;
 *  AA 45 l.43 ; #1595 c.6221792068 Q3, c.6228496170 Q1. */

const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const piece = (qualites: string[], pa: number, locs: readonly HitLocation[]): ItemInstance =>
  ({ uid: 'p1', label: 'Pièce', kind: 'armor', equipped: true, pa, locs: [...locs], qualities: qualites.map((id) => ({ id })) }) as unknown as ItemInstance;

interface Jet { seed: number; roll: number; paTouche?: number; pieces?: (lieu: HitLocation) => ItemInstance[]; tenue?: boolean; current?: number }

/** Le coup né au jet par la couture du jeu (`rederivePassiveAttack`), sur un ennemi important à 20 PB. */
function auJet({ seed, roll, paTouche = 0, pieces, tenue, current = 20 }: Jet, lieu?: HitLocation) {
  banc.getState().ensemencerLeTirage(seed);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: tenue ? 0 : undefined } });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const cible = b.combatants.find((c) => c.camp === 'ennemis')!;
  poserLInventaire(cible, [...(cible.items ?? []).filter((i) => i.kind !== 'armor'), ...(lieu && pieces ? pieces(lieu) : [])]);
  cible.armour = { tete: 0, corps: paTouche, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
  recomputeLoadout(cible);
  cible.armour = { ...cible.armour, corps: Math.max(cible.armour.corps, paTouche) };
  poserLesBlessures(cible, blessuresDeBase(20, current, cible));
  cible.important = true;
  const res = rederivePassiveAttack(H, cible, epee, { roll, target: 90, success: true, sl: 0, isDouble: roll % 11 === 0 } as never, 'melee', {}, 'corps');
  return { H, cible, res };
}

/** Le jet, dont la nouvelle Localisation reste à tirer, puis l'application du MÊME coup, son d100 posé sur `lieu` :
 *  l'aperçu tait les Blessures, l'application suit le compte à `lieu` ; `offertes` : fenêtres Dévier/Subir. */
function apercuPuisApplication(jet: Jet, lieu: HitLocation) {
  const offertes: string[] = [];
  const { H, cible, res } = auJet(jet, lieu);
  expect(res.critLocation).toBe('aTirer');
  const ligne = redigerLEntree(coupAuJet(cible, res, epee, H).entree);
  const { compte } = compteDuCoup({ ...res, critLocation: lieu }, epee, H, cible, 0);
  const attendu = { critiques: compte.critiques.length, blessures: compte.blessures, lieu };
  const intacte = structuredClone(cible);
  const touche = { woundsLost: res.woundsLost ?? 0, location: res.location };
  let appliquee = res;
  const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'melee' && p.to === cible.id) appliquee = p.result; });
  applyAttackResult(banc.getState, banc.setState, H, cible, epee, res, { suite: { passe: PASSE } });
  draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation(lieu, cible.bodyShape) : 1), (etape) => {
    if (!etape.options?.some((o) => o.key === 'subir')) return undefined;
    offertes.push(etape.id);
    return 'subir';
  });
  lache();
  const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
  const applique = { critiques: appliquee.critiques ?? 0, blessures: appliquee.woundsLost ?? 0, lieu: appliquee.location };
  return { ligne, attendu, applique, intacte, touche, res, apres, offertes };
}

describe('aperçu au jet, puis application au lieu tiré, par `compteDuCoup`', () => {
  beforeEach(() => { reglerLaPartie('combat-deviation-critique', false); });

  const lieu: HitLocation = 'brasD';

  it("T1 'ldb' : un double, PA différents à la touche et au lieu relancé", () => {
    const { ligne, attendu, applique, intacte, touche, res } = apercuPuisApplication({ seed: 1, roll: 44, paTouche: 3 }, lieu);
    expect(touche.location).toBe('corps');
    expect(attendu.blessures, 'les Blessures au lieu relancé').toBe(woundsAtCritLocation(res, epee, undefined, intacte, lieu));
    expect(attendu.blessures, 'sans les 3 PA du corps').toBeGreaterThan(touche.woundsLost);
    expect(attendu.critiques).toBe(1);
    expect(ligne, 'LDB 18 l.53 : le lieu, donc les Blessures, restent à tirer').toContain(t('touche.nouvelleLocalisationATirer'));
    expect(ligne).not.toContain('Blessures');
    expect(applique).toEqual(attendu);
  });

  it('T1 Impénétrable : le double impair ignore le Coup Critique au lieu relancé', () => {
    const { attendu, applique, apres } = apercuPuisApplication({ seed: 1, roll: 33, pieces: (l) => [piece(['impenetrable'], 1, [l])] }, lieu);
    expect(attendu.critiques, 'LDB 63 l.76').toBe(0);
    expect(apres.criticalWounds ?? 0).toBe(0);
    expect(applique).toEqual(attendu);
  });

  it('T1 Bâclée : les Blessures se lisent pièce cassée, et la pièce casse', () => {
    const { attendu, applique, intacte, res, apres } = apercuPuisApplication({ seed: 1, roll: 44, pieces: (l) => [piece(['bacle'], 2, [l])] }, lieu);
    expect(attendu.blessures, 'LDB 60 l.50 : la pièce cassée ne protège plus').toBe(woundsAtCritLocation(res, epee, undefined, intacte, lieu) + 2);
    expect(attendu.blessures).toBe(woundsAtCritLocation(res, epee, undefined, apresDeviations(intacte, lieu, 0, { casse: true }), lieu));
    expect(attendu.critiques).toBe(1);
    expect(armureUtilisable(apres.items!.find((i) => i.uid === 'p1')!)).toBe(false);
    expect(applique).toEqual(attendu);
  });

  for (const [nom, sansPrise] of [
    ['empoignade', (r: AttackResult, c: Combatant) => coupAApplique(r, true, c)],
    ['sauvegarde', (r: AttackResult) => toucheSauvee(r)],
    ['bouclier-anti-fleches', (r: AttackResult, c: Combatant) => {
      const H = banc.getState().battle!.combatants.find((x) => x.camp === 'groupe')!;
      H.pos = { x: 0, y: 0 };
      c.pos = { x: 12, y: 12 };
      c.activeEffects = [{ label: 'Bouclier', bonus: 0, arrowWard: { radiusM: 4 } }] as unknown as Combatant['activeEffects'];
      const fleche = { ...arc, organicProjectile: true } as Weapon;
      return hitModifiers().find((h) => h.id === 'arrow-ward')!.toucher({ etat: banc.getState(), attacker: H, target: c, weapon: fleche, attaque: 'distance', res: r, differe: false }).res;
    }],
  ] as const) it(nom + ' : un coup sans prise ne relance pas et ne tire rien, 0 Blessure (LDB 14 l.157 ; LDB 85 l.98 ; LDB 47)', () => {
    const { H, cible, res } = auJet({ seed: 1, roll: 44 }, lieu);
    const coup = sansPrise(res, cible);
    expect(coup.sansPrise).toBe(nom);
    expect(coup.critLocation, 'le verdict de naissance voyage avec le coup').toBe('aTirer');
    expect(localisationATirer(coup), 'aucun d100 à la porte').toBe(false);
    const c = compteDuCoup(coup, epee, H, cible, 0);
    expect(c.compte.relance).toBe(false);
    expect(c.lieu).toBe(res.location);
    expect(c.compte.blessures).toBe(0);
    expect(c.compte.critiques).toHaveLength(0);
    expect(redigerLEntree(coupApplique(coup)), 'LDB 18 l.55 : seule une prise relancée nomme la nouvelle Localisation').not.toContain('nouvelle Localisation');
    expect(redigerLEntree(coupApplique({ ...res, critLocation: lieu, location: lieu })), 'le même coup avec prise la nomme').toContain('nouvelle Localisation');
  });
});

/** Chaque producteur fait naître le verdict sur la cible que le compte lit. AA 45 l.5, l.31 ; LDB 18 l.53, l.55. */
describe('le verdict de relance naît sur la cible au compte', () => {
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa', 'combat-mort-subite': 'off' })); });

  for (const current of [0, 3]) it('applyHit, né au jet (rederivePassiveAttack), coup non critique, cible à ' + current + ' Blessure : le compte relit le verdict de naissance', () => {
    const { H, cible, res } = auJet({ seed: 5, roll: 37, current });
    expect(res.critLocation !== undefined, 'AA 45 l.5 : relance sur un opposant déjà à 0').toBe(current === 0);
    expect(compteDuCoup(res, epee, H, cible, 0).compte.relance).toBe(current === 0);
  });

  /** Un Projectile incanté par jetLancer('incantation') sans double, appliqué par la chaîne d'incantation ; rend le journal et
   *  la Localisation de touche (LDB 46). `sauve` : la cible porte Protection 1+ (LDB 85 l.278). */
  function projectile(current: number, sauve = false): { journal: string; touche: string } {
    for (let seed = 1; seed < 100; seed++) {
      banc.getState().ensemencerLeTirage(seed);
      const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
      banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
      banc.getState().lancerLaScene(structuredClone(testScene()));
      banc.getState().lancerLeCombat('enc-mutants');
      draineEtapes(banc.getState);
      banc.getState().fenetreValider('debutDuRound');
      banc.abandonner();
      const b = banc.getState().battle!;
      const H = b.combatants.find((c) => c.camp === 'groupe')!;
      const cible = b.combatants.find((c) => c.camp === 'ennemis')!;
      H.spells = ['flechette'];
      H.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 });
      poserLesBlessures(cible, blessuresDeBase(20, current, cible));
      cible.important = true;
      if (sauve) cible.traits = [...(cible.traits ?? []), { id: 'protection', value: 1 }];
      banc.setState({ ...incantationPosee({ casterId: H.id, targetId: cible.id, spellId: 'flechette', missile: true, result: null } as never) });
      jeterLIncantation(banc.getState());
      const jet = incantationEnCours(banc.getState())!.result!;
      if (!jet.cast || jet.isCritical || jet.isFumble) continue;
      banc.getState().jetValider('cascade');
      draineCascade(banc.getState, 200, () => 1);
      return {
        journal: banc.getState().battle!.log.map((l) => texteRedige(l.entree)).join('\n'),
        touche: locationLabel(hitLocationByShape(reverseRoll(jet.roll), cible.bodyShape), cible.bodyShape),
      };
    }
    throw new Error('aucune graine');
  }

  it("Projectile sur une cible déjà à 0 Blessure à l'application : la touche nomme la nouvelle Localisation (AA 45 l.5)", () => {
    expect(projectile(0).journal).toMatch(/Fléchette sur [^(]+\(nouvelle Localisation : [^)]+\) :/);
  });

  it('Projectile sur une cible à 15 Blessures : la touche porte sa Localisation de touche (AA 45 l.5)', () => {
    expect(projectile(15).journal).toMatch(/Fléchette sur [^(]+\([A-Z][^:)]*\) :/);
  });

  it('Projectile sauvé sur une cible déjà à 0 Blessure : le journal nomme la Localisation de touche (LDB 85 l.98, l.278 ; LDB 18 l.53)', () => {
    const { journal, touche } = projectile(0, true);
    expect(journal).toMatch(new RegExp(`Fléchette sur [^(]+\\(${touche}\\), mais la sauvegarde ignore le coup\\.`));
  });
});

const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, qualities: [], range: 50 } as unknown as Weapon;

/** Le tir du héros au d100 44 qui frappe un autre que sa cible : au cœur du tas, ou manqué par le seul −20 de la mêlée,
 *  l'allié engagé avec elle. LDB 14 l.104, l.114 ; LDB 13 l.183 ; LDB 18 l.53, l.55 */
function devieePuisApplication(cas: 'tas' | 'melee') {
  banc.getState().ensemencerLeTirage(3);
  const tireur = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Tireur', seed: 7 });
  const allie = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Allie', seed: 8 });
  banc.setState({ party: [tireur, allie], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const [H, A] = b.combatants.filter((c) => c.camp === 'groupe');
  const [e1, e2] = b.combatants.filter((c) => c.camp === 'ennemis');
  for (const c of [A, e1, e2]) poserLesBlessures(c, blessuresDeBase(20, 20, c));
  e2.important = true;
  const [cible, victime] = cas === 'tas' ? [e1, e2] : [e1, A];
  b.combatants.forEach((c, i) => { c.pos = { x: 1, y: 1 + i }; });
  H.pos = { x: 10, y: 10 };
  cible.pos = { x: 13, y: 10 };
  victime.pos = { x: 13, y: 11 };
  const dansLeTas = cas === 'tas';
  if (!dansLeTas) { cible.engagedWith = [A.id]; A.engagedWith = [cible.id]; }
  const tirer = () => resolveAttack(banc.getState, H, cible, arc, () => 44, undefined, false, dansLeTas)!;
  H.characteristics['capacite-de-tir'] += (dansLeTas ? 90 : 30) - tirer().res.attackerDetail!.target;
  const { res: jet, defenseEnv } = tirer();
  banc.setState({ ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: cible.id, location: null, result: jet, defenseEnv, weapon: arc, dansLeTas }) });
  const fenetre = fenetreDAttaque(banc.getState());
  const debutDuJournal = banc.getState().battle!.log.length;
  const avant = structuredClone(victime);
  const visee = structuredClone(cible);
  let appliquee = jet;
  const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'distance' && p.to === victime.id) appliquee = p.result; });
  banc.getState().jetValider('cascade');
  const etapes = draineCascade(banc.getState, 200, (e) => (e.kind === 'victimeDuTir' ? e.meta!.tirAuHasard!.parmi.indexOf(victime.id) + 1 : 1));
  lache();
  const bataille = banc.getState().battle!;
  const victimeApres = inBattleId(bataille, victime.id)!;
  const viseeApres = inBattleId(bataille, cible.id)!;
  const entreeAppliquee = bataille.log.slice(debutDuJournal).find((evenement) =>
    evenement.kind === 'tir' && evenement.actorId === H.id && evenement.targetId === victime.id
  )?.entree;
  const ligneAppliquee = entreeAppliquee && redigerLEntree(entreeAppliquee);
  const applique = {
    critiques: (victimeApres.criticalWounds ?? 0) - (avant.criticalWounds ?? 0),
    blessures: appliquee.woundsLost ?? 0,
    perdues: avant.wounds.current - victimeApres.wounds.current,
  };
  const surLaCibleVisee = {
    blessures: visee.wounds.current - viseeApres.wounds.current,
    critiques: (viseeApres.criticalWounds ?? 0) - (visee.criticalWounds ?? 0),
  };
  return { fenetre, etapes, ligneAppliquee, applique, surLaCibleVisee, res: appliquee };
}

describe('aperçu au jet = application, Déviation au défaut (LDB 63 l.30)', () => {
  it("T1 'ldb' sur une cible TENUE : la Déviation offerte, Subir choisi, le compte est celui du lieu tiré", () => {
    const { attendu, applique, offertes, apres } = apercuPuisApplication({ seed: 1, roll: 44, tenue: true, pieces: (l) => [piece([], 2, [l])] }, 'brasD');
    expect(offertes.length, 'la Déviation est un choix du porteur tenu').toBeGreaterThan(0);
    expect(attendu.critiques).toBe(1);
    expect(apres.criticalWounds ?? 0).toBe(1);
    expect(applique).toEqual(attendu);
  });
});

describe("aperçu au jet = application : la touche déviée se compte sur celui qui l'encaisse", () => {
  beforeEach(() => { reglerLaPartie('combat-deviation-critique', false); });

  it.each([
    { cas: 'tas', genre: null, attendu: { blessures: 9, perdues: 13, critiques: 1 } },
    { cas: 'melee', genre: 'degats', attendu: { blessures: 4, perdues: 4, critiques: 0 } },
  ] as const)('$cas : la victime encaisse, la cible visée reste intacte', ({ cas, genre, attendu }) => {
    const { fenetre, etapes, ligneAppliquee, applique, surLaCibleVisee, res } = devieePuisApplication(cas);
    expect(etapes.filter((k) => k === 'victimeDuTir'), 'un dé entre deux éligibles, aucun pour un seul').toHaveLength(cas === 'tas' ? 1 : 0);
    expect(res, 'le double d’un Test raté n’est pas un Coup Critique').toMatchObject({ attackerRoll: 44, critical: cas === 'tas' });
    expect(applique).toEqual(attendu);
    expect(surLaCibleVisee).toEqual({ blessures: 0, critiques: 0 });
    expect(ligneAppliquee).toBeTruthy();
    expect(fenetre?.issue?.genre ?? null).toBe(genre);
    if (cas === 'tas') {
      expect(fenetre?.attente).toMatch(/^Le tir touche au hasard : .+, .+\.$/);
      expect(ligneAppliquee).toContain(t('touche.nouvelleLocalisation', { lieu: locationLabel(hitLocationByShape(1, 'humanoide'), 'humanoide') })); // LDB 18 l.53
    } else expect(ligneAppliquee).toBe(fenetre?.issue && redigerLEntree(fenetre.issue.coup));
  });
});
