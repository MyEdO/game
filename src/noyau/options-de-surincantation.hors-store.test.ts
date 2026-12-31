/**
 * Les options de Surincantation à prix fixe, de bout en bout par les verbes du jeu : le lanceur les prend et les rend
 * (`jetRegler('incantation', 'optionsDeSurincantation', …)`) dans le budget commun, le Sort joue ce qu'elles changent et
 * leur prix se paie une fois au lancement ; une option « chaque » se prend plusieurs fois. LDB 47 l.15-17 ; VDM 10 l.203
 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { nomDe } from '../engine/nom';
import type { CastResult } from '../engine/magic';
import { optionsDuLancement } from '../engine/optionsDuLancement';
import type { RuleValue } from '../engine/policy';
import { effectiveTalents } from '../engine/talentsPossedes';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { composerLeJeu } from '../hote/catalogue';
import { elementsDesGestes } from '../hote/elements';
import { fenetreADessiner } from '../hote/gestes';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { aiOvercastPlan } from './combat/incantation';
import { applyCast } from './combat/resolutionDuSort';
import { applyCounterspellOutcome } from './combat/contreSort';
import { effectiveSpellOf, drDeSurincantation } from './combat/surincantation';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { type BattleState } from './etatDeBataille';
import { fenetreDIncantation, refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { lireSave, snapshotSave } from './persistance/save';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const etat = (id: string, plus: object = {}) => ({ op: 'condition', id: { id }, value: 1, ...plus });
const perdre = (amount: number) => ({ op: 'wounds', amount, ignoreTB: true, ignoreAP: true });
const ZONE = { op: 'zone', shape: 'disc', radiusM: 2 };
const option = (id: string, dr: number, champs: object) => ({ id, label: `Option ${id}`, dr, ...champs });
const AVEUGLE_AU_LANCEUR = { kind: 'compare', subject: { who: 'caster', etat: 'aveugle' }, op: '>=', value: 1 };
const sort = (nom: string, surincantation: object[], champs: object = {}): EntreeVivante<SpellData> => sortDeTest(nom, {
  cn: 2, range: { kind: 'distance', value: 10, unite: 'm' }, target: { kind: 'count', n: 1 }, surincantation, ...champs,
} as Partial<SpellData>);

const PAYANT = sort('payant', [
  { price: [perdre(5)], options: [option('aveugle', 1, { effects: ops('target', etat('aveugle')) }), option('assourdi', 2, { effects: ops('target', etat('assourdi')) })] },
  { when: AVEUGLE_AU_LANCEUR, options: [option('ferme', 1, { effects: ops('target', etat('sonne')) })] },
], { effects: { kind: 'sequence', etapes: [ops('target', etat('extenue')), ops('caster', { op: 'heal', amount: 3 })] } });
const A_ECHELLE = sort('a-echelle', [
  { when: AVEUGLE_AU_LANCEUR, echelle: true, price: [perdre(5)] },
  { options: [option('remplace', 2, { remplace: true, effects: ops('target', etat('assourdi')) }), option('plus', 2, { effects: ops('target', etat('sonne')) })] },
], { duration: { kind: 'rounds', value: 3 }, effects: ops('target', etat('aveugle', { valueParDR: { every: 1, amount: 1, de: 'option' } })) });
const CHANGEANT = sort('changeant', [{ options: [
  option('portee', 1, { valeursDuSort: { range: { kind: 'distance', value: 40, unite: 'm' } } }),
  option('cibles', 2, { valeursDuSort: { target: { kind: 'count', n: 3 } } }),
  option('duree', 1, { valeursDuSort: { duration: { kind: 'rounds', value: 9 } } }),
  option('instant', 1, { valeursDuSort: { duration: { kind: 'instant' } } }),
] }], { duration: { kind: 'rounds', value: 3 }, effects: ops('target', etat('aveugle')) });
const DUREE = sort('duree', CHANGEANT.surincantation!, { duration: { kind: 'rounds', value: 3 }, effects: ops('target', { op: 'charMod', characteristic: 'force', mod: -10 }) });
const PROJECTILE = sort('projectile', [{ options: [option('degats', 2, { valeursDuSort: { damage: 9 } })] }], { missile: true, damage: 1, effects: { kind: 'sequence', etapes: [] } });
const EN_ZONE = sort('en-zone', [{ options: [option('nuee', 1, { effects: ops('caster', ZONE) })] }],
  { domain: { id: 'feu' }, duration: { kind: 'rounds', value: 3 }, effects: ops('target', etat('aveugle')) });
const CHER = sort('cher', [{ options: [option('hors', 9, { effects: ops('target', etat('aveugle')) })] }], { cn: 7 });
/** Une option dont le lanceur jette le Test. HEPG 42 l.35 */
const A_EPREUVE = sort('a-epreuve', [{ options: [option('eprouver', 2, { effects: {
  kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', jeteur: 'auteur' }, reussite: ops('target', etat('assourdi')), echec: { kind: 'sequence', etapes: [] },
} })] }], { effects: ops('target', etat('extenue')) });
const SANS_OPTION = sort('sans-option', []);
/** Une option exclusive à côté d'une option qui ne l'est pas. TT 11 l.124 */
const EXCLUSIF = sort('exclusif', [{ exclusif: true, options: [option('seule', 1, { effects: ops('target', etat('sonne')) })] }, { options: [option('autre', 1, { effects: ops('target', etat('assourdi')) })] }]);
const ROUNDS = { duration: { kind: 'rounds', value: 3 } };
const FORCE = { op: 'charMod', characteristic: 'force', mod: 10 };
const REPETE = sort('repete', [{ price: [perdre(5)], options: [
  option('frapper', 1, { chaque: true, effects: ops('target', perdre(3)) }),
  option('assourdir', 2, { chaque: true, max: { bonusOf: 'agilite' }, effects: ops('target', etat('assourdi')) }),
  option('aveugler', 1, { effects: ops('target', etat('aveugle')) }),
] }]);
const PAR_CIBLE = sort('par-cible', [{ options: [option('un-de-plus', 1, { chaque: true, ajoute: { targets: 1 } }), option('trois', 1, { valeursDuSort: { target: { kind: 'count', n: 3 } } })] }],
  { effects: ops('target', etat('aveugle')) });
const PAR_ROUND = sort('par-round', [{ options: [option('plus-long', 1, { chaque: true, ajoute: { duration: 2 } })] }], { ...ROUNDS, effects: ops('target', FORCE) });
const EN_AURA = sort('en-aura', [{ options: [option('plus-large', 1, { chaque: true, ajoute: { zone: { bonusOf: 'agilite' } } })] }],
  { ...ROUNDS, range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 4 }, effects: ops('target', FORCE) });
const CUMULE = (nom: string, champs: object = {}) => sort(nom, [{ options: [
  option('fort', 1, { chaque: true, effects: ops('target', FORCE) }),
  option('peur', 1, { chaque: true, max: 3, effects: ops('target', { op: 'indiceMod', trait: { id: 'peur' }, amount: 1 }) }),
  option('niveau', 1, { chaque: true, effects: ops('target', { op: 'grantTalent', talent: { id: 'seigneur-de-guerre' }, enPlus: 1 }) }),
] }], { ...ROUNDS, effects: ops('target', FORCE, { op: 'grantTrait', trait: { id: 'peur', value: 1 } }, { op: 'grantTalent', talent: { id: 'seigneur-de-guerre' } }), ...champs });
const CUMUL = CUMULE('cumul');
const CUMUL_PRIERE = CUMULE('cumul-priere', { famille: 'invocation' });
const CONDITIONNE = sort('conditionne', [{ when: AVEUGLE_AU_LANCEUR, options: [option('ferme', 1, { chaque: true, effects: ops('target', etat('sonne')) })] }]);
const SORTS = [CUMUL_PRIERE, CONDITIONNE, REPETE, PAR_CIBLE, PAR_ROUND, EN_AURA, CUMUL, SANS_OPTION, PAYANT, A_ECHELLE, CHANGEANT, DUREE, PROJECTILE, EN_ZONE, CHER, A_EPREUVE, EXCLUSIF];
const TALENT = 'fixture-pacte';
const cle = (s: EntreeVivante<SpellData>, ...ids: string[]) => ids.map((id) => `spells:${s.id}:${id}`);
const CLE_DU_TALENT = `talents:${TALENT}:brasier`;

/** Pose les sorts et le Talent de fixture, qui ouvre une zone aux sorts du Feu. */
function poserLesFixtures(): void {
  poserLesSorts(...SORTS);
  poserLeDataset('talents', (livre) => [...livre, {
    id: TALENT, type: 'talents', label: 'Pacte de fixture', max: 1, test: null, specs: [], source: { book: 'livre-de-base', page: 1 },
    surincantation: { domain: { id: 'feu' }, groupes: [{ price: [perdre(1)], options: [option('brasier', 1, { remplace: true, effects: ops('caster', ZONE) })] }] },
  } as unknown as (typeof livre)[number]]);
}

/** Un lanceur (Langue 85, 12 Blessures), une cible à 6 m, une autre à 8 m, une troisième à 24 m, en combat. */
function ouvrirLeCombat(regles: Readonly<Record<string, RuleValue>> = {}) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(12), characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], talents: [{ talentId: TALENT, times: 1 }], spells: SORTS.map((s) => s.id),
  });
  const cible = (id: string, x: number) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y: 4 }, wounds: blessuresDeBase(60) });
  const combatants = [lanceur, cible('cible', 5), cible('proche', 6), cible('loin', 14)];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles }) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('options'), metresPerTile: 2 }, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  return { banc, acteur: (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)! };
}

/** Incante `s` sur la cible au dé `de` (13 sous 85 : 7 DR) ; la fenêtre reste ouverte. */
function jeter(banc: Banc, s: EntreeVivante<SpellData>, de = 13): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', de, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result, 'prémisse : le jet est tombé').toBeTruthy();
}
const ouvrirSur = (s: EntreeVivante<SpellData>, regles?: Readonly<Record<string, RuleValue>>) => {
  const combat = ouvrirLeCombat(regles);
  jeter(combat.banc, s);
  return combat;
};
const prendre = (banc: Banc, ...cles: string[]) => banc.getState().jetRegler('cascade', 'optionsDeSurincantation', cles, idDeLIncantation(banc.getState()));
const prises = (banc: Banc) => incantationEnCours(banc.getState())?.optionsDeSurincantation ?? [];
const refus = (banc: Banc, ...cles: string[]) => refusDesOptionsDeSurincantation(banc.getState(), cles)?.motif ?? null;
const pas = (banc: Banc) => incantationEnCours(banc.getState())?.overcast;
const etapesDePrix = (banc: Banc) => (banc.getState().battle?.log ?? []).filter(({ entree: e }) => e.sorte === 'etapeDuSort' && e.etape.etape === 'prixDeSurincantation').length;

describe('Prendre et rendre une option', () => {
  poserLesFixtures();

  it('la liste est absolue : prise elle joue ses effets après ceux du Sort, rendue elle ne joue plus', () => {
    const { banc, acteur } = ouvrirSur(PAYANT);
    prendre(banc, ...cle(PAYANT, 'assourdi', 'aveugle'));
    expect(prises(banc), 'dans l’ordre de l’offre').toEqual(cle(PAYANT, 'aveugle', 'assourdi'));
    prendre(banc, ...cle(PAYANT, 'assourdi'));
    expect(prises(banc)).toEqual(cle(PAYANT, 'assourdi'));
    banc.getState().jetValider('cascade');
    expect(['extenue', 'aveugle', 'assourdi'].map((id) => stacks(acteur('cible'), id))).toEqual([1, 0, 1]);
  });

  it('« remplace » ne garde rien des effets du Sort et rend les DR de leur échelle', () => {
    const { banc, acteur } = ouvrirSur(A_ECHELLE);
    poserLEtat(acteur('lanceur'), 'aveugle', 1, banc.getState().catalogue);
    banc.getState().jetRegler('cascade', 'surincantationOption', 4, idDeLIncantation(banc.getState()));
    expect(pas(banc)?.option).toBe(4);
    prendre(banc, ...cle(A_ECHELLE, 'remplace'));
    expect([prises(banc), pas(banc)?.option]).toEqual([cle(A_ECHELLE, 'remplace'), 0]);
    expect(fenetreDIncantation(banc.getState())!.surincantation!.axes.map((a) => a.axe)).not.toContain('option');
    banc.getState().jetValider('cascade');
    expect(['aveugle', 'assourdi'].map((id) => stacks(acteur('cible'), id))).toEqual([0, 1]);
  });
});

describe('Une option exclusive (TT 11 l.124)', () => {
  poserLesFixtures();
  const seule = cle(EXCLUSIF, 'seule'), autre = cle(EXCLUSIF, 'autre');

  it('se prend sans autre option ni pas d’axe, dans un ordre comme dans l’autre', () => {
    const { banc } = ouvrirSur(EXCLUSIF);
    expect([refus(banc, ...seule), refus(banc, ...seule, ...autre)]).toEqual([null, 'surincantationExclusive']);
    prendre(banc, ...seule);
    banc.getState().jetRegler('cascade', 'surincantationPortee', 1, idDeLIncantation(banc.getState()));
    expect([prises(banc), pas(banc)?.range ?? 0]).toEqual([seule, 0]);
    prendre(banc);
    banc.getState().jetRegler('cascade', 'surincantationPortee', 1, idDeLIncantation(banc.getState()));
    expect([pas(banc)?.range, refus(banc, ...seule)]).toEqual([1, 'surincantationExclusive']);
  });
});

describe('Une option à Test du lanceur (HEPG 42 l.35)', () => {
  poserLesFixtures();

  it.each([[1, 1], [99, 0]])('au dé %i, l’option joue %i fois ; ses DR sont dépensés dans les deux cas', (de, joue) => {
    const { banc, acteur } = ouvrirSur(A_EPREUVE);
    prendre(banc, ...cle(A_EPREUVE, 'eprouver'));
    expect(drDeSurincantation(acteur('lanceur'), incantationEnCours(banc.getState())!, A_EPREUVE as SpellData, banc.getState().catalogue)).toBe(2);
    banc.getState().jetValider('cascade');
    const tests = draineEtapes(banc.getState, 10, (s) => (s.kind === 'testDeclenche' ? de : undefined)).filter((s) => s.kind === 'testDeclenche');
    expect(tests.map((s) => s.actorId)).toEqual(['lanceur']);
    expect(['extenue', 'assourdi'].map((id) => stacks(acteur('cible'), id))).toEqual([1, joue]);
  });
});

describe('Chaque refus est nommé', () => {
  poserLesFixtures();

  it('jet non lancé', () => {
    const { banc } = ouvrirLeCombat();
    banc.getState().incanterLeSort('lanceur', PAYANT.id);
    cliquerSurLeCombattant(banc.getState, 'cible', { confirm: true });
    expect(refusDesOptionsDeSurincantation(banc.getState(), cle(PAYANT, 'aveugle'))).toEqual({ motif: 'jetFerme', fermeture: 'jetNonLance' });
  });

  it('siège étranger', () => {
    const { banc } = ouvrirSur(PAYANT);
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, ownership: { lanceur: 1 } } });
    expect(refusDesOptionsDeSurincantation(banc.getState(), cle(PAYANT, 'aveugle'))).toEqual({ motif: 'jetFerme', fermeture: 'rangeeTemoin' });
  });

  it('zone déjà posée, option inconnue ou en double, condition non tenue, DR insuffisants', () => {
    const { banc } = ouvrirSur(PAYANT);
    const [aveugle, ferme] = cle(PAYANT, 'aveugle', 'ferme');
    expect([refus(banc, aveugle), refus(banc, 'spells:x:y'), refus(banc, aveugle, aveugle)]).toEqual([null, 'choixHorsBornes', 'choixHorsBornes']);
    expect(refusDesOptionsDeSurincantation(banc.getState(), [ferme])).toEqual({ motif: 'conditionDOptionNonTenue', condition: AVEUGLE_AU_LANCEUR });
    prendre(banc, ferme);
    expect(prises(banc), 'le verbe applique le refus').toEqual([]);
    reglerLIncantation(banc.setState, { zone: { center: { x: 5, y: 4 } } });
    expect(refus(banc, aveugle)).toBe('axeFerme');
  });

  it('un jet manqué n’a aucun DR à dépenser', () => {
    const { banc } = ouvrirLeCombat();
    jeter(banc, PAYANT, 97);
    expect(refus(banc, ...cle(PAYANT, 'aveugle'))).toBe('surincantationEpuisee');
  });

  it('l’échelle d’un groupe à condition se refuse par le même motif', () => {
    const { banc } = ouvrirSur(A_ECHELLE);
    banc.getState().jetRegler('cascade', 'surincantationOption', 2, idDeLIncantation(banc.getState()));
    expect(pas(banc)?.option ?? 0).toBe(0);
    const echelle = fenetreDIncantation(banc.getState())!.crans.find((c) => 'reglage' in c.geste && c.geste.reglage === 'surincantationOption')!;
    expect(echelle.options.map((o) => o.refus?.motif ?? null).slice(0, 2)).toEqual([null, 'conditionDOptionNonTenue']);
  });

  it('l’option d’un Talent s’offre au Sort de son Domaine, et une seconde zone se refuse', () => {
    const { banc, acteur } = ouvrirSur(EN_ZONE);
    const [nuee] = cle(EN_ZONE, 'nuee');
    prendre(banc, nuee);
    expect(refusDesOptionsDeSurincantation(banc.getState(), [nuee, CLE_DU_TALENT])).toEqual({ motif: 'poseEnDouble', pose: 'zone' });
    prendre(banc, CLE_DU_TALENT);
    expect(prises(banc)).toEqual([CLE_DU_TALENT]);
    banc.getState().jetValider('cascade');
    expect([acteur('lanceur').wounds.current, stacks(acteur('cible'), 'aveugle')]).toEqual([11, 0]);
    expect(banc.getState().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'etapeDuSort' && e.etape.etape === 'prixDeSurincantation' ? [e.etape] : [])))
      .toEqual([{ etape: 'prixDeSurincantation', lanceur: { id: 'lanceur', nom: nomDe(acteur('lanceur')) }, source: { kind: 'talent', id: TALENT } }]);
  });
});

describe('Le reste est commun aux options, aux axes et à l’échelle', () => {
  poserLesFixtures();

  it('5 DR de surplus : 2 à l’option, 2 à la Durée, 1 à l’échelle', () => {
    const { banc, acteur } = ouvrirSur(A_ECHELLE);
    poserLEtat(acteur('lanceur'), 'aveugle', 1, banc.getState().catalogue);
    const jeu = banc.getState;
    jeu().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(jeu()));
    expect(refus(banc, ...cle(A_ECHELLE, 'plus')), 'deux pas de Durée ne laissent qu’1 DR').toBe('surincantationEpuisee');
    jeu().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(jeu()));
    prendre(banc, ...cle(A_ECHELLE, 'plus'));
    jeu().jetRegler('cascade', 'surincantationOption', 2, idDeLIncantation(jeu()));
    expect(pas(banc)?.option, '1 DR reste').toBe(0);
    jeu().jetRegler('cascade', 'surincantationOption', 1, idDeLIncantation(jeu()));
    jeu().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(jeu()));
    expect([prises(banc), pas(banc)]).toEqual([cle(A_ECHELLE, 'plus'), { range: 0, zone: 0, duration: 1, targets: 0, damage: 0, option: 1 }]);
    expect(fenetreDIncantation(jeu())!.surincantation!.option).toEqual({ restant: 0, surplus: 5 });
  });
});

describe('Les valeurs du Sort que change une option', () => {
  poserLesFixtures();
  const candidats = (banc: Banc) => fenetreDIncantation(banc.getState())!.surincantation!.cibles?.candidats;

  it('Cible et Portée : trois cibles sans aucun pas, la troisième à la Portée de l’option ; rendue, la Portée ôte la cible lointaine', () => {
    const { banc, acteur } = ouvrirSur(CHANGEANT);
    const jeu = banc.getState;
    prendre(banc, ...cle(CHANGEANT, 'cibles'));
    expect([fenetreDIncantation(jeu())!.surincantation!.cibles?.capacite, candidats(banc)]).toEqual([2, ['proche']]);
    prendre(banc, ...cle(CHANGEANT, 'portee', 'cibles'));
    expect(candidats(banc)).toEqual(['proche', 'loin']);
    jeu().jetRegler('cascade', 'ciblesSupplementaires', ['proche', 'loin'], idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.extraTargetIds).toEqual(['proche', 'loin']);
    prendre(banc, ...cle(CHANGEANT, 'cibles'));
    expect(incantationEnCours(jeu())?.extraTargetIds).toEqual(['proche']);
    prendre(banc, ...cle(CHANGEANT, 'portee', 'cibles'));
    jeu().jetRegler('cascade', 'ciblesSupplementaires', ['proche', 'loin'], idDeLIncantation(jeu()));
    jeu().jetValider('cascade');
    expect(['cible', 'proche', 'loin'].map((id) => stacks(acteur(id), 'aveugle'))).toEqual([1, 1, 1]);
  });

  it('un pas de Cible ajoute la Cible imprimée à celle de l’option (LDB 47 l.15)', () => {
    const { banc } = ouvrirSur(CHANGEANT);
    prendre(banc, ...cle(CHANGEANT, 'cibles'));
    banc.getState().jetRegler('cascade', 'surincantationCibles', 1, idDeLIncantation(banc.getState()));
    expect(fenetreDIncantation(banc.getState())!.surincantation!.cibles?.capacite).toBe(3);
  });

  it('Durée : 9 Rounds, et un pas y ajoute les 3 imprimés', () => {
    const rounds = (pasDeDuree: number, ...cles: string[]) => {
      const { banc, acteur } = ouvrirSur(DUREE);
      if (cles.length) prendre(banc, ...cles);
      if (pasDeDuree) banc.getState().jetRegler('cascade', 'surincantationDuree', pasDeDuree, idDeLIncantation(banc.getState()));
      banc.getState().jetValider('cascade');
      const [effet] = acteur('cible').activeEffects ?? [];
      return effet?.duration.scale === 'rounds' ? effet.duration.left : null;
    };
    const [duree] = cle(DUREE, 'duree');
    expect([rounds(0), rounds(0, duree), rounds(1, duree)]).toEqual([3, 9, 12]);
  });

  it('un axe que l’option ferme rend ses pas', () => {
    const { banc } = ouvrirSur(CHANGEANT);
    banc.getState().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(banc.getState()));
    prendre(banc, ...cle(CHANGEANT, 'instant'));
    expect([prises(banc), pas(banc)?.duration]).toEqual([cle(CHANGEANT, 'instant'), 0]);
  });

  it('Dégâts : le Projectile frappe à ceux de l’option', () => {
    const perdues = (...cles: string[]) => {
      const { banc, acteur } = ouvrirSur(PROJECTILE);
      const avant = acteur('cible').wounds.current;
      if (cles.length) prendre(banc, ...cles);
      banc.getState().jetValider('cascade');
      return avant - acteur('cible').wounds.current;
    };
    expect(perdues(...cle(PROJECTILE, 'degats')) - perdues()).toBe(8);
  });
});

describe('Le prix', () => {
  poserLesFixtures();

  it('se paie une fois pour deux options d’un groupe, avant les effets du Sort', () => {
    const { banc, acteur } = ouvrirSur(PAYANT);
    poserLesBlessures(acteur('lanceur'), { ...acteur('lanceur').wounds, current: 10 });
    prendre(banc, ...cle(PAYANT, 'aveugle', 'assourdi'));
    banc.getState().jetValider('cascade');
    expect(etapesDePrix(banc)).toBe(1);
    expect(acteur('lanceur').wounds.current, '10 − 5, puis le soin de 3 du Sort').toBe(8);
  });

  it('sans option prise, rien ne se paie', () => {
    const { banc } = ouvrirSur(PAYANT);
    banc.getState().jetValider('cascade');
    expect(etapesDePrix(banc)).toBe(0);
  });

  it('une échelle allouée paie le prix de son groupe', () => {
    const { banc, acteur } = ouvrirSur(A_ECHELLE);
    poserLEtat(acteur('lanceur'), 'aveugle', 1, banc.getState().catalogue);
    banc.getState().jetRegler('cascade', 'surincantationOption', 1, idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    expect([etapesDePrix(banc), acteur('lanceur').wounds.current]).toEqual([1, 7]);
  });

  it.each([['manqué', { cast: false }], ['contré', { cast: false, dispelled: true }]] as const)('d’un Sort %s ne se paie pas', (_nom, issue) => {
    const { banc, acteur } = ouvrirSur(PAYANT);
    prendre(banc, ...cle(PAYANT, 'aveugle'));
    const pc = incantationEnCours(banc.getState())!;
    reglerLIncantation(banc.setState, { result: { ...pc.result!, ...issue } });
    banc.getState().jetValider('cascade');
    expect([etapesDePrix(banc), acteur('lanceur').wounds.current]).toEqual([0, 12]);
  });
});

describe('Une option « chaque » se prend plusieurs fois (LDB 47 l.17 ; LDB 43 l.20)', () => {
  poserLesFixtures();
  const effetDe = (c: Combatant) => c.activeEffects!.find((e) => e.characteristic === 'force')!;

  it('joue ses effets une fois par prise, dans un seul budget, pour un seul prix', () => {
    const { banc, acteur } = ouvrirSur(REPETE);
    prendre(banc, ...cle(REPETE, 'assourdir', 'frapper', 'frapper'));
    expect(prises(banc)).toEqual(cle(REPETE, 'frapper', 'frapper', 'assourdir'));
    expect(fenetreDIncantation(banc.getState())!.surincantation!.option).toEqual({ restant: 1, surplus: 5 });
    banc.getState().jetValider('cascade');
    expect([60 - acteur('cible').wounds.current, stacks(acteur('cible'), 'assourdi'), etapesDePrix(banc)]).toEqual([6, 1, 1]);
  });

  it('refuse la prise au-delà du maximum lu sur le lanceur, celle que les DR ne paient pas, et la seconde sans « chaque »', () => {
    const { banc, acteur } = ouvrirSur(REPETE);
    const [frapper, assourdir, aveugler] = cle(REPETE, 'frapper', 'assourdir', 'aveugler');
    acteur('lanceur').characteristics.agilite = 10;
    expect([refus(banc, assourdir), refus(banc, assourdir, assourdir), refus(banc, aveugler, aveugler)]).toEqual([null, 'choixHorsBornes', 'choixHorsBornes']);
    acteur('lanceur').characteristics.agilite = 20;
    expect([refus(banc, assourdir, assourdir), refus(banc, frapper, frapper, frapper, frapper, frapper)]).toEqual([null, null]);
    expect(refus(banc, assourdir, assourdir, frapper, frapper)).toBe('surincantationEpuisee');
  });

  it('juge la condition de son groupe sur chaque prise ajoutée, jamais sur une prise rendue', () => {
    const { banc, acteur } = ouvrirSur(CONDITIONNE);
    const [k] = cle(CONDITIONNE, 'ferme');
    poserLEtat(acteur('lanceur'), 'aveugle', 1, banc.getState().catalogue);
    prendre(banc, k, k);
    retirerLEtat(acteur('lanceur'), 'aveugle', 1, banc.getState().catalogue);
    expect([refus(banc, k), refus(banc, k, k, k)]).toEqual([null, 'conditionDOptionNonTenue']);
  });

  it('« ajoute » une cible par prise, après « valeursDuSort » ; un pas de Cible ajoute la Cible imprimée', () => {
    const { banc, acteur } = ouvrirSur(PAR_CIBLE);
    const capacite = () => fenetreDIncantation(banc.getState())!.surincantation!.cibles?.capacite;
    prendre(banc, ...cle(PAR_CIBLE, 'un-de-plus', 'un-de-plus', 'trois'));
    expect(capacite()).toBe(4);
    banc.getState().jetRegler('cascade', 'surincantationCibles', 1, idDeLIncantation(banc.getState()));
    expect(capacite()).toBe(5);
    banc.getState().jetRegler('cascade', 'surincantationCibles', 0, idDeLIncantation(banc.getState()));
    prendre(banc, ...cle(PAR_CIBLE, 'un-de-plus'));
    banc.getState().jetRegler('cascade', 'ciblesSupplementaires', ['proche'], idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    expect(['cible', 'proche'].map((id) => stacks(acteur(id), 'aveugle'))).toEqual([1, 1]);
  });

  it('« ajoute » des Rounds par prise ; un pas de Durée ajoute la Durée imprimée', () => {
    const { banc, acteur } = ouvrirSur(PAR_ROUND);
    prendre(banc, ...cle(PAR_ROUND, 'plus-long', 'plus-long'));
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    expect(effetDe(acteur('cible')).duration).toEqual({ scale: 'rounds', left: 3 + 2 * 2 + 3 });
  });

  it('« ajoute » des mètres de Zone d’Effet par prise : le gabarit, ceux qu’il couvre et la zone que porte l’effet du Sort', () => {
    const { banc, acteur } = ouvrirLeCombat();
    acteur('lanceur').characteristics.agilite = 20;
    jeter(banc, EN_AURA);
    const cote = () => (fenetreDIncantation(banc.getState())!.zone!.forme as { cote: number }).cote;
    expect(cote(), 'rayon imprimé de 4 m').toBe(5);
    prendre(banc, ...cle(EN_AURA, 'plus-large'));
    expect(cote()).toBe(7);
    banc.getState().jetRegler('cascade', 'surincantationZone', 1, idDeLIncantation(banc.getState()));
    expect(cote(), '4 m, 2 m d’option, 4 m imprimés').toBe(11);
    banc.getState().jetValider('cascade');
    expect(['cible', 'proche', 'loin'].map((id) => effectiveChar(acteur(id), 'force') - acteur(id).characteristics.force)).toEqual([10, 10, 0]);
    expect((effetDe(acteur('cible')).spell as { zde?: object }).zde).toEqual({ diametreM: 20, rayonM: 10 });
  });

  it.each([['Sort', CUMUL], ['Miracle', CUMUL_PRIERE]])('%s : les bonus, l’Indice et les niveaux d’un même lancer se somment', (_nom, s) => {
    const { banc, acteur } = ouvrirSur(CUMUL);
    const surincante = { ...incantationEnCours(banc.getState())!, spellId: s.id, optionsDeSurincantation: cle(s, 'fort', 'peur', 'peur', 'niveau', 'niveau') as never };
    const force = () => effectiveChar(acteur('cible'), 'force') - acteur('cible').characteristics.force;
    banc.setState({ ...incantationPosee(surincante) });
    banc.getState().jetValider('cascade');
    const cible = acteur('cible');
    expect([force(), cible.traits!.filter((t) => t.id === 'peur').map((t) => t.value), effectiveTalents(cible).find((t) => t.talentId === 'seigneur-de-guerre')?.times])
      .toEqual([20, [3], 3]);
  });

  it('deux lancers ne se somment pas : le meilleur reste (LDB 46 l.122 ; LDB 40 l.19)', () => {
    for (const s of [CUMUL, CUMUL_PRIERE]) {
      const { banc, acteur } = ouvrirLeCombat();
      for (const fois of [2, 1]) {
        const lanceur = acteur('lanceur');
        applyCast(banc.getState, banc.setState, PASSE, lanceur, [acteur('cible')],
          effectiveSpellOf({ spellId: s.id, optionsDeSurincantation: cle(s, ...Array.from({ length: fois }, () => 'fort'), 'niveau') as never }, lanceur, banc.getState().catalogue)!,
          { cast: true, sl: drFixe(7), niRequired: 2, roll: 13, target: 85, isCritical: false, isFumble: false }, false, undefined,
          { optionsDeSurincantation: cle(s, 'fort') as never });
      }
      expect([effectiveChar(acteur('cible'), 'force') - acteur('cible').characteristics.force, effectiveTalents(acteur('cible')).find((t) => t.talentId === 'seigneur-de-guerre')?.times], s.id)
        .toEqual([20, 2]);
    }
  });
});

describe('Un jet qui change remet les options à zéro', () => {
  poserLesFixtures();

  it('le dé réécrit, dont la touche du Projectile se recalcule sans option', () => {
    const { banc, acteur } = ouvrirSur(PROJECTILE);
    acteur('lanceur').fortune = 1;
    const jeu = banc.getState;
    jeu().jetAjouterUnDR('cascade', idDeLIncantation(jeu()));
    const sansOption = incantationEnCours(jeu())!.result!.damage;
    prendre(banc, ...cle(PROJECTILE, 'degats'));
    jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
    expect([prises(banc), incantationEnCours(jeu())!.result!.damage]).toEqual([[], sansOption! - 1]);
  });

  it('l’effet d’Incantation Critique changé', () => {
    const { banc } = ouvrirLeCombat();
    jeter(banc, PAYANT, 11);
    banc.getState().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(banc.getState()));
    prendre(banc, ...cle(PAYANT, 'aveugle'));
    expect(prises(banc), 'prémisse').toHaveLength(1);
    banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState()));
    expect(prises(banc)).toEqual([]);
  });

  it('le +1 DR', () => {
    const { banc, acteur } = ouvrirSur(PAYANT);
    acteur('lanceur').fortune = 1;
    prendre(banc, ...cle(PAYANT, 'aveugle'));
    banc.getState().jetAjouterUnDR('cascade', idDeLIncantation(banc.getState()));
    expect([incantationEnCours(banc.getState())?.result?.sl, prises(banc)]).toEqual([8, []]);
  });

  it('le Contre-sort, touche du Projectile comprise', () => {
    const { banc, acteur } = ouvrirSur(PROJECTILE);
    const avant = incantationEnCours(banc.getState())!.result!.damage!;
    prendre(banc, ...cle(PROJECTILE, 'degats'));
    applyCounterspellOutcome(banc.getState, banc.setState, acteur('proche'), { dispelled: false, drDuSort: drFixe(5), log: 'contre' } as never);
    expect([prises(banc), incantationEnCours(banc.getState())!.result!.damage]).toEqual([[], avant - 2]);
  });
});

describe('Le moteur prend l’option qui gagne le plus par DR (aiOvercastPlan)', () => {
  poserLesFixtures();
  const jet: CastResult = { cast: true, sl: drFixe(7), niRequired: 2, roll: 10, target: 85, isCritical: false, isFumble: false };
  const heros = combattantDeTest({ id: 'h1', label: 'h1', camp: 'groupe', pos: { x: 1, y: 0 } });
  const plan = (blessures: number, groupes: object[], champs: object = {}, pool: Combatant[] = [heros]) => {
    const ia = combattantDeTest({ id: 'ia', label: 'IA', camp: 'ennemis', pos: { x: 0, y: 0 }, wounds: blessuresDeBase(blessures) });
    return aiOvercastPlan(null, ia, { targetId: 'h1' }, sort('ia', groupes, { effects: ops('target', etat('extenue')), ...champs }) as SpellData, jet, [ia, ...pool]);
  };
  const FRAPPE = (dr: number, degats: number, id = 'frappe') => option(id, dr, { effects: ops('target', perdre(degats)) });
  const CLES = (...ids: string[]) => cle(sort('ia', []), ...ids);

  it('prend l’option payable, écarte celle dont le prix le met à 0 Blessure', () => {
    const groupes = [{ price: [perdre(5)], options: [FRAPPE(2, 20)] }];
    expect([plan(12, groupes), plan(5, groupes)]).toEqual([{ optionsDeSurincantation: CLES('frappe') }, {}]);
  });

  it('laisse une option exclusive, qui se paie de toutes les autres', () => {
    expect(plan(12, [{ exclusif: true, options: [FRAPPE(1, 20, 'seule')] }, { options: [FRAPPE(2, 5)] }])).toEqual({ optionsDeSurincantation: CLES('frappe') });
  });

  it('juge sa survie au pire des dés du prix', () => {
    const groupes = [{ price: [{ ...perdre(1), amount: { dice: { n: 1, sides: 10 } } }], options: [FRAPPE(2, 30)] }];
    expect([plan(11, groupes), plan(10, groupes)]).toEqual([{ optionsDeSurincantation: CLES('frappe') }, {}]);
  });

  it('n’alloue l’échelle à prix que si elle gagne plus qu’elle ne coûte, sauf prix déjà dû par une option prise', () => {
    const echelle = (parPalier: number, groupe: object = {}, prix = 11) => plan(60, [{ echelle: true, price: [perdre(prix)], ...groupe }],
      { effects: ops('target', { ...perdre(1), parDR: { every: 1, amount: parPalier, de: 'option' } }) });
    expect([echelle(1), echelle(3), echelle(1, {}, 4)].map((p) => p.overcast?.option ?? 0)).toEqual([0, 5, 5]);
    expect(echelle(1, { options: [FRAPPE(1, 30)] })).toMatchObject({ optionsDeSurincantation: CLES('frappe'), overcast: { option: 4 } });
  });

  it('écarte l’option dont le prix passe le gain, la condition non tenue et l’option hors de portée', () => {
    expect(plan(60, [{ price: [perdre(30)], options: [FRAPPE(2, 8)] }])).toEqual({});
    expect(plan(60, [{ when: AVEUGLE_AU_LANCEUR, options: [FRAPPE(2, 8)] }])).toEqual({});
    expect(plan(60, [{ options: [FRAPPE(6, 20)] }])).toEqual({});
  });

  it('prend la meilleure par DR tant qu’il en reste, puis alloue le reste aux axes', () => {
    const groupes = [{ options: [FRAPPE(5, 12, 'lourde'), FRAPPE(2, 8, 'vive')] }];
    expect(plan(60, groupes)).toEqual({ optionsDeSurincantation: CLES('vive') });
    expect(plan(60, groupes, { duration: { kind: 'rounds', value: 3 } }))
      .toEqual({ optionsDeSurincantation: CLES('vive'), overcast: { range: 0, zone: 0, duration: 1, targets: 0, damage: 0, option: 0 }, extraTargetIds: [] });
  });

  it('reprend une option « chaque » tant qu’elle gagne et que les DR la paient, sous son maximum', () => {
    const chaque = (max?: number) => plan(60, [{ options: [{ ...FRAPPE(2, 8), chaque: true, ...(max ? { max } : {}) }] }]);
    expect([chaque(), chaque(1)]).toEqual([{ optionsDeSurincantation: CLES('frappe', 'frappe') }, { optionsDeSurincantation: CLES('frappe') }]);
  });

  it('prend sans un DR l’option gratuite qui gagne, autant de fois que son maximum l’admet, et laisse celle qui coûte plus qu’elle ne vaut', () => {
    const gratuite = (degats: number, champs: object = {}, prix: object[] = []) => plan(60, [{ price: prix, options: [{ ...FRAPPE(0, degats), ...champs }] }]).optionsDeSurincantation;
    expect([gratuite(8), gratuite(8, { chaque: true, max: 2 }), gratuite(8, {}, [perdre(30)]), gratuite(8, { remplace: true })])
      .toEqual([CLES('frappe'), CLES('frappe', 'frappe'), undefined, CLES('frappe')]);
  });

  it('une option qui élargit la Zone d’Effet se juge sur ceux qu’elle couvre depuis le centre choisi', () => {
    const zone = (metres: number) => ({ target: { kind: 'area', span: 'radius', metres } });
    const autre = combattantDeTest({ id: 'h2', label: 'h2', camp: 'groupe', pos: { x: 4, y: 0 } });
    const ia = combattantDeTest({ id: 'ia', label: 'IA', camp: 'ennemis', pos: { x: 0, y: 5 } });
    const large = sort('ia', [{ options: [option('large', 2, { valeursDuSort: zone(8) })] }], { ...zone(2), effects: ops('target', etat('extenue')) }) as SpellData;
    const pris = (pool: Combatant[]) => aiOvercastPlan(null, ia, { targetId: 'ia', zone: { center: null, autoCenter: { x: 1, y: 0 } } }, large, jet, [ia, ...pool]).optionsDeSurincantation;
    expect([pris([heros, autre]), pris([heros])]).toEqual([CLES('large'), undefined]);
    const siens = ['a1', 'a2'].map((id, k) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x: 3 + k, y: 1 } }));
    expect(pris([heros, autre, ...siens]), 'tir ami').toBeUndefined();
  });

  it('une option de Cible désigne ses cibles sans pas', () => {
    const autres = ['h2', 'h3'].map((id, k) => combattantDeTest({ id, label: id, camp: 'groupe', pos: { x: 2 + k, y: 0 } }));
    expect(plan(60, [{ options: [option('trois', 5, { valeursDuSort: { target: { kind: 'count', n: 3 } } })] }], {}, [heros, ...autres]))
      .toMatchObject({ optionsDeSurincantation: CLES('trois'), overcast: { targets: 0 }, extraTargetIds: ['h2', 'h3'] });
  });
});

describe('La fenêtre', () => {
  poserLesFixtures();

  it('une ligne par option : libellé, coût, effet et prix, et la raison de son refus', () => {
    const { banc } = ouvrirSur(PAYANT);
    prendre(banc, ...cle(PAYANT, 'aveugle'));
    const { options } = fenetreDIncantation(banc.getState())!;
    expect(options!.libelle).toBe('Options de Surincantation');
    expect(options!.options.map((o) => [o.valeur, o.refus?.motif ?? null])).toEqual([
      [[], null], [cle(PAYANT, 'aveugle', 'assourdi'), null], [cle(PAYANT, 'aveugle', 'ferme'), 'conditionDOptionNonTenue'],
    ]);
    expect(options!.options[0].libelle).toMatch(/^Option aveugle \(\+1 DR\) : .*Aveuglé.* ; prix : .*5.*$/);
    const geste = fenetreADessiner(banc.getState())!.gestes.find((g) => g.cle === 'jetRegler@cascade#optionsDeSurincantation')!;
    expect(geste).toMatchObject({ rendu: 'selection', ouvert: true });
    expect(geste.arguments.find((a) => a.valeurs)!.valeurs!.map((v) => v.refus)).toEqual([null, null, expect.stringContaining('Condition non tenue par le lanceur')]);
  });

  it('une option « chaque » s’ajoute et se retire d’une unité, et dit ses prises et son maximum', () => {
    const { banc, acteur } = ouvrirSur(REPETE);
    acteur('lanceur').characteristics.agilite = 20;
    const lignes = () => fenetreDIncantation(banc.getState())!.options!.options.map((o) => [o.valeur, o.libelle.split(' : ')[0], o.refus?.motif ?? null]);
    const [f, s, a] = cle(REPETE, 'frapper', 'assourdir', 'aveugler');
    expect(lignes()).toEqual([[[f], '+1 Option frapper (pour chaque +1 DR) [0]', null], [[s], '+1 Option assourdir (pour chaque +2 DR) [0 / 2]', null], [[a], 'Option aveugler (+1 DR)', null]]);
    prendre(banc, f, s, s);
    expect(lignes()).toEqual([
      [[f, s, s, f], '+1 Option frapper (pour chaque +1 DR) [1]', 'surincantationEpuisee'], [[s, s], '−1 Option frapper [1]', null],
      [[f, s, s, s], '+1 Option assourdir (pour chaque +2 DR) [2 / 2]', 'choixHorsBornes'], [[f, s], '−1 Option assourdir [2 / 2]', null],
      [[f, s, s, a], 'Option aveugler (+1 DR)', 'surincantationEpuisee'],
    ]);
    const element = elementsDesGestes(fenetreADessiner(banc.getState())!.gestes).find((e) => e.id === 'jetRegler@cascade#optionsDeSurincantation') as { valeurs: { presse: boolean; id: string }[] };
    expect(element.valeurs.map((v) => v.presse)).toEqual([false, true, false, true, false]);
    expect(new Set(element.valeurs.map((v) => v.id)).size).toBe(5);
  });

  it('s’ouvre sur une option hors de portée, sans DR de surplus', () => {
    const { banc } = ouvrirSur(CHER);
    const f = fenetreDIncantation(banc.getState())!;
    expect(f.surincantation).toMatchObject({ option: { restant: 0, surplus: 0 } });
    expect(f.options!.options.map((o) => o.refus)).toEqual([{ motif: 'surincantationEpuisee' }]);
  });

  it('un Sort sans option n’offre pas le réglage', () => {
    const { banc } = ouvrirSur(SANS_OPTION);
    expect(fenetreDIncantation(banc.getState())!.options).toBeNull();
    const gestes = fenetreADessiner(banc.getState())!.gestes.filter((g) => g.cle.startsWith('jetRegler@cascade#') && g.ouvert);
    expect(gestes.map((g) => g.cle)).toContain('jetRegler@cascade#surincantationPortee');
    expect(gestes.map((g) => g.cle)).not.toContain('jetRegler@cascade#optionsDeSurincantation');
  });
});

describe('Sauvegarde et coop', () => {
  poserLesFixtures();

  it('les prises répétées passent la sauvegarde et l’instantané', () => {
    const { banc } = ouvrirSur(REPETE);
    const deux = cle(REPETE, 'frapper', 'frapper');
    prendre(banc, ...deux);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23T00:00:00.000Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    expect([incantationEnCours(lue.data)?.optionsDeSurincantation, incantationEnCours(appliquerLInstantane(instantaneDeLaCoop(banc.getState()), etatInitialDuJeu()).etat)?.optionsDeSurincantation]).toEqual([deux, deux]);
  });

  it('un lancement avec options se sauve, se relit et passe à l’invité', () => {
    const { banc } = ouvrirSur(PAYANT);
    prendre(banc, ...cle(PAYANT, 'aveugle', 'assourdi'));
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-23T00:00:00.000Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    expect(incantationEnCours(lue.data)?.optionsDeSurincantation).toEqual(cle(PAYANT, 'aveugle', 'assourdi'));
    expect(incantationEnCours(appliquerLInstantane(instantaneDeLaCoop(banc.getState()), etatInitialDuJeu()).etat)?.optionsDeSurincantation).toEqual(cle(PAYANT, 'aveugle', 'assourdi'));
  });

  it('la clé d’une option nomme son porteur', () => {
    const { banc, acteur } = ouvrirLeCombat();
    expect(optionsDuLancement(acteur('lanceur'), EN_ZONE as SpellData, banc.getState().catalogue).map((g) => g.source)).toEqual([{ kind: 'sort', id: EN_ZONE.id }, { kind: 'talent', id: TALENT }]);
  });
});
