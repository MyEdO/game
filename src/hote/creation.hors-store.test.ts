/**
 * LA CRÉATION COMPOSÉE PAR L'HÔTE (#4574) : le noyau publie chaque rubrique en données (`rubriquesDeLaPage`), l'hôte
 * en compose les libellés, les résultats et les valeurs (`zonesDeLaCreation`).
 */
import { tableDeCarrieres, varianteDe } from '../data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import { avecLePhysique, avecLesFaces, avecLesTalents, brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { catalogueAVariantes, ESPECE, ORDINAIRE } from './varianteDEspece.testkit';
import { CARRIERE_DE_LA_RECRUE } from './catalogue.testkit';
import { cleDuTrait } from '../engine/statEntry';
import { zonesDeLaCreation } from './creation';
import { zonesDeLEcran } from './ecran/ensemble';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { PROJECTION_SANS_BORNE } from './formesDeLaProjection';
import { projeter } from './projection';
import {
  acquisDuBrouillon,
  apresLeGeste,
  etatInitialDuJeu,
  pagesAtteignables,
  pagesDeCreation,
  type GesteDuBrouillon,
  type PageDeCreation,
} from '../noyau/index';
import { compteEnLettres, enTete, t } from '../i18n';
import { apercuDuHeros } from '../noyau/creation/choixDuBrouillon';
import {
  draftLevel,
  draftSpecies,
  especesOffertes,
  languesDEspece,
  newDraft,
  avecLeJetDeCarriere,
  avecLeJetDEspece,
  quotasDEspece,
  avecLeSecondLancer,
  withCareer,
  withSpecies,
  withVariante,
  type CreatorDraft,
} from '../noyau/creation/tiragesDuBrouillon';
import {
  desDesDotations,
  draftWealth,
  choixDeSortsDuBrouillon,
  avecLeJetDuSigne,
  speciesSkillRefs,
  withSpeciesSkillTier,
  withEvenCareerSkillAdvances,
  tiragesDeTalentAFaire,
  speciesTalentRandomDrawn,
  withSortChoisi,
  withCareerTalent,
  withCharMode,
  xpTotal,
  caracteristiquesARelancer,
} from '../noyau/creation/brouillon';
import type { Bouton, Choix, Element, Entite, Jauge, Jet, Ligne, Puce } from './elements';
import { valeursDeLaCreation } from '../engine/character';
import { resetRule, setRule } from '../engine/policy';
import {
  randomSpeciesTable,
  variantesDuSigneAuJet,
} from '../engine/creation';
import { deDAge, deDuSousTirageDesSignes, deDuTableauDeCouleur, documentDeRace, starDie } from '../data/schemas/catalogue/creation';
import { formatDice } from '../engine/dice';
import { facesDuDe, fourchette } from '../engine/tables';
import { formatMoney, formuleDeRevenus, libelleDuStatut } from '../engine/money';
import { CHAR_KEYS, CHAR_LABELS } from '../engine/types';
import { effectiveChar, effectiveMaxWounds } from '../engine/characteristics';
import { skillBaseValue, skillCharKeyById } from '../engine/skills';
import { talentMaxLabel } from '../engine/careerSlots';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { qualitesALaNaissance, fabricationAtouts } from '../data/schemas/catalogue/objets';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecSigne } from '../lib/avecSigne';
import { dataLabel } from '../data/schemas/dataLabel';
import { displayLabelForSex, charAbr, qualityRefLabel, trappingRefLabel } from '../data/schemas/catalogue/libelles';
import { ficheDuCombattant } from '../noyau/ficheDuPorteur';
import { advancementLabel, careerLabelFor, refLabel, tableDeTalents } from '../data';
import { avecDotations, CARRIERE_FIXTURE, DOTATIONS_FIXTURE } from '../data/dotations.fixture';
import { adresseDeCreation } from '../engine/adresseDeCreation';

/** La partie dont le siège local crée le brouillon `d` (`Jeu.creation`, son porteur au siège 0). */
const creant = (d: CreatorDraft) => {
  const etat = etatInitialDuJeu();
  return { ...etat, creation: { brouillon: d, porteur: 'creation/0/0', entree: { compagnie: 'groupe', options: {} } }, net: { ...etat.net, ownership: { 'creation/0/0': 0 } } };
};
const corps = (d: CreatorDraft, page: PageDeCreation): Element[] => zonesDeLaCreation(creant(d), { page })['creation.corps'];
const de = <T extends Element>(d: CreatorDraft, page: PageDeCreation, id: string): T => {
  const e = corps(d, page).find((x) => x.id === id);
  if (!e) throw new Error(`aucun élément ${id} : ${corps(d, page).map((x) => x.id).join(', ')}`);
  return e as T;
};
const CREATION = valeursDeLaCreation(catalogueDuProcessus())['4e'];
const humain = (graine = 1) => withSpecies(newDraft(graine), 'humains-reiklander');
const soldat = (graine = 7) => withCareer(humain(graine), 'soldat');
/** Le dé de la Table des races du brouillon `d`, écrit. */
const deDEspece = (d: CreatorDraft) => formatDice(randomSpeciesTable(especesOffertes(d)).die);
/** Le dé de la Table de carrières aléatoires du brouillon `d`, écrit. */
const deDeCarriere = (d: CreatorDraft) => formatDice(tableDeCarrieres(draftSpecies(d)!.refCareer?.id, d.coastalSwap, catalogueDuProcessus()).die);

describe('l’hôte compose la création depuis ses données', () => {
  it('un tirage dit son dé et ses PX, son jet tombé le résultat, et la page son gain signé', () => {
    const d = newDraft(1);
    expect(de<Bouton>(d, 'species', 'tirage').libelle).toBe(`Race au ${deDEspece(d)} (+${CREATION.especeTiree.px} PX)`);
    const tire = avecLeJetDEspece(d, 42);
    const jet = de<Jet>(tire, 'species', 'tirage');
    expect([jet.libelle, jet.resultat]).toEqual([`Race au ${deDEspece(d)}`, String(tire.speciesRoll!.roll)]);
    expect(de<Puce>(tire, 'species', 'px')).toMatchObject({ libelle: 'PX de création', valeur: `+${CREATION.especeTiree.px} PX` });
    const aFaire = tiragesDeTalentAFaire(humain());
    expect(de<Bouton>(humain(), 'skills.talents', 'tirage').libelle).toBe(`Tirer ${aFaire.length} Talents au ${formatDice(tableDeTalents(aFaire[0].table).die)}`);
  });

  it('le tirage du signe dit son dé et ses PX', () => {
    expect(de<Bouton>(soldat(), 'star', 'tirage').libelle).toBe(`Signe au ${formatDice(starDie(catalogueDuProcessus()))} (+${CREATION.signeAstral!.px} PX)`);
  });

  it('la page du signe : la table du d10 du signe qui en porte une, refusée hors de lui ; l’option gardée et ses PX ; le signe ouvert', () => {
    const cat = catalogueDuProcessus();
    const rangees = collectionDuCatalogue('stars', cat).filter((s) => !s.sub);
    const aVariantes = rangees.find((r) => variantesDuSigneAuJet(r.min, cat).length)!;
    const variantes = variantesDuSigneAuJet(aVariantes.min, cat);
    const simple = rangees.find((r) => !variantesDuSigneAuJet(r.min, cat).length && r.ops?.some((op) => op.op === 'charMod'))!;
    const table = (d: CreatorDraft) => de<Jet>(d, 'star', 'tirage').page!.elements.find((e): e is Choix => e.type === 'choix')!;

    const d = avecLeJetDuSigne(soldat(), simple.min, undefined);
    expect(table(d).page!.nom).toBe(dataLabel(aVariantes.label));
    expect(table(d).valeurs.map((b) => [b.page!.nom, b.presse, b.refus !== null])).toEqual(variantes.map((v) => [dataLabel(entreeDe('stars', v.id, cat)!.label), false, true]));
    expect(table(avecLeJetDuSigne(soldat(), aVariantes.min, variantes[0].min)).valeurs.map((b) => [b.presse, b.refus])).toEqual(variantes.map((_, k) => [k === 0, null]));

    const signe = de<Choix>(d, 'star', 'signe');
    expect(signe.valeurs.flatMap((b) => b.page!.elements.filter((e) => e.id !== 'plage').map((e) => [b.presse, (e as Puce).valeur]))).toEqual([[true, `+${CREATION.signeAstral!.px} PX`]]);
    expect(signe.valeurs.every((b) => b.page!.elements.some((e) => e.id === 'plage'))).toBe(true);

    const page = de<Puce>(d, 'star', 'signeChoisi').page!;
    const parId = (id: string) => page.elements.find((e) => e.id === id);
    expect([page.nom, (parId('constellation') as Ligne).texte, parId('ciel')]).toEqual([dataLabel(simple.label), simple.signe, { type: 'fond', id: 'ciel', fond: simple.id }]);
    expect((parId('attributs') as Entite).elements.map((a) => [(a as Puce).libelle, (a as Puce).valeur]))
      .toEqual(simple.ops!.flatMap((op) => (op.op === 'charMod' ? [[charAbr(op.characteristic, catalogueDuProcessus()), avecSigne(op.mod as number)]] : [])));
  });

  it('la relance de carrière : deux jets de plus pour leurs PX, puis « Relancer » sans gain', () => {
    const un = avecLeJetDeCarriere(humain(), 1);
    expect(de<Bouton>(humain(), 'career', 'tirage').libelle).toBe(`Carrière au ${deDeCarriere(humain())} (+${CREATION.premiereCarriere.px} PX)`);
    expect(de<Bouton>(un, 'career', 'relance').libelle).toBe(`Deux jets de plus (+${CREATION.troisCarrieres.px} PX)`);
    const trois = avecLeJetDeCarriere(avecLeJetDeCarriere(un, 2), 3);
    expect(de<Bouton>(trois, 'career', 'relance').libelle).toBe('Relancer');
    expect(de<Jet>(trois, 'career', 'tirage').resultat).toBe(trois.careerRolls.map((r) => r.roll).join(' · '));
  });

  it('le résultat d’un jet de carrière dit son second lancer', () => {
    const d = avecLeJetDeCarriere(humain(), 31);
    const [{ id }] = d.careerRolls;
    expect(varianteDe(id, draftSpecies(d)!, catalogueDuProcessus()), 'Soldat a sa variante (AA 10 l.13)').toBeDefined();
    expect(de<Bouton>(d, 'career', 'variante/0').libelle).toBe(`Second lancer : ${careerLabelFor({ career: id, appearance: { sex: d.apparence.sex } })}`);
    const second = avecLeSecondLancer(d, 0, 47);
    expect(de<Jet>(second, 'career', 'tirage').resultat).toBe('31 → 47');
  });

  it('la bourse : son montant écrit, ses faces au détail', () => {
    const d = { ...soldat(), facesDeLaBourse: [7] };
    const { montant, faces } = draftWealth(d)!;
    const bourse = de<Jet>(d, 'trappings', 'bourse');
    expect([bourse.libelle, bourse.resultat, bourse.detail]).toEqual(['Bourse', formatMoney(montant), faces.join(' · ')]);
  });

  it('la bourse ouverte : ses dés et leurs faces, le Statut du niveau 1, la formule de son gain par Standing (LDB 06 l.260-262)', () => {
    const d = { ...soldat(), facesDeLaBourse: [7] };
    const { faces } = draftWealth(d)!;
    const statut = draftLevel(d, 1)!.statut;
    const page = de<Jet>(d, 'trappings', 'bourse').page!;
    const puceDe = (id: string) => page.elements.find((e): e is Puce => e.type === 'puce' && e.id === id);
    expect([puceDe('de')?.libelle, puceDe('de')?.valeur]).toEqual([formatDice({ n: faces.length, sides: 10 }), faces.join(' · ')]);
    expect(puceDe('statut')).toMatchObject({ libelle: 'Statut', valeur: libelleDuStatut(statut) });
    expect(page.elements.find((e): e is Ligne => e.id === 'formule')!.texte).toBe(`${formuleDeRevenus(statut.tier)} × Standing`);
  });

  it('en 5e, la formule dit aussi les pièces fixes de l’Échelon (CRB 016 l.15-21, #7145)', () => {
    const d: CreatorDraft = { ...soldat(), procedure: '5e', facesDeLaBourse: [1] };
    const bourse = de<Jet>(d, 'trappings', 'bourse');
    const formule = bourse.page!.elements.find((e): e is Ligne => e.id === 'formule')!;
    expect([draftLevel(d, 1)!.statut, bourse.resultat, formule.texte]).toEqual([{ tier: 'argent', standing: 1 }, '11/–', '1d10 pistoles d\'argent × Standing, plus 10 pistoles d\'argent']);
  });

  it('la bourse d’un Statut sans dé (Or) : le tirage de ses dotations, puis son montant sans dé ni face (LDB 06 l.236, l.262)', () => {
    const d = withCareer(humain(), 'noble');
    expect(corps(d, 'trappings').filter((e) => e.id === 'bourse')).toEqual([expect.objectContaining({ type: 'bouton', refus: null })]);
    const tombee = { ...d, jetsDesDotations: Object.fromEntries(desDesDotations(d).map(({ adresse }) => [adresse, 16])) };
    const [bourse, ...autres] = corps(tombee, 'trappings').filter((e): e is Jet => e.id === 'bourse');
    expect(autres).toEqual([]);
    expect([bourse.type, bourse.resultat, bourse.detail, bourse.page!.elements.map((e) => e.id)]).toEqual(['jet', '1 CO', null, ['statut', 'formule']]);
  });

  it('avant son tirage, la bourse ne se dit ni à la page ni à l’état civil du héros', () => {
    const d = soldat();
    expect(corps(d, 'trappings').filter((e) => e.id === 'bourse').map((e) => e.type)).toEqual(['bouton']);
    const heros = zonesDeLaCreation(creant(d), { page: 'trappings' })['groupe.gestes'][0].page!;
    expect(heros.elements.map((e) => e.id)).toContain('statut');
    expect(heros.elements.map((e) => e.id)).not.toContain('bourse');
  });

  it('les possessions : chaque dotation sous le nom de sa source, chaque objet à sa page ; le bagage, chaque possession à son nombre et son icône (LDB 06 l.236)', () => {
    const d = { ...withCareer(humain(), 'artiste'), facesDeLaBourse: [7] };
    const niveau = draftLevel(d, 1)!;
    const classe = entreeDe('classes', entreeDe('careers', 'artiste', catalogueDuProcessus())!.class.id, catalogueDuProcessus())!;
    const dotations = corps(d, 'trappings').filter((e): e is Puce => e.id.startsWith('dotations/'));
    expect(dotations.map((p) => [p.id, p.libelle])).toEqual([
      ['dotations/0', `Dotation : ${dataLabel(classe.label)}`],
      ['dotations/1', `Dotation : ${displayLabelForSex(d.apparence.sex, niveau.label, niveau.labelF)}`],
    ]);
    const objets = (p: Puce) => p.page!.elements.map((e) => [e.id, (e as Puce).libelle, (e as Puce).valeur, (e as Puce & { page: Entite }).page.nom]);
    expect(objets(dotations[0])).toEqual(classe.trappings.map((r, k) => [`objet/${k}`, trappingRefLabel(r, catalogueDuProcessus()), null, trappingRefLabel(r, catalogueDuProcessus())]));
    const { possessions } = ficheDuCombattant(apercuDuHeros(d), () => undefined);
    const bagage = de<Puce>(d, 'trappings', 'bagage');
    expect([bagage.libelle, bagage.page!.nom]).toEqual(['Le bagage', 'Le bagage']);
    expect(possessions.some((p) => p.nombre > 1), 'un objet en nombre en est').toBe(true);
    expect(objets(bagage)).toEqual(possessions.map((p, k) => [`objet/${k}`, p.libelle, p.nombre > 1 ? `×${p.nombre}` : null, p.libelle]));
    expect(bagage.page!.elements.map((e) => (e as Puce & { page: Entite }).page.elements)).toEqual(possessions.map((p) => [{ type: 'icone', id: 'icone', icone: p.icone }]));
    const iconesDotees = dotations.flatMap((p) => p.page!.elements.map((e) => [(e as Puce).libelle, (e as Puce & { page: Entite }).page.elements]));
    const iconesDuBagage = possessions.filter((p) => iconesDotees.some(([libelle]) => libelle === p.libelle)).map((p) => [p.libelle, [{ type: 'icone', id: 'icone', icone: p.icone }]]);
    expect(iconesDuBagage.some(([, [i]]) => (i as { icone: string }).icone !== 'objet/divers'), 'témoin : un objet doté a une icône propre').toBe(true);
    expect(iconesDotees.filter(([libelle]) => iconesDuBagage.some(([l]) => l === libelle))).toEqual(iconesDuBagage);
  });

  it('les options : la méthode et son gain, le palier signé, le compteur nu', () => {
    const libelles = (d: CreatorDraft, page: PageDeCreation, id: string) => de<Choix>(d, page, id).valeurs.map((b) => b.libelle);
    expect(libelles(soldat(), 'chars', 'methode')).toEqual([`Garder les jets (+${CREATION.jetsGardes.px} PX)`, `Réassigner les jets (+${CREATION.jetsReassignes.px} PX)`, 'Répartir 100 points']);
    expect(libelles(soldat(), 'skills.race', 'palier/0')).toEqual(['0', '+3', '+5']);
    expect(de<Choix>(soldat(), 'skills.race', 'palier/0').libelle).toBe(advancementLabel('skills', speciesSkillRefs(soldat())[0]));
    const augmentation = corps(soldat(), 'chars').find((e): e is Choix => e.id.startsWith('augmentation/'))!;
    expect(augmentation.valeurs.map((b) => b.libelle)).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(augmentation.libelle).toMatch(/^Augmenter /);
    expect(de<Choix>(soldat(), 'chars', 'destin').libelle).toBe('Destin');
    const sorcier = withCareerTalent(withCareer(humain(7), 'sorcier'), { id: 'magie-mineure' });
    expect(de<Choix>(sorcier, 'skills.talents', 'sorts').libelle).toBe(`Magie mineure (${choixDeSortsDuBrouillon(sorcier)[0].quota} sorts)`);
  });

  it('les Compétences de race : chacune sa Caractéristique, son Test, l’espèce en note, ce qui est pris de chaque palier (LDB 06 l.168)', () => {
    const ref = speciesSkillRefs(soldat())[0];
    const d = withSpeciesSkillTier(soldat(), ref, 5);
    const page = de<Choix>(d, 'skills.race', 'palier/0').page!;
    const parId = <T extends Element>(id: string) => page.elements.find((e) => e.id === id) as T;
    const h = apercuDuHeros(d);
    const carac = skillCharKeyById(ref.id)!;
    expect([parId<Puce>('carac').libelle, parId<Puce>('carac').valeur, parId<Puce>('test').valeur]).toEqual([charAbr(carac, catalogueDuProcessus()), String(effectiveChar(h, carac)), String(skillBaseValue(h, { skill: ref }))]);
    expect(parId<Ligne>('note').texte).toBe(dataLabel(draftSpecies(d)!.label));
    const { plus5, plus3 } = quotasDEspece(d);
    expect(page.elements.filter((e): e is Jauge => e.type === 'jauge').map((j) => [j.id, j.libelle, j.courant, j.max])).toEqual([['palier/5', '+5', 1, plus5], ['palier/3', '+3', 0, plus3]]);
    expect(de<Choix>(d, 'skills.race', 'palier/0').valeurs.map((b) => [b.page!.id, b.presse])).toEqual([['palier/0', false], ['palier/3', false], ['palier/5', true]]);
  });

  it('les Compétences de carrière : ce qu’il reste à répartir, le Test et son plafond, l’espèce hors du barème, les spécialisations et le texte (LDB 06 l.219)', () => {
    const d = withEvenCareerSkillAdvances(soldat());
    const competences = corps(d, 'skills.career').filter((e): e is Choix => e.id.startsWith('competence/'));
    const page = competences[0].page!;
    const parId = <T extends Element>(p: Entite, id: string) => p.elements.find((e) => e.id === id) as T;
    const reste = parId<Jauge>(page, 'reste');
    expect([reste.libelle, reste.max]).toEqual([t('crea.vue.aRepartir'), 40]);
    expect(parId<Ligne>(page, 'plafond').texte).toBe(t('crea.vue.plafondParCompetence', { n: Number(competences[0].valeurs[competences[0].valeurs.length - 1].libelle) }));
    expect(parId<Puce>(page, 'horsDuPlafond').libelle).toBe('+5');
    expect(parId<Ligne>(page, 'note').texte).toBe(displayLabelForSex(d.apparence.sex, draftLevel(d, 1)!.label, draftLevel(d, 1)!.labelF));
    const n = competences[0].valeurs.findIndex((b) => b.presse);
    expect(parId<Ligne>(page, 'sous').texte).toMatch(new RegExp(`, ${n} Augmentation`));
    const avecSpecs = competences.find((c) => c.page!.elements.some((e) => e.id === 'specialisations'))!.page!;
    expect(parId<Choix>(avecSpecs, 'specialisations').libelle).toMatch(/^Spécialisation (d’|de )/);
    const desc = competences.map((c) => c.page!).find((p) => p.elements.some((e) => e.id === 'texte/1'))!;
    expect(desc.elements.filter((e) => e.id.startsWith('texte/')).length).toBeGreaterThan(1);
  });

  it('les Talents : un tiré dit le jet qui l’a tiré au dé de sa table ; une option de carrière ouvre son nom nu, son niveau, son Maxi, ses Tests, sa description (LDB 06 l.168 ; LDB 10 l.18)', () => {
    const d = avecLesTalents(soldat());
    const [x] = speciesTalentRandomDrawn(d);
    const tire = de<Puce>(d, 'skills.talents', `tire/${x.adresse}`).page!;
    expect(tire.elements.find((e): e is Puce => e.id === 'de')).toMatchObject({ libelle: formatDice(x.de), valeur: String(x.jet) });
    const option = de<Choix>(d, 'skills.talents', 'talentDeCarriere').valeurs[0];
    const page = option.page!;
    const puceDe = (id: string) => page.elements.find((e): e is Puce => e.type === 'puce' && e.id === id);
    const talent = entreeDe('talents', (option.jeu as { creation: Extract<GesteDuBrouillon, { geste: 'talentDeCarriere' }> }).creation.args[0].id, catalogueDuProcessus());
    expect(puceDe('maxi')).toMatchObject({ libelle: t('crea.vue.maxi'), valeur: talentMaxLabel(talent?.max ?? null) });
    expect(puceDe('tests')?.valeur ?? null).toBe(talent?.test?.raw ?? null);
    expect(page.elements.find((e): e is Ligne => e.id === 'note')!.texte).toBe(displayLabelForSex(d.apparence.sex, draftLevel(d, 1)!.label, draftLevel(d, 1)!.labelF));
  });

  it('l’échange d’un Talent tiré s’intitule de son abandon, « Le garder » pressé, puis la Compétence et ses points ; le Talent cédé se dit abandonné (VDM 20 l.18)', () => {
    const d = avecLesTalents(soldat());
    const [x] = speciesTalentRandomDrawn(d);
    const echange = de<Choix>(d, 'skills.talents', `echange/${x.adresse}`);
    expect(echange.libelle).toBe('Abandonner ce Talent');
    expect(echange.valeurs.map((v) => [v.libelle, v.presse])).toEqual([['Le garder', true], ['Psychométrie (+5)', false]]);
    const cede = apresLeGeste(d, (echange.valeurs[1].jeu as { creation: GesteDuBrouillon }).creation);
    expect(de<Puce>(cede, 'skills.talents', `tire/${x.adresse}`).valeur).toBe('Abandonné');
  });

  it('les sorts de Magie mineure : ce qu’il reste à répartir de leur quota (LDB 10 l.711)', () => {
    const sorcier = withCareerTalent(withCareer(humain(7), 'sorcier'), { id: 'magie-mineure' });
    const quota = choixDeSortsDuBrouillon(sorcier)[0].quota;
    const premier = de<Choix>(sorcier, 'skills.talents', 'sorts').valeurs[0];
    const un = withSortChoisi(sorcier, (premier.jeu as { creation: { args: [string] } }).creation.args[0]);
    const reste = de<Choix>(un, 'skills.talents', 'sorts').page!.elements.find((e): e is Jauge => e.id === 'reste')!;
    expect([reste.libelle, reste.courant, reste.max]).toEqual([t('crea.vue.aRepartir'), quota - 1, quota]);
  });

  it('un emplacement à Atouts dit chaque combinaison par ses Atouts', () => {
    avecDotations(CARRIERE_FIXTURE, DOTATIONS_FIXTURE, () => {
      const d = withCareer(humain(7), CARRIERE_FIXTURE);
      expect(de<Choix>(d, 'trappings', adresseDeCreation.dotation([7, 0])).valeurs.map((b) => b.libelle)).toEqual(fabricationAtouts(catalogueDuProcessus()).map((id) => qualityRefLabel(qualitesALaNaissance([id], catalogueDuProcessus())[0], catalogueDuProcessus())));
    });
  });

  it('chaque élément des Caractéristiques porte sa page, composée avec lui (LDB 06 l.21-25)', () => {
    const parId = <T extends Element>(page: Entite | undefined, id: string) => page!.elements.find((e) => e.id === id) as T;
    const d = avecLesFaces(soldat());
    const force = de<Puce>(d, 'chars', 'carac/force');
    expect(force.page).toMatchObject({ id: 'carac/force', nom: CHAR_LABELS.force });
    expect(parId<Puce>(force.page, 'valeur')).toMatchObject({ libelle: charAbr('force', catalogueDuProcessus()), valeur: force.valeur });
    expect(parId<Puce>(force.page, 'de').valeur).toMatch(/^\d+$/);
    expect(parId<Ligne>(force.page, 'sous').texte).toContain(parId<Puce>(force.page, 'de').libelle);
    const methodes = de<Choix>(d, 'chars', 'methode').valeurs;
    expect(methodes.map((b) => parId<Puce>(b.page, 'gain/px')?.valeur)).toEqual([`+${CREATION.jetsGardes.px} PX`, `+${CREATION.jetsReassignes.px} PX`, undefined]);

    const reassigne = de<Choix>(withCharMode(d, 'reassigne'), 'chars', 'carac/force');
    expect(reassigne.page!.nom).toBe(CHAR_LABELS.force);
    expect(reassigne.valeurs.map((b) => [b.page!.nom, parId<Puce>(b.page, 'carac').libelle])).toEqual(reassigne.valeurs.map((b) => [b.libelle, expect.any(String)]));
    expect(parId<Puce>(reassigne.valeurs.find((b) => b.presse)!.page, 'carac').libelle).toBe(charAbr('force', catalogueDuProcessus()));

    const points = de<Choix>(withCharMode(d, 'repartition'), 'chars', 'carac/force');
    expect(parId<Jauge>(points.page, 'reste')).toMatchObject({ courant: expect.any(Number), max: 100 });
    expect(parId<Ligne>(points.page, 'bornes').texte).toMatch(/^De \d+ à \d+ points/);
    expect(parId<Puce>(points.page, 'points').valeur).toBe(points.valeurs.find((b) => b.presse)!.libelle);
  });

  it('la page d’une Caractéristique porte sa description ; le Mouvement et les Blessures ont leur case ; la répartition sa note ; la relance son gain', () => {
    const parId = <T extends Element>(page: Entite | undefined, id: string) => page!.elements.find((e) => e.id === id) as T;
    const cat = catalogueDuProcessus();
    const d = avecLesFaces(soldat());
    const sp = draftSpecies(d)!;
    const ids = corps(d, 'chars').map((e) => e.id).filter((id) => id.startsWith('carac/'));
    expect(ids).toEqual(['carac/mouvement', ...CHAR_KEYS.map((k) => `carac/${k}`), 'carac/blessure']);
    expect(parId<Ligne>(de<Puce>(d, 'chars', 'carac/force').page, 'texte').texte).toBe(entreeDe('characteristics', 'force', cat)!.desc);
    expect(parId<Ligne>(de<Choix>(withCharMode(d, 'repartition'), 'chars', 'carac/force').page, 'texte').texte).toBe(entreeDe('characteristics', 'force', cat)!.desc);

    const race = dataLabel(documentDeRace(sp.refChar.id, cat).groupe);
    expect(race, 'le nom de la race, sans celui de la lignée').not.toBe(dataLabel(sp.label));
    const m = de<Puce>(d, 'chars', 'carac/mouvement');
    expect([m.libelle, m.valeur]).toEqual(['M', String(sp.movement)]);
    expect(parId<Puce>(m.page, 'origine').libelle).toBe(race);
    const b = de<Puce>(d, 'chars', 'carac/blessure');
    expect([b.libelle, b.valeur]).toEqual(['B', String(effectiveMaxWounds(apercuDuHeros(d)))]);
    expect(parId<Puce>(b.page, 'origine').libelle).toBe('calculé');

    const augmentation = corps(d, 'chars').find((e): e is Choix => e.id.startsWith('augmentation/'))!;
    expect(parId<Ligne>(augmentation.page, 'note').texte).toBe(displayLabelForSex(d.apparence.sex, draftLevel(d)!.label, draftLevel(d)!.labelF));
    expect(parId<Ligne>(de<Choix>(d, 'chars', 'destin').page, 'note').texte).toBe(`${race} : Destin ${sp.fate.fate} et Résilience ${sp.fate.resilience} au départ`);

    const relance = de<Bouton>(d, 'chars', 'tirage');
    expect(relance.libelle).toBe('Relancer les dix 2d10 (sans PX)');
    expect([relance.page!.nom, parId<Puce>(relance.page, 'gain/px').valeur]).toEqual(['Relancer les dix 2d10', 'sans PX']);
    expect(de<Bouton>(humain(), 'species', 'tirage').page!.nom).toBe(`Race au ${deDEspece(humain())}`);
  });

  it('chaque colonne du profil porte la formule des Blessures à la Taille du héros et les réserves de départ', () => {
    const parId = (page: Entite | undefined, id: string) => page!.elements.find((e) => e.id === id) as Puce;
    const d = avecLesFaces(soldat());
    for (const id of ['carac/mouvement', 'carac/force', 'carac/blessure']) {
      const page = de<Puce>(d, 'chars', id).page;
      expect([parId(page, 'fait/blessures').libelle, parId(page, 'fait/blessures').valeur]).toEqual(['Blessures', 'BF + (2 × BE) + BFM']);
      expect([parId(page, 'fait/reserves').libelle, parId(page, 'fait/reserves').valeur]).toEqual(['Chance, Détermination', 'Destin, Résilience']);
    }
  });

  it('la frise : une étape par page, l’ouverte pressée, celles au-delà de la bloquante fermées de sa raison', () => {
    const d = avecLeJetDeCarriere(avecLeJetDEspece(newDraft(1), 42), 1);
    const titre = zonesDeLaCreation(creant(d), { page: 'chars' })['creation.titre'][0] as Ligne;
    const pages = pagesDeCreation(d);
    expect(titre.etapes!.map((b) => [b.id, b.libelle, b.presse])).toEqual(pages.map((p) => [p, t(`crea.page.${p}`), p === 'chars']));
    const atteignables = pagesAtteignables(d);
    expect(titre.etapes!.map((b) => b.refus)).toEqual(pages.map((p) => (atteignables.includes(p) ? null : t('refus.creationInachevee.caracteristiques'))));
  });

  it('le bouton qui ouvre la création ouvre le héros en création : un acquis par page jusqu’à l’ouverte, son gain', () => {
    const d = avecLesFaces(avecLeJetDeCarriere(avecLeJetDEspece(newDraft(1), 42), 1));
    const heros = zonesDeLaCreation(creant(d), { page: 'chars' })['groupe.gestes'][0].page!;
    const acquis = acquisDuBrouillon(d, 'chars');
    expect(heros.elements.flatMap((e) => (e.type === 'entite' ? [[e.id, e.nom]] : []))).toEqual(acquis.map((a) => [`acquis/${a.page}`, t(`crea.page.${a.page}`)]));
    const espece = heros.elements.find((e) => e.id === 'acquis/species') as Entite;
    expect(espece.elements.find((e) => e.id === 'gain/px')).toMatchObject({ type: 'puce', valeur: `+${CREATION.especeTiree.px} PX` });
    expect(espece.elements.find((e) => e.id === 'valeur')).toMatchObject({ libelle: (acquis[0].retenu as { nom: string }).nom });
  });

  it('le héros en création porte son état civil : son espèce, le Niveau 1 de sa carrière au sexe du héros, sa classe, son Statut, sa bourse, son physique (LDB 05 l.204-212, LDB 06 l.226-267, l.385-452)', () => {
    const d = { ...avecLePhysique(soldat()), facesDeLaBourse: [7] };
    const heros = zonesDeLaCreation(creant(d), { page: 'details' })['groupe.gestes'][0].page!;
    const niveau = draftLevel(d, 1)!;
    const civil = ['espece', 'carriere', 'classe', 'signe', 'statut', 'bourse', 'age', 'taille', 'yeux', 'cheveux'];
    expect(heros.elements.flatMap((e) => (e.type === 'puce' && civil.includes(e.id) ? [[e.id, e.libelle, e.valeur]] : []))).toEqual([
      ['espece', dataLabel(draftSpecies(d)!.label), null], ['carriere', displayLabelForSex(d.apparence.sex, niveau.label, niveau.labelF), null],
      ['classe', dataLabel(entreeDe('classes', entreeDe('careers', 'soldat', catalogueDuProcessus())!.class.id, catalogueDuProcessus())!.label), null],
      ['statut', 'Statut', libelleDuStatut(niveau.statut)], ['bourse', 'Bourse', formatMoney(draftWealth(d)!.montant)],
      ['age', 'Âge', `${d.age} ans`], ['taille', 'Taille', `${d.height} cm`], ['yeux', 'Yeux', expect.any(String)], ['cheveux', 'Cheveux', expect.any(String)],
    ]);
    expect(zonesDeLaCreation(creant(humain(7)), { page: 'species' })['groupe.gestes'][0].page!.elements.filter((e) => e.type !== 'entite').map((e) => e.id)).toEqual(['px', 'espece']);
  });

  it('le héros en création porte son profil, sa carrière choisie : Blessures, réserves, profil, Compétences par nom, Talents (LDB 06 l.110, l.219)', () => {
    const parId = <T extends Element>(page: Entite | undefined, id: string) => page!.elements.find((e) => e.id === id) as T;
    const d = soldat();
    const h = apercuDuHeros(d);
    const heros = zonesDeLaCreation(creant(d), { page: 'details' })['groupe.gestes'][0].page!;
    expect(parId<Jauge>(heros, 'blessures')).toMatchObject({ courant: effectiveMaxWounds(h), max: effectiveMaxWounds(h) });
    expect(parId<Puce>(heros, 'reserve/fate').valeur).toBe(String(h.fate));
    expect(parId<Puce>(heros, 'profil/b').valeur).toBe(String(effectiveMaxWounds(h)));
    const competences = heros.elements.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('competence/'));
    expect(competences.map((c) => c.libelle)).toEqual(competences.map((c) => c.libelle).sort((a, b) => a.localeCompare(b, 'fr')));
    expect(competences).toHaveLength(h.skills.length);
    const precisee = competences.find((c) => c.page!.elements.length)!;
    expect(precisee.libelle).toBe(`${precisee.page!.nom} (${parId<Puce>(precisee.page, 'specialisation').libelle})`);
    expect(heros.elements.filter((e) => e.id.startsWith('talent/'))).toHaveLength(new Set(h.talents.map((x) => `${x.talentId}/${x.spec ?? ''}`)).size);
  });

  it('un trait du physique tiré ouvre le dé de sa table et son jet ; avant le tirage, aucun (LDB 06 l.385-452)', () => {
    const d = avecLePhysique(soldat());
    const race = draftSpecies(d)!.refChar.id;
    const jets = d.jetsDuPhysique!;
    const deDe = (id: string) => de<Puce>(d, 'details', id).page!.elements.find((e): e is Puce => e.id === 'de');
    expect([deDe('age')?.libelle, deDe('age')?.valeur]).toEqual([formatDice(deDAge(race, catalogueDuProcessus())), String(jets.age)]);
    expect([deDe('yeux')?.libelle, deDe('yeux')?.valeur]).toEqual([formatDice(deDuTableauDeCouleur('yeux', catalogueDuProcessus())), jets.yeux!.join(' · ')]);
    expect(deDe('cheveux')?.valeur).toBe(String(jets.cheveux));
    expect(corps(soldat(), 'details').find((e) => e.id === 'age')).toBeUndefined();
  });

  it('le gain de PX d’une page est signé, le total de la présentation un nombre nu', () => {
    const d = avecLesFaces(soldat());
    expect(de<Puce>(d, 'chars', 'px').valeur).toMatch(/^\+\d+ PX$/);
    expect(de<Puce>(d, 'presentation', 'px')).toMatchObject({ libelle: 'PX de création', valeur: String(xpTotal(d)) });
    expect(de<Puce>(d, 'presentation', 'carac/force')).toMatchObject({ libelle: charAbr('force', catalogueDuProcessus()), detail: CHAR_LABELS.force });
  });

  it('un PNJ (LDB 17 l.9) : ses tirages et la relance se nomment sans gain, sa race sans réserves, aucun total de PX, son importance en bascule', () => {
    const neuf: CreatorDraft = { ...newDraft(1), pnj: {} };
    expect(de<Bouton>(neuf, 'species', 'tirage')).toMatchObject({ libelle: `Race au ${deDEspece(neuf)}`, page: { elements: [] } });
    const d: CreatorDraft = { ...avecLesFaces(soldat()), pnj: {} };
    expect(de<Bouton>(d, 'chars', 'tirage').libelle).toBe('Relancer les dix 2d10');
    const faits = (x: CreatorDraft) => de<Puce>(x, 'species', 'espece').page!.elements.filter((e) => e.id.startsWith('fait/')).map((e) => e.id);
    expect(faits(d)).toEqual(['fait/mouvement']);
    expect(faits({ ...d, pnj: { important: true } })).toEqual(['fait/mouvement', 'fait/supplementaires', 'fait/destin', 'fait/resilience']);
    const heros = zonesDeLaCreation(creant(d), { page: 'presentation' })['groupe.gestes'][0].page!;
    expect([...corps(d, 'presentation'), ...heros.elements].filter((e) => e.id === 'px')).toEqual([]);
    expect(de<Bouton>(d, 'chars', 'important')).toMatchObject({ libelle: 'PNJ important', presse: false, refus: null });
    expect(de<Bouton>({ ...d, pnj: { important: true } }, 'chars', 'important').presse).toBe(true);
  });

  it('la procédure 5e : gains de Fortune, de dotations et de bonus de carrière, langue, paliers, pas et Destin (CRB 005-016)', () => {
    setRule('creation-5e', true);
    const neuf = newDraft(7);
    resetRule('creation-5e');
    const garde = avecLeJetDeCarriere(avecLeJetDEspece(neuf, 1), 28);
    const chars = avecLesFaces(garde);
    const puce = (d: CreatorDraft, page: PageDeCreation, id: string) => {
      const p = de<Puce>(d, page, id);
      return [p.libelle, p.valeur];
    };
    const libelles = (d: CreatorDraft, page: PageDeCreation, id: string) => de<Choix>(d, page, id).valeurs.map((b) => b.libelle);
    expect(de<Bouton>(neuf, 'species', 'tirage').libelle).toBe(`Race au ${deDEspece(neuf)} (+1 Chance)`);
    expect(puce(garde, 'species', 'fortune')).toEqual(['Chance de création', '+1 Chance']);
    expect(de<Bouton>(garde, 'career', 'relance').libelle).toBe('Deux jets de plus (1 dotation du niveau 2)');
    expect(de<Choix>(garde, 'career', 'dotationsDuNiveauSuivant').libelle).toBe('Dotations du niveau 2 (2 au choix)');
    expect(puce(garde, 'career', 'dotations')).toEqual(['Dotations du niveau 2', '2 dotations du niveau 2']);
    expect(libelles(chars, 'chars', 'methode')).toEqual(['Garder les jets (+6 aux Caractéristiques de carrière)', 'Réassigner les jets (+3 aux Caractéristiques de carrière)', 'Répartir 100 points']);
    expect(puce(chars, 'chars', 'bonusDeCarriere')).toEqual(['Caractéristiques de carrière', '+6 aux Caractéristiques de carrière']);
    expect(puce(garde, 'skills.race', 'langue/0')).toEqual([refLabel('skills', languesDEspece(garde).refs[0]), '+30']);
    expect(libelles(garde, 'skills.race', 'palier/0')).toEqual(['0', '+5']);
    expect(libelles(garde, 'skills.career', 'competence/carriere:competences:0')).toEqual(['0', '5', '10', '15']);
    expect(puce(chars, 'presentation', 'ohFickleFate')).toEqual(['Premiers tirages gardés', '+1 Destin']);
  });

  it('chaque race du choix porte à sa page sa plage au dé du Tableau des Races aléatoires (LDB 04 l.91)', () => {
    const d = newDraft(1);
    const table = randomSpeciesTable(especesOffertes(d));
    const familles = de<Choix>(d, 'species', 'famille').valeurs;
    expect(familles.length).toBeGreaterThan(1);
    for (const f of familles) {
      const rangee = table.entries.find((e) => e.ids.includes((f.jeu as { creation: GesteDuBrouillon }).creation.args[0] as string))!;
      expect(f.page!.elements).toEqual([expect.objectContaining({ id: 'plage', libelle: formatDice(table.die), valeur: fourchette(rangee.min, rangee.max, facesDuDe(table.die)) })]);
    }
    expect(familles.some((f) => f.page!.elements.some((e) => (e as Puce).valeur === '00'))).toBe(table.entries.some((e) => e.min === 100));
  });

  it('chaque variante d’un signe porte à sa page sa plage au d10 de sa table, comme le tableau imprimé l’écrit (ADE II 18 l.36)', () => {
    const cat = catalogueDuProcessus();
    const rangees = collectionDuCatalogue('stars', cat).filter((s) => !s.sub);
    const aVariantes = rangees.find((r) => variantesDuSigneAuJet(r.min, cat).length)!;
    const simple = rangees.find((r) => !variantesDuSigneAuJet(r.min, cat).length)!;
    const d10 = deDuSousTirageDesSignes(cat);
    const table = de<Jet>(avecLeJetDuSigne(soldat(), simple.min, undefined), 'star', 'tirage').page!.elements.find((e): e is Choix => e.type === 'choix')!;
    expect(table.valeurs.map((b) => b.page!.elements[0])).toEqual(variantesDuSigneAuJet(aVariantes.min, cat).map((v) => expect.objectContaining({ id: 'plage', libelle: formatDice(d10), valeur: fourchette(v.min, v.max, facesDuDe(d10)) })));
  });

  it('la race choisie ouvre sa page : ses Compétences de race, Mouvement, Points supplémentaires, Destin, Résilience, Caractéristiques, Talents, description (LDB 06 l.21, l.110-142, l.168)', () => {
    const d = humain();
    const sp = draftSpecies(d)!;
    const page = de<Puce>(d, 'species', 'espece').page!;
    expect(page.elements.map((e) => e.id)).toEqual(['sous', 'fait/mouvement', 'fait/supplementaires', 'fait/destin', 'fait/resilience', 'profil', 'talents',
      ...(sp.desc ?? '').split('\n\n').filter(Boolean).map((_x, k) => `texte/${k}`)]);
    expect((page.elements[0] as Ligne).texte).toBe(`${enTete(compteEnLettres(speciesSkillRefs(d).length, 'f'))} Compétences de race`);
    expect(page.elements.slice(1, 5).map((e) => [(e as Puce).libelle, (e as Puce).valeur])).toEqual([
      ['Mouvement', String(sp.movement)], ['Points supplémentaires', String(sp.fate.extra)], ['Destin', String(sp.fate.fate)], ['Résilience', String(sp.fate.resilience)],
    ]);
    expect((page.elements[6] as Entite).elements.map((e) => (e as Puce).libelle)).toEqual(sp.talents.map((a) => advancementLabel('talents', a)));
  });

  it('les Caractéristiques d’une race : toutes d’une puce, « 2d10 + 20 », quand elles varient de même ; sinon chacune, celles de la variation la plus partagée ensemble en dernier, à leur seule part fixe signée (LDB 06 l.21)', () => {
    for (const sp of especesOffertes(newDraft(1))) {
      const profil = (de<Puce>(withSpecies(newDraft(1), sp.id), 'species', 'espece').page!.elements.find((e) => e.id === 'profil') as Entite).elements as Puce[];
      const [autres] = profil.filter((p) => p.id === 'autres' || p.id === 'toutes');
      const seules = profil.filter((p) => p !== autres);
      if (autres?.id === 'toutes') expect(seules).toEqual([]);
      else {
        expect(seules.map((p) => p.id), sp.id).toEqual(CHAR_KEYS.filter((k) => seules.some((p) => p.id === k)));
        if (autres) expect(seules.every((p) => p.valeur !== autres.valeur), sp.id).toBe(true);
        expect(seules.length, sp.id).toBeLessThan(CHAR_KEYS.length - 1);
      }
      expect(profil.every((p) => (p.id === 'toutes' ? /^\d+d10( [+−] \d+)?$/ : /^[+−]\d+$/).test(p.valeur ?? '')), sp.id).toBe(true);
    }
  });

  it('la carrière choisie ouvre sa page : classe et Niveau 1, Statut, dotation, Augmentations, Compétences, Talents, description (LDB 05 l.204-212, LDB 06 l.219)', () => {
    const d = soldat();
    const niveau = draftLevel(d, 1)!;
    const carriere = entreeDe('careers', 'soldat', catalogueDuProcessus())!;
    const page = de<Puce>(d, 'career', 'carriereChoisie').page!;
    expect(page.elements.map((e) => e.id)).toEqual(['sous', 'fait/statut', 'dotation', 'profil', 'competences', 'talents',
      ...(carriere.desc ?? '').split('\n\n').filter(Boolean).map((_x, k) => `texte/${k}`)]);
    const classe = dataLabel(entreeDe('classes', carriere.class.id, catalogueDuProcessus())!.label);
    expect((page.elements[0] as Ligne).texte).toBe(`${classe} · ${displayLabelForSex(d.apparence.sex, niveau.label, niveau.labelF)}`);
    expect(page.elements[1]).toMatchObject({ libelle: 'Statut', valeur: libelleDuStatut(niveau.statut) });
    expect((page.elements[4] as Entite).elements.map((e) => (e as Puce).libelle)).toEqual(niveau.skills.map((a) => advancementLabel('skills', a)));
    expect((page.elements[2] as Entite).elements.map((e) => [e.id, (e as Puce).libelle, (e as Puce).apercu?.nom])).toEqual(niveau.trappings.map((r, k) => [`objet/${k}`, trappingRefLabel(r, catalogueDuProcessus()), 'id' in r ? trappingRefLabel(r, catalogueDuProcessus()) : undefined]));
  });

  it('la variante : son tirage dit son verbe ; la choisie ouvre sa page, le Trait facultatif de l’espèce et sa description (LDB 76 l.45)', () => {
    const cat = catalogueAVariantes(true);
    const d = withVariante(withCareer(withSpecies(newDraft(1, cat), ESPECE), CARRIERE_DE_LA_RECRUE), cleDuTrait({ id: ORDINAIRE })!, cat);
    const z = zonesDeLaCreation({ ...creant(d), catalogue: cat }, { page: 'variante' })['creation.corps'];
    expect(z.find((e) => e.id === 'tirage')).toMatchObject({ type: 'bouton', libelle: 'Tirer la variante' });
    const page = (z.find((e) => e.id === 'varianteChoisie') as Puce).page!;
    expect(page.elements).toEqual([
      expect.objectContaining({ id: 'sous', texte: `Trait facultatif des ${dataLabel(draftSpecies(d, cat)!.label)}` }),
      expect.objectContaining({ id: 'texte/0', texte: entreeDe('traits', ORDINAIRE, cat)!.desc }),
    ]);
  });

  it('le héros en création porte ses PX de création à chaque page, et ce que chaque page retient en mots', () => {
    const d = brouillonAuxJets(newDraft(1), 'presentation');
    const heros = (page: PageDeCreation) => zonesDeLaCreation(creant(d), { page })['groupe.gestes'][0].page!;
    for (const page of ['species', 'chars', 'trappings'] as const) expect(heros(page).elements[0]).toMatchObject({ id: 'px', libelle: 'PX de création', valeur: String(xpTotal(d)) });
    const valeur = (page: PageDeCreation) => ((heros('presentation').elements.find((e) => e.id === `acquis/${page}`) as Entite).elements.find((e) => e.id === 'valeur') as Puce).libelle;
    const acquis = (page: PageDeCreation) => acquisDuBrouillon(d, 'presentation').find((a) => a.page === page)!.retenu as { n: number };
    expect(valeur('skills.race')).toBe(`${enTete(compteEnLettres(acquis('skills.race').n, 'f'))} augmentées`);
    expect(valeur('skills.talents')).toBe(`${enTete(compteEnLettres(acquis('skills.talents').n))} acquis`);
    expect(valeur('trappings')).toBe(`${enTete(compteEnLettres(de<Puce>(d, 'trappings', 'bagage').page!.elements.length, 'f'))}, et ${formatMoney(draftWealth(d)!.montant)} en bourse`);
    expect(valeur('details')).toBe(d.label);
  });
});

describe('un PNJ, qui ne gagne jamais de PX (#7426 ; CRB 025 l.19)', () => {
  const livre = livreDe(catalogueDuProcessus());
  const EDITIONS = {
    '4e': catalogueDeTest({ ...livre, regles: { 'creation-signes-astraux': true } }),
    '5e': catalogueDeTest({ ...livre, regles: { 'creation-5e': true } }),
  };
  /** Le brouillon `d` à chaque étape de ses tirages : vierge, l'espèce tirée, un puis trois jets de carrière, la
   *  relance libre, les Caractéristiques tirées, réassignées et relancées, présenté au signe gardé, au signe changé. */
  const etapes = (d: CreatorDraft, cat: Catalogue): Record<string, CreatorDraft> => {
    const espece = avecLeJetDEspece(d, 1, cat);
    const unJet = avecLeJetDeCarriere(espece, 1, cat);
    const troisJets = avecLeJetDeCarriere(avecLeJetDeCarriere(unJet, 2, cat), 3, cat);
    const chars = avecLesFaces(unJet);
    const reassigne = withCharMode(chars, 'reassigne');
    const presente = brouillonAuxJets(d, 'presentation', cat);
    return {
      vierge: d, espece, unJet, troisJets, relanceLibre: avecLeJetDeCarriere(troisJets, 4, cat), chars, reassigne,
      relance: avecLesFaces(caracteristiquesARelancer(chars)), relanceReassignee: avecLesFaces(caracteristiquesARelancer(reassigne)), points: withCharMode(chars, 'repartition'), presente,
      ...(cat === EDITIONS['4e'] ? { signeChange: { ...presente, star: collectionDuCatalogue('stars', cat).find((x) => x.id !== presente.starRoll)!.id } } : {}),
    };
  };
  /** Les textes de l'écran entier de l'hôte qui disent « PX », par étape et page, hors la description imprimée d'un Talent
   *  (la Destinée), citée telle quelle. */
  const quiDisentPx = (d: CreatorDraft, cat: Catalogue): string[] => Object.entries(etapes(d, cat)).flatMap(([etape, x]) => {
    const { creation, net } = creant(structuredClone(x));
    const imprimes = JSON.stringify(collectionDuCatalogue('talents', cat));
    const etat = ouvrirLeBanc({ catalogue: cat, etat: { creation, net } }).getState();
    return pagesAtteignables(x, cat).flatMap((page) => {
      const z = zonesDeLEcran(etat, projeter(etat, 0, 0, PROJECTION_SANS_BORNE), null, { creation: { page } }, null, []);
      return [...new Set(JSON.stringify(z).match(/"[^"]*\bPX\b[^"]*"/g) ?? [])].filter((texte) => !imprimes.includes(texte)).map((texte) => `${etape} ${page} ${texte}`);
    });
  });

  it.each((['4e', '5e'] as const).flatMap((e) => [[e, 'sans importance', {}], [e, 'important', { important: true }]] as const))('%s, %s : aucun texte de l’écran ne dit « PX », à aucune page atteignable d’aucune étape', (edition, _, pnj) => {
    expect(quiDisentPx({ ...newDraft(7, EDITIONS[edition]), pnj }, EDITIONS[edition])).toEqual([]);
  }, 60_000);

  it('4e, le Personnage Joueur témoin en lit à la relance, au signe tiré et à la présentation', () => {
    const lus = quiDisentPx(newDraft(7, EDITIONS['4e']), EDITIONS['4e']);
    for (const texte of [`unJet career "Deux jets de plus (+${CREATION.troisCarrieres.px} PX)"`, 'chars chars "Relancer les dix 2d10 (sans PX)"', `presente star "${t('crea.vue.signeGardeTelQueTire')}"`, 'presente presentation "PX de création"']) expect(lus).toContain(texte);
  }, 60_000);

  it('4e : après son premier jet, « Deux jets de plus » sans parenthèse ; après trois, « Relancer »', () => {
    const cat = EDITIONS['4e'];
    const { unJet, troisJets } = etapes({ ...newDraft(7, cat), pnj: {} }, cat);
    const relance = (x: CreatorDraft) => (zonesDeLaCreation({ ...creant(x), catalogue: cat }, { page: 'career' })['creation.corps'].find((e) => e.id === 'relance') as Bouton).libelle;
    expect([relance(unJet), relance(troisJets)]).toEqual(['Deux jets de plus', 'Relancer']);
  });
});
