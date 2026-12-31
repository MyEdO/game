import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { Combatant } from '../../engine/types';
import { bibliothequeDe, coeurDeLEntree, composer, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../../data/schemas/catalogue/ids';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { autresCarrieres, buildAdvancementView } from './advancement';
import { refKey, parseRefKey } from '../../engine/careerSlots';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { HORS_COMBAT } from './planDuNiveau';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const ETAT = { ...HORS_COMBAT, catalogue: cat };

const specialiseDe = (key: string, id: string): boolean => {
  const k = parseRefKey(key);
  return k.id === id && k.spec !== undefined;
};

/** Héros minimal de carrière « Agitateur » (careerLevels.json : Niveau 1 = « Pamphlétaire »,
 *  Caractéristiques de carrière = CT/Int/Soc ; Compétences incluent Charme, Ragot ;
 *  Talents incluent Sociable). */
const hero = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h',
    name: 'H',
    camp: 'groupe',
    species: 'humains-reiklander',
    career: 'agitateur',
    careerLevel: 1,
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(0),
    conditions: [],
    weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [
      { id: 'charme', characteristic: 'sociabilite', advances: 0 }, // in-carrière
      { id: 'esquive', characteristic: 'agilite', advances: 0 }, // hors-carrière
    ],
    talents: [],
    movement: 4,
    xp: 1000,
    charAdvances: {},
    ...over,
  })) as unknown as Combatant;

describe('buildAdvancementView — coûts & in-carrière depuis careerLevels.json', () => {
  it('méta : PX, carrière, niveau, libellé du niveau', () => {
    const v = buildAdvancementView(ETAT, hero());
    expect(v.xp).toBe(1000);
    expect(v.career).toBe('agitateur');
    expect(v.careerLevel).toBe(1);
    expect(v.levelLabel).toBe('Pamphlétaire');
  });

  it('Caractéristiques : CT in-carrière (coût 25), CC hors-carrière (coût ×2 = 50)', () => {
    const v = buildAdvancementView(ETAT, hero());
    const ct = v.chars.find((c) => c.key === 'capacite-de-tir')!;
    const cc = v.chars.find((c) => c.key === 'capacite-de-combat')!;
    expect(ct.inCareer).toBe(true);
    expect(ct.nextCost).toBe(25);
    expect(ct.value).toBe(30);
    expect(cc.inCareer).toBe(false);
    expect(cc.nextCost).toBe(50);
  });

  it('Compétences connues : Charme in-carrière (10), Esquive hors-carrière (×2 = 20)', () => {
    const v = buildAdvancementView(ETAT, hero());
    const charme = v.skills.find((s) => s.skill.id === 'charme')!;
    const esquive = v.skills.find((s) => s.skill.id === 'esquive')!;
    expect(charme.known).toBe(true);
    expect(charme.inCareer).toBe(true);
    expect(charme.nextCost).toBe(10);
    expect(esquive.inCareer).toBe(false);
    expect(esquive.nextCost).toBe(20);
  });

  it('Compétences in-carrière non connues : acquérables à advances 0 (coût 10)', () => {
    const v = buildAdvancementView(ETAT, hero());
    const ragot = v.skills.find((s) => s.skill.id === 'ragot')!;
    expect(ragot).toBeTruthy();
    expect(ragot.known).toBe(false);
    expect(ragot.inCareer).toBe(true);
    expect(ragot.advances).toBe(0);
    expect(ragot.nextCost).toBe(10);
  });

  it('Talents in-carrière non possédés : un rang par EMPLACEMENT, acquérables (coût 100)', () => {
    const v = buildAdvancementView(ETAT, hero());
    const sociable = v.talents.find((t) => t.talentId === 'sociable')!;
    expect(sociable).toBeTruthy();
    expect(sociable.times).toBe(0);
    expect(sociable.nextCost).toBe(100);
    // Pamphlétaire (Niveau 1) : 4 emplacements de talents, tous explicites.
    expect(v.talents).toHaveLength(4);
  });

  it('emplacement « Béni (Au choix) » non désigné : options = pool de spécialisations du talent, par id (LDB 10 l.17)', () => {
    const v = buildAdvancementView(ETAT, hero({ career: 'pretre' }));
    const row = v.talents.find((r) => r.entry === 'Béni (Au choix)')!;
    expect(row.options?.map((o) => o.refKey)).toContain(refKey('beni', 'sigmar'));
    expect(row.options?.some((o) => o.refKey === refKey('beni'))).toBe(false);
  });
  it('complétion : héros frais NON complété → coût de changement 200', () => {
    const v = buildAdvancementView(ETAT, hero());
    expect(v.completed).toBe(false);
    expect(v.changeCost).toBe(200);
  });

  it('cible de progression : le Niveau suivant exige la complétion (LDB 07 l.137)', () => {
    const v = buildAdvancementView(ETAT, hero());
    const next = v.targets.find((t) => t.niveau === 2);
    expect(next).toBeTruthy();
    expect(next!.career).toBe('agitateur');
    expect(next!.label).toBe('Agitateur'); // libellé du Niveau 2 (label de niveau, pas un id)
    expect(next!.ok).toBe(false); // niveau 1 non complété
  });

  it('niveau 2 : Compétences cumulatives (l.78), Talents du niveau courant seul (LDB 07 l.103)', () => {
    const v = buildAdvancementView(ETAT, hero({ careerLevel: 2 }));
    // « Charme » (Niveau 1) reste in-carrière au Niveau 2.
    expect(v.skills.find((s) => s.skill.id === 'charme')!.inCareer).toBe(true);
    // « Sociable » (talent du Niveau 1) n'est PLUS proposé au Niveau 2.
    expect(v.talents.some((t) => t.talentId === 'sociable')).toBe(false);
    expect(v.talents.length).toBeGreaterThan(0);
  });

  it('changeCostFor : +100 PX vers une carrière d\'une autre Classe (LDB 07 l.144)', () => {
    const v = buildAdvancementView(ETAT, hero());
    // Agitateur = Citadins ; Artisan = Citadins (même Classe) ; Soldat = Guerriers.
    expect(v.changeCostFor('artisan')).toBe(v.changeCost);
    expect(v.changeCostFor('soldat')).toBe(v.changeCost + 100);
  });

  it('emplacement « (Au choix) » : Érudit propose un choix de spec de Savoir', () => {
    const v = buildAdvancementView(ETAT, hero({ career: 'erudit' }));
    const open = v.skillSlotsOpen.find((s) => s.options.some((o) => o.skill.id === 'savoir'));
    expect(open).toBeTruthy();
    expect(open!.options.length).toBeGreaterThan(0);
  });

  it('Perception apparaît au Sergent 4e et reste offerte après le Soldat 5e. LDB 08 l.1400 ; CRB 018 l.3189 ; CRB 045 l.25', () => {
    const etat = HORS_COMBAT;
    const perception = (career: string, careerLevel: number, progression?: '5e') =>
      buildAdvancementView(etat, hero({ career, careerLevel, progression, skills: [] }))
        .skills.find((s) => s.skill.id === 'perception');
    expect(perception('soldat', 2)).toBeUndefined();
    expect(perception('soldat', 3)).toMatchObject({ known: false, dansUnEmplacement: true, nextCost: 10 });
    expect(perception('soldat-5e', 1, '5e')).toBeUndefined();
    expect(perception('soldat-5e', 2, '5e')).toMatchObject({ known: false, dansUnEmplacement: true, nextCost: 50 });
    expect(perception('soldat-5e', 3, '5e')).toMatchObject({ known: false, dansUnEmplacement: true, nextCost: 50 });
  });

  it('les rangées « Toutes » offrent des spécialités concrètes. CRB 018 l.107, l.1035', () => {
    const etat = HORS_COMBAT;
    const conseiller = buildAdvancementView(etat, hero({ career: 'conseiller-5e', progression: '5e', skills: [] }));
    const savoirVivre = conseiller.talents.flatMap((r) => r.options ?? [])
      .filter((r) => r.geste.args[1].id === 'savoir-vivre');
    expect(savoirVivre).toEqual(expect.arrayContaining([
      expect.objectContaining({ geste: { verbe: 'acheterLeTalent', args: ['h', { id: 'savoir-vivre', spec: 'soldats' }] }, refus: null }),
    ]));
    expect(savoirVivre.every((r) => r.geste.args[1].spec)).toBe(true);
    const ambassadeur = buildAdvancementView(etat, hero({ career: 'emissaire-5e', careerLevel: 4, progression: '5e', skills: [] }));
    expect(ambassadeur.skills.find((r) => r.skill.id === 'savoir' && r.skill.spec === 'guerre'))
      .toMatchObject({ known: false, dansUnEmplacement: true, refus: null });
    expect(ambassadeur.skills.filter((r) => r.skill.id === 'savoir').every((r) => r.skill.spec)).toBe(true);
  });

  it('la complétion compte les emplacements validés de la carrière, y compris le choix désigné. LDB 07 l.124', () => {
    const etat = HORS_COMBAT;
    const soldat = hero({
      career: 'soldat',
      skills: [
        { id: 'athletisme', characteristic: 'agilite', advances: 5 },
        { id: 'musicien', spec: 'tambour', characteristic: 'dexterite', advances: 5 },
        { id: 'musicien', spec: 'fifre', characteristic: 'dexterite', advances: 5 },
      ],
      talents: [{ talentId: 'infatigable', times: 1 }],
    });
    const avant = buildAdvancementView(etat, soldat);
    const musique = avant.skillSlotsOpen.find((r) => r.options.some((o) => o.skill.id === 'musicien'))!;
    expect(avant.competencesDeCompletionValidees).toBe(1);
    expect(avant.talentDuNiveauAcquis).toBe(true);
    const designe = { ...soldat, careerSlotChoices: { soldat: { [musique.slotKey]: refKey('musicien', 'tambour') } } };
    expect(buildAdvancementView(etat, designe).competencesDeCompletionValidees).toBe(2);
  });
});

// Issue #10 : les entités POSSÉDÉES (talents/compétences) sont appariées contre les emplacements
// de carrière par id (+spec), plus par libellé round-trippé. Ces cas verrouillent le chemin de
// match-possédé (faiblement couvert auparavant). Les libellés D'AFFICHAGE restent inchangés.
/** #1816 ; #4898 ; #6168 */
describe('autresCarrieres — le changement de carrière offre les carrières du cœur de la partie', () => {
  const offertes = (coeur: '4e' | '5e') => {
    const sous: Catalogue = composer(bibliothequeDe(cat), { regles: {}, coeur });
    const etat = { ...HORS_COMBAT, catalogue: sous };
    const ids = autresCarrieres(etat, hero(), buildAdvancementView(etat, hero())).flatMap((c) => c.offres.map((o) => o.id));
    return { ids, editions: new Set(ids.map((id) => coeurDeLEntree(entreeDe('careers', id, sous)!, sous))) };
  };

  it('sous cœur 5e, la Carrière du CRB et aucune jumelle du LDB', () => {
    const { ids, editions } = offertes('5e');
    expect(ids).toContain('soldat-5e');
    expect(editions.has('4e')).toBe(false);
  });

  it('sous cœur 4e sans la règle `carrieres-crb`, aucune Carrière du CRB', () => {
    const { ids, editions } = offertes('4e');
    expect(ids).toContain('soldat');
    expect(editions.has('5e')).toBe(false);
  });
});

describe('buildAdvancementView — Maxi et coût d\'un emplacement « (Au choix) » (LDB 10 l.17-18, l.546 ; LDB 07 l.105)', () => {
  // Patrouilleur routier Niveau 3 : « Haine (Au choix) » ; FM 30 → Maxi 3.
  const haineAuChoix = (times: number) =>
    buildAdvancementView(ETAT, hero({ career: 'patrouilleur-routier', careerLevel: 3, talents: [{ talentId: 'haine', spec: 'peau-verte', times }] }))
      .talents.find((r) => r.options?.some((o) => specialiseDe(o.refKey, 'haine')))!;
  it('Peaux-vertes au Maxi : la ligne et chaque groupe neuf sont au Maxi', () => {
    const row = haineAuChoix(3);
    expect(row.maxReached).toBe(true);
    expect(row.options!.filter((o) => !o.owned).every((o) => o.maxReached)).toBe(true);
  });
  it('sous le Maxi : les groupes neufs sont achetables, au coût de la 3e acquisition', () => {
    const row = haineAuChoix(2);
    expect(row.maxReached).toBe(false);
    const neuf = row.options!.find((o) => o.refKey === refKey('haine', 'mort-vivant'))!;
    expect(neuf.maxReached).toBe(false);
    expect(neuf.nextCost).toBe(300);
  });
});

describe('buildAdvancementView — match d\'entité possédée par id+spec (Issue #10)', () => {
  it('Talent EXPLICITE possédé : times lu par id (Artisan N3 → Bricoleur)', () => {
    const v = buildAdvancementView(ETAT, hero({ career: 'artisan', careerLevel: 3, talents: [{ talentId: 'bricoleur', times: 1 }] }));
    const bricoleur = v.talents.find((t) => t.talentId === 'bricoleur');
    expect(bricoleur).toBeTruthy();
    expect(bricoleur!.times).toBe(1);
  });

  it('Talent à spec wildcard possédé : owned lu par id+spec (Sens aiguisé (Goût) ≠ (Toucher))', () => {
    const v = buildAdvancementView(ETAT, hero({ career: 'artisan', careerLevel: 3, talents: [{ talentId: 'sens-aiguise', spec: 'gout', times: 1 }] }));
    const slot = v.talents.find((t) => t.options?.some((o) => specialiseDe(o.refKey, 'sens-aiguise')));
    expect(slot).toBeTruthy();
    const gout = slot!.options!.find((o) => o.refKey === refKey('sens-aiguise', 'gout'))!;
    const toucher = slot!.options!.find((o) => o.refKey === refKey('sens-aiguise', 'toucher'))!;
    expect(gout.owned).toBe(true); // possédé avec la bonne spec
    expect(toucher.owned).toBe(false); // même talent, autre spec → non possédé
  });

  it('Compétence à spec wildcard possédée : ownedAdvances lu par id+spec (Savoir (Empire))', () => {
    const v = buildAdvancementView(ETAT, hero({ career: 'erudit', careerLevel: 1, skills: [{ id: 'savoir', spec: 'empire', characteristic: 'intelligence', advances: 3 }] }));
    const open = v.skillSlotsOpen.find((s) => s.options.some((o) => o.skill.id === 'savoir'));
    expect(open).toBeTruthy();
    const empire = open!.options.find((o) => o.skill.spec === 'empire');
    expect(empire).toBeTruthy();
    expect(empire!.ownedAdvances).toBe(3);
  });
});

describe('remise « 5 PX de moins par Augmentation » sur une Compétence ajoutée par un Talent (LDB 10)', () => {
  it('Maître artisan (joker `choix`) : Métier (Imprimerie), de carrière → 10 − 5 = 5 PX', () => {
    const v = buildAdvancementView(ETAT, hero({
      skills: [{ id: 'metier', spec: 'imprimerie', characteristic: 'dexterite', advances: 0 }],
      talents: [{ talentId: 'maitre-artisan', times: 1 }],
    }));
    const metier = v.skills.find((s) => s.skill.id === 'metier' && s.skill.spec === 'imprimerie')!;
    expect(metier.inCareer).toBe(true);
    expect(metier.nextCost).toBe(5);
  });

  it('Voyageur aguerri (spec EXACTE `region`) : aucune remise sur Savoir (Politique)', () => {
    const v = buildAdvancementView(ETAT, hero({
      skills: [{ id: 'savoir', spec: 'politique', characteristic: 'intelligence', advances: 0 }],
      talents: [{ talentId: 'voyageur-aguerri', times: 1 }],
    }));
    const savoir = v.skills.find((s) => s.skill.id === 'savoir' && s.skill.spec === 'politique')!;
    expect(savoir.inCareer).toBe(true);
    expect(savoir.nextCost).toBe(10);
  });
});

// #516 : câblage bout-en-bout du Trait « Marque de Khorne » (MDG 34 l.56-58) par le chemin
// AVANCEMENT réel — `careerTalentAdditions` (Trait) → `buildAdvancementView` (état projeté), pas
// seulement le canal unitaire (cf. `engine/traits/marque-de-khorne.test.ts`).
describe('buildAdvancementView — Marque de Khorne : 10 Talents achetables hors-carrière (#516)', () => {
  it('les 10 Talents apparaissent dans les options d\'avancement projetées, achetables au tarif normal', () => {
    const v = buildAdvancementView(ETAT, hero({ traits: [{ id: 'marque-de-khorne' }] }));
    const ids = ['assaut-feroce', 'charge-berserk', 'combat-instinctif', 'coup-puissant', 'determine', 'endurci', 'guerrier-ne', 'resistance', 'resistance-a-la-magie', 'vigilance'];
    for (const id of ids) {
      const row = v.talents.find((t) => t.talentId === id);
      expect(row, `talent ${id} absent des options projetées`).toBeTruthy();
      expect(row!.times).toBe(0);
      expect(row!.nextCost).toBe(100); // coût en PX NORMAL d'Augmentation de Carrière (première acquisition)
    }
  });
});

// EDOC 104 l.133 : « Magie des Arcanes (n'importe laquelle) » — l'emplacement `choix` de la Marque de
// Tzeentch se déplie à l'avancement sur le pool du Talent, comme le joker d'emplacement de carrière.
describe('buildAdvancementView — Marque de Tzeentch : Magie des Arcanes au choix du Domaine', () => {
  it('chaque Domaine du pool de Magie des Arcanes est une option projetée, désignée par sa spec', () => {
    const v = buildAdvancementView(ETAT, hero({ traits: [{ id: 'marque-de-tzeentch' }] }));
    const specs = v.talents.filter((t) => t.talentId === 'magie-des-arcanes').map((t) => t.spec);
    expect(specs.length).toBeGreaterThan(1);
    expect(specs).toEqual(poolDeSpecs(entreeDe('talents', 'magie-des-arcanes', cat)!, cat));
  });
});
