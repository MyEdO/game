/**
 * La troupe du « Sauvetage du roi nain » : des figurines du jeu, habillées et armées comme lui. Son id décide de sa taille et de ses
 * teintes. MyEdO/game#7981
 */
import { figurineDe } from '../../../src/hote/galerieDesPions';
import type { Corps } from '../../kit/animation/corps';
import { acteurDe } from '../acteurs';

type Entite = Parameters<typeof figurineDe>[1];
export function troupeDuRoi() {
  const corps = (id: string, ent: Entite): Corps => acteurDe(figurineDe(id, ent));
  const de = (species: 'nain' | 'humain') => (id: string, carriere: string, arme: string, cheveux: string, couleurs = {}) =>
    corps(id, { creature: { id: 'humain' }, appearance: { species, sex: 'M', couleurs: { cheveux: { id: `cheveux-${cheveux}` }, ...couleurs } }, carrieres: { [carriere]: 1 }, inventaire: { [arme]: true } } as Entite);
  const orc = (id: string, creature: string) => corps(id, { creature: { id: creature } } as Entite), nain = de('nain'), homme = de('humain');
  return {
    sigmar: homme('sigmar-89', 'frere-loup', 'arme-simple', 'blonds'),
    roi: nain('kurgan', 'brise-fer', 'marteau-de-guerre', 'blancs'),
    captifs: [nain('captif-2', 'garde', 'hache-naine', 'bruns'), nain('captif-1', 'artisan', 'pioche-naine', 'roux'), nain('captif-3', 'artisan', 'marteau-nain', 'noirs', { vet1: { id: 'tissu-bleu-gris' } })],
    vagraz: orc('vagraz', 'orc-noir'),
    unberogens: [homme('unberogen-hache', 'frere-loup', 'grande-hache', 'bruns', { vet1: { id: 'cuir-brun' } }), homme('unberogen-epee', 'eclaireur', 'arme-simple', 'roux'), homme('unberogen-3', 'soldat', 'arme-simple', 'bruns'), homme('unberogen-cerf', 'chasseur', 'arme-simple', 'blonds'),
      homme('unberogen-5', 'soldat', 'arme-simple', 'roux', { vet1: { id: 'tissu-bleu-gris' } }), homme('unberogen-6', 'frere-loup', 'grande-hache', 'noirs', { vet1: { id: 'cuir-noir' } }), homme('unberogen-7', 'eclaireur', 'arme-simple', 'bruns', { vet1: { id: 'tissu-vert' } }), homme('unberogen-8', 'soldat', 'arme-simple', 'noirs', { vet1: { id: 'cuir-brun' } })],
    orcs: [orc('orc-0', 'guerrier-orc'), orc('orc-1', 'orc'), orc('orc-2', 'chef-orc-sauvage'), orc('orc-3', 'orc-sauvage'), orc('orc-4', 'eclaireur-orc'), orc('orc-5', 'orc'), orc('orc-6', 'orc-sauvage'), orc('orc-7', 'guerrier-orc'), orc('orc-8', 'orc'), orc('orc-9', 'eclaireur-orc')],
  };
}
