/**
 * LA CRÉATION EN PAGES (#3328) : un hôte joue l'assistant page à page, chaque option par le geste qu'elle porte ; aucun
 * dé ne parle avant le geste qui le jette.
 */
import { describe, it, expect } from 'vitest';
import {
  apercuDuHeros,
  buildHero,
  draftFromHero,
  carrieresOffertes,
  draftLevel,
  draftSpecies,
  desDesDotations,
  draftWealth,
  dotationsDuNiveauSuivantOffertes,
  gainDEspece,
  gainDesCaracteristiques,
  gainDeCarriere,
  xpTotal,
  careerCharKeys,
  dotationsParSource,
  withVariante,
  especesOffertes,
  languesDEspece,
  newDraft,
  choixDeSortsDuBrouillon,
  avecLeJetDeCarriere,
  avecLeSecondLancer,
  avecLeJetDEspece,
  speciesSkillRefs,
  speciesTalentChoiceEntries,
  speciesTalentFixedEntries,
  speciesTalentRandomDrawn,
  especesQuiOffrent,
  rangeesDuTirageDEspece,
  recrueDeLaCarriere,
  withCareer,
  withCareerTalent,
  withClasse,
  withCoastalSwap,
  withSpecies,
  withSpeciesTalentChoice,
  type CreatorDraft,
} from './brouillon';
import { avecLeNom, avecLePhysique, avecLesFaces, avecLesTalents, brouillonAuxJets } from './remplir.testkit';
import { remplirJusquAuTirage } from './defauts';
import {
  acquisDuBrouillon,
  apresLeGeste,
  brouillonDeLaPartie,
  etatCivilDuBrouillon,
  pagesAtteignables,
  pagesDeCreation,
  refusDeLaPage,
  rubriquesDeLaPage,
  type PageDeCreation,
  type GesteDuBrouillon,
  type RubriqueDeCreation,
} from './vueDeLaCreation';
import { catalogueAVariantes, ESPECE, ORDINAIRE } from '../../hote/varianteDEspece.testkit';
import { CARRIERE_DE_LA_RECRUE } from '../../hote/catalogue.testkit';
import { cleDuTrait } from '../../engine/statEntry';
import { caracteristiquesDeLEspece, variationDEspece } from '../../engine/character';
import {
  advancementLabel,
  careerLabelFor,
  displayLabelForSex,
  qualityRefLabel,
  refLabel,
  trappingRefLabel,
  type AdvancementRef,
} from '../../data/schemas/catalogue/libelles';
import { offreDuJet, tableDeCarrieres, varianteDe } from '../../data/schemas/catalogue/carrieresAleatoires';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, offertASonEdition, ouvertParSaRegle } from '../../data/schemas/catalogue/catalogue';
import { deDAge, deDeTaille, deDuTableauDeCouleur, documentDeRace, libelleDeCouleur, starDie } from '../../data/schemas/catalogue/creation';
import { fabricationAtouts, qualitesALaNaissance } from '../../data/schemas/catalogue/objets';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueAvecDotations, CARRIERE_FIXTURE, DOTATIONS_FIXTURE } from '../../data/schemas/catalogue/dotationsDeTest.testkit';
import { dataLabel } from '../../data/schemas/dataLabel';
import { parLibelle } from '../../lib/ordre.mjs';
import { ficheDuCombattant, ICONE_DE_LA_BETE } from '../ficheDuPorteur';
import { CHAR_KEYS } from '../../engine/types';
import { schema as schemaDesNoms } from '../../data/schemas/defs/personnages/races';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { serializeDataset } from '../../data/schemas/serialize';
import { versDisque } from '../../data/schemas/grammaire/prose';
import { MODELES_DE_PROGRESSION } from '../../engine/modeleDeProgression';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { codexLookupById } from '../codex/registry';
import { carriereAuJet, randomSpeciesTable, XP_CAREER_TOP3, XP_CHARS_KEPT, XP_CHARS_REASSIGNED, XP_SPECIES_ACCEPTED } from '../../engine/creation';

const livre = livreDe(catalogueDuBanc());
const catDeBase = catalogueDeTest(livre);
const cat = catDeBase;
const carrieresAleatoires = collectionDuCatalogue('carrieresAleatoires', cat);
const especesAleatoires = collectionDuCatalogue('especesAleatoires', cat);
const names = collectionDuCatalogue('races', cat);
const species = collectionDuCatalogue('species', cat).filter((s) => !s.horsDeLaCreation);
const talentsAleatoires = collectionDuCatalogue('talentsAleatoires', cat);
const findSpellById = (id: string) => entreeDe('spells', id, cat);
const findTrappingById = (id: string) => entreeDe('trappings', id, cat);
/** Un emplacement d'avancement en vue : son libellé, renvoyé à son entrée quand il en désigne une seule. */
const enVue = (categorie: 'skills' | 'talents', a: AdvancementRef) => ({ libelle: advancementLabel(categorie, a, cat), renvoi: 'id' in a ? { categorie, id: a.id } : null });

const rubrique = (r: RubriqueDeCreation[], id: string): RubriqueDeCreation => {
  const x = r.find((e) => e.id === id);
  if (!x) throw new Error(`aucune rubrique ${id} : ${r.map((e) => e.id).join(', ')}`);
  return x;
};
const options = (r: RubriqueDeCreation) => (r.genre === 'choix' ? r.options : []);
type Genre<G extends RubriqueDeCreation['genre']> = Extract<RubriqueDeCreation, { genre: G }>;
/** La rubrique d'id `id`, du genre `genre`. */
const du = <G extends RubriqueDeCreation['genre']>(r: RubriqueDeCreation[], id: string, genre: G): Genre<G> => {
  const x = rubrique(r, id);
  if (x.genre !== genre) throw new Error(`${id} : ${x.genre}, pas ${genre}`);
  return x as Genre<G>;
};
/** Le nom d'une option, `null` quand elle n'en porte pas. */
const nomDe = (o: ReturnType<typeof options>[number]): string | null => (o.genre === 'nom' || o.genre === 'talent' ? o.nom : null);
/** Les Atouts d'une option, `null` quand elle n'en porte pas. */
const atoutsDe = (o: ReturnType<typeof options>[number]) => (o.genre === 'atouts' ? o.atouts : null);
/** Le nombre d'une option, `null` quand elle n'en porte pas. */
const nombreDe = (o: ReturnType<typeof options>[number]): number | null => (o.genre === 'nombre' ? o.n : null);
/** La donnée de la valeur d'id `id`. */
const donnee = (r: RubriqueDeCreation[], id: string) => du(r, id, 'valeur').donnee;

describe('la création en pages', () => {
  it('un brouillon neuf par rang, le même pour la même partie', () => {
    expect(brouillonDeLaPartie(7, 0, cat)).toEqual(brouillonDeLaPartie(7, 0, cat));
    expect(brouillonDeLaPartie(7, 1, cat).seed).not.toBe(brouillonDeLaPartie(7, 0, cat).seed);
  });

  it('les choix directs permettent de jouer une espèce, une carrière et une spécialité avant la répartition', () => {
    const initial = newDraft(7, cat);
    const contexte = { choixComplets: true };
    expect(rubriquesDeLaPage(initial, 'species', undefined, cat).some((r) => r.id === 'lignee')).toBe(false);
    const lignee = du(rubriquesDeLaPage(initial, 'species', contexte, cat), 'lignee', 'choix');
    const humain = lignee.options.find((o) => o.geste.geste === 'espece' && o.geste.args[0] === 'humains-reiklander');
    expect(humain?.refus).toBeNull();
    const avecEspece = apresLeGeste(initial, humain!.geste, cat);
    expect(avecEspece.speciesId).toBe('humains-reiklander');

    const carrieres = du(rubriquesDeLaPage(avecEspece, 'career', contexte, cat), 'carriere', 'choix');
    const ratier = carrieres.options.find((o) => o.geste.geste === 'carriere' && o.geste.args[0] === 'ratier');
    expect(ratier?.refus).toBeNull();
    const avecCarriere = apresLeGeste(avecEspece, ratier!.geste, cat);
    expect(avecCarriere.careerId).toBe('ratier');
    expect(rubriquesDeLaPage(avecCarriere, 'skills.career', undefined, cat).some((r) => r.id.startsWith('specialite/'))).toBe(false);

    const competence = rubriquesDeLaPage(avecCarriere, 'skills.career', contexte, cat)
      .find((r) => r.genre === 'choix' && r.sujet.genre === 'specialite' && r.sujet.competence.id === 'discretion');
    if (competence?.genre !== 'choix') throw new Error('La Discrétion du Ratier offre ses spécialités');
    const souterrains = competence.options.find((o) => o.geste.geste === 'specialiteDeCarriere' && o.geste.args[1] === 'souterrains');
    expect(souterrains?.refus).toBeNull();
    const specialise = apresLeGeste(avecCarriere, souterrains!.geste, cat);
    expect(Object.values(specialise.specChoices)).toEqual(['souterrains']);
    expect(specialise.skillAdvances).toEqual({});
  });

  it('le nom s’offre toujours aux dés : le geste efface les rangs du précédent et garde le nom jusqu’au dernier dé', () => {
    const d = avecLeNom(withSpecies(newDraft(7, cat), 'humains-reiklander'), cat);
    expect(d.jetsDuNom!.rangs).toHaveLength(2);
    const relance = apresLeGeste(d, du(rubriquesDeLaPage(d, 'details', undefined, cat), 'nom', 'geste').geste, cat);
    expect([relance.jetsDuNom, relance.label]).toEqual([{ race: 'humain', rangs: [] }, d.label]);
  });

  it('aucun dé ne parle avant son geste : chaque tirage est un geste, son jet dit après', () => {
    const d = withCareer(withSpecies(brouillonDeLaPartie(7, 0, cat), 'humains-reiklander'), 'soldat');
    for (const p of pagesDeCreation(d, cat)) expect(rubriquesDeLaPage(d, p, undefined, cat).filter((r) => r.genre === 'jet'), p).toEqual([]);
    const tirage = rubrique(rubriquesDeLaPage(d, 'chars', undefined, cat), 'tirage');
    const caracs = (x: CreatorDraft) => CHAR_KEYS.map((k) => rubrique(rubriquesDeLaPage(x, 'chars', undefined, cat), `carac/${k}`));
    const blessures = (x: CreatorDraft) => rubrique(rubriquesDeLaPage(x, 'chars', undefined, cat), 'carac/blessure');
    expect(caracs(d).map((r) => r.genre === 'valeur' && r.donnee.genre === 'carac' && r.donnee.valeur), 'les Caractéristiques se taisent avant les dés').toEqual(Array(10).fill(null));
    expect(blessures(d), 'les Blessures aussi').toMatchObject({ donnee: { genre: 'blessures', n: null } });
    expect(apresLeGeste(d, (tirage as Extract<RubriqueDeCreation, { genre: 'geste' }>).geste, cat), 'le geste n’écrit rien : ses dés tombent à la porte').toBe(d);
    const tiree = avecLesFaces(d);
    expect(caracs(tiree).every((r) => r.genre === 'valeur' && r.donnee.genre === 'carac' && Number.isInteger(r.donnee.valeur)), 'puis se disent').toBe(true);
    expect(blessures(tiree)).toMatchObject({ donnee: { genre: 'blessures', n: expect.any(Number) } });
  });

  it('chaque option se choisit par son geste ; au-delà du quota, plus rien à répartir', () => {
    const d = brouillonDeLaPartie(7, 0, cat);
    const halflings = options(rubrique(rubriquesDeLaPage(d, 'species', undefined, cat), 'famille')).find((o) => nomDe(o) === 'Halflings')!;
    expect(options(rubrique(rubriquesDeLaPage(apresLeGeste(d, halflings.geste, cat), 'species', undefined, cat), 'famille')).filter((o) => o.choisie).map(nomDe)).toEqual(['Halflings']);

    let c = withCareer(withSpecies(d, 'humains-reiklander'), 'soldat');
    c = apresLeGeste(c, (rubrique(rubriquesDeLaPage(c, 'chars', undefined, cat), 'tirage') as Extract<RubriqueDeCreation, { genre: 'geste' }>).geste, cat);
    const [premiere, seconde] = rubriquesDeLaPage(c, 'chars', undefined, cat).filter((r) => r.id.startsWith('augmentation/'));
    c = apresLeGeste(c, options(premiere).find((o) => nombreDe(o) === 5)!.geste, cat);
    expect(options(rubrique(rubriquesDeLaPage(c, 'chars', undefined, cat), seconde.id)).map((o) => [nombreDe(o), o.refus !== null])).toEqual([[0, false], [1, true], [2, true], [3, true], [4, true], [5, true]]);
  });

  it.each([
    ['hauts-elfes', 'haut-elfe', ['Citrine', 'Turquoise']],
    ['elfes-sylvains', 'elfe-sylvain', ['Châtain clair', 'Châtaigne']],
  ] as const)('affiche et restitue les deux couleurs de %s sans déplacer les autres jets', (espece, colonne, noms) => {
    const initial = withCareer(withSpecies(newDraft(7, cat), espece), 'soldat');
    expect(du(rubriquesDeLaPage(initial, 'details', undefined, cat), 'physique', 'geste').geste.geste).toBe('tirerLePhysique');
    const tire = avecLePhysique(initial, cat);
    const attendu = [{ id: 'marron-fonce', colonne }, { id: 'gris-pale', colonne }];
    const heros = buildHero(tire, idsDeTest, 'heros-elfe', cat);
    expect(heros.details?.yeux).toEqual(attendu);
    const rouvert = draftFromHero(heros, 7, cat);
    expect(rouvert.yeux).toEqual(attendu);
    expect(donnee(rubriquesDeLaPage(rouvert, 'details', undefined, cat), 'yeux')).toEqual({ genre: 'yeux', couleurs: attendu.map((ref, i) => ({ ref, nom: noms[i] })), jet: null });

    const autresTirages = (d: CreatorDraft) => ({
      bourse: d.facesDeLaBourse,
    });
    expect(autresTirages(tire)).toEqual(autresTirages(initial));
    expect(avecLePhysique(avecLesFaces(initial), cat).yeux).toEqual(attendu);
  });

  it('choisit manuellement des rangées par leur id et peut laisser une seule couleur aux elfes', () => {
    const page = (d: CreatorDraft) => rubriquesDeLaPage(d, 'details', undefined, cat);
    const prendre = (d: CreatorDraft, rubriqueId: string, rang: 0 | 1, id: string | null): CreatorDraft => {
      const o = options(rubrique(page(d), rubriqueId)).find((o) => o.geste.geste === 'couleurDesYeux'
        && o.geste.args[0] === rang && o.geste.args[1] === id);
      if (!o) throw new Error(`Choix d’yeux absent : ${id}`);
      return apresLeGeste(d, o.geste, cat);
    };
    const initial = withCareer(withSpecies(newDraft(7, cat), 'hauts-elfes'), 'soldat');
    const premier = prendre(initial, 'choixYeux', 0, 'au-choix');
    expect(premier.yeux).toEqual([{ id: 'au-choix', colonne: 'haut-elfe' }]);
    expect(rubrique(page(premier), 'physique')).toMatchObject({ genre: 'geste' });
    const deux = prendre(premier, 'choixSecondeCouleur', 1, 'bleu');
    expect(donnee(page(deux), 'yeux')).toEqual({ genre: 'yeux', couleurs: [{ ref: { id: 'au-choix', colonne: 'haut-elfe' }, nom: 'Jais' }, { ref: { id: 'bleu', colonne: 'haut-elfe' }, nom: 'Saphir' }], jet: null });
    const modifie = prendre(deux, 'choixYeux', 0, 'bleu');
    expect(buildHero(modifie, idsDeTest, 'heros-choisi', cat).details?.yeux).toEqual([
      { id: 'bleu', colonne: 'haut-elfe' }, { id: 'bleu', colonne: 'haut-elfe' },
    ]);
    expect(prendre(modifie, 'choixSecondeCouleur', 1, null).yeux).toEqual([{ id: 'bleu', colonne: 'haut-elfe' }]);

    const passeHumain = withSpecies(deux, 'humains-reiklander');
    expect([passeHumain.yeux, page(passeHumain).some((r) => r.id === 'yeux')], 'les couleurs de l’autre race se vident (LDB 06 l.387)').toEqual([undefined, false]);
    expect(page(passeHumain).some((r) => r.id === 'choixSecondeCouleur')).toBe(false);
    expect(options(rubrique(page(passeHumain), 'choixYeux')).map(nomDe)).not.toContain('Au choix');
    expect(prendre(passeHumain, 'choixYeux', 0, 'vert').yeux).toEqual([{ id: 'vert', colonne: 'humain' }]);
  });
});

describe('la banque de noms traditionnels des ogres (ADE II 08 l.233-281)', () => {
  const ogre = withSpecies(newDraft(7, cat), 'ogres');
  const page = (d: CreatorDraft, cat = catDeBase) => rubriquesDeLaPage(d, 'details', undefined, cat);
  const tirer = (d: CreatorDraft, id: string, cat = catDeBase) => {
    const r = rubrique(page(d, cat), id);
    if (r.genre !== 'geste' || r.geste.geste !== 'tirerUnNom') throw new Error('Le nom doit s’offrir aux dés');
    return avecLeNom(d, cat, undefined, r.geste.args[0]);
  };

  it.each([
    ['une racine sans terminaison', { firstNameSuffixes: undefined }, 'vont de pair'],
    ['une banque vide', { firstNamePrefixes: undefined, firstNameSuffixes: undefined }, 'former un nom'],
    ['une racine et une liste de noms de famille', { lastNames: ['Des Saules'], lastNamePrefixes: ['Grum'], lastNameEndings: ['tar'] }, 'remplacent les listes de prénoms'],
    ['des composantes avec des suffixes patronymiques', { lastNameSuffixes: { M: ['sson'], F: ['sdottir'] } }, 'remplacent les listes de prénoms'],
    ['une terminaison blanche', { firstNameSuffixes: [' '] }, 'former un seul mot'],
    ['une racine à plusieurs mots', { firstNamePrefixes: ['Grum tar'] }, 'former un seul mot'],
  ] as const)('refuse %s au Codex', (_, champs, erreur) => {
    const index = names.findIndex((pool) => pool.id === 'ogre');
    const edites = names.map((n, i) => i === index ? { ...n, ...champs } : n);
    const resultat = parserSousCatalogue(schemaDesNoms, versDisque(edites), cat);
    if (resultat.success) throw new Error('La banque aurait dû être refusée : ' + erreur);
    expect(resultat.error.issues.map((i) => i.message).join(' ')).toContain(erreur);
  });

  it('relit une ancienne banque complète de prénoms et de noms de famille', () => {
    const index = names.findIndex((pool) => pool.id === 'ogre');
    const banque = names[index];
    const edites = names.map((n, i) => i === index ? {
      ...banque, firstNamePrefixes: undefined, firstNameSuffixes: undefined,
      maleFirstNames: ['Athel'], femaleFirstNames: ['Athèle'], lastNames: ['Bauer'],
    } : n);
    const sous = catalogueDeTest({ ...livre, 'races.json': edites });
    expect(parserSousCatalogue(schemaDesNoms, versDisque(edites), sous).success).toBe(true);
    expect(tirer(ogre, 'nom', sous).label).toBe('Athel Bauer');
  });

  it('édite les deux composantes ogres au Codex et les relit dans le tirage traditionnel', () => {
    const index = names.findIndex((pool) => pool.id === 'ogre');
    const banque = names[index];
    const edites = names.map((n, i) => i === index ? { ...banque, firstNamePrefixes: ['Grum'], firstNameSuffixes: ['attha'] } : n);
    const documents = { ...livre, 'races.json': edites };
    const sous = catalogueDeTest(documents);
    expect(parserSousCatalogue(schemaDesNoms, versDisque(edites), sous).success).toBe(true);
    expect(serializeDataset(versDisque(edites))).toContain('attha');
    expect(codexLookupById('races', 'ogre', documents, sous)?.sections).toEqual([
      { title: 'Racines de prénoms', layout: 'chips', rows: [{ t: 'text', text: 'Grum' }] },
      { title: 'Terminaisons de prénoms', layout: 'chips', rows: [{ t: 'text', text: 'attha' }] },
    ]);
    expect(tirer(ogre, 'nom', sous).label).toBe('Grumattha');
    expect(tirer(ogre, 'nom').label).toBe('Murzolgtha');
  });
});

it('une couleur renommée au Codex suit le même héros rouvert dans la création', () => {
  const initial = withCareer(withSpecies(newDraft(7, cat), 'humains-reiklander'), 'soldat');
  const d = avecLePhysique(initial, cat);
  const heros = buildHero(d, idsDeTest, 'heros-couleurs', cat);
  const rouvert = draftFromHero(heros, 7, cat);
  const yeux = (cat = catDeBase) => rubrique(rubriquesDeLaPage(rouvert, 'details', undefined, cat), 'yeux');
  expect(heros.details?.yeux).toEqual([{ id: 'gris', colonne: 'humain' }]);
  expect(rouvert.yeux).toEqual(heros.details?.yeux);
  expect(yeux()).toMatchObject({ genre: 'valeur', donnee: { genre: 'yeux', couleurs: [{ ref: { id: 'gris', colonne: 'humain' }, nom: 'Gris' }] } });

  const edites = names.map((race) => race.id === 'humain'
    ? { ...race, yeux: { ...race.yeux, entries: race.yeux.entries.map((r) => (r.id === 'gris' ? { ...r, label: 'Gris perle' } : r)) } }
    : race);
  const sous = catalogueDeTest({ ...livre, 'races.json': edites });
  expect(yeux(sous)).toMatchObject({ genre: 'valeur', donnee: { genre: 'yeux', couleurs: [{ ref: { id: 'gris', colonne: 'humain' }, nom: 'Gris perle' }] } });
  expect(heros.details?.yeux).toEqual([{ id: 'gris', colonne: 'humain' }]);
});

describe('la race puis la lignée : les espèces se groupent par race (`refChar`), sous le libellé de groupe de son document', () => {
  it('une race au groupe renommé offre ses lignées sous ce libellé', () => {
    const races = livre['races.json']!.map((r) => (r.id === 'nain' ? { ...r, groupe: 'Groupe renommé' } : r));
    const cat = catalogueDeTest({ ...livre, 'races.json': races });
    const page = rubriquesDeLaPage(withSpecies(newDraft(1, cat), 'nains'), 'species', undefined, cat);
    expect(options(rubrique(page, 'famille')).map(nomDe).filter((l) => l === 'Groupe renommé')).toEqual(['Groupe renommé']);
    expect(options(rubrique(page, 'lignee')).map(nomDe)).toEqual(species.filter((s) => s.refChar.id === 'nain').map((s) => s.variant ?? s.label));
  });
  it('la lignée de l’espèce choisie est cochée (#7066)', () => {
    const page = rubriquesDeLaPage(withSpecies(newDraft(1), 'nains'), 'species', undefined, catDeBase);
    expect(options(rubrique(page, 'lignee')).filter((o) => o.choisie).map((o) => o.geste.args[0])).toEqual(['nains']);
  });
});

describe('les carrières offertes au choix : celles de la table de l’espèce et celles que leurs `races` lui ouvrent (LDB 05 l.208, l.310-312 ; MDG 39 l.9)', () => {
  /** Ce qu'offrent les jets de `carriereAuJet`, d100 de 1 à 100, à l'espèce du brouillon sous son remplacement, sans ou avec
   *  chaque rangée du second lancer (`offreDuJet`, `varianteDe`). */
  const tirees = (d: CreatorDraft, cat = catDeBase) => {
    const sp = draftSpecies(d, cat)!;
    return [...new Set(Array.from({ length: 100 }, (_, i) => {
      const { id } = carriereAuJet(sp, d.coastalSwap, i + 1, cat);
      return [...offreDuJet(sp, { id }, cat), ...(varianteDe(id, sp, cat)?.entries ?? []).flatMap((second) => offreDuJet(sp, { id, second }, cat))];
    }).flat())].sort();
  };
  const offertes = (d: CreatorDraft, cat = catDeBase) => carrieresOffertes(d, cat).map((c) => c.id).sort();
  const brouillon = (speciesId: string, swap: boolean) => withCoastalSwap(withSpecies(newDraft(1, cat), speciesId), swap);

  it('par espèce, quelle que soit la bascule : celles de l’édition de la partie, tirées sous l’un ou l’autre remplacement ou dont les `races` portent la sienne (CRB 102 l.19 ; #6168)', () => {
    for (const sp of species) {
      const table = new Set([false, true].flatMap((swap) => tirees(brouillon(sp.id, swap))));
      const attendues = collectionDuCatalogue('careers', catDeBase)
        .filter((c) => ouvertParSaRegle(c, catDeBase) && offertASonEdition(c, coeurDeLaPartie(catDeBase), catDeBase)
          && !c.prolonge && (c.races?.some((race) => race === sp.refChar.id) || table.has(c.id))).map((c) => c.id).sort();
      for (const swap of [false, true]) {
        expect(offertes(brouillon(sp.id, swap)), `${sp.id} swap=${swap}`).toEqual(attendues);
        expect(offertes(brouillon(sp.id, swap)), `${sp.id} swap=${swap}`).toEqual(expect.arrayContaining(tirees(brouillon(sp.id, swap))));
      }
    }
  });

  it('une colonne éditée au Codex qui porte une carrière de la Classe remplacée : la carrière tirée reste offerte', () => {
    const imprimes = structuredClone([...carrieresAleatoires]);
    // Officier (Côtiers, portion `cotiers-humain`) sans remplacement, Batelier (Riverains, colonne `humain`) avec.
    for (const [swap, document, id] of [[false, 'cotiers-humain', 'officier'], [true, 'humain', 'batelier']] as const) {
      const edite = structuredClone(imprimes);
      edite.find((x) => x.id === 'humain')!.entries[0].id = imprimes.find((x) => x.id === document)!.entries.find((r) => r.id === id)!.id;
      const cat = catalogueDeTest({ ...livre, 'carrieres-aleatoires.json': edite });
      const d = brouillon('humains-reiklander', swap);
      expect(carriereAuJet(draftSpecies(d, cat)!, swap, 1, cat).id).toBe(id);
      expect(offertes(d, cat), `swap=${swap}`).toContain(id);
      expect(offertes(d, cat), `swap=${swap}`).toEqual(expect.arrayContaining(tirees(d, cat)));
    }
  });
});

describe('le second lancer : un geste offert au jet dont la carrière a une variante (AA 10 l.5-7 ; VDM 14 l.17-19)', () => {
  /** Le brouillon d'un Reiklander au premier jet de carrière `jet`. */
  const premierJet = (jet: number) => avecLeJetDeCarriere(withSpecies(newDraft(1, cat), 'humains-reiklander'), jet, cat);

  it('offert sur un jet à variante, son second d100 tombé, le tirage le dit et il ne s’offre plus', () => {
    const soldat = premierJet(31);
    const offert = du(rubriquesDeLaPage(soldat, 'career', undefined, cat), 'variante/0', 'geste');
    expect(offert.donnees).toEqual({ genre: 'variante', carriere: { id: 'soldat', nom: 'Soldat' } });
    expect(offert.geste).toEqual({ geste: 'tirerLaVariante', args: [0] });
    const engage = avecLeSecondLancer(soldat, 0, 47, cat);
    const [jet] = engage.careerRolls;
    const page = rubriquesDeLaPage(engage, 'career', undefined, cat);
    expect(page.filter((r) => r.id.startsWith('variante/')), 'fait, le second lancer ne s’offre plus').toEqual([]);
    expect(du(page, 'tirage', 'jet').jet, 'le tirage dit les deux d100').toEqual({ tirage: 'carriere', de: { n: 1, sides: 100 }, jets: [{ jet: jet.roll, second: jet.second!.roll }] });
  });

  it('absent sur un jet dont la carrière n’a pas de variante', () => {
    const sans = premierJet(1);
    expect(varianteDe(sans.careerRolls[0].id, draftSpecies(sans, cat)!, cat), 'Agitateur n’a pas de variante').toBeUndefined();
    expect(rubriquesDeLaPage(sans, 'career', undefined, cat).filter((r) => r.id.startsWith('variante/'))).toEqual([]);
  });
});

describe('les tirages disent le dé de leur table, jamais un littéral (#3578)', () => {
  /** Ce que la rubrique `tirage` de la page publie : le geste et ce qu'il tire, ou le jet tombé et son dé. */
  const tirage = (d: CreatorDraft, page: Parameters<typeof rubriquesDeLaPage>[1], cat = catDeBase) => {
    const r = rubrique(rubriquesDeLaPage(d, page, undefined, cat), 'tirage');
    return r.genre === 'geste' ? r.donnees : r.genre === 'jet' && 'de' in r.jet ? r.jet.de : null;
  };
  const humain = () => withSpecies(newDraft(1, cat), 'humains-reiklander');
  const d100 = { n: 1, sides: 100 };
  const d10 = { n: 1, sides: 10 };

  it('sans surcharge, le dé imprimé', () => {
    expect(tirage(newDraft(1, cat), 'species')).toEqual({ genre: 'tirage', de: d100, gain: { px: 20 } });
    expect(tirage(humain(), 'career')).toEqual({ genre: 'tirage', de: d100, gain: { px: 50 } });
    expect(tirage(avecLeJetDeCarriere(humain(), 1, cat), 'career')).toEqual(d100);
    expect(tirage(humain(), 'skills.talents')).toEqual({ genre: 'talents', n: 3, des: [d100] });
  });

  it('sous un dé posé au Codex, le dé de la table tirée', () => {
    const surcharger = <D extends { die?: typeof d10 }>(documents: readonly D[]) =>
      documents.map((d) => d.die ? { ...d, die: d10 } : d);
    const cat = catalogueDeTest({
      ...livre,
      'especes-aleatoires.json': surcharger(especesAleatoires),
      'carrieres-aleatoires.json': surcharger(carrieresAleatoires),
      'talents-aleatoires.json': surcharger(talentsAleatoires),
    });
    expect(tirage(newDraft(1, cat), 'species', cat)).toEqual({ genre: 'tirage', de: d10, gain: { px: 20 } });
    expect(tirage(humain(), 'career', cat)).toEqual({ genre: 'tirage', de: d10, gain: { px: 50 } });
    expect(tirage(avecLeJetDeCarriere(humain(), 1, cat), 'career', cat)).toEqual(d10);
    expect(tirage(humain(), 'skills.talents', cat)).toEqual({ genre: 'talents', n: 3, des: [d10] });
  });
});

describe('les possessions : l’Atout au choix d’une arme au choix suit son arme, à son adresse (LDB 60 l.9-32)', () => {
  it('un joker à Atout donne deux rubriques, l’arme puis l’Atout à `[...chemin, 0]`, et le geste de l’Atout pose sa valeur là', () => {
    const cat = catalogueAvecDotations(catDeBase, CARRIERE_FIXTURE, DOTATIONS_FIXTURE);
    const dot = adresseDeCreation.dotation;
    const d = withCareer(withSpecies(brouillonDeLaPartie(7, 0, cat), 'humains-reiklander'), CARRIERE_FIXTURE);
    const page = rubriquesDeLaPage(d, 'trappings', undefined, cat);
    const ids = page.map((r) => r.id);
    expect(ids.indexOf(dot([7, 0])), 'l’Atout suit l’arme').toBe(ids.indexOf(dot([7])) + 1);
    const armes = options(rubrique(page, dot([7])));
    expect(armes.length).toBeGreaterThan(0);
    expect(armes.map(nomDe), 'chaque arme se dit par son nom').toEqual(armes.map((o) => (o.geste.geste === 'dotation' ? dataLabel(findTrappingById(String(o.geste.args[1]))!.label) : null)));
    const atout = rubrique(page, dot([7, 0]));
    expect(options(atout).map(atoutsDe)).toEqual(fabricationAtouts(cat).map((id) => [{ id, nom: qualityRefLabel(qualitesALaNaissance([id], cat)[0], cat) }]));
    const solide = options(atout).find((o) => atoutsDe(o)?.[0].id === 'solide')!;
    const pose = apresLeGeste(d, solide.geste, cat);
    expect(pose.trappingChoices?.[dot([7, 0])]).toBe('solide');
    expect(options(rubrique(rubriquesDeLaPage(pose, 'trappings', undefined, cat), dot([7, 0]))).filter((o) => o.choisie).map(atoutsDe)).toEqual([atoutsDe(solide)]);
  });
});

describe('chaque rubrique se publie en données, que l’hôte compose (#4574)', () => {
  const soldat = (graine = 7) => withCareer(withSpecies(newDraft(graine, cat), 'humains-reiklander'), 'soldat');
  /** Le dé de la Table de carrières aléatoires du brouillon `d`. */
  const deDeCarriere = (d: CreatorDraft) => tableDeCarrieres(draftSpecies(d, cat)!.refCareer?.id, d.coastalSwap, cat).die;

  it('le tirage de l’espèce : le dé et ses PX, puis le jet, les espèces qu’il désigne et le gain', () => {
    const d = newDraft(1, cat);
    const de = randomSpeciesTable(especesOffertes(d, cat), cat).die;
    expect(du(rubriquesDeLaPage(d, 'species', undefined, cat), 'tirage', 'geste')).toMatchObject({ geste: { geste: 'tirerLEspece' }, donnees: { genre: 'tirage', de, gain: { px: XP_SPECIES_ACCEPTED } } });
    const tire = avecLeJetDEspece(d, 42, cat);
    const page = rubriquesDeLaPage(tire, 'species', undefined, cat);
    expect(du(page, 'tirage', 'jet').jet).toEqual({
      tirage: 'espece', de, jet: tire.speciesRoll!.roll,
      especes: tire.speciesRoll!.ids.map((id) => ({ id, nom: dataLabel(species.find((s) => s.id === id)!.label) })),
    });
    expect(donnee(page, 'px')).toEqual({ genre: 'gain', part: 'px', n: XP_SPECIES_ACCEPTED });
    const sp = draftSpecies(tire, cat)!;
    expect(donnee(page, 'espece')).toEqual({
      genre: 'espece', id: tire.speciesId, nom: dataLabel(sp.label), renvoi: { categorie: 'especes', id: tire.speciesId },
      espece: {
        competences: speciesSkillRefs(tire, cat).length, mouvement: sp.movement,
        reserves: { destin: sp.fate.fate, resilience: sp.fate.resilience, supplementaires: sp.fate.extra },
        caracteristiques: caracteristiquesDeLEspece(sp).map((cle) => ({ cle, variation: variationDEspece(sp.baseChar[cle]!, tire.procedure) })),
        talents: sp.talents.map((a) => enVue('talents', a)),
      },
    });
    expect(du(page, 'espece', 'valeur').desc).toBe(sp.desc);
  });

  it('chaque race du choix porte sa plage au dé du Tableau des Races aléatoires (LDB 04 l.91)', () => {
    const d = newDraft(1, cat);
    const table = randomSpeciesTable(especesOffertes(d, cat), cat);
    const familles = options(rubrique(rubriquesDeLaPage(d, 'species', undefined, cat), 'famille'));
    expect(familles.length).toBeGreaterThan(1);
    for (const f of familles) {
      const id = (f.geste.args as readonly string[])[0];
      const rangee = table.entries.find((e) => e.ids.includes(id))!;
      expect(f).toMatchObject({ genre: 'nom', plage: { de: table.die, min: rangee.min, max: rangee.max } });
    }
  });

  it('chaque couleur des yeux du choix, la seconde comprise, porte sa plage au dé du tableau ; « une seule couleur » aucune (LDB 06 l.387, l.426-438)', () => {
    const de = deDuTableauDeCouleur('yeux', cat);
    let secondes = 0;
    for (const sp of species) {
      const rangees = documentDeRace(sp.refChar.id, cat).yeux.entries;
      const plagesDe = (d: CreatorDraft, id: string) => options(rubrique(rubriquesDeLaPage(d, 'details', undefined, cat), id)).map((o) => {
        if (o.geste.geste !== 'couleurDesYeux' || o.geste.args[1] === null) return [o.genre, null];
        const r = rangees.find((x) => x.id === o.geste.args[1])!;
        return [o.genre, o.genre === 'nom' ? o.plage : undefined, { de, min: r.min, max: r.max }];
      });
      const d = withSpecies(newDraft(7, cat), sp.id);
      const premieres = plagesDe(d, 'choixYeux');
      expect(premieres.length, sp.id).toBeGreaterThan(0);
      for (const [, plage, attendue] of premieres) expect(plage, sp.id).toEqual(attendue);
      const g = options(rubrique(rubriquesDeLaPage(d, 'details', undefined, cat), 'choixYeux'))[0].geste;
      const avecLaPremiere = apresLeGeste(d, g, cat);
      if (!rubriquesDeLaPage(avecLaPremiere, 'details', undefined, cat).some((r) => r.id === 'choixSecondeCouleur')) continue;
      secondes++;
      const [seule, ...couleurs] = plagesDe(avecLaPremiere, 'choixSecondeCouleur');
      expect(seule, sp.id).toEqual(['uneSeuleCouleur', null]);
      for (const [, plage, attendue] of couleurs) expect(plage, sp.id).toEqual(attendue);
    }
    expect(secondes, 'une race au moins tire deux couleurs').toBeGreaterThan(0);
  });

  it('chaque carrière du choix qui a sa rangée dans la table de son espèce porte sa plage au dé de la table (LDB 05 l.214-299)', () => {
    let avecPlage = 0;
    for (const sp of species) {
      const d = withSpecies(newDraft(1, cat), sp.id);
      const table = tableDeCarrieres(sp.refCareer?.id, false, cat);
      for (const o of options(rubrique(rubriquesDeLaPage(d, 'career', { choixComplets: true }, cat), 'carriere'))) {
        const r = table.entries.find((x) => x.id === o.geste.args[0]);
        if (!r) continue;
        avecPlage++;
        expect(o, `${sp.id} › ${r.id}`).toMatchObject({ genre: 'nom', plage: { de: table.die, min: r.min, max: r.max } });
      }
    }
    expect(avecPlage).toBeGreaterThan(0);
  });

  it('toutes les classes d’abord : chaque carrière offerte, par son nom ; une classe ouverte ne montre que les siennes, et se referme', () => {
    const d = withSpecies(newDraft(1, cat), 'humains-reiklander');
    const offre = (x: typeof d, id: string) => options(rubrique(rubriquesDeLaPage(x, 'career', undefined, cat), id)).map((o) => ({ id: o.geste.args[0], nom: o.genre === 'nom' ? o.nom : '', choisie: o.choisie }));
    const noms = offre(d, 'carriere').map((o) => o.nom);
    expect(offre(d, 'classe').filter((o) => o.choisie).map((o) => o.id)).toEqual([null]);
    expect([noms.length, noms]).toEqual([carrieresOffertes(d, cat).length, [...noms].sort((a, b) => a.localeCompare(b, 'fr'))]);
    const ouverte = withClasse(d, 'riverains');
    const siennes = offre(ouverte, 'carriere').map((o) => o.id);
    expect([siennes.length > 0, siennes.every((id) => entreeDe('careers', id as string, cat)!.class.id === 'riverains')]).toEqual([true, true]);
    expect(offre(withClasse(ouverte, null), 'carriere')).toHaveLength(noms.length);
  });

  it('les races et les carrières au dé viennent dans l’ordre des rangées de leur table, celles sans rangée après (LDB 04 l.91 ; LDB 05 l.214-299)', () => {
    const ordre = (os: ReturnType<typeof options>) => os.map((o) => (o.genre === 'nom' && o.plage ? o.plage.min : Infinity));
    const croissant = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] <= x);
    expect(croissant(ordre(options(rubrique(rubriquesDeLaPage(newDraft(1, cat), 'species', undefined, cat), 'famille'))))).toBe(true);
    for (const sp of species) {
      const d = withSpecies(newDraft(1, cat), sp.id);
      expect(croissant(ordre(options(rubrique(rubriquesDeLaPage(d, 'career', { choixComplets: true }, cat), 'carriere')))), sp.id).toBe(true);
    }
  });

  it('chaque signe astral du choix porte sa plage au dé du Tableau des Signes astrologiques (ADE II 18 l.15-36)', () => {
    const signes = options(rubrique(rubriquesDeLaPage(newDraft(1, cat), 'star', undefined, cat), 'signe'));
    expect(signes.length).toBeGreaterThan(0);
    for (const o of signes) {
      const s = entreeDe('stars', o.geste.args[0] as string, cat)!;
      expect(o, s.id).toMatchObject({ genre: 'nom', plage: { de: starDie(cat), min: s.min, max: s.max } });
    }
  });

  it('la race tirée porte le gain du tirage gardé, gardée ou non ; aucune autre, ni avant le jet (LDB 04 l.91 ; CRB 006 l.7)', () => {
    const avecGain = (x: CreatorDraft) => options(rubrique(rubriquesDeLaPage(x, 'species', undefined, cat), 'famille'))
      .flatMap((o) => (o.genre === 'nom' && o.gain ? [[o.choisie, o.gain]] : []));
    expect(avecGain(newDraft(1, cat))).toEqual([]);
    const tire = avecLeJetDEspece(newDraft(1, cat), 42, cat);
    expect(avecGain(tire)).toEqual([[true, gainDEspece(tire)]]);
    const autre = options(rubrique(rubriquesDeLaPage(tire, 'species', undefined, cat), 'famille')).find((o) => !o.choisie)!;
    expect(avecGain(apresLeGeste(tire, autre.geste, cat))).toEqual([[false, gainDEspece(tire)]]);
  });

  it('les possessions : les dotations de chaque source, puis le bagage du héros, que le registre compte (LDB 06 l.236 ; CRB 016 l.9-11)', () => {
    const d = withCareer(withSpecies(newDraft(7, cat), 'humains-reiklander'), 'artiste');
    const page = rubriquesDeLaPage(d, 'trappings', undefined, cat);
    const { carriere } = donnee(rubriquesDeLaPage(d, 'career', undefined, cat), 'carriereChoisie') as Extract<ReturnType<typeof donnee>, { genre: 'carriere' }>;
    const [classe, niveau] = dotationsParSource(d, cat);
    expect(page.filter((r) => r.id.startsWith('dotations/')).map((r) => [r.id, r.genre === 'valeur' && r.donnee])).toEqual([
      ['dotations/0', { genre: 'dotations', source: carriere.classe, objets: classe.refs.map((r) => ({ libelle: trappingRefLabel(r, cat), renvoi: 'id' in r ? { categorie: 'trappings', id: r.id } : null, icone: expect.any(String) })) }],
      ['dotations/1', { genre: 'dotations', source: carriere.niveau, objets: niveau.refs.map((r) => ({ libelle: trappingRefLabel(r, cat), renvoi: 'id' in r ? { categorie: 'trappings', id: r.id } : null, icone: expect.any(String) })) }],
    ]);
    const { possessions } = ficheDuCombattant(apercuDuHeros(d, cat), () => undefined, cat)!;
    expect(possessions.length, 'témoin : le bagage ne compte pas les dotations une à une').not.toBe(classe.refs.length + niveau.refs.length);
    expect(donnee(page, 'bagage')).toEqual({ genre: 'bagage', objets: possessions });
    expect(acquisDuBrouillon(d, 'trappings', cat).find((a) => a.page === 'trappings')!.retenu).toEqual({ genre: 'possessions', n: possessions.length, bourse: null });
  });

  it('une bête et un véhicule de dotation se montrent à leur catégorie du Codex, à leur icône, et rejoignent le bagage (LDB 06 l.236 ; #7155)', () => {
    const bete = collectionDuCatalogue('creatures', cat)[0].id, vehicule = collectionDuCatalogue('vehicles', cat).find((v) => v.icon)!;
    const dote = catalogueAvecDotations(cat, 'artiste', { niveau: [{ id: bete, type: 'creature' }, { id: vehicule.id, type: 'vehicle' }] });
    const d = withCareer(withSpecies(newDraft(7, dote), 'humains-reiklander'), 'artiste');
    const attendus = [
      { libelle: trappingRefLabel({ id: bete, type: 'creature' }, dote), renvoi: { categorie: 'creatures', id: bete }, icone: ICONE_DE_LA_BETE },
      { libelle: vehicule.label, renvoi: { categorie: 'vehicles', id: vehicule.id }, icone: vehicule.icon },
    ];
    const page = rubriquesDeLaPage(d, 'trappings', undefined, dote);
    expect((donnee(page, 'dotations/1') as Extract<ReturnType<typeof donnee>, { genre: 'dotations' }>).objets.slice(-2)).toEqual(attendus);
    const { objets } = donnee(page, 'bagage') as Extract<ReturnType<typeof donnee>, { genre: 'bagage' }>;
    expect(objets.slice(-2)).toMatchObject(attendus);
    expect(new Set(objets.map((o) => o.uid)).size, 'chaque ligne du bagage a son adresse').toBe(objets.length);
    expect(acquisDuBrouillon(d, 'trappings', dote).find((a) => a.page === 'trappings')!.retenu).toMatchObject({ n: objets.length });
  });

  it('les Talents : le registre ne compte pas acquise une entrée « A ou B » que le joueur n’a pas tranchée (LDB 06 l.168 ; #7066)', () => {
    const d = withSpecies(newDraft(7, cat), 'nains');
    const entree = speciesTalentChoiceEntries(d, cat).find((e) => e.options.every((o) => 'id' in o))!;
    const acquis = (x: CreatorDraft) => acquisDuBrouillon(x, 'skills.talents', cat).find((a) => a.page === 'skills.talents')!.retenu;
    const avant = acquis(d);
    const n = avant?.genre === 'talents' ? avant.n : 0;
    expect(acquis(withSpeciesTalentChoice(d, entree.adresse, entree.options[0]))).toEqual({ genre: 'talents', n: n + 1 });
  });

  it('la carrière choisie : sa classe, son Niveau 1, son Statut, ses dotations, Augmentations, Compétences et Talents (LDB 05 l.204-212, LDB 06 l.219)', () => {
    const d = soldat();
    const niveau = draftLevel(d, 1, cat)!;
    const carriere = entreeDe('careers', 'soldat', cat)!;
    expect(du(rubriquesDeLaPage(d, 'career', undefined, cat), 'carriereChoisie', 'valeur')).toEqual({
      genre: 'valeur', id: 'carriereChoisie', desc: carriere.desc,
      donnee: {
        genre: 'carriere', id: 'soldat', nom: careerLabelFor({ career: 'soldat', appearance: { sex: d.apparence.sex } }, cat), renvoi: { categorie: 'careers', id: 'soldat' },
        carriere: {
          classe: dataLabel(entreeDe('classes', carriere.class.id, cat)!.label), niveau: displayLabelForSex(d.apparence.sex, niveau.label, niveau.labelF),
          statut: niveau.statut, dotations: niveau.trappings.map((r) => ({ libelle: trappingRefLabel(r, cat), renvoi: 'id' in r ? { categorie: 'trappings', id: r.id } : null })), augmentations: careerCharKeys(d, cat),
          competences: niveau.skills.map((a) => enVue('skills', a)), talents: niveau.talents.map((a) => enVue('talents', a)),
        },
      },
    });
  });

  it('les jets de carrière : deux de plus pour leurs PX, puis la relance sans gain', () => {
    const un = avecLeJetDeCarriere(withSpecies(newDraft(1, cat), 'humains-reiklander'), 1, cat);
    const relance = (d: CreatorDraft) => du(rubriquesDeLaPage(d, 'career', undefined, cat), 'relance', 'geste').donnees;
    expect(relance(un)).toEqual({ genre: 'relance', de: deDeCarriere(un), gain: { px: XP_CAREER_TOP3 } });
    const trois = avecLeJetDeCarriere(avecLeJetDeCarriere(un, 2, cat), 3, cat);
    expect(du(rubriquesDeLaPage(trois, 'career', undefined, cat), 'tirage', 'jet').jet).toMatchObject({ tirage: 'carriere', jets: trois.careerRolls.map((r) => ({ jet: r.roll, second: r.second?.roll ?? null })) });
    expect(trois.careerRolls).toHaveLength(3);
    expect(relance(trois)).toEqual({ genre: 'relance', de: deDeCarriere(trois), gain: null });
  });

  it('la méthode et son gain, les compteurs et les paliers en nombres, chaque choix son sujet', () => {
    const d = soldat();
    const chars = rubriquesDeLaPage(d, 'chars', undefined, cat);
    expect(du(chars, 'methode', 'choix').options.map((o) => o.genre === 'methode' && [o.methode, o.gain])).toEqual([['tire', { px: XP_CHARS_KEPT }], ['reassigne', { px: XP_CHARS_REASSIGNED }], ['repartition', {}]]);
    const [augmentation] = chars.filter((r) => r.id.startsWith('augmentation/'));
    expect(augmentation).toMatchObject({ genre: 'choix', sujet: { genre: 'augmentation', cle: augmentation.id.slice('augmentation/'.length), niveau: displayLabelForSex(d.apparence.sex, draftLevel(d, 1, cat)!.label, draftLevel(d, 1, cat)!.labelF) } });
    expect(options(augmentation).map(nombreDe)).toEqual([0, 1, 2, 3, 4, 5]);
    const sp = draftSpecies(d, cat)!;
    expect(du(chars, 'destin', 'choix').sujet).toEqual({ genre: 'reserves', champ: 'fate', espece: { nom: dataLabel(documentDeRace(sp.refChar.id, cat).groupe), destin: sp.fate!.fate, resilience: sp.fate!.resilience } });
    const palier = du(rubriquesDeLaPage(d, 'skills.race', undefined, cat), 'palier/0', 'choix');
    const [ref] = speciesSkillRefs(d, cat);
    expect(palier.sujet).toEqual({ genre: 'competence', id: ref.id, spec: ref.spec, nom: advancementLabel('skills', ref, cat), competence: expect.objectContaining({ note: dataLabel(sp.label) }) });
    expect(palier.options.map((o) => o.genre === 'palier' && o.n)).toEqual([0, 3, 5]);
    const reparti = du(rubriquesDeLaPage(apresLeGeste(d, du(chars, 'methode', 'choix').options[2].geste, cat), 'chars', undefined, cat), 'carac/force', 'choix');
    expect(reparti.sujet).toMatchObject({ genre: 'carac', cle: 'force', composition: { porte: { points: expect.any(Number) } } });
  });

  it('la bourse : son montant en Money, les faces de ses dés, autant que les dés du Statut du niveau 1 (LDB 06 l.260-262)', () => {
    const d = { ...soldat(), facesDeLaBourse: [7] };
    const { montant, faces } = draftWealth(d, undefined, cat)!;
    expect(faces.length).toBeGreaterThan(0);
    const { jet } = du(rubriquesDeLaPage(d, 'trappings', undefined, cat), 'bourse', 'jet');
    expect(jet).toMatchObject({ tirage: 'bourse', montant, faces, statut: draftLevel(d, 1, cat)!.statut, de: { n: faces.length, sides: 10 } });
  });

  it('le tirage s’offre tant qu’il manque un dé, au seul niveau 1 ; la bourse ne se dit tombée que tous ses dés et ceux des dotations tombés (LDB 06 l.236, l.258-264)', () => {
    const offre = (d: CreatorDraft) => rubriquesDeLaPage(d, 'trappings', undefined, cat).flatMap((r): (string | GesteDuBrouillon)[] => (r.genre === 'jet' ? [r.id] : r.genre === 'geste' ? [r.geste] : []));
    const tirage = { geste: 'tirerLaBourse', args: [] };
    const duelliste = withCareer(soldat(), 'duelliste');
    const [{ adresse }] = desDesDotations(duelliste, cat);
    expect(offre(withSpecies(newDraft(7, cat), 'humains-reiklander')), 'sans carrière, aucun dé attendu').toEqual([]);
    expect(offre({ ...duelliste, facesDeLaBourse: [4, 9] })).toEqual([tirage]);
    expect(offre({ ...duelliste, facesDeLaBourse: [4, 9, 2] })).toEqual([tirage]);
    expect(offre({ ...duelliste, facesDeLaBourse: [4, 9, 2], jetsDesDotations: { [adresse]: 6 } })).toEqual(['bourse']);
    expect(offre(withCareer(soldat(), 'noble')), 'Or : la bourse sans dé, les dés de la dotation').toEqual([tirage]);
  });

  it('l’âge en années, la taille en centimètres, les couleurs par leur cellule ; sans taille, pas de rubrique de taille', () => {
    const d = avecLePhysique(soldat(), cat);
    const page = rubriquesDeLaPage(d, 'details', undefined, cat);
    const race = draftSpecies(d, cat)!.refChar.id;
    const jets = d.jetsDuPhysique!;
    expect(donnee(page, 'age')).toEqual({ genre: 'age', ans: d.age, jet: { de: deDAge(race, cat), n: [jets.age] } });
    expect(donnee(page, 'taille')).toEqual({ genre: 'taille', cm: d.height, jet: { de: deDeTaille(race, cat), n: [jets.height] } });
    expect(d.cheveux).toHaveProperty('colonne');
    expect(donnee(page, 'cheveux')).toEqual({ genre: 'cheveux', couleur: { ref: d.cheveux, nom: libelleDeCouleur('cheveux', d.cheveux, cat) }, jet: { de: deDuTableauDeCouleur('cheveux', cat), n: [jets.cheveux] } });
    expect(rubriquesDeLaPage({ ...d, height: undefined }, 'details', undefined, cat).map((r) => r.id)).not.toContain('taille');
  });

  it('les Talents par id et spécialisation : acquis, tiré en double et sa relance', () => {
    const s = soldat();
    const [acquis] = speciesTalentFixedEntries(s, cat);
    expect(donnee(rubriquesDeLaPage(s, 'skills.talents', undefined, cat), 'acquis/0')).toEqual({ genre: 'talent', id: acquis.id, spec: acquis.spec, nom: refLabel('talents', acquis, undefined, cat), etat: null, talent: expect.objectContaining({ note: dataLabel(draftSpecies(s, cat)!.label) }), jet: null });
    const tire = avecLesTalents(soldat(1), cat);
    const double = speciesTalentRandomDrawn(tire, cat).find((x) => x.doublon);
    if (!double) throw new Error('la graine 1 doit tirer un Talent en double');
    const page = rubriquesDeLaPage(tire, 'skills.talents', undefined, cat);
    const talent = { id: double.ref.id, nom: refLabel('talents', { id: double.ref.id }, undefined, cat) };
    expect(donnee(page, `tire/${double.adresse}`)).toEqual({ genre: 'talent', ...talent, etat: double.auMaxi ? 'auMaxi' : 'dejaPossede', talent: expect.objectContaining({ nom: talent.nom }), jet: { de: double.de, n: double.jet } });
    expect(du(page, `relance/${double.adresse}`, 'geste').donnees).toEqual({ genre: 'relanceDeTalent', talent });
  });

  it('une entrée « A ou B » non tranchée n’est pas possédée : le Talent tiré égal à l’une de ses options n’est pas en double, sans relance (LDB 06 l.168)', () => {
    for (const graine of [8, 11]) {
      const d = avecLesTalents(withCareer(withSpecies(newDraft(graine, cat), 'humains-reiklander'), 'erudit'), cat);
      const { adresse, options } = speciesTalentChoiceEntries(d, cat)[0];
      const tires = speciesTalentRandomDrawn(d, cat);
      const option = tires.find((t) => options.some((o) => 'id' in o && o.id === t.ref.id));
      if (!option) throw new Error(`la graine ${graine} doit tirer une option de l’entrée « A ou B »`);
      expect(speciesTalentRandomDrawn(withSpeciesTalentChoice(d, adresse, option.ref), cat).find((t) => t.adresse === option.adresse)!.doublon, `témoin : tranchée sur ${option.ref.id}, la graine ${graine} le tire en double`).toBe(true);
      expect([graine, option.doublon, rubriquesDeLaPage(d, 'skills.talents', undefined, cat).filter((r) => r.id.startsWith('relance/')).map((r) => r.id)]).toEqual([graine, false, []]);
    }
  });

  it('une entrée « A ou B » non tranchée dont une option est une table ne montre aucun tirage (LDB 06 l.168)', () => {
    // Humains du Middenland : « Destinée ou 1 Talent aléatoire » (entrée 1).
    const d = avecLesTalents(withCareer(withSpecies(newDraft(1, cat), 'humains-middenland'), 'erudit'), cat);
    const { adresse, options } = speciesTalentChoiceEntries(d, cat).find((e) => e.adresse === adresseDeCreation.especeTalent(1))!;
    const table = options.find((o) => 'table' in o);
    if (!table) throw new Error('l’entrée 1 du Middenland doit offrir un Talent aléatoire');
    const tires = (x: CreatorDraft) => rubriquesDeLaPage(x, 'skills.talents', undefined, cat).map((r) => r.id).filter((id) => id.startsWith(`tire/${adresse}:`));
    expect(tires(avecLesTalents(withSpeciesTalentChoice(d, adresse, table), cat)), 'témoin : tranchée sur la table, l’entrée montre son tirage').toEqual([`tire/${adresseDeCreation.especeTirage(1, 0)}`]);
    expect(tires(d)).toEqual([]);
  });

  it('le Talent de carrière : chaque option identifiée par son geste, sa spécialisation comprise', () => {
    const d = withCareer(withSpecies(newDraft(7, cat), 'humains-reiklander'), 'artisan');
    const talents = (x: CreatorDraft) => du(rubriquesDeLaPage(x, 'skills.talents', undefined, cat), 'talentDeCarriere', 'choix').options;
    const refDe = (o: ReturnType<typeof talents>[number]) => (o.geste.geste === 'talentDeCarriere' ? o.geste.args[0] : null);
    const ids = talents(d).map((o) => refDe(o)!.id);
    const specialise = ids.find((id, i) => ids.indexOf(id) !== i);
    if (!specialise) throw new Error('la carrière doit offrir un Talent sous plusieurs spécialisations');
    const memes = talents(d).filter((o) => refDe(o)!.id === specialise);
    expect(new Set(memes.map((o) => refDe(o)!.spec)).size).toBe(memes.length);
    expect(memes.map(nomDe)).toEqual(memes.map((o) => refLabel('talents', refDe(o)!, undefined, cat)));
    const choisi = apresLeGeste(d, memes[1].geste, cat);
    expect(choisi.careerTalent).toEqual(refDe(memes[1]));
    expect(talents(choisi).filter((o) => o.choisie).map(nomDe)).toEqual([nomDe(memes[1])]);
  });

  it('les sorts de Magie mineure : leur quota au sujet, au-delà plus rien à répartir', () => {
    const d = withCareerTalent(withCareer(withSpecies(newDraft(7, cat), 'humains-reiklander'), 'sorcier'), { id: 'magie-mineure' });
    const sorts = (x: CreatorDraft) => du(rubriquesDeLaPage(x, 'skills.talents', undefined, cat), 'sorts', 'choix');
    const quota = choixDeSortsDuBrouillon(d, cat)[0].quota;
    expect(sorts(d).sujet).toEqual({ genre: 'sorts', liste: 'Magie mineure', prieres: false, quota });
    expect(sorts(d).options.map(nomDe)).toEqual(sorts(d).options.map((o) => (o.geste.geste === 'sortChoisi' ? dataLabel(findSpellById(o.geste.args[0])!.label) : null)));
    expect(sorts(d).options.length).toBeGreaterThan(quota);
    const pleins = sorts(d).options.slice(0, quota).reduce((x, o) => apresLeGeste(x, o.geste, cat), d);
    expect(sorts(pleins).options.slice(0, quota + 1).map((o) => [o.choisie, o.refus !== null]))
      .toEqual([...Array<[boolean, boolean]>(quota).fill([true, false]), [false, true]]);
  });

  it('la présentation : le total des PX et les Caractéristiques en nombres', () => {
    const d = avecLesFaces(soldat());
    const page = rubriquesDeLaPage(d, 'presentation', undefined, cat);
    expect(donnee(page, 'px')).toMatchObject({ genre: 'pxTotal' });
    expect(donnee(page, 'carriere')).toEqual({ genre: 'entite', id: d.careerId, nom: careerLabelFor({ career: d.careerId, appearance: { sex: d.apparence.sex } }, cat), renvoi: { categorie: 'careers', id: d.careerId } });
    expect(page.filter((r) => r.id.startsWith('carac/')).every((r) => r.genre === 'valeur' && r.donnee.genre === 'carac' && Number.isInteger(r.donnee.valeur))).toBe(true);
  });
});

describe('la procédure 5e publie ses gains, ses dotations, ses langues et ses paliers en données (CRB 005-016)', () => {
  /** Le brouillon ouvert sous la règle `creation-5e`. */
  const cat = catalogueDeTest({ ...livre, regles: { 'creation-5e': true } });
  const neuf = (): CreatorDraft => newDraft(7, cat);
  /** Le brouillon 5e, l'espèce puis la carrière tirées. */
  const garde = (): CreatorDraft => avecLeJetDeCarriere(avecLeJetDEspece(neuf(), 1, cat), 28, cat);

  it('l’espèce gardée vaut +1 Fortune, au geste puis en valeur', () => {
    const d = neuf();
    expect(du(rubriquesDeLaPage(d, 'species', undefined, cat), 'tirage', 'geste').donnees).toEqual({ genre: 'tirage', de: randomSpeciesTable(especesOffertes(d, cat), cat).die, gain: { fortune: 1 } });
    expect(donnee(rubriquesDeLaPage(garde(), 'species', undefined, cat), 'fortune')).toEqual({ genre: 'gain', part: 'fortune', n: 1 });
  });

  it('les Compétences de race se lisent dans l’ordre de leur nom (`parLibelle`), chacune à l’adresse de sa référence', () => {
    const d = garde();
    const noms = rubriquesDeLaPage(d, 'skills.race', undefined, cat).flatMap((r) => (r.genre === 'choix' && r.sujet.genre === 'competence' ? [[r.id, r.sujet.nom]] : []));
    const refs = speciesSkillRefs(d, cat).map((ref, i) => [`palier/${i}`, advancementLabel('skills', ref, cat)]);
    expect(noms.map(([, nom]) => nom), 'la donnée ne les range pas déjà').not.toEqual(refs.map(([, nom]) => nom));
    expect(noms).toEqual([...refs].sort(([, a], [, b]) => parLibelle(a, b)));
  });

  it('la recrue d’une carrière : son espèce se tire parmi les admises qui l’offrent ; aucune ne l’offre : refus (CRB 006 l.5-17)', () => {
    const recrue = (carriere: string): CreatorDraft => recrueDeLaCarriere(neuf(), carriere);
    const ratier = recrue('ratier');
    expect(remplirJusquAuTirage(ratier, 'species', cat)).toMatchObject({ brouillon: ratier, tirage: { geste: 'tirerLEspece' } });
    const offrent = especesQuiOffrent(ratier, 'ratier', cat).map((s) => s.id);
    const rangees = rangeesDuTirageDEspece(ratier, cat);
    const total = rangees[rangees.length - 1].max;
    for (const jet of [1, total]) expect(offrent).toContain(avecLeJetDEspece(ratier, jet, cat).speciesId);
    expect(remplirJusquAuTirage(recrue('carriere-inexistante'), 'species', cat)).toMatchObject({ refus: { motif: 'aucuneEspece', carriere: { id: 'carriere-inexistante' } } });
  });

  it('la carrière : la relance pour une dotation, le choix des dotations du niveau 2 et son quota, le gain en dotations', () => {
    const d = garde();
    const page = rubriquesDeLaPage(d, 'career', undefined, cat);
    expect(du(page, 'relance', 'geste').donnees).toEqual({ genre: 'relance', de: tableDeCarrieres(draftSpecies(d, cat)!.refCareer?.id, d.coastalSwap, cat).die, gain: { dotations: 1 } });
    const dotations = (x: CreatorDraft) => du(rubriquesDeLaPage(x, 'career', undefined, cat), 'dotationsDuNiveauSuivant', 'choix');
    const offertes = dotationsDuNiveauSuivantOffertes(d, cat);
    expect(dotations(d).sujet).toEqual({ genre: 'dotationsDuNiveauSuivant', quota: 2 });
    expect(dotations(d).options.map(nomDe)).toEqual(offertes.map((r) => trappingRefLabel(r, cat)));
    expect(offertes.length).toBeGreaterThan(2);
    const pleines = dotations(d).options.slice(0, 2).reduce((x, o) => apresLeGeste(x, o.geste, cat), d);
    expect(dotations(pleines).options.slice(0, 3).map((o) => [o.choisie, o.refus !== null])).toEqual([[true, false], [true, false], [false, true]]);
    expect(donnee(page, 'dotations')).toEqual({ genre: 'gain', part: 'dotations', n: 2 });
  });

  it('les méthodes et le bonus de carrière qu’elles valent', () => {
    const page = rubriquesDeLaPage(avecLesFaces(garde()), 'chars', undefined, cat);
    expect(du(page, 'methode', 'choix').options.map((o) => o.genre === 'methode' && o.gain)).toEqual([{ bonusDeCarriere: 6 }, { bonusDeCarriere: 3 }, {}]);
    expect(donnee(page, 'bonusDeCarriere')).toEqual({ genre: 'gain', part: 'bonusDeCarriere', n: 6 });
  });

  it('la langue courante et ses points, les seuls paliers que la procédure ouvre, les Augmentations par pas de 5', () => {
    const d = garde();
    const race = rubriquesDeLaPage(d, 'skills.race', undefined, cat);
    const especes = MODELES_DE_PROGRESSION[d.procedure].especes;
    if (especes.type !== 'crb') throw new Error('la procédure 5e porte ses espèces CRB');
    const [ref] = languesDEspece(d, cat).refs;
    expect(donnee(race, 'langue/0')).toEqual({ genre: 'langue', id: ref.id, spec: ref.spec, nom: refLabel('skills', ref, undefined, cat), points: especes.pointsDesLangues });
    expect(du(race, 'palier/0', 'choix').options.map((o) => o.genre === 'palier' && o.n)).toEqual([0, 5]);
    const [competence] = rubriquesDeLaPage(d, 'skills.career', undefined, cat).filter((r) => r.id.startsWith('competence/'));
    expect(options(competence).map(nombreDe)).toEqual([0, 5, 10, 15]);
  });

  it('la présentation : le Destin des premiers tirages gardés', () => {
    expect(donnee(rubriquesDeLaPage(avecLesFaces(garde()), 'presentation', undefined, cat), 'ohFickleFate')).toEqual({ genre: 'ohFickleFate', destin: 1 });
  });
});

describe('les acquis du brouillon : chaque page jusqu’à l’ouverte, au rang des pages (LDB 06 l.21-25)', () => {
  /** Un brouillon dont la race et la carrière sont tirées et gardées, et les dix 2d10 tombés. */
  const tire = () => avecLesFaces(avecLeJetDeCarriere(avecLeJetDEspece(newDraft(1), 42), 1));

  it('chaque page dit ce qu’elle retient et le gain qu’elle vaut, de la première à l’ouverte', () => {
    const d = tire();
    const pages = pagesDeCreation(d);
    const acquis = acquisDuBrouillon(d, 'chars');
    expect(acquis.map((a) => a.page)).toEqual(pages.slice(0, pages.indexOf('chars') + 1));
    const de = (page: string) => acquis.find((a) => a.page === page)!;
    expect(de('species')).toMatchObject({ retenu: { genre: 'entite', id: d.speciesId }, gain: gainDEspece(d) });
    expect(de('career')).toMatchObject({ retenu: { genre: 'entite', id: d.careerId }, gain: gainDeCarriere(d) });
    expect(de('chars')).toEqual({ page: 'chars', retenu: { genre: 'methode', methode: d.charMode }, gain: gainDesCaracteristiques(d) });
  });

  it('les PX de toutes les pages font ceux du brouillon (`xpTotal`)', () => {
    const d = tire();
    expect(xpTotal(d)).toBeGreaterThan(0);
    expect(acquisDuBrouillon(d, 'presentation').reduce((n, a) => n + (a.gain.px ?? 0), 0)).toBe(xpTotal(d));
  });

  it('le héros complet : chaque page retient ce qu’elle compte, la présentation rien (LDB 06 l.168, l.219, l.226-267)', () => {
    const d = brouillonAuxJets(newDraft(1, cat), 'presentation', cat);
    const retenu = (page: PageDeCreation) => acquisDuBrouillon(d, 'presentation', cat).find((a) => a.page === page)!;
    const augmentees = (page: PageDeCreation, prefixe: string) => rubriquesDeLaPage(d, page, undefined, cat)
      .filter((r) => r.id.startsWith(prefixe) && options(r).some((o) => o.choisie && (o.genre === 'palier' || o.genre === 'nombre') && o.n > 0)).length;
    const talents = rubriquesDeLaPage(d, 'skills.talents', undefined, cat);
    const nTalents = talents.filter((r) => r.genre === 'valeur').length + talents.filter((r) => r.genre === 'choix' && r.id !== 'sorts' && !r.id.startsWith('echange/')).length;
    expect(augmentees('skills.race', 'palier/')).toBeGreaterThan(0);
    expect(retenu('skills.race')).toEqual({ page: 'skills.race', retenu: { genre: 'augmentees', n: augmentees('skills.race', 'palier/') }, gain: {} });
    expect(retenu('skills.career')).toEqual({ page: 'skills.career', retenu: { genre: 'augmentees', n: augmentees('skills.career', 'competence/') }, gain: {} });
    expect(retenu('skills.talents')).toEqual({ page: 'skills.talents', retenu: { genre: 'talents', n: nTalents }, gain: {} });
    expect(retenu('trappings')).toEqual({ page: 'trappings', retenu: { genre: 'possessions', n: (donnee(rubriquesDeLaPage(d, 'trappings', undefined, cat), 'bagage') as Extract<ReturnType<typeof donnee>, { genre: 'bagage' }>).objets.length, bourse: draftWealth(d, undefined, cat)!.montant }, gain: {} });
    expect(retenu('details')).toEqual({ page: 'details', retenu: { genre: 'nom', nom: d.label }, gain: {} });
    expect(retenu('presentation')).toEqual({ page: 'presentation', retenu: null, gain: {} });
    expect(etatCivilDuBrouillon(d, cat).px).toBe(xpTotal(d, cat));
  });

  it('avant les dix 2d10, la méthode n’est pas retenue et les pages atteignables s’arrêtent aux Caractéristiques', () => {
    const d = avecLeJetDeCarriere(avecLeJetDEspece(newDraft(1), 42), 1);
    expect(acquisDuBrouillon(d, 'chars').find((a) => a.page === 'chars')!.retenu).toBeNull();
    expect(refusDeLaPage(d, 'chars')).not.toBeNull();
    const atteignables = pagesAtteignables(d);
    expect(atteignables[atteignables.length - 1]).toBe('chars');
  });
});

describe('la variante choisie : son Trait en vue, ce que la page retient (LDB 76 l.45 ; #6003)', () => {
  const aVariantes = catalogueAVariantes(true);
  const brouillon = withCareer(withSpecies(newDraft(1, aVariantes), ESPECE), CARRIERE_DE_LA_RECRUE);
  const ordinaire = cleDuTrait({ id: ORDINAIRE })!;
  const page = (d: CreatorDraft) => rubriquesDeLaPage(d, 'variante', undefined, aVariantes);
  const retenu = (d: CreatorDraft) => acquisDuBrouillon(d, 'variante', aVariantes).find((a) => a.page === 'variante')!.retenu;

  it('un Facultatif choisi se voit, son Trait et sa description ; l’espèce le nomme', () => {
    const d = withVariante(brouillon, ordinaire, aVariantes);
    expect(du(page(d), 'varianteChoisie', 'valeur')).toEqual({
      genre: 'valeur', id: 'varianteChoisie', desc: entreeDe('traits', ORDINAIRE, aVariantes)!.desc,
      donnee: { genre: 'variante', id: ORDINAIRE, nom: dataLabel(entreeDe('traits', ORDINAIRE, aVariantes)!.label), espece: dataLabel(draftSpecies(d, aVariantes)!.label), renvoi: { categorie: 'traits', id: ORDINAIRE } },
    });
    expect(retenu(d)).toEqual({ genre: 'entite', id: ORDINAIRE, nom: dataLabel(entreeDe('traits', ORDINAIRE, aVariantes)!.label) });
  });

  it('aucune variante : rien en vue, la page retient qu’il n’y en a aucune ; à trancher, rien', () => {
    const aucune = withVariante(brouillon, null, aVariantes);
    expect(page(aucune).map((r) => r.id)).toEqual(['tirage', 'variante']);
    expect(retenu(aucune)).toEqual({ genre: 'aucuneVariante' });
    expect(retenu(brouillon)).toBeNull();
  });
});
