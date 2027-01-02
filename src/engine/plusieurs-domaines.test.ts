/**
 * Plusieurs Domaines, Sorts à deux Vents et objets liés à un Vent, au moteur. LDB 46 l.20, l.133, l.153-155, l.180 ;
 * LDB 47 l.307 ; HEPG 35 l.23-35 ; HEPG 37 l.5-11 ; HEPG 41 l.13, l.29 ; VDM 10 l.131 ; VDM 72 l.19-33, VDM 73 l.3-13 ; #7492 ; #7503
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { armourCastDRPenalty, focalisationPour } from './canauxDeMagie';
import { castingNumberOf, crediterLaReserve, focusSkillFor } from './magic';
import { castTestDRModsInconditionnels } from './testDeMagie';
import {
  auDomaineDuLancement, domaineDuLancement, domainesDuLancement, domainesOuRetenir, domainesRetenus, domainSpellsKnown, oublierLeSort, retenirLeSort, spellCost, verdictApprentissage,
} from './grimoire';
import { arcaneDomainGate } from './careerSlots';
import type { Combatant } from './types';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_B, SORT_COMMUN } from './ventsDeTest.testkit';
import {
  arcanes, BATON, catalogueAPlusieursDomaines, DOMAINE_DE_METAL, DOMAINE_NOIR, focalisation, mageDeDeuxDomaines, objetDuVent, ROBE, SORT_A_B, SORT_A_C, SORT_NOIR,
} from './plusieursDomaines.testkit';

const cat = catalogueAPlusieursDomaines(catalogueDuBanc());
const vdm = catalogueAPlusieursDomaines(catalogueDuBanc(), { 'magie-vdm-incantation': true });
const [A, B, METAL, NOIR] = [DOMAINE_A.id, DOMAINE_B.id, DOMAINE_DE_METAL.id, DOMAINE_NOIR.id];
const sort = (id: string, c: Catalogue = cat) => garanti(entreeDe('spells', id, c), id, 'sort de fixture');
/** Le sort `id` lancé dans le Domaine `domaine`. */
const lanceEn = (id: string, domaine: string) => ({ ...sort(id), domain: { id: domaine } as never });
/** `c` qui retient `id` sous chacun des `domaines`. */
function retenant(c: Combatant, id: string, ...domaines: string[]): Combatant {
  for (const d of domaines) retenirLeSort(c, sort(id), d, cat);
  return c;
}

describe('un Sort commun se retient sous un Domaine (HEPG 35 l.25-29)', () => {
  it('retenu sous A puis B : deux achats au prix de sorts neufs, un seul sort au seuil', () => {
    // Bonus d'Intelligence 1 : chaque sort d'Arcane retenu monte le prix du suivant de 100 PX.
    const w = mageDeDeuxDomaines({ characteristics: { intelligence: 10, 'force-mentale': 40 } });
    retenant(w, SORT_A.id);
    retenirLeSort(w, sort(SORT_A.id), undefined, cat);
    expect(spellCost(w, sort(SORT_COMMUN.id), cat, { domaine: A })).toBe(100);
    retenant(w, SORT_COMMUN.id, A);
    expect(verdictApprentissage(w, sort(SORT_COMMUN.id), cat, { domaine: A })).toBe('dejaConnu');
    expect(verdictApprentissage(w, sort(SORT_COMMUN.id), cat, { domaine: B })).toBe('eligible');
    expect(spellCost(w, sort(SORT_COMMUN.id), cat, { domaine: B })).toBe(200);
    retenant(w, SORT_COMMUN.id, B);
    expect(w.spells).toEqual([SORT_A.id, SORT_COMMUN.id]);
    expect(spellCost(w, sort(SORT_A_B.id), cat), 'le Sort commun retenu deux fois compte deux fois au prix du suivant').toBe(300);
    expect([domainSpellsKnown(w, A, cat), domainSpellsKnown(w, B, cat)]).toEqual([2, 1]);
    expect(domainSpellsKnown(w, B, cat, [A]), 'au seuil du Domaine suivant, un sort déjà compté ne compte plus').toBe(0);
  });

  it('le seuil du Domaine suivant ne compte pas deux fois un sort (HEPG 35 l.25)', () => {
    const w = mageDeDeuxDomaines({ skills: [focalisation(A, 20), focalisation(B, 20)] });
    retenant(w, SORT_COMMUN.id, A, B);
    expect(arcaneDomainGate(w, METAL, cat)).toEqual({ ok: false, reason: { motif: 'prevDomain', domain: { id: B }, advances: 20, known: 0, sorts: 8, augmentations: 20 } });
  });

  it('il se lance dans les seuls Domaines où il est retenu, le premier à défaut de choix ; sans inscription, dans tous', () => {
    const w = retenant(mageDeDeuxDomaines({ talents: arcanes(A, B, METAL) }), SORT_COMMUN.id, B, METAL);
    expect(domainesDuLancement(w, sort(SORT_COMMUN.id), cat)).toEqual([B, METAL]);
    expect(domaineDuLancement(w, sort(SORT_COMMUN.id), cat)).toBe(B);
    expect(domaineDuLancement(w, lanceEn(SORT_COMMUN.id, METAL), cat)).toBe(METAL);
    expect(domaineDuLancement(w, lanceEn(SORT_COMMUN.id, A), cat), 'un Domaine non retenu ne s’impose pas').toBe(B);
    const creature = mageDeDeuxDomaines({ spells: [SORT_COMMUN.id] });
    expect(domainesDuLancement(creature, sort(SORT_COMMUN.id), cat)).toEqual([A, B]);
  });

  it('oublié, il ne reste sous aucun Domaine, et se rachète sous chacun (CRB 070 l.208)', () => {
    const w = retenant(mageDeDeuxDomaines(), SORT_COMMUN.id, A, B);
    oublierLeSort(w, SORT_COMMUN.id);
    expect([w.spells, domainesRetenus(w, SORT_COMMUN.id)]).toEqual([[], []]);
    expect(domainesOuRetenir(w, sort(SORT_COMMUN.id), cat)).toEqual([A, B]);
  });

  it('la Focalisation testée est celle du Domaine du lancement (LDB 46 l.133 ; LDB 47 l.307)', () => {
    const w = mageDeDeuxDomaines({ skills: [focalisation(A, 20)] });
    expect(focusSkillFor(w, lanceEn(SORT_COMMUN.id, A), cat)?.spec).toBe(A);
    expect(focusSkillFor(w, lanceEn(SORT_COMMUN.id, B), cat)).toBeUndefined();
  });

  it('la réserve qu’ouvre un gain hors Test porte le Domaine du lancement (CRB 070 l.57-59)', () => {
    const w = retenant(mageDeDeuxDomaines(), SORT_COMMUN.id, B);
    expect(crediterLaReserve(w, 2, SORT_COMMUN.id, cat)).toBe(true);
    expect(w.focus).toEqual({ spell: SORT_COMMUN.id, domaine: B, dr: 2 });
  });

  it('un lanceur à un seul Domaine : un achat, un Domaine, aucun choix', () => {
    const w = mageDeDeuxDomaines({ talents: arcanes(A) });
    retenirLeSort(w, sort(SORT_COMMUN.id), undefined, cat);
    expect(domainesDuLancement(w, sort(SORT_COMMUN.id), cat)).toEqual([A]);
    expect(verdictApprentissage(w, sort(SORT_COMMUN.id), cat)).toBe('dejaConnu');
  });
});

describe('un Domaine sans Vent propre se focalise au Vent que dit sa donnée (LDB 50 l.43 ; #7503)', () => {
  it('le mage du Domaine noir focalise au Vent B, jamais au A ; un Sort commun lancé sous ce Domaine aussi', () => {
    const w = mageDeDeuxDomaines({ talents: arcanes(NOIR) });
    expect(focusSkillFor(w, sort(SORT_NOIR.id), cat)?.spec).toBe(B);
    expect(focusSkillFor(w, sort(SORT_COMMUN.id), cat)?.spec).toBe(B);
    expect(focusSkillFor({ ...w, skills: [focalisation(A, 20)] }, sort(SORT_NOIR.id), cat)).toBeUndefined();
  });
});

describe('un Sort à deux Vents (HEPG 37 l.5-11)', () => {
  it('il demande chaque Domaine et chaque Focalisation', () => {
    const verdict = (champs: Parameters<typeof mageDeDeuxDomaines>[0]) => verdictApprentissage(mageDeDeuxDomaines(champs), sort(SORT_A_B.id), cat);
    expect([verdict({}), verdict({ talents: arcanes(A) }), verdict({ skills: [focalisation(A, 20)] })]).toEqual(['eligible', 'nonEligible', 'nonEligible']);
  });

  it('il se focalise à la plus faible des deux Compétences', () => {
    expect(focusSkillFor(mageDeDeuxDomaines(), sort(SORT_A_B.id), cat)?.spec).toBe(B);
    expect(focusSkillFor(mageDeDeuxDomaines({ skills: [focalisation(A, 5), focalisation(B, 10)] }), sort(SORT_A_B.id), cat)?.spec).toBe(A);
  });

  it('la condition la moins favorable des deux Vents s’applique, quel que soit l’attribut choisi', () => {
    const dr = (spell: ReturnType<typeof sort>) => castTestDRModsInconditionnels(mageDeDeuxDomaines(), 'focalisation', { spell, sea: { atSea: true }, env: {} }, cat);
    expect([dr(sort(SORT_A.id)), dr(lanceEn(SORT_A_B.id, A)), dr(lanceEn(SORT_A_B.id, B))]).toEqual([1, -1, -1]);
  });

  it('sous l’option VDM, sa réserve ne sert pas un sort d’un seul de ses Vents, ni l’inverse (VDM 10 l.131)', () => {
    const w = (spell: string) => mageDeDeuxDomaines({ focus: { spell, dr: 2 } });
    expect([
      focalisationPour(w(SORT_A_B.id), lanceEn(SORT_A_B.id, B), vdm), focalisationPour(w(SORT_A_B.id), sort(SORT_A.id, vdm), vdm),
      focalisationPour(w(SORT_A.id), sort(SORT_A_B.id, vdm), vdm), focalisationPour(w(SORT_A.id), lanceEn(SORT_COMMUN.id, A), vdm),
    ]).toEqual([true, false, false, true]);
  });

  it('acheté sous un Domaine, il y reste après un nouveau Talent (HEPG 35 l.43)', () => {
    const w = retenant(mageDeDeuxDomaines(), SORT_A_B.id, B);
    const comptes = () => [A, B, METAL].map((d) => domainSpellsKnown(w, d, cat));
    expect(comptes()).toEqual([0, 1, 0]);
    w.talents = arcanes(METAL, A, B);
    expect(comptes()).toEqual([0, 1, 0]);
    expect(verdictApprentissage(w, sort(SORT_A_B.id), cat, { domaine: A }), 'il ne se rachète pas sous son autre Vent').toBe('dejaConnu');
  });
});

describe('l’armure ignorée est celle du Domaine lancé (HEPG 41 l.13)', () => {
  const plastron = { uid: 'plastron', kind: 'armor', label: 'Plastron', subType: 'mailles', equipped: true, pa: 2, locs: ['corps'], qualities: [], enc: 0 } as never;
  it('le métal ne coûte rien au seul Domaine qui l’ignore', () => {
    const w = mageDeDeuxDomaines({ talents: arcanes(METAL, A), items: [plastron] });
    expect([METAL, A, undefined].map((d) => armourCastDRPenalty(w, d, undefined, cat))).toEqual([0, 2, 2]);
    const dr = (spell: ReturnType<typeof sort>) => castTestDRModsInconditionnels(w, 'incantation', { spell, env: {} }, cat);
    expect([dr(lanceEn(SORT_COMMUN.id, METAL)), dr(lanceEn(SORT_COMMUN.id, A)), dr(lanceEn(SORT_A_C.id, METAL))]).toEqual([0, -2, -2]);
  });
});

describe('un objet lié à un Domaine (VDM 72 l.19-33, VDM 73 l.3-13 ; HEPG 41 l.29)', () => {
  const dr = (w: Combatant, domaine: string) => castTestDRModsInconditionnels(w, 'focalisation', { spell: lanceEn(SORT_COMMUN.id, domaine), env: {} }, cat);
  it('la robe ne sert que son Domaine ; deux robes de Domaines différents servent chacune le leur ; sans Domaine, aucune', () => {
    const une = mageDeDeuxDomaines({ items: [objetDuVent(ROBE.id, A, cat)] });
    expect([dr(une, A), dr(une, B)]).toEqual([1, 0]);
    const deux = mageDeDeuxDomaines({ items: [objetDuVent(ROBE.id, A, cat), objetDuVent(ROBE.id, B, cat)] });
    expect([dr(deux, A), dr(deux, B)]).toEqual([1, 1]);
    expect(dr(mageDeDeuxDomaines({ items: [objetDuVent(ROBE.id, undefined, cat)] }), A)).toBe(0);
  });

  it('la robe d’un Domaine non pratiqué coûte 1 DR à l’Incantation et à la Focalisation (VDM 72 l.19)', () => {
    const malus = (spec: string, ...domaines: string[]) => (['incantation', 'focalisation'] as const).map((k) =>
      castTestDRModsInconditionnels(mageDeDeuxDomaines({ talents: arcanes(...domaines), items: [objetDuVent(ROBE.id, spec, cat)] }), k, { spell: sort(SORT_A.id), env: {} }, cat));
    expect(malus(B, A)).toEqual([-1, -1]);
    expect(malus(B, A, B)).toEqual([0, 0]);
    expect(malus(B, A, NOIR), 'le Domaine noir se canalise au Vent B').toEqual([0, 0]);
  });

  it('le bâton réduit de 1 le NI des sorts de son Domaine et des Sorts communs, jamais sous 0 (VDM 73 l.11)', () => {
    const ni = (spec: string | undefined, spell: ReturnType<typeof sort>) =>
      castingNumberOf(spell, {}, [], mageDeDeuxDomaines({ items: [objetDuVent(BATON.id, spec, cat)] }), cat);
    expect([ni(A, sort(SORT_A.id)), ni(B, sort(SORT_A.id)), ni(B, lanceEn(SORT_COMMUN.id, A)), ni(undefined, sort(SORT_A.id))]).toEqual([1, 2, 1, 1]);
    expect(ni(undefined, sort(SORT_B.id)), 'sans Domaine nommé, il sert celui du lancement, pas le premier').toBe(1);
    expect(ni(A, { ...sort(SORT_A.id), cn: 0 })).toBe(0);
    expect(ni(B, auDomaineDuLancement(mageDeDeuxDomaines({ talents: arcanes(NOIR) }), sort(SORT_NOIR.id), cat)), 'le bâton du Vent B sert le Domaine noir').toBe(1);
  });
});
