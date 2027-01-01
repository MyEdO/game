/** Montre le lieu où se tient le groupe, qui marche d'abord jusqu'à sa place. */
import { plateauEnVue } from '../../../src/hote/figurinesEnVue';
import { terrainEnVue } from '../../../src/hote/projection';
import { garanti } from '../../../src/lib/garanti';
import { monterLeGabarit } from '../../kit/gabarits';
import type { VueDeLaGrandeScene } from '../../kit/grandeScene';
import { poserLePas } from '../animationDuCoup';
import { hauteurDeLaFigurine } from '../figures';
import { offrirLesAretes, offrirLesPortes, retirerLesOffres } from '../offresDuChamp';
import { ECHELLE_DES_FIGURINES } from '../piecesDuPlateau';
import { placeDuPion, type SolDuCombat } from '../plateau';
import { recadrer } from './cadrage';
import { marcher, type Marcheur } from './marche';
import { nommer, ouvrirLesSorties } from './noms';
import { poserDevant } from './pose';
import type { Decor, Etat, Pas, SceneMontee } from './scene';
import { peindreLeSol, poserUnDecor } from './sol';

type Vus = ReturnType<typeof plateauEnVue>;
type Case = { x: number; y: number; z: number };

/** Pose ce que le kit dit de la vue `v` sur le sol de la scène `scene`. */
function poserLaVue(s: SceneMontee, v: VueDeLaGrandeScene, scene: string): void {
  poserDevant(s, monterLeGabarit('grandeScene', v, s.dessins), { moment: v.scene.moment, au: 'jeu' });
  s.racine.classList.toggle('sous-fenetre', v.fenetre);
  recadrer(s);
  void peindreLeSol(s, scene);
}

/** Montre la vue `v` devant le décor `ailleurs` d'un autre lieu, où cela se passe. */
export function montrerAilleurs(s: SceneMontee, v: VueDeLaGrandeScene, ailleurs: Decor, catalogue: Etat['catalogue']): void {
  poserUnDecor(s, ailleurs, catalogue);
  poserLaVue(s, v, ailleurs.id);
}

const pasA = (sol: SolDuCombat, { x, y, z }: Case, empreinte: Parameters<typeof placeDuPion>[3] = 1): Pas => {
  const { px, py, rang } = placeDuPion(sol, x, y, empreinte, z);
  return [px, py, rang];
};

/** Où chaque membre du groupe se montre à l'arrêt. */
const placesDuGroupe = (etat: Etat, sol: SolDuCombat, vus: Vus): Map<string, Pas> => {
  const groupe = new Set(etat.party.map((h) => h.id));
  return new Map(vus.flatMap(({ id, pos, empreinte }) => (groupe.has(id) && pos ? [[id, pasA(sol, { x: pos[0], y: pos[1], z: pos[2] }, empreinte)] as const] : [])));
};

/** La marche du groupe, le meneur le long de `duMeneur` depuis sa place de `parti` ; les autres suivent sa trace, chacun un peu plus
 *  loin derrière, puis prennent leur place autour de lui. */
const marcheursDe = (s: SceneMontee, vus: Vus, parti: ReadonlyMap<string, Pas>, duMeneur: Pas[]): Marcheur[] =>
  vus.filter((c) => s.figures.has(c.id)).map((c, i) => ({
    el: garanti(s.plateau.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(c.id)}"]`), c.id, 'pion du groupe'),
    pas: i === 0 ? duMeneur : [parti.get(c.id) ?? duMeneur[0], ...duMeneur.slice(0, Math.max(1, duMeneur.length + 1 - 2 * i)), s.figures.get(c.id)!],
  }));

/** Offre au clic les portes toutes proches du groupe, que tait une conversation ou une fenêtre. */
function offrirLeChamp(s: SceneMontee, sol: SolDuCombat, etat: Etat, { scene, fenetre }: VueDeLaGrandeScene): void {
  retirerLesOffres(s.plateau);
  if (scene.conversation || fenetre) return;
  const calque = garanti(s.plateau.querySelector<HTMLElement>(':scope > .pions'), scene.moment, 'calque des pions');
  offrirLesPortes(calque, sol, etat);
  offrirLesAretes(calque, sol, etat, s.dessins);
}

const sansMarche = (): boolean => typeof Worker === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Montre la scène de `etat` et ce que la vue `v` en dit, le groupe marchant d'abord le long des cases `chemin`. */
export function montrerLeLieu(s: SceneMontee, etat: Etat, v: VueDeLaGrandeScene, chemin: readonly Case[]): void {
  const reste = s.marche?.arreter() ?? [];
  const arrivee = s.racine.hidden !== false || s.racine.classList.contains('au-depart');
  const vus = plateauEnVue(etat), scene = etat.scene!.id;
  const [chef] = vus;
  const sol = s.sol = poserLePas(s.plateau, { plateau: vus, marques: {}, terrain: terrainEnVue(etat), actif: null }, { dessine: false });
  retirerLesOffres(s.plateau);
  s.enTete = chef?.id ?? '';
  s.stature = chef ? hauteurDeLaFigurine(chef) * ECHELLE_DES_FIGURINES : 0;
  nommer(s, sol, v.scene, vus);
  ouvrirLesSorties(s, sol, v, chef);
  const parti = s.figures;
  s.figures = placesDuGroupe(etat, sol, vus);
  const ou = chef?.pos ? `${scene}/${chef.pos.join()}` : '';
  const memeScene = ou.startsWith(`${s.meneur.split('/')[0]}/`);
  const poser = () => {
    const change = s.parle !== !!v.scene.conversation;
    s.parle = !!v.scene.conversation;
    const place = s.figures.get(s.enTete);
    if (place && (arrivee || change || ou !== s.meneur)) s.regard = [place[0], place[1]];
    s.champ.classList.toggle('tout-de-suite', arrivee || !memeScene);
    s.meneur = ou;
    offrirLeChamp(s, sol, etat, v);
    poserLaVue(s, v, scene);
  };
  const depuis = parti.get(s.enTete);
  if (arrivee || !memeScene || chemin.length < 2 || !depuis || sansMarche()) return poser();
  const duMeneur = [depuis, ...reste, ...chemin.slice(1).map((c) => pasA(sol, c))];
  const marcheurs = marcheursDe(s, vus, parti, duMeneur);
  recadrer(s);
  marcher(s, marcheurs, !!v.scene.conversation || v.fenetre, poser);
}
