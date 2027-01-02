/**
 * Les 64 Carrières du livre de base 5e (`<id v4>-5e`), à leur cœur (`coeur: '5e'`) : sous cœur 5e, chacune remplace sa
 * jumelle LDB au choix, au tirage et au changement de carrière ; sous cœur 4e, la règle optionnelle `carrieres-crb` les
 * ajoute. Les carrières de supplément s'offrent aux deux cœurs. Leurs listes se jouent par les ids 4e. #1816 ; #4898 ;
 * #6168
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { levelsForCareer } from './schemas/catalogue/porteurs';
import { describe, expect, it } from 'vitest';
import { careers } from '.';
import { bibliothequeDe, coeurDeLEntree, composer, entreeDe, type Catalogue } from './schemas/catalogue/catalogue';
import {
  careersForSpecies,
  carrieresTirables,
  colonneDeCarrieres,
  offreDuJet,
  portionDeLaColonne,
  tableDeCarrieres,
} from './schemas/catalogue/carrieresAleatoires';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { avecLeJetDeCarriere, gainDeCarriere, newDraft, withSpecies } from '../noyau/creation/tiragesDuBrouillon';
import { validateStep } from '../noyau/creation/choixDuBrouillon';
import { procedureDe } from '../noyau/creation/procedure';

const CRB = careers.filter((c) => c.id.endsWith('-5e'));
const niveauxDe = (career: string) =>
  levelsForCareer(career, catalogueDuProcessus());

const BIBLIOTHEQUE = bibliothequeDe(catalogueDuBanc());
const CHEVAUCHEUR = { 'creation-chevaucheur-de-blaireau': true } as const;
const SOUS_5E = composer(BIBLIOTHEQUE, { regles: CHEVAUCHEUR, coeur: '5e' });
const SOUS_4E = composer(BIBLIOTHEQUE, { regles: CHEVAUCHEUR, coeur: '4e' });
const SOUS_4E_CRB = composer(BIBLIOTHEQUE, { regles: { ...CHEVAUCHEUR, 'carrieres-crb': true }, coeur: '4e' });

const espece = (id: string, cat: Catalogue) => entreeDe('species', id, cat)!;
const offre = (sp: string, tiree: string, cat: Catalogue) => offreDuJet(espece(sp, cat), { id: tiree }, cat);
const editionDe = (career: string, cat: Catalogue) => coeurDeLEntree(entreeDe('careers', career, cat)!, cat);
const auChoix = (sp: string, cat: Catalogue) => careersForSpecies(espece(sp, cat), false, cat).map((c) => c.id);

describe('chaque Carrière du CRB tient son cœur 5e et se prend à la place de sa jumelle LDB', () => {
  it.each(CRB.map((c) => c.id))('%s', (id) => {
    const c = CRB.find((x) => x.id === id)!;
    expect(editionDe(id, SOUS_5E)).toBe('5e');
    expect(c.aLaPlaceDe?.id).toBe(id.slice(0, -'-5e'.length));
    expect(editionDe(c.aLaPlaceDe!.id, SOUS_5E)).toBe('4e');
  });
});

describe('sous cœur 5e, le tirage offre la Carrière du CRB à la place de sa jumelle (CRB 013 l.9-13)', () => {
  it('le Soldat tiré offre soldat-5e, puis les substitutions de supplément', () => {
    expect(offre('humains-reiklander', 'soldat', SOUS_5E)).toEqual(['soldat-5e']);
    expect(offre('humains-tileens', 'soldat', SOUS_5E)).toEqual(['soldat-5e', 'piquier']);
    expect(offre('halflings', 'soldat', SOUS_5E)).toEqual(['soldat-5e', 'chevaucheur-de-blaireau']);
  });

  it('une substitution LDB devient sa jumelle du CRB ; une carrière de supplément tirée reste offerte', () => {
    expect(offre('humains-tileens', 'flagellant', SOUS_5E)).toEqual(['flagellant-5e', 'nonne-5e', 'pretre-5e']);
    expect(offre('humains-reiklander', 'frere-loup', SOUS_5E)).toEqual(['frere-loup', 'flagellant-5e']);
  });

  it('la Classe borne l’espèce : le Tueur du CRB aux seuls Nains (CRB 018 l.3027)', () => {
    expect(carrieresTirables(espece('nains', SOUS_5E), false, SOUS_5E).map((c) => c.id)).toContain('tueur-5e');
    expect(carrieresTirables(espece('humains-reiklander', SOUS_5E), false, SOUS_5E).map((c) => c.id)).not.toContain('tueur-5e');
    expect(auChoix('humains-reiklander', SOUS_5E)).not.toContain('tueur-5e');
  });
});

/** La carrière que la colonne désigne au jet, sous l'édition de `cat`. */
const auJet = (colonne: string, jet: number, cat: Catalogue, avecPortion = false) =>
  tableDeCarrieres(colonne, avecPortion, cat).entries.filter((r) => r.min <= jet && jet <= r.max).map((r) => r.id);

describe('le Tableau des Carrières suit le cœur de la partie (LDB 05 l.214-299 ; CRB 013 l.21-100)', () => {
  it.each([
    ['haut-elfe', 51, 'mystique', 'erudit'],
    ['haut-elfe', 52, 'eclaireur', 'erudit'],
    ['haut-elfe', 56, 'eclaireur', 'juriste'],
    ['haut-elfe', 93, 'garde', 'eclaireur'],
    ['haut-elfe', 98, 'spadassin', 'eclaireur'],
    ['humain', 1, 'apothicaire', 'agitateur'],
    ['humain', 32, 'noble', 'soldat'],
    ['humain', 100, 'pretre-guerrier', 'villageois'],
    ['nain', 4, 'ingenieur', 'artisan'],
    ['nain', 97, 'tueur', 'mineur'],
    ['halfling', 82, 'debardeur', 'hors-la-loi'],
    ['halfling', 98, 'soldat', 'villageois'],
    ['elfe-sylvain', 57, 'mystique', 'sorcier'],
    ['elfe-sylvain', 79, 'naufrageur', 'eclaireur'],
  ])('%s, jet %i : %s sous cœur 5e, %s sous cœur 4e', (colonne, jet, crb, ldb) => {
    expect([auJet(colonne, jet, SOUS_5E), auJet(colonne, jet, SOUS_4E)]).toEqual([[crb], [ldb]]);
  });

  // MDG 39 l.9 ; CRB 013 l.77-84
  it.each([
    ['humain', 61, 74], ['nain', 68, 78], ['halfling', 69, 82], ['haut-elfe', 64, 80], ['elfe-sylvain', 79, 79],
  ])('sous cœur 5e, les Côtiers prennent la place exacte des Riverains : %s, %i-%i', (colonne, min, max) => {
    const classe = (id: string) => entreeDe('careers', id, SOUS_5E)!.class.id;
    const faces = Array.from({ length: 100 }, (_, i) => i + 1);
    const base = faces.map((jet) => auJet(colonne, jet, SOUS_5E));
    const avec = faces.map((jet) => auJet(colonne, jet, SOUS_5E, true));
    expect(avec.every((ids) => ids.length === 1)).toBe(true);
    expect(faces.filter((jet) => classe(avec[jet - 1][0]) === 'cotiers')).toEqual(faces.filter((jet) => min <= jet && jet <= max));
    expect(avec.filter(([id]) => classe(id) === 'riverains')).toEqual([]);
    expect(faces.filter((jet) => jet < min || jet > max).every((jet) => avec[jet - 1][0] === base[jet - 1][0])).toBe(true);
    const effectifs = (cat: Catalogue) => portionDeLaColonne(colonne, cat)!.entries.map((r) => [r.id, r.max - r.min]);
    expect(effectifs(SOUS_5E)).toEqual(effectifs(SOUS_4E));
    expect(colonneDeCarrieres(colonne, SOUS_5E).source?.book).toBe('core-rulebook-5e');
  });

  const tirees = (cat: Catalogue) => carrieresTirables(espece('hauts-elfes', cat), false, cat).map((c) => c.id);
  it('sous cœur 5e, le Mystique se tire et se choisit ; sous cœur 4e, non', () => {
    expect(tirees(SOUS_5E)).toEqual(expect.arrayContaining(['mystique-5e', 'eclaireur-5e', 'herboriste-5e']));
    expect(auChoix('hauts-elfes', SOUS_5E)).toContain('mystique-5e');
    expect(tirees(SOUS_4E)).not.toContain('mystique');
    expect(auChoix('hauts-elfes', SOUS_4E)).not.toContain('mystique');
  });
});

describe('le choix suit le cœur de la partie', () => {
  it('sous cœur 5e, aucune carrière du LDB ; la Carrière du CRB et celles de supplément au choix', () => {
    const choix = auChoix('humains-reiklander', SOUS_5E);
    expect(choix.filter((id) => editionDe(id, SOUS_5E) === '4e')).toEqual([]);
    expect(choix).toContain('soldat-5e');
    expect(careersForSpecies(undefined, true, SOUS_5E).filter((c) => coeurDeLEntree(c, SOUS_5E) === '4e')).toEqual([]);
  });

  it('sous cœur 4e sans la règle, aucune Carrière du CRB, même hors restrictions', () => {
    expect(auChoix('humains-reiklander', SOUS_4E).filter((id) => editionDe(id, SOUS_4E) === '5e')).toEqual([]);
    expect(careersForSpecies(undefined, true, SOUS_4E).filter((c) => coeurDeLEntree(c, SOUS_4E) === '5e')).toEqual([]);
    expect(offre('humains-reiklander', 'soldat', SOUS_4E)).toEqual(['soldat']);
  });

  it('sous cœur 4e, la règle `carrieres-crb` ajoute la Carrière du CRB à sa jumelle', () => {
    expect(offre('humains-reiklander', 'soldat', SOUS_4E_CRB)).toEqual(['soldat', 'soldat-5e']);
    expect(auChoix('humains-reiklander', SOUS_4E_CRB)).toEqual(expect.arrayContaining(['soldat', 'soldat-5e']));
  });

  it('une carrière de supplément s’offre aux deux cœurs', () => {
    for (const cat of [SOUS_4E, SOUS_5E]) expect(auChoix('humains-tileens', cat)).toContain('piquier');
  });
});

describe('à la création sous cœur 5e, le jet de carrière engage la Carrière offerte (CRB 013 l.9-13 ; #4968)', () => {
  /** Le premier jet de carrière d'un Humain qui donne le Soldat, par cœur. LDB 05 l.237 ; CRB 013 l.98 */
  const SOLDAT = { '4e': 32, '5e': 96 };
  const premierJet = (sp: string, jet: number, cat: Catalogue) => avecLeJetDeCarriere(withSpecies(newDraft(7, cat), sp), jet, cat);

  it('le Soldat tiré engage soldat-5e, avec le gain du premier jet', () => {
    const d = premierJet('humains-reiklander', SOLDAT['5e'], SOUS_5E);
    const tire = premierJet('humains-reiklander', SOLDAT['4e'], SOUS_4E);
    expect([tire.careerId, d.careerId]).toEqual(['soldat', 'soldat-5e']);
    expect(gainDeCarriere(d, SOUS_5E)).toEqual(procedureDe(d, SOUS_5E).carriere.premier);
  });

  it('une espèce des peuples du bestiaire valide son premier jet', () => {
    const cat = composer(BIBLIOTHEQUE, { regles: { 'creation-peuples-du-bestiaire': true }, coeur: '5e' });
    const d = premierJet('gobelins', 1, cat);
    expect(auChoix('gobelins', cat)).toContain(d.careerId);
    expect(validateStep(d, 'career', cat)).toBeNull();
  });
});

describe('soldat-5e : les listes de CRB 018 l.3179-3209, en ids 4e', () => {
  const [recrue, soldat, sergent, officier] = niveauxDe('soldat-5e');

  it('Recrue — CRB 018 l.3179-3183 ; Schéma CRB 018 l.3173-3175', () => {
    expect(recrue.skills).toEqual([
      { id: 'athletisme' }, { id: 'escalade' }, { id: 'calme' }, { id: 'esquive' }, { id: 'resistance' }, { id: 'pari' },
      { id: 'langue', spec: 'bataille' }, { id: 'corps-a-corps', choix: true }, { id: 'corps-a-corps', spec: 'base' },
      { id: 'projectiles', choix: true },
    ]);
    expect(recrue.talents).toEqual([{ id: 'coude-a-coude' }, { id: 'savoir-vivre', spec: 'soldats' }, { id: 'infatigable' }, { id: 'guerrier-ne' }]);
    expect(recrue.statut).toEqual({ tier: 'bronze', standing: 5 });
    expect(recrue.characteristics).toEqual(['capacite-de-combat', 'capacite-de-tir', 'force']);
  });

  // Niveaux 2-4 : cases verte, argent et or du Schéma (CRB 018 l.41), lues dans le PDF au folio 96.
  it('Soldat — CRB 018 l.3187-3191', () => {
    expect(soldat.skills).toEqual([
      { id: 'resistance-a-l-alcool' }, { id: 'divertissement', spec: 'narration' }, { id: 'intimidation' },
      { id: 'survie-en-exterieur' }, { id: 'perception' }, { id: 'musicien', choix: ['tambour', 'flute', 'cor'] },
    ]);
    expect(soldat.talents).toEqual([{ id: 'maitrise-des-des' }, { id: 'tireur-de-precision' }, { id: 'rechargement-rapide' }, { id: 'porte-bouclier' }]);
    expect(soldat.statut).toEqual({ tier: 'argent', standing: 2 });
    expect(soldat.characteristics).toEqual(['force-mentale']);
  });

  it('Sergent — CRB 018 l.3195-3199', () => {
    expect(sergent.skills).toEqual([{ id: 'guerison' }, { id: 'commandement' }, { id: 'savoir', spec: 'guerre' }, { id: 'orientation' }]);
    expect(sergent.talents).toEqual([{ id: 'vigilance' }, { id: 'combattant-en-espace-clos' }, { id: 'inebranlable' }, { id: 'seigneur-de-guerre' }]);
    expect(sergent.statut).toEqual({ tier: 'argent', standing: 3 });
    expect(sergent.characteristics).toEqual(['endurance']);
  });

  it('Officier — CRB 018 l.3203-3207', () => {
    expect(officier.skills).toEqual([{ id: 'savoir', spec: 'heraldique' }, { id: 'chevaucher', spec: 'cheval' }]);
    expect(officier.talents).toEqual([{ id: 'exaltant' }, { id: 'orateur' }, { id: 'lire-ecrire' }, { id: 'coeur-vaillant' }]);
    expect(officier.statut).toEqual({ tier: 'or', standing: 1 });
    expect(officier.characteristics).toEqual(['initiative']);
  });
});

describe('Schéma de progression des Carrières -5e : 3/1/1/1 nouvelles par niveau, comme la donnée 4e (CRB 018 l.41-43)', () => {
  it.each(CRB.map((c) => c.id))('%s', (id) => {
    const niveaux = niveauxDe(id);
    expect(niveaux.map((l) => l.niveau)).toEqual([1, 2, 3, 4]);
    expect(niveaux.map((l) => l.characteristics.length)).toEqual([3, 1, 1, 1]);
    expect(new Set(niveaux.flatMap((l) => l.characteristics)).size).toBe(6);
  });
});
