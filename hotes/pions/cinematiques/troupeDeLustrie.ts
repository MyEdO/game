/**
 * La troupe du « Guide touristique de la Lustrie » (`guideDeLustrie.ts`) : des figurines du jeu, les voyageurs tête nue et les
 * mains vides sous leur chapeau de paille. MyEdO/game#7981
 */
import { figurineDe } from '../../../src/hote/galerieDesPions';
import type { Corps } from '../../kit/animation/corps';
import type { Objet } from '../../kit/animation/pose';
import { acteurDe } from '../acteurs';

type Entite = Parameters<typeof figurineDe>[1];
type Couleurs = NonNullable<NonNullable<Entite['appearance']>['couleurs']>;
const bete = (id: string): Corps => acteurDe(figurineDe(id, { creature: { id } } as Entite));
/** Un personnage de `carriere`, sans ce qu'il porte aux points `sans` de son corps. */
function gens(id: string, species: string, sex: 'M' | 'F', carriere: string, sans: readonly string[], couleurs: Couleurs = {}, coiffure?: string): Corps {
  const f = figurineDe(id, { creature: { id: 'humain' }, appearance: { species, sex, couleurs }, carrieres: { [carriere]: 1 } } as Entite);
  return acteurDe({ ...f, portee: { ...f.portee!, portees: f.portee!.portees.filter((p) => !p.point || !sans.includes(p.point)).map((p) => (coiffure && p.cle.champ === 'coiffure' ? { ...p, cle: { ...p.cle, id: coiffure } } : p)) } } as typeof f);
}
const MAINS_VIDES = ['main', 'main_libre'], VOYAGEUR = [...MAINS_VIDES, 'tete', 'cimier'];
const teinte = (id: string) => ({ id });

export function troupeDeLustrie() {
  return {
    tonio: gens('tonio', 'humain', 'M', 'charlatan', MAINS_VIDES),
    /** Tonio, la nuit : sa plume est restée dans la jungle. */
    tonioDeNuit: gens('tonio', 'humain', 'M', 'charlatan', [...MAINS_VIDES, 'cimier']),
    otto: gens('otto', 'humain', 'M', 'bourgeois', VOYAGEUR, { cheveux: teinte('cheveux-gris') }, 'favoris'),
    gerda: gens('gerda', 'humain', 'F', 'esthete', VOYAGEUR, { cheveux: teinte('cheveux-blonds'), vet1: teinte('tissu-vieux-rose'), vet2: teinte('tissu-pourpre') }),
    erudit: gens('erudit', 'humain', 'M', 'erudit', VOYAGEUR, { cheveux: teinte('cheveux-bruns') }, 'barbe-courte'),
    pipo: gens('pipo', 'halfling', 'M', 'serviteur', VOYAGEUR, { cheveux: teinte('cheveux-bruns'), vet1: teinte('tissu-vert') }, 'cheveux-boucles'),
    nain: gens('snorri', 'nain', 'M', 'artisan', VOYAGEUR),
    nainPale: gens('snorri', 'nain', 'M', 'artisan', VOYAGEUR, { peau: teinte('peau-pale') }),
    /** Les jeunes mariés, tout en bleu et blanc. */
    franz: gens('franz', 'humain', 'M', 'agitateur', VOYAGEUR, { cheveux: teinte('cheveux-bruns'), vet1: teinte('tissu-azur'), vet2: teinte('tissu-creme') }),
    liesel: gens('liesel', 'humain', 'F', 'villageois', VOYAGEUR, { cheveux: teinte('cheveux-roux'), vet1: teinte('tissu-creme'), vet2: teinte('tissu-azur') }),
    corsaires: [bete('elfe-noir-des-cites'), bete('elfe-noir-des-cites')], capitaine: bete('elfe-noir-de-haute-naissance'),
    /** Deux gaillards de Port Reaver. */
    porteurs: [gens('unberogen-hache', 'humain', 'M', 'frere-loup', MAINS_VIDES, { cheveux: teinte('cheveux-bruns') }), gens('unberogen-epee', 'humain', 'M', 'eclaireur', MAINS_VIDES, { cheveux: teinte('cheveux-roux') })],
    norses: [bete('seigneur-pirate'), bete('chef-pirate')],
    /** Deux Amazones, de plumes et d'or. */
    amazones: ['amazone-1', 'amazone-2'].map((id, i) => gens(id, 'humain', 'F', 'gladiateur', ['main_libre'], { cheveux: teinte(['cheveux-roux', 'cheveux-noirs'][i]), peau: teinte('peau-mate') })),
    skink: bete('skinks'), saurus: bete('saurus'), garde: bete('garde-du-temple-saurus'), kroxigor: bete('kroxigor'), serpent: bete('serpents-de-mer'),
    harkon: bete('seigneur-vampire'), zombies: [bete('zombie-faible'), bete('zombie-hcvm')], peste: bete('moine-de-la-peste'),
  };
}

/** Le chapeau de paille offert à chaque voyageur, le haut du crâne à l'origine ; `taille` : à la mesure de sa tête ; `haut` : de combien il se pose au-dessus. */
export const chapeauDePaille = (taille = 1, haut = 0): Objet => (ctx) => {
  ctx.save(); ctx.translate(0, (taille < 1 ? -1.6 : 0) - haut); ctx.scale(taille, taille);
  ctx.lineWidth = 0.7; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a1a0c';
  const forme = (d: string, fond: string, trait = true) => { const p = new Path2D(d); ctx.fillStyle = fond; ctx.fill(p); if (trait) ctx.stroke(p); };
  forme('M-12.6,2.6C-12,.2 -6.6,-.9 0,-.9C6.6,-.9 12,.2 12.6,2.6C12.8,4.5 7,5.3 0,5.3C-7,5.3 -12.8,4.5 -12.6,2.6Z', '#dcb765');
  forme('M-12.6,2.6C-12.8,4.5 -7,5.3 0,5.3C7,5.3 12.8,4.5 12.6,2.6C10,4 5,4.3 0,4.3C-5,4.3 -10,4 -12.6,2.6Z', '#a97f35', false);
  forme('M-5.9,1.9C-6.3,-2.4 -5.3,-5.6 0,-5.8C5.3,-5.6 6.3,-2.4 5.9,1.9C3,3.1 -3,3.1 -5.9,1.9Z', '#e8c87c');
  forme('M-6.1,-.7C-3,.5 3,.5 6.1,-.7L5.9,1.9C3,3.1 -3,3.1 -5.9,1.9Z', '#b3342c');
  ctx.lineWidth = 0.35; ctx.strokeStyle = '#a97f35';
  ctx.stroke(new Path2D('M-4.4,-3.2Q0,-2.2 4.4,-3.2M-3,-4.7Q0,-4 3,-4.7M-10.6,2.4Q-8.6,1.2 -6.8,.9M10.6,2.4Q8.6,1.2 6.8,.9'));
  ctx.restore();
};
