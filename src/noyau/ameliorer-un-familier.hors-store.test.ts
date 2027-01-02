/**
 * #7465 — « Améliorer un familier » : le créateur vise son familier créé, réussit un Test de Recherche Difficile, et le
 * familier reçoit l'offre d'une Activité de son espèce, sans budget, perdue à la clôture. Une Augmentation du familier dans
 * la Compétence testée soutient son créateur, ici et à toute autre Activité, sous le plafond des aidants du Test. Le
 * familier accomplit l'Activité offerte par les gestes d'un héros : ses PX, son Test, ses acquis, la bourse et le sac de son
 * créateur. VDM 13 l.15-26 ; VDM 83 l.169 ; LDB 12 l.187-198 ; LDB 23 l.60-70, l.130-134 ; ACE 93 l.17-42
 */
import type { ActivityDef } from '../engine/equipageDEtape';
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effectOpDeSceneSchema } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { createHero } from '../engine/character';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { buyTalent } from '../engine/advancement';
import { ecrireLeCorpsDeLaBete, type Possession } from '../engine/possession';
import { applyTalentAcquisition, maximaDesReserves, reporterLaHausseDesMaxima } from '../engine/talentEffects';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import {
  activityById,
} from '../engine/activities';
import { cleDEntrainement, entrainementOptions, learnableTalents } from '../engine/apprentissage';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetInconnu } from '../engine/items/objetInconnu.testkit';
import { toBrass } from '../engine/money';
import { testValue } from '../engine/skills';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { humanizeOp } from './codex/humanize';
import { texteRedige } from '../hote/journal.testkit';
import { humanizeRefus } from './codex/refus';
import { applyLeafOps } from './effets/ops';
import { soutiensPossibles } from './effets/testEtendu';
import {
  clore,
  confirmerLeTestDuFlow,
  offreALOp,
  pratiquer,
  preJetPropose,
  tirerSansEffet,
  activiteOuverte,
  issueDActivite,
  idDeLActivite,
} from './interlude.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { interludeEnVue } from './interludeEnVue';
import { porteurParId } from './monde/combatants';
import { laBeteHorsRencontre } from './monde/spawn';
import { coutDeLActivite, offreDe } from './verdictsDInterlude/offre';
import { refusDeLaComposition } from './verdictsDInterlude/composition';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { tableTotale } from '../lib/tableTotale';
import { corruptionDue } from './corruptionDue.testkit';
import { testOuvert } from './testDeScene.testkit';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';

type Bete = Possession & { nature: 'bete' };
const COMBAT = 'familier-de-combat';
const SORTS = 'familier-de-sorts';
const POUVOIR = 'familier-de-pouvoir';
type Fiche = typeof COMBAT | typeof SORTS | typeof POUVOIR;
const COMMUNES = ['entrainement', 'learn'];
const ARME = 'entrainement-arme-inhabituelle';
const OBJETS = 'tester-objets-magiques';
const RECHERCHE = { id: 'recherche', characteristic: 'intelligence' as const, advances: 10 };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ graine: 7 }); });
const g = () => banc.getState();
const cat = () => g().catalogue;
const AMELIORER = () => collectionDuCatalogue('activities', cat()).find((a) => offreALOp(a, 'activiteOfferte'))!.id;
const betes = () => g().possessions as Bete[];
const animaux = (id: string) => reglageDuChoixDeFenetre(g(), 'interlude', 'animal', id).valeurs?.map((v) => v.valeur);

/** Un sorcier qui sait la Recherche, ses familiers `fiches` nés par l'op du Rituel, chacun ses Compétences remplacées par
 *  `sues`, et son interlude ouvert. */
function poser(fiches: readonly Fiche[], sues: object[] = [], autres: (ownerId: string) => Bete[] = () => []): Combatant {
  const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Maître', seed: 1, careerTalent: { id: 'magie-mineure' } }, cat());
  const maitre: Combatant = { ...nu, characteristics: { ...nu.characteristics, intelligence: 45 }, skills: [RECHERCHE, { id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 10 }] };
  banc.setState({ party: [{ ...maitre, aiControlled: true }], possessions: [] });
  for (const id of fiches) {
    applyLeafOps(g, banc.setState, g().party[0], { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id }, domain: { id: 'feu' }, traits: [] } }] },
      { idNeuf: idsDeTest, auteurId: maitre.id });
  }
  banc.setState({ party: [maitre], possessions: [...betes().map((p) => ({ ...p, corps: { ...p.corps, skills: sues } }) as Bete), ...autres(maitre.id)] });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(g);
  expect(g().interlude?.phase).toBe('activities');
  return maitre;
}
/** Un animal né en Personnage et lié à son maître, et un chien dressé. ADE3 68 ; ADE3 70 */
const animauxOrdinaires = (ownerId: string): Bete[] => {
  const fiche = collectionDuCatalogue('creatures', cat()).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const lien = collectionDuCatalogue('traits', cat()).find((x) => x.capabilities?.lienDeVie)!.id;
  const bete = (uid: string, id: string, learnedTraits: string[]): Bete => ({ uid, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id }, learnedTraits });
  const lie = naitreEnPersonnage(bete('lie', fiche.id, [lien]), choixParDefaut(entreeDe('species', fiche.especeDeNaissance!.id, cat())!, cat()), sourceDeLaGraine, cat()) as Bete;
  return [lie, bete('chien', 'chien', ['dresse-garde'])];
};
const ameliorer = (maitre: Combatant, animalUid: string, reussi = true) => {
  pratiquer(g, maitre.id, AMELIORER(), { animalUid });
  confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
};

describe('l’offre au familier (VDM 13 l.19-26)', () => {
  it.each([[COMBAT, ARME, OBJETS], [SORTS, OBJETS, ARME], [POUVOIR, OBJETS, ARME]] as const)('%s : ses trois Activités à coût nul, l’autre refusée à son espèce', (fiche, sienne, autre) => {
    const maitre = poser([fiche], [RECHERCHE]);
    const [{ uid }] = betes();
    const refus = (id: string) => refusDeLActivite(g(), uid, activityById(id, cat())!);
    expect(refus(sienne)).toMatchObject({ motif: 'noActivityLeft' });
    const restantes = g().interlude!.perHero[maitre.id].left;
    ameliorer(maitre, uid);
    for (const id of [...COMMUNES, sienne]) {
      expect([id, offreDe(g(), uid, id), coutDeLActivite(g(), uid, activityById(id, cat())!), refus(id)]).toEqual([id, 0, 0, null]);
      expect(offreDe(g(), maitre.id, id), 'l’offre n’est pas au maître').toBe(-1);
    }
    expect(refus(autre)).toMatchObject({ motif: 'activiteHorsDuFamilier' });
    expect(refus('revenus')).toMatchObject({ motif: 'activiteHorsDuFamilier' });
    expect(g().interlude!.perHero[uid]).toMatchObject({ left: 0, granted: 0 });
    expect(g().interlude!.perHero[maitre.id].left).toBe(restantes - 1);
  });

  it('chaque réussite en offre une, au seul familier visé ; l’échec n’offre rien et coûte l’Activité', () => {
    const maitre = poser([COMBAT, SORTS]);
    const [combat, sorts] = betes().map((p) => p.uid);
    ameliorer(maitre, combat);
    ameliorer(maitre, combat);
    expect(g().interlude!.perHero[combat].modificateurs).toHaveLength(2);
    ameliorer(maitre, sorts, false);
    expect(g().interlude!.perHero[sorts]).toBeUndefined();
    expect(g().interlude!.perHero[maitre.id].left).toBe(0);
  });

  it('se relit de la sauvegarde, et se perd à la clôture', () => {
    const maitre = poser([COMBAT]);
    const [{ uid }] = betes();
    ameliorer(maitre, uid);
    const avant = structuredClone(g().interlude);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(g().interlude).toEqual(avant);
    expect(offreDe(g(), uid, ARME)).toBe(0);
    clore(banc);
    banc.actions.ouvrirLInterlude(1);
    expect(offreDe(g(), uid, ARME)).toBe(-1);
  });

  it('l’offre se dit au journal, au Codex et dans son refus', () => {
    const maitre = poser([COMBAT]);
    const [{ uid }] = betes();
    const { journal } = ditParLeGeste(banc, () => ameliorer(maitre, uid));
    expect(journal.map(texteRedige).join('\n')).toMatch(/peut entreprendre une Activité avant la fin de l’intermède, au choix : Entraînement, Apprentissage particulier, /);
    expect(humanizeOp({ op: 'activiteOfferte', auFamilier: true }, cat())).toContain('le familier choisi peut entreprendre');
    expect(humanizeRefus(refusDeLActivite(g(), uid, activityById(OBJETS, cat())!), cat())).toMatch(/pas permise à son espèce/);
  });

  it('l’op offre au héros des Activités, ou au familier sans les nommer', () => {
    const admise = (o: object) => parserSousCatalogue(effectOpDeSceneSchema, { type: 'ops', on: 'heros', ops: [{ op: 'activiteOfferte', ...o }] }, cat()).success;
    expect([{ activites: ['learn'] }, { auFamilier: true }, {}, { auFamilier: true, activites: ['learn'] }, { auFamilier: true, malgreLaDette: true }].map(admise)).toEqual([true, true, false, false, false]);
  });
});

describe('le familier visé (VDM 13 l.19)', () => {
  it('seul un familier créé s’offre : ni l’animal lié, ni l’animal dressé', () => {
    const maitre = poser([SORTS], [], animauxOrdinaires);
    banc.actions.fenetreChoisir('interlude', 'activite', AMELIORER(), maitre.id);
    expect(animaux(maitre.id)).toEqual([betes()[0].uid]);
    const { composition, pratiquer: geste } = interludeEnVue(g())!.heros.find((h) => h.id === maitre.id)!;
    expect(composition.find((c) => c.axe === 'animal')!.libelle).toBe('Familier');
    expect(humanizeRefus(geste!.refus, cat())).toBe('Choisissez un familier.');
    pratiquer(g, maitre.id, AMELIORER(), { animalUid: 'lie' });
    expect(testOuvert(g())).toBeNull();
    expect(refusDeLActivite(g(), 'lie', activityById('learn', cat())!)).toMatchObject({ motif: 'activiteHorsDuFamilier' });
  });

  it('sans familier créé, l’Activité est fermée et dit pourquoi', () => {
    const maitre = poser([], [], animauxOrdinaires);
    const activite = reglageDuChoixDeFenetre(g(), 'interlude', 'activite', maitre.id).valeurs!.find((v) => v.valeur === AMELIORER())!;
    expect(activite.refus).toMatchObject({ motif: 'aucunFamilierAAmeliorer', qui: 'Maître' });
  });
});

describe('le Soutien du familier (VDM 13 l.19 ; VDM 83 l.169 ; LDB 12 l.195)', () => {
  it.each([['avec une Augmentation', [RECHERCHE], 10], ['sans Augmentation', [], 0]] as const)('au Test de Recherche Difficile, %s', (_nom, sues, bonus) => {
    const maitre = poser([SORTS], [...sues]);
    pratiquer(g, maitre.id, AMELIORER(), { animalUid: betes()[0].uid });
    expect(testOuvert(g())).toMatchObject({ actorId: maitre.id, difficulty: 'difficile', target: testValue(maitre, { skill: { id: 'recherche' } }) - 20 + bonus });
  });

  it.each([[[RECHERCHE], 10], [[], 0]] as const)('à une autre Activité du créateur, en ligne de son pré-jet', (sues, bonus) => {
    const maitre = poser([SORTS], [...sues], animauxOrdinaires);
    const def = { ...activityById(OBJETS, cat())!, where: undefined };
    const { mods, target, value } = preJetPropose(g(), maitre.id, def)!;
    expect(mods.map((m) => [m.value, m.by])).toEqual(bonus ? [[bonus, [{ id: betes()[0].uid }]]] : []);
    expect(target).toBe(value - 10 + bonus);
  });

  it('compté par voie : la voie soutenue passe devant la meilleure valeur nue', () => {
    const maitre = poser([SORTS], [RECHERCHE]);
    const survie = { id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 15 } as Combatant['skills'][number];
    banc.setState({ party: [{ ...g().party[0], skills: [...maitre.skills, survie] }] });
    const value = testValue(g().party[0], { skill: { id: 'recherche' } });
    expect(testValue(g().party[0], { skill: { id: 'survie-en-exterieur' } })).toBe(value + 5);
    const rien: FlowDeScene = { kind: 'sequence', etapes: [] };
    const flow: FlowDeScene = { kind: 'test', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire', ou: [{ skill: { id: 'recherche' }, difficulty: 'intermediaire' }] }, reussite: rien, echec: rien };
    const def = { ...activityById(OBJETS, cat())!, where: undefined, flow } as ActivityDef;
    expect(preJetPropose(g(), maitre.id, def)).toMatchObject({ test: { skill: { id: 'recherche' } }, value, mods: [{ value: 10 }], target: value + 10 });
  });

  it('l’Assistant magique y donne ses +20, une fois', () => {
    const maitre = poser([POUVOIR], [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 5 }]);
    const { mods } = preJetPropose(g(), maitre.id, activityById('identify', cat())!)!;
    expect(mods.map((m) => m.value)).toEqual([20]);
  });
});

describe('un seul Soutien, sous le plafond (LDB 12 l.187-198 ; VDM 12 l.151 ; ADE3 68 l.5)', () => {
  const sujet = { skill: { id: 'recherche' } };
  it('le familier créé et l’animal né en Personnage soutiennent hors combat, une fois, jamais le chien dressé', () => {
    const maitre = poser([SORTS], [RECHERCHE], animauxOrdinaires);
    expect(soutiensPossibles(g(), g().party[0], sujet).map((c) => c.id)).toEqual([maitre.id, betes()[0].uid, 'lie']);
    expect(soutiensPossibles(g(), g().party[0], sujet, []), 'un groupe sans leur maître ne les a pas').toEqual([]);
  });

  it('au Test d’un Flow, six familiers instruits donnent le Bonus d’Intelligence du maître au plus, cinq', () => {
    const maitre = poser([SORTS, SORTS, SORTS, SORTS, SORTS, SORTS], [RECHERCHE]);
    pratiquer(g, maitre.id, AMELIORER(), { animalUid: betes()[0].uid });
    expect(testOuvert(g())!.target).toBe(testValue(maitre, sujet) - 20 + 50);
  });
});

/** Le maître, sa bourse pleine, a offert une Activité à son familier `fiche`, aux Compétences `sues` et riche de `xp` PX. */
function offrir(fiche: Fiche, { sues = [] as object[], xp = 1000, brass = 24000 } = {}) {
  const nu = poser([fiche], sues);
  banc.setState({
    party: [withBourseMoney(nu, { gold: 0, silver: 0, brass }, idsDeTest)],
    possessions: betes().map((p) => ({ ...p, corps: { ...p.corps, xp } }) as Bete),
  });
  const uid = betes()[0].uid;
  ameliorer(nu, uid);
  expect(offreDe(g(), uid, 'learn')).toBe(0);
  return { maitre: nu.id, uid };
}
const familier = () => porteurParId(g(), betes()[0].uid)!;
const bourse = () => toBrass(bourseOf(g().party[0]));
/** Lance le Test de l'Activité, le pose, puis le confirme. */
function tester(success: boolean, sl: number, roll = success ? 10 : 95): void {
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll, success: verdictFixe(success), sl: drFixe(sl) }));
  banc.actions.jetValider('cascade');
}
/** Le familier est le même après sauvegarde, et son offre est prise. */
function relu(): void {
  const avant = structuredClone(familier());
  expect(offreDe(g(), avant.id, 'learn')).toBe(-1);
  expect(refusDeLActivite(g(), avant.id, activityById('learn', cat())!)).toMatchObject({ motif: 'noActivityLeft' });
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  expect(familier()).toEqual(avant);
}
const TALENT = 'dur-a-cuire';
const sansLaBourse = (h: Combatant) => ({ ...h, items: h.items?.filter((i) => i.trappingId !== 'bourse') });

describe('le familier accomplit son Activité (VDM 13 l.19-26)', () => {
  it('Entraînement : ses PX, la bourse du maître, son Augmentation (LDB 23 l.130-134)', () => {
    const { uid } = offrir(COMBAT);
    const avant = { xp: familier().xp!, bourse: bourse(), maitre: sansLaBourse(g().party[0]) };
    const opt = entrainementOptions(familier(), cat()).find((o) => o.kind === 'caracteristique')!;
    pratiquer(g, uid, 'entrainement', { entrainement: cleDEntrainement(opt), tuteur: 4 });
    expect(familier().charAdvances?.[opt.id as 'force']).toBe(opt.advances + 1);
    expect(familier().xp).toBe(avant.xp - opt.xpCost);
    expect(bourse()).toBe(avant.bourse - opt.xpCost - 4);
    expect(sansLaBourse(g().party[0]), 'le maître n’a payé que d’argent').toEqual(avant.maitre);
    relu();
  });

  it.each([[true, 1], [false, 0]] as const)('Apprentissage particulier, réussite %s : PX et tuteur dépensés (LDB 23 l.60-70)', (reussi, fois) => {
    const { uid } = offrir(SORTS);
    const avant = { xp: familier().xp!, bourse: bourse(), maitre: sansLaBourse(g().party[0]) };
    const { xpCost } = learnableTalents(familier(), cat()).find((o) => o.id === TALENT)!;
    pratiquer(g, uid, 'learn', { talentId: TALENT, tuteur: 5 });
    expect(activiteOuverte(g())).toMatchObject({ heroId: uid, talentId: TALENT, difficulty: 'difficile' });
    tester(reussi, reussi ? 1 : -1);
    expect((familier().talents ?? []).filter((x) => x.talentId === TALENT)).toHaveLength(fois);
    expect(familier().xp).toBe(avant.xp - xpCost);
    expect(avant.bourse - bourse()).toBeGreaterThan(0);
    expect(sansLaBourse(g().party[0])).toEqual(avant.maitre);
    expect(familier().echecsDApprentissage).toEqual(reussi ? undefined : { [TALENT]: 1 });
    relu();
  });

  it('Entraînement avec une arme inhabituelle : il maîtrise l’arme de son sac (ACE 93 l.17-21)', () => {
    const { uid } = offrir(COMBAT, { sues: [{ id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 5 }] });
    const rare = { ...itemFromTrappingById('dague', () => 'rare', undefined, undefined, cat())!, requiresMastery: true };
    banc.setState({ possessions: betes().map((p) => ({ ...p, items: [...p.items, rare] })) });
    pratiquer(g, uid, ARME, { itemUid: 'rare' });
    expect(activiteOuverte(g())).toMatchObject({ heroId: uid, difficulty: 'complexe' });
    tester(true, 1);
    expect(familier().masteredWeapons).toEqual(['dague']);
    expect(g().party[0].masteredWeapons).toBeUndefined();
    relu();
  });

  it('Tester des objets magiques : ceux du sac du maître, au Test de Recherche du familier (ACE 93 l.33-42)', () => {
    const { uid } = offrir(POUVOIR, { sues: [RECHERCHE] });
    const objet = objetInconnu({ ...itemFromTrappingById('dague', () => 'mystere', undefined, undefined, cat())!, qualities: [{ id: 'magique' }] }, cat());
    banc.setState({ party: g().party.map((h) => ({ ...h, items: [...h.items!, objet] })) });
    pratiquer(g, uid, OBJETS, { itemUid: 'mystere' });
    expect(activiteOuverte(g())).toMatchObject({ heroId: uid, teste: { skill: { id: 'recherche' } } });
    tester(true, 4);
    expect(g().party[0].items!.find((i) => i.uid === 'mystere')).toMatchObject({ magicKnown: true });
    expect(g().party[0].items!.find((i) => i.uid === 'mystere')!.identified).not.toBe(false);
    relu();
  });

  it('Tester des objets magiques, échec impressionnant : la Corruption menace le familier (ACE 93 l.39-41)', () => {
    const { uid } = offrir(POUVOIR, { sues: [RECHERCHE] });
    const objet = objetInconnu(itemFromTrappingById('dague', () => 'mystere', undefined, undefined, cat())!, cat());
    banc.setState({ party: g().party.map((h) => ({ ...h, items: [...h.items!, objet] })) });
    pratiquer(g, uid, OBJETS, { itemUid: 'mystere' });
    tester(false, -5);
    expect(corruptionDue(g())).toMatchObject({ heroId: uid, niveau: 'mineure' });
  });

  it('tout ce qu’un Talent écrit sur lui se relit de la bête', () => {
    poser([SORTS]);
    const [bete] = betes();
    const corps = { ...bete.corps, xp: 100000 };
    const riche = () => laBeteHorsRencontre({ ...bete, corps }, cat());
    const relue = (c: Combatant) => laBeteHorsRencontre(ecrireLeCorpsDeLaBete({ ...bete, corps }, c, cat()) as Bete, cat());
    const talents = learnableTalents(riche(), cat()).map(({ id }) => (c: Combatant) => {
      const maxima = maximaDesReserves(c, cat());
      expect([id, buyTalent(c, id, undefined, cat()).ok]).toEqual([id, true]);
      applyTalentAcquisition(c, id, undefined, cat());
      reporterLaHausseDesMaxima(c, maxima, cat());
      return id;
    });
    expect(talents.length).toBeGreaterThan(100);
    for (const apprendre of talents) {
      const c = structuredClone(riche());
      const id = apprendre(c);
      const lu = relue(c);
      expect([id, lu]).toEqual([id, { ...c, wounds: lu.wounds }]);
    }
  });
});

describe('ce qui ferme l’Activité du familier', () => {
  const refus = (uid: string, cibles: object, activite = 'learn', plus: object = {}) =>
    refusDeLaComposition(g(), uid, { activite, cibles, atouts: [], defauts: [], ...plus });
  it.each([COMBAT, SORTS, POUVOIR] as const)('%s : ses interdits, au Talent et à la Compétence (VDM 13 l.24 ; VDM 83 l.81, l.173)', (fiche) => {
    const { uid } = offrir(fiche);
    const { interdits } = entreeDe('species', betes()[0].corps!.species, cat())!;
    for (const { id } of interdits!.talents) expect([id, refus(uid, { talentId: id })]).toEqual([id, expect.objectContaining({ motif: 'progressionRefusee', raison: { motif: 'interditALEspece' } })]);
    const offertes = entrainementOptions(familier(), cat());
    for (const { id, ...r } of interdits!.skills) expect(offertes.filter((o) => o.id === id && (!('spec' in r) || o.spec === r.spec))).toEqual([]);
  });

  it.each([[{ xp: 0 }, 'pxInsuffisantsDuHeros'], [{ brass: 0 }, 'bourseInsuffisante'], [{}, null]] as const)('ses PX et la bourse du maître, chacun à son compte : %o', (avoirs, motif) => {
    const { uid } = offrir(SORTS, avoirs);
    const entrainement = cleDEntrainement(entrainementOptions(familier(), cat())[0]);
    for (const r of [refus(uid, { talentId: TALENT }), refus(uid, {}, 'entrainement', { entrainement })]) expect(r).toEqual(motif && expect.objectContaining({ motif }));
  });
});

describe('l’offre à l’écran (VDM 13 l.19-26)', () => {
  const vue = () => interludeEnVue(g())!.heros;
  it('le familier suit son maître, sous son nom, avec ses trois Activités, sans banque ni commande', () => {
    const { maitre, uid } = offrir(COMBAT);
    expect(vue().map((h) => h.id)).toEqual([maitre, uid]);
    expect(vue()[1]).toMatchObject({ restantes: 1, recues: 1, px: 1000, bourse: vue()[0].bourse, activites: [], depot: null });
    expect(vue()[1].nom).not.toBe(vue()[0].nom);
    const [activite] = vue()[1].composition;
    expect(activite.valeurs.map((v) => v.geste.args)).toEqual([...COMMUNES, ARME].map((id) => ['interlude', 'activite', id, uid]));
    banc.actions.fenetreChoisir('interlude', 'activite', 'learn', uid);
    expect(vue()[1].composee?.id).toBe('learn');
    expect(vue()[1].composition.find((c) => c.axe === 'talent')!.valeurs.length).toBeGreaterThan(20);
  });
});

describe('l’échec d’Apprentissage dure (LDB 23 l.70)', () => {
  it('d’un intermède à l’autre, sauvegarde relue, jusqu’au Talent appris', () => {
    const { maitre, uid } = offrir(SORTS);
    pratiquer(g, uid, 'learn', { talentId: TALENT, tuteur: 5 });
    tester(false, -1);
    clore(banc);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(g);
    ameliorer(g().party.find((h) => h.id === maitre)!, uid);
    const bonus = () => preJetPropose(g(), uid, activityById('learn', cat())!, { talentId: TALENT })!.mods.map((m) => m.value);
    expect(bonus()).toEqual([10]);
    pratiquer(g, uid, 'learn', { talentId: TALENT, tuteur: 5 });
    tester(true, 1);
    expect(familier().talents!.some((x) => x.talentId === TALENT)).toBe(true);
    expect(familier().echecsDApprentissage).toEqual({});
  });
});

describe('sous l’édition 5e, la progression du familier reste celle de la 4e', () => {
  it.each([COMBAT, SORTS, POUVOIR] as const)('%s naît, chacune de ses Compétences une fois, sous son id 5e', (fiche) => {
    banc = ouvrirLeBanc({ graine: 7, catalogue: catalogueDuJeu5e() });
    const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Maître', seed: 1, careerTalent: { id: 'magie-mineure' } }, cat());
    banc.setState({ party: [{ ...nu, aiControlled: true }], possessions: [] });
    applyLeafOps(g, banc.setState, g().party[0], { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id: fiche }, domain: { id: 'feu' }, traits: [] } }] },
      { idNeuf: idsDeTest, auteurId: nu.id });
    const cles = familier().skills.map((s) => `${s.id}:${s.spec ?? ''}`);
    expect(cles.length).toBeGreaterThan(0);
    expect(new Set(cles).size).toBe(cles.length);
    expect(cles.filter((c) => /:(parade|escrime)$/.test(c)).length).toBeLessThanOrEqual(1);
  });

  it.each([[COMBAT, ARME, 'noWeaponToMaster'], [SORTS, OBJETS, 'noArtefact'], [POUVOIR, OBJETS, 'noArtefact']] as const)('%s : ses trois Activités s’ouvrent ou disent ce qui leur manque, et l’Apprentissage le change', (fiche, sienne, motif) => {
    banc = ouvrirLeBanc({ graine: 7, catalogue: catalogueDuJeu5e() });
    const { uid } = offrir(fiche, { sues: [RECHERCHE] });
    const refus = tableTotale([...COMMUNES, sienne], (id) => refusDeLaComposition(g(), uid, { activite: id, cibles: {}, atouts: [], defauts: [] }, false));
    expect(refus).toEqual({ entrainement: null, learn: null, [sienne]: expect.objectContaining({ motif }) });
    pratiquer(g, uid, 'learn', { talentId: TALENT, tuteur: 5 });
    tester(true, 1);
    expect(familier().talents!.some((x) => x.talentId === TALENT)).toBe(true);
    relu();
  });
});
