/**
 * #7465 — le familier achète sa progression par les verbes d'achat du héros : le porteur d'avancement
 * (`IdDePorteurDAvancement`) est un membre ou sa bête née en Personnage, lu et écrit dans sa Possession
 * (`ecrireLePorteur`). ADE3 68 l.5 ; ADE3 72
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { careersForSpecies } from '../data/schemas/catalogue/carrieresAleatoires';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { createHero } from '../engine/character';
import { desDuTest } from '../engine/dice.testkit';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import type { Combatant, SkillInstance } from '../engine/types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { composerLeJeu } from '../hote/catalogue';
import { testScene } from '../scenes/test-fixture';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { DESIGNATIONS } from './designations';
import { initialNet, type Jeu } from './etat';
import { refusDeLIntention } from './intentionsDeSiege';
import { autresCarrieres, buildAdvancementView } from './monde/advancement';
import { porteurParId } from './monde/combatants';
import { intentAllowedFor } from './netOwnership';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

type Bete = Possession & { nature: 'bete' };

const UID = 'pos-familier';
const REGLE = 'interlude-avancement-par-endeavour';
const VERBES = ['acheterLaCaracteristique', 'acheterLaCompetence', 'acheterLeTalent', 'designerLeCreneau', 'changerDeCarriere'] as const;
/** Les langues du maître, et une qu'il ignore. */
const SUES = ['magick', 'saurien'];
const IGNOREE = 'khazalid';

const langues = (...specs: string[]): SkillInstance[] => specs.map((spec) => ({ id: 'langue', spec, characteristic: 'intelligence', advances: 5 }));

/** Un maître qui sait `SUES`, et son animal né en Personnage, à 100 000 PX, au Niveau `careerLevel`. */
function banc({ regle = true, careerLevel = 1, coeur = '4e' as Coeur } = {}) {
  const composer = () => composerLeJeu({ regles: { [REGLE]: regle }, coeur });
  const b: Banc = ouvrirLeBanc({ catalogue: composer() });
  const cat = b.getState().catalogue;
  const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Maître', seed: 1 }, cat);
  const maitre: Combatant = { ...nu, xp: 1000, skills: [...nu.skills.filter((s) => s.id !== 'langue'), ...langues(...SUES)] };
  const autre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Autre', seed: 2 }, cat);
  const fiche = collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const lien = collectionDuCatalogue('traits', cat).find((t) => t.capabilities?.corruptionPartagee)!.id;
  const nue: Bete = { uid: UID, nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche.id }, learnedTraits: [lien] };
  const nee = naitreEnPersonnage(nue, choixParDefaut(entreeDe('species', fiche.especeDeNaissance!.id, cat)!, cat), desDuTest, cat);
  b.setState({ party: [maitre, autre], possessions: [{ ...nee, corps: { ...nee.corps, xp: 100_000, careerLevel } }], battle: null, journal: [] });
  const g = b.getState;
  const bete = () => porteurParId(g(), UID)!;
  return { b, g, cat, composer, maitre, autre, bete, vue: () => buildAdvancementView(g(), bete()), corps: () => (g().possessions[0] as Bete).corps! };
}
type Joueur = ReturnType<typeof banc>;

/** La bête, sauvée puis relue, est telle qu'elle était. */
function relire({ b, g, bete, composer }: Joueur): void {
  const [avant, projetee] = [structuredClone(g().possessions), structuredClone(bete())];
  chargerSurLeBanc(b, sauverLeBanc(b));
  b.recomposer(composer());
  expect(g().possessions).toEqual(avant);
  expect(bete()).toEqual(projetee);
}

const avances = (c: Combatant, r: RefDesignee) => c.skills.find((s) => s.id === r.id && s.spec === r.spec)?.advances ?? 0;

/** Joue `acheter` jusqu'à `requis` Augmentations lues par `lire`, chaque achat avançant. */
function jusqua(requis: number, lire: () => number, acheter: () => void): void {
  while (lire() < requis) {
    const avant = lire();
    acheter();
    expect(lire()).toBeGreaterThan(avant);
  }
}

/** Joue par ses offres tout ce qu'exige le Niveau courant, puis le passage au suivant. LDB 07 l.124 */
function monter(j: Joueur): void {
  const { g, bete, vue } = j;
  const niveau = bete().careerLevel!;
  const requis = 5 * niveau;
  for (const { key } of vue().chars.filter((c) => c.inCareer)) jusqua(requis, () => bete().charAdvances?.[key] ?? 0, () => g().acheterLaCaracteristique(UID, key));
  for (const { options, slotKey } of vue().skillSlotsOpen) g().designerLeCreneau(UID, slotKey, options[0].skill);
  expect(vue().skillSlotsOpen, 'tout emplacement est désigné').toEqual([]);
  for (const { skill } of vue().skills.filter((s) => s.dansUnEmplacement)) jusqua(requis, () => avances(bete(), skill), () => g().acheterLaCompetence(UID, skill));
  const talent = vue().talents.find((t) => t.duNiveau && t.talentId)!;
  if (!vue().talentDuNiveauAcquis) g().acheterLeTalent(UID, talent.geste!.args[1]);
  expect(vue().completed).toBe(true);
  g().changerDeCarriere(UID, bete().career!, niveau + 1);
  expect(g().refus).toBeNull();
}

describe.each([['4e', true], ['4e', false], ['5e', true], ['5e', false]] as const)('le familier achète, cœur %s, règle d’intermède : %s', (coeur, regle) => {
  it('une Caractéristique, une Compétence, un Talent, un emplacement : payés, au journal, gardés à la relecture', () => {
    const j = banc({ regle, coeur });
    const { b, g, bete, vue, maitre, autre } = j;
    /** Les héros sans leurs auras, que la bête projette (`aurasSuivies`). */
    const herosSansAura = () => g().party.map((h) => ({ ...h, auraMods: undefined }));
    const heros = herosSansAura();
    const entrees = capterLesEntrees(b);
    const acheter = (jouer: () => void, cout: number) => {
      const avant = bete().xp!;
      jouer();
      expect(g().refus).toBeNull();
      expect(bete().xp).toBe(avant - cout);
      relire(j);
    };
    const carac = vue().chars.find((c) => c.key === 'intelligence')!;
    const valeur = bete().characteristics.intelligence;
    expect(carac.inCareer).toBe(true);
    acheter(() => g().acheterLaCaracteristique(UID, 'intelligence'), carac.nextCost!);
    expect(bete().characteristics.intelligence).toBe(valeur + 1);

    const competence = vue().skills.find((s) => !s.known && s.inCareer)!;
    acheter(() => g().acheterLaCompetence(UID, competence.skill), competence.nextCost!);
    expect(avances(bete(), competence.skill)).toBe(1);

    const talent = vue().talents.find((t) => t.talentId === 'assistant-animal')!;
    acheter(() => g().acheterLeTalent(UID, { id: 'assistant-animal' }), talent.nextCost);
    expect(bete().talents.find((t) => t.talentId === 'assistant-animal')?.times).toBe(1);

    const ouvert = vue().skillSlotsOpen.find((s) => s.options.some((o) => o.skill.id === 'langue'))!;
    acheter(() => g().designerLeCreneau(UID, ouvert.slotKey, ouvert.options[0].skill), 0);
    expect(bete().careerSlotChoices?.[bete().career!][ouvert.slotKey]).toBe(refKey('langue', ouvert.options[0].skill.spec));

    const faits = faitsDe(entrees).filter((f) => 'cible' in f && f.cible === UID).map((f) => f.genre);
    expect(faits).toEqual(['px', 'acquis', 'px', 'acquis', 'px', 'acquis', 'designation']);
    expect(herosSansAura(), 'aucun héros ne bouge').toEqual(heros);
    expect([maitre.xp, autre.xp]).toEqual(g().party.map((h) => h.xp));
  });

  it('monte jusqu’au Niveau 4, hors intermède, et le garde à la relecture (ADE3 72)', () => {
    const j = banc({ regle, coeur });
    expect(j.g().interlude).toBeNull();
    for (const niveau of [2, 3, 4]) {
      monter(j);
      expect(j.bete().careerLevel).toBe(niveau);
      relire(j);
    }
    const n3 = Object.entries(j.bete().careerSlotChoices![j.bete().career!]).find(([k]) => k.startsWith('3:skill:'))!;
    expect(SUES).toContain(parseRefKey(n3[1]).spec);
  });
});

describe('l’emplacement « langue connue du maître » (ADE3 72 l.35)', () => {
  const emplacement = (j: Joueur) => j.vue().skillSlotsOpen.find((s) => s.slotKey.startsWith('3:'))!;

  it('n’offre que les langues du maître, hors du pool ordinaire comprises', () => {
    const j = banc({ careerLevel: 3 });
    expect(emplacement(j).options.map((o) => o.skill.spec).sort()).toEqual([...SUES].sort());
  });

  it('refuse à la désignation comme à l’achat une langue qu’il ignore ; la lui apprendre l’ouvre', () => {
    const j = banc({ careerLevel: 3 });
    const { b, g, bete } = j;
    const avant = structuredClone(g().possessions);
    const ignoree = { id: 'langue', spec: IGNOREE };
    g().designerLeCreneau(UID, emplacement(j).slotKey, ignoree);
    expect(g().refus?.raison).toMatchObject({ motif: 'designateRefused', raison: { motif: 'notCovered' } });
    g().acheterLaCompetence(UID, ignoree);
    expect(g().refus?.raison).toMatchObject({ motif: 'skillNotAcquirable' });
    expect(g().possessions).toEqual(avant);
    b.setState({ party: g().party.map((h, i) => (i ? h : { ...h, skills: [...h.skills, ...langues(IGNOREE)] })) });
    g().acheterLaCompetence(UID, ignoree);
    expect(avances(bete(), ignoree)).toBe(1);
  });

  it.each(SUES)('garde la désignation de « %s », relue de la sauvegarde', (spec) => {
    const j = banc({ careerLevel: 3 });
    j.g().designerLeCreneau(UID, emplacement(j).slotKey, { id: 'langue', spec });
    relire(j);
    expect(emplacement(j)).toBeUndefined();
    j.g().acheterLaCompetence(UID, { id: 'langue', spec });
    expect(avances(j.bete(), { id: 'langue', spec })).toBe(1);
    expect(j.vue().skillSlotsOpen.some((s) => s.slotKey.startsWith('3:'))).toBe(false);
  });
});

describe('la carrière du familier ne fuit pas (ADE3 72)', () => {
  it('le familier n’a pas d’autre carrière, à l’offre comme au verbe ; le héros n’a jamais la sienne', () => {
    const { g, cat, bete, vue, maitre } = banc();
    const [sienne] = careersForSpecies(entreeDe('species', bete().species, cat), false, cat);
    expect(autresCarrieres(g(), bete(), vue())).toEqual([]);
    g().changerDeCarriere(UID, 'soldat', 1);
    expect(g().refus?.raison).toMatchObject({ motif: 'careerRefused', raison: { motif: 'especeFermee' } });
    expect(bete().career).toBe(sienne.id);
    const offertes = autresCarrieres(g(), maitre, buildAdvancementView(g(), maitre)).flatMap((c) => c.offres.map((o) => o.id));
    expect(offertes).toContain('soldat');
    expect(offertes).not.toContain(sienne.id);
  });

  it.each(['humains-reiklander', undefined])('refusée au verbe à un héros d’espèce %s', (species) => {
    const { b, g, bete, maitre } = banc({ regle: false });
    b.setState({ party: [{ ...maitre, species }] });
    g().changerDeCarriere(maitre.id, bete().career!, 1);
    expect(g().refus?.raison).toMatchObject({ motif: 'careerRefused', raison: { motif: 'especeFermee' } });
    g().changerDeCarriere(maitre.id, 'soldat', 1);
    expect(g().party[0].career).toBe('soldat');
  });
});

describe('un emplacement au choix ne se contourne pas par l’achat direct (LDB 09 l.34-44)', () => {
  it('l’achat désigne l’emplacement libre ; l’autre branche se refuse ensuite, au familier comme au héros', () => {
    const { b, g, bete, vue, maitre, cat } = banc({ regle: false });
    const essayer = (id: string, porteur: () => Combatant) => {
      const slot = buildAdvancementView(g(), porteur()).skillSlotsOpen.find((s) => s.options.length > 1 && s.options.every((o) => o.ownedAdvances === 0 && !porteur().skills.some((k) => k.id === o.skill.id && k.spec === o.skill.spec)))!;
      const [prise, autre] = slot.options.map((o) => o.skill);
      g().acheterLaCompetence(id, prise);
      expect(porteur().careerSlotChoices?.[porteur().career!][slot.slotKey]).toBe(refKey(prise.id, prise.spec));
      g().acheterLaCompetence(id, autre);
      expect(g().refus?.raison).toMatchObject({ motif: 'skillNotAcquirable' });
      expect(avances(porteur(), autre)).toBe(0);
    };
    essayer(UID, bete);
    expect(vue().refus).toBeNull();
    const heros = collectionDuCatalogue('careers', cat).map((c) => c.id).find((id) => levelsForCareer(id, cat).some((l) => l.level === 1 && l.skills.some((s) => 'choix' in s && s.choix === true)))!;
    b.setState({ party: [{ ...maitre, career: heros, careerLevel: 1, xp: 100_000, skills: [], careerSlotChoices: {} }] });
    essayer(maitre.id, () => g().party[0]);
  });
});

describe('qui achète pour le familier', () => {
  it('la désignation nomme les membres et la bête d’un membre née en Personnage, jamais une autre', () => {
    const { b, g, maitre, autre } = banc();
    const lus = () => [...DESIGNATIONS.IdDePorteurDAvancement.lire(g())];
    expect(lus()).toEqual([maitre.id, autre.id, UID]);
    expect(DESIGNATIONS.IdDeCreneau.lire(g()).length).toBeGreaterThan(0);
    const [nee] = g().possessions as Bete[];
    const { corps: _corps, ...bestiaire } = nee;
    for (const p of [bestiaire as Bete, { ...nee, destroyed: true as const }, { ...nee, ownerId: 'inconnu' }]) {
      b.setState({ possessions: [p] });
      expect(lus()).toEqual([maitre.id, autre.id]);
    }
  });

  it('en coop, le seul siège du maître : l’invité se voit refuser le familier d’autrui', () => {
    const { b, g, maitre, autre } = banc();
    b.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Maître', 2: 'Autre' }, roomCode: 'ABCDEF', ownership: { [maitre.id]: 1, [autre.id]: 2 }, slots: [1, 2, 0, 0] } });
    const s: Jeu = g();
    for (const verbe of VERBES) {
      expect([0, 1, 2].filter((siege) => intentAllowedFor(s, siege, verbe, [UID])), verbe).toEqual([1]);
      expect(refusDeLIntention(s, { type: verbe, args: [UID] }), verbe).toEqual({ motif: 'jetFerme', fermeture: 'horsSiege' });
    }
  });

  it('en combat, l’achat se refuse et la bête ne bouge pas', () => {
    const { b, g, bete, corps } = banc();
    const { possessions } = g();
    g().lancerLaScene(testScene());
    b.setState({ possessions });
    g().lancerLeCombat('enc-mutants');
    g().acheterLaCaracteristique(UID, 'intelligence');
    expect(g().refus?.raison).toEqual({ motif: 'xpInCombat' });
    expect([corps().xp, bete().xp]).toEqual([100_000, 100_000]);
  });
});
