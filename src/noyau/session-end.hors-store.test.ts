/**
 * La fin de séance, ouverte par le scénario (Effet `sessionEnd`, #5295) : chaque case est un choix du siège MJ de la
 * fenêtre `finDeSeance` (`fenetreChoisir('finDeSeance', axe, valeur[, héros])`), ouverte par le modèle de progression des
 * héros, fermée sans MJ, que `fenetreValider('finDeSeance')` applique, puis la Chance se restaure. LDB 05 l.793-841 ;
 * LDB 17 l.41, l.81 ; CRB 017 l.23-25, l.70 ; CRB 116 l.35
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, refusAuSiegeDuMonde, type Banc } from './banc.testkit';
import { initialNet, type NetState } from './etat';
import { applyEffects } from './combatEffects';
import { intentAllowedFor } from './netOwnership';
import { libelleDeLaFermeture } from './libelles';
import { herosDeScenario, groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { resolveMax } from '../engine/talentEffects';
import { t } from '../i18n';
import { humanizeRefus } from './codex/humanize';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { AxeDuGroupe, AxeDuHerosDeLaSeance } from '../engine/modeleDeProgression';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le scénario termine la séance : l'Effet `sessionEnd`. */
const finDeSeanceDuScenario = (): void => { applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]); };
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernierTexte = (): string | undefined => banc.getState().refus?.texte;
/** Solo, le MJ au siège 0. */
const SOLO_AVEC_MJ: NetState = { ...initialNet(), gmSeat: 0 };

describe('fenetreValider(\'finDeSeance\') (LDB 05 / LDB 17)', () => {
  beforeEach(() => { banc.setState({ party: [], journal: [], flags: {}, net: SOLO_AVEC_MJ }); });

  it('octroie +50/+500 PX d’Ambition (perso + groupe à chaque héros), puis ferme la fin de séance', () => {
    const a = herosDeScenario(idsDeTest, 'soldat'); a.xp = 0;
    const b = herosDeScenario(idsDeTest, 'tueur'); b.xp = 0;
    banc.setState({ party: [a, b] });
    finDeSeanceDuScenario();
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleCourte', true, a.id);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleLongue', true, a.id);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionLongue', true);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionLongue', false);
    banc.getState().fenetreValider('finDeSeance');
    const st = banc.getState();
    expect(st.party.find((h) => h.id === a.id)!.xp).toBe(50 + 500 + 50); // perso court + long + groupe court
    expect(st.party.find((h) => h.id === b.id)!.xp).toBe(50); // groupe court seulement
    expect(st.finDeSeance).toBeNull();
  });

  it('regagne 1 Point de Détermination pour un héros ayant agi selon sa Motivation (plafonné)', () => {
    const a = herosDeScenario(idsDeTest, 'tueur'); a.resolve = 0;
    banc.setState({ party: [a] });
    finDeSeanceDuScenario();
    banc.getState().fenetreChoisir('finDeSeance', 'motivation', true, a.id);
    banc.getState().fenetreValider('finDeSeance');
    const h = banc.getState().party.find((x) => x.id === a.id)!;
    expect(h.resolve).toBe(Math.min(resolveMax(h), 1));
  });

  it('restaure la Chance du groupe au niveau du Destin', () => {
    const a = herosDeScenario(idsDeTest, 'soldat');
    if (a.fate != null) a.fortune = 0; // dépensée
    banc.setState({ party: [a] });
    finDeSeanceDuScenario();
    banc.getState().fenetreValider('finDeSeance');
    const h = banc.getState().party.find((x) => x.id === a.id)!;
    if (h.fate != null) expect(h.fortune).toBe(h.fate);
  });
});

describe('fin de séance par le modèle de chaque héros (CRB 017 l.23-25, l.70 ; LDB 05 l.795-841)', () => {
  beforeEach(() => { banc.setState({ party: [], journal: [], flags: {}, net: SOLO_AVEC_MJ }); });
  /** Les valeurs de la case `axe` (du héros `pid`) que l'état ouvre. */
  const valeurs = (axe: AxeDuGroupe | AxeDuHerosDeLaSeance, pid?: string) => reglageDuChoixDeFenetre(banc.getState(), 'finDeSeance', axe, pid).valeurs ?? [];
  /** Un héros 5e. */
  const heros5e = (cle: Parameters<typeof herosDeScenario>[1]) => ({ ...herosDeScenario(idsDeTest, cle), progression: '5e' as const, xp: 0, fate: 2 });

  it('héros 5e : progrès réel +50, Ambition accomplie +250, les deux cumulées ; Ambition de groupe accomplie +1 Destin sans PX ; ni court terme ni Motivation', () => {
    const a = heros5e('soldat');
    const b = heros5e('tueur');
    banc.setState({ party: [a, b] });
    finDeSeanceDuScenario();
    expect([valeurs('ambitionCourte'), valeurs('ambitionPersonnelleCourte', a.id), valeurs('motivation', a.id)], 'fermées au héros 5e').toEqual([[], [], []]);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleProgres', true, a.id);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleLongue', true, a.id);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionPersonnelleLongue', true, b.id);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionLongue', true);
    banc.getState().fenetreValider('finDeSeance');
    const h = (id: string) => banc.getState().party.find((x) => x.id === id)!;
    expect([h(a.id).xp, h(b.id).xp]).toEqual([50 + 250, 250]);
    expect([h(a.id).fate, h(b.id).fate]).toEqual([3, 3]);
  });

  it('groupe mixte 4e et 5e : chaque héros lit la case du groupe sur son modèle', () => {
    const q = herosDeScenario(idsDeTest, 'soldat'); q.xp = 0; q.fate = 2;
    const c = heros5e('tueur');
    banc.setState({ party: [q, c] });
    finDeSeanceDuScenario();
    expect(valeurs('ambitionCourte').length, 'ouverte par le héros 4e').toBe(2);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionLongue', true);
    banc.getState().fenetreValider('finDeSeance');
    const h = (id: string) => banc.getState().party.find((x) => x.id === id)!;
    expect({ '4e': [h(q.id).xp, h(q.id).fate], '5e': [h(c.id).xp, h(c.id).fate] }).toEqual({ '4e': [550, 2], '5e': [0, 3] });
  });

  it('ecrireLHistorique refuse sur un héros 5e le champ que son modèle n’ouvre pas, et le dit', () => {
    const a = heros5e('soldat');
    banc.setState({ party: [a] });
    banc.getState().ecrireLHistorique(a.id, { ambitionShort: 'Survivre' });
    expect(dernierTexte()).toBe(humanizeRefus({ motif: 'champFerme' }));
    expect(banc.getState().party[0].details?.ambitionShort).toBeUndefined();
    banc.getState().ecrireLHistorique(a.id, { ambitionLong: 'Régner' });
    expect(banc.getState().party[0].details?.ambitionLong).toBe('Régner');
  });
});

describe('sans siège MJ, le scénario décide de la séance : personne ne coche (#5295)', () => {
  const coop: NetState = { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [1, 1, 0, 0] };
  it.each([['solo', initialNet()], ['coop', coop]] as const)('%s : chaque case se refuse et se dit ; « Terminer la séance » restaure la Chance, sans PX ni Détermination', (_regime, net) => {
    const a = herosDeScenario(idsDeTest, 'tueur'); a.xp = 0; a.resolve = 0;
    if (a.fate != null) a.fortune = 0;
    banc.setState({ party: [a], journal: [], net: { ...net, ownership: { [a.id]: 0 } } });
    finDeSeanceDuScenario();
    for (const axe of ['ambitionCourte', 'ambitionLongue'] as const) {
      banc.getState().fenetreChoisir('finDeSeance', axe, true);
      expect(dernierTexte(), axe).toBe(t('finDeSeance.refus.sansMJ'));
    }
    for (const axe of ['ambitionPersonnelleCourte', 'ambitionPersonnelleLongue', 'motivation'] as const) {
      banc.getState().fenetreChoisir('finDeSeance', axe, true, a.id);
      expect(dernierTexte(), axe).toBe(t('finDeSeance.refus.sansMJ'));
    }
    expect(banc.getState().finDeSeance).toEqual({ heros: {}, groupe: {} });
    banc.getState().fenetreValider('finDeSeance');
    const h = banc.getState().party.find((x) => x.id === a.id)!;
    expect(banc.getState().finDeSeance).toBeNull();
    expect([h.xp, h.resolve]).toEqual([0, 0]);
    if (h.fate != null) expect(h.fortune).toBe(h.fate);
  });
});

describe('les cases de la fin de séance : celles du groupe sans héros, celles d’un héros sur sa rangée, au siège MJ', () => {
  /** Coop : l'hôte (siège 0) et un invité (siège 1), un héros chacun, le MJ au siège `gmSeat`, la fin de séance ouverte. */
  function seance(gmSeat = 0): { a: string; b: string } {
    const [a, b] = groupeDeScenario(idsDeTest, 'soldat', 'tueur');
    banc.setState({ party: [a, b], net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat, seatNames: { 0: 'Hôte', 1: 'Invité' }, ownership: { [a.id]: 0, [b.id]: 1 }, slots: [1, 1, 0, 0] } });
    finDeSeanceDuScenario();
    return { a: a.id, b: b.id };
  }

  it('une case de héros sans héros, une case du groupe sur un héros : refusées et dites', () => {
    const { a } = seance();
    banc.getState().fenetreChoisir('finDeSeance', 'motivation', true);
    expect(dernierTexte()).toBe(t('choix.refus.rangee'));
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true, a);
    expect(dernierTexte()).toBe(t('choix.refus.rangee'));
    expect(banc.getState().finDeSeance).toEqual({ heros: {}, groupe: {} });
  });

  it('MJ à l’hôte : il coche pour chaque héros, celui de l’invité compris ; l’invité ne coche rien', () => {
    const { b } = seance();
    expect([0, 1].filter((x) => intentAllowedFor(banc.getState(), x, 'fenetreChoisir', ['finDeSeance', 'motivation', true, b])), 'le héros de l’invité').toEqual([0]);
    expect([0, 1].filter((x) => intentAllowedFor(banc.getState(), x, 'fenetreChoisir', ['finDeSeance', 'ambitionCourte', true])), 'le groupe').toEqual([0]);
    banc.getState().fenetreChoisir('finDeSeance', 'motivation', true, b);
    expect(banc.getState().finDeSeance?.heros[b]).toEqual({ motivation: true });
    banc.setState({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1 } });
    banc.getState().fenetreChoisir('finDeSeance', 'motivation', false, b);
    expect(dernierTexte()).toBe(refusAuSiegeDuMonde(banc.getState()));
    expect(banc.getState().finDeSeance?.heros[b]).toEqual({ motivation: true });
  });

  it('MJ invité : son siège coche, celui de l’hôte ne coche rien', () => {
    const { a } = seance(1);
    expect([0, 1].filter((x) => intentAllowedFor(banc.getState(), x, 'fenetreChoisir', ['finDeSeance', 'ambitionCourte', true])), 'le groupe').toEqual([1]);
    expect([0, 1].filter((x) => intentAllowedFor(banc.getState(), x, 'fenetreChoisir', ['finDeSeance', 'motivation', true, a])), 'le héros de l’hôte').toEqual([1]);
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true);
    expect(dernierTexte()).toBe(refusAuSiegeDuMonde(banc.getState()));
    banc.setState({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1 } });
    banc.getState().fenetreChoisir('finDeSeance', 'ambitionCourte', true);
    expect(banc.getState().finDeSeance?.groupe).toEqual({ ambitionCourte: true });
  });

  it('pendant le récap de chapitre, la fin de séance se joue par lui : sa validation et sa sortie sont fermées et le disent', () => {
    seance();
    banc.setState({ pendingChapterRecap: { titre: 'C', px: 0, objectifs: [], tombes: [], lieux: [] } });
    banc.getState().fenetreValider('finDeSeance');
    expect(dernierTexte()).toBe(libelleDeLaFermeture('seanceDuChapitre'));
    banc.getState().fenetreFermer('finDeSeance');
    expect(dernierTexte()).toBe(libelleDeLaFermeture('seanceDuChapitre'));
    expect(banc.getState().finDeSeance, 'la fin de séance reste ouverte').toEqual({ heros: {}, groupe: {} });
    banc.getState().fenetreFermer('finDeChapitre');
    expect(banc.getState().finDeSeance, 'ajourner le récap ajourne sa séance').toBeNull();
  });
});
