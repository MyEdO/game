/**
 * Les options de Surincantation que la règle des présages ouvre aux Sorts qu'elle nomme : une seule de leur groupe, aux
 * côtés des autres Surincantations, et le symbole que leur Incantation Imparfaite attache à leur cible. VDM 19 l.71-87
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { documentsDe } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { optionsDuLancement } from '../engine/optionsDuLancement';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { composerLeJeu } from '../hote/catalogue';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { codexLookupById } from './codex/registry';
import { aiOvercastPlan } from './combat/incantation';
import { emitMiscastTriggered } from './combat/imparfaite';
import { incantationEnCours } from './etapeDIncantation';
import { refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { emptyScene } from './monde/sceneNeuve';

const REGLE = 'surincantation-des-sorts-d-augure';
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const perdre = (amount: number) => ({ op: 'wounds', amount, ignoreTB: true, ignoreAP: true });
const etat = (id: string) => ({ op: 'condition', id: { id }, value: 1 });
const sort = (nom: string) => sortDeTest(nom, { cn: 2, range: { kind: 'distance', value: 10, unite: 'm' }, target: { kind: 'count', n: 1 }, effects: ops('target', etat('extenue')) } as Partial<SpellData>);
const PRESAGE = sort('presage');
const ORDINAIRE = sort('ordinaire');
const cle = (id: string) => `regles:${REGLE}:${id}`;

function poserLesFixtures(): void {
  poserLesSorts(PRESAGE, ORDINAIRE);
  poserLeDataset('regles', (livre) => livre.map((r) => (r.id !== REGLE ? r : {
    ...r, variants: undefined, surincantationDesSorts: {
      spells: [PRESAGE.id],
      groupes: [{ exclusif: 'groupe', options: [
        { id: 'un', label: 'Un signe', dr: 1, effects: { kind: 'sequence', etapes: [ops('caster', etat('assourdi')), ops('target', perdre(6))] } },
        { id: 'deux', label: 'Deux signes', dr: 3, effects: { kind: 'sequence', etapes: [ops('caster', etat('aveugle')), ops('target', perdre(9))] } },
      ] }],
      imparfaite: [etat('sonne')],
    },
  }) as unknown as EntreeVivante<typeof r>));
}

/** Un lanceur (Langue 85), sa cible à 6 m, en combat. */
function ouvrir() {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(12), characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }], spells: [PRESAGE.id, ORDINAIRE.id],
  });
  const combatants = [lanceur, combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(60) })];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles: {} }) });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('presages'), metresPerTile: 2 }, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  const jeu = banc.getState;
  return { banc, jeu, acteur: (id: string): Combatant => jeu().battle!.combatants.find((c) => c.id === id)! };
}
/** Incante `s` sur la cible, au dé 13 sous 85 : 7 DR. */
function incanter(s: EntreeVivante<SpellData>) {
  const b = ouvrir();
  b.jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(b.jeu, 'cible', { confirm: true });
  jeterLIncantation(b.jeu());
  b.jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(b.jeu()));
  return b;
}

describe('La règle des présages ouvre ses options aux Sorts qu’elle nomme (VDM 19 l.73-87)', () => {
  poserLesFixtures();

  it('au Sort nommé seulement', () => {
    const { acteur, jeu } = ouvrir();
    const offertes = (s: EntreeVivante<SpellData>) => optionsDuLancement(acteur('lanceur'), s as SpellData, jeu().catalogue, undefined, acteur('cible')).flatMap((g) => g.options.map((o) => o.cle));
    expect([offertes(PRESAGE), offertes(ORDINAIRE)]).toEqual([[cle('un'), cle('deux')], []]);
  });

  it('une seule à la fois, sans fermer les autres Surincantations, et jouée sur le lanceur', () => {
    const { jeu, acteur } = incanter(PRESAGE);
    const id = idDeLIncantation(jeu());
    expect(refusDesOptionsDeSurincantation(jeu(), [cle('un'), cle('deux')])?.motif).toBe('surincantationExclusive');
    jeu().jetRegler('cascade', 'optionsDeSurincantation', [cle('deux')], id);
    jeu().jetRegler('cascade', 'surincantationPortee', 1, id);
    expect([incantationEnCours(jeu())?.optionsDeSurincantation, incantationEnCours(jeu())?.overcast?.range]).toEqual([[cle('deux')], 1]);
    jeu().jetValider('cascade');
    draineEtapes(jeu, 10);
    expect(['assourdi', 'aveugle'].map((e) => stacks(acteur('lanceur'), e))).toEqual([0, 1]);
    expect(stacks(acteur('cible'), 'extenue')).toBe(1);
  });

  it('un lanceur mené par le moteur n’en prend qu’une', () => {
    const { acteur, jeu } = ouvrir();
    const jet: CastResult = { cast: true, sl: drFixe(7), niRequired: 2, roll: 10, target: 85, isCritical: false, isFumble: false };
    const plan = aiOvercastPlan(null, acteur('lanceur'), { targetId: 'cible' }, PRESAGE as SpellData, jet, [acteur('lanceur'), acteur('cible')], undefined, undefined, jeu().catalogue);
    expect(plan.optionsDeSurincantation).toHaveLength(1);
  });

  it('la fiche du Sort les montre, et dit qu’une seule se prend', () => {
    const { jeu } = ouvrir();
    const textes = (s: EntreeVivante<SpellData>) => JSON.stringify(codexLookupById('spells', s.id, documentsDe(jeu().catalogue), jeu().catalogue)?.sections ?? []);
    expect(textes(PRESAGE)).toContain('Deux signes');
    expect(textes(PRESAGE)).toContain('Une au choix');
    expect(textes(ORDINAIRE)).not.toContain('Deux signes');
  });
});

describe('L’Incantation Imparfaite d’un Sort de présage (VDM 19 l.75)', () => {
  poserLesFixtures();

  it.each([
    ['sa cible', PRESAGE, ['cible'], [0, 1]], ['le lanceur, sans cible', PRESAGE, undefined, [1, 0]], ['personne pour un autre Sort', ORDINAIRE, ['cible'], [0, 0]],
  ] as const)('attache le symbole à %s', (_, s, targetIds, attendu) => {
    const { banc, jeu, acteur } = ouvrir();
    emitMiscastTriggered(banc.getState, banc.setState, acteur('lanceur'), { sort: s.id, ...(targetIds ? { targetIds: [...targetIds] } : {}) });
    draineEtapes(jeu, 10);
    expect(['lanceur', 'cible'].map((c) => stacks(acteur(c), 'sonne'))).toEqual(attendu);
  });
});
