/** La journée d'Ubersreik, telle que ses données la donnent : ses événements, qui y prend part, et la relève du Guet. MyEdO/game#7266, MyEdO/game#7259 */
import { describe, expect, it } from 'vitest';
import { lireLesEvenements, type EvenementDeVille } from '../../../hotes/immersion/evenements';
import type { AdresseDeVille, Habitant } from '../../../hotes/immersion/immersion';
import { DETOUR } from '../../../hotes/immersion/immersion/foule';
import { choisieAuGuide, CLES } from '../../../hotes/pions/ficheDeVille';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { preparerVilleDuCommun } from '../../../src/hote/partieDuCommun';
import { journeeDeLaVille, lireLesPlacesDeVille, tenuA, type HabitantDeVille, type PlaceDeVille, type RefDeTenue } from '../../../src/noyau';
import { espaceDeLaScene } from '../../../src/noyau/monde/espaceDeLaScene';
import { RAYON_DE_L_OEIL_M } from '../../../src/noyau/monde/relief';
import { reperesDuReleve } from '../../../src/noyau/monde/reperesDuReleve';
import document from '../../../src/scenes/villes/ubersreik.json';
import adressesBrutes from '../adresses.json';
import evenements from '../releve/evenements.json';
import fiches from '../releve/habitants.json';
import placesBrutes from '../releve/places.json';
import projet from '../ubersreik-projet.json';

const habitants = fiches as unknown as Habitant[], adresses = adressesBrutes as unknown as AdresseDeVille[], parId = new Map(adresses.map((a) => [a.id, a])), places = lireLesPlacesDeVille(placesBrutes as PlaceDeVille[], parId), cat = catalogueDuProcessus();
const point = (ref: RefDeTenue) => ('adresse' in ref ? parId.get(ref.adresse)?.arrivee : 'place' in ref ? places.get(ref.place) : undefined);
/** La ville et la journée de ses fiches, chacune logée à part, l'événement `deplace` tenu à d'autres heures. */
function journees(deplace: Partial<EvenementDeVille> = {}) {
  const tenus = lireLesEvenements((evenements as EvenementDeVille[]).map((e) => (e.id === deplace.id ? { ...e, ...deplace } : e)), habitants, (ref) => !!point(ref));
  const gens = habitants.map((h): HabitantDeVille => ({ ...h, logis: { local: h.id }, menage: h.id, journees: h.journees ?? ['jour'], equipe: 0, habitudes: h.habitudes ?? {} }));
  return { tenus: new Map(tenus.map((e) => [e.id, e])), parHabitant: journeeDeLaVille({ gens, locaux: new Map(), point, evenements: tenus, cat }, 0) };
}
/** Où `tenus` met un habitant à la `minute` du jour, le jour de la ville commençant à 5 h. */
const ouA = (tenus: ReturnType<typeof journees>['parHabitant'], id: string, minute: number) => tenuA(tenus.get(id)!, minute < 300 ? minute + 1440 : minute)?.ou;
const THEATRE = parId.get('theatre-des-varietes')!;
const ACTEURS = ['theo-lafossette', 'rudi-du-mootland', 'capitaine-de-theatre', 'lena-stein'], SALLE = habitants.filter((h) => h.id.startsWith('public-des-varietes')).map((h) => h.id);

interface Case { x: number; y: number }
interface VilleBrute {
  scene: Parameters<typeof reperesDuReleve>[0];
  secteurs: { emprises: { id: string; contour: Case[] }[]; batiments?: { emprises: string[] }[]; decors?: { pos: Case }[] }[];
}
/** De quoi (en cases) garder les rues autour d'une tournée. */
const RUES = 12;

describe('La journée d’Ubersreik', () => {
  it.each([[{}, 1080, 1380], [{ debut: 1200, fin: 60 }, 1200, 60]])('Les Pirates de la Teufel, tenus à %o : la scène, la salle et l’affiche du guide suivent la même heure', (deplace, debut, fin) => {
    const { tenus, parHabitant } = journees({ id: 'pirates-de-la-teufel', ...deplace });
    const auTheatre = (id: string, minute: number) => {
      const ou = ouA(parHabitant, id, minute), p = ou && 'place' in ou && places.get(ou.place);
      return !!p && Math.abs(p.x - 832) < 14 && Math.abs(p.z - 776) < 12;
    };
    expect(SALLE.length).toBeGreaterThan(10);
    for (const id of [...ACTEURS, ...SALLE]) {
      expect([(debut + 20) % 1440, (debut + 100) % 1440, (fin + 1439) % 1440].map((m) => auTheatre(id, m)), id).toEqual([true, true, true]);
      expect(auTheatre(id, (fin + 30) % 1440), id).toBe(false);
    }
    const ville = { adresses, habitants: [], inconnus: [], evenements: [...tenus.values()].map((e) => ({ ...e, enCours: false })), panoramas: [], carnet: null, nommer: () => undefined, ici: null };
    expect(choisieAuGuide(ville, CLES.adresse(THEATRE.id))!.fiche.dits.slice(-1)).toEqual([`Les Pirates de la Teufel, au Théâtre des Variétés, tous les jours de ${debut / 60} h à ${fin / 60} h.`]);
  });

  it('les gens du grenier montent le grain, et les fidèles quittent leur journée pour les vêpres', () => {
    const { tenus } = journees();
    for (const [id, combien] of [['montee-du-grain', 7], ['vepres-de-sigmar', 5]] as const) expect(tenus.get(id)!.gens.size, id).toBe(combien);
  });

  it('le Guet se relève à ses trois portes, et ses deux rondes vont en file derrière une seule personne', () => {
    const { tenus, parHabitant } = journees();
    for (const [jour, nuit] of [['kaspar', 'guet-de-nuit-nord'], ['guet-est', 'guet-de-nuit-est'], ['guet-sud', 'guet-de-nuit-sud']]) {
      const aLaPorte = (id: string, minute: number) => { const ou = ouA(parHabitant, id, minute); return !!ou && !('local' in ou); };
      expect([aLaPorte(jour, 600), aLaPorte(nuit, 600), aLaPorte(jour, 1400), aLaPorte(nuit, 1400)], `${jour} et ${nuit}`).toEqual([true, false, false, true]);
    }
    for (const [id, combien] of [['ronde-du-matin', 4], ['ronde-de-nuit', 3], ['serpent-des-gamins', 4]] as const) {
      const { debut, gens } = tenus.get(id)!, tete = [...gens.keys()].sort()[0];
      const rangs = [...gens.keys()].flatMap((h) => { const ou = ouA(parHabitant, h, (debut + 60) % 1440); return ou && 'derriere' in ou ? [[ou.derriere, ou.rang]] : []; });
      expect(rangs.sort((a, b) => Number(a[1]) - Number(b[1])), id).toEqual(Array.from({ length: combien - 1 }, (_, rang) => [tete, rang]));
    }
  });

  it('chaque homme en armes d’Ubersreik porte le poste que compte son lieu', () => {
    const effectif = new Map(projet.worldMap.places.map((p) => [p.id, (p as { effectif?: Record<string, { count: number }[]> }).effectif]));
    const parPoste = new Map<string, number>();
    for (const { emploi } of habitants) {
      const armes = emploi && 'armes' in emploi ? emploi.armes : undefined;
      if (armes && !armes.chef) parPoste.set(`${armes.lieu}/${armes.poste}`, (parPoste.get(`${armes.lieu}/${armes.poste}`) ?? 0) + 1);
    }
    for (const [cle, n] of parPoste) {
      const [lieu, poste] = cle.split('/');
      expect(effectif.get(lieu)?.[poste]?.reduce((t, { count }) => t + count, 0) ?? 0, cle).toBeGreaterThanOrEqual(n);
    }
  });

  it('la ronde du matin et le jeu des gamins ont leur chemin sur la place, d’étape en étape', () => {
    const tournees = evenements.filter((e) => e.id === 'ronde-du-matin' || e.id === 'serpent-des-gamins').map((e) => (e as EvenementDeVille).tournee!.map((ref) => point(ref)!));
    const brute = structuredClone(document) as VilleBrute, { enScene } = reperesDuReleve(brute.scene);
    const enVille = ({ x, z }: { x: number; z: number }) => ({ ...enScene({ x, y: z }), z: 0 }), points = tournees.flat().map(enVille);
    const [x0, x1, y0, y1] = [Math.min(...points.map((p) => p.x)) - RUES, Math.max(...points.map((p) => p.x)) + RUES, Math.min(...points.map((p) => p.y)) - RUES, Math.max(...points.map((p) => p.y)) + RUES];
    for (const secteur of brute.secteurs) {
      const dedans = (p: Case) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1, gardees = new Set(secteur.emprises.filter(({ contour }) => contour.some(dedans)).map(({ id }) => id));
      secteur.batiments = secteur.batiments?.filter(({ emprises }) => emprises.some((id) => gardees.has(id)));
      for (const { emprises } of secteur.batiments ?? []) for (const id of emprises) gardees.add(id);
      secteur.emprises = secteur.emprises.filter(({ id }) => gardees.has(id));
      secteur.decors = secteur.decors?.filter(({ pos }) => dedans(pos));
    }
    const scene = preparerVilleDuCommun(brute as never).ouvrir().etat().scene!, marche = espaceDeLaScene(scene, cat).pour(RAYON_DE_L_OEIL_M);
    for (const tournee of tournees) tournee.forEach((de, i) => {
      const vers = tournee[(i + 1) % tournee.length], budget = DETOUR.facteur * Math.hypot(vers.x - de.x, vers.z - de.z) + DETOUR.jeuM;
      const recherche = marche.cheminsDepuis(enVille(de), { budget }).chercher(enVille(vers));
      let suite = recherche.next();
      while (!suite.done) suite = recherche.next();
      expect(suite.value?.points.length, `de ${de.x}, ${de.z} à ${vers.x}, ${vers.z}`).toBeGreaterThan(1);
    });
  }, 180_000);
});
