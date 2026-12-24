/**
 * Les 64 Carrières du livre de base 5e (`<id v4>-5e`), à leur cœur (`coeur: '5e'`) : sous cœur 5e, chacune remplace sa
 * jumelle LDB au choix, au tirage et au changement de carrière ; sous cœur 4e, la règle optionnelle `carrieres-crb` les
 * ajoute. Les carrières de supplément s'offrent aux deux cœurs. Leurs listes se jouent par les ids 4e. #1816 ; #4898 ;
 * #6168
 */
import { describe, expect, it } from 'vitest';
import { careers, levelsForCareer } from '.';
import { bibliothequeDe, coeurDeLEntree, composer, entreeDe, type Catalogue } from './schemas/catalogue/catalogue';
import { careersForSpecies, carrieresTirables, offreDuJet } from './schemas/catalogue/carrieresAleatoires';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { avecLeJetDeCarriere, gainDeCarriere, newDraft, validateStep, withSpecies } from '../noyau/creation/brouillon';
import { procedureDe } from '../noyau/creation/procedure';

const CRB = careers.filter((c) => c.id.endsWith('-5e'));
const niveauxDe = (career: string) =>
  levelsForCareer(career);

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

describe('le tableau du haut elfe suit le cœur de la partie (CRB 013 l.54-55)', () => {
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
  /** Le premier jet de carrière d'un Humain qui donne le Soldat. LDB 05 l.214-299 */
  const SOLDAT = 32;
  const premierJet = (sp: string, jet: number, cat: Catalogue) => avecLeJetDeCarriere(withSpecies(newDraft(7, cat), sp), jet, cat);

  it('le Soldat tiré engage soldat-5e, avec le gain du premier jet', () => {
    const d = premierJet('humains-reiklander', SOLDAT, SOUS_5E);
    const tire = premierJet('humains-reiklander', SOLDAT, SOUS_4E);
    expect([tire.careerId, d.careerId]).toEqual(['soldat', 'soldat-5e']);
    expect(gainDeCarriere(d, SOUS_5E)).toEqual(procedureDe(d).carriere.premier);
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
    expect(recrue.status).toEqual({ tier: 'bronze', standing: 5 });
    expect(recrue.characteristics).toEqual(['capacite-de-combat', 'capacite-de-tir', 'force']);
  });

  // Niveaux 2-4 : cases verte, argent et or du Schéma (CRB 018 l.41), lues dans le PDF au folio 96.
  it('Soldat — CRB 018 l.3187-3191', () => {
    expect(soldat.skills).toEqual([
      { id: 'resistance-a-l-alcool' }, { id: 'divertissement', spec: 'narration' }, { id: 'intimidation' },
      { id: 'survie-en-exterieur' }, { id: 'perception' }, { id: 'musicien', choix: ['tambour', 'flute', 'cor'] },
    ]);
    expect(soldat.talents).toEqual([{ id: 'maitrise-des-des' }, { id: 'tireur-de-precision' }, { id: 'rechargement-rapide' }, { id: 'porte-bouclier' }]);
    expect(soldat.status).toEqual({ tier: 'argent', standing: 2 });
    expect(soldat.characteristics).toEqual(['force-mentale']);
  });

  it('Sergent — CRB 018 l.3195-3199', () => {
    expect(sergent.skills).toEqual([{ id: 'guerison' }, { id: 'commandement' }, { id: 'savoir', spec: 'guerre' }, { id: 'orientation' }]);
    expect(sergent.talents).toEqual([{ id: 'vigilance' }, { id: 'combattant-en-espace-clos' }, { id: 'inebranlable' }, { id: 'seigneur-de-guerre' }]);
    expect(sergent.status).toEqual({ tier: 'argent', standing: 3 });
    expect(sergent.characteristics).toEqual(['endurance']);
  });

  it('Officier — CRB 018 l.3203-3207', () => {
    expect(officier.skills).toEqual([{ id: 'savoir', spec: 'heraldique' }, { id: 'chevaucher', spec: 'cheval' }]);
    expect(officier.talents).toEqual([{ id: 'exaltant' }, { id: 'orateur' }, { id: 'lire-ecrire' }, { id: 'coeur-vaillant' }]);
    expect(officier.status).toEqual({ tier: 'or', standing: 1 });
    expect(officier.characteristics).toEqual(['initiative']);
  });
});

describe('Schéma de progression des Carrières -5e : 3/1/1/1 nouvelles par niveau, comme la donnée 4e (CRB 018 l.41-43)', () => {
  it.each(CRB.map((c) => c.id))('%s', (id) => {
    const niveaux = niveauxDe(id);
    expect(niveaux.map((l) => l.level)).toEqual([1, 2, 3, 4]);
    expect(niveaux.map((l) => l.characteristics.length)).toEqual([3, 1, 1, 1]);
    expect(new Set(niveaux.flatMap((l) => l.characteristics)).size).toBe(6);
  });
});
