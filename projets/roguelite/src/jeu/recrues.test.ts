import { equipementManquant } from '../../../../src/noyau/monde/planDuNiveau';
import { describe, expect, it } from 'vitest';
import {
  acheter,
  acheterUneArmure,
  ameliorer,
  candidatsAuPalier,
  dieuDe,
  identiteDuProfil,
  nouvellePartie,
  offresDeCarriere,
  panoplie,
  recrue,
  roleDe,
  voieDe,
  PROFILS,
  ROLES,
  TAILLE_DU_GROUPE,
  type Coeur,
  type PartieDuRoguelite,
  type Heros,
} from './index';
import { porterAuNiveau, progression } from '../noyau';
import { carriereSousLEdition, coeurDeLaPartie, pasDuPlan, planDe } from '../../../../src/noyau';
import { couronnes, poserLaBourse, poserLesTrophees } from './bourse.testkit';
import { duProfil } from './groupe.testkit';
import { sourceDeLaGraine } from '../noyau';

const profilDe = (id: string) => PROFILS.find((p) => p.id === id)!;
/** Une partie au relais `palier`, bâti par le jeu (`ameliorer`), sous le cœur `coeur` (absent : celui du jeu). */
function auRelais(graine: number, palier: number, coeur?: Coeur): PartieDuRoguelite {
  const e = nouvellePartie(graine, coeur);
  poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
  for (let i = 0; i < palier; i++) expect(ameliorer(e, 'relais')).toBeNull();
  return e;
}

describe('recrues du relais', () => {
  it.each((['4e', '5e'] as const).flatMap((coeur) => [1, 2, 3, 4, 5].map((graine) => [coeur, graine] as const)))('sous le cœur %s, à la graine %i, chaque profil du roster se recrute dans sa carrière sous l’édition et son Talent d’identité', (coeur, graine) => {
    const e = nouvellePartie(graine, coeur);
    try {
      const cat = e.etat.catalogue;
      expect(coeurDeLaPartie(cat)).toBe(coeur);
      for (const p of PROFILS) {
        const h = recrue(e, p);
        expect(h.c.career, p.id).toBe(carriereSousLEdition(p.id, cat));
        expect(h.c.talents.some((t) => t.talentId === identiteDuProfil(p, cat).identite.talent.id), p.id).toBe(true);
      }
    } finally { e.session.partie.fermer(); }
  });

  it('les dés d’une recrue, espèce et bourse comprises, tiennent en une entrée du journal, à son nom (MyEdO/game#7529)', () => {
    const e = nouvellePartie(3);
    const tirages = () => e.etat.journal.flatMap((x) => (x.sorte === 'tirages' ? [x] : []));
    const avant = tirages();
    const h = recrue(e, profilDe('repurgateur'));
    const neuves = tirages().filter((x) => !avant.includes(x));
    expect(neuves.map((x) => [x.qui, x.ailleurs])).toEqual([[h.c.label, undefined]]);
    expect(neuves[0].entrees.length).toBeGreaterThan(20);
    expect(e.etat.journal.filter((x) => x.sorte === 'de')).toEqual([]);
  });

  it('une recrue de niveau 2 sort du noyau au niveau 2, son niveau 1 complété, sans PX restant', () => {
    const e = nouvellePartie(3);
    const h = recrue(e, profilDe('repurgateur'));
    const o = offresDeCarriere(e, h);
    expect(h.c.careerLevel).toBe(2);
    expect(h.c.xp ?? 0).toBe(0);
    expect(o.niveau).toBe(2);
    expect(o.suivant?.niveau).toBe(3);
    expect(progression({ ...h.c, careerLevel: 1 }, e.etat.catalogue).complet).toBe(true);
    for (const k of ['capacite-de-combat', 'initiative', 'force-mentale'] as const) expect(h.c.charAdvances?.[k] ?? 0).toBeGreaterThanOrEqual(5);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'graine %i : de quoi monter un groupe entier, un de plus par palier, chaque rôle avant qu’un rôle revienne',
    (graine) => {
      for (const palier of [0, 1, 2]) {
        const e = auRelais(graine, palier);
        try {
          const roles = e.candidats.map((c) => roleDe(c.c.career, e.etat.catalogue));
          expect(roles).toHaveLength(candidatsAuPalier(palier));
          expect(roles.length).toBeGreaterThanOrEqual(TAILLE_DU_GROUPE);
          expect(new Set(roles).size).toBe(Math.min(roles.length, Object.keys(ROLES).length));
        } finally { e.session.partie.fermer(); }
      }
    },
  );

  it('la recrue tire une espèce que sa carrière admet', () => {
    const e = nouvellePartie(5);
    for (let i = 0; i < 6; i++) {
      expect(recrue(e, profilDe('tueur')).c.species).toBe('nains');
      expect(recrue(e, profilDe('nonne')).c.species).toBe('humains-reiklander');
    }
  });

  it('sous la 4e, l’Ingénieur s’engage au niveau 2, Artilleur, un pistolet et ses balles au set de tir', () => {
    const h = recrue(nouvellePartie(4, '4e'), profilDe('ingenieur'));
    expect(h.c.careerLevel).toBe(2);
    expect(h.c.talents.some((t) => t.talentId === 'artilleur')).toBe(true);
    const tir = panoplie(h).tir;
    expect(tir?.id).toBe('pistolet');
    expect(tir?.munitions?.nombre).toBeGreaterThan(0);
  });

  it('sous la 4e, le Répurgateur reçoit l’équipement de son plan à son niveau, sans doublon, et tient une arme de tir munie', () => {
    const e = nouvellePartie(6, '4e');
    const profil = profilDe('repurgateur');
    for (let i = 0; i < 6; i++) {
      const h = recrue(e, profil);
      expect(equipementManquant(h.c)).toEqual([]);
      for (const id of ['pistolet', 'balle-et-poudre']) expect((h.c.items ?? []).filter((x) => x.trappingId === id), id).toHaveLength(1);
      expect(panoplie(h).tir?.munitions?.nombre).toBeGreaterThan(0);
      expect(h.c.items?.find((i) => i.trappingId === 'chapeau' && i.spec === 'en cuir')?.equipped).toBe(true);
    }
  });

  it('sans ses possessions de carrière, le Répurgateur tient en main l’arme de tir de son plan, munie', () => {
    const e = nouvellePartie(6);
    const h = recrue(e, { ...profilDe('repurgateur'), possessionsDeCarriere: undefined });
    expect(h.c.careerLevel).toBe(2);
    expect(equipementManquant(h.c)).toEqual([]);
    expect(panoplie(h).tir?.id).toBe('pistolet');
    expect(panoplie(h).tir?.munitions?.nombre).toBeGreaterThan(0);
  });

  it('sous la 4e, le Tueur tient sa hache de carrière ; Maniement de deux armes acquis, sa meilleure autre arme à une main va en main secondaire', () => {
    const e = auRelais(8, 1, '4e');
    expect(ameliorer(e, 'salle')).toBeNull();
    const h = recrue(e, profilDe('tueur'));
    const membre = () => e.heros(h.c.id)!.c;
    const tenue = (uid?: string) => membre().items?.find((i) => i.uid === uid);
    const melee = () => membre().loadouts!.find((l) => tenue(l.main)?.kind === 'melee')!;
    expect(tenue(melee().main)).toMatchObject({ spec: 'Hache', shape: { id: 'hache' } });
    expect(melee().secondaire).toBeUndefined();
    h.c.xp = 1000;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'maniement-de-deux-armes' } })).toBeNull();
    expect(tenue(melee().main)).toMatchObject({ spec: 'Hache', shape: { id: 'hache' } });
    expect(tenue(melee().secondaire)?.trappingId).toBe('arme-simple');
  });

  it('le lanceur est une carrière de Collège, sa voie la Magie des Arcanes de son domaine', () => {
    const colleges = PROFILS.filter((p) => p.role === 'lanceur');
    expect(colleges.map((p) => p.id).sort()).toEqual(['alchimiste', 'chamane', 'druide', 'hierophante', 'pyromancien', 'spirite']);
    for (const palier of [0, 1, 2]) expect(colleges.some((p) => p.relais === palier)).toBe(true);
    const e = nouvellePartie(1);
    const pyromancien = recrue(e, profilDe('pyromancien')).c;
    const feu = voieDe(pyromancien.career, pyromancien, e.etat.catalogue)!;
    expect(feu).toMatchObject({ talent: 'magie-des-arcanes', spec: 'feu' });
    expect(feu.sorts.length).toBeGreaterThan(0);
    expect(feu.sorts).toEqual(pasDuPlan(planDe({ career: 'pyromancien' })!).flatMap(({ niveau, achat }) => (achat.genre === 'sort' ? [{ id: achat.id, niveau }] : [])));
  });

  it('la compagnie de départ : le Soldat et la Nonne, puis deux autres carrières du relais 0 tirées sans doublon', () => {
    const compositions = new Set<string>();
    // Graines mesurées : trois compositions dès la graine 5.
    for (let graine = 1; graine <= 5; graine++) {
      const e = nouvellePartie(graine);
      const carrieres = e.roster.map((h) => PROFILS.find((p) => duProfil(e, p.id)(h))?.id);
      expect(carrieres).toHaveLength(4);
      expect(carrieres.slice(0, 2)).toEqual(['soldat', 'nonne']);
      expect(new Set(carrieres).size).toBe(4);
      for (const id of carrieres) expect(profilDe(id!).relais).toBe(0);
      compositions.add([...carrieres].sort().join(','));
    }
    expect(compositions.size).toBeGreaterThanOrEqual(3);
  });

  it('le bouclier du Soldat de la partie fixe coche une case de son niveau 1', () => {
    const e = nouvellePartie(42);
    const soldat = e.roster.find(duProfil(e, 'soldat'))!;
    expect(soldat.c.careerLevel).toBe(1);
    expect(soldat.c.items?.some((objet) => objet.trappingId === 'bouclier')).toBe(true);
    expect(soldat.c.casesDeCarriere?.[soldat.c.career!]?.[1]?.dotations).toHaveLength(1);
  });

  it('le Prêtre-guerrier tire son dieu parmi Sigmar, Ulric et Myrmidia ; son Béni et sa voie le suivent', () => {
    const e = nouvellePartie(9);
    const dieux = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const h = recrue(e, profilDe('pretre-guerrier'));
      const dieu = dieuDe(h.c)!;
      dieux.add(dieu);
      expect(voieDe(h.c.career, h.c, e.etat.catalogue)).toMatchObject({ talent: 'invocation', spec: dieu });
      expect(voieDe(h.c.career, h.c, e.etat.catalogue)!.sorts.length).toBeGreaterThan(0);
    }
    expect([...dieux].sort()).toEqual(['myrmidia', 'sigmar', 'ulric']);
  });
});

describe('forge : l’armure qui gêne l’Incantation', () => {
  /** Un mage du Collège `id` au niveau 2, sa Magie des Arcanes achetée à la salle d'armes, la forge au palier 1. */
  function mage(id: string): { e: PartieDuRoguelite; h: Heros } {
    const e = auRelais(11, 0);
    expect(ameliorer(e, 'salle')).toBeNull();
    expect(ameliorer(e, 'forge')).toBeNull();
    const h = recrue(e, profilDe(id));
    Object.assign(h.c, porterAuNiveau(h.c, 2, e.etat.forgerUnId, sourceDeLaGraine));
    h.c.xp = 1000;
    const voie = voieDe(h.c.career, h.c, e.etat.catalogue)!;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: voie.talent, spec: voie.spec } })).toBeNull();
    return { e, h };
  }
  const armuresPortees = ({ h }: { h: Heros }) => (h.c.items ?? []).filter((i) => i.kind === 'armor' && i.equipped).map((i) => i.trappingId);

  it('l’armure se refuse sur ce que le héros porterait : l’Alchimiste porte la moyenne de son plan, le Chamane la légère (CRB 070 l.143 ; CRB 087 l.89, l.93-94)', () => {
    const alchimiste = mage('alchimiste');
    expect(armuresPortees(alchimiste)).toEqual(['armure-moyenne']);
    expect(acheterUneArmure(alchimiste.e, alchimiste.h.c.id, 'armure-legere')).toMatch(/^Armure légère : −1 DR/);
    const chamane = mage('chamane');
    expect(armuresPortees(chamane)).toEqual(['armure-legere']);
    const or = couronnes(chamane.e.roster);
    expect(acheterUneArmure(chamane.e, chamane.h.c.id, 'armure-moyenne')).toMatch(/^Armure moyenne : −2 DR/);
    expect(couronnes(chamane.e.roster)).toBe(or);
  });
});
