/**
 * La fiche vivante de la création ne porte que les choix posés ; un choix à venir reste vide (`heroDesChoix`), et
 * l'utilisation d'un Talent octroyé ou tiré est un choix du joueur. `createHero` garde la complétion au dé. LDB 06 l.168, l.219 ; LDB 09 l.40 ; LDB 10 l.17 ; ADE II 18 l.26 ; #7158
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import * as personnage from '../../engine/character';
import { signesAuChoix } from '../../engine/creation';
import { adresseDeCreation, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import { refKey } from '../../engine/careerSlots';
import { rollDice } from '../../engine/dice';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { idDeFixtureSousCatalogue, MAINS_NUES_DE_TEST, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDeCreation, LIVRE_DE_CREATION } from '../../engine/creationDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { apercuDuHeros, buildHero, refusDuBrouillon, validateStep } from './choixDuBrouillon';
import { careerSkillEntries, desDesDotations, draftChars, speciesSkillRefs, speciesTalentsAcquis, withSpeciesSkillTier, withStar } from './brouillon';
import { carrieresOffertes, draftLevel, especesOffertes, newDraft, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { apresLeGeste } from './pagesDeLaCreation';
import { rubriquesDeLaPage, type PageDeCreation } from './vueDeLaCreation';
import { avecLesTalents, brouillonAuxJets } from './remplir.testkit';
import { enTexte } from '../../lib/enTexte';

const source = { book: 'livre-de-base', page: 1 } as const;
const vierge = catalogueDeCreation();
type Talent = NonNullable<LivreDeTest['talents.json']>[number];

/** Le Talent de fixture à utilisation au choix (LDB 09 l.40 ; LDB 10 l.17), que l'espèce de fixture octroie et le signe de
 *  fixture aussi ; le Talent de fixture que la table de l'espèce tire, à utilisation au choix lui aussi ; les deux options
 *  de son entrée « A ou B » ; le Talent du Niveau 1 de la carrière de fixture. */
const TALENT = idDeFixtureSousCatalogue('talent', 'talent-a-utilisation-de-test', undefined, vierge);
const TIRE = idDeFixtureSousCatalogue('talent', 'talent-tire-de-test', undefined, vierge);
const OPTIONS = (['option-a-de-test', 'option-b-de-test'] as const).map((id) => idDeFixtureSousCatalogue('talent', id, undefined, vierge));
const DU_NIVEAU = idDeFixtureSousCatalogue('talent', 'talent-du-niveau-de-test', undefined, vierge);
const USAGES = ['usage-a', 'usage-b'] as const;
const NOM = 'Talent à utilisation de test';
const talent = (id: string, label: string, usages: readonly string[] = []): Talent => ({
  id, type: 'talents', label, desc: 'Talent de la fixture.', source, max: 2, specs: usages.map((u) => ({ id: u, label: `Usage ${u}` })),
});
/** Huit Compétences de fixture : les six premières à l'espèce, les quatre dernières au Niveau 1. */
const COMPETENCES = Array.from({ length: 8 }, (_, k) => idDeFixtureSousCatalogue('skill', `competence-de-test-${k}`, undefined, vierge));
const TABLE = idDeFixtureSousCatalogue('talentsAleatoires', 'talents-aleatoires-de-test', undefined, vierge);
const ESPECE = idDeFixtureSousCatalogue('species', 'espece-a-utilisation-de-test', undefined, vierge);
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-test', undefined, vierge);
const [humain] = LIVRE_DE_CREATION['species.json'];
const [signeATalent] = signesAuChoix(vierge).filter((s) => s.ops?.some((op) => op.op === 'grantTalent'));

const cat = catalogueDeCreation({
  'talents.json': [talent(TALENT, NOM, USAGES), talent(TIRE, 'Talent tiré de test', ['usage-c', 'usage-d']), ...OPTIONS.map((id) => talent(id, id)), talent(DU_NIVEAU, 'Talent du Niveau de test'), talent('maitre-artisan', 'Maître artisan de test')],
  'skills.json': COMPETENCES.map((id) => ({ id, type: 'skills', label: id, characteristic: 'sociabilite', acces: 'base', specs: [], source })),
  'talents-aleatoires.json': [{ id: TABLE, type: 'talents-aleatoires', label: 'Table de test', die: { n: 1, sides: 10 }, source, entries: [{ id: TIRE, min: 1, max: 10 }] }],
  'species.json': [{ ...humain, id: ESPECE, label: 'Espèce de test',
    skills: COMPETENCES.slice(0, 6).map((id) => ({ id })),
    talents: [{ id: TALENT, choix: true }, { pick: 1, of: OPTIONS.map((id) => ({ id })) }, { pick: 1, table: { id: TABLE } }] }],
  'careers.json': [...LIVRE_DE_CREATION['careers.json'], { id: CARRIERE, type: 'careers', label: 'Carrière de test', class: { id: 'citadins' }, races: ['humain'], source }],
  'careerLevels.json': [{ id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau de test', carriere: { id: CARRIERE }, niveau: 1, skills: COMPETENCES.slice(4).map((id) => ({ id })),
    talents: [{ id: DU_NIVEAU }], trappings: [], characteristics: ['sociabilite'], statut: { tier: 'bronze', standing: 1 }, source }],
  'stars.json': { ...LIVRE_DE_CREATION['stars.json'], entries: LIVRE_DE_CREATION['stars.json'].entries.map((s) => (s.id === signeATalent.id ? { ...s, ops: [{ op: 'grantTalent', talent: { id: TALENT, choix: true } }] } : s)) },
  'trappings.json': [MAINS_NUES_DE_TEST],
  'reglesOptionnelles.json': [...LIVRE_DE_CREATION['reglesOptionnelles.json'],
    { id: 'creation-5e', type: 'reglesOptionnelles', label: 'Création 5e', citation: 'CRB 005 l.13', group: 'Création', kind: 'flag', default: false, coeur: '4e' },
    { id: 'creation-signes-astraux', type: 'reglesOptionnelles', label: 'Signes astraux', citation: 'ADE II 18 l.3', group: 'Création', kind: 'flag', default: true },
    { id: 'creation-plancher-des-caracteristiques', type: 'reglesOptionnelles', label: 'Plancher', citation: 'CRB 102 l.19', group: 'Création', kind: 'flag', default: true },
    { id: 'creation-points-caracteristique-inexistante', type: 'reglesOptionnelles', label: 'Points retirés', citation: 'CRB 014 l.17', group: 'Création', kind: 'param', default: 10, min: 0, max: 16, step: 1 }],
});
const ADRESSE_ESPECE = adresseDeCreation.especeTalent(0);
const ADRESSE_SIGNE = adresseDeCreation.signe(0);
const ADRESSE_TIRE = adresseDeCreation.especeTirage(2, 0);

const cle = (r: { id: string; spec?: string }) => refKey(r.id, r.spec);
const leve = (seed: number): CreatorDraft => withCareer(withSpecies(newDraft(seed, cat), ESPECE), CARRIERE);
const talentsDe = (h: Combatant, id: string) => h.talents.filter((x) => x.talentId === id).map((x) => cle({ id: x.talentId, spec: x.spec }));
const sansSpec = (d: CreatorDraft, adresse: AdresseDeCreation): CreatorDraft => ({ ...d, specChoices: Object.fromEntries(Object.entries(d.specChoices).filter(([a]) => a !== adresse)) });
/** Les Talents que la page des Talents marque acquis (`acquis/`), à leur utilisation. */
const acquisDeLaPage = (d: CreatorDraft) => rubriquesDeLaPage(d, 'skills.talents', undefined, cat)
  .flatMap((r) => (r.genre === 'valeur' && r.id.startsWith('acquis/') && r.donnee.genre === 'talent' ? [cle(r.donnee)] : []));

/** Le brouillon `d` au geste de l'option `spec` du choix d'utilisation à `adresse` de la page `page`. */
function utilisation(d: CreatorDraft, page: PageDeCreation, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  const r = rubriquesDeLaPage(d, page, undefined, cat).find((x) => x.id === `utilisation/${adresse}`);
  if (r?.genre !== 'choix') throw new Error(`utilisation/${adresse} absent de la page ${page}`);
  const o = r.options.find((x) => x.geste.args[1] === spec);
  if (!o) throw new Error(`utilisation ${spec} absente de utilisation/${adresse}`);
  return apresLeGeste(d, o.geste, cat);
}

describe('la fiche vivante ne porte que les choix posés', () => {
  const d = brouillonAuxJets(leve(7), 'chars', cat);
  const deCarriere = new Set(careerSkillEntries(d, cat).flatMap((c) => (c.designee ? [cle(c.designee)] : [])));

  it('à l’étape des Talents, avant tout choix : les seuls Talents d’espèce acquis, et les seules Compétences de carrière', () => {
    const fiche = apercuDuHeros(d, cat);
    expect(fiche.talents.map((x) => cle({ id: x.talentId, spec: x.spec }))).toEqual(speciesTalentsAcquis(d, cat).map(cle));
    expect(fiche.skills.map(cle).filter((k) => !deCarriere.has(k))).toEqual([]);
  });

  it('deux Compétences d’espèce retenues sur trois au palier +5 : la fiche porte exactement ces deux-là', () => {
    const [a, b] = speciesSkillRefs(d, cat).filter((r) => r.choix == null && !deCarriere.has(cle(r)));
    const fiche = apercuDuHeros(withSpeciesSkillTier(withSpeciesSkillTier(d, a, 5, cat), b, 5, cat), cat);
    expect(fiche.skills.filter((s) => !deCarriere.has(cle(s))).map((s) => [cle(s), s.advances])).toEqual([[cle(a), 5], [cle(b), 5]]);
  });

  it('un Talent tiré à utilisation au choix n’entre dans la fiche et le registre qu’une fois l’utilisation choisie', () => {
    const r = avecLesTalents(d, cat);
    const tenus = (b: CreatorDraft) => [talentsDe(apercuDuHeros(b, cat), TIRE), speciesTalentsAcquis(b, cat).filter((y) => y.id === TIRE).map(cle)];
    expect(tenus(r)).toEqual([[], []]);
    const choisi = utilisation(r, 'skills.talents', ADRESSE_TIRE, 'usage-d');
    expect(tenus(choisi)).toEqual([[cle({ id: TIRE, spec: 'usage-d' })], [cle({ id: TIRE, spec: 'usage-d' })]]);
  });
});

describe('l’utilisation d’un Talent octroyé est un choix du joueur', () => {
  it('Talent d’espèce : fiche, registre et Talents acquis de la page vides avant le geste, identiques après', () => {
    const d = brouillonAuxJets(leve(7), 'chars', cat);
    const tenus = (b: CreatorDraft) => [talentsDe(apercuDuHeros(b, cat), TALENT), speciesTalentsAcquis(b, cat).filter((r) => r.id === TALENT).map(cle), acquisDeLaPage(b)];
    expect(tenus(d)).toEqual([[], [], []]);
    const choisi = cle({ id: TALENT, spec: USAGES[1] });
    expect(tenus(utilisation(d, 'skills.talents', ADRESSE_ESPECE, USAGES[1]))).toEqual([[choisi], [choisi], [choisi]]);
  });

  it('Talent du signe : fiche et choix de la page vides avant le geste, identiques après', () => {
    const d = withStar(utilisation(brouillonAuxJets(leve(7), 'chars', cat), 'skills.talents', ADRESSE_ESPECE, USAGES[0]), signeATalent.id);
    const choisie = (b: CreatorDraft) => {
      const r = rubriquesDeLaPage(b, 'star', undefined, cat).find((x) => x.id === `utilisation/${ADRESSE_SIGNE}`);
      return r?.genre === 'choix' ? r.options.filter((o) => o.choisie).map((o) => enTexte(o.geste.args[1])) : null;
    };
    const duSigne = (b: CreatorDraft) => talentsDe(apercuDuHeros(b, cat), TALENT).filter((k) => k !== cle({ id: TALENT, spec: USAGES[0] }));
    expect([duSigne(d), choisie(d)]).toEqual([[], []]);
    const apres = utilisation(d, 'star', ADRESSE_SIGNE, USAGES[1]);
    expect([duSigne(apres), choisie(apres)]).toEqual([[cle({ id: TALENT, spec: USAGES[1] })], [USAGES[1]]]);
  });

  it('les étapes des Compétences et du signe se refusent tant que l’utilisation manque', () => {
    const complet = brouillonAuxJets(withStar(leve(7), signeATalent.id), 'skills', cat);
    expect([validateStep(complet, 'skills', cat), validateStep(complet, 'star', cat)]).toEqual([null, null]);
    expect(validateStep(sansSpec(complet, ADRESSE_ESPECE), 'skills', cat)).toEqual({ motif: 'utilisationDuTalent', talent: { id: TALENT } });
    expect(validateStep(sansSpec(complet, ADRESSE_SIGNE), 'star', cat)).toEqual({ motif: 'utilisationDuTalent', talent: { id: TALENT } });
  });
});

describe('`createHero` garde la complétion au dé', () => {
  it('« A ou B » d’espèce et Talent de carrière tirés ; par `heroDesChoix`, aucun (Talents aléatoires hors du compte)', () => {
    const opts = { idNeuf: idsDeTest, speciesId: ESPECE, careerId: CARRIERE, label: 'Prétiré', seed: 4801 };
    const parOrigine = (h: Combatant) => ({ ouB: OPTIONS.flatMap((id) => talentsDe(h, id)).length, carriere: talentsDe(h, DU_NIVEAU).length, octroye: talentsDe(h, TALENT).length });
    expect(parOrigine(personnage.createHero(opts, cat))).toEqual({ ouB: 1, carriere: 1, octroye: 1 });
    const d = leve(4801);
    expect(parOrigine(personnage.heroDesChoix({
      idNeuf: idsDeTest, careerId: CARRIERE, label: 'Prétiré', espece: entreeDe('species', ESPECE, cat)!, characteristics: draftChars(d, cat),
      speciesTalents: speciesTalentsAcquis(d, cat), dotations: { objets: [], sommes: [], mentions: [] },
    }, cat))).toEqual({ ouB: 0, carriere: 0, octroye: 0 });
  });
});

describe('garde sur tout le catalogue : le héros final du brouillon complet est celui de la complétion au dé', () => {
  const banc = catalogueDuBanc();
  afterEach(() => vi.restoreAllMocks());

  it('héros des choix seuls = héros complété au dé, sauf les jokers de carrière à 0 Augmentation non désignés', () => {
    const vrai = personnage.heroDesChoix;
    let temoin: Combatant | undefined;
    let brouillon: CreatorDraft | undefined;
    const ns = personnage as unknown as Record<string, unknown>;
    vi.spyOn(ns, 'heroDesChoix', 'get').mockReturnValue((choix: Parameters<typeof vrai>[0], c: Parameters<typeof vrai>[1]) => {
      const { characteristics, speciesTalents: _talents, dotations: _dotations, variante: _pose, espece: _espece, ...communs } = choix;
      const { seed, speciesId, speciesTalentChoices, randomSpecPicks, trappingChoices } = brouillon!;
      temoin = personnage.createHero({ ...communs, speciesId, manualChars: characteristics, seed, speciesTalentChoices, randomSpecPicks, trappingChoices, idNeuf: fabriqueLocale('temoin') }, c);
      return vrai({ ...choix, idNeuf: fabriqueLocale('temoin') }, c);
    });
    const signe = signesAuChoix(banc).find((s) => s.ops?.some((op) => op.op === 'grantTalent' && op.talent.choix != null));
    const ecarts: string[] = [];
    const jokersNonDesignes: string[] = [];
    const refuses: string[] = [];
    let paires = 0;
    for (const sp of especesOffertes(newDraft(7, banc), banc)) {
      for (const [k, carriere] of carrieresOffertes(withSpecies(newDraft(7, banc), sp.id), banc).entries()) {
        const seed = 7 + (k % 2);
        const pose = withCareer(withSpecies(newDraft(seed, banc), sp.id), carriere.id);
        paires++;
        const leveSansDes = brouillonAuxJets(seed === 8 && signe ? withStar(pose, signe.id) : pose, 'presentation', banc);
        // Les totaux des dés de dotation que `createHero` tire à cette graine.
        const flux = personnage.fluxDeCreation(seed, 'possessions');
        const d = { ...leveSansDes, jetsDesDotations: Object.fromEntries(desDesDotations(leveSansDes, banc).map(({ adresse, de }) => [adresse, rollDice(de, flux)])) };
        brouillon = d;
        const refus = refusDuBrouillon(d, banc);
        if (refus !== null) refuses.push(`${sp.id}/${carriere.id}/${seed} : ${enTexte(refus)}`);
        const heros = buildHero(d, idsDeTest, 'h', banc);
        const tem = temoin!;
        const ou = `${sp.id}/${carriere.id}/${seed}`;
        const jokers = new Set(personnage.competencesDeCarriere(draftLevel(d, 1, banc), tem, d.specChoices, banc).filter((c) => !c.designee).map((c) => c.ref.id));
        const tenues = new Set(heros.skills.map(cle));
        const enSus = tem.skills.filter((s) => !tenues.has(cle(s)));
        jokersNonDesignes.push(...enSus.map((s) => `${ou} : ${cle(s)}`));
        for (const s of enSus) if (s.advances !== 0 || !jokers.has(s.id)) ecarts.push(`${ou} : ${cle(s)} à ${s.advances}`);
        // `buildHero` pose le signe, l’Entreprise de départ et la prédiction de sa mort après `heroDesChoix`.
        const { star: _signe, entrepriseDeDepart: _entreprise, destinee: _destinee, ...compose } = heros;
        // Un joker de carrière que le dé désigne sur une Compétence d'espèce tenue la range au rang du joker.
        const parCle = (skills: Combatant['skills']) => [...skills].sort((a, b) => cle(a).localeCompare(cle(b)));
        const construit = { ...compose, skills: parCle(compose.skills) };
        const sansJokers = { ...tem, skills: parCle(tem.skills.filter((s) => tenues.has(cle(s)))) };
        if (JSON.stringify(sansJokers) !== JSON.stringify(construit)) ecarts.push(`${ou} : héros différent`);
      }
    }
    expect(refuses, `${paires} paires levées`).toEqual([]);
    expect(ecarts, `${paires} brouillons complets ; jokers à 0 non désignés (${jokersNonDesignes.length}) : ${jokersNonDesignes.join(' ; ')}`).toEqual([]);
  }, 120_000);
});
