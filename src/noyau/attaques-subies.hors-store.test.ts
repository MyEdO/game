/**
 * La série d'attaques subies hors bataille (#3892) : l'op `attaquesSubies` appliquée par l'effet de scène `ops`, `battle`
 * nul, ouvre son dé `nombre` à la porte (`nombreDAttaquesSubies`) ; le dé tombé, la Défense du héros s'ouvre par la
 * chaîne d'une attaque d'ennemi (`doAttack` → `maybeOpenDefense`) et se ferme par `jetValider('cascade')` ; refusée, le coup
 * se résout par `resolveAttack`.
 * MDG 79 l.65, l.69 ; `.claude/rules/moteur-et-flux.md:13`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeCibleInconsciente, horsBataille } from './coupHorsBataille.testkit';
import {
  avanceEtapeCascade,
  draineCascade,
  jouerLaMaladresse,
  tirerLesLocalisations,
  poseLeMaximum,
  poseSurDeNonTombe,
} from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { seedBattleRng } from './battleRng';
import { applyEffects } from './effets/effets';
import { rendreALEquipage } from './effets/equipage';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc, type EntreesDuBanc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { fermerLaSerieSubie } from './combat/attaque';
import { flowFromEffects } from './monde/flow';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { refusDeSauvegarde } from './persistance/save';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import { touchActors } from './combatOrParty';
import { fenetreDeDefense } from './fenetreDeDefense';
import { fenetreDAttaque } from './fenetreDAttaque';
import { actorIn, combattantsDeLaSerie, porteurParId } from './monde/combatants';
import { testScene } from '../scenes/test-fixture';
import { entreeEnRencontre } from '../engine/persistence';
import { applyZeroWounds, COND, inDeathCondition, limiteDeCritiques, poserLEtat, stacks } from '../engine/conditions';
import { blessuresPosees } from '../engine/characteristics';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resolveStake } from '../data';
import { jetsEnVue } from './jetsEnVue';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { t } from '../i18n';
import { gameOpSchema, mecaniqueDe } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import { coupApplique, type AttackResult } from '../engine/combat';
import { combatSubstitute } from '../engine/skillCombatApps';
import type { Combatant } from '../engine/types';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { garanti } from '../lib/garanti';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { CampaignVessel } from './etat';
import { nomDe } from '../engine/nom';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { critiquesDe, issuesDesTestsDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { navireVise } from './navireOps';
import { membreDuBord } from './registresDuBord';
import { sourceDeLaGraine } from './rollSeam';
import { composerLeJeu } from '../hote/catalogue';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

afterEach(() => {
  vi.restoreAllMocks();
});

const rats = { type: 'statblock', label: 'Rats géants', char: { 'capacite-de-combat': 35 }, traits: [{ id: 'arme', value: 5 }] };
const op = jugerSousCatalogue(catalogueDuProcessus(), () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({ op: 'attaquesSubies', assaillant: { statblock: rats }, count: { dice: { n: 1, sides: 10 } } }));
const attaques = (on: 'heros' | 'groupe', heroId?: string, o = op): Effect => ({ type: 'ops', on, ...(heroId ? { heroId } : {}), ops: [o] });

/** Trois Blessures au héros `heroId` : l'Effet authoré qui SUIT l'op dans la liste. */
const troisBlessures = (heroId: string): Effect => ({ type: 'ops', on: 'heros', heroId, ops: [gameOpSchema.parse({ op: 'wounds', amount: 3 })] });

/** Le héros du groupe, aucune bataille, l'op appliquée (puis les Effets `suivants`) : le dé `nombre` ouvert à la porte, non tombé. */
function deOuvert(suivants: (heroId: string) => Effect[] = () => [], catalogue?: EntreesDuBanc['catalogue'], o = op) {
  const { banc, H } = horsBataille(testScene(), catalogue);
  applyEffects(banc.getState, banc.setState, [attaques('heros', H.id, o), ...suivants(H.id)]);
  return { banc, H, etape: banc.getState().pendingCascade!.participants[0] };
}

/** La série ouverte : le dé `nombre` POSÉ à `nombre` (7) à la porte, les d100 de la série imposés (`des`). */
function serieOuverte(des: number[] = [65, 23], nombre = 7, suivants?: (heroId: string) => Effect[], catalogue?: EntreesDuBanc['catalogue'], o = op) {
  const { banc, H, etape } = deOuvert(suivants, catalogue, o);
  imposerLesD100(...des);
  banc.getState().jetImposerLeResultat('cascadeTirage', nombre, etape.id);
  banc.getState().jetValider('cascade');
  return { banc, H };
}

/** L'état que l'application de l'op ne doit pas toucher quand elle est refusée. */
const etatTouche = (s: ReturnType<Banc['getState']>) =>
  ({ party: s.party, battle: s.battle, serieSubie: s.serieSubie, pendingCascade: s.pendingCascade });

describe('série d’attaques subies hors bataille (#3892)', () => {
  it('le dé `nombre` passe par la porte : étape à dé nu du héros, aucune série avant qu’il tombe', () => {
    const { banc, H, etape } = deOuvert();
    expect(etape).toMatchObject({ kind: 'nombreDAttaquesSubies', actorId: H.id, de: { spec: { n: 1, sides: 10 } } });
    expect(etape.meta).toMatchObject({ differeLaSuite: true, attaquesSubies: [op] });
    expect(banc.getState().serieSubie).toBeNull();
    expect(banc.getState().party[0]).toBe(H);
  });

  it('sans `count`, une attaque seule s’annonce sans dé, puis la suite attend sa fin', () => {
    const { count: _sansNombre, ...seule } = op as Extract<typeof op, { op: 'attaquesSubies' }>;
    const { banc, H, etape } = deOuvert((id) => [troisBlessures(id)], undefined, seule);
    expect(etape).toMatchObject({ kind: 'nombreDAttaquesSubies', actorId: H.id });
    expect(etape.de).toBeUndefined();
    imposerLesD100(99, 23);
    banc.getState().jetValider('cascade');
    expect(banc.getState().serieSubie).toMatchObject({ cibleId: H.id, restantes: 1 });
    expect(banc.getState().party[0].wounds.current).toBe(H.wounds.current);
    draineCascade(banc.getState, 40);
    expect(banc.getState().serieSubie).toBeNull();
    expect(banc.getState().party[0].wounds.current).toBeLessThanOrEqual(H.wounds.current - 3);
  });

  it('hors bataille, le Charme ne remplace pas la Parade (LDB 09 l.103-105)', () => {
    const { banc, H } = serieOuverte();
    const s = banc.getState();
    expect(combatSubstitute(porteurParId(s, H.id)!, s.serieSubie!.assaillant, 'defense', s.catalogue), 'prémisse : l’assaillant y est sensible').toContainEqual({ skillId: 'charme', gate: 'sensible' });
    expect(fenetreDeDefense(s)!.substituees).toEqual([]);
  });

  it('pose `serieSubie` au dé tombé : l’assaillant né du statbloc, `restantes` = le d10 posé, le héros sous sa forme de rencontre', () => {
    const { banc, H } = serieOuverte();
    const s = banc.getState();
    expect(s.battle).toBeNull();
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 7, avant: H });
    expect(s.serieSubie!.assaillant).toMatchObject({ label: 'Rats géants', camp: 'ennemis' });
    expect(s.serieSubie!.assaillant.pos).toBeUndefined();
    expect(s.party[0]).not.toBe(H);
    expect(s.party[0]).toEqual(entreeEnRencontre(H, []));
  });

  it('un seul univers des combattants de la série : `porteurParId` et `actorIn` voient l’assaillant, lui seul hors du groupe, jusqu’à la fermeture', () => {
    const { banc, H } = serieOuverte();
    const s = banc.getState();
    const { assaillant } = s.serieSubie!;
    expect(combattantsDeLaSerie(s)).toEqual([assaillant]);
    expect(porteurParId(s, assaillant.id)).toBe(assaillant);
    expect(actorIn(s, assaillant.id)).toBe(assaillant);
    expect(actorIn(s, H.id)).toBe(s.party[0]);
    const defense = s.pendingCascade!.participants.find((e) => e.kind === 'jetDeDefense');
    expect(defense).toMatchObject({ actorId: H.id });
    fermerLaSerieSubie(banc.getState, banc.setState);
    const apres = banc.getState();
    expect(combattantsDeLaSerie(apres)).toEqual([]);
    expect(porteurParId(apres, assaillant.id)).toBeUndefined();
    expect(actorIn(apres, assaillant.id)).toBeUndefined();
  });

  it('la Défense du héros s’ouvre : son étape posée, fenêtre de Défense non nulle', () => {
    const { banc, H } = serieOuverte();
    const s = banc.getState();
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
    expect(fenetreDeDefense(s)).toMatchObject({ attaquantId: s.serieSubie!.assaillant.id, defenseurId: H.id });
  });

  it('en bataille : refus nommé, aucun état posé', () => {
    const banc = ouvrirLeBanc();
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    const avant = etatTouche(banc.getState());
    expect(() => applyEffects(banc.getState, banc.setState, [attaques('heros', H.id)])).toThrow(t('eff.attaquesSubiesSerieEngagee'));
    expect(etatTouche(banc.getState())).toEqual(avant);
  });

  it('une série déjà ouverte : refus nommé, la série en cours n’est pas écrasée', () => {
    const { banc, H } = serieOuverte();
    const avant = etatTouche(banc.getState());
    expect(() => applyEffects(banc.getState, banc.setState, [attaques('heros', H.id)])).toThrow(t('eff.attaquesSubiesSerieEngagee'));
    expect(etatTouche(banc.getState())).toEqual(avant);
  });

  it('la sortie rend au groupe le héros d’avant, augmenté de ce qui sort de la rencontre', () => {
    const { banc, H } = serieOuverte();
    const enRencontre = banc.getState().party[0];
    enRencontre.engagedWith = ['quelquun'];
    enRencontre.wounds = { ...enRencontre.wounds, current: enRencontre.wounds.current - 2 };
    fermerLaSerieSubie(banc.getState, banc.setState);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].engagedWith).toEqual(H.engagedWith);
    expect(s.party[0].wounds.current).toBe(H.wounds.current - 2);
  });

  /** Le héros lance sa Défense dans la fenêtre, le d100 `defense` POSÉ, puis la valide : rend le coup tranché. */
  function defendre(banc: Banc, defense: number) {
    const g = banc.getState;
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', defense, idDeLaDefense(g()));
    const res = defenseEnCours(g())!.result!;
    g().jetValider('cascade');
    return res;
  }

  it('Défense surfacée perdue : le coup s’applique hors bataille, Blessures retirées, ligne au journal', () => {
    const { banc, H } = serieOuverte([20, 23]);
    const avant = banc.getState().party[0].wounds.current;
    const res = defendre(banc, 97);
    const s = banc.getState();
    expect(res.hit && !!res.woundsLost).toBe(true);
    expect(s.party[0].wounds.current).toBe(avant - res.woundsLost!);
    expect(s.journal).toContainEqual({ ...coupApplique(res), deFixe: true });
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 6 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
  });

  it('sous un siège MJ, l’assaillant jette dans sa fenêtre d’attaque, puis le héros se défend (#1474)', () => {
    const { banc, H, etape } = deOuvert();
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } });
    imposerLesD100(20, 23);
    banc.getState().jetImposerLeResultat('cascadeTirage', 2, etape.id);
    banc.getState().jetValider('cascade');
    const assaillantId = banc.getState().serieSubie!.assaillant.id;
    expect(attaqueEnCours(banc.getState())).toMatchObject({ attackerId: assaillantId, targetId: H.id, result: null });
    expect(fenetreDAttaque(banc.getState())).toMatchObject({ attaquantId: assaillantId, cibleId: H.id, bloque: null });
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    expect([attaqueEnCours(banc.getState()), defenseEnCours(banc.getState())]).toMatchObject([null, { attackerId: assaillantId, defenderId: H.id }]);
    defendre(banc, 5);
    expect([banc.getState().serieSubie, attaqueEnCours(banc.getState())], 'la deuxième attaque de la série attend son jet').toMatchObject([{ restantes: 1 }, { attackerId: assaillantId, result: null }]);
  });

  it('Défense surfacée gagnée : aucune Blessure, la ligne du coup au journal', () => {
    const { banc, H } = serieOuverte([20, 23]);
    const avant = banc.getState().party[0].wounds.current;
    const res = defendre(banc, 5);
    const s = banc.getState();
    expect(res.hit).toBe(false);
    expect(s.party[0].wounds.current).toBe(avant);
    const coup = coupApplique(res);
    expect(s.journal, 'le défenseur vainqueur gagne l’Avantage, que la ligne dit').toContainEqual({ ...coup, deFixe: true, issue: { ...coup.issue, genre: 'rateEtAvantage', unite: 'avantage', n: 1 } });
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 6 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
  });

  it('l’Effet suivant attend la fin de la série, Défense perdue : ses 3 Blessures tombent après la fermeture', () => {
    const { banc, H } = serieOuverte([20, 23], 1, (id) => [troisBlessures(id)]);
    expect(banc.getState().party[0].wounds.current).toBe(H.wounds.current);
    const res = defendre(banc, 97);
    const s = banc.getState();
    expect(res.hit && !!res.woundsLost).toBe(true);
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].wounds.current).toBe(Math.max(0, H.wounds.current - res.woundsLost! - 3));
  });

  it('l’Effet suivant attend la fin de la série, Défense gagnée : ses 3 Blessures tombent après la fermeture', () => {
    const { banc, H } = serieOuverte([20, 23], 1, (id) => [troisBlessures(id)]);
    expect(banc.getState().party[0].wounds.current).toBe(H.wounds.current);
    expect(defendre(banc, 5).hit).toBe(false);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].wounds.current).toBe(H.wounds.current - 3);
  });

  /** L'étape de Blessure critique de la séquence : sa sévérité POSÉE à `severite`, puis la voie `choix` tranchée et
   *  validée. Rend l'étape avant validation (le pli y a posé le Critique). */
  function trancherLeCritique(banc: Banc, severite: number, choix: 'subir' | 'devier') {
    const g = banc.getState;
    tirerLesLocalisations(g);
    const id = g().pendingCascade!.participants.find((x) => x.kind === 'deviation')!.id;
    g().jetImposerLeResultat('cascadeTirage', severite, id);
    const etape = g().pendingCascade!.participants.find((x) => x.id === id)!;
    if (etape.options?.length) g().jetRegler('cascade', 'choix', choix, id);
    g().jetValider('cascade');
    return etape;
  }

  const PA_DU_CORPS = 2;
  /** Ce que coûte au corps, protégé de `pa`, le coup jeté au bras gauche nu de `H`. LDB 18 l.53 */
  function perteAuCorps(H: Combatant, coup: AttackResult, pa: number): number {
    expect([coup.location, H.armour.brasG, H.armour.corps]).toEqual(['brasG', 0, PA_DU_CORPS]);
    return coup.woundsLost! - pa;
  }

  it('l’Effet suivant attend pendant la Déviation d’un Critique, puis « Subir » : Critique encaissé, série poursuivie et fermée, ses 3 Blessures tombent', () => {
    const { banc, H } = serieOuverte([22, 23, 50, 20], 2, (id) => [troisBlessures(id)]);
    const perte = perteAuCorps(H, defendre(banc, 97), PA_DU_CORPS);
    tirerLesLocalisations(banc.getState);
    let s = banc.getState();
    expect(s.pendingCascade!.participants.find((x) => x.kind === 'deviation')?.options).toBeTruthy();
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 2 });
    expect(s.party[0].wounds.current).toBe(H.wounds.current);
    const etape = trancherLeCritique(banc, 1, 'subir');
    s = banc.getState();
    expect(etape.deviation, 'le pli pose le Critique hors bataille').toBeTruthy();
    expect(s.party[0].criticalWounds).toBe(1);
    expect(s.party[0].wounds.current).toBe(H.wounds.current - perte - 1);
    expect(critiquesDe(s.journal), 'le journal dit la Blessure tirée à l’étape').toEqual([etape.deviation!.crit.critique]);
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
    expect(defendre(banc, 5).hit).toBe(false);
    s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].wounds.current).toBe(H.wounds.current - perte - 1 - 3);
  });

  it('Déviation d’un Critique « Dévier » : 1 PA sacrifiée, Critique ignoré, série fermée, ses 3 Blessures tombent : LDB 63 l.30-32', () => {
    const { banc, H } = serieOuverte([22, 23, 50], 1, (id) => [troisBlessures(id)]);
    const perte = perteAuCorps(H, defendre(banc, 97), PA_DU_CORPS - 1);
    trancherLeCritique(banc, 1, 'devier');
    const s = banc.getState();
    expect(faitsDe(s.journal).filter((f) => f.genre === 'objet'), 'le journal dit une fois l’armure entamée').toMatchObject([{ genre: 'objet', cible: H.id, valeur: -1, issue: 'usee' }]);
    expect(s.party[0].criticalWounds ?? 0).toBe(0);
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].wounds.current).toBe(H.wounds.current - perte - 3);
  });

  /** La série de 2 attaques d'où le héros sort après un Critique encaissé (« Subir ») à la première, la sévérité POSÉE à
   *  `severite`, la localisation au d100 `lieu`, sa révélation validée, la seconde attaque parée : la rencontre terminée. */
  function serieFermeeApresUnCritique(severite: number, lieu: number, catalogue?: EntreesDuBanc['catalogue']) {
    const { banc, H } = serieOuverte([22, 23, lieu, 20], 2, undefined, catalogue);
    defendre(banc, 97);
    const etape = trancherLeCritique(banc, severite, 'subir');
    const pc = banc.getState().pendingCascade!;
    if (pc.participants[pc.cursor].kind === 'critique') banc.getState().jetValider('cascade');
    expect(defendre(banc, 5).hit).toBe(false);
    return { banc, H, etape };
  }

  /** Les étapes de fin de rencontre ouvertes (Contraction, Exposition à la Corruption). */
  const etapesDeFinDeRencontre = (s: ReturnType<Banc['getState']>) =>
    (s.pendingCascade?.participants ?? []).filter((x) => x.kind === 'maladieDeFinDeCombat' || x.kind === 'expositionALaCorruption');

  it('Critique encaissé pendant la série, maladies « full » : l’Infection mineure s’ouvre à la fermeture et frappe le héros rendu au groupe : LDB 20 l.86', () => {
    const { banc, H } = serieFermeeApresUnCritique(1, 50, composerLeJeu({ regles: { 'maladie-mode': 'full' } }));
    expect(banc.getState().serieSubie).toBeNull();
    const [etape, ...autres] = etapesDeFinDeRencontre(banc.getState());
    expect(autres).toEqual([]);
    expect(etape).toMatchObject({ kind: 'maladieDeFinDeCombat', meta: { entry: 'infection', disease: 'infection-mineure' } });
    expect(etape.participants!.map((p) => p.id)).toEqual([H.id]);
    expect(banc.getState().party[0].tookCriticalThisFight).toBeUndefined();
    imposerLesD100(99);
    banc.getState().jetLancer('cascadeEnBande', H.id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().party[0].diseases?.map((d) => d.id)).toContain('infection-mineure');
  });

  it('Critique encaissé pendant la série, maladies « off » : aucune étape de fin de rencontre : LDB 20 l.86', () => {
    const { banc } = serieFermeeApresUnCritique(1, 50, composerLeJeu({ regles: { 'maladie-mode': 'off' } }));
    expect(banc.getState().serieSubie).toBeNull();
    expect(etapesDeFinDeRencontre(banc.getState())).toEqual([]);
    expect(banc.getState().party[0].diseases ?? []).toEqual([]);
  });

  /** La seule étape encore ouverte de la séquence, un `testDeclenche`. */
  function seuleEtapeOuverte(banc: Banc) {
    const ouvertes = banc.getState().pendingCascade!.participants.filter((x) => !x.committed);
    expect(ouvertes.map((x) => x.kind)).toEqual(['testDeclenche']);
    return ouvertes[0];
  }

  /** Le héros résiste à l'Infection mineure, dernier Test de la fin de rencontre. LDB 20 l.86 */
  function resisterALInfection(banc: Banc, H: Combatant) {
    expect(etapesDeFinDeRencontre(banc.getState()).filter((x) => !x.committed).map((x) => x.kind)).toEqual(['maladieDeFinDeCombat']);
    imposerLesD100(1);
    banc.getState().jetLancer('cascadeEnBande', H.id);
    banc.getState().jetValider('cascade');
  }

  /** Lance l'étape `id` de la séquence au d100 `de` POSÉ, puis la valide. */
  function lancerLEtape(banc: Banc, id: string, de: number) {
    imposerLesD100(de);
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetValider('cascade');
  }

  it('« Coupure à l’orteil » encaissée pendant la série : le Test s’ouvre à la fin de la rencontre en étape de la séquence, son échec ampute le héros : LDB 18 l.171', () => {
    const { banc, H, etape } = serieFermeeApresUnCritique(46, 85);
    expect(etape.table?.result?.id).toBe('coupure-a-l-orteil');
    let s = banc.getState();
    const pc = s.pendingCascade!;
    const test = pc.participants[pc.cursor];
    expect(test).toMatchObject({ kind: 'testDeclenche', actorId: H.id, difficulty: 'intermediaire', rollLabel: 'Résistance' });
    expect(testOuvert(s)).toBeNull();
    expect(s.party[0].amputationsDues).toBeUndefined();
    expect(s.party[0].traumas?.find((t) => t.traumaId === 'orteil-ampute')).toBeUndefined();
    lancerLEtape(banc, test.id, 99);
    const suite = banc.getState().pendingCascade!;
    const amputations = suite.participants.filter((x) => x.kind === 'testDeclenche' && !x.committed && x.stake
      && resolveStake(x.stake).rule?.id === etape.table?.result?.id);
    expect(amputations).toHaveLength(1);
    const [amputation] = amputations;
    expect(suite.participants[suite.cursor]).toBe(amputation);
    expect(amputation).toMatchObject({ actorId: H.id, difficulty: 'accessible', label: 'Plaie d’amputation' });
    expect(banc.getState().serieSubie, 'le héros sort de la série après le dernier de ses Tests').toMatchObject({ cibleId: H.id });
    expect(banc.getState().party[0].traumas?.find((t) => t.traumaId === 'orteil-ampute')).toMatchObject({ location: 'jambeG', count: 1 });
    lancerLEtape(banc, amputation.id, 5);
    resisterALInfection(banc, H);
    s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].traumas?.find((t) => t.traumaId === 'orteil-ampute')).toMatchObject({ location: 'jambeG', count: 1 });
  });

  /** MUTATION : `sortirDeLaSerieSubie` joué sans attendre les Tests (`cloturer` sans `enAttente`) — rouge, le héros reste
   *  Inconscient et Sonné au groupe. */
  it('le Test d’amputation raté de 4 DR en fin de série : l’Inconscient et le Sonné tombent avec la rencontre, comme en bataille : LDB 18 l.53, l.171, l.235 ; #4984', () => {
    const { banc, H } = serieFermeeApresUnCritique(46, 85);
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, endurance: 20 } })) });
    const enAttente = () => banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor];
    lancerLEtape(banc, enAttente().id, 99);
    const poses = () => faitsDe(banc.getState().journal).filter((f) => f.genre === 'etat' && f.cible === H.id && f.valeur > 0).map((f) => (f.genre === 'etat' ? f.id : ''));
    const deja = poses().length;
    lancerLEtape(banc, enAttente().id, 99);
    expect(poses().slice(deja)).toEqual([COND.aTerre, COND.sonne, COND.inconscient]);
    resisterALInfection(banc, H);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect([COND.sonne, COND.inconscient].map((id) => stacks(s.party[0], id))).toEqual([0, 0]);
    expect(s.party[0].traumas?.find((x) => x.traumaId === 'orteil-ampute')).toMatchObject({ location: 'jambeG' });
  });

  it('« Orteil contusionné » encaissé pendant la série : son Test est la seule fenêtre, sa clôture ouvre la Défense suivante, la série se ferme au compte juste : criticals.json `orteil-contusionne`, LDB 18 l.164 ; #4011', () => {
    const { banc, H } = serieOuverte([22, 23, 85, 20], 2);
    defendre(banc, 97);
    const etape = trancherLeCritique(banc, 1, 'subir');
    expect(etape.table?.result?.id).toBe('orteil-contusionne');
    const pc = banc.getState().pendingCascade!;
    if (pc.participants[pc.cursor].kind === 'critique') banc.getState().jetValider('cascade');
    let s = banc.getState();
    const test = seuleEtapeOuverte(banc);
    expect(test).toMatchObject({ actorId: H.id, difficulty: 'accessible', rollLabel: 'Résistance' });
    expect(testOuvert(s)).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    lancerLEtape(banc, test.id, 99);
    s = banc.getState();
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
    expect(defendre(banc, 5).hit).toBe(false);
    s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
  });

  it('Nez cassé hors bataille : Mâchoires d’acier retire deux Sonné à DR +1 avant la Défense suivante (LDB 18 l.72 ; LDB 10 l.671)', () => {
    const { banc, H } = horsBataille(testScene());
    const g = banc.getState;
    banc.setState({ party: [{ ...H, wounds: blessuresPosees(H, 20) }] });
    applyEffects(g, banc.setState, [attaques('heros', H.id)]);
    imposerLesD100(22, 23, 5);
    g().jetImposerLeResultat('cascadeTirage', 2, g().pendingCascade!.participants[0].id);
    g().jetValider('cascade');
    applyEffects(g, banc.setState, [{
      type: 'ops', on: 'heros', heroId: H.id, ops: [
        jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse({ op: 'condition', id: { id: 'sonne' } })),
        jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse({ op: 'grantTalent', talent: { id: 'machoires-d-acier' } })),
      ],
    }]);

    expect(defendre(banc, 97).defenderDetail?.success).toBe(false);
    const critique = trancherLeCritique(banc, 66, 'subir');
    expect(critique.table?.result?.id).toBe('nez-casse');
    const pc = g().pendingCascade!;
    if (pc.participants[pc.cursor].kind === 'critique') g().jetValider('cascade');
    const resistanceAuCritique = seuleEtapeOuverte(banc);
    expect(resistanceAuCritique).toMatchObject({ actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire' });
    expect(stacks(g().party[0], 'sonne')).toBe(1);
    lancerLEtape(banc, resistanceAuCritique.id, 99);

    expect(stacks(g().party[0], 'sonne')).toBe(2);
    const choix = g().pendingCascade?.participants.filter((e) => !e.committed) ?? [];
    expect(choix.map((e) => e.kind), 'Le gain du deuxième Sonné offre Mâchoires d’acier').toEqual(['choixDeclenche']);
    expect(choix[0]).toMatchObject({ actorId: H.id, options: [{ key: 'oui' }, { key: 'non' }] });
    expect(g().battle).toBeNull();
    expect(g().serieSubie).toMatchObject({ cibleId: H.id, restantes: 2 });
    expect(defenseEnCours(g())).toBeNull();
    g().jetRegler('cascade', 'choix', 'oui', choix[0].id);
    g().jetValider('cascade');

    const machoires = seuleEtapeOuverte(banc);
    expect(machoires).toMatchObject({ actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire' });
    expect(resolveStake(machoires.stake!).rule).toEqual({ category: 'talents', id: 'machoires-d-acier' });
    expect(defenseEnCours(g())).toBeNull();
    expect(stacks(g().party[0], 'sonne')).toBe(2);
    const lecture = () => jetsEnVue(g()).find((v) => v.flux === 'cascade')?.lignes;
    expect(lecture()).toMatchObject([{ genre: 'test', qui: H.id, test: 'Résistance', etat: 'aJouer', jet: null }]);
    const d100 = Math.floor(machoires.target! / 10) * 10; // DR 0, plus celui du Niveau de Mâchoires d'acier au Test qu'il pose. LDB 10 l.671
    imposerLesD100(d100, 20);
    g().jetLancer('cascade', machoires.id);
    expect(lecture()).toMatchObject([{ qui: H.id, etat: 'revele', jet: { d100, dr: 1, verdict: 'reussite' } }]);
    g().jetValider('cascade');

    expect(stacks(g().party[0], 'sonne')).toBe(0);
    expect(faitsDe(g().journal).filter((f) => f.genre === 'etat' && f.id === 'sonne' && f.valeur < 0)).toEqual([{ genre: 'etat', cible: H.id, camp: 'groupe', id: 'sonne', valeur: -2 }]);
    expect(g().serieSubie).toMatchObject({ restantes: 1 });
    expect(defenseEnCours(g())).toMatchObject({ defenderId: H.id });
    expect(defendre(banc, 5).hit).toBe(false);
    expect(g().serieSubie).toBeNull();
  });

  it('Crampes abdominales, Défense ratée à DR −5 : Sonné, le Test de Force Mentale est la seule fenêtre, sa clôture ouvre la Défense suivante, la série se ferme : MSRC 56 l.9-15 ; #4011', () => {
    const { banc, H } = horsBataille(testScene());
    banc.setState({ party: [{ ...H, diseases: [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 }] }] });
    applyEffects(banc.getState, banc.setState, [attaques('heros', H.id)]);
    imposerLesD100(20, 23, 99, 96);
    banc.getState().jetImposerLeResultat('cascadeTirage', 2, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    expect(defendre(banc, 75).defenderDetail).toMatchObject({ success: false, sl: -5 });
    let s = banc.getState();
    const test = seuleEtapeOuverte(banc);
    expect(test).toMatchObject({ actorId: H.id, label: 'Force Mentale (crampes)' });
    expect(s.party[0].conditions).toContainEqual(expect.objectContaining({ id: 'sonne', value: 1 }));
    expect(testOuvert(s)).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    banc.getState().jetLancer('cascade', test.id);
    banc.getState().jetValider('cascade');
    s = banc.getState();
    expect(s.party[0].conditions).toContainEqual(expect.objectContaining({ id: 'a-terre', value: 1 }));
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
    expect(defendre(banc, 5).hit).toBe(false);
    s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
  });

  it('série sans Critique : aucune étape de fin de rencontre', () => {
    const { banc } = serieOuverte([20, 23], 1, undefined, composerLeJeu({ regles: { 'maladie-mode': 'full' } }));
    expect(defendre(banc, 5).hit).toBe(false);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(etapesDeFinDeRencontre(s)).toEqual([]);
    expect(testOuvert(s)).toBeNull();
  });

  /** Un Critique LÉTAL encaissé pendant la série (sévérité 100, « Subir ») au héros à Destin : la mort suspendue au
   *  Destin (`pendingFateSave`), la série en attente, ses 3 Blessures non tombées. */
  function critiqueLetalPendantLaSerie(o = op, catalogue?: EntreesDuBanc['catalogue']) {
    const { banc, H } = serieOuverte([22, 23, 50, 20], 2, (id) => [troisBlessures(id)], catalogue, o);
    expect(H.fate ?? 0).toBeGreaterThan(0);
    const coup = defendre(banc, 97);
    trancherLeCritique(banc, 100, 'subir');
    const s = banc.getState();
    expect(s.pendingFateSave).toMatchObject({ heroId: H.id, cause: { genre: 'coup', assaillantId: s.serieSubie!.assaillant.id } });
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 2 });
    expect(defenseEnCours(s)).toBeNull();
    return { banc, H, coup };
  }

  it('Critique létal, Destin « Comment ça a pu rater ? » : la série reprend, Défense suivante ouverte, puis se ferme et ses 3 Blessures tombent : LDB 17 l.32', () => {
    const { banc, H } = critiqueLetalPendantLaSerie();
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    let s = banc.getState();
    expect(s.pendingFateSave).toBeNull();
    expect(s.party[0].fate).toBe((H.fate ?? 0) - 1);
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
    expect(defendre(banc, 5).hit).toBe(false);
    s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].dead).toBeFalsy();
    expect(s.party[0].wounds.current).toBe(H.wounds.current - 3);
  });

  it('Critique létal, Destin « Meurs un autre jour » : le héros Inconscient, hors d’action, la série se ferme : LDB 17 l.31', () => {
    const { banc, H } = critiqueLetalPendantLaSerie();
    const assaillant = banc.getState().serieSubie!.assaillant.id;
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    const s = banc.getState();
    expect(s.pendingFateSave).toBeNull();
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.party[0].fate).toBe((H.fate ?? 0) - 1);
    expect(s.party[0].conditions, 'l’Inconscient a pour source l’assaillant (#5347)').toContainEqual({ id: 'inconscient', value: 1, sourceId: assaillant });
    expect(s.party[0].dead).toBeFalsy();
  });

  it('Critique létal, Destin « Meurs un autre jour » : l’assaillant qui porte un Trait « tue ou neutralise » réagit à la fermeture de la série : LDB 85 l.17 ; #5347', () => {
    const affame: NonNullable<LivreDeTest['traits.json']>[number] = {
      id: 'affame-de-test', type: 'traits', label: 'Affamé de test', desc: 'Trait de test.', source: { book: 'livre-de-base', page: 338 },
      effects: [{ trigger: 'onKill', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' } }] } } }],
    };
    const livre = livreDe(catalogueDuBanc());
    const privatif = catalogueDeTest({ ...livre, 'traits.json': [...(livre['traits.json'] ?? []), affame] });
    const affames = structuredClone(op);
    if (affames.op !== 'attaquesSubies' || !('statblock' in affames.assaillant)) throw new Error('op de série attendue');
    affames.assaillant.statblock.traits = [...(affames.assaillant.statblock.traits ?? []), { id: affame.id }];
    const { banc } = critiqueLetalPendantLaSerie(affames, privatif);
    const assaillant = banc.getState().serieSubie!.assaillant.id;
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party[0].misHorsDeCombatPar).toBeUndefined();
    expect(faitsDe(s.journal).filter((f) => f.genre === 'etat' && f.id === 'extenue' && f.valeur > 0).map((f) => f.cible), 'l’`onKill` de l’assaillant')
      .toEqual([assaillant]);
  });

  it('Critique létal, Destin refusé : le seul héros meurt, la série se ferme sur la défaite du groupe : LDB 17 l.29', () => {
    const { banc, H } = critiqueLetalPendantLaSerie();
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    const s = banc.getState();
    expect(s.pendingFateSave).toBeNull();
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.party[0].fate).toBe(H.fate);
    expect(s.party[0].dead).toBe(true);
    expect(s.partyWiped).toBe(true);
  });

  /** La série d'un assaillant à la dague (« Arme (dague) », `bladed` au catalogue) contre le héros armé d'un Brise-épée
   *  (Piège-lame) : sa Parade au Brise-épée, réussie sur un double (11), ouvre l'étape de choix « piège-lame », tranchée
   *  `choix`. LDB 62 l.276-278 */
  function piegeALameOuvert() {
    const { banc, H } = horsBataille(testScene());
    const briseEpee = { label: 'Brise-épée', type: 'melee' as const, damage: { plusBF: true, flat: 3 }, qualities: [{ id: 'piege-lame' }], bladed: true, uid: 'brise-epee' };
    banc.setState({ party: [{ ...H, weapons: [briseEpee, ...H.weapons] }] });
    const coupeJarret = { type: 'statblock', label: 'Coupe-jarret', char: { 'capacite-de-combat': 35 }, traits: [{ id: 'arme', value: 5, arg: 'dague' }] };
    const opDague = jugerSousCatalogue(catalogueDuProcessus(), () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({ op: 'attaquesSubies', assaillant: { statblock: coupeJarret }, count: { dice: { n: 1, sides: 10 } } }));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: H.id, ops: [opDague] }]);
    imposerLesD100(65, 23);
    banc.getState().jetImposerLeResultat('cascadeTirage', 2, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const g = banc.getState;
    g().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(g()));
    g().jetRegler('cascade', 'armeDeParade', briseEpee.uid, idDeLaDefense(g()));
    expect(defendre(banc, 11)).toMatchObject({ hit: false, parryWeapon: { uid: briseEpee.uid } });
    const etape = g().pendingCascade!.participants.find((x) => x.kind === 'piegeALame')!;
    expect(etape.piegeLame).toMatchObject({ defenderId: H.id, attackerId: g().serieSubie!.assaillant.id });
    return { banc, H, etape };
  }

  function piegeALameDansLaSerie(choix: 'piege' | 'critique') {
    const { banc, H, etape } = piegeALameOuvert();
    banc.getState().jetRegler('cascade', 'choix', choix, etape.id);
    banc.getState().jetValider('cascade');
    return { banc, H };
  }

  it('Piège-lame en Parade : la série attend le choix Piéger ou Critique, aucune Défense suivante avant lui : LDB 62 l.276-278 ; #4011', () => {
    const { banc } = piegeALameOuvert();
    const s = banc.getState();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    const pc = s.pendingCascade!;
    expect(pc.participants[pc.cursor].kind).toBe('piegeALame');
  });

  it('Piège-lame en Parade, « Coup Critique » : le Critique placé sur l’assaillant se dit, la série se poursuit : LDB 62 l.276, LDB 14 l.3', () => {
    const { banc, H } = piegeALameDansLaSerie('critique');
    const s = banc.getState();
    const assaillant = s.serieSubie!.assaillant;
    expect(s.journal).toContainEqual({ sorte: 'geste', acteur: { id: H.id, nom: nomDe(H) }, geste: { verbe: 'placerUnCritique', cible: { id: assaillant.id, nom: nomDe(assaillant) }, circonstance: 'enDefense' } });
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
  });

  it('Piège-lame en Parade, « Piéger » gagné : la dague arrachée des mains de l’assaillant, la série se poursuit : LDB 62 l.278', () => {
    const { banc, H } = piegeALameDansLaSerie('piege');
    const g = banc.getState;
    const test = g().pendingCascade!.participants.find((x) => x.kind === 'testDeclenche')!;
    g().jetLancer('cascade', test.id);
    g().jetValider('cascade');
    const s = g();
    const assaillant = s.serieSubie!.assaillant;
    const issue = s.pendingCascade!.participants.find((x) => x.kind === 'issueDuPiegeALame')!;
    expect(issue.faits, 'la dague lâchée, nommée').toMatchObject([{ genre: 'objet', cible: assaillant.id, objet: { nom: 'Dague' }, issue: 'lachee' }]);
    expect(issue.outcome!.map((l) => l.entree.sorte), 'l’issue dit le fait, sans ligne qui le répète').toEqual(['fait']);
    expect(assaillant.weapons.some((w) => w.label === 'Dague')).toBe(false);
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: assaillant.id, defenderId: H.id });
  });

  /** La série de 2 attaques d'un assaillant au Marteau à bec-de-corbin (Assommante, LDB 62 l.233), dont la 1ʳᵉ touche la
   *  Tête du héros (d100 20 → 02) : la Défense perdue, l'étape `testDeclenche` de l'Atout ouverte. */
  function assommanteALaTete() {
    const { banc, H } = horsBataille(testScene());
    const brute = { type: 'statblock', label: 'Brute', char: { 'capacite-de-combat': 35, force: 60 }, skills: [{ id: 'corps-a-corps', spec: 'cavalerie', value: 35 }], traits: [{ id: 'arme', value: 5, arg: 'marteau-a-bec-de-corbin' }] };
    const opBrute = jugerSousCatalogue(catalogueDuProcessus(), () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({ op: 'attaquesSubies', assaillant: { statblock: brute }, count: { dice: { n: 1, sides: 10 } } }));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: H.id, ops: [opBrute] }]);
    imposerLesD100(20, 23, 20, 23, 20);
    banc.getState().jetImposerLeResultat('cascadeTirage', 2, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const coup = defendre(banc, 97);
    expect(coup).toMatchObject({ hit: true, location: 'tete' });
    return { banc, H };
  }

  it('Assommante à la Tête : le Test de l’Atout s’ouvre SEUL, sa clôture ouvre la Défense suivante, la série se ferme au compte juste : LDB 62 l.233 ; #4011', () => {
    const { banc } = assommanteALaTete();
    let s = banc.getState();
    const ouvertes = s.pendingCascade!.participants.filter((x) => !x.committed);
    expect(ouvertes.map((x) => x.kind)).toEqual(['testDeclenche']);
    expect(defenseEnCours(s)).toBeNull();
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    banc.getState().jetLancer('cascade', ouvertes[0].id);
    banc.getState().jetValider('cascade');
    s = banc.getState();
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id });
    expect(defendre(banc, 5).hit).toBe(false);
    s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
  });

  it('héros Inconscient, régime « critique » : le Critique du coup se tranche et s’applique, puis la série se ferme : LDB 16 l.113', () => {
    const catalogue = catalogueDeCibleInconsciente('critique');
    const { banc, H } = horsBataille(testScene(), catalogue);
    const inconscient = jugerSousCatalogue(catalogue, () => gameOpSchema.parse({ op: 'condition', id: { id: 'inconscient' }, value: 1 }));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: H.id, ops: [inconscient] }, attaques('heros', H.id)]);
    imposerLesD100(20);
    banc.getState().jetImposerLeResultat('cascadeTirage', 2, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().serieSubie).toMatchObject({ cibleId: H.id, restantes: 2 });
    trancherLeCritique(banc, 1, 'subir');
    const s = banc.getState();
    expect(s.party[0].criticalWounds).toBe(1);
    expect(s.serieSubie).toBeNull();
    expect(s.partyWiped).toBe(true);
  });

  it('série de 3 attaques jusqu’à son terme : une Défense par attaque, puis le héros rendu au groupe, Blessures reportées', () => {
    const { banc, H } = serieOuverte([20, 20, 20], 3);
    const perdue = defendre(banc, 97);
    expect(banc.getState().serieSubie).toMatchObject({ restantes: 2 });
    expect(defendre(banc, 5).hit).toBe(false);
    expect(banc.getState().serieSubie).toMatchObject({ restantes: 1 });
    expect(defendre(banc, 5).hit).toBe(false);
    const s = banc.getState();
    expect(perdue.hit && !!perdue.woundsLost).toBe(true);
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.party[0].engagedWith).toEqual(H.engagedWith);
    expect(s.party[0].wounds.current).toBe(H.wounds.current - perdue.woundsLost!);
  });

  it('l’assaillant qui perd son Action (`loseTurn`) : l’attaque suivante est décomptée sans être jouée', () => {
    const { banc } = serieOuverte([20, 20], 3);
    applyOps(banc.getState().serieSubie!.assaillant, [{ op: 'loseTurn', what: 'action' }], { source: { kind: 'trait', id: 'stupide' }, auteurId: null, idNeuf: banc.getState().forgerUnId });
    banc.setState(touchActors(banc.getState()));
    defendre(banc, 5);
    const s = banc.getState();
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(s.serieSubie!.assaillant.loseNextAction).toBeUndefined();
    expect(s.journal[s.journal.length - 1]?.sorte, 'le journal finit sur le coup joué : l’attaque décomptée n’ajoute aucune entrée').toBe('coup');
    expect(defenseEnCours(s)).not.toBeNull();
    defendre(banc, 5);
    expect(banc.getState().serieSubie).toBeNull();
  });

  it('l’assaillant qui perd ce Round (`ceRound`), son attaque déjà portée, porte la suivante', () => {
    const { banc } = serieOuverte([20, 20], 3);
    applyOps(banc.getState().serieSubie!.assaillant, [{ op: 'loseTurn', what: 'action', ceRound: true }], { source: { kind: 'trait', id: 'stupide' }, auteurId: null, idNeuf: banc.getState().forgerUnId });
    banc.setState(touchActors(banc.getState()));
    defendre(banc, 5);
    expect(banc.getState().serieSubie).toMatchObject({ restantes: 2 });
  });

  /** Le héros sous Bénédiction de Protection (op `attackWardFM`, 6 Rounds), la série ouverte au dé `nombre` posé, les
   *  d100 `des` imposés. */
  function serieSurLeBeni(des: number[], nombre: number) {
    const { banc, H } = horsBataille(testScene());
    const beni = structuredClone(garanti(banc.getState().party.find((h) => h.id === H.id), H.id, 'héros du banc'));
    applyOps(beni, [{ op: 'attackWardFM', difficulty: 'accessible' }], { source: { kind: 'sort', id: 'benediction-de-protection' }, defaultDurationRounds: 6, auteurId: null, idNeuf: banc.getState().forgerUnId });
    banc.setState({ party: banc.getState().party.map((h) => (h.id === H.id ? beni : h)) });
    applyEffects(banc.getState, banc.setState, [attaques('heros', H.id)]);
    const etape = banc.getState().pendingCascade!.participants[0];
    imposerLesD100(...des);
    banc.getState().jetImposerLeResultat('cascadeTirage', nombre, etape.id);
    banc.getState().jetValider('cascade');
    return { banc, H };
  }

  it('Bénédiction de Protection, chaque Test de Force Mentale raté : chaque coup refusé est décompté, la série se ferme sans coup porté : LDB 41 l.142', () => {
    const { banc, H } = serieSurLeBeni([99, 99], 2);
    const s = banc.getState();
    expect(issuesDesTestsDe('force-mentale', s.journal), 'chaque Test au journal').toEqual([false, false]);
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.party.find((h) => h.id === H.id)!.wounds.current).toBe(H.wounds.current);
  });

  it('Bénédiction de Protection, le premier coup refusé puis le second osé : la Défense s’ouvre sur le second, le refusé décompté une fois : LDB 41 l.142', () => {
    const { banc } = serieSurLeBeni([99, 5, 20], 3);
    const s = banc.getState();
    expect(issuesDesTestsDe('force-mentale', s.journal), 'le Test refusé, puis le Test réussi').toEqual([false, true]);
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id });
  });

  /** La série de 3 attaques d'un assaillant à l'Arme simple, sa main d'arme ensanglantée une fois la 1ʳᵉ ouverte, parée ; les d100 `des`
   *  imposés à la suite. AA 46 l.49 */
  function serieMainEnsanglantee(...des: number[]) {
    const { banc, H } = serieOuverte([65, 23], 3);
    const s = banc.getState().serieSubie!;
    const assaillant: Combatant = { ...s.assaillant, items: [{ ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: 'lame', equipped: true }], loadouts: [{ id: 'lo', main: 'lame' }], activeLoadoutId: 'lo', handGates: [{ main: 'main', tantQue: 'hemorragique' }] };
    recomputeLoadout(assaillant);
    banc.setState({ serieSubie: { ...s, assaillant } });
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 5, idDeLaDefense(banc.getState()));
    imposerLesD100(...des);
    banc.getState().jetValider('cascade');
    return { banc, H };
  }

  it('Main ensanglantée de l’assaillant, Test réussi : au journal, puis la Défense s’ouvre sur le même coup : AA 46 l.49', () => {
    const { banc } = serieMainEnsanglantee(1, 65, 23);
    const s = banc.getState();
    expect(issuesDesTestsDe('dexterite', s.journal)).toEqual([true]);
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id });
  });

  it('Main ensanglantée de l’assaillant, Test raté : l’arme glisse, le coup renoncé est décompté une fois : AA 46 l.49', () => {
    const { banc } = serieMainEnsanglantee(99, 1, 65, 23);
    const s = banc.getState();
    expect(issuesDesTestsDe('dexterite', s.journal)[0]).toBe(false);
    expect(faitsDe(s.journal).filter((f) => f.genre === 'objet' && f.issue === 'lachee')).toHaveLength(1);
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id });
  });

  /** L'entrée est-elle la rangée `id` du Tableau des Oups !, tirée par `nom` ? */
  const rangeeDOups = (nom: string, id: string) => (e: EntreeDuJournal) => e.sorte === 'donnee' && e.cible.category === 'oups' && e.cible.id === id && e.detail?.nature === 'maladresse' && e.detail.nom === nom;
  const PERD_SON_ACTION = 'vous-lachez-ou-ratez-vous-perdez-votre-prochaine-action';

  it('Maladresse de l’assaillant (66, double raté), Oups ! 75 : son attaque suivante est décomptée sans jet : LDB 14 l.19, l.28', () => {
    const { banc } = serieOuverte([66, 23, 75], 3);
    defendre(banc, 5);
    const s = banc.getState();
    const nom = nomDe(s.serieSubie!.assaillant);
    const oups = s.journal.findIndex(rangeeDOups(nom, PERD_SON_ACTION));
    expect(oups, s.journal.map((e) => texteRedige(e)).join(' | ')).toBeGreaterThanOrEqual(0);
    const assaillant = s.serieSubie!.assaillant;
    expect(s.journal.slice(oups + 1), 'après la rangée, la pose du tour perdu, puis rien : l’attaque décomptée se tait').toEqual([{
      sorte: 'fait', nom, source: { entite: { kind: 'regle', id: 'maladresse-tableau-des-oups' } },
      fait: { genre: 'effet', cible: assaillant.id, camp: 'ennemis', op: { op: 'loseTurn', what: 'action' }, valeur: 1 },
    }]);
    expect(s.serieSubie).toMatchObject({ restantes: 1 });
    expect(s.serieSubie!.assaillant.loseNextAction).toBeUndefined();
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id });
  });

  it('Maladresse de l’assaillant, Oups ! 95, personne à distance : il se frappe et devient Sonné : LDB 14 l.30 ; #3892 P2', () => {
    const { banc } = serieOuverte([66, 23, 95], 3);
    defendre(banc, 5);
    const s = banc.getState();
    expect(faitsDe(s.journal)).toContainEqual(expect.objectContaining({ genre: 'etat', id: 'sonne', valeur: 1 }));
    expect(s.journal.find((e) => e.sorte === 'fait' && e.fait.genre === 'etat')).toMatchObject({ source: { entite: { kind: 'regle', id: 'maladresse-tableau-des-oups' } } });
    expect(s.serieSubie!.assaillant.conditions).toContainEqual(expect.objectContaining({ id: 'sonne', value: 1 }));
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
  });

  /** La Défense du héros perdue sur un double raté (99) : l'étape de Maladresse du héros, son Oups ! lancé au d100 imposé. */
  function maladresseDuHeros(banc: Banc) {
    defendre(banc, 99);
    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor]).toMatchObject({ kind: 'jetDeMaladresse', actorId: banc.getState().party[0].id });
    jouerLaMaladresse(banc.getState);
  }

  it('Maladresse du héros sur sa Défense (99, double raté), Oups ! 75 : la ligne s’applique, la série se poursuit : LDB 14 l.13, l.28', () => {
    const { banc, H } = serieOuverte([20, 23, 75], 3);
    maladresseDuHeros(banc);
    const s = banc.getState();
    expect(s.journal.some(rangeeDOups(H.label, PERD_SON_ACTION)), s.journal.map((e) => texteRedige(e)).join(' | ')).toBe(true);
    expect(s.party[0].loseNextAction).toEqual({ kind: 'regle', id: 'maladresse-tableau-des-oups', cause: 'perdue' });
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
  });

  it('Maladresse du héros sur une arme Bâclée : le dé de Sauvegarde Solide s’ouvre ; posé à 3, l’arme se brise et la série se poursuit : LDB 60 l.30, l.50', () => {
    const { banc, H } = horsBataille(testScene());
    const arme = { ...H.weapons[0], qualities: [{ id: 'bacle' }, { id: 'solide', value: 1 }] };
    banc.setState({ party: [{ ...H, weapons: [arme, ...H.weapons.slice(1)] }] });
    applyEffects(banc.getState, banc.setState, [attaques('heros', H.id)]);
    imposerLesD100(20, 23, 75);
    banc.getState().jetImposerLeResultat('cascadeTirage', 3, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    maladresseDuHeros(banc);
    const pc = banc.getState().pendingCascade!;
    const casse = pc.participants[pc.cursor];
    expect(casse).toMatchObject({ kind: 'casseDArme', actorId: H.id, de: { seuil: { indice: 9 } } });
    expect(banc.getState().serieSubie).toMatchObject({ restantes: 3 });
    banc.getState().jetImposerLeResultat('cascadeTirage', 3, casse.id);
    banc.getState().jetValider('cascade');
    const s = banc.getState();
    expect(faitsDe(s.journal).filter((f) => f.genre === 'objet' && f.issue === 'brisee'), 'le journal dit une fois l’arme brisée').toMatchObject([{ cible: H.id, objet: { nom: arme.label } }]);
    expect(s.serieSubie).toMatchObject({ restantes: 2 });
    expect(defenseEnCours(s)).toMatchObject({ attackerId: s.serieSubie!.assaillant.id, defenderId: H.id });
  });

  it('la cible hors d’action avant la fin : la série se ferme au terme du coup en cours', () => {
    const { banc, H } = serieOuverte([20, 20]);
    const inconscient = jugerSousCatalogue(catalogueDuProcessus(), () => gameOpSchema.parse({ op: 'condition', id: { id: 'inconscient' }, value: 1 }));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: H.id, ops: [inconscient] }]);
    expect(banc.getState().serieSubie).toMatchObject({ restantes: 7 });
    defendre(banc, 5);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(defenseEnCours(s)).toBeNull();
    expect(s.party[0].conditions).toContainEqual({ id: 'inconscient', value: 1 });
  });

  it('la sauvegarde est refusée pendant la série', () => {
    const { banc } = serieOuverte();
    expect(refusDeSauvegarde(banc.getState())).toBe('combat');
  });

  it('héros qui ne peut pas se défendre (Inconscient, mort-auto) : aucune fenêtre, le coup résolu hors bataille : LDB 16 l.113', () => {
    const catalogue = catalogueDeCibleInconsciente('mort-auto');
    const { banc, H } = horsBataille(testScene(), catalogue);
    const inconscient = jugerSousCatalogue(catalogue, () => gameOpSchema.parse({ op: 'condition', id: { id: 'inconscient' }, value: 1 }));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: H.id, ops: [inconscient] }, attaques('heros', H.id)]);
    imposerLesD100(20);
    banc.getState().jetImposerLeResultat('cascadeTirage', 7, banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const s = banc.getState();
    const assaillant = s.serieSubie!.assaillant;
    expect(defenseEnCours(s)).toBeNull();
    expect(s.party[0].wounds.current).toBe(0);
    expect(s.journal.filter((e) => e.sorte === 'coup')).toMatchObject([{ issue: { genre: 'sansDefense', attaquant: nomDe(assaillant), cible: nomDe(H) } }]);
    expect(s.pendingFateSave).toMatchObject({ heroId: H.id, cause: { genre: 'coup', assaillantId: assaillant.id } });
    expect(s.serieSubie).toMatchObject({ cibleId: H.id, restantes: 7 });
  });
});

describe('série d’attaques subies sur un membre de l’équipage tiré au hasard (#4458)', () => {
  const ratsGeants = jugerSousCatalogue(catalogueAvec({ 'maladies.json': MALADIES_DE_TEST }), () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({
    op: 'attaquesSubies', count: { dice: { n: 1, sides: 10 } },
    assaillant: { statblock: { ...rats, traits: [...rats.traits, { id: 'maladie', arg: 'fievre-de-test' }] } },
  }));
  /** Une coque sans voile : la Navigation d'un marin y reste au choix de son profil. */
  const SANS_VOILE = 'barque-fluviale';
  const voiles = (c: Combatant) => c.skills.filter((x) => x.id === 'voile').map((x) => x.spec);
  const auHasard = (o: typeof op): Effect => ({ type: 'ops', on: 'membreAuHasard', ops: [o] });
  /** L'attaque qui touche (5) contre la Défense d'office perdue (99), autant de fois que la série en joue. */
  const touches = Array.from({ length: 20 }, (_, i) => [5, 99][i % 2]);

  /** L'étape au curseur de la séquence ouverte. */
  const courante = (banc: Banc) => {
    const p = garanti(banc.getState().pendingCascade, 'pendingCascade', 'séquence ouverte');
    return p.participants[p.cursor];
  };

  /** Le héros du groupe à bord d'une Cogue aux `registres` ; l'op `o` sur `membreAuHasard`, le membre tiré
   *  à la plus haute face (le dernier inscrit), puis le dé `nombre` posé à `nombre` et les d100 de la série
   *  imposés. Rend le banc, le héros et le membre à son dernier état dans la série. */
  function serieSurLeMembre(registres: Partial<CampaignVessel>, des: number[], nombre: number, o = op, { catalogue }: { catalogue?: EntreesDuBanc['catalogue'] } = {}) {
    const { banc, H } = horsBataille(testScene(), catalogue);
    banc.setState({ vessel: { vehicleId: 'cogue', jauges: moralDeTest(), ...registres, uid: 'navire-1' } });
    applyEffects(banc.getState, banc.setState, [auHasard(o)]);
    avanceEtapeCascade(banc.getState, poseLeMaximum);
    const etape = courante(banc);
    expect(etape).toMatchObject({ kind: 'nombreDAttaquesSubies', worldOwner: true });
    expect(etape.actorId).toBeUndefined();
    let membre: Combatant | undefined;
    banc.subscribe((e) => { if (e.serieSubie?.membre) membre = structuredClone(e.serieSubie.membre.combattant); });
    imposerLesD100(...des);
    banc.getState().jetImposerLeResultat('cascadeTirage', nombre, etape.id);
    banc.getState().jetValider('cascade');
    return { banc, H, membre: () => garanti(membre, 'membre', 'membre de la série') };
  }
  /** Les entrées et sorties de `cible` au `journal` : variation, raison, nom, et ce qui l'y met. */
  const presences = (journal: readonly EntreeDuJournal[], cible: string) => journal.flatMap((e) =>
    (e.sorte === 'fait' && e.fait.genre === 'presence' && e.fait.cible === cible ? [[e.fait.valeur, e.fait.raison, e.nom, e.source?.libelle]] : []));
  const bandeDeLEquipage = (banc: Banc) => banc.getState().pendingCascade?.participants.find((x) => x.kind === 'maladieDeLEquipage');

  it('le membre tiré au registre prend le profil de son rôle, en camp `pnj`, nommé par son rôle ; la série le frappe, le groupe intact (MDG 79 l.65 ; MDG 77 l.22-97)', () => {
    const { banc, H, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 1);
    expect(membre()).toMatchObject({ creatureId: 'marin', camp: 'neutre', label: 'Timonier' });
    expect(membre().wounds.current).toBeLessThan(membre().wounds.max);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.party).toEqual([H]);
    expect(s.vessel?.crew).toEqual([{ role: 'timonier', count: 15, blessures: [membre().wounds.current] }]);
    expect(presences(s.journal, membre().id)).toEqual([[1, 'assailli', 'Timonier', 'Rats géants'], [-1, 'retourABord', 'Timonier', undefined]]);
    expect(s.journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('dés fixés éteints : les dés du membre tombent sans fenêtre, et le font naître comme sa graine (#7589)', () => {
    const { banc, membre } = serieSurLeMembre({ vehicleId: SANS_VOILE, crew: [{ role: 'timonier', count: 15 }] }, touches, 1);
    expect(voiles(membre())).toEqual(voiles(membreDuBord(banc.getState(), { role: 'timonier', registre: 'crew' }, membre().id, sourceDeLaGraine)));
    expect(banc.getState().journal.flatMap((e) => (e.sorte === 'tirages' ? [[e.ailleurs, e.entrees.length]] : [])).slice(-1)).toEqual([[true, 1]]);
  });

  it('allumés : son dé attend entre le nombre et la série, et la face posée est celle du membre (#7589)', () => {
    const { banc, H } = horsBataille(testScene());
    const avant = desFixes();
    setDesFixes(true);
    try {
      banc.setState({ vessel: { vehicleId: SANS_VOILE, jauges: moralDeTest(), crew: [{ role: 'timonier', count: 15 }], uid: 'navire-1' } });
      applyEffects(banc.getState, banc.setState, [auHasard(op)]);
      avanceEtapeCascade(banc.getState, poseLeMaximum);
      let membre: Combatant | undefined;
      banc.subscribe((e) => { membre ??= e.serieSubie?.membre && structuredClone(e.serieSubie.membre.combattant); });
      avanceEtapeCascade(banc.getState, () => 1);
      const de = banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor];
      expect([de.kind, de.actorId, banc.getState().serieSubie]).toEqual(['naissance', undefined, null]);
      const face = de.de!.forcedRoll === 1 ? 2 : 1;
      avanceEtapeCascade(banc.getState, () => face);
      const ne = garanti(membre, 'membre', 'membre de la série');
      expect(voiles(ne)).not.toEqual(voiles(membreDuBord(banc.getState(), { role: 'timonier', registre: 'crew' }, ne.id, sourceDeLaGraine)));
      expect(banc.getState().party[0].id).toBe(H.id);
    } finally { setDesFixes(avant); }
  });

  it('chaque personne à bord pèse une part égale du tirage, un héros comme un inscrit ; parmi les inscrits, un rôle pèse son compte (MDG 79 l.65, l.69 ; MDG 77 l.11-20)', () => {
    const { banc } = horsBataille(testScene());
    /** Le dé du membre aux `registres`, posé tour à tour sur chacune de ses faces : combien désignent chaque cible. */
    const avant = banc.getState();
    const repartition = (registres: Partial<CampaignVessel>) => {
      const n: Record<string, number> = {};
      let faces = 1;
      for (let face = 1; face <= faces; face++) {
        banc.setState({ ...avant, vessel: { vehicleId: 'cogue', jauges: moralDeTest(), ...registres, uid: 'navire-1' } });
        applyEffects(banc.getState, banc.setState, [auHasard(op)]);
        const de = courante(banc);
        expect(de).toMatchObject({ kind: 'effetDe', worldOwner: true });
        faces = de.de!.spec.sides;
        avanceEtapeCascade(banc.getState, poseSurDeNonTombe(face));
        const etape = courante(banc);
        const poste = etape.meta?.membreDuBord?.poste;
        const k = etape.actorId ? 'heros' : poste && 'role' in poste ? `${poste.role}@${poste.registre}` : '?';
        n[k] = (n[k] ?? 0) + 1;
      }
      return n;
    };
    expect(repartition({ crew: [{ role: 'timonier', count: 3 }, { role: 'chirurgien', count: 1 }] }))
      .toEqual({ heros: 1, 'timonier@crew': 3, 'chirurgien@crew': 1 });
    expect(repartition({ crew: [{ role: 'chirurgien', count: 1 }, { role: 'timonier', count: 29 }] }))
      .toEqual({ heros: 1, 'chirurgien@crew': 1, 'timonier@crew': 29 });
    // Les recueillis sans solde après les salariés.
    expect(repartition({ crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }] }))
      .toEqual({ heros: 1, 'timonier@crew': 2, 'navigateur@recueillisSansSolde': 1 });
  });

  it('à deux héros, chaque face désigne le sien, dans l’ordre du groupe (MDG 79 l.65)', () => {
    const { banc, H } = horsBataille(testScene());
    const party = [H, { ...structuredClone(H), id: 'second' }];
    const designes = [1, 2].map((face) => {
      banc.setState({ party, vessel: null, pendingCascade: null });
      applyEffects(banc.getState, banc.setState, [auHasard(op)]);
      avanceEtapeCascade(banc.getState, poseSurDeNonTombe(face));
      return courante(banc).actorId;
    });
    expect(designes).toEqual([H.id, 'second']);
  });

  it.each<[string, Partial<CampaignVessel> | null]>([['sans inscrit', {}], ['sans navire', null]])('%s, le seul héros à bord est désigné sans dé (MDG 79 l.65)', (_, registres) => {
    const { banc, H } = horsBataille(testScene());
    banc.setState({ vessel: registres && { vehicleId: 'cogue', jauges: moralDeTest(), ...registres, uid: 'navire-1' } });
    applyEffects(banc.getState, banc.setState, [auHasard(op)]);
    expect(courante(banc)).toMatchObject({ kind: 'nombreDAttaquesSubies', actorId: H.id });
  });

  it('`combat-mort-subite` figurants : le membre tombe Inconscient et revient à l’équipage, l’effectif du registre inchangé, sa Blessure inscrite (LDB 18 l.46)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 10);
    expect(membre().conditions, 'l’Inconscient a pour source l’assaillant (#5347)').toContainEqual({ id: 'inconscient', value: 1, sourceId: expect.stringMatching(/^assaillant-/) });
    expect(membre().dead).toBeFalsy();
    const s = banc.getState();
    expect(s.vessel?.crew).toEqual([{ role: 'timonier', count: 15, blessures: [0] }]);
    expect(presences(s.journal, membre().id)).toEqual([[1, 'assailli', 'Timonier', 'Rats géants'], [-1, 'retourABord', 'Timonier', undefined]]);
  });

  // Navigateur : profil « Officier » sans Armure, MDG 77 l.59-70 ; LDB 63 l.30.
  it('`combat-mort-subite` désactivée, Critique mortel : l’effectif perd un membre, son rôle au registre aussi (LDB 18 l.34)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'navigateur', count: 15 }] }, [11, 99, 100, 100, 100], 3, op, { catalogue: composerLeJeu({ regles: { 'combat-mort-subite': 'off' } }) });
    const cascade = garanti(banc.getState().pendingCascade, 'pendingCascade', 'séquence du Critique');
    expect(cascade.participants[cascade.cursor]).toMatchObject({ kind: 'deviation', actorId: membre().id, table: { result: { roll: 100 } } });
    expect(cascade.participants[cascade.cursor].options).toBeUndefined();
    expect(draineCascade(banc.getState)).toEqual(['deviation']);
    expect(membre().dead).toBe(true);
    const s = banc.getState();
    expect(s.serieSubie).toBeNull();
    expect(s.vessel).toMatchObject({ crew: [{ role: 'navigateur', count: 14 }] });
    const coque = navireVise(s)!.coque;
    expect(faitsDe(s.journal).filter((f) => f.genre === 'mort' || f.genre === 'equipage'), 'I-L3.4 : la mort du membre une fois, l’effectif du bord une fois').toEqual([
      expect.objectContaining({ genre: 'mort', cible: membre().id }),
      { genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'mort', valeur: -1, effectif: 15, nominal: 15, role: { id: 'navigateur', nom: 'Navigateur' } }, // 14 inscrits et le héros, sur 15 places (MDG 54 l.21-37)
    ]);
  });

  it('C5-mort — le membre rendu à l’équipage en condition de mort, sans être mort : sa mort constatée une fois, l’effectif du bord une fois (LDB 18 l.34 ; MDG 77 l.11-20)', () => {
    const { banc } = horsBataille(testScene());
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'navigateur', count: 15 }] } });
    const cat = banc.getState().catalogue;
    const poste = { role: 'navigateur', registre: 'crew' } as const;
    const membre = membreDuBord({ vessel: null, catalogue: cat }, poste, 'membre-du-banc', sourceDeLaGraine);
    applyOps(membre, [{ op: 'wounds', amount: membre.wounds.max, ignoreTB: true, ignoreAP: true }], { auteurId: null, idNeuf: banc.getState().forgerUnId });
    applyZeroWounds(membre, null, [], cat);
    poserLEtat(membre, COND.inconscient, 1, cat, { auteur: null });
    membre.criticalWounds = limiteDeCritiques(membre, cat) + 1;
    expect({ dead: membre.dead, mortLente: inDeathCondition(membre, cat) }, 'précondition : en condition de mort, pas encore mort').toEqual({ dead: undefined, mortLente: true });
    banc.getState().ecrireAuJournal(rendreALEquipage(banc.getState, banc.setState, membre, poste));
    const coque = navireVise(banc.getState())!.coque;
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'mort' || f.genre === 'equipage')).toEqual([
      { genre: 'mort', cible: membre.id, camp: 'neutre', cause: 'agonie', valeur: -1 },
      { genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'mort', valeur: -1, effectif: 15, nominal: 15, role: { id: 'navigateur', nom: 'Navigateur' } }, // 14 inscrits et le héros, sur 15 places (MDG 54 l.21-37)
    ]);
    expect(membre.dead).toBe(true);
  });

  it('un recueilli sans solde tiré meurt : l’effectif perd un membre, son rôle aux recueillis aussi (LDB 18 l.34 ; MDG 79 l.176)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }] },
      [11, 99, 100, 100, 100], 3, op, { catalogue: composerLeJeu({ regles: { 'combat-mort-subite': 'off' } }) });
    expect(membre()).toMatchObject({ label: 'Navigateur' });
    expect(draineCascade(banc.getState)).toEqual(['deviation']);
    expect(membre().dead).toBe(true);
    expect(banc.getState().vessel).toMatchObject({ crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [] });
  });

  it('rats géants : la touche qui blesse expose le membre, l’équipage revenu ouvre sa bande de Contraction (MDG 79 l.65 ; LDB 20 l.25)', () => {
    const { banc, membre } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 1, ratsGeants);
    expect(membre().diseaseExposure).toEqual([{ disease: 'fievre-de-test', transmetteur: { groupes: ['maladie'], traits: ['arme', 'maladie'] } }]);
    const bande = bandeDeLEquipage(banc);
    expect(bande?.meta).toEqual(membre().diseaseExposure![0]);
    expect(bande?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
  });

  it('rats : la touche qui blesse n’expose à aucune maladie, aucune bande (MDG 79 l.69)', () => {
    const { banc } = serieSurLeMembre({ crew: [{ role: 'timonier', count: 15 }] }, touches, 1);
    expect(bandeDeLEquipage(banc)).toBeUndefined();
  });

  it('en bataille : refus nommé, aucun état posé', () => {
    const banc = ouvrirLeBanc();
    heroFaceAUnEnnemi(banc, testScene());
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() } });
    const avant = etatTouche(banc.getState());
    expect(() => applyEffects(banc.getState, banc.setState, [auHasard(op)])).toThrow(t('eff.attaquesSubiesSerieEngagee'));
    expect(etatTouche(banc.getState())).toEqual(avant);
  });
});

describe('la série d’attaques subies d’une victoire (#5663)', () => {
  it('une feuille `attaquesSubies` d’`onVictory` part avec la sortie de la victoire : la bataille close, son dé s’ouvre', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    seedBattleRng(4);
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H0', seed: 1 })] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const bataille = banc.getState().battle!;
    const [heros] = bataille.combatants.filter((c) => c.camp === 'groupe');
    for (const c of bataille.combatants) if (c.camp === 'ennemis') { c.traits = (c.traits ?? []).filter((x) => x.id !== 'corruption'); c.dead = true; }
    heros.corruption = 0;
    banc.setState({ battle: { ...bataille, onVictory: flowFromEffects([attaques('heros', heros.id)]) }, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] });
    checkBattleOver(banc.getState, banc.setState);
    expect(banc.getState().pendingVictory).toBeTruthy();
    banc.getState().fenetreFermer('victoire');
    expect(banc.getState().battle).toBeNull();
    expect(banc.getState().pendingCascade?.participants.map((s) => s.kind)).toContain('nombreDAttaquesSubies');
  });
});
