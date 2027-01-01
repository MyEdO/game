/**
 * Un animal lié naît en Personnage (`naitreEnPersonnage`) et le reste d'une projection à l'autre (`projeterLaBete`,
 * `ecrireLeCorpsDeLaBete`), sauvegarde comprise. Joué sur tout animal à espèce de naissance. ADE3 68 l.5-41, l.89-94 ; #7465
 */
import { ciblesAuxDes } from '../../engine/mutationsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, collectionDuCatalogue, composer, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { careersForSpecies, carriereOuverteA } from '../../data/schemas/catalogue/carrieresAleatoires';
import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { bonus, effectiveChar } from '../../engine/characteristics';
import { createHero } from '../../engine/character';
import { randomSpeciesTable } from '../../engine/creation';
import { desDuTest } from '../../engine/dice.testkit';
import { neAuxFaces } from '../naissances.testkit';
import { sourceDeLaGraine } from '../rollSeam';
import { choixParDefaut, naitreEnPersonnage, type ChoixDeNaissance } from '../../engine/naissanceDuFamilier';
import { grantPsychTrait } from '../../engine/grantedTraits';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { attacherLaMutation } from '../../engine/items/usure';
import { applyOps } from '../../engine/ops';
import { ciblePsy } from '../../engine/psych/ciblage';
import { PSY } from '../../engine/psychology';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { ecrireLeCorpsDeLaBete, ownEnc, profilDeLaBete, type Possession } from '../../engine/possession';
import { sizeFromTraits } from '../../engine/size';
import { isOptionalNote } from '../../engine/statEntry';
import { effectiveSkillCharKey } from '../../engine/skills';
import { fortuneMax, resolveMax } from '../../engine/talentEffects';
import { CHAR_KEYS } from '../../engine/types';
import { tableTotale } from '../../lib/tableTotale';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { especesOffertes } from '../creation/tiragesDuBrouillon';
import { chargerSurLeBanc, sauverLeBanc } from '../persistance/save.testkit';
import { betesSuivies, porteurParId } from './combatants';
import { projeterLaBete } from './spawn';

type Bete = Possession & { nature: 'bete' };

const cat = catalogueDuBanc();
/** Le Trait du lien, qui ajoute le BFM aux Blessures. ADE3 68 l.9 */
const LIEN = collectionDuCatalogue('traits', cat).find((t) => t.capabilities?.bonusWoundsBFM)!.id;

const FICHES = collectionDuCatalogue('creatures', cat).filter((c) => c.specialisationDeDressage).flatMap((fiche) => {
  const espece = entreeDe('species', fiche.especeDeNaissance?.id, cat);
  return espece ? [{ id: fiche.id, fiche, espece }] : [];
});
/** La discipline dont l'apprentissage tire un bonus de Sociabilité. LDB 85 l.106 */
const DOMPTAGE = collectionDuCatalogue('traits', cat).find((t) => t.bonusDeCaracteristiqueAppris?.sociabilite)!.id;

const beteDe = (id: string, plus: Partial<Bete> = {}): Bete => ({
  uid: 'pos-familier', nature: 'bete', ownerId: 'maitre', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id }, ...plus,
});
const naitre = (f: (typeof FICHES)[number], plus: Partial<Bete> = {}, choix: Partial<ChoixDeNaissance> = {}, des = sourceDeLaGraine) =>
  naitreEnPersonnage(beteDe(f.id, plus), { ...choixParDefaut(f.espece, cat), ...choix }, des, cat);

it('le catalogue porte des animaux à espèce de naissance, chacune hors de la création', () => {
  expect(FICHES.length).toBeGreaterThan(0);
  expect(FICHES.filter((f) => !f.espece.horsDeLaCreation)).toEqual([]);
});

/** ADE3 72 */
describe.each(['4e', '5e'] as const)('la carrière du familier, cœur %s', (coeur) => {
  const sous = composer(bibliothequeDe(cat), { regles: {}, coeur });
  const especes = collectionDuCatalogue('species', sous);
  const reservees = especes.filter((e) => e.horsDeLaCreation).flatMap((e) => careersForSpecies(e, false, sous).map((c) => c.id));

  it('chaque animal en a une et une seule, restrictions ignorées comprises', () => {
    for (const { espece } of FICHES) for (const ignorer of [false, true])
      expect(careersForSpecies(entreeDe('species', espece.id, sous), ignorer, sous), espece.id).toHaveLength(1);
  });

  it('ne s’offre à aucune espèce de la création, ni sans espèce, restrictions ignorées comprises', () => {
    expect(reservees.length).toBeGreaterThan(0);
    for (const e of [undefined, ...especes.filter((x) => !x.horsDeLaCreation)]) for (const ignorer of [false, true]) {
      const offertes = careersForSpecies(e, ignorer, sous).map((c) => c.id);
      if (ignorer) expect(offertes.length).toBeGreaterThan(0);
      expect(offertes.filter((id) => reservees.includes(id)), e?.id).toEqual([]);
    }
  });

  it('ferme toute autre carrière à l’animal, et la sienne à une autre espèce', () => {
    const humain = especes.find((e) => e.refChar.id === 'humain')!;
    for (const { espece } of FICHES)
      expect(collectionDuCatalogue('careers', sous).filter((c) => carriereOuverteA(c, espece, sous))).toHaveLength(1);
    for (const id of reservees) expect(carriereOuverteA(entreeDe('careers', id, sous)!, humain, sous)).toBe(false);
  });
});

describe.each(FICHES)('$id : naissance en Personnage', (f) => {
  it('entre au Niveau 1 de sa seule carrière, et l’y retrouve sauvée puis relue (ADE3 72)', () => {
    const nee = naitre(f);
    const sienne = { career: careersForSpecies(f.espece, false, cat)[0].id, careerLevel: 1 };
    expect(nee.corps).toMatchObject(sienne);
    const banc = ouvrirLeBanc();
    banc.setState({ possessions: [nee] });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const relue = banc.getState().possessions[0] as Bete;
    expect(relue).toEqual(nee);
    const c = projeterLaBete(relue, undefined, cat);
    expect(c).toMatchObject(sienne);
    expect(levelsForCareer(c.career!, cat).map((n) => n.niveau)).toEqual([1, 2, 3, 4]);
    expect(ecrireLeCorpsDeLaBete(relue, c)).toBe(relue);
  });

  it('tire ses Caractéristiques sur la variation de son espèce, bornes comprises (l.14-31)', () => {
    const attendu = (face: number) => tableTotale(CHAR_KEYS, (k) => {
      const v = f.espece.baseChar[k];
      return v === null ? 0 : typeof v === 'object' ? v.des * face + v.fixe : NaN;
    });
    expect(neAuxFaces(() => 1, (des) => naitre(f, {}, {}, des)).charsRolled).toEqual(attendu(1));
    expect(neAuxFaces((sides) => sides, (des) => naitre(f, {}, {}, des)).charsRolled).toEqual(attendu(10));
  });

  it('a la Sociabilité de son tableau : le tirage du domptage ne s’y ajoute plus (l.25)', () => {
    const domptee = { learnedTraits: [DOMPTAGE], valeursDesTraitsAppris: { [DOMPTAGE]: 11 } };
    const sociabilite = (p: Bete) => effectiveChar(projeterLaBete(p, undefined, cat), 'sociabilite', cat);
    expect(sociabilite(beteDe(f.id, domptee)) - sociabilite(beteDe(f.id)), 'prémisse : le domptage tire un bonus').toBe(11);
    const nee = naitre(f, domptee);
    expect(nee.learnedTraits).toEqual([DOMPTAGE]);
    expect(sociabilite(nee)).toBe(nee.charsRolled!.sociabilite);
  });

  it('commence avec deux Compétences à +5, deux à +3, deux Talents et ses réserves pleines, sous la progression 4e (l.41)', () => {
    const c = projeterLaBete(naitre(f), undefined, cat);
    expect(c.skills.map((s) => s.advances)).toEqual([5, 5, 3, 3]);
    expect(c.talents).toHaveLength(2);
    expect(c).toMatchObject({
      species: f.espece.id, followsCharacterRules: true, xp: 0,
      fate: f.espece.fate.fate, resilience: f.espece.fate.resilience, fortune: fortuneMax(c, cat), resolve: resolveMax(c, cat),
    });
    expect(cleDeProgression(c)).toBe('4e');
  });

  it('teste chaque Compétence sur la Caractéristique que lui donne son espèce (l.89-94)', () => {
    for (const a of f.espece.skills) {
      if (!('id' in a)) continue;
      const defaut = choixParDefaut(f.espece, cat);
      const prise = [...defaut.plus5, ...defaut.plus3].find((r) => r.id === a.id) ?? { id: a.id, ...(a.spec ? { spec: a.spec } : Array.isArray(a.choix) ? { spec: a.choix[0] } : {}) };
      const autres = [...defaut.plus5, ...defaut.plus3].filter((r) => r.id !== a.id);
      const nee = naitre(f, {}, { plus5: [prise, autres[0]], plus3: [autres[1], autres[2]] });
      const attendue = f.espece.caracteristiquesDesCompetences?.find((x) => x.id === a.id)?.characteristic ?? entreeDe('skills', a.id, cat)!.characteristic;
      expect(nee.corps!.skills!.find((s) => s.id === a.id)?.characteristic).toBe(attendue);
    }
  });

  it('teste sans Augmentation une Compétence sur la Caractéristique de son espèce (l.89-94)', () => {
    const c = projeterLaBete(naitre(f), undefined, cat);
    c.skills = [];
    const propres = f.espece.caracteristiquesDesCompetences ?? [];
    expect(propres.length).toBeGreaterThan(0);
    for (const { id, characteristic } of propres) {
      expect(effectiveSkillCharKey(c, { skill: { id } }, undefined, cat), id).toBe(characteristic);
      expect(effectiveSkillCharKey({ ...c, species: undefined }, { skill: { id } }, undefined, cat), id).toBe(entreeDe('skills', id, cat)!.characteristic);
    }
  });

  it('a BE + BFM Blessures à sa Taille de naissance, plus BE par Trait Endurant, le BFM une seule fois (l.9, l.27)', () => {
    const c = projeterLaBete(naitre(f, { learnedTraits: [LIEN] }), undefined, cat);
    const { endurance, 'force-mentale': fm } = c.characteristics;
    const endurant = f.fiche.traits.some((t) => entreeDe('traits', t.id, cat)?.capabilities?.bonusWoundsBE) ? 1 : 0;
    expect(c.wounds).toMatchObject({ max: bonus(endurance) * (1 + endurant) + bonus(fm), ecart: 0 });
    expect(c.wounds.current).toBe(c.wounds.max);
  });

  it('refuse les choix que l’espèce n’offre pas, une Taille hors de sa fiche et une seconde naissance', () => {
    const d = choixParDefaut(f.espece, cat);
    const hors = collectionDuCatalogue('skills', cat).find((s) => !f.espece.skills.some((a) => 'id' in a && a.id === s.id))!;
    const horsTalent = collectionDuCatalogue('talents', cat).find((t) => !f.espece.talents.some((a) => 'id' in a && a.id === t.id))!;
    const refuses: [string, Partial<ChoixDeNaissance>][] = [
      ['trois à +5', { plus5: [...d.plus5, d.plus3[0]], plus3: [d.plus3[1]] }],
      ['trois Compétences', { plus3: [d.plus3[0]] }],
      ['la même deux fois', { plus3: [d.plus3[0], d.plus5[0]] }],
      ['hors de la liste', { plus5: [d.plus5[0], { id: hors.id }] }],
      ['un seul Talent', { talents: [d.talents[0]] }],
      ['le même Talent', { talents: [d.talents[0], d.talents[0]] }],
      ['un Talent hors de la liste', { talents: [d.talents[0], { id: horsTalent.id }] }],
      ['une Taille hors de la fiche', { taille: 'enorme' }],
    ];
    for (const [cas, choix] of refuses) expect(() => naitre(f, {}, choix), cas).toThrow(/Naissance du familier/);
    expect(() => naitreEnPersonnage(naitre(f), d, sourceDeLaGraine, cat)).toThrow(/déjà un Personnage/);
  });

  it('garde son Personnage de projection en écriture, et de sauvegarde en reprise', () => {
    const nee = naitre(f);
    expect(ecrireLeCorpsDeLaBete(nee, projeterLaBete(nee, undefined, cat))).toBe(nee);
    const c = projeterLaBete(nee, undefined, cat);
    const carriere = collectionDuCatalogue('careers', cat)[0].id;
    Object.assign(c, {
      career: carriere, careerLevel: 2, careerHistory: { [carriere]: 2 }, careerSlotChoices: { [carriere]: { a: 'b' } }, xp: 40, corruption: 3, resilience: 0,
      resolve: 0, spells: [collectionDuCatalogue('spells', cat)[0].id], charAdvances: { agilite: 10 },
    });
    c.characteristics.agilite += 10;
    const avancee = ecrireLeCorpsDeLaBete(nee, c);
    const banc = ouvrirLeBanc();
    banc.setState({ possessions: [avancee] });
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const relue = banc.getState().possessions[0] as Bete;
    expect(relue).toEqual(avancee);
    const reprise = projeterLaBete(relue, undefined, cat);
    for (const k of Object.keys(avancee.corps!) as (keyof typeof c)[]) expect(reprise[k], k).toEqual(c[k]);
    expect(reprise.characteristics).toEqual(c.characteristics);
    expect(ecrireLeCorpsDeLaBete(relue, reprise)).toBe(relue);
  });

  it('garde ses seuls Traits psychologiques acquis, sans doublon avec ceux que sa projection repose', () => {
    const nee = naitre(f);
    const c = projeterLaBete(nee, undefined, cat);
    const { groupe } = ciblePsy;
    const muta = mutationById(collectionDuCatalogue('mutations', cat).find((m) => m.passive?.some((op) => op.op === 'grantPsychTrait'))!.id, cat)!;
    attacherLaMutation(c, muta, ciblesAuxDes(muta, desDuTest, cat), [], cat);
    const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 5 };
    applyOps(c, [{ op: 'grantTrait', trait: { id: 'haine', arg: 'elfe' } }], ctx);
    c.activeEffects!.push({ label: 'Effet', bonus: 0, duration: { scale: 'rounds', left: 5 }, grantedPsychTrait: grantPsychTrait(c, PSY.animosite, groupe('nain')) });
    grantPsychTrait(c, PSY.phobie, groupe('elfe'));
    grantPsychTrait(c, PSY.haine, groupe('elfe'));
    c.terreursSubies = [{ brise: 2, groupes: ['elfe'] }];
    const ecrite = ecrireLeCorpsDeLaBete(nee, c, cat);
    expect(ecrite.corps!.psychTraits).toEqual([{ type: PSY.haine, cible: groupe('elfe') }, { type: PSY.phobie, cible: groupe('elfe') }]);
    const reprise = projeterLaBete(ecrite, undefined, cat);
    const trie = (x: typeof c) => (x.psychTraits ?? []).map((p) => JSON.stringify([p.type, p.cible, p.src?.id])).sort();
    expect(trie(reprise)).toEqual(trie(c));
    expect(reprise.terreursSubies).toEqual(c.terreursSubies);
    expect(ecrireLeCorpsDeLaBete(ecrite, reprise, cat)).toBe(ecrite);
  });

  it('sans lien, n’écrit aucun champ de Personnage, même portés par sa projection', () => {
    const p = beteDe(f.id);
    const c = projeterLaBete(p, undefined, cat);
    expect(ecrireLeCorpsDeLaBete(p, c)).toBe(p);
    const nee = naitre(f);
    const porteuse = { ...c, ...nee.corps, fate: undefined, fortune: undefined };
    expect(ecrireLeCorpsDeLaBete(p, porteuse)).toBe(p);
  });
});

const MARQUES = collectionDuCatalogue('traits', cat).filter((t) => t.capabilities?.markMutations).map((t) => t.id);
it('au moins un Trait de Marque tire ses mutations au spawn', () => expect(MARQUES.length).toBeGreaterThan(0));
describe.each(MARQUES)('une bête qui porte %s (#7465)', (marque) => {
  const f = FICHES[0];
  const traits = (c: { traits?: { id: string }[] }) => (c.traits ?? []).map((x) => JSON.stringify(x)).sort();

  it.each([['ordinaire', beteDe(f.id, { learnedTraits: [marque] })], ['née en Personnage', naitre(f, { learnedTraits: [marque] })]])('%s : se lit et se nomme en partie, sans se projeter pour se nommer', (_cas, p) => {
    const banc = ouvrirLeBanc();
    const maitre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Maître', seed: 1 }, cat);
    banc.getState().fixerLeGroupe([maitre]);
    banc.setState({ possessions: [{ ...p, ownerId: maitre.id, label: 'Marquée' }] });
    expect(betesSuivies(banc.getState()).map((b) => b.label)).toEqual(['Marquée']);
    expect(porteurParId(banc.getState(), p.uid)!.mutations!.length).toBeGreaterThan(0);
  });

  it('née en Personnage, relue de son corps : les mêmes Traits et mutations, chacun une fois', () => {
    const deMutation = new Set<string>();
    for (let k = 0; k < 12; k++) {
      const nee = naitre(f, { uid: `pos-${k}`, learnedTraits: [marque] });
      const c = projeterLaBete(nee, undefined, cat);
      const ecrite = ecrireLeCorpsDeLaBete(nee, c, cat);
      expect(ecrite.corps!.mutations).toEqual(c.mutations);
      const relue = projeterLaBete(ecrite, undefined, cat);
      expect([traits(relue), relue.mutations]).toEqual([traits(c), c.mutations]);
      for (const m of c.mutations!) for (const op of m.passive ?? []) if (op.op === 'grantTrait') deMutation.add(m.id);
    }
    expect(deMutation.size, 'chemin : des mutations tirées posent un Trait').toBeGreaterThan(0);
  });
});

it('une save relue élague le corps d’une bête de ce que le catalogue ne connaît pas (#2333)', () => {
  const banc = ouvrirLeBanc();
  const etat = (id: string) => ({ id, value: 1 });
  banc.setState({ possessions: [beteDe(FICHES[0].id, { corps: { conditions: [etat('etat-hors-catalogue'), etat('sonne')] as never } })] });
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  expect((banc.getState().possessions[0] as Bete).corps!.conditions).toEqual([etat('sonne')]);
});

const VARIABLES = FICHES.flatMap((f) => f.fiche.optionals.flatMap((o) => {
  const taille = isOptionalNote(o) ? null : sizeFromTraits([o]);
  return taille ? [{ ...f, taille }] : [];
}));

it('au moins une fiche offre une Taille facultative', () => expect(VARIABLES.length).toBeGreaterThan(0));

it.each(VARIABLES)('$id à la Taille $taille : mêmes Caractéristiques, 2 × BE + BFM, sa Taille lue partout le BFM une seule fois même liée (l.33-37)', (f) => {
  const nee = neAuxFaces((sides) => sides, (des) => naitre(f, { learnedTraits: [LIEN] }, { taille: f.taille }, des));
  expect(nee.charsRolled).toEqual(neAuxFaces((sides) => sides, (des) => naitre(f, {}, {}, des)).charsRolled);
  const c = projeterLaBete(nee, undefined, cat);
  const { endurance, 'force-mentale': fm } = c.characteristics;
  const endurant = f.fiche.traits.some((t) => entreeDe('traits', t.id, cat)?.capabilities?.bonusWoundsBE) ? 1 : 0;
  expect(c.wounds.max).toBe(bonus(endurance) * (2 + endurant) + bonus(fm));
  expect([c.size, sizeFromTraits(c.traits), profilDeLaBete(nee, cat).size]).toEqual([f.taille, f.taille, f.taille]);
  expect(ownEnc(nee, cat)).toBeGreaterThan(ownEnc(naitre(f), cat));
});

it('aucune espèce hors de la création ne s’offre à la création ni au tirage d’espèce', () => {
  const hors = new Set<string>(collectionDuCatalogue('species', cat).filter((e) => e.horsDeLaCreation).map((e) => e.id));
  const offertes = (['4e', '5e'] as const).flatMap((procedure) => especesOffertes({ procedure }, cat).map((e) => e.id));
  const tirees = randomSpeciesTable(undefined, cat).entries.flatMap((r) => r.ids);
  expect(offertes.length * tirees.length).toBeGreaterThan(0);
  expect([...offertes, ...tirees].filter((id) => hors.has(id))).toEqual([]);
});
