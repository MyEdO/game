/** La journée d'Ubersreik, telle que ses données la donnent : ses événements, qui y prend part, et personne à deux endroits. MyEdO/game#7266, MyEdO/game#7259 */
import { describe, expect, it } from 'vitest';
import { journeeDe, lireLesEvenements, lireLesMoments, type EvenementDeVille, type Moment } from '../../../hotes/immersion/evenements';
import type { AdresseDeVille, Presence } from '../../../hotes/immersion/immersion';
import { DETOUR } from '../../../hotes/immersion/immersion/foule';
import { choisieAuGuide, CLES } from '../../../hotes/pions/ficheDeVille';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { preparerVilleDuCommun } from '../../../src/hote/partieDuCommun';
import { horaireDeVilleActif } from '../../../src/noyau';
import { espaceDeLaScene } from '../../../src/noyau/monde/espaceDeLaScene';
import { RAYON_DE_L_OEIL_M } from '../../../src/noyau/monde/relief';
import { reperesDuReleve } from '../../../src/noyau/monde/reperesDuReleve';
import document from '../../../src/scenes/villes/ubersreik.json';
import adressesBrutes from '../adresses.json';
import evenements from '../releve/evenements.json';
import habitants from '../releve/habitants.json';
import projet from '../ubersreik-projet.json';
import { reduireAuxAbords } from './abords.testkit';

const adresses = adressesBrutes as unknown as AdresseDeVille[], parId = new Map(adresses.map((a) => [a.id, a]));
/** La journée de chacun, l'événement `deplace` tenu à d'autres heures. */
function journees(deplace: Partial<EvenementDeVille> = {}) {
  const tenus = lireLesEvenements(evenements.map((e) => (e.id === deplace.id ? { ...e, ...deplace } : e)), parId);
  return { tenus, parHabitant: new Map(habitants.map((h) => [h.id, journeeDe(h.id, lireLesMoments(h.id, h.horaires, parId, tenus))])) };
}
const THEATRE = parId.get('theatre-des-varietes')!;
const auTheatre = (m: Moment | undefined) => !!m?.tournee.some((p) => Math.abs(p.x - 832) < 14 && Math.abs(p.z - 776) < 12);
const ACTEURS = ['theo-lafossette', 'rudi-du-mootland', 'capitaine-de-theatre', 'lena-stein'], SALLE = habitants.filter((h) => h.id.startsWith('public-des-varietes')).map((h) => h.id);

/** De quoi (en cases) garder les rues autour d'une tournée. */
const RUES = 12;

describe('La journée d’Ubersreik', () => {
  it.each([[{}, 1080, 1380], [{ debut: 1200, fin: 60 }, 1200, 60]])('Les Pirates de la Teufel, tenus à %o : la scène, la salle, les mots et l’affiche du guide suivent la même heure', (deplace, debut, fin) => {
    const { tenus, parHabitant } = journees({ id: 'pirates-de-la-teufel', ...deplace });
    const a = (id: string, minute: number) => horaireDeVilleActif(parHabitant.get(id)!, minute) as Moment | undefined;
    const presents = (ids: string[], minute: number) => ids.filter((id) => auTheatre(a(id, minute))).length;
    expect(SALLE.length).toBeGreaterThan(10);
    for (const [minute, combien] of [[debut - 1, 0], [debut, 1], [(debut + 100) % 1440, 1], [(fin + 1439) % 1440, 1], [fin, 0]] as const) {
      expect([presents(ACTEURS, minute), presents(SALLE, minute)], `à la minute ${minute}`).toEqual([ACTEURS.length * combien, SALLE.length * combien]);
    }
    expect([a('lena-stein', debut)?.repliques, a('guichetier-des-varietes', debut)?.repliques?.length, a('guichetier-des-varietes', 700)?.repliques]).toEqual([['Je joue. On parlera après le rideau.'], 1, undefined]);
    const ville = { adresses, habitants: [] as Presence[], evenements: [...tenus.values()].map((e) => ({ ...e, enCours: false })), panoramas: [], carnet: null, nommer: () => undefined, ici: null };
    expect(choisieAuGuide(ville, CLES.adresse(THEATRE.id))!.fiche.dits.slice(-1)).toEqual([`Les Pirates de la Teufel, au Théâtre des Variétés, tous les jours de ${debut / 60} h à ${fin / 60} h.`]);
  });

  it('les gens du grenier montent le grain, et les fidèles quittent leur journée pour les vêpres', () => {
    const { tenus, parHabitant } = journees();
    for (const [id, combien] of [['montee-du-grain', 7], ['vepres-de-sigmar', 5]] as const) {
      const e = tenus.get(id)!, y = [...parHabitant.values()].filter((j) => (horaireDeVilleActif(j, e.debut) as Moment | undefined)?.evenement === id);
      expect(y.length, id).toBe(combien);
      expect(y.every((j) => (horaireDeVilleActif(j, e.fin) as Moment | undefined)?.evenement !== id)).toBe(true);
    }
  });

  it('le Guet se relève à ses trois portes et tient ses deux rondes, sans personne à deux endroits', () => {
    const { tenus, parHabitant } = journees(), fait = (id: string, minute: number) => horaireDeVilleActif(parHabitant.get(id)!, minute) as Moment | undefined;
    const ou = (id: string, minute: number) => JSON.stringify(fait(id, minute)?.tournee);
    for (const [jour, nuit] of [['kaspar', 'guet-de-nuit-nord'], ['guet-est', 'guet-de-nuit-est'], ['guet-sud', 'guet-de-nuit-sud']]) {
      const porte = ou(jour, 720), poste = ou(nuit, 1079);
      for (let minute = 0; minute < 1440; minute += 10) expect([jour, nuit].filter((id) => ou(id, minute) === porte).length, `${jour} ou ${nuit} à la minute ${minute}`).toBe(1);
      expect([ou(nuit, 1080), ou(jour, 1080), ou(nuit, 360)], 'relevé, chacun rentre au poste d’où vient l’autre').toEqual([porte, poste, poste]);
    }
    for (const [id, combien] of [['ronde-du-matin', 4], ['ronde-de-nuit', 3], ['serpent-des-gamins', 4]] as const) {
      const e = tenus.get(id)!, file = [...parHabitant.values()].map((j) => horaireDeVilleActif(j, e.debut) as Moment | undefined).filter((m) => m?.evenement === id);
      expect(file.map((m) => m!.enFile), id).toEqual(Array(combien).fill(true));
      expect(new Set(file.map((m) => JSON.stringify(m!.tournee))).size).toBe(1);
    }
  });

  it('chaque homme en armes d’Ubersreik porte le poste que compte son lieu', () => {
    const effectif = new Map(projet.worldMap.places.map((p) => [p.id, (p as { effectif?: Record<string, { count: number }[]> }).effectif]));
    const parPoste = new Map<string, number>();
    for (const { emploi } of habitants as { emploi?: { lieu: string; poste: string; chef?: true } }[]) {
      if (emploi && !emploi.chef) parPoste.set(`${emploi.lieu}/${emploi.poste}`, (parPoste.get(`${emploi.lieu}/${emploi.poste}`) ?? 0) + 1);
    }
    for (const [cle, n] of parPoste) {
      const [lieu, poste] = cle.split('/');
      expect(effectif.get(lieu)?.[poste]?.reduce((t, { count }) => t + count, 0) ?? 0, cle).toBeGreaterThanOrEqual(n);
    }
  });

  it('la ronde du matin et le jeu des gamins ont leur chemin sur la place, d’étape en étape', () => {
    const tournees = evenements.filter((e) => e.id === 'ronde-du-matin' || e.id === 'serpent-des-gamins').map((e) => (e as unknown as { tournee: string[] }).tournee.map((id) => parId.get(id)!.arrivee));
    const { enScene } = reperesDuReleve((document as never as { scene: Parameters<typeof reperesDuReleve>[0] }).scene), enVille = ({ x, z }: { x: number; z: number }) => ({ ...enScene({ x, y: z }), z: 0 });
    /** La droite de chaque étape à la suivante, une case après l'autre. */
    const droites = tournees.flatMap((tournee) => tournee.flatMap((etape, i) => {
      const de = enVille(etape), vers = enVille(tournee[(i + 1) % tournee.length]), pas = Math.ceil(Math.hypot(vers.x - de.x, vers.y - de.y));
      return Array.from({ length: pas + 1 }, (_, n) => ({ x: de.x + (vers.x - de.x) * n / pas, y: de.y + (vers.y - de.y) * n / pas }));
    }));
    const scene = preparerVilleDuCommun(reduireAuxAbords(structuredClone(document) as never, droites, RUES)).ouvrir().etat().scene!, marche = espaceDeLaScene(scene, catalogueDuProcessus()).pour(RAYON_DE_L_OEIL_M);
    for (const tournee of tournees) tournee.forEach((de, i) => {
      const vers = tournee[(i + 1) % tournee.length], budget = DETOUR.facteur * Math.hypot(vers.x - de.x, vers.z - de.z) + DETOUR.jeuM;
      const recherche = marche.cheminsDepuis(enVille(de), { budget }).chercher(enVille(vers));
      let suite = recherche.next();
      while (!suite.done) suite = recherche.next();
      const chemin = suite.value?.points ?? [], ou = `de ${de.x}, ${de.z} à ${vers.x}, ${vers.z}`;
      expect(chemin.length, ou).toBeGreaterThan(1);
      expect(chemin.filter((p) => !droites.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < RUES - 1)), `${ou} : au bord des rues gardées`).toEqual([]);
    });
  }, 180_000);
});
