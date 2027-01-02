/**
 * Ce que font les Particularités d'un grimoire quand on y lit un Sort, la serrure qui le ferme, le faux, et le livre dont des Sorts
 * sont des pièges. Les Qualités, les livres, les Sorts et les Domaines sont des fixtures. VDM 76 l.76, l.86-94
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { canCastFromGrimoire, ecrireLeGrimoire, jetsDeLIdentite } from '../engine/grimoire';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_A_BIS, SORT_B, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { possessionsAvecCle } from './ficheDuPorteur';
import { gestesDeLObjet } from './gestesDeLObjet';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { jouerLeRound, testEtendu } from './testEtendu.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const [LIVRE, AUTRE, TOME] = ['livre-de-test', 'autre-livre', 'tome-de-test'];
const NI = 5;
const HAUT = { ...SORT_A, id: 'sort-haut-de-test', cn: NI } as typeof SORT_A;
const HAUT_B = { ...SORT_B, id: 'sort-haut-b-de-test', cn: NI - 1 } as typeof SORT_B;

const ops = (...o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const RIEN = { kind: 'sequence', etapes: [] };
const aLUsage = (flow: object) => ({ effects: [{ trigger: 'onObjetUtilise', on: 'soi', flow }] });
const qualite = (id: string, autre: object) => ({ id, type: 'qualities', label: id, polarite: 'defaut', subType: 'particularite', propreA: 'isGrimoire', desc: 'Particularité de fixture.', source: SOURCE, ...autre });
const oter = ops({ op: 'poserDesQualites', remove: { qualities: ['q-piege'] } });
const QUALITES = [
  qualite('q-corruptrice', aLUsage(ops({ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }))),
  qualite('q-piege', aLUsage({
    kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'tresDifficile' }, reussite: oter,
    echec: { kind: 'sequence', etapes: [oter, { kind: 'test', test: { skill: { id: 'resistance' }, characteristic: 'endurance', difficulty: 'complexe', menace: 'poison' }, reussite: RIEN, echec: ops({ op: 'condition', id: { id: 'empoisonne' }, value: 2 }) }] },
  })),
  qualite('q-serrure', { aspect: true, capabilities: { sortsFermes: { serrure: 'classique' } } }),
  qualite('q-fausse', { capabilities: { sansSort: true } }),
];
const LE_TOME = {
  id: TOME, type: 'trappings', label: TOME, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], enc: 0, availability: null, price: null, source: SOURCE, capabilities: { isGrimoire: true },
  contenuDuGrimoire: { fonds: { domains: [{ id: DOMAINE_A.id }, { id: DOMAINE_B.id }] }, count: 2, lesPlusPuissants: true, piegesAuPlus: 2 },
  ...aLUsage({ kind: 'si', condition: { kind: 'sortEnJeu', est: 'piege' }, alors: {
    kind: 'test', test: { skill: { id: 'savoir', spec: 'magie' }, difficulty: 'intermediaire' }, reussite: RIEN,
    echec: ops({ op: 'wounds', amount: { sum: [{ dice: { n: 1, sides: 10 } }, { niDuSort: true }] }, ignoreTB: false, ignoreAP: true, localisation: 'tete' }),
  } }),
};

let banc: Banc;
const g = () => banc.getState();
function composer(fond: Catalogue): void {
  const base = livreDe(catalogueDesVents(fond, {}, HAUT, HAUT_B));
  banc.recomposer(catalogueDeTest({ ...base, 'qualities.json': [...base['qualities.json']!, ...QUALITES], 'trappings.json': [...base['trappings.json']!, LE_TOME] } as never));
}
beforeEach(() => {
  banc = ouvrirLeBanc({ desFixes: false });
  composer(g().catalogue);
});

const livre = (q?: string, champs: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...objetDeTest('grimoire', { uid: LIVRE, sortsEcrits: [SORT_A.id, HAUT.id], ...champs }), qualities: q ? [{ id: q as never, tue: true }] : [] });
/** Un sorcier du Domaine A, `items` au sac ; Endurance 30, Savoir (Magie) et Crochetage appris. */
function sorcier(items: ItemInstance[], spells: string[] = [], skills = ['langue/magick', 'savoir/magie', 'crochetage']): Combatant {
  return combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(40), characteristics: { intelligence: 50, 'force-mentale': 40, endurance: 30, dexterite: 50 }, spells, items,
    skills: skills.map((s) => { const [id, spec] = s.split('/'); return { id, ...(spec ? { spec } : {}), characteristic: id === 'crochetage' ? 'dexterite' : 'intelligence', advances: 40 } as const; }),
    talents: [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }, { talentId: 'lire-ecrire', times: 1 }],
  });
}
/** Ce que la fiche du sorcier montre du livre. */
const etatDuLivre = () => possessionsAvecCle(g().party[0], g().catalogue).find((p) => p.it.uid === LIVRE)!.etat;
/** `c` lit-il au grimoire le Sort `id` ? */
const litAuLivre = (c: Combatant, { id }: { id: string }) => canCastFromGrimoire(c, entreeDe('spells', id, g().catalogue)!, g().catalogue);

interface Lecture { tests: string[]; expositions: number; perte: number; poison: number; qualites: string[] }
/** Le sorcier tenant `objet` y lit `sort` : d'abord son d100 d'Incantation, puis chaque Test au dé que `des` dit de sa Compétence, 1d10 à 4. */
function lire(objet: ItemInstance, des: Record<string, number> = {}, sort = SORT_A.id, spells: string[] = []): Lecture {
  const c = sorcier([objet], spells);
  const combatants = [c, combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 5, y: 4 }, wounds: blessuresDeBase(60) })];
  const order = combatants.map((x) => x.id);
  banc.setState({
    pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], mode: 'battle', scene: { ...emptyScene('bibliotheque'), metresPerTile: 2 }, party: [c],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  g().incanterLeSort('w', sort);
  cliquerSurLeCombattant(g, 'cible', { confirm: true });
  jeterLIncantation(g());
  g().jetImposerLeResultat('cascade', 12, idDeLIncantation(g()));
  const [tests, expositions] = [new Map<string, string>(), new Set<string>()];
  draineEtapes(g, 200, (e, r) => {
    if (/corruption|exposition/i.test(e.kind)) expositions.add(e.id);
    const teste = r?.teste ?? e.teste;
    const skill = teste && 'skill' in teste && teste.skill ? teste.skill.id : undefined;
    if (skill && des[skill]) { tests.set(e.id, skill); return des[skill]; }
    return e.de ? 4 : undefined;
  });
  const apres = g().battle!.combatants.find((x) => x.id === 'w')!;
  return {
    tests: [...tests.values()], expositions: expositions.size, perte: 40 - apres.wounds.current,
    poison: apres.conditions.find((x) => x.id === 'empoisonne')?.value ?? 0, qualites: apres.items!.find((i) => i.uid === objet.uid)!.qualities.map((q) => q.id),
  };
}

describe('ce qu’une Particularité fait au lecteur (VDM 76 l.93-94)', () => {
  it('la malepierre cousue expose qui lit au livre, et lui seul', () => {
    expect([lire(livre('q-corruptrice')).expositions, lire(livre('q-corruptrice'), {}, SORT_A.id, [SORT_A.id]).expositions, lire(livre()).expositions]).toEqual([1, 0, 0]);
  });
  it('le piège manqué empoisonne, puis est épuisé', () => {
    expect(lire(livre('q-piege'), { perception: 95, resistance: 95 })).toMatchObject({ tests: ['perception', 'resistance'], poison: 2, qualites: [] });
  });
  it('le piège repéré n’empoisonne pas, et n’y est plus', () => {
    expect(lire(livre('q-piege'), { perception: 1, resistance: 95 })).toMatchObject({ tests: ['perception'], poison: 0, qualites: [] });
  });
});

describe('sous serrure (VDM 76 l.86-87)', () => {
  const gestes = (uid = LIVRE) => gestesDeLObjet(g(), 'w', uid)!;
  const w = () => g().party[0];
  const lit = () => litAuLivre(w(), SORT_A);
  it('ne se lit ni ne se copie, n’affiche rien et ne reçoit aucun Sort, jusqu’au Test de la règle des serrures qui ouvre tout', () => {
    banc.setState({ party: [sorcier([livre('q-serrure'), livre(undefined, { uid: AUTRE, sortsEcrits: [] })], [SORT_A_BIS.id])] });
    const copiables = (uid: string) => [...new Set(gestes(uid).ecrire?.choix.map((c) => c.cible.id))];
    const affiche = () => { const etat = etatDuLivre(); return etat?.sorte === 'grimoire' ? etat.sorts?.length ?? null : undefined; };
    expect([lit(), copiables(LIVRE), copiables(AUTRE), affiche()]).toEqual([false, [], [SORT_A_BIS.id], null]);
    expect(gestes().dechiffrer?.choix.map((c) => c.geste)).toEqual([{ verbe: 'ecrireLeSort', args: [LIVRE, null] }]);
    banc.actions.ecrireLeSort(LIVRE, null);
    expect(testEtendu(g())).toMatchObject({ drCible: 2, target: 80 });
    jouerLeRound(banc, 2);
    expect([testEtendu(g()), lit(), gestes().dechiffrer, copiables(LIVRE), affiche()]).toEqual([null, true, null, [SORT_A_BIS.id], 2]);
    expect(copiables(AUTRE).sort()).toEqual([SORT_A.id, SORT_A_BIS.id, HAUT.id].sort());
  });
  it('un livre vide s’ouvre comme un autre ; sans la Compétence, un seul essai de Dextérité Très Difficile (LDB 09 l.168)', () => {
    const essayer = (reussi: boolean) => {
      banc.setState({ party: [sorcier([livre('q-serrure', { sortsEcrits: [] })], [], [])] });
      expect(gestes().dechiffrer).toMatchObject({ refus: null, choix: [{ cible: null, libelle: expect.stringContaining('un seul essai') }] });
      banc.actions.ecrireLeSort(LIVRE, null);
      expect(testEtendu(g())).toMatchObject({ drCible: 0, target: 20 });
      jouerLeRound(banc, reussi ? 0 : -2);
      expect(testEtendu(g())).toBeNull();
      return gestes().dechiffrer;
    };
    expect(essayer(true)).toBeNull();
    expect(essayer(false)).toMatchObject({ refus: { motif: 'nonTentable' } });
    banc.actions.ecrireLeSort(LIVRE, null);
    expect(testEtendu(g())).toBeNull();
    banc.setState({ party: [sorcier([...w().items!])] });
    expect(gestes().dechiffrer).toMatchObject({ refus: null, choix: [{ libelle: expect.stringContaining('2 DR') }] });
  });
});

describe('les Sorts piégés d’un livre connu (VDM 76 l.76)', () => {
  const tome = (pieges: string[]) => livre(undefined, { trappingId: TOME, sortsEcrits: [HAUT.id, SORT_A.id], sortsPieges: pieges });
  it('naît de ses Sorts au NI le plus haut, tous Domaines confondus, les pièges parmi eux et fixés', () => {
    const naitre = (identite: string) => ecrireLeGrimoire({ ...objetDeTest('grimoire', { uid: LIVRE }), trappingId: TOME }, jetsDeLIdentite(identite), g().catalogue);
    const livres = Array.from({ length: 30 }, (_, i) => naitre(`x${i}`));
    for (const l of livres) {
      expect([...l.sortsEcrits!].sort()).toEqual([HAUT.id, HAUT_B.id].sort());
      expect(l.sortsPieges!.every((id) => l.sortsEcrits!.includes(id))).toBe(true);
    }
    expect([...new Set(livres.map((l) => new Set(l.sortsPieges).size))].sort()).toEqual([1, 2]);
    expect(naitre('x0')).toEqual(livres[0]);
  });
  it('le Savoir (Magie) manqué, son lanceur subit 1d10 + le NI du Sort, moins son Bonus d’Endurance', () => {
    expect(lire(tome([HAUT.id]), { savoir: 95 }, HAUT.id)).toMatchObject({ tests: ['savoir'], perte: 4 + NI - 3 });
  });
  it('réussi, ou d’un Sort que rien ne piège, il ne subit rien', () => {
    expect([lire(tome([HAUT.id]), { savoir: 1 }, HAUT.id), lire(tome([HAUT.id]), { savoir: 95 }, SORT_A.id)]).toMatchObject([{ tests: ['savoir'], perte: 0 }, { tests: [], perte: 0 }]);
  });
});

describe('un faux (VDM 76 l.93)', () => {
  it('affiche ses Sorts et s’offre à l’écriture comme un vrai, mais ne se lit ni ne se copie', () => {
    const vu = (q?: string) => {
      banc.setState({ party: [sorcier([livre(q), livre(undefined, { uid: AUTRE, sortsEcrits: [] })], [SORT_A_BIS.id])] });
      const etat = etatDuLivre();
      const copies = (uid: string) => gestesDeLObjet(g(), 'w', uid)!.ecrire?.choix.map((c) => c.cible.id) ?? [];
      return { etat, dechiffrer: gestesDeLObjet(g(), 'w', LIVRE)!.dechiffrer, dans: copies(LIVRE), lit: litAuLivre(g().party[0], SORT_A), depuis: copies(AUTRE).some((id) => id === SORT_A.id) };
    };
    const vrai = vu();
    expect(vrai).toMatchObject({ lit: true, depuis: true });
    expect(vu('q-fausse')).toEqual({ ...vrai, lit: false, depuis: false });
    banc.actions.ecrireLeSort(AUTRE, SORT_A_BIS.id);
    vu('q-fausse');
    banc.actions.ecrireLeSort(LIVRE, SORT_A_BIS.id);
    expect([SORT_A_BIS, SORT_A].map((s) => litAuLivre({ ...g().party[0], spells: [] }, s)), 'le Sort copié dans ses pages s’y lit').toEqual([true, false]);
  });
});

describe('au cœur 5e', () => {
  it('aucune Particularité ne joue', () => {
    banc = ouvrirLeBanc({ desFixes: false, catalogue: catalogueDuJeu5e() });
    composer(g().catalogue);
    const des = { perception: 95, resistance: 95, savoir: 95 };
    expect([lire(livre('q-piege'), des), lire(livre('q-corruptrice'), des), lire(livre(undefined, { trappingId: TOME, sortsPieges: [SORT_A.id] }), des)])
      .toMatchObject([{ tests: [], poison: 0, qualites: ['q-piege'] }, { expositions: 0 }, { tests: [], perte: 0 }]);
    banc.setState({ party: [sorcier([livre('q-serrure')])], battle: null, mode: 'exploration', pendingCascade: null, suspendedCascades: [] } as never);
    expect([gestesDeLObjet(g(), 'w', LIVRE)!.dechiffrer, gestesDeLObjet(g(), 'w', LIVRE)!.ecrire]).toEqual([null, null]);
  });
});
