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
import { sourceDeLaGraine } from './rollSeam';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Coeur } from '../engine/modeleDeProgression';
import type { JeuDeRegles } from '../engine/policy';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import type { Combatant, SkillInstance } from '../engine/types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { composerLeJeu } from '../hote/catalogue';
import { testScene } from '../scenes/scene.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { finalizeBattle } from './combat/victoire';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { DESIGNATIONS } from './designations';
import { initialNet, type Jeu } from './etat';
import { refusDeLIntention } from './intentionsDeSiege';
import { autresCarrieres, buildAdvancementView } from './monde/advancement';
import { inBattleId, porteurParId } from './monde/combatants';
import { intentAllowedFor } from './netOwnership';
import { crediterLesPx } from './progressionDuHeros';
import { apercoit, reperagesOuverts } from '../engine/perception';
import { effectiveChar } from '../engine/characteristics';
import { hasCondition } from '../engine/conditions';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { applySurprise } from './combat/protection';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

type Bete = Possession & { nature: 'bete' };

const UID = 'pos-familier';
const REGLE = 'interlude-avancement-par-endeavour';
const VERBES = ['acheterLaCaracteristique', 'acheterLaCompetence', 'acheterLeTalent', 'acheterLeTrait', 'donnerDesPx', 'designerLeCreneau', 'changerDeCarriere'] as const;
/** Les langues du maître, et une qu'il ignore. */
const SUES = ['magick', 'saurien'];
const IGNOREE = 'khazalid';
/** La langue de l'Empire, que tout Personnage parle en 4e. LDB 09 l.310 ; CRB 020 l.155 */
const PARLEE = { '4e': ['reikspiel'], '5e': [] } as const;

const langues = (...specs: string[]): SkillInstance[] => specs.map((spec) => ({ id: 'langue', spec, characteristic: 'intelligence', advances: 5 }));

/** Un maître qui sait `SUES`, et son animal né en Personnage, à 100 000 PX, au Niveau `careerLevel`. */
function banc({ regle = true, careerLevel = 1, coeur = '4e' as Coeur, autres = {} as JeuDeRegles } = {}) {
  const composer = () => composerLeJeu({ regles: { [REGLE]: regle, ...autres }, coeur });
  const b: Banc = ouvrirLeBanc({ catalogue: composer() });
  const cat = b.getState().catalogue;
  const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Maître', seed: 1 }, cat);
  const maitre: Combatant = { ...nu, xp: 1000, skills: [...nu.skills.filter((s) => s.id !== 'langue'), ...langues(...SUES)] };
  const autre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Autre', seed: 2 }, cat);
  const fiche = collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const lien = collectionDuCatalogue('traits', cat).find((t) => t.capabilities?.corruptionPartagee)!.id;
  const nue: Bete = { uid: UID, nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche.id }, learnedTraits: [lien] };
  const nee = naitreEnPersonnage(nue, choixParDefaut(entreeDe('species', fiche.especeDeNaissance!.id, cat)!, cat), sourceDeLaGraine, cat);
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

it('le refus d’un achat nomme la bête du nom que son maître lui a donné', () => {
  const { b, g } = banc();
  b.setState({ possessions: g().possessions.map((p) => (p.nature === 'bete' ? { ...p, corps: { ...p.corps, xp: 0 } } : p)) });
  g().renommerLaPossession(UID, 'Goupil');
  g().acheterLaCaracteristique(UID, 'intelligence');
  expect(g().refus?.raison).toMatchObject({ motif: 'pxInsuffisantsDuHeros', qui: 'Goupil' });
});

describe.each([['4e', true], ['4e', false], ['5e', true], ['5e', false]] as const)('le familier achète, cœur %s, règle d’intermède : %s', (coeur, regle) => {
  it('une Caractéristique, une Compétence, un Talent, un emplacement : payés, au journal, gardés à la relecture', () => {
    const j = banc({ regle, coeur });
    const { b, g, bete, vue, maitre, autre } = j;
    /** Les héros sans leurs auras, que la bête projette (`passifsProjetesSuivis`). */
    const herosSansAura = () => g().party.map((h) => ({ ...h, passifsProjetes: undefined }));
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
    expect([...SUES, ...PARLEE[coeur]]).toContain(parseRefKey(n3[1]).spec);
  });
});

describe('l’emplacement « langue connue du maître » (ADE3 72 l.35)', () => {
  const emplacement = (j: Joueur) => j.vue().skillSlotsOpen.find((s) => s.slotKey.startsWith('3:'))!;

  it.each(['4e', '5e'] as const)('n’offre que les langues du maître, hors du pool ordinaire comprises, et celle de l’Empire en 4e : %s', (coeur) => {
    const j = banc({ careerLevel: 3, coeur });
    expect(emplacement(j).options.map((o) => o.skill.spec).sort()).toEqual([...SUES, ...PARLEE[coeur]].sort());
  });

  it('la langue de l’Empire, que le maître a aussi augmentée, ne s’offre qu’une fois (LDB 09 l.310)', () => {
    const j = banc({ careerLevel: 3 });
    j.b.setState({ party: j.g().party.map((h, i) => (i ? h : { ...h, skills: [...h.skills, ...langues(...PARLEE['4e'])] })) });
    expect(emplacement(j).options.map((o) => o.skill.spec).sort()).toEqual([...SUES, ...PARLEE['4e']].sort());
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
    const heros = collectionDuCatalogue('careers', cat).map((c) => c.id).find((id) => levelsForCareer(id, cat).some((l) => l.niveau === 1 && l.skills.some((s) => 'choix' in s && s.choix === true)))!;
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

  it('sous la règle des PX dépensés entre les aventures, l’achat attend l’entre-deux-aventures (LDB 06 l.589)', () => {
    const achat = (active: boolean, entracte: boolean) => {
      const { b, g, bete } = banc({ autres: { 'depense-px-entre-aventures': active } });
      if (entracte) b.actions.ouvrirLInterlude(1);
      g().acheterLaCaracteristique(UID, 'intelligence');
      return [g().refus?.raison ?? null, bete().xp! < 100_000];
    };
    expect([achat(false, false), achat(true, false), achat(true, true)]).toEqual([[null, true], [{ motif: 'xpEntreLesAventures' }, false], [null, true]]);
  });
});

/** Engage le groupe et sa bête dans une rencontre. */
function engager({ b, g }: Joueur): void {
  const { possessions } = g();
  g().lancerLaScene(testScene());
  b.setState({ possessions });
  g().lancerLeCombat('enc-mutants');
  b.abandonner();
}

describe('le Trait qu’ouvre un Niveau de carrière (ADE3 71 l.5, l.15 ; ADE3 72)', () => {
  const SIEN = (j: Joueur) => collectionDuCatalogue('traits', j.cat).find((t) => t.species?.some((e) => e === j.bete().species))!;
  const AUTRUI = (j: Joueur) => collectionDuCatalogue('traits', j.cat).find((t) => t.species && !t.species.some((e) => e === j.bete().species))!;

  it('l’offre suit les Niveaux atteints, sans le Trait d’une autre espèce, et dit ceux qui n’ont aucun effet en jeu', () => {
    const lues = (careerLevel: number) => { const j = banc({ careerLevel }); return { sien: SIEN(j).id, offres: j.vue().traits.map((o) => [o.trait, o.niveau, o.cost, o.sansEffetEnJeu, o.refus]) }; };
    const { sien, offres } = lues(4);
    expect(offres).toEqual([
      [sien, 1, 100, false, null],
      ['telepathie-animale', 2, 100, true, null], ['messager-ade3', 2, 100, true, null],
      ['partage-sensoriel', 3, 100, true, null],
      ['invisibilite', 4, 100, false, null],
    ]);
    expect(lues(1).offres.map(([id]) => id)).toEqual([sien]);
  });

  it('s’achète 100 PX une seule fois, au journal, vaut aussitôt au maître les Talents du Trait de compagnon, et se garde à la relecture', () => {
    const j = banc();
    const { b, g, bete, vue } = j;
    const trait = SIEN(j);
    const octroyes = trait.aura!.passive!.flatMap((op) => (op.op === 'grantTalent' ? [op.talent.id] : []));
    const possedes = () => effectiveTalents(g().party[0], g().catalogue).map((t) => t.talentId);
    expect(octroyes.length).toBeGreaterThan(0);
    expect(possedes()).not.toEqual(expect.arrayContaining(octroyes));
    const entrees = capterLesEntrees(b);
    g().acheterLeTrait(UID, trait.id);
    expect([g().refus, bete().xp]).toEqual([null, 99_900]);
    expect((g().possessions[0] as Bete).learnedTraits).toContain(trait.id);
    expect(possedes()).toEqual(expect.arrayContaining(octroyes));
    expect(faitsDe(entrees)).toMatchObject([{ genre: 'px', cible: UID, valeur: -100 }]);
    expect(entrees.filter((e) => JSON.stringify(e).includes('disciplineApprise'))).toHaveLength(1);
    expect(vue().traits[0]).toMatchObject({ owned: true, refus: { motif: 'rituelBeteDejaLiee', trait: { id: trait.id } } });
    relire(j);
    g().acheterLeTrait(UID, trait.id);
    expect(g().refus?.raison).toEqual(vue().traits[0].refus);
    expect(bete().xp).toBe(99_900);
  });

  it('se refuse d’une autre espèce, d’un Niveau à venir, sans les PX ; la bête ne bouge pas', () => {
    const j = banc();
    const { b, g, vue } = j;
    const refuse = (trait: string, motif: string) => {
      const avant = structuredClone(g().possessions);
      g().acheterLeTrait(UID, trait as Parameters<Jeu['acheterLeTrait']>[1]);
      expect(g().refus?.raison, trait).toMatchObject({ motif });
      expect(g().possessions).toEqual(avant);
    };
    refuse(AUTRUI(j).id, 'offreAbsente');
    refuse('telepathie-animale', 'offreAbsente');
    const [nee] = g().possessions as Bete[];
    b.setState({ possessions: [{ ...nee, corps: { ...nee.corps, xp: 99 } }] });
    expect(vue().traits[0].refus).toMatchObject({ motif: 'pxInsuffisantsDuHeros', cout: 100 });
    refuse(SIEN(j).id, 'pxInsuffisantsDuHeros');
  });

  it('un héros ordinaire n’a aucune offre de Trait', () => {
    const { g, maitre } = banc();
    expect(buildAdvancementView(g(), { ...maitre, careerLevel: 4 }).traits).toEqual([]);
    g().acheterLeTrait(maitre.id, 'invisibilite');
    expect(g().refus?.raison).toMatchObject({ motif: 'offreAbsente' });
    expect(g().party[0].xp).toBe(1000);
  });

  it('aucun Trait de carrière n’attend un dé que l’achat ne tire pas (`bonusDeCaracteristiqueAppris`)', () => {
    const { cat } = banc();
    const tires = collectionDuCatalogue('careerLevels', cat).flatMap((l) => l.traits ?? []).filter((id) => entreeDe('traits', id, cat)!.bonusDeCaracteristiqueAppris);
    expect(tires).toEqual([]);
  });
});

describe.each(['4e', '5e'] as const)('le Trait Invisibilité (ADE3 71 l.81-83), %s', (coeur) => {
  const GESTE = 'traits/invisibilite';
  const TALENT = 'perception-de-la-magie';
  /** La bête, son Trait acheté. */
  const achete = () => {
    const j = banc({ careerLevel: 4, coeur });
    j.g().acheterLeTrait(UID, 'invisibilite');
    expect(j.g().refus).toBeNull();
    const offre = () => offresDesGestesOfferts(j.g(), UID).find((o) => o.id === GESTE);
    return { ...j, offre, devenir: () => j.g().jouerLeGesteOffert(UID, GESTE) };
  };
  const cachee = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.passive?.some((o) => o.op === 'inapercu'));
  const combattant = (g: () => Jeu, id: string) => g().battle!.combatants.find((c) => c.id === id)!;

  it('se joue une fois par jour, dure sa Force Mentale en heures et ne se lève pas avant', () => {
    const j = achete();
    const heures = effectiveChar(j.bete(), 'force-mentale', j.cat);
    const debut = j.g().gameTime;
    expect([j.offre()?.refus, cachee(j.bete())]).toEqual([null, []]);
    j.devenir();
    expect(cachee(j.bete()).map((e) => e.duration)).toEqual([{ scale: 'clock', until: debut + heures * 60 }]);
    const ferme = { motif: 'gesteOffertFerme', rouvre: debut + 1440 };
    expect(j.offre()?.refus).toEqual(ferme);
    j.devenir();
    expect([j.g().refus?.raison, cachee(j.bete()).length]).toEqual([ferme, 1]);
    expect(offresDesGestesOfferts(j.g(), UID).filter((o) => o.id === GESTE && o.refus === null), 'rien ne la lève').toEqual([]);
    relire(j);
    const passer = (jusqua: number) => j.g().avancerLeTemps(debut + jusqua - j.g().gameTime);
    const constats: Record<number, () => void> = {
      [heures * 60 - 1]: () => expect(cachee(j.bete())).toHaveLength(1), [heures * 60]: () => expect(cachee(j.bete())).toEqual([]),
      1439: () => expect(j.offre()?.refus).toEqual(ferme), 1440: () => expect(j.offre()?.refus).toBeNull(),
    };
    for (const minute of Object.keys(constats).map(Number).sort((a, b) => a - b)) { passer(minute); constats[minute](); }
  });

  it('se prend en combat pour une Action, et un Test de Perception Très difficile (−30) la perce', () => {
    const j = achete();
    engager(j);
    lancerLeRoundDu(j.b);
    draineCascade(j.g);
    const { b, g, cat } = j;
    donnerUnTourNeuf(b, UID, { combatants: g().battle!.combatants.map((c) => (c.id === UID ? { ...c, conditions: [] } : c)) });
    b.actions.jouerLeGesteOffert(UID, GESTE);
    expect([g().refus, g().battle!.acted]).toEqual([null, true]);
    const adverse = g().battle!.combatants.find((c) => c.camp === 'ennemis')!;
    expect(apercoit(adverse, combattant(g, UID), cat, 'adversaire')).toBe(false);
    expect(reperagesOuverts(adverse, combattant(g, UID), cat).flatMap((r) => r.tests)).toEqual([{ skill: { id: 'perception' }, difficulty: 'tresDifficile' }]);
  });

  it.each([[false, true], [true, false]])('embusqué, seul qui possède Perception de la magie (%s) joue son Test : surpris %s', (talent, surpris) => {
    const j = achete();
    j.devenir();
    engager(j);
    const { b, g, cat } = j;
    const garde = g().battle!.combatants.find((c) => c.camp === 'ennemis')!;
    garde.talents = talent ? [{ talentId: TALENT, times: 1 }] : [];
    b.setState({ battle: { ...g().battle!, combatants: [combattant(g, UID), garde] } });
    imposerLesD100(99, 1, 99);
    applySurprise(g, b.setState, 'ennemis');
    expect(avanceEtapeCascade(g), 'sa Discrétion se jette à sa fenêtre quand on peut le repérer').toBe(talent ? 'discretionDeLEmbuscade' : undefined);
    expect(hasCondition(combattant(g, garde.id), 'surpris', cat)).toBe(surpris);
  });
});

describe('le maître donne de ses PX à sa bête (ADE3 68 l.12 ; VDM 82 l.108)', () => {
  const solde = (j: Joueur) => [j.g().party[0].xp, (j.g().possessions[0] as Bete).corps?.xp];

  it('l’un perd ce que l’autre gagne, deux faits au journal ; tout son solde se donne ; relu de la sauvegarde', () => {
    const j = banc();
    const entrees = capterLesEntrees(j.b);
    j.g().donnerDesPx(UID, 250);
    expect(solde(j)).toEqual([750, 100_250]);
    expect(faitsDe(entrees)).toMatchObject([{ genre: 'px', cible: j.maitre.id, valeur: -250 }, { genre: 'px', cible: UID, valeur: 250 }]);
    relire(j);
    j.g().donnerDesPx(UID, 750);
    expect(solde(j)).toEqual([0, 101_000]);
  });

  it.each([1001, 0, -5, 1.5, NaN])('refuse %d PX', (montant) => {
    const j = banc();
    j.g().donnerDesPx(UID, montant);
    expect(j.g().refus?.raison).toEqual({ motif: 'montantAChoisir', min: 1, max: 1000 });
    expect(solde(j)).toEqual([1000, 100_000]);
  });

  it('refuse sans PX, en combat, et à une bête morte ou qui n’est pas née en Personnage', () => {
    const vide = banc();
    vide.b.setState({ party: [{ ...vide.maitre, xp: 0 }, vide.autre] });
    vide.g().donnerDesPx(UID, 1);
    expect(vide.g().refus?.raison).toMatchObject({ motif: 'pxInsuffisantsDuHeros' });
    const { corps: _corps, ...bestiaire } = banc().g().possessions[0] as Bete;
    for (const plus of [{ destroyed: true as const }, null]) {
      const j = banc();
      j.b.setState({ possessions: [plus ? { ...(j.g().possessions[0] as Bete), ...plus } : { ...bestiaire, ownerId: j.maitre.id }] });
      j.g().donnerDesPx(UID, 1);
      expect(j.g().refus?.raison).toEqual({ motif: 'offreAbsente', action: null });
      expect(j.g().party[0].xp).toBe(1000);
    }
    const combat = banc();
    engager(combat);
    combat.g().donnerDesPx(UID, 1);
    expect(combat.g().refus?.raison).toEqual({ motif: 'xpInCombat' });
    expect(solde(combat)).toEqual([1000, 100_000]);
  });
});

describe('la bête reçoit la moitié des PX de son maître (LDB 75 l.11)', () => {
  const crediter = ({ b, g }: Joueur, amount: number) => { applyEffects(g, b.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount }] }]); };
  const recu = (j: Joueur) => ((j.g().possessions[0] as Bete).corps?.xp ?? 0) - 100_000;

  it('arrondie à l’inférieur, dite au journal, gardée à la relecture ; le maître reçoit tout', () => {
    const j = banc();
    const entrees = capterLesEntrees(j.b);
    crediter(j, 25);
    expect([j.g().party[0].xp, recu(j)]).toEqual([1025, 12]);
    expect(faitsDe(entrees).filter((f) => 'cible' in f && f.cible === UID)).toMatchObject([{ genre: 'px', valeur: 12 }]);
    relire(j);
  });

  it('ni remisée, ni morte, ni d’un Homme de main, ni du bestiaire', () => {
    const { corps: _corps, ...bestiaire } = banc().g().possessions[0] as Bete;
    const cas: [string, (j: Joueur) => Partial<Jeu>, number][] = [
      ['témoin', () => ({}), 50],
      ['remisée', (j) => ({ possessions: [{ ...(j.g().possessions[0] as Bete), location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } }] }), 0],
      ['détruite', (j) => ({ possessions: [{ ...(j.g().possessions[0] as Bete), destroyed: true }] }), 0],
      ['morte au corps', (j) => ({ possessions: [{ ...(j.g().possessions[0] as Bete), corps: { ...j.corps(), dead: true } }] }), 0],
      ['d’un Homme de main', (j) => ({ party: [{ ...j.maitre, patron: j.autre.id }, j.autre] }), 0],
      ['du bestiaire', (j) => ({ possessions: [{ ...bestiaire, ownerId: j.maitre.id }] }), -100_000],
    ];
    for (const [nom, plus, attendu] of cas) {
      const j = banc();
      j.b.setState(plus(j));
      const entrees = capterLesEntrees(j.b);
      crediter(j, 100);
      expect(recu(j), nom).toBe(attendu);
      expect(faitsDe(entrees).some((f) => 'cible' in f && f.cible === UID), nom).toBe(attendu > 0);
    }
  });

  it('en pleine rencontre, le gain survit au report', () => {
    const j = banc();
    engager(j);
    expect(inBattleId(j.g().battle, UID)).toBeDefined();
    crediter(j, 100);
    expect(inBattleId(j.g().battle, UID)!.xp).toBe(100_050);
    finalizeBattle(j.g, j.b.setState);
    expect(recu(j)).toBe(50);
  });

  it('avec un maître en réserve, crédité lui aussi', () => {
    const j = banc();
    const { b, g, maitre, autre } = j;
    b.setState({ party: [autre], compagnies: g().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, reserve: [{ heros: maitre }] } : c)) } as Partial<Jeu>);
    crediterLesPx(g, b.setState, [maitre.id], () => 100);
    expect(recu(j)).toBe(50);
  });
});
