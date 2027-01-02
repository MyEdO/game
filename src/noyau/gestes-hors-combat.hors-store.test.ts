/**
 * LES GESTES HORS COMBAT OFFERTS PAR LE NOYAU (#4938) : un hôte désigne la cible (une rangée d'avancement, un sort, un
 * set, un patient, un lanceur et sa cible), le noyau rend le `GesteFermable`. Joué par la partie, le geste offert a son
 * effet ; refusé, son refus est la ligne que le verbe écrit au journal.
 */
import { casesDuNiveau } from '../engine/casesDeCarriere';
import { type TalentDesigne } from './monde/advancement';
import { gesteDAchatDuSort } from './partyFlow';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  buildAdvancementView,
  creerPartie,
  etatInitialDuJeu,
  fenetreDuJeu,
  gesteDeLaPanoplie,
  gesteDeDetermination,
  gesteDeSoins,
  gesteDIncantation,
  gesteDeLaisserPasserLeTemps,
  gesteDuRepos,
  gestesDeLObjet,
  simulerAchatsDeProgression,
  arena,
  MINUTES_PER_DAY,
  VERBE_DE_VALIDATION,
  type EntreesDeLaPartie,
  type EtatDeJeu,
  type Intention,
  type Partie,
  type ResultatDeLAppel,
} from './index';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import { refusDuRepos } from './ouvertureDuRepos';
import { heroDuDuel } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { createHero } from '../engine/character';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { spells } from '../data';
import { eligibleTalent } from '../engine/grimoire';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant } from '../engine/types';
import { blessuresReconciliees, poserLesBlessures } from '../engine/characteristics';
import type { SceneEntity } from './monde/scene';
import type { WorldMap } from './worldMap';
import { ditParLAppel, ouvrirLeBanc } from './banc.testkit';
import { draineCascade, naitreDOffice } from './cascade.testkit';
import { dayIndex } from '../engine/clock';
import { nomDe } from '../engine/nom';
import { caracDeProfil } from '../engine/characteristics';
import { determinationDe, varierLaReserve } from '../engine/talentEffects';
import { HORS_COMBAT } from './monde/planDuNiveau';
import { composerLeJeu } from '../hote/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';
import { estLaSceneDuBord } from './registresDuBord';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };


/** Une partie ouverte sur le groupe `party`, fermée après `jouer`. */
function avecGroupe(party: Combatant[], jouer: (partie: Partie) => void): void {
  const partie = creerPartie({ ...etatInitialDuJeu(), party, flags: {} } as EtatDeJeu, ENTREES);
  try {
    jouer(partie);
  } finally {
    partie.fermer();
  }
}

/** Joue le geste offert, tel qu'un hôte le joue : son verbe, ses arguments. */
const jouer = (partie: Partie, { verbe, args }: GesteDuNoyau): ResultatDeLAppel => partie.envoyer({ type: verbe, args } as unknown as Intention);

/** Le geste offert, refusé : rien ne change, rien ne s'écrit au journal, et le refus se dit à l'écran. */
function refuseCommeLeVerbe(partie: Partie, offre: GesteFermable | null): void {
  expect(offre?.refus, 'l’offre ne refuse pas').toBeTruthy();
  expect(ditParLAppel(partie, jouer(partie, offre!.geste)), 'l’offre et le verbe ne disent pas la même chose').toEqual({ journal: [], refus: offre!.refus });
}

const heros = (careerId: string, patch: Partial<Combatant> = {}): Combatant =>
  ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: 'H', seed: 1 }), ...patch });

describe('buildAdvancementView — chaque rangée achetable est le geste de son achat', () => {
  it('joué, le geste de la rangée achète : Caractéristique, Compétence connue et à acquérir, Talent, option d’un emplacement, Carrière', () => {
    const jouees: [string, (v: ReturnType<typeof buildAdvancementView>) => GesteFermable, (h: Combatant) => unknown][] = [
      ['Caractéristique', (v) => v.chars.find((c) => c.inCareer)!, (h) => h.charAdvances],
      ['Compétence connue', (v) => v.skills.find((s) => s.known && s.inCareer)!, (h) => h.skills],
      ['Compétence à acquérir', (v) => v.skills.find((s) => !s.known)!, (h) => h.skills],
      ['Talent', (v) => v.talents.find((r): r is TalentDesigne => !!r.geste && !r.refus)!, (h) => h.talents],
      ['Carrière', (v) => v.targets.find((c) => !c.refus)!, (h) => h.careerLevel],
    ];
    for (const [nom, rangee, lu] of jouees) {
      avecGroupe([heros('soldat', { careerLevel: 2, xp: 5000 })], (partie) => {
        const offre = rangee(buildAdvancementView(partie.etat(), partie.etat().party[0]));
        expect(offre.refus, `${nom} : témoin, l’achat est ouvert`).toBeNull();
        const avant = structuredClone(lu(partie.etat().party[0]));
        jouer(partie, offre.geste);
        expect(partie.etat().party[0].xp, `${nom} : le geste n’a rien dépensé`).toBeLessThan(5000);
        expect(lu(partie.etat().party[0]), `${nom} : le geste n’a rien acheté`).not.toEqual(avant);
      });
    }
    avecGroupe([heros('artisan', { xp: 5000 })], (partie) => {
      const emplacement = buildAdvancementView(partie.etat(), partie.etat().party[0]).talents.find((r) => r.options?.length)!;
      const option = emplacement.options!.find((o) => !o.refus && !o.owned)!;
      jouer(partie, option.geste);
      const vue = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      expect(vue.talents.find((r) => r.slotKey === emplacement.slotKey)?.geste, 'l’option jouée n’a pas désigné son emplacement').toEqual(option.geste);
    });
  });

  it('à 0 PX, le refus de chaque rangée est celui que son geste écrit au journal', () => {
    avecGroupe([heros('soldat', { careerLevel: 2, xp: 0 })], (partie) => {
      const v = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      const offres: GesteFermable[] = [
        v.chars.find((x) => x.inCareer)!,
        v.skills.find((s) => s.known && s.inCareer)!,
        v.skills.find((s) => !s.known)!,
        v.talents.find((r): r is TalentDesigne => !!r.geste)!,
        v.targets[0],
      ];
      for (const offre of offres) refuseCommeLeVerbe(partie, offre);
      expect(partie.etat().party[0].xp).toBe(0);
    });
  });

  it('la Compétence de carrière à acquérir porte la remise du Talent qui l’ajoute : ouverte à son coût remisé, son geste l’achète à ce coût (LDB 10)', () => {
    const base = heros('emissaire', { careerLevel: 2 });
    const emissaire = { ...base, talents: [...base.talents, { talentId: 'artiste', spec: 'ecriture', times: 1 }], xp: 0 };
    const art = (h: Combatant) => buildAdvancementView(HORS_COMBAT, h).skills.find((s) => !s.known && s.skill.id === 'art' && s.skill.spec === 'ecriture')!;
    const cout = art(emissaire).nextCost!;
    expect(cout, 'témoin : la remise abaisse le coût de la 1re Augmentation').toBe(5);
    avecGroupe([{ ...emissaire, xp: cout }], (partie) => {
      const rangee = art(partie.etat().party[0]);
      expect(rangee.refus).toBeNull();
      jouer(partie, rangee.geste);
      const h = partie.etat().party[0];
      expect([h.xp, h.skills.find((s) => s.id === 'art' && s.spec === 'ecriture')?.advances]).toEqual([0, 1]);
    });
  });

  it('la Compétence d’un emplacement à désigner, désigné ou non, pas encore apprise, est à acquérir : son geste l’achète', () => {
    const soldat = heros('soldat', { careerLevel: 2, xp: 5000 });
    const ouvert = buildAdvancementView(HORS_COMBAT, soldat).skillSlotsOpen.find((r) => r.options.some((o) => !o.ownedAdvances))!;
    const { skill, geste, refus } = ouvert.options.find((o) => !o.ownedAdvances)!;
    const apprise = (h: Combatant) => h.skills.find((s) => s.id === skill.id && s.spec === skill.spec)?.advances;
    expect(refus, 'témoin : l’option de l’emplacement non désigné est ouverte').toBeNull();
    avecGroupe([soldat], (partie) => {
      jouer(partie, geste);
      expect(apprise(partie.etat().party[0]), 'l’option jouée n’a pas acheté sa Compétence').toBe(1);
    });
    const designe = { ...soldat, careerSlotChoices: { soldat: { [ouvert.slotKey]: `${skill.id}|${skill.spec}` } } };
    avecGroupe([designe], (partie) => {
      const vue = buildAdvancementView(partie.etat(), partie.etat().party[0]);
      expect(vue.skillSlotsOpen.some((r) => r.slotKey === ouvert.slotKey), 'témoin : l’emplacement est désigné').toBe(false);
      const rangee = vue.skills.find((s) => !s.known && s.skill.id === skill.id && s.skill.spec === skill.spec)!;
      expect(rangee?.refus, 'la Compétence désignée n’est pas offerte').toBeNull();
      jouer(partie, rangee.geste);
      expect(apprise(partie.etat().party[0])).toBe(1);
    });
  });

  it('un emplacement « A ou B » non désigné propose ses deux Compétences, et elles seules (Alchimiste, Métier (Forgeron) ou Métier (Orfèvre))', () => {
    const alchimiste = heros('alchimiste', { careerLevel: 2, xp: 0 });
    const emplacement = buildAdvancementView(HORS_COMBAT, alchimiste).skillSlotsOpen.find((r) => r.options.some((o) => o.skill.id === 'metier'))!;
    expect(emplacement.options.map((o) => o.skill)).toEqual([{ id: 'metier', spec: 'forgeron' }, { id: 'metier', spec: 'orfevre' }]);
    avecGroupe([alchimiste], (partie) => refuseCommeLeVerbe(partie, emplacement.options[0]));
  });

  it('l’option d’un joker déjà possédée au bout de la table des coûts : son refus est celui que le verbe écrit (Érudit 5e, Savoir (Empire) à 75)', () => {
    const base = heros('erudit-5e', { careerLevel: 4 });
    const savant = { ...base, xp: 100000, progression: '5e' as const, skills: [...base.skills.filter((s) => s.id !== 'savoir'), { id: 'savoir', spec: 'empire', characteristic: 'intelligence' as const, advances: 75 }] };
    avecGroupe([savant], (partie) => {
      const option = buildAdvancementView(partie.etat(), partie.etat().party[0]).skillSlotsOpen.flatMap((r) => r.options).find((o) => o.skill.id === 'savoir' && o.skill.spec === 'empire');
      refuseCommeLeVerbe(partie, option ?? null);
    });
  });

});

describe('simulerAchatsDeProgression', () => {
  it('rejoue la désignation d’Artiste, la remise sur Art et les achats suivants jusqu’au premier refus. AA 10 l.290-294 ; LDB 10 l.70', () => {
    avecGroupe([heros('cartographe', { xp: 130, talents: [], skills: [], charAdvances: {}, careerSlotChoices: {} })], (partie) => {
      const etat = partie.etat();
      const initial = etat.party[0];
      const avant = structuredClone(initial);
      const vue = buildAdvancementView(etat, initial);
      const artiste = vue.talents.flatMap((r) => r.options ?? [])
        .find(({ geste }) => geste.args[1].id === 'artiste' && geste.args[1].spec === 'cartographie')!;
      const art = vue.skills.find((r) => r.skill.id === 'art' && r.skill.spec === 'cartographie')!;
      const dexterite = vue.chars.find((r) => r.key === 'dexterite')!;
      expect(art.nextCost).toBe(10);
      const achats = [artiste.geste, art.geste, dexterite.geste];
      const simule = simulerAchatsDeProgression(etat, initial, [...achats, dexterite.geste, art.geste]);

      expect(simule.couts).toEqual([100, 5, 25]);
      expect(simule.refus).not.toBeNull();
      expect(initial).toEqual(avant);
      for (const geste of achats) jouer(partie, geste);
      const apresAchats = partie.etat().party[0];
      expect(apresAchats.xp).toBe(0);
      expect(buildAdvancementView(partie.etat(), apresAchats).talents
        .find((r) => r.talentId === 'artiste')?.geste).toEqual(artiste.geste);
      expect(ditParLAppel(partie, jouer(partie, dexterite.geste))).toEqual({ journal: [], refus: simule.refus });
      expect(simule.heros).toEqual(partie.etat().party[0]);
    });
  });

  it('rend les effets d’acquisition, les Blessures et les cases du Soldat 5e, puis le refus du Maxi. CRB 021 l.722-724 ; CRB 045 l.54, l.62', () => {
    const soldat = heros('soldat-5e', { careerLevel: 3, progression: '5e', xp: 1000, talents: [], charAdvances: {}, casesDeCarriere: {} });
    soldat.characteristics = { ...soldat.characteristics, endurance: 29 };
    const blessures = blessuresReconciliees(soldat);
    poserLesBlessures(soldat, { ...blessures, current: blessures.max - 2 });
    avecGroupe([soldat], (partie) => {
      const etat = partie.etat();
      const initial = etat.party[0];
      const vue = buildAdvancementView(etat, initial);
      const talent = vue.talents.find((r): r is TalentDesigne => r.talentId === 'guerrier-ne')!;
      const endurance = vue.chars.find((r) => r.key === 'endurance')!;
      const achats = [endurance.geste, talent.geste];
      const simule = simulerAchatsDeProgression(etat, initial, [...achats, talent.geste, endurance.geste]);

      expect(simule.couts).toEqual([125, 100]);
      expect(simule.heros.xp).toBe(775);
      expect(simule.heros.wounds.max).toBeGreaterThan(initial.wounds.max);
      expect(simule.heros.wounds.max - simule.heros.wounds.current).toBe(2);
      expect(caracDeProfil(simule.heros, 'capacite-de-combat')).toBe(caracDeProfil(initial, 'capacite-de-combat') + 5);
      expect(casesDuNiveau(simule.heros, 'soldat-5e', 3)).toBe(2);
      for (const geste of achats) jouer(partie, geste);
      const apres = partie.etat();
      const offresApres = buildAdvancementView(apres, apres.party[0]);
      const refusDuMaxi = offresApres.talents.find((r) => r.talentId === 'guerrier-ne')!.refus;
      expect(refusDuMaxi).not.toBeNull();
      expect(offresApres.chars.find((r) => r.key === 'endurance')!.refus).toBeNull();
      expect(simule.refus).toEqual(refusDuMaxi);
      expect(ditParLAppel(partie, jouer(partie, talent.geste))).toEqual({ journal: [], refus: refusDuMaxi });
      expect(simule.heros).toEqual(partie.etat().party[0]);
    });
  });

  it('offre et achète Chant inconnu quand Oreille absolue l’ajoute à la carrière. LDB 10 l.887', () => {
    avecGroupe([heros('soldat', { talents: [{ talentId: 'oreille-absolue', times: 1 }], skills: [], xp: 10 })], (partie) => {
      const etat = partie.etat();
      const initial = etat.party[0];
      const offre = buildAdvancementView(etat, initial).skills
        .find((r) => r.skill.id === 'divertissement' && r.skill.spec === 'chant')!;
      expect(offre).toMatchObject({ known: false, inCareer: true, dansUnEmplacement: false, nextCost: 10, refus: null });
      const simule = simulerAchatsDeProgression(etat, initial, [offre.geste]);
      jouer(partie, offre.geste);
      expect(simule).toMatchObject({ couts: [10], refus: null });
      expect(simule.heros).toEqual(partie.etat().party[0]);
      expect(simule.heros.skills).toContainEqual(expect.objectContaining({ id: 'divertissement', spec: 'chant', advances: 1 }));
    });
  });
});

describe('gesteDAchatDuSort — apprendre un sort désigné', () => {
  /** Un sorcier à Magie mineure, deux sorts offerts à la prise, deux sorts mineurs déjà connus : le suivant coûte 50 PX (LDB 10 l.711-715). */
  const sorcier = (xp: number): Combatant => {
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 707, careerTalent: { id: 'magie-mineure' } });
    w.spells = ['flechette', 'choc'];
    w.characteristics['force-mentale'] = 25;
    w.talents = w.talents.map((x) => (x.talentId === 'magie-mineure' ? { ...x, sortsOfferts: 2 } : x));
    return { ...w, xp };
  };

  it('joué, le geste offert apprend le sort contre ses PX', () => {
    avecGroupe([sorcier(60)], (partie) => {
      const offre = gesteDAchatDuSort(partie.etat(), partie.etat().party[0].id, 'drain')!;
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(partie.etat().party[0].spells).toContain('drain');
      expect(partie.etat().party[0].xp).toBe(10);
    });
  });

  it('PX insuffisants, sort déjà connu, sort introuvable : le refus de l’offre est celui du verbe', () => {
    avecGroupe([sorcier(10)], (partie) => {
      const w = partie.etat().party[0];
      expect(gesteDAchatDuSort(partie.etat(), w.id, 'drain')!.refus).toEqual({ motif: 'pxInsuffisantsDuHeros', qui: nomDe(w), cout: 50 });
      for (const sort of ['drain', 'choc', 'sort-inconnu']) refuseCommeLeVerbe(partie, gesteDAchatDuSort(partie.etat(), w.id, sort));
      expect(partie.etat().party[0].spells).toEqual(['flechette', 'choc']);
    });
  });

  it('Magie du Chaos au Maxi : la prise payée hors de son Domaine épuise le Talent, et le sort suivant est refusé comme le verbe le refuse (LDB 10 l.701-705)', () => {
    const domaine = (entreeDe('gods', 'nurgle', catalogueDuProcessus())?.chaosSpells ?? []);
    const w = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 707 }), spells: [], xp: 1000 };
    w.talents = [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }];
    const horsDomaine = spells.find((sp) => !domaine.includes(sp.id) && eligibleTalent(w, sp)?.kind === 'chaos')!.id;
    avecGroupe([w], (partie) => {
      const premiere = gesteDAchatDuSort(partie.etat(), w.id, horsDomaine)!;
      expect(premiere.refus).toBeNull();
      jouer(partie, premiere.geste);
      expect(partie.etat().party[0].spells, 'témoin : la 1re prise est apprise').toEqual([horsDomaine]);
      const xp = partie.etat().party[0].xp;
      const offre = gesteDAchatDuSort(partie.etat(), w.id, domaine[0])!;
      expect(offre.refus).toEqual({ motif: 'talentMax' });
      refuseCommeLeVerbe(partie, offre);
      expect(partie.etat().party[0].xp).toBe(xp);
      expect(partie.etat().party[0].spells).not.toContain(domaine[0]);
    });
  });
});

describe('un Rituel par la Magie du Chaos (VDM 12 l.23-25)', () => {
  it('ne coûte que ses PX : ni prise du Talent, ni Corruption, le Talent au Maxi, et la prise gratuite reste due', () => {
    const w = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 707 }), spells: [], xp: 1000, corruption: 0 };
    w.talents = [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }];
    const domaine = (entreeDe('gods', 'nurgle', catalogueDuProcessus())?.chaosSpells ?? []);
    avecGroupe([w], (partie) => {
      const lu = () => partie.etat().party[0];
      partie.envoyer({ type: 'acheterLeSort', args: [w.id, 'creer-un-familier'] });
      expect([lu().spells, lu().xp, lu().corruption, lu().talents]).toEqual([['creer-un-familier'], 750, 0, w.talents]);
      partie.envoyer({ type: 'acheterLeSort', args: [w.id, domaine[0]] });
      expect([lu().spells, lu().xp, lu().corruption, lu().talents]).toEqual([['creer-un-familier', domaine[0]], 750, 1, w.talents]);
      partie.envoyer({ type: 'acheterLeSort', args: [w.id, 'art-de-la-malediction'] });
      expect([lu().spells!.length, lu().xp, lu().corruption]).toEqual([3, 650, 1]);
    });
  });
});

describe('gesteDeLaPanoplie et gestesDeLObjet(…, setId) — le set désigné par son id', () => {
  /** Un soldat à un set d'armes de plus (`creerLaPanoplie`), et l'un de ses sets vides hors de l'actif. */
  function deuxSets(jouerAvec: (partie: Partie, heros: Combatant, neuf: string) => void): void {
    avecGroupe([heros('soldat')], (partie) => {
      const id = partie.etat().party[0].id;
      partie.envoyer({ type: 'creerLaPanoplie', args: [id] });
      const h = partie.etat().party[0];
      jouerAvec(partie, h, h.loadouts!.find((l) => l.id !== h.activeLoadoutId && !l.main)!.id);
    });
  }

  it('joué, le geste offert prend le set désigné', () => {
    deuxSets((partie, h, neuf) => {
      const offre = gesteDeLaPanoplie(partie.etat(), h.id, neuf)!;
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(partie.etat().party[0].activeLoadoutId).toBe(neuf);
    });
  });

  it('un set introuvable : le refus de l’offre est celui du verbe', () => {
    deuxSets((partie, h) => {
      refuseCommeLeVerbe(partie, gesteDeLaPanoplie(partie.etat(), h.id, 'set-inconnu'));
      expect(partie.etat().party[0].activeLoadoutId).toBe(h.activeLoadoutId);
    });
  });

  it('`mains` vise le set désigné, sans repli sur l’actif : joué, son geste garnit CE set', () => {
    deuxSets((partie, h, neuf) => {
      const arme = h.items!.find((i) => i.kind === 'melee')!;
      const gestes = gestesDeLObjet(partie.etat(), h.id, arme.uid, neuf)!;
      expect(gestes.mains!.set).toBe(neuf);
      expect(gestes.mains!.main.refus).toBeNull();
      jouer(partie, gestes.mains!.main.geste);
      expect(partie.etat().party[0].loadouts!.find((l) => l.id === neuf)!.main).toBe(arme.uid);
      expect(gestesDeLObjet(partie.etat(), h.id, arme.uid, 'set-inconnu')!.mains, 'un set inconnu retombe sur l’actif').toBeNull();
    });
  });
});

describe('gesteDeSoins — soigner un patient désigné', () => {
  it('joué, le geste offert ouvre l’infirmerie sur le patient ; un patient indemne : le refus de l’offre est celui du verbe', () => {
    const blesse = { ...heros('soldat'), id: 'blesse' };
    const indemne = { ...heros('soldat'), id: 'indemne' };
    indemne.skills = [...indemne.skills, { id: 'guerison', characteristic: 'intelligence', advances: 10 }];
    poserLesBlessures(blesse, { ...blesse.wounds, current: 1 });
    avecGroupe([blesse, indemne], (partie) => {
      refuseCommeLeVerbe(partie, gesteDeSoins(partie.etat(), 'indemne'));
      expect(partie.etat().medic).toBeFalsy();
      const offre = gesteDeSoins(partie.etat(), 'blesse');
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(partie.etat().medic?.patientId).toBe('blesse');
    });
  });
});

describe('gesteDIncantation — incanter hors combat sur une cible désignée', () => {
  const SORT = 'benediction-de-puissance';
  /** Un prêtre de Sigmar Béni qui connaît `SORT` (LDB 41), et un compagnon. */
  const groupe = (beni: boolean): Combatant[] => {
    const p = { ...herosDeScenario(idsDeTest, 'pretre'), id: 'p' };
    p.talents = [...p.talents.filter((x) => x.talentId !== 'beni'), ...(beni ? [{ talentId: 'beni', spec: 'sigmar', times: 1 }] : [])];
    p.spells = [...(p.spells ?? []), SORT];
    return [p, { ...heros('soldat'), id: 'c' }];
  };

  it('joué, le geste offert ouvre l’incantation sur la cible désignée', () => {
    avecGroupe(groupe(true), (partie) => {
      const offre = gesteDIncantation(partie.etat(), 'p', SORT, 'c')!;
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(incantationEnCours(partie.etat())).toMatchObject({ casterId: 'p', targetId: 'c', spellId: SORT });
    });
  });

  it('sans le Talent Béni, ou sur une cible hors du groupe : le refus de l’offre est celui du verbe', () => {
    avecGroupe(groupe(false), (partie) => {
      refuseCommeLeVerbe(partie, gesteDIncantation(partie.etat(), 'p', SORT, 'c'));
      expect(gesteDIncantation(partie.etat(), 'p', SORT, 'inconnu')!.refus).toEqual({ motif: 'cibleAbsente', id: 'inconnu' });
      refuseCommeLeVerbe(partie, gesteDIncantation(partie.etat(), 'p', SORT, 'inconnu'));
      expect(incantationEnCours(partie.etat())).toBeFalsy();
    });
  });
});

describe('un héros hors d’état d’agir n’accomplit aucun geste hors combat (LDB 16 l.113, l.125 ; #7580)', () => {
  const SORT = 'benediction-de-puissance', ARCANE = 'carreau';
  const refusDuVerbe = (partie: Partie, verbe: string, ...args: unknown[]) => ditParLAppel(partie, partie.envoyer({ type: verbe, args } as unknown as Intention)).refus;
  const groupeDe = (etat: Partial<Combatant>): Combatant[] => {
    const p = { ...herosDeScenario(idsDeTest, 'pretre'), id: 'p' };
    p.talents = [...p.talents.filter((x) => x.talentId !== 'beni'), { talentId: 'beni', spec: 'sigmar', times: 1 }];
    const objet = (id: string, uid: string) => ({ ...itemFromTrappingById(id, idsDeTest)!, uid });
    poserLInventaire(p, [objet('potion-de-guerison', 'potion'), { ...objet('dague', 'hantee'), qualities: [{ id: 'farfadet-captif' }] }]);
    return [{ ...p, spells: [SORT, ARCANE], wounds: { ...p.wounds, current: 1 }, focus: { spell: ARCANE, dr: 2 }, ...etat }, { ...heros('soldat'), id: 'c' }];
  };
  it.each<[string, Partial<Combatant>]>([['mort', { dead: true }], ['Inconscient', { conditions: [{ id: 'inconscient', value: 1 }] }]])('%s', (_etat, hors) => {
    avecGroupe(groupeDe(hors), (partie) => {
      const motif = { motif: 'unableToAct' };
      const gestes = gestesDeLObjet(partie.etat(), 'p', 'potion')!;
      const hantee = gestesDeLObjet(partie.etat(), 'p', 'hantee')!;
      for (const offre of [gesteDIncantation(partie.etat(), 'p', SORT, 'c')!, gestes.utiliser as GesteFermable, hantee.liberer!]) {
        expect(offre.refus).toEqual(motif);
        refuseCommeLeVerbe(partie, offre);
      }
      expect(refusDuVerbe(partie, 'focaliserLeSort', 'p', ARCANE)).toEqual(motif);
      expect(refusDuVerbe(partie, 'quitterLaFocalisation', 'p')).toEqual(motif);
      expect(refusDuVerbe(partie, 'dissiperLeSort', 'p', ARCANE, 'c')).toEqual(motif);
      expect(refusDuVerbe(partie, 'jouerALaTaverne', 'p', { gameId: 'dominos', opponent: { nature: 'heros', id: 'c' } })).toMatchObject({ motif: 'nonTentable', qui: nomDe(partie.etat().party[0]) });
      expect(gestes.donner!.refus, 'sa potion se prend encore dans son sac').toBeNull();
      jouer(partie, gestes.donner!.choix[0].geste);
      expect(partie.etat().party[1].items!.map((x) => x.uid)).toContain('potion');
    });
  });
  it('en état d’agir, il use de sa potion et libère l’occupant', () => {
    avecGroupe(groupeDe({}), (partie) => {
      expect([(gestesDeLObjet(partie.etat(), 'p', 'potion')!.utiliser as GesteFermable).refus, gestesDeLObjet(partie.etat(), 'p', 'hantee')!.liberer!.refus]).toEqual([null, null]);
    });
  });
});

describe('gesteDeDetermination — dépenser la Détermination hors combat pour retirer un État désigné', () => {
  const aTerre = (points: number): Combatant => {
    const h = heros('soldat');
    varierLaReserve(h, 'determination', points - determinationDe(h));
    return { ...h, conditions: [...h.conditions, { id: 'a-terre', value: 1 }] };
  };
  const porteATerre = (h: Combatant) => h.conditions.some((c) => c.id === 'a-terre');
  it('joué, le geste offert retire l’État contre un point ; sans Détermination, le refus de l’offre est celui du verbe (LDB 17 l.61)', () => {
    avecGroupe([aTerre(1)], (partie) => {
      const offre = gesteDeDetermination(partie.etat(), partie.etat().party[0].id, 'retirerUnEtat', 'a-terre')!;
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(porteATerre(partie.etat().party[0]), 'le geste n’a pas retiré l’État').toBe(false);
    });
    avecGroupe([aTerre(0)], (partie) => {
      refuseCommeLeVerbe(partie, gesteDeDetermination(partie.etat(), partie.etat().party[0].id, 'retirerUnEtat', 'a-terre'));
      expect(porteATerre(partie.etat().party[0])).toBe(true);
    });
  });
});

describe('VERBE_DE_VALIDATION — la validation d’une fenêtre, désignée sans nommer son verbe', () => {
  it('le début du Round offre sa validation ; jouée, la fenêtre se ferme', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES);
    try {
      partie.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
      naitreDOffice(() => partie.etat());
      const fenetre = fenetreDuJeu(partie.etat() as never)!;
      const validation = fenetre.gestes.find((g) => g.verbe === VERBE_DE_VALIDATION)!;
      expect(validation.fenetre).toBe(fenetre.cle);
      partie.envoyer({ type: validation.verbe, args: [validation.fenetre] } as unknown as Intention);
      expect(fenetreDuJeu(partie.etat() as never)?.cle).not.toBe(fenetre.cle);
    } finally {
      partie.fermer();
    }
  });
});

describe('gesteDuRepos et gesteDeLaisserPasserLeTemps — la nuit et le jour qui passent, hors combat', () => {
  /** Une Colique déclarée, `jours` jours de Durée. LDB 20 */
  const colique = (jours: number) => ({ id: 'colique-de-test', phase: 'active' as const, symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: jours * MINUTES_PER_DAY, durationMinutes: jours * MINUTES_PER_DAY });
  const malade = (): Combatant => ({ ...heros('soldat'), id: 'malade', diseases: [colique(10)] });
  const soignant = (): Combatant => {
    const h = { ...heros('soldat'), id: 'soignant' };
    h.skills = [...h.skills, { id: 'guerison', characteristic: 'intelligence', advances: 10 }];
    return h;
  };
  const dureeDe = (partie: Partie) => partie.etat().party.find((h) => h.id === 'malade')!.diseases![0].minutesLeft;
  /** Une partie lancée sur une place dégagée, en exploration, ses `entites` posées et son offre de repos `rest`, fermée
   *  après `jouer`. */
  function surLaPlace(party: Combatant[], jouer: (partie: Partie) => void, entites: SceneEntity[] = [], rest?: { maison: true }): void {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES);
    const place = arena({ id: 'place', label: 'Place' });
    try {
      partie.lancer({ party, scene: { ...place, entities: [...place.entities, ...entites], ...(rest ? { rest } : {}) }, projet: null });
      naitreDOffice(() => partie.etat());
      jouer(partie);
    } finally {
      partie.fermer();
    }
  }

  it('hors de toute scène, pas de repos : le refus de l’offre est celui du verbe, et rien ne s’ouvre', () => {
    avecGroupe([malade()], (partie) => {
      refuseCommeLeVerbe(partie, gesteDuRepos(partie.etat()));
      expect(refusDuRepos(partie.etat())).toEqual({ motif: 'sansRepos' });
      expect(partie.etat().pendingRest).toBeFalsy();
    });
  });

  it('joué sur une place, le geste offert ouvre la nuit au camp ; la nuit à régler ferme le repos et le temps qui passe', () => {
    surLaPlace([malade()], (partie) => {
      const offre = gesteDuRepos(partie.etat());
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(partie.etat().pendingRest?.places.camp).toBe(true);
      refuseCommeLeVerbe(partie, gesteDuRepos(partie.etat()));
      refuseCommeLeVerbe(partie, gesteDeLaisserPasserLeTemps(partie.etat(), MINUTES_PER_DAY));
    });
  });

  it('en combat, ni repos ni temps qui passe : chaque refus est celui que le verbe affiche', () => {
    const partie = creerPartie(etatInitialDuJeu(), ENTREES);
    try {
      partie.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
      naitreDOffice(() => partie.etat());
      const heure = partie.etat().gameTime;
      for (const offre of [gesteDuRepos(partie.etat()), gesteDeLaisserPasserLeTemps(partie.etat(), MINUTES_PER_DAY)]) {
        expect(offre.refus, 'l’offre ne refuse pas').toBeTruthy();
        jouer(partie, offre.geste);
        expect(partie.etat().refus?.raison, 'l’offre et le verbe ne disent pas la même chose').toEqual(offre.refus);
      }
      expect(partie.etat().pendingRest).toBeFalsy();
      expect(partie.etat().gameTime).toBe(heure);
    } finally {
      partie.fermer();
    }
  });

  it('un jour passe : l’horloge avance d’un jour, la maladie veillée par un autre que le patient perd deux jours (LDB 09 l.265, LDB 20)', () => {
    surLaPlace([malade(), soignant()], (partie) => {
      refuseCommeLeVerbe(partie, gesteDeLaisserPasserLeTemps(partie.etat(), 0));
      refuseCommeLeVerbe(partie, gesteDeLaisserPasserLeTemps(partie.etat(), 1.5));
      const [heure, duree] = [partie.etat().gameTime, dureeDe(partie)];
      const offre = gesteDeLaisserPasserLeTemps(partie.etat(), MINUTES_PER_DAY);
      expect(offre.refus).toBeNull();
      jouer(partie, offre.geste);
      expect(partie.etat().gameTime).toBe(heure + MINUTES_PER_DAY);
      expect(dureeDe(partie)).toBe(duree - 2 * MINUTES_PER_DAY);
    });
  });

  /** Un personnage de la scène à Guérison sur sa fiche, qui veille les malades si `veille`. */
  const soeur = (veille: boolean): SceneEntity => ({
    kind: 'personnage', id: 'soeur', pos: { x: 8, y: 5 }, ...(veille ? { veilleLesMalades: true as const } : {}),
    statblock: { type: 'statblock', label: 'Sœur Hilda', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 55 }] },
  });

  it('un jour passe pour le malade seul, veillé par un personnage de la scène : sa maladie perd deux jours (LDB 09 l.265)', () => {
    surLaPlace([malade()], (partie) => {
      const duree = dureeDe(partie);
      jouer(partie, gesteDeLaisserPasserLeTemps(partie.etat(), MINUTES_PER_DAY).geste);
      expect(dureeDe(partie)).toBe(duree - 2 * MINUTES_PER_DAY);
    }, [soeur(true)]);
  });

  it('un personnage de la scène à Guérison qui ne veille pas les malades ne les soigne pas : la maladie perd un jour', () => {
    surLaPlace([malade()], (partie) => {
      const duree = dureeDe(partie);
      jouer(partie, gesteDeLaisserPasserLeTemps(partie.etat(), MINUTES_PER_DAY).geste);
      expect(dureeDe(partie)).toBe(duree - MINUTES_PER_DAY);
    }, [soeur(false)]);
  });

  it('une nuit à l’hospice, veillé par un personnage de la scène : la maladie perd le temps de la nuit et un jour de soins (LDB 09 l.265)', () => {
    surLaPlace([malade()], (partie) => {
      const [heure, duree] = [partie.etat().gameTime, dureeDe(partie)];
      jouer(partie, gesteDuRepos(partie.etat()).geste);
      expect(partie.etat().pendingRest?.places.maison).toBe(true);
      for (let n = 0; n < 50 && fenetreDuJeu(partie.etat() as never); n++) {
        const fenetre = fenetreDuJeu(partie.etat() as never)!;
        const validation = fenetre.gestes.find((g) => g.verbe === VERBE_DE_VALIDATION)!;
        partie.envoyer({ type: validation.verbe, args: [validation.fenetre] } as unknown as Intention);
      }
      expect(fenetreDuJeu(partie.etat() as never), 'la nuit n’est pas réglée jusqu’au bout').toBeFalsy();
      expect(dureeDe(partie)).toBe(duree - (partie.etat().gameTime - heure) - MINUTES_PER_DAY);
    }, [soeur(true)], { maison: true });
  });

  /** Un projet de deux scènes, la place `place` (entrée) et l'hospice `hospice` veillé par la sœur, chacune au lieu de sa
   *  carte, reliées par une route de `km` kilomètres, à pied ou par `mer` (le groupe à bord d'une cogue) ; chargé sur le
   *  banc pour le groupe `party`, la partie ouverte sur `entree`. */
  function projetDeLHospice(party: Combatant[], entree: 'place' | 'hospice', km = 12, mode: 'pied' | 'mer' = 'pied') {
    const banc = ouvrirLeBanc();
    const place = arena({ id: 'place', label: 'Place' });
    const hospice = arena({ id: 'hospice', label: 'Hospice' });
    const carte: WorldMap = {
      id: 'c', label: 'c',
      places: [
        { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'hospice' } },
        { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'place' } },
      ],
      routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km, modes: [mode], perilDie: 0, ...(mode === 'mer' ? { voie: { id: 'maritime' as const }, seaHeading: 'est' as const } : {}) }],
    };
    banc.setState({ party });
    banc.getState().chargerLeProjet({ scenes: [place, { ...hospice, entities: [...hospice.entities, soeur(true)] }], entryId: entree, worldMap: carte, projet: null });
    if (mode === 'mer') banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), waterLitres: 1000, crew: [{ role: 'mousse', count: 15 }] } });
    const duree = () => banc.getState().party.find((h) => h.id === 'malade')!.diseases![0].minutesLeft;
    const unJour = () => { banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY); draineCascade(banc.getState); };
    return { banc, duree, unJour };
  }

  it('entré à l’hospice en cours de journée : le jour partiel n’est pas veillé, le jour complet l’est (LDB 09 l.265)', () => {
    const { banc, duree, unJour } = projetDeLHospice([malade()], 'place');
    banc.getState().quitterLaScene('hospice');
    naitreDOffice(banc.getState);
    expect(banc.getState().enSceneDepuis).toBe(banc.getState().gameTime);
    const d0 = duree();
    unJour();
    expect(duree(), 'le jour de l’entrée n’est pas complet').toBe(d0 - MINUTES_PER_DAY);
    unJour();
    expect(duree(), 'le jour suivant passé entier à l’hospice').toBe(d0 - 3 * MINUTES_PER_DAY);
  });

  it('les jours rattrapés d’avant l’entrée à l’hospice ne sont pas veillés', () => {
    const { banc, duree, unJour } = projetDeLHospice([malade()], 'place');
    const d0 = duree();
    banc.getState().avancerLHorloge(2 * MINUTES_PER_DAY);
    banc.getState().quitterLaScene('hospice');
    naitreDOffice(banc.getState);
    unJour();
    expect(duree()).toBe(d0 - 3 * MINUTES_PER_DAY);
  });

  it('parti de l’hospice sur la route : le groupe ne s’y tient plus, la maladie ne perd que le temps écoulé', () => {
    const { banc, duree } = projetDeLHospice([malade()], 'hospice', 40);
    expect(banc.getState().enSceneDepuis).not.toBeNull();
    const [d0, t0, jour] = [duree(), banc.getState().gameTime, dayIndex(banc.getState().gameTime)];
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(banc.getState().enSceneDepuis).toBeNull();
    draineCascade(banc.getState);
    expect(banc.getState().pendingRest, 'la marche du jour finit au camp').toBeTruthy();
    banc.getState().fenetreValider('repos');
    draineCascade(banc.getState);
    expect(dayIndex(banc.getState().gameTime) - jour, 'la nuit au camp franchit un jour').toBe(1);
    expect(duree()).toBe(d0 - (banc.getState().gameTime - t0));
  });

  it('parti de l’hospice en traversée rapide : le groupe se tient à son bord, où nul ne soigne, la maladie ne perd qu’un jour par jour de mer', () => {
    const { banc, duree } = projetDeLHospice([malade()], 'hospice', 550, 'mer');
    expect(banc.getState().enSceneDepuis).not.toBeNull();
    const [d0, jour] = [duree(), dayIndex(banc.getState().gameTime)];
    banc.getState().partirEnVoyage('r1', 'mer', { fast: true });
    expect(banc.getState().travelPlan?.sea?.fast, 'la traversée rapide n’a pas appareillé').toBeTruthy();
    expect(estLaSceneDuBord(banc.getState(), banc.getState().scene?.id), 'le groupe n’est pas à son bord').toBe(true);
    draineCascade(banc.getState);
    const jours = dayIndex(banc.getState().gameTime) - jour;
    expect(jours, 'la traversée franchit plusieurs jours').toBeGreaterThan(1);
    expect(duree()).toBe(d0 - jours * MINUTES_PER_DAY);
  });

  it('entré à l’hospice en pleine route : la scène traversée ne tient pas le groupe, la maladie ne perd que le temps écoulé', () => {
    const { banc, duree } = projetDeLHospice([malade()], 'place', 200);
    banc.getState().partirEnVoyage('r1', 'pied');
    banc.getState().quitterLaScene('hospice');
    naitreDOffice(banc.getState);
    expect(banc.getState().travelPlan, 'le groupe n’est plus en route').toBeTruthy();
    expect(banc.getState().scene?.id).toBe('hospice');
    expect(banc.getState().enSceneDepuis).toBeNull();
    const [d0, t0, jour] = [duree(), banc.getState().gameTime, dayIndex(banc.getState().gameTime)];
    for (let n = 0; n < 4 && banc.getState().travelPlan; n++) {
      draineCascade(banc.getState);
      if (banc.getState().pendingRest) banc.getState().fenetreValider('repos');
      draineCascade(banc.getState);
    }
    const jours = dayIndex(banc.getState().gameTime) - jour;
    expect(jours, 'la route franchit au moins un jour').toBeGreaterThan(0);
    expect(duree()).toBe(d0 - (banc.getState().gameTime - t0));
  });

  it('revenu au lieu de l’hospice sans être entré ailleurs, « Explorer » l’y tient de nouveau : le jour complet est veillé (LDB 09 l.265)', () => {
    const { banc, duree, unJour } = projetDeLHospice([malade()], 'hospice');
    banc.setState({ ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('pa') }), lieuOuvert: true, enSceneDepuis: null, travelPlan: null });
    banc.getState().fenetreFermer('ecranDuLieu');
    expect(banc.getState().scene?.id).toBe('hospice');
    expect(banc.getState().enSceneDepuis).toBe(banc.getState().gameTime);
    const d0 = duree();
    unJour();
    expect(duree(), 'le jour du retour n’est pas complet').toBe(d0 - MINUTES_PER_DAY);
    unJour();
    expect(duree(), 'le jour suivant passé entier à l’hospice').toBe(d0 - 3 * MINUTES_PER_DAY);
  });

  it('un jour passe pour le malade seul : il ne se soigne pas lui-même, sa maladie perd un jour', () => {
    surLaPlace([{ ...malade(), skills: [...malade().skills, { id: 'guerison', characteristic: 'intelligence', advances: 10 }] }], (partie) => {
      const duree = dureeDe(partie);
      jouer(partie, gesteDeLaisserPasserLeTemps(partie.etat(), MINUTES_PER_DAY).geste);
      expect(dureeDe(partie)).toBe(duree - MINUTES_PER_DAY);
    });
  });
});
