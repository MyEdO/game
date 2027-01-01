/**
 * Les effets actifs d'une bête possédée font l'aller-retour par son corps comme ceux d'un héros (`REPORT_DE_COMBATTANT`) :
 * écrits par `ecrireLeCorpsDeLaBete`, reposés avec l'état qu'ils accordent par `projeterLaBete`
 * (`reposerLesEffetsActifs`). LDB 46 l.96 ; CRB 070 l.27 ; #4804 #6159
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { applyOps } from '../../engine/ops';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { ecrireLeCorpsDeLaBete, type Possession } from '../../engine/possession';
import { effectiveMaxWounds, poserLesBlessures } from '../../engine/characteristics';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { brancherLeCatalogue, catalogueBranche } from '../../engine/policy';
import { beteDeTest, catalogueDeLaBete, TRAIT_ARME_DE_LA_FIXTURE } from './beteDeTest.testkit';
import { projeterLaBete } from './spawn';

const cat = catalogueDeLaBete();

// `grantTrait` lit les armes d'un Trait au catalogue branché : celui de la suite, le temps du test.
let avant: Catalogue | null = null;
beforeEach(() => {
  avant = catalogueBranche();
  brancherLeCatalogue(() => cat);
});
afterEach(() => brancherLeCatalogue(avant ? () => avant! : null));

const bete = () => beteDeTest('h');

const poser = (x: Combatant, ops: GameOp[]) =>
  applyOps(x, ops, { auteurId: null, idNeuf: idsDeTest, label: 'Effet de la fixture', now: 0, defaultUntilTime: 600, catalogue: cat });

const etat = (c: Combatant) => ({
  activeEffects: c.activeEffects, traits: c.traits, liveTraits: c.liveTraits, psychTraits: c.psychTraits,
  armes: c.weapons.map((w) => w.uid), wounds: c.wounds, fortune: c.fortune,
});

const aller = (p: Possession & { nature: 'bete' }, x: Combatant) => projeterLaBete(ecrireLeCorpsDeLaBete(p, x), undefined, cat);

describe('effets actifs d’une bête possédée : son corps les garde avec l’état accordé (#6159)', () => {
  it.each([0, 2])('conserve les plaies et le délai des critiques de %i Rounds après sauvegarde', (roundsAvantMortParCritiques) => {
    // CRB 038 l.31+92, CRB 039 l.175, CRB 042 l.55
    const p = bete();
    const c = projeterLaBete(p, undefined, cat);
    const suivi = { plaieOuverte: true, infectionsDePlaie: 1, roundsAvantMortParCritiques, mortEnSuspens: { cause: { genre: 'hemorragie' }, auteur: null } as const };
    Object.assign(c, suivi);
    const sauvegarde = structuredClone(ecrireLeCorpsDeLaBete(p, c));
    const relue = projeterLaBete(sauvegarde, undefined, cat);
    expect(relue).toMatchObject(suivi);
    delete relue.plaieOuverte;
    delete relue.infectionsDePlaie;
    delete relue.roundsAvantMortParCritiques;
    delete relue.mortEnSuspens;
    const sortie = ecrireLeCorpsDeLaBete(sauvegarde, relue);
    for (const champ of Object.keys(suivi)) expect(sortie.corps ?? {}).not.toHaveProperty(champ);
  });

  it.each<[string, GameOp[], (avant: Combatant, apres: Combatant) => boolean]>([
    ['grantTrait', [{ op: 'grantTrait', trait: { id: TRAIT_ARME_DE_LA_FIXTURE, value: 5 } }], (a, b) => b.weapons.length > a.weapons.length],
    ['grantPsychTrait à horloge', [{ op: 'grantPsychTrait', psychType: { id: 'haine' }, durationHours: 1 }], (a, b) => (b.psychTraits?.length ?? 0) > (a.psychTraits?.length ?? 0)],
    ['suppressPsych', [{ op: 'suppressPsych' }], (a, b) => !!a.psychTraits?.length && !b.psychTraits?.length],
    ['grantNaturalWeapon', [{ op: 'grantNaturalWeapon', label: 'Griffes de la fixture', damage: 2 }], (a, b) => b.weapons.length > a.weapons.length],
    ['gainResource temporaire', [{ op: 'gainResource', resource: 'fortune', amount: 2, temporary: true }], (a, b) => (b.fortune ?? 0) > (a.fortune ?? 0)],
    ['attrMod de Blessures', [{ op: 'attrMod', attr: 'wounds', mod: 3 }], (a, b) => b.wounds.max > a.wounds.max],
  ])('%s : la projection relue égale la projection d’origine', (_, ops, accorde) => {
    const p = bete();
    const x = projeterLaBete(p, undefined, cat);
    const nue = structuredClone(x);
    poser(x, ops);
    expect(x.activeEffects, 'prémisse : l’op pose un effet actif').toHaveLength(1);
    expect(accorde(nue, x), 'prémisse : l’effet accorde un état').toBe(true);
    expect(etat(aller(p, x))).toEqual(etat(x));
  });

  it('Blessures courantes entre le maximum du profil et le maximum relevé par effet : gardées', () => {
    const p = bete();
    const x = projeterLaBete(p, undefined, cat);
    const base = x.wounds.max;
    poser(x, [{ op: 'attrMod', attr: 'wounds', mod: 3 }]);
    poserLesBlessures(x, { ...x.wounds, current: base + 1 });
    expect(effectiveMaxWounds(x, cat), 'prémisse : au-dessus du maximum du profil, sous le maximum relevé').toBeGreaterThan(base + 1);
    expect(aller(p, x).wounds.current).toBe(x.wounds.current);
  });
});
