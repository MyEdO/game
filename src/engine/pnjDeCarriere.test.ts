/**
 * PNJ de carrière (#773) : EDO 79 l.13-17, arbitrages R1-R4 du 2026-11-08. Un profil de 30 partout, porté à son
 * parcours sur les carrières réelles du Livre de base.
 */
import { describe, it, expect } from 'vitest';
import {
  argentDuPnj,
  carriereActuelle,
  designationsDeCarriere,
  parcoursRetouche,
  porterAuParcours,
  refusDuParcours,
  talentsDuParcours,
  type ParcoursDeCarriere,
} from './pnjDeCarriere';
import { combattantDeTest } from './combattantDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { actorStatus } from './social';
import { adresseDeCreation } from './adresseDeCreation';
import { fabricationAtouts, groupeDeLArme } from '../data/schemas/catalogue/objets';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { catalogueAvecDotations, CARRIERE_FIXTURE, DOTATIONS_FIXTURE } from '../data/schemas/catalogue/dotationsDeTest.testkit';
import { dotationsDuPnj, emplacementsDeDotation, porteurDeLEspece, porteurDuProfil, valeursDeLEmplacement } from './trappingChoices';
import { craftAtoutCount } from './qualities/craftEconomy';
import { availableChars, competenceDuTalent, refKey, skillSlots, talentSlots } from './careerSlots';
import { isCareerLevelComplete } from './advancement';
import { augmenterLaCompetence } from './character';
import { idsDeTest } from './idsDeTest.testkit';
import type { Combatant } from './types';
import { bourseOf, bourseInstanceOf, setBourseBrass } from './bourse';
import { toBrass } from './money';
import { itemFromTrappingById } from './items/gabarit';
import { unitesDeLObjet } from './items/inventaire';
import { wornArmourPoints } from './items/armure';
import { sourceDeLaGraine } from '../noyau/rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const findCreatureById = (id: string) => entreeDe('creatures', id, cat);
const findSiegeEngineById = (id: string | undefined) => entreeDe('siegeEngines', id, cat);
const findSpeciesById = (id: string) => entreeDe('species', id, cat);
const findTrappingById = (id: string) => entreeDe('trappings', id, cat);

const porte = (p: ParcoursDeCarriere, id = 'pnj', sous = cat): Combatant => {
  const c = combattantDeTest({ id });
  porterAuParcours(c, p, sourceDeLaGraine, sous);
  return c;
};
const avances = (c: Combatant, id: string, spec?: string) => c.skills.find((s) => s.id === id && s.spec === spec)?.advances;
const talentsDuNiveau = (carriere: string, niveau: number) => levelsForCareer(carriere, cat).find((l) => l.niveau === niveau)!.talents.flatMap((t) => ('id' in t ? [t.id] : []));

describe('porterAuParcours — +5 par Niveau atteint à ce qui est disponible (EDO 79 l.15, R1)', () => {
  const doktor = porte({ carrieres: { medecin: 3 } });
  it('une Caractéristique apparue au Niveau k reçoit 5 × (N − k + 1)', () => {
    expect(doktor.characteristics).toMatchObject({
      dexterite: 45, intelligence: 45, 'force-mentale': 45, // Niveau 1
      sociabilite: 40, // Niveau 2
      initiative: 35, // Niveau 3
      'capacite-de-combat': 30, agilite: 30,
    });
  });
  it('une Compétence apparue au Niveau k reçoit 5 × (N − k + 1) Augmentations', () => {
    expect([avances(doktor, 'calme'), avances(doktor, 'charme'), avances(doktor, 'commandement'), avances(doktor, 'savoir', 'anatomie')]).toEqual([15, 10, 5, 10]);
  });
  it('les Blessures suivent le profil porté : BF 3 + 2 × BE 3 + BFM 4', () => {
    expect(doktor.wounds).toMatchObject({ max: 13, current: 13 });
  });
});

describe('plusieurs carrières : la somme sur tous les Niveaux traversés (R2)', () => {
  it('Force Mentale du Soldat 1 et du Médecin 1 à 3 : +5 + 15', () => {
    const c = porte({ carrieres: { soldat: 1, medecin: 3 } });
    expect(c.characteristics['force-mentale']).toBe(50);
    expect(avances(c, 'calme')).toBe(5 + 15);
  });
  it('la dernière carrière est l’actuelle : carrière, Niveau et carrières portées', () => {
    const c = porte({ carrieres: { soldat: 1, medecin: 3 } });
    expect([c.career, c.careerLevel, c.careerHistory]).toEqual(['medecin', 3, { soldat: 1, medecin: 3 }]);
    expect(carriereActuelle({ carrieres: { soldat: 1, medecin: 3 } })).toEqual({ id: 'medecin', niveau: 3 });
  });
});

describe('au moins un Talent par Niveau atteint (EDO 79 l.15)', () => {
  it('le Talent choisi compte pour son Niveau ; chaque autre Niveau en tire un des siens', () => {
    const c = porte({ carrieres: { medecin: 3 }, talentsDeCarriere: { medecin: [{ id: 'chirurgie' }] } });
    const ids = c.talents.map((t) => t.talentId);
    expect(ids).toHaveLength(3);
    expect(ids).toContain('chirurgie');
    expect(ids.filter((id) => talentsDuNiveau('medecin', 1).includes(id))).toHaveLength(1);
    expect(ids.filter((id) => talentsDuNiveau('medecin', 3).includes(id))).toHaveLength(1);
  });
  it('un lanceur tire d’abord le Talent qui le fait lanceur : Magie mineure, puis Magie des Arcanes ; Béni, puis Invocation (MyEdO/game#7945)', () => {
    const tires = (carriere: string) => new Set(Array.from({ length: 12 }, (_, i) => porte({ carrieres: { [carriere]: 2 } }, `pnj-${i}`).talents.map((t) => t.talentId).join(' ')));
    expect([tires('sorcier'), tires('pretre')]).toEqual([new Set(['magie-mineure magie-des-arcanes']), new Set(['beni invocation'])]);
  });
  it('le tirage suit la graine : le même porteur tire les mêmes Talents', () => {
    expect(porte({ carrieres: { medecin: 3 } }, 'a').talents).toEqual(porte({ carrieres: { medecin: 3 } }, 'a').talents);
  });
});

describe('ce qu’un Talent ajoute aux carrières est de carrière dès le Niveau où il est pris (LDB 10 l.70, l.465, l.741, l.887 ; arbitrage du 2026-11-08, #773)', () => {
  const voyageur = (carrieres: ParcoursDeCarriere['carrieres']) => porte({ carrieres, talentsDeCarriere: { flagellant: [{ id: 'voyageur-aguerri' }] } });
  const regions = (entreeDe('skills', 'savoir', cat)?.specs?.find((x) => x.id === 'region')?.cas ?? []).filter((id) => id !== 'empire');
  /** Les Augmentations du Savoir de région que son Talent a donné à `c`, hors du Savoir (Empire) du Flagellant. */
  const region = (c: Parameters<typeof avances>[0]) => regions.map((spec) => avances(c, 'savoir', spec)).find((n) => n !== undefined);
  it('Voyageur aguerri pris au Niveau 3 du Flagellant : le Savoir d’une région reçoit +5 aux Niveaux 3 et 4, puis à chaque Niveau des carrières suivantes', () => {
    expect(region(voyageur({ flagellant: 3 }))).toBe(5);
    expect(region(voyageur({ flagellant: 4 }))).toBe(10);
    expect(region(voyageur({ flagellant: 4, soldat: 2 }))).toBe(20);
    expect(region(porte({ carrieres: { flagellant: 2, soldat: 2 } }))).toBeUndefined();
  });
  it('un Talent tenu avant le parcours ajoute dès le Niveau 1 ; une Compétence « au choix » ajoutée reçoit une spécialisation', () => {
    const tenu = (talentId: string) => {
      const c = combattantDeTest({ id: 'pnj', talents: [{ talentId, times: 1 }] });
      porterAuParcours(c, { carrieres: { medecin: 2 } }, sourceDeLaGraine, cat);
      return c;
    };
    expect(region(tenu('voyageur-aguerri'))).toBe(10);
    expect(tenu('artiste').skills.filter((s) => s.id === 'art').map((s) => [typeof s.spec, s.advances])).toEqual([['string', 10]]);
  });
  const flagellant: ParcoursDeCarriere = { carrieres: { flagellant: 2, soldat: 2 }, talentsDeCarriere: { flagellant: [{ id: 'lire-ecrire' }, { id: 'flagellant' }], soldat: [{ id: 'frenesie' }] } };
  it('Frénésie, ajoutée par Flagellant, est un Talent offert des Niveaux suivants : l’auteur la choisit au Soldat', () => {
    expect(refusDuParcours(flagellant, { size: 'moyenne' }, cat)).toBeUndefined();
    expect(talentsDuParcours(flagellant, cat).niveaux.soldat.map((n) => n.offerts.includes('frenesie'))).toEqual([true, true]);
    expect(refusDuParcours({ carrieres: { soldat: 2 }, talentsDeCarriere: { soldat: [{ id: 'frenesie' }] } }, { size: 'moyenne' }, cat)).toEqual({ motif: 'parcoursTalentNonOffert', ref: 'frenesie', carriere: 'soldat' });
    expect(parcoursRetouche({ ...flagellant, talentsDeCarriere: { soldat: [{ id: 'frenesie' }] } }, { size: 'moyenne' }, cat).talentsDeCarriere).toBeUndefined();
    expect(porte(flagellant).talents.map((t) => t.talentId)).toContain('frenesie');
  });
  it('sans choix de l’auteur, Frénésie compte parmi les Talents tirés aux Niveaux du Soldat qui suivent Flagellant', () => {
    const tirent = (talents: ParcoursDeCarriere['talentsDeCarriere']) => Array.from({ length: 30 }, (_, i) => porte({ carrieres: { flagellant: 2, soldat: 2 }, talentsDeCarriere: talents }, `pnj-${i}`))
      .filter((c) => c.talents.some((t) => t.talentId === 'frenesie')).length;
    expect(tirent({ flagellant: [{ id: 'lire-ecrire' }, { id: 'flagellant' }] })).toBeGreaterThan(0);
    expect(tirent({ flagellant: [{ id: 'lire-ecrire' }, { id: 'endurci' }] })).toBe(0);
  });
});

describe('Compétences « Au choix » : désignées par l’auteur, sinon tirées', () => {
  it('la Compétence désignée prend l’emplacement, l’emplacement libre reçoit une spécialisation', () => {
    const c = porte({ carrieres: { erudit: 1 }, competencesDeCarriere: { erudit: [{ id: 'savoir', spec: 'histoire' }] } });
    expect(avances(c, 'savoir', 'histoire')).toBe(5);
    const autre = porte({ carrieres: { erudit: 1 } });
    expect(autre.skills.filter((s) => s.id === 'savoir').map((s) => s.spec)).toEqual([expect.any(String)]);
  });
});

describe('une Compétence incompatible avec une déjà tenue ne se pose pas (VDM 19 l.59)', () => {
  const dons = (c: Combatant) => [avances(c, 'psychometrie'), avances(c, 'augure')];
  it('la première carrière du parcours garde la sienne', () => {
    expect(dons(porte({ carrieres: { devin: 1, astromancien: 1 } }))).toEqual([5, undefined]);
    expect(dons(porte({ carrieres: { astromancien: 1, devin: 1 } }))).toEqual([undefined, 5]);
  });
  it('le dé d’un emplacement à choix ne la tire pas : l’autre branche tombe', () => {
    const livre = livreDe(cat);
    const sous = catalogueDeTest({
      ...livre,
      'careerLevels.json': collectionDuCatalogue('careerLevels', cat).map((l) => (l.carriere?.id === 'astromancien' && l.niveau === 1
        ? { ...l, skills: l.skills.map((s) => ('id' in s && s.id === 'augure' ? { pick: 1, of: [s, { id: 'natation' }] } : s)) } : l)),
    });
    const tirages = (carrieres: ParcoursDeCarriere['carrieres']) => new Set(Array.from({ length: 20 }, (_, i) => {
      const c = porte({ carrieres }, `pnj-${i}`, sous);
      return `${avances(c, 'augure') ?? 0}/${avances(c, 'natation') ?? 0}`;
    }));
    expect([...tirages({ astromancien: 1 })].sort()).toEqual(['0/5', '5/0']);
    expect([...tirages({ devin: 1, astromancien: 1 })]).toEqual(['0/5']);
  });
});

describe('designationsDeCarriere — une Compétence d’une entrée sans choix ne prend aucun emplacement « (Au choix) » (LDB 07 l.124)', () => {
  const levels = levelsForCareer('conseiller', cat);
  it('Conseiller Niveau 3 : Savoir (Politique), imprimé au Niveau 1, laisse le joker Savoir à Savoir (Théologie)', () => {
    expect(designationsDeCarriere(levelsForCareer('conseiller', cat), 3, [{ id: 'savoir', spec: 'politique' }, { id: 'savoir', spec: 'theologie' }], cat))
      .toEqual({ designations: { '3:skill:3:savoir*': 'savoir|theologie' }, refusees: [] });
  });
  it('Conseiller Niveau 3 : six Compétences imprimées ne complètent pas le Niveau, huit le complètent', () => {
    const complet = (cles: string[]) => {
      const refs = cles.map((k) => { const [id, spec] = k.split('|'); return spec ? { id, spec } : { id }; });
      const { designations } = designationsDeCarriere(levelsForCareer('conseiller', cat), 3, refs, cat);
      const hero = combattantDeTest({ charAdvances: tableTotale(availableChars(levels, 3), () => 15), talents: [{ talentId: 'ergoteur', times: 1 }] });
      for (const r of refs) augmenterLaCompetence(hero.skills, r, 15, cat);
      return isCareerLevelComplete(hero, 3, { skillSlots: skillSlots(levels, 3, cat), talentSlots: talentSlots(levels, 3, cat), careerChars: availableChars(levels, 3), designations }, cat);
    };
    const six = ['langue|classique', 'marchandage', 'perception', 'ragot', 'resistance', 'savoir|politique'];
    expect(complet(six)).toBe(false);
    expect(complet([...six, 'calme', 'charme'])).toBe(true);
  });
});

describe('dotations de la carrière actuelle et de ses Niveaux inférieurs, sans celles de la Classe (R3, R4)', () => {
  it('le Doktor porte les dotations des Niveaux 1 à 3 du Médecin, aucune des Lettrés', () => {
    const ids = porte({ carrieres: { medecin: 3 } }).items!.map((i) => i.trappingId);
    expect(ids).toEqual(expect.arrayContaining(['bandages', 'potion-de-guerison', 'livre-medecine', 'licence-guilde-des-medecins', 'outils-professionnels-medecin', 'atelier']));
    expect(ids).not.toContain('bourse');
  });
  it('le Chevalier 3 garde au sac, non portée, la barde de sa dotation : l’armure qu’il porte est celle du Chevalier 2 (#4135)', () => {
    const chevalier = porte({ carrieres: { chevalier: 3 } });
    expect(chevalier.items!.filter((i) => i.trappingId === 'barde').map((i) => i.equipped)).toEqual([false]);
    expect(wornArmourPoints(chevalier.items!, undefined, cat)).toEqual(wornArmourPoints(porte({ carrieres: { chevalier: 2 } }).items!, undefined, cat));
  });
  it('la carrière d’avant ne dote pas', () => {
    expect(porte({ carrieres: { soldat: 2, medecin: 1 } }).items!.map((i) => i.trappingId)).toEqual(['bandages', 'potion-de-guerison']);
  });
  it('la branche choisie par l’auteur dote ; sans choix, une branche est tirée', () => {
    const plume = porte({ carrieres: { artiste: 1 }, dotationsDeCarriere: { [adresseDeCreation.dotation([0])]: 2 } });
    expect(plume.items!.map((i) => i.trappingId)).toEqual(['plume-d-oie']);
    expect(porte({ carrieres: { artiste: 1 } }).items!.map((i) => i.trappingId)).toEqual([expect.stringMatching(/^(pinceau|ciseau|plume-d-oie)$/)]);
  });
  it('le Maître artilleur ne porte au sac aucune pièce d’artillerie, quelle qu’elle soit (AA 10 l.234 ; #4143)', () => {
    const piece = emplacementsDeDotation(dotationsDuPnj('artilleur', 4, cat), cat).find((e) => e.sorte === 'branches' && e.ref.of.every((b) => 'type' in b && b.type === 'engin'))!;
    for (const j of valeursDeLEmplacement(piece, { size: 'moyenne' }, cat)) {
      const artilleur = porte({ carrieres: { artilleur: 4 }, dotationsDeCarriere: { [piece.adresse]: j } });
      expect(artilleur.items!.filter((i) => findSiegeEngineById(i.trappingId) !== undefined), `choix ${j}`).toEqual([]);
    }
  });
  it('le Statut est celui du Niveau atteint de la carrière actuelle : le Doktor de l’exemple est Argent 5 (EDO 79 l.23)', () => {
    expect(actorStatus(porte({ carrieres: { medecin: 3 } }), cat)).toEqual({ tier: 'argent', standing: 5 });
  });
});

describe('armes au choix du PNJ : joker d’un Groupe d’armes, joker à Atout (fixture)', () => {
  const dot = adresseDeCreation.dotation;
  const sous = catalogueAvecDotations(cat, CARRIERE_FIXTURE, DOTATIONS_FIXTURE);
  it('sans choix, le joker de Groupe tire une arme de son Groupe, le joker à Atout son arme et un Atout de Fabrication', () => {
    const items = porte({ carrieres: { artiste: 1 }, dotationsDeCarriere: { [dot([0])]: 'fouet', [dot([2])]: 0, [dot([2, 0])]: 0, [dot([4])]: 0, [dot([6])]: 'rapiere' } }, undefined, sous).items!;
    expect(items.filter((i) => groupeDeLArme(findTrappingById(i.trappingId!)!, sous) === 'deux-mains')).toHaveLength(1);
    expect(items.find((i) => i.trappingId === 'rapiere')!.qualities.filter((q) => fabricationAtouts(sous).some((a) => a === q.id))).toHaveLength(1);
  });
  it('refuse une arme hors du Groupe du joker, admet une arme du Groupe et un Atout de Fabrication', () => {
    expect(refusDuParcours({ carrieres: { artiste: 1 }, dotationsDeCarriere: { [dot([5])]: 'rapiere' } }, { size: 'moyenne' }, sous)).toEqual({ motif: 'parcoursDotationHorsValeurs', valeur: 'rapiere', adresse: dot([5]) });
    expect(refusDuParcours({ carrieres: { artiste: 1 }, dotationsDeCarriere: { [dot([5])]: 'grande-hache', [dot([6])]: 'rapiere', [dot([6, 0])]: 'solide' } }, { size: 'moyenne' }, sous)).toBeUndefined();
  });
});

describe('Atouts au choix d’une dotation de Haute Qualité : le Noble 4 (LDB 08 l.1007, arbitrage #4053)', () => {
  const habits = () => emplacementsDeDotation(dotationsDuPnj('noble', 4, cat), cat).find((e) => e.sorte === 'atout' && 'id' in e.ref && e.ref.id === 'costume-de-cour' && e.ref.qualityChoice === 'haute')!;
  const habitsDeHauteQualite = (c: Combatant) => c.items!.filter((i) => i.trappingId === 'costume-de-cour' && craftAtoutCount(i, cat) === 2);
  const quantite = (c: Combatant) => habitsDeHauteQualite(c).reduce((n, i) => n + unitesDeLObjet(i), 0);
  it('les quatre Habits de cour portent les deux Atouts choisis par l’auteur', () => {
    const noble = porte({ carrieres: { noble: 4 }, dotationsDeCarriere: { [habits().adresse]: 'leger+solide' } });
    expect(quantite(noble)).toBe(4);
    for (const i of habitsDeHauteQualite(noble)) expect(i.qualities).toEqual([{ id: 'leger' }, { id: 'solide', value: 1 }]);
  });
  it('sans choix, les quatre Habits de cour portent une des combinaisons offertes, tirée à graine fixe', () => {
    const noble = porte({ carrieres: { noble: 4 } });
    expect(quantite(noble)).toBe(4);
    const offertes = valeursDeLEmplacement(habits(), { size: 'moyenne' }, cat);
    for (const i of habitsDeHauteQualite(noble)) expect(offertes).toContain(i.qualities.flatMap((q) => Array.from({ length: q.value ?? 1 }, () => q.id)).sort().join('+'));
  });
});

describe('refusDuParcours et parcoursRetouche', () => {
  it('refuse un Niveau absent, un Talent qu’aucun Niveau atteint n’offre, une Compétence sans emplacement, une dotation hors emplacement', () => {
    expect(refusDuParcours({ carrieres: { medecin: 3 } }, { size: 'moyenne' }, cat)).toBeUndefined();
    expect(refusDuParcours({ carrieres: { medecin: 5 } }, { size: 'moyenne' }, cat)).toEqual({ motif: 'parcoursNiveauInconnu', carriere: 'medecin', niveau: 5 });
    expect(refusDuParcours({ carrieres: { medecin: 1 }, talentsDeCarriere: { medecin: [{ id: 'chirurgie' }] } }, { size: 'moyenne' }, cat)).toEqual({ motif: 'parcoursTalentNonOffert', ref: 'chirurgie', carriere: 'medecin' });
    expect(refusDuParcours({ carrieres: { medecin: 1 }, competencesDeCarriere: { medecin: [{ id: 'savoir', spec: 'histoire' }] } }, { size: 'moyenne' }, cat)).toEqual({ motif: 'parcoursCompetenceSansEmplacement', competence: refKey('savoir', 'histoire'), carriere: 'medecin' });
    expect(refusDuParcours({ carrieres: { artiste: 1 }, dotationsDeCarriere: { [adresseDeCreation.dotation([0])]: 3 } }, { size: 'moyenne' }, cat)).toEqual({ motif: 'parcoursDotationHorsValeurs', valeur: 3, adresse: adresseDeCreation.dotation([0]) });
    expect(refusDuParcours({ carrieres: { medecin: 1 }, dotationsDeCarriere: { [adresseDeCreation.dotation([0])]: 0 } }, { size: 'moyenne' }, cat)).toEqual({ motif: 'parcoursDotationSansEmplacement', adresse: adresseDeCreation.dotation([0]), carriere: 'medecin', niveau: 1 });
  });
  it('refuse au joker nu du Soldat un canon ratling pour un humain, l’admet pour un skaven (arbitrage #4110, 2026-11-16)', () => {
    const joker = emplacementsDeDotation(dotationsDuPnj('soldat', 2, cat), cat).find((e) => e.sorte === 'joker' && e.ref.groupe === undefined)!;
    const p: ParcoursDeCarriere = { carrieres: { soldat: 2 }, dotationsDeCarriere: { [joker.adresse]: 'canon-ratling' } };
    expect(refusDuParcours(p, porteurDeLEspece(findSpeciesById('humains-reiklander')!, cat), cat)).toEqual({ motif: 'parcoursDotationHorsValeurs', valeur: 'canon-ratling', adresse: joker.adresse });
    expect(refusDuParcours(p, porteurDuProfil(findCreatureById('skaven')!, cat), cat)).toBeUndefined();
  });
  it('retouché, le parcours perd ce que ses Niveaux n’offrent plus', () => {
    const p: ParcoursDeCarriere = { carrieres: { medecin: 1 }, talentsDeCarriere: { medecin: [{ id: 'chirurgie' }, { id: 'lire-ecrire' }], soldat: [{ id: 'guerrier-ne' }] } };
    expect(parcoursRetouche(p, { size: 'moyenne' }, cat)).toEqual({ carrieres: { medecin: 1 }, talentsDeCarriere: { medecin: [{ id: 'lire-ecrire' }] }, competencesDeCarriere: undefined, dotationsDeCarriere: undefined });
  });
});

describe('argentDuPnj — l’argent du PNJ qui n’en porte pas, dans sa Bourse (EDO 79 l.36-40)', () => {
  const tire = (id: string) => {
    const c = porte({ carrieres: { medecin: 3 } }, id);
    argentDuPnj(c, sourceDeLaGraine, cat);
    return bourseInstanceOf(c);
  };
  it('le Doktor (Argent 5) porte 5d10 pistoles d’argent, sans Test (EDO 79 l.40), à la graine de son id', () => {
    const pistoles = ['langstrasse', 'a', 'b', 'c', 'd', 'e'].map((id) => toBrass(tire(id)!.money!) / 12);
    expect(pistoles.every((p) => Number.isInteger(p) && p >= 5 && p <= 50), pistoles.join(', ')).toBe(true);
    expect(tire('langstrasse')).toEqual(tire('langstrasse'));
  });
  it('le PNJ qui porte déjà de l’argent ne tire rien', () => {
    const c = porte({ carrieres: { medecin: 3 } }, 'langstrasse');
    setBourseBrass(c, 7, () => 'langstrasse-bourse', cat);
    argentDuPnj(c, sourceDeLaGraine, cat);
    expect([toBrass(bourseOf(c)), c.items!.filter((i) => i.trappingId === 'bourse').length]).toEqual([7, 1]);
  });
});

describe('porterAuParcours — l’argent et les mentions imprimés aux Niveaux atteints (EDO 79 l.15, l.38)', () => {
  it('le Marchand de Niveau 2 porte les 3d10 pistoles du Niveau 1 et les 20 couronnes du Niveau 2, sans revenu de Statut', () => {
    for (const id of ['a', 'b', 'c']) {
      const c = porte({ carrieres: { marchand: 2 } }, id);
      const avant = toBrass(bourseOf(c));
      argentDuPnj(c, sourceDeLaGraine, cat);
      const pistoles = (avant - 20 * 240) / 12;
      expect([Number.isInteger(pistoles) && pistoles >= 3 && pistoles <= 30, toBrass(bourseOf(c))], String(pistoles)).toEqual([true, avant]);
    }
  });
  it('le Tueur de Niveau 1 porte sa mention « Honte »', () => {
    expect(porte({ carrieres: { tueur: 1 } }).mentions).toEqual([{ nature: 'intangible', label: 'Honte', nombre: 1 }]);
  });
  // EDO 79 l.15 ; MyEdO/game#3004
  it('les bêtes et les véhicules de chaque Niveau atteint se répertorient, à leur nom imprimé et à leur nombre, sans devenir des objets', () => {
    const dotees = (niveau: number) => levelsForCareer('colporteur', cat).filter((l) => l.niveau <= niveau).flatMap((l) => l.trappings).filter((r) => 'type' in r);
    for (const niveau of [1, 2, 4]) {
      const c = porte({ carrieres: { colporteur: niveau } });
      const portees = (c.mentions ?? []).filter((m) => m.nature === 'bete' || m.nature === 'vehicule');
      expect(portees.map((m) => m.nature), String(niveau)).toEqual(dotees(niveau).map((r) => ('type' in r && r.type === 'creature' ? 'bete' : 'vehicule')));
      expect(portees.every((m) => m.label.length > 0 && m.nombre === 1)).toBe(true);
    }
    const flotte = porte({ carrieres: { 'patrouilleur-fluvial': 4 } }).mentions!.find((m) => m.nature === 'vehicule')!;
    expect([flotte.label, flotte.nombre >= 1 && flotte.nombre <= 10]).toEqual(['Bateaux de patrouille', true]);
  });
});

describe('porterAuParcours — les dotations s\'ajoutent à ce que le porteur tient (#4831)', () => {
  it('l\'objet tenu avant le parcours reste, et sa panoplie ne pointe aucun uid absent', () => {
    const c = combattantDeTest({ id: 'pnj' });
    const dague = itemFromTrappingById('dague', idsDeTest, undefined, undefined, cat)!;
    c.items = [dague];
    c.loadouts = [{ id: 'lo-0', main: dague.uid }];
    porterAuParcours(c, { carrieres: { repurgateur: 2 } }, sourceDeLaGraine, cat);
    const uids = new Set(c.items!.map((i) => i.uid));
    expect(uids.has(dague.uid)).toBe(true);
    expect(c.items!.length).toBeGreaterThan(1);
    expect((c.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]).filter((u) => u != null && !uids.has(u))).toEqual([]);
  });
});

describe('un Talent spécialisé tiré et une Compétence « Au choix » tirée portent la même spécialisation (LDB 10 l.741 ; LDB 11 l.126-132 ; #7945)', () => {
  const GRAINES = Array.from({ length: 40 }, (_, i) => `pnj-${i}`);
  const metiers = (c: Combatant) => c.skills.filter((s) => s.id === 'metier').map((s) => s.spec);
  const duTalent = (c: Combatant) => c.talents.flatMap((x) => competenceDuTalent({ id: x.talentId, spec: x.spec }, cat) ?? []).filter((r) => r.id === 'metier').map((r) => r.spec);
  it('l’Artisan ne tient qu’un Métier, celui de ses Talents', () => {
    const tires = GRAINES.map((id) => porte({ carrieres: { artisan: 4 } }, id));
    expect(tires.filter((c) => new Set(metiers(c)).size !== 1 || duTalent(c).some((m) => !metiers(c).includes(m))).map((c) => c.id)).toEqual([]);
    expect(tires.filter((c) => duTalent(c).length > 1).length).toBeGreaterThan(0);
  });
  it('le Métier que l’auteur choisit oriente ses Talents, et le Talent qu’il choisit son Métier', () => {
    const forgeron = { id: 'metier', spec: 'forgeron' };
    const parMetier = GRAINES.map((id) => porte({ carrieres: { artisan: 2 }, competencesDeCarriere: { artisan: [forgeron] } }, id));
    expect(new Set(parMetier.flatMap(duTalent))).toEqual(new Set(['forgeron']));
    const parTalent = GRAINES.map((id) => porte({ carrieres: { artisan: 2 }, talentsDeCarriere: { artisan: [{ id: 'maitre-artisan', spec: 'forgeron' }] } }, id));
    expect(new Set(parTalent.flatMap(metiers))).toEqual(new Set(['forgeron']));
  });
});
