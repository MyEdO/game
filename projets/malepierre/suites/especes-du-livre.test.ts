/** Les espèces du livre fan Peuples du bestiaire (MyEdO/game#5216, MyEdO/game#5998) : sous la composition du projet,
 *  qui pose sa règle, chacune crée un héros complet
 *  par la création de la 5e (nom et physique tirés à la page de l'identité), d'une carrière de sa colonne, levé au groupe
 *  (`leverLeMembre`), puis ce héros dépense des PX par la couture d'achat du noyau (`simulerAchatsDeProgression`) ;
 *  chaque carrière de sa colonne lui est ouverte, et une bande de cette espèce se lève par la levée du projet
 *  (`leverLeMembre`) : un chef sans patron, puis des hommes de main à gages ; et seule une composition qui pose la règle
 *  offre ces espèces à la création. LDB 77 l.109 ; CRB 102 l.19 ; CRB 006 l.5 ; CRB 018 l.69 ; CRB 048 l.72 */
import { describe, expect, it } from 'vitest';
import {
  buildAdvancementView,
  carriereSousLEdition,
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
import { brouillonLeve, leverLeMembre, ouvrir, RICHESSE_DU_BANC } from '../partie';

/** Les PX crédités au héros bâti, donnée de la sonde. */
const PX = 1000;

/** Le livre fan dont le projet offre les espèces. */
const LIVRE = 'peuples-du-bestiaire';

/** Le catalogue que la partie du projet compose. */
const CATALOGUE: Catalogue = (() => {
  const o = ouvrir(5216);
  try {
    return o.partie.etat().catalogue;
  } finally {
    o.partie.fermer();
  }
})();

/** Les ids des espèces du livre, lues au catalogue composé. */
const ESPECES_DU_LIVRE = CATALOGUE['species.json'].filter((e) => e.source.book === LIVRE).map((e): string => e.id);

/** Les carrières de la colonne de l'espèce `espece` (`refCareer`), telles que sa table les nomme, lues au catalogue composé. */
const colonneNommee = (espece: string): string[] => {
  const colonne = entreeDe('species', espece, CATALOGUE)!.refCareer?.id;
  return entreeDe('carrieresAleatoires', colonne, CATALOGUE)!.entries.map((r) => r.id);
};
/** Les carrières de la colonne de l'espèce `espece`, chacune sous l'édition de la partie (`carriereSousLEdition`).
 *  CRB 013 l.9-13 */
const colonneDe = (espece: string): string[] => colonneNommee(espece).flatMap((id) => carriereSousLEdition(id, CATALOGUE) ?? []);

/** Les ids, parmi les espèces du livre, que la création offre sous le catalogue `cat`. */
const offertesDuLivre = (cat: Catalogue): string[] =>
  especesOffertes(newDraft(0, cat), cat).map((e): string => e.id).filter((id) => ESPECES_DU_LIVRE.includes(id));

/** Les traits du physique que le joueur choisit à la page de l'identité. CRB 006 l.21 */
const PHYSIQUE = ['reglerLAge', 'reglerLaTaille', 'choixYeux', 'choixCheveux'];

/** Le brouillon `d` après le geste ou la première option du choix `id` de sa page de l'identité, que la page doit offrir,
 *  levé dans la partie de `o` (`leverLeTirage`). */
function presser(o: ReturnType<typeof ouvrir>, d: CreatorDraft, id: string): CreatorDraft {
  const r = rubriquesDeLaPage(d, 'details', {}, o.partie.etat().catalogue).find((x) => x.id === id);
  const geste = r?.genre === 'geste' ? r.geste : r?.genre === 'choix' ? r.options[0]?.geste : undefined;
  if (!geste) throw new Error(`La page de l’identité doit offrir « ${id} »`);
  return o.partie.leverLeTirage(d, geste);
}

describe('les espèces du livre Peuples du bestiaire', () => {
  sousLaCadence('auto');

  it.each(ESPECES_DU_LIVRE)('l’espèce %s crée un héros complet sous la 5e, puis il dépense des PX', (espece) => {
    const o = ouvrir(5216);
    try {
      const cat = o.partie.etat().catalogue;
      const brouillon = ['nom', ...PHYSIQUE].reduce((d, id) => presser(o, d, id), brouillonLeve(o, withSpecies(newDraft(5216, cat), espece)));
      expect(brouillon.procedure).toBe('5e');
      expect(brouillon.speciesId).toBe(espece);
      leverLeMembre(o, brouillon);
      const [heros] = o.partie.etat().party;
      expect(heros, 'le héros n’est pas levé au groupe').toBeDefined();
      expect(heros.species).toBe(espece);
      expect(colonneDe(espece)).toContain(heros.career);
      expect(heros.progression).toBe('5e');
      expect(heros.label.trim()).not.toBe('');
      expect(heros.details).toMatchObject({ age: expect.any(Number), height: expect.any(Number), yeux: expect.any(Array), cheveux: expect.any(Object) });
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

  it.each(ESPECES_DU_LIVRE)('chaque carrière de la colonne de l’espèce %s lui est ouverte, et une bande de cette espèce se lève : un chef, puis des hommes de main à gages', (espece) => {
    const o = ouvrir(5216, undefined, RICHESSE_DU_BANC);
    try {
      const cat = o.partie.etat().catalogue;
      const race = entreeDe('species', espece, cat)!.refChar.id;
      for (const carriere of colonneNommee(espece)) {
        const races = entreeDe('careers', carriere, cat)?.races;
        expect(races === undefined || races.some((r) => r === race), `${carriere} fermée à la race ${race}`).toBe(true);
        expect(carriereSousLEdition(carriere, cat), `${carriere} sans carrière sous l’édition de la partie`).toBeDefined();
      }
      for (let i = 0; i < 12 && o.partie.etat().party.length < 3; i++) leverLeMembre(o, brouillonLeve(o, withSpecies(o.partie.tirerUnBrouillon(), espece)));
      const [chef, ...suivants] = o.partie.etat().party;
      const hommesDeMain = suivants.filter((h) => !(o.partie.etat().compagnies.find((c) => c.id === o.partie.etat().compagnieDuGroupe)?.lieutenants ?? []).includes(h.id));
      expect(hommesDeMain.length, 'la bande n’a levé aucun homme de main').toBeGreaterThan(0);
      for (const membre of [chef!, ...suivants]) {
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

  it('la composition du projet offre les espèces du livre à la création ; un jeu qui ne pose pas sa règle n’en offre aucune, ni en 5e ni en 4e', () => {
    expect(ESPECES_DU_LIVRE.length, 'le catalogue composé ne porte aucune espèce du livre').toBeGreaterThan(0);
    expect(newDraft(0, CATALOGUE).procedure).toBe('5e');
    expect(offertesDuLivre(CATALOGUE)).toEqual(ESPECES_DU_LIVRE);
    const sansLaRegle5e = composerLeJeu({ coeur: '5e', regles: {} });
    expect(newDraft(0, sansLaRegle5e).procedure).toBe('5e');
    expect(offertesDuLivre(sansLaRegle5e)).toEqual([]);
    const sansLaRegle4e = composerLeJeu({ regles: {} });
    expect(newDraft(0, sansLaRegle4e).procedure).toBe('4e');
    expect(offertesDuLivre(sansLaRegle4e)).toEqual([]);
  });
});
