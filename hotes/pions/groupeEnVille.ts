/** LE GROUPE EN VISITE : ce que la partie du groupe donne à la ville qu'il parcourt, et ce qu'elle en apprend à mesure qu'il marche, son
 *  quartier, ses découvertes et sa place. MyEdO/game#7254, MyEdO/game#7261 */
import type { CarnetDeVisite } from '../../src/hote/carnetDeVisite';
import type { AdresseDeVille, ImmersionMontee } from '../immersion/immersion';
import type { GroupeQuiParle } from './parolesEnVille';

/** Le groupe qui visite : le lieu de sa carte où il se tient, l'établissement où il est entré, le carnet de la ville, son passage à pied au
 *  lieu voisin, et ceux à qui il parle. */
export interface GroupeEnVisite extends GroupeQuiParle {
  lieu(): string | undefined;
  dedans(): string | undefined;
  carnet(): CarnetDeVisite;
  noter(neuf: Partial<CarnetDeVisite>): void;
  passer(lieu: string): void;
}

/** De combien (m) il faut être plus près d'une adresse du lieu voisin pour y passer. */
const FRONTIERE_M = 10;
/** À quelle distance (m) de son arrivée une adresse est vue. */
const DECOUVERTE_M = 12;
/** À quel intervalle (ms) la marche se relit. */
const RELECTURE_MS = 400;

type Point = { x: number; z: number };
const ecart = (a: AdresseDeVille, { x, z }: Point) => Math.hypot(a.arrivee.x - x, a.arrivee.z - z);

/** Le lieu de la carte où se tient `p` : celui de l'adresse la plus proche, `ici` tant que la sienne n'est pas plus loin de `FRONTIERE_M`. PUR. */
export function lieuAutour(adresses: readonly AdresseDeVille[], p: Point, ici?: string): string | undefined {
  const proches = new Map<string, number>();
  for (const a of adresses) if (a.lieu !== undefined) proches.set(a.lieu, Math.min(proches.get(a.lieu) ?? Infinity, ecart(a, p)));
  const [lieu, distance] = [...proches].reduce<[string | undefined, number]>((a, b) => (b[1] < a[1] ? b : a), [undefined, Infinity]);
  return ici !== undefined && (proches.get(ici) ?? Infinity) <= distance + FRONTIERE_M ? ici : lieu;
}

/** La place où le groupe reprend sa visite : la sienne, si elle est au lieu où il se tient. PUR. */
export function placeDuGroupe(groupe: GroupeEnVisite, adresses: readonly AdresseDeVille[]): CarnetDeVisite['place'] {
  const { place } = groupe.carnet(), lieu = groupe.lieu();
  return place && lieuAutour(adresses, place, lieu) === lieu ? place : null;
}

/** Suit le groupe dans la ville montée : ses adresses vues et les événements en cours où il passe se notent, dits à `annoncer`, le lieu voisin où il entre devient le sien,
 *  et l'établissement où il entre le mène à son adresse. Rend ce qui note sa place. */
export function suivreLeGroupe({ adresses, evenements, place, poserAdresse }: Pick<ImmersionMontee, 'adresses' | 'evenements' | 'place' | 'poserAdresse'>, groupe: GroupeEnVisite, visible: () => boolean, annoncer: (vus: { quoi: 'decouverte' | 'evenement'; nom: string }[]) => void, signal: AbortSignal): () => void {
  let demande: string | undefined, dedans = groupe.dedans();
  const noterSaPlace = () => {
    const ici = place();
    if (ici) groupe.noter({ place: ici });
  };
  const relire = () => {
    const ici = visible() ? place() : null;
    if (!ici) return;
    const { adresses: vues, evenements: assistes } = groupe.carnet(), autour = adresses.filter((a) => ecart(a, ici) <= DECOUVERTE_M);
    const neuves = autour.filter((a) => !vues.includes(a.id)), nouveaux = evenements().filter((e) => e.enCours && !assistes.includes(e.id) && autour.some((a) => a.id === e.adresse));
    if (neuves.length || nouveaux.length) {
      groupe.noter({ place: ici, adresses: [...vues, ...neuves.map(({ id }) => id)], evenements: [...assistes, ...nouveaux.map(({ id }) => id)] });
      annoncer([...neuves.slice(0, 1).map(({ nom }) => ({ quoi: 'decouverte' as const, nom })), ...nouveaux.map(({ nom }) => ({ quoi: 'evenement' as const, nom }))]);
    }
    if (groupe.dedans() !== dedans) {
      dedans = groupe.dedans();
      const entree = adresses.find((a) => a.service !== undefined && a.service === dedans);
      if (entree && ecart(entree, ici) > FRONTIERE_M) return poserAdresse(entree.arrivee);
    }
    const lieu = lieuAutour(adresses, ici, groupe.lieu());
    if (lieu === demande) return;
    demande = lieu;
    if (lieu !== undefined && lieu !== groupe.lieu()) groupe.passer(lieu);
  };
  const horloge = setInterval(relire, RELECTURE_MS);
  signal.addEventListener('abort', () => clearInterval(horloge), { once: true });
  const cachee = () => { if (document.visibilityState === 'hidden') noterSaPlace(); };
  document.addEventListener('visibilitychange', cachee, { signal });
  addEventListener('pagehide', noterSaPlace, { signal });
  return noterSaPlace;
}
