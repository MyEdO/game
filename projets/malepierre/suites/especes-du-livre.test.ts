/** Les espèces du livre de Malepierre (MyEdO/game#5216) : sous la composition du projet, chacune crée un héros complet
 *  par la création de la 5e (nom et physique tirés à la page de l'identité), d'une carrière de sa colonne, levé au groupe
 *  (`leverLeMembre`), puis ce héros dépense des PX par la couture d'achat du noyau (`simulerAchatsDeProgression`) ;
 *  chaque carrière de sa colonne lui est ouverte, et une bande de cette espèce se lève par la levée du projet
 *  (`leverLeMembre`) : un chef sans patron, puis des hommes de main à gages ; et le livre n'ajoute ses entrées qu'à la
 *  composition du projet. CRB 102 l.19 ; CRB 006 l.5 ; CRB 018 l.69 ; CRB 048 l.72 */
import { describe, expect, it } from 'vitest';
import {
  apresLeGeste,
  buildAdvancementView,
  entreeDe,
  especesOffertes,
  newDraft,
  rubriquesDeLaPage,
  simulerAchatsDeProgression,
  withSpecies,
  type Catalogue,
  type CreatorDraft,
} from '../../../src/noyau';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { brouillonMene, leverLeMembre, ouvrir } from '../partie';
import livre from '../livre.json';

/** Les PX crédités au héros bâti, donnée de la sonde. */
const PX = 1000;

/** Les carrières de la colonne de l'espèce `espece` du livre (`refCareer`), lues au livre. */
const colonneDe = (espece: string): string[] => {
  const colonne = livre['species.json'].find((e) => e.id === espece)!.refCareer;
  return livre['carrieres-aleatoires.json'].find((c) => c.id === colonne)!.entries.map((r) => r.id);
};

/** Les ids que le catalogue `cat` porte de plus que `base`, collection par collection, triés. */
const ajoutes = (cat: Catalogue, base: Catalogue): string[] => Object.entries(cat).flatMap(([cle, col]) => {
  const avant = new Set((Array.isArray(base[cle as keyof Catalogue]) ? (base[cle as keyof Catalogue] as { id: string }[]) : []).map((e) => e.id));
  return Array.isArray(col) ? (col as { id: string }[]).map((e) => e.id).filter((id) => !avant.has(id)) : [];
}).sort();

/** Le brouillon `d` après le geste `id` de sa page de l'identité, que la page doit offrir. */
function presser(d: CreatorDraft, id: string, cat: Catalogue): CreatorDraft {
  const r = rubriquesDeLaPage(d, 'details', {}, cat).find((x) => x.id === id);
  if (r?.genre !== 'geste') throw new Error(`La page de l’identité doit offrir le geste « ${id} »`);
  return apresLeGeste(d, r.geste, cat);
}

describe('les espèces du livre de Malepierre', () => {
  sousLaCadence('auto');

  it.each(livre['species.json'].map((e) => e.id))('l’espèce %s crée un héros complet sous la 5e, puis il dépense des PX', (espece) => {
    const o = ouvrir(5216);
    try {
      const cat = o.partie.etat().catalogue;
      const brouillon = ['nom', 'physique'].reduce((d, id) => presser(d, id, cat), brouillonMene(withSpecies(newDraft(5216, cat), espece), cat));
      expect(brouillon.procedure).toBe('5e');
      expect(brouillon.speciesId).toBe(espece);
      leverLeMembre(o, brouillon);
      const [heros] = o.partie.etat().party;
      expect(heros, 'le héros n’est pas levé au groupe').toBeDefined();
      expect(heros.species).toBe(espece);
      expect(colonneDe(espece)).toContain(heros.career);
      expect(heros.progression).toBe('5e');
      expect(heros.label.trim()).not.toBe('');
      expect(heros.details).toMatchObject({ age: expect.any(Number), height: expect.any(Number), eyes: expect.any(Array), hair: expect.any(Object) });
      expect(Object.values(heros.characteristics).every((v) => Number.isInteger(v) && v >= 0)).toBe(true);
      expect(heros.skills.length).toBeGreaterThan(0);
      expect(heros.talents.length).toBeGreaterThan(0);

      
      const etat = o.partie.etat();
      const credite = { ...heros, xp: PX };
      const force = buildAdvancementView(etat, credite).chars.find((r) => r.key === 'force')!;
      const achat = simulerAchatsDeProgression(etat, credite, [force.geste]);
      expect(achat.refus).toBeNull();
      expect(achat.heros.xp).toBe(PX - achat.couts[0]!);
      expect(achat.heros.charAdvances?.force).toBeGreaterThan(heros.charAdvances?.force ?? 0);
      expect(achat.heros.characteristics.force).toBeGreaterThan(heros.characteristics.force);
    } finally {
      o.partie.fermer();
    }
  });

  it.each(livre['species.json'].map((e) => e.id))('chaque carrière de la colonne de l’espèce %s lui est ouverte, et une bande de cette espèce se lève : un chef, puis des hommes de main à gages', (espece) => {
    const o = ouvrir(5216);
    try {
      const cat = o.partie.etat().catalogue;
      const race = entreeDe('species', espece, cat)!.refChar;
      for (const carriere of colonneDe(espece)) {
        const races = entreeDe('careers', carriere, cat)?.races;
        expect(races === undefined || races.includes(race), `${carriere} fermée à la race ${race}`).toBe(true);
      }
      for (let i = 0; i < 3; i++) leverLeMembre(o, brouillonMene(withSpecies(o.partie.tirerUnBrouillon(), espece), cat));
      const [chef, ...hommesDeMain] = o.partie.etat().party;
      expect(hommesDeMain.length, 'la bande n’a levé aucun homme de main').toBeGreaterThan(0);
      for (const membre of [chef!, ...hommesDeMain]) {
        expect(membre.species).toBe(espece);
        expect(colonneDe(espece)).toContain(membre.career);
      }
      expect(chef!.patron, 'le chef a un patron').toBeUndefined();
      for (const homme of hommesDeMain) {
        expect(homme.patron, `${homme.id} sans patron`).toBeDefined();
        expect(homme.gages?.payeeJusqua, `${homme.id} sans gages`).toEqual(expect.any(Number));
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('le livre n’ajoute ses entrées qu’à la composition du projet : un jeu sans ce livre et la création hors partie n’en voient aucune', () => {
    const o = ouvrir(5216);
    try {
      const cat = o.partie.etat().catalogue;
      const sansLeLivre = composerLeJeu({ regles: cat.composition.regles });
      expect(ajoutes(cat, sansLeLivre)).toEqual(Object.values(livre).flatMap((entrees) => entrees.map((e) => e.id)).sort());
    } finally {
      o.partie.fermer();
    }
    const especesDuLivre = new Set(livre['species.json'].map((e): string => e.id));
    expect(especesOffertes(newDraft(0)).filter((e) => especesDuLivre.has(e.id))).toEqual([]);
  });
});
