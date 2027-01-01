/**
 * Surincantation jugée par le NOYAU (#3059) : ce qu'un hôte sans écran (hôte texte, invité) envoie à
 * les réglages de Surincantation (`incantation.surincantation…`) passent par la même règle que ce que la modale propose (`overcastAxesFor`,
 * `castOvercastBudget`). Le jet se pose par ses coutures : `jetLancer('incantation')`, puis `jetImposerLeResultat('incantation')`.
 * Axes : `LDB 47 l.15`, `l.17`, `l.27`, `l.28` ; `LDB 41 l.21-27` ; `LDB 42 l.11` ; `VDM 10 l.199`.
 * Budget : `LDB 47 l.17`, `l.21` ; `LDB 46 l.31`, `l.159`. Décision #3059 (issuecomment-6452965421).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type Partie } from './index';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { spells, type SpellData } from '../data/index';
import { setDataset } from '../data/overrides';
import { findSpellById } from '../data/index';
import { overcastAxesFor, type OvercastAxis } from '../engine/overcast';
import { castAfterCrit, castOvercastBudget } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { castOvercastAxes } from './combat/surincantation';
import { aiOvercastPlan } from './combat/incantation';
import type { IncantationEnCours } from './pendings/incantation';
import { REGLAGE_DE_L_AXE } from './reglagesDuJet';
import type { EntreeVivante } from '../data/schemas/datasets';
import { composerLeJeu } from '../hote/catalogue';
import type { RuleValue } from '../engine/policy';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee, idDeLIncantation } from './incantation.testkit';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

/** Sort d'épreuve : seuls Portée, Cible, Durée, famille et NI comptent ici. */
const sort = (id: string, champs: Pick<SpellData, 'famille' | 'range' | 'target' | 'duration' | 'cn'>): EntreeVivante<SpellData> => ({
  id, type: 'spells', label: id, ecole: 'Épreuve', subType: null, desc: '', effects: { kind: 'sequence', etapes: [] },
  source: { book: 'livre-de-base', page: 243 }, ...champs,
});

const UN = { kind: 'count', n: 1 } as const;
const ROUNDS = { kind: 'rounds', value: { charOf: 'force-mentale' } } as const;
const FIXTURES = {
  vous: sort('epreuve-vous', { famille: 'arcane', cn: 0, range: { kind: 'self' }, target: { kind: 'self' }, duration: ROUNDS }),
  contactSort: sort('epreuve-contact-sort', { famille: 'arcane', cn: 0, range: { kind: 'touch' }, target: UN, duration: ROUNDS }),
  contactBeni: sort('epreuve-contact-beni', { famille: 'beni', cn: null, range: { kind: 'touch' }, target: UN, duration: ROUNDS }),
  minutes: sort('epreuve-minutes', { famille: 'arcane', cn: 0, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: { kind: 'clock', value: 1, unite: 'minutes' } }),
  instantane: sort('epreuve-instantane', { famille: 'arcane', cn: 0, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: { kind: 'instant' } }),
  grimoire: sort('epreuve-grimoire', { famille: 'arcane', cn: 2, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: ROUNDS }),
  critique: sort('epreuve-critique', { famille: 'arcane', cn: 0, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: ROUNDS }),
  puissanceVdm: sort('epreuve-puissance-vdm', { famille: 'arcane', cn: 5, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: ROUNDS }),
  puissance: sort('epreuve-puissance', { famille: 'arcane', cn: 30, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: ROUNDS }),
  option: { ...sort('epreuve-option', { famille: 'arcane', cn: 0, range: { kind: 'self' }, target: { kind: 'self' }, duration: ROUNDS }), effects: {
    kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'gainResource', resource: 'fortune', amount: 1, parDR: { every: 2, amount: 1, de: 'option' }, temporary: true }] },
  } } satisfies EntreeVivante<SpellData>,
  mineur: sort('epreuve-mineur', { famille: 'mineure', cn: 0, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: ROUNDS }),
  priere: sort('epreuve-priere', { famille: 'beni', cn: 4, range: { kind: 'distance', value: 6, unite: 'm' }, target: UN, duration: ROUNDS }),
} satisfies Record<string, EntreeVivante<SpellData>>;

const original = [...spells];
beforeAll(() => { setDataset('spells', [...original, ...Object.values(FIXTURES)]); });
afterAll(() => { setDataset('spells', original); });

/** Lanceur maîtrisant Langue (Magick) et Prière : le dé fixé 03 réussit largement les deux. */
function lanceur() {
  const h = herosDeScenario(idsDeTest, 'sorcier');
  h.id = 'L'; h.label = 'L';
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'langue' && s.id !== 'priere'),
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 },
    { id: 'priere', characteristic: 'sociabilite', advances: 60 },
  ] as typeof h.skills;
  return h;
}

/** Ouvre l'incantation de `spell` hors combat, pose le jet par ses coutures (`jetLancer('incantation')`, dé fixé `de`),
 *  joue `corps` puis ferme la partie. */
function lancer(spell: EntreeVivante<SpellData>, corps: (partie: Partie) => void, extra: Pick<IncantationEnCours, 'support'> = {}, de = 3, regles: Readonly<Record<string, RuleValue>> = {}, coeur?: Coeur, porteur: Partial<Combatant> = {}): void {
  const L = { ...lanceur(), ...porteur };
  const partie = creerPartie({
    ...etatInitialDuJeu(), party: [L],
    ...incantationPosee({ casterId: L.id, targetId: L.id, spellId: spell.id, missile: false, result: null, ...extra }),
  }, { ...ENTREES, catalogue: composerLeJeu({ regles, ...(coeur ? { coeur } : {}) }) });
  try {
    partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLIncantation(partie.etat())] });
    partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', de, idDeLIncantation(partie.etat())] });
    expect(incantationEnCours(partie.etat())?.result, `${spell.id} n'a pas de jet`).toBeTruthy();
    corps(partie);
  } finally {
    partie.fermer();
  }
}

/** Pas alloués à `axis` après `n` demandes d'un pas de plus (le bouton « + » de la modale). */
function allouer(partie: Partie, axis: OvercastAxis, n = 1): number {
  for (let i = 0; i < n; i++) partie.envoyer({ type: 'jetRegler', args: ['cascade', REGLAGE_DE_L_AXE[axis], (incantationEnCours(partie.etat())?.overcast?.[axis] ?? 0) + 1, idDeLIncantation(partie.etat())] });
  return incantationEnCours(partie.etat())?.overcast?.[axis] ?? 0;
}

describe('Surincantation — axes jugés par le noyau pour CE sort', () => {
  it('Portée « Vous » : aucun pas de Portée ni de Cibles (`LDB 47 l.15`)', () => {
    lancer(FIXTURES.vous, (p) => {
      expect(allouer(p, 'range')).toBe(0);
      expect(allouer(p, 'targets')).toBe(0);
    });
  });
  it('Portée « Contact » : refusée à un Sort (`LDB 47 l.15`), permise à une Bénédiction (`LDB 41 l.27`)', () => {
    lancer(FIXTURES.contactSort, (p) => {
      expect(allouer(p, 'range')).toBe(0);
      expect(allouer(p, 'targets'), 'les Cibles d’un Contact restent extensibles').toBe(1);
    });
    lancer(FIXTURES.contactBeni, (p) => expect(allouer(p, 'range')).toBe(1));
  });
  it('Durée en minutes : prolongeable ; Instantané : non (`LDB 47 l.15`)', () => {
    expect(castOvercastAxes({}, FIXTURES.minutes)).toContain('duration');
    lancer(FIXTURES.minutes, (p) => expect(allouer(p, 'duration')).toBe(1));
    lancer(FIXTURES.instantane, (p) => {
      expect(allouer(p, 'duration')).toBe(0);
      expect(allouer(p, 'zone'), 'un sort sans Zone d’effet ne s’agrandit pas').toBe(0);
    });
  });
});

describe('Surincantation — Portée chiffrée et Cible « Vous »', () => {
  it('la Portée reste extensible, les Cibles non (`LDB 47 l.15`, `VDM 10 l.199`)', () => {
    for (const id of ['portail-d-ombre', 'oeil-de-l-aigle']) {
      const spell = findSpellById(id)!;
      expect(spell, id).toMatchObject({ range: { kind: 'distance' }, target: { kind: 'self' } });
      expect(overcastAxesFor(spell, false), id).toContain('range');
      expect(overcastAxesFor(spell, false), id).not.toContain('targets');
    }
    lancer(findSpellById('oeil-de-l-aigle')!, (p) => {
      expect(allouer(p, 'range')).toBe(1);
      expect(allouer(p, 'targets')).toBe(0);
    });
  });
  it('Portée et Cible « Vous » (Lance de Myrmidia) : ni Portée ni Cibles (`LDB 42 l.11`)', () => {
    const axes = overcastAxesFor(findSpellById('lance-de-myrmidia')!, false);
    expect(axes).not.toContain('range');
    expect(axes).not.toContain('targets');
  });
});

describe('Surincantation — budget sur le NI effectif du jet', () => {
  it('lecture au grimoire : le surplus se compte au-delà du NI DOUBLÉ (`LDB 47 l.21`)', () => {
    lancer(FIXTURES.grimoire, (p) => {
      const { sl, niRequired } = incantationEnCours(p.etat())!.result!;
      expect(niRequired, 'le jet porte le NI doublé').toBe(4);
      expect(allouer(p, 'duration', 20)).toBe(Math.floor((sl - 4) / 2));
    }, { support: { uid: 'grimoire-de-test', grimoire: true } });
  });
  it('Prière : tout le DR, le NI imprimé ne compte pas (`LDB 41 l.21`)', () => {
    lancer(FIXTURES.priere, (p) => {
      const { sl } = incantationEnCours(p.etat())!.result!;
      expect(allouer(p, 'duration', 20)).toBe(Math.floor(sl / 2));
    });
  });
  it('« Puissance totale » sur un jet sous le NI : le Sort part, sans aucun pas (`LDB 46 l.31`)', () => {
    lancer(FIXTURES.puissance, (p) => {
      const res = incantationEnCours(p.etat())!.result!;
      expect(res, 'le double 11 est une Incantation Critique qui ne lance pas le Sort').toMatchObject({ cast: false, isCritical: true });
      p.envoyer({ type: 'jetRegler', args: ['cascade', 'effetCritique', 'puissance', idDeLIncantation(p.etat())] });
      expect(castAfterCrit(res, 'puissance')).toBe(true);
      expect(allouer(p, 'duration', 20)).toBe(0);
    }, {}, 11);
  });
  it('« Puissance totale » sous `magie-vdm-incantation` : les dizaines paient l’écart au NI, puis les pas (`VDM 10 l.55`)', () => {
    lancer(FIXTURES.puissanceVdm, (p) => {
      const res = incantationEnCours(p.etat())!.result!;
      expect(res, 'le double 88 réussit sous le NI 5').toMatchObject({ cast: false, isCritical: true });
      expect(res.sl + 8, 'les dizaines du lancer dépassent le NI').toBeGreaterThanOrEqual(5 + 2);
      p.envoyer({ type: 'jetRegler', args: ['cascade', 'effetCritique', 'puissance', idDeLIncantation(p.etat())] });
      expect(allouer(p, 'duration', 20)).toBe(res.sl + 8 - 5);
    }, {}, 88, { 'magie-vdm-incantation': true });
  });
  it('Sort dissipé : ni lancé, ni budget, ni plan de l’IA (`LDB 46 l.159`)', () => {
    lancer(FIXTURES.critique, (p) => {
      const pc = incantationEnCours(p.etat())!;
      const L = p.etat().party.find((c) => c.id === pc.casterId)!;
      const ennemi = { ...L, id: 'E', label: 'E', camp: 'ennemis' as const, pos: { x: 1, y: 0 } };
      const lanceurPose = { ...L, pos: { x: 0, y: 0 } };
      const plan = (r: typeof pc.result & object) => aiOvercastPlan(p.etat().scene, lanceurPose, { targetId: 'X' }, findSpellById(FIXTURES.critique.id)!, r, [lanceurPose, ennemi]);
      expect(plan(pc.result!).overcast?.duration, 'témoin : le jet lancé a un plan').toBeGreaterThan(0);
      // Forme que pose l'issue d'un Contre-sort gagnant (`applyCounterspellOutcome`).
      const dissipe = { ...pc.result!, cast: false, dispelled: true };
      for (const choix of [undefined, 'puissance'] as const) {
        expect(castAfterCrit(dissipe, choix)).toBe(false);
        expect(castOvercastBudget(FIXTURES.critique, dissipe, choix, L)).toBe(0);
      }
      expect(plan(dissipe)).toEqual({});
    }, {}, 11);
  });
});

describe('Surincantation — un budget changé remet l’allocation à zéro', () => {
  it('effet d’Incantation Critique changé après 2 pas : l’allocation retombe (décision #3059)', () => {
    lancer(FIXTURES.critique, (p) => {
      expect(incantationEnCours(p.etat())!.result, 'le double 11 lance le Sort de NI 0').toMatchObject({ cast: true, isCritical: true });
      p.envoyer({ type: 'jetRegler', args: ['cascade', 'effetCritique', 'puissance', idDeLIncantation(p.etat())] });
      expect(allouer(p, 'duration', 2)).toBe(2);
      p.envoyer({ type: 'jetRegler', args: ['cascade', 'effetCritique', 'puissance', idDeLIncantation(p.etat())] });
      expect(incantationEnCours(p.etat())!.overcast?.duration, 'le même effet ne change rien').toBe(2);
      p.envoyer({ type: 'jetRegler', args: ['cascade', 'effetCritique', 'ineluctable', idDeLIncantation(p.etat())] });
      expect(incantationEnCours(p.etat())!.overcast).toBeUndefined();
    }, {}, 11);
  });  it('« +1 DR » de Chance après 2 pas : l’allocation retombe (décision #3059)', () => {
    lancer(FIXTURES.critique, (p) => {
      expect(allouer(p, 'duration', 2)).toBe(2);
      const sl = incantationEnCours(p.etat())!.result!.sl;
      p.envoyer({ type: 'jetAjouterUnDR', args: ['cascade', idDeLIncantation(p.etat())] });
      expect(incantationEnCours(p.etat())!.result!.sl, 'la Chance a ajouté son DR').toBe(sl + 1);
      expect(incantationEnCours(p.etat())!.overcast).toBeUndefined();
    });
  });
});

describe('Surincantation au cœur 5e (CRB 070 l.19, l.73-91, l.123)', () => {
  const au5e = (spell: EntreeVivante<SpellData>, corps: (p: Partie) => void, de = 3, extra: Pick<IncantationEnCours, 'support'> = {}, porteur: Partial<Combatant> = {}) => lancer(spell, corps, extra, de, {}, '5e', porteur);

  it('un pas coûte un DR, sous le plafond BI + BFM', () => {
    au5e(FIXTURES.critique, (p) => {
      const { result, casterId } = incantationEnCours(p.etat())!;
      const L = p.etat().party.find((c) => c.id === casterId)!;
      const plafond = Math.floor(L.characteristics.intelligence / 10) + Math.floor(L.characteristics['force-mentale'] / 10);
      expect(allouer(p, 'duration', 20)).toBe(Math.min(result!.sl, plafond));
    });
  });

  it('l’option du Sort se paie d’un réglage de la modale, et seuls ses DR versés la nourrissent', () => {
    const chanceGagnee = (verses: number) => {
      let gagnee = 0;
      au5e(FIXTURES.option, (p) => {
        const avant = p.etat().party[0].fortune ?? 0;
        expect(incantationEnCours(p.etat())!.result!.sl, 'témoin : le DR dépasse deux paliers').toBeGreaterThanOrEqual(4);
        p.envoyer({ type: 'jetRegler', args: ['cascade', REGLAGE_DE_L_AXE.option, verses, idDeLIncantation(p.etat())] });
        expect(incantationEnCours(p.etat())!.overcast?.option ?? 0).toBe(verses);
        p.envoyer({ type: 'jetValider', args: ['cascade'] });
        gagnee = (p.etat().party[0].fortune ?? 0) - avant;
      });
      return gagnee;
    };
    expect([0, 2, 4].map(chanceGagnee)).toEqual([1, 2, 3]);
  });

  it('un Sort de Magie Mineure et un Sort lu au grimoire n’ont aucun axe ; le grimoire laisse le NI', () => {
    au5e(FIXTURES.mineur, (p) => expect(allouer(p, 'duration')).toBe(0));
    au5e(FIXTURES.grimoire, (p) => {
      expect(incantationEnCours(p.etat())!.result!.niRequired).toBe(2);
      expect(allouer(p, 'duration')).toBe(0);
    }, 3, { support: { uid: 'grimoire-de-test', grimoire: true } });
  });

  it('un double réussi n’attend un effet d’Incantation Critique que d’un Sort d’Arcane', () => {
    const attend = (spell: EntreeVivante<SpellData>, coeur?: Coeur) => {
      let ouvert = false;
      lancer(spell, (p) => {
        expect(incantationEnCours(p.etat())!.result!.isCritical).toBe(true);
        p.envoyer({ type: 'jetValider', args: ['cascade'] });
        ouvert = !!incantationEnCours(p.etat());
      }, {}, 11, {}, coeur);
      return ouvert;
    };
    expect([attend(FIXTURES.mineur, '4e'), attend(FIXTURES.mineur, '5e'), attend(FIXTURES.critique, '5e')]).toEqual([true, false, true]);
  });

  it('la réserve de Focalisation s’ajoute au DR et tombe avec le lancer, raté compris (CRB 070 l.59)', () => {
    const focus = { spell: FIXTURES.puissance.id, dr: 6 };
    let nu = 0;
    au5e(FIXTURES.puissance, (p) => { nu = incantationEnCours(p.etat())!.result!.sl; });
    au5e(FIXTURES.puissance, (p) => {
      expect(incantationEnCours(p.etat())!.result).toMatchObject({ sl: nu + 6, drDeReserve: 6, cast: false });
      p.envoyer({ type: 'jetValider', args: ['cascade'] });
      expect(p.etat().party[0].focus).toBeUndefined();
    }, 3, {}, { focus });
  });

  it('le plan de l’IA verse à l’option par paliers entiers, le reliquat à la Durée', () => {
    au5e(FIXTURES.option, (p) => {
      const L = p.etat().party[0];
      const res = { ...incantationEnCours(p.etat())!.result!, sl: drFixe(5), niRequired: 0 } satisfies CastResult;
      expect(aiOvercastPlan(p.etat().scene, L, { targetId: L.id }, findSpellById(FIXTURES.option.id)!, res, [L], undefined, undefined, p.etat().catalogue).overcast).toMatchObject({ option: 4, duration: 1 });
    });
  });
});
