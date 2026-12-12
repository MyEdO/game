/** Les huit terrains de la table de découverte (Lustria 84 l.23-32). Plans et maîtres facultatifs
 * sont des adaptations du roguelite (#6505, #4960). Les défenses du livre restent celles des fouilles
 * (Lustria 84 l.44-51). Affronter le maître ne vaut pas capture d’une cité vivante. */
import { buildScene, entreeDe, type Catalogue, type Scene } from '../../../../src/noyau';

interface Salle {
  nom: string;
  sol: string;
  plan: string[];
  maitre?: string;
}

const legende = {
  B: 'bois', M: 'mur', D: 'dalle', P: 'planches', A: 'marbre', R: 'route',
  C: 'cendre', O: 'ossuaire', T: 'tourbe', H: 'herbe', E: 'eau', S: 'sable',
};

const salles = new Map<string, Salle>([
  ['rien-ne-subsiste', {
    nom: 'Le sentier perdu', sol: 'herbe',
    plan: [
      'BBBB...RR..BB',
      'BB....RR....B',
      'B..T.RR..BB..',
      '...TRR...BB..',
      'BB..RRR....TT',
      'BB...BRRR..TT',
      '...BBB..RR..B',
      '.T.....RR..BB',
      '.TT...RR...BB',
      'BB...RR...BBB',
    ],
  }],
  ['cite-ensevelie', {
    nom: 'La pointe de la pyramide', sol: 'cendre',
    plan: [
      'BB...SSS...BB',
      'B...SDDDS...B',
      '...SDDAADS...',
      '..SDDDAADDS..',
      '.SSDDDDDDDSS.',
      '...SSDDDSS...',
      '.....DDD..BB.',
      '..BB..DS...B.',
      'BBB..SSS.....',
      'B....SSS..BB.',
    ],
  }],
  ['cite-engloutie', {
    nom: 'La chaussée noyée', sol: 'dalle', maitre: 'kroxigor',
    plan: [
      'EEE.......EEE',
      'EE..AAAAA..EE',
      'EE.........EE',
      'EEE..EEE..EEE',
      'EE..EEEEE..EE',
      'EE..PPPPP..EE',
      'EE..EEEEE..EE',
      'EEE..EEE..EEE',
      'EE.........EE',
      'EESS.....SSEE',
    ],
  }],
  ['cite-profanee', {
    nom: 'La fosse des cendres', sol: 'pierre', maitre: 'vermine-de-choc',
    plan: [
      'MMMM.....MMMM',
      'M...OOOOO...M',
      'M..M.....M..M',
      '...M..O..M...',
      '.C...OOO...C.',
      '.CC..MMM..CC.',
      '..C.......C..',
      'M..MM...MM..M',
      'M...CC.CC...M',
      'MM.........MM',
    ],
  }],
  ['cite-pillee', {
    nom: 'Le bivouac des pillards', sol: 'terre', maitre: 'brigand',
    plan: [
      'BBB..RRR..BBB',
      'B....RRR....B',
      '..MM..R..MM..',
      '..DD.RR..DD..',
      '.....R....TT.',
      '.TT..RRR..TT.',
      '.TT...MRR....',
      'B..MMM..R..BB',
      'B......RR...B',
      'BB....RR...BB',
    ],
  }],
  ['cite-abandonnee', {
    nom: 'Le nid sous les lianes', sol: 'herbe', maitre: 'razordon',
    plan: [
      'BBB..OOO..BBB',
      'BB..OOOOO..BB',
      'B..TT...TT..B',
      '...B.....B...',
      'T..BB...BB..T',
      'TT...TBT...TT',
      'B..D..B..D..B',
      'B..DD...DD..B',
      'BB..DDDDD..BB',
      'BBB..DDD..BBB',
    ],
  }],
  ['cite-en-ruine', {
    nom: 'Les portiques brisés', sol: 'dalle', maitre: 'saurus',
    plan: [
      'MM...AAA...MM',
      'M....AAA....M',
      'M..M.....M...',
      '..HH...MMM.HH',
      '..HM......HHH',
      '...MM....M..H',
      'HH.....H.....',
      'B..M..HH.M..B',
      'BB....H.....B',
      'BM.........MB',
    ],
  }],
  ['cite-vivante', {
    nom: 'Le parvis des bassins', sol: 'marbre', maitre: 'garde-du-temple-saurus',
    plan: [
      'MMM...D...MMM',
      'M...DDDDD...M',
      '..M...D...M..',
      '.EEE..D..EEE.',
      '.EEE..D..EEE.',
      '..M...D...M..',
      'DDDDDDDDDDDDD',
      '..M...D...M..',
      'M.....D.....M',
      'MM...DDD...MM',
    ],
  }],
]);

/** Au sud, une file libre pour le groupe, même si son effectif a changé depuis le départ.
 * Les mêmes cases sont jouables en exploration et au combat, sans faire apparaître le maître avant le choix. */
function plateau(salle: Salle, id: string, label: string, effectif: number, cat: Catalogue, maitre?: string): Scene {
  const { plan, sol } = salle;
  const largeur = plan[0].length;
  const axe = Math.floor(largeur / 2);
  const lignes = [...plan, ...Array<string>(Math.max(1, effectif)).fill('.'.repeat(largeur))];
  return buildScene({
    id, label, size: [largeur, lignes.length], terrain: sol, legend: legende, levels: { z0: lignes.join('\n') },
    heroStart: [axe, plan.length], ambientLight: 'jour',
    encounters: maitre ? [{
      id: RENCONTRE, enemies: [{ creature: { id: maitre }, pos: { x: axe, y: 1 }, facing: 'S' }],
    }] : [],
  }, cat);
}

const RENCONTRE = 'maitre-du-site';

export function sceneDuSite(rangee: string, id: string, label: string, cat: Catalogue): Scene {
  const salle = salles.get(rangee);
  if (!salle) throw new Error('Rangée de site inconnue ' + rangee);
  return plateau(salle, id, label, 4, cat);
}

export function rencontreDuSite(rangee: string, effectif: number, cat: Catalogue) {
  const salle = salles.get(rangee);
  if (!salle?.maitre) return null;
  const maitre = entreeDe('creatures', salle.maitre, cat);
  if (!maitre) throw new Error('Maître de site absent du catalogue ' + salle.maitre);
  return {
    scene: plateau(salle, 'maitre-' + rangee, salle.nom, effectif, cat, salle.maitre),
    rencontre: RENCONTRE, nom: maitre.label,
  };
}
