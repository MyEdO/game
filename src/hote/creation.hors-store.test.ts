/**
 * LA CRÉATION COMPOSÉE PAR L'HÔTE (#4574) : le noyau publie chaque rubrique en données (`rubriquesDeLaPage`), l'hôte
 * en compose les libellés, les résultats et les valeurs (`zonesDeLaCreation`).
 */
import { describe, expect, it } from 'vitest';
import { zonesDeLaCreation } from './creation';
import { etatInitialDuJeu, type PageDeCreation } from '../noyau/index';
import {
  draftSpecies,
  draftWealth,
  especesOffertes,
  languesDEspece,
  newDraft,
  pettySpellQuota,
  rollDraftCareer,
  rollDraftChars,
  avecLeJetDEspece,
  rollDraftWealth,
  speciesSkillRefs,
  speciesTalentRandomTables,
  tirerLaVariante,
  withCareer,
  withCareerTalent,
  withSpecies,
  xpTotal,
  type CreatorDraft,
} from '../noyau/creation/brouillon';
import type { Bouton, Choix, Element, Jet, Puce } from './elements';
import { resetRule, setRule } from '../engine/policy';
import {
  randomSpeciesTable,
  XP_CAREER_FIRST,
  XP_CAREER_TOP3,
  XP_CHARS_KEPT,
  XP_CHARS_REASSIGNED,
  XP_SPECIES_ACCEPTED,
  XP_STAR_ROLLED,
} from '../engine/creation';
import { formatDice } from '../engine/dice';
import { formatMoney } from '../engine/money';
import { CHAR_LABELS } from '../engine/types';
import {
  advancementLabel,
  careerLabelFor,
  charAbr,
  fabricationAtouts,
  findQualityById,
  refLabel,
  starDie,
  tableDeCarrieres,
  tableDeTalents,
  varianteDe,
} from '../data';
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
const humain = (graine = 1) => withSpecies(newDraft(graine), 'humains-reiklander');
const soldat = (graine = 7) => withCareer(humain(graine), 'soldat');
/** Le dé de la Table des races du brouillon `d`, écrit. */
const deDEspece = (d: CreatorDraft) => formatDice(randomSpeciesTable(especesOffertes(d)).die);
/** Le dé de la Table de carrières aléatoires du brouillon `d`, écrit. */
const deDeCarriere = (d: CreatorDraft) => formatDice(tableDeCarrieres(draftSpecies(d)!.refCareer, d.coastalSwap).die);

describe('l’hôte compose la création depuis ses données', () => {
  it('un tirage dit son dé et ses PX, son jet tombé le résultat, et la page son gain signé', () => {
    const d = newDraft(1);
    expect(de<Bouton>(d, 'species', 'tirage').libelle).toBe(`Race au ${deDEspece(d)} (+${XP_SPECIES_ACCEPTED} PX)`);
    const tire = avecLeJetDEspece(d, 42);
    const jet = de<Jet>(tire, 'species', 'tirage');
    expect([jet.libelle, jet.resultat]).toEqual([`Race au ${deDEspece(d)}`, String(tire.speciesRoll!.roll)]);
    expect(de<Puce>(tire, 'species', 'px')).toMatchObject({ libelle: 'PX de création', valeur: `+${XP_SPECIES_ACCEPTED} PX` });
    const [tirage, ...autres] = speciesTalentRandomTables(humain());
    expect(autres).toEqual([]);
    expect(de<Bouton>(humain(), 'skills.talents', 'tirage').libelle).toBe(`Tirer ${tirage.pick} Talents au ${formatDice(tableDeTalents(tirage.table).die)}`);
  });

  it('le tirage du signe dit son dé et ses PX', () => {
    expect(de<Bouton>(soldat(), 'star', 'tirage').libelle).toBe(`Signe au ${formatDice(starDie())} (+${XP_STAR_ROLLED} PX)`);
  });

  it('la relance de carrière : deux jets de plus pour leurs PX, puis « Relancer » sans gain', () => {
    const un = rollDraftCareer(humain());
    expect(de<Bouton>(humain(), 'career', 'tirage').libelle).toBe(`Carrière au ${deDeCarriere(humain())} (+${XP_CAREER_FIRST} PX)`);
    expect(de<Bouton>(un, 'career', 'relance').libelle).toBe(`Deux jets de plus (+${XP_CAREER_TOP3} PX)`);
    const trois = rollDraftCareer(un);
    expect(de<Bouton>(trois, 'career', 'relance').libelle).toBe('Relancer');
    expect(de<Jet>(trois, 'career', 'tirage').resultat).toBe(trois.careerRolls.map((r) => r.roll).join(' · '));
  });

  it('le résultat d’un jet de carrière dit son second lancer', () => {
    for (let graine = 1; graine < 5000; graine++) {
      const d = rollDraftCareer(humain(graine));
      const [{ id }] = d.careerRolls;
      if (!varianteDe(id, draftSpecies(d)!)) continue;
      expect(de<Bouton>(d, 'career', 'variante/0').libelle).toBe(`Second lancer : ${careerLabelFor({ career: id, appearance: { sex: d.apparence.sex } })}`);
      const second = tirerLaVariante(d, 0);
      const [r] = second.careerRolls;
      expect(de<Jet>(second, 'career', 'tirage').resultat).toBe(`${r.roll} → ${r.second!.roll}`);
      return;
    }
    throw new Error('aucune graine');
  });

  it('la bourse : son montant écrit, ses faces au détail', () => {
    const d = rollDraftWealth(soldat());
    const { montant, faces } = draftWealth(d);
    const bourse = de<Jet>(d, 'trappings', 'bourse');
    expect([bourse.libelle, bourse.resultat, bourse.detail]).toEqual(['Bourse', formatMoney(montant), faces.join(' · ')]);
  });

  it('les options : la méthode et son gain, le palier signé, le compteur nu', () => {
    const libelles = (d: CreatorDraft, page: PageDeCreation, id: string) => de<Choix>(d, page, id).valeurs.map((b) => b.libelle);
    expect(libelles(soldat(), 'chars', 'methode')).toEqual([`Garder les jets (+${XP_CHARS_KEPT} PX)`, `Réassigner les jets (+${XP_CHARS_REASSIGNED} PX)`, 'Répartir 100 points']);
    expect(libelles(soldat(), 'skills.race', 'palier/0')).toEqual(['0', '+3', '+5']);
    expect(de<Choix>(soldat(), 'skills.race', 'palier/0').libelle).toBe(advancementLabel('skills', speciesSkillRefs(soldat())[0]));
    const augmentation = corps(soldat(), 'chars').find((e): e is Choix => e.id.startsWith('augmentation/'))!;
    expect(augmentation.valeurs.map((b) => b.libelle)).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(augmentation.libelle).toMatch(/^Augmenter /);
    expect(de<Choix>(soldat(), 'chars', 'destin').libelle).toBe('Destin');
    const sorcier = withCareerTalent(withCareer(humain(7), 'sorcier'), { id: 'magie-mineure' });
    expect(de<Choix>(sorcier, 'skills.talents', 'sorts').libelle).toBe(`Magie mineure (${pettySpellQuota(sorcier)} sorts)`);
  });

  it('un emplacement à Atouts dit chaque combinaison par ses Atouts', () => {
    avecDotations(CARRIERE_FIXTURE, DOTATIONS_FIXTURE, () => {
      const d = withCareer(humain(7), CARRIERE_FIXTURE);
      expect(de<Choix>(d, 'trappings', adresseDeCreation.dotation([7, 0])).valeurs.map((b) => b.libelle)).toEqual(fabricationAtouts().map((id) => findQualityById(id)!.label));
    });
  });

  it('le gain de PX d’une page est signé, le total de la présentation un nombre nu', () => {
    const d = rollDraftChars(soldat());
    expect(de<Puce>(d, 'chars', 'px').valeur).toMatch(/^\+\d+ PX$/);
    expect(de<Puce>(d, 'presentation', 'px')).toMatchObject({ libelle: 'PX de création', valeur: String(xpTotal(d)) });
    expect(de<Puce>(d, 'presentation', 'carac/force')).toMatchObject({ libelle: charAbr('force'), detail: CHAR_LABELS.force });
  });

  it('la procédure 5e : gains de Fortune, de dotations et de bonus de carrière, langue, paliers, pas et Destin (CRB 005-016)', () => {
    setRule('creation-5e', true);
    const neuf = newDraft(7);
    resetRule('creation-5e');
    const garde = rollDraftCareer(avecLeJetDEspece(neuf, 1));
    const chars = rollDraftChars(garde);
    const puce = (d: CreatorDraft, page: PageDeCreation, id: string) => {
      const p = de<Puce>(d, page, id);
      return [p.libelle, p.valeur];
    };
    const libelles = (d: CreatorDraft, page: PageDeCreation, id: string) => de<Choix>(d, page, id).valeurs.map((b) => b.libelle);
    expect(de<Bouton>(neuf, 'species', 'tirage').libelle).toBe(`Race au ${deDEspece(neuf)} (+1 Fortune)`);
    expect(puce(garde, 'species', 'fortune')).toEqual(['Fortune de création', '+1 Fortune']);
    expect(de<Bouton>(garde, 'career', 'relance').libelle).toBe('Deux jets de plus (1 dotation(s) du niveau 2)');
    expect(de<Choix>(garde, 'career', 'dotationsDuNiveauSuivant').libelle).toBe('Dotations du niveau 2 (2 au choix)');
    expect(puce(garde, 'career', 'dotations')).toEqual(['Dotations du niveau 2', '2 dotation(s) du niveau 2']);
    expect(libelles(chars, 'chars', 'methode')).toEqual(['Garder les jets (+6 aux Caractéristiques de carrière)', 'Réassigner les jets (+3 aux Caractéristiques de carrière)', 'Répartir 100 points']);
    expect(puce(chars, 'chars', 'bonusDeCarriere')).toEqual(['Caractéristiques de carrière', '+6 aux Caractéristiques de carrière']);
    expect(puce(garde, 'skills.race', 'langue/0')).toEqual([refLabel('skills', languesDEspece(garde).refs[0]), '+30']);
    expect(libelles(garde, 'skills.race', 'palier/0')).toEqual(['0', '+5']);
    expect(libelles(garde, 'skills.career', 'competence/carriere:competences:0')).toEqual(['0', '5', '10', '15']);
    expect(puce(chars, 'presentation', 'ohFickleFate')).toEqual(['Premiers tirages gardés', '+1 Destin']);
  });
});
