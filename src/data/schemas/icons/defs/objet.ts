import type { IconFamily } from '../types';

/* Fallbacks d'objets — charte : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'objet/arme',
    label: 'Arme',
    trace: '<path d="M6 18L17 7l2-3-3 2L5 17zM8 13l3 3M4 20l2-2"/>',
  },
  {
    id: 'objet/armure',
    label: 'Armure',
    svg:
      `<path ${K} d="M7 3 3.5 6l2 5-.5 9c4 1.6 10 1.6 14 0l-.5-9 2-5L17 3c-.8 2.4-2.7 3.6-5 3.6S7.8 5.4 7 3Z"/>` +
      `<path ${K} d="M12 6.6v14.5M6 14.5c4 1.2 8 1.2 12 0"/>`,
  },
  {
    id: 'objet/heaume',
    label: 'Heaume',
    svg:
      `<path ${K} d="M5 19V11C5 1.5 19 1.5 19 11v8l-5 2h-4Z"/>` +
      `<path ${K} d="M5 9.5h14M12 3.9V21"/>` +
      `<path ${KF} d="M15 14v3M17 13.5v2.5"/>`,
  },
  {
    id: 'objet/munition',
    label: 'Munition',
    trace: '<path d="M5 19L18 6M18 6h-5.500M18 6v5.500M5 19l.500-4.500M5 19l4.500-.500"/>',
  },
  {
    id: 'objet/cape',
    label: 'Cape',
    trace: '<path d="M9 4l3 2 3-2 5 3-2 4-2-1v10H8V10l-2 1-2-4z"/>',
  },
  {
    id: 'objet/consommable',
    label: 'Consommable',
    trace: '<path d="M10 4h4M10.500 4v5.500L6.500 18a1.500 1.500 0 0 0 1.400 2h8.200a1.500 1.500 0 0 0 1.400-2l-4-8.500V4M8.500 15h7"/>',
  },
  {
    id: 'objet/divers',
    label: 'Objet divers',
    trace: '<path d="M8.500 8.500c-3 3-4.500 6-4.500 8.500a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3c0-2.500-1.500-5.500-4.500-8.500zM9 4h6l-1 4.500h-4z"/>',
  },
  {
    id: 'objet/cristal',
    label: 'Cristal',
    // Trois pointes à facettes pleines, plantées dans leur gangue.
    svg:
      `<path ${F} d="M12 2 L15.200 6.200 L14.600 18.500 H9.400 L8.800 6.200 Z M7.700 9.500 L8.300 18.500 H4.900 L3.600 12.800 Z M16.300 10.800 L19 8.600 L20.700 12.600 L18.900 18.500 H15.700 Z M4 19.700 H20 L18.600 22 H5.4 Z"/>`,
  },
  {
    id: 'objet/joyau',
    label: 'Joyau',
    // Table, couronne et culasse d'une pierre taillée.
    svg:
      `<path ${K} d="M7 4.500 H17 L21 9.500 L12 20.500 L3 9.500 Z"/>` +
      `<path ${KF} d="M3 9.500 H21 M7 4.500 L9 9.500 L12 20.500 L15 9.500 L17 4.500 M9 9.500 L12 4.500 L15 9.500"/>`,
  },
  {
    id: 'objet/hache',
    label: 'Hache',
    // Manche en biais, fer plein à tranchant courbe.
    svg:
      `<path ${K} d="M5.2 20.6 C8.5 15.3 11.9 10 15.3 4.5"/>` +
      `<path ${F} d="M14.9 4.1 C17.1 3.8 19.2 4.3 20.9 5.6 C21.6 8.7 20.4 11.7 17.8 13.8 C16.3 11.8 14.5 10.2 12.4 8.9 Z"/>`,
  },
  {
    id: 'objet/lance',
    label: 'Lance',
    // Hampe en biais, fer plein en losange effilé.
    svg:
      `<path ${F} d="M21.2 2.8 C19 4 16.1 5.5 13.9 7.1 L12.9 9.8 L14.2 11.1 L16.9 10.1 C18.5 7.9 20 5 21.2 2.8 Z"/>` +
      `<path ${K} d="M3.5 20.5 C6.9 17.1 10.3 13.7 13.7 10.3"/>`,
  },
  {
    id: 'objet/arbalete',
    label: 'Arbalète',
    // Arbrier plein, arc plein, corde tendue.
    svg:
      `<path ${F} d="M2.9 10.7 C5.6 5.3 18.4 5.3 21.1 10.7 C21.4 11.4 20.5 11.9 20 11.3 C17.4 8.1 6.6 8.1 4 11.3 C3.5 11.9 2.6 11.4 2.9 10.7 Z"/>` +
      `<path ${F} d="M11.1 3.9 C11.7 3.4 12.3 3.4 12.9 3.9 C13.2 9.3 13.6 14.8 14 20.2 C12.7 20.9 11.3 20.9 10 20.2 C10.4 14.8 10.8 9.3 11.1 3.9 Z"/>` +
      `<path ${KF} d="M3.6 10.9 L12 15.2 L20.4 10.9"/>`,
  },
  {
    id: 'objet/dague',
    label: 'Dague',
    trace: '<path d="M5 19l3.500-3.500M7 14l3 3M9.500 15.500L19 5l-1 5-7 7z"/>',
  },
  {
    id: 'objet/baton',
    label: 'Bâton',
    trace: '<path d="M6 20L18 4M15.500 5.500l2.500 2M7 17.500l2 1.500"/>',
  },
  {
    id: 'objet/marteau',
    label: 'Marteau',
    trace: '<path d="M14 4l6 6-3 3-6-6zM12.500 8.500L4 17l3 3 8.500-8.500"/>',
  },
  {
    id: 'objet/fleau',
    label: 'Fléau',
    // Manche, chaîne en trois points, boule pleine pendante à quatre pointes.
    svg:
      `<path ${K} d="M4.6 20.5 C6.2 15.3 7.8 10.1 9.4 4.9"/>` +
      `<circle ${F} cx="11.7" cy="4.1" r="1"/>` +
      `<circle ${F} cx="13.9" cy="5.1" r="1"/>` +
      `<circle ${F} cx="15.5" cy="6.9" r="1"/>` +
      `<circle ${F} cx="16.6" cy="12.6" r="3.7"/>` +
      `<path ${K} d="M19.2 10 L20.2 9 M19.2 15.2 L20.2 16.2 M14 15.2 L13 16.2 M14 10 L13 9"/>`,
  },
  {
    id: 'objet/pot',
    label: 'Pot',
    // Pot de terre bouché : corps plein ceint d'une bande.
    svg:
      `<path ${F} d="M9.9 3.2 C11.3 3 12.7 3 14.1 3.2 L14.1 5.3 L16.3 5.3 L16.3 7.1 L15.4 7.1 C16.9 8 17.9 9.3 18.3 11 L5.7 11 C6.1 9.3 7.1 8 8.6 7.1 L7.7 7.1 L7.7 5.3 L9.9 5.3 Z"/>` +
      `<path ${F} d="M5.5 12.6 L18.5 12.6 C18.7 15.6 17.9 18.3 16.2 20.3 C13.4 20.7 10.6 20.7 7.8 20.3 C6.1 18.3 5.3 15.6 5.5 12.6 Z"/>`,
  },
  {
    id: 'objet/bouclier',
    label: 'Bouclier',
    trace: '<path d="M12 3l7.500 2.500v5.500c0 4.800-3.200 8-7.500 9.500-4.300-1.500-7.500-4.700-7.500-9.500V5.500z"/>',
  },
  {
    id: 'objet/canon',
    label: 'Canon',
    trace: '<path d="M3 10h13l5 1.500v3L16 16H3zM3 10v6"/><circle cx="8" cy="18.500" r="2.500"/>',
  },
  {
    id: 'objet/couronne',
    label: 'Couronne',
    trace: '<path d="M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10"/>',
  },
  {
    id: 'objet/anneau',
    label: 'Anneau',
    // Un jonc épais, sa pierre taillée en haut.
    svg: `<circle ${K} cx="12" cy="15.2" r="6.3"/>` + `<path ${F} d="M9 3 H15 L17.200 5.800 L12 10.400 L6.800 5.800 Z"/>`,
  },
  {
    id: 'objet/amulette',
    label: 'Amulette',
    // Une chaîne qui tient une pierre sertie.
    svg: `<path ${K} d="M4.500 3 C5 8.500 8 11.500 12 12.200 C16 11.500 19 8.500 19.500 3"/>` + `<path ${F} d="M12 11.600 L16 16.200 L12 21.800 L8 16.200 Z"/>`,
  },
  {
    id: 'objet/tonneau',
    label: 'Tonneau',
    trace: '<path d="M7 3h10c2 4 2 14 0 18H7C5 17 5 7 7 3zM5.700 8h12.600M5.700 16h12.600"/>',
  },
  {
    id: 'objet/masque',
    label: 'Masque',
    trace: '<path d="M4 7c5-2 11-2 16 0 0 6-3 11-8 11S4 13 4 7zM8 10.500h2.500M13.500 10.500H16M9.500 14.500c1.500 1 3.500 1 5 0"/>',
  },
  {
    id: 'objet/main',
    label: 'En main',
    trace: '<path d="M8 13V6.500a1.500 1.500 0 0 1 3 0V11M11 11V5a1.500 1.500 0 0 1 3 0v6M14 11V6.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 6.500-6 6.500S6 18 5 15.500l-1.200-3c-.5-1.500 1.500-2.300 2.500-1l1.700 2"/>',
  },
  {
    id: 'objet/sac',
    label: 'Sac',
    trace: '<path d="M8 8h8l3 11a1.500 1.500 0 0 1-1.500 2h-11A1.500 1.500 0 0 1 5 19zM9 8V6a3 3 0 0 1 6 0v2"/>',
  },
  {
    id: 'objet/palette',
    label: 'Palette',
    trace: '<path d="M12 4c-4.700 0-8.500 3.400-8.500 7.600 0 4 3.300 7.400 7.500 7.400 1.300 0 1.800-.900 1.300-1.900-.6-1.200.2-2.400 1.600-2.400h2.300c2.400 0 4.300-1.800 4.300-4.100C20.500 6.900 16.700 4 12 4z"/><circle cx="8" cy="10" r=".9"/><circle cx="12" cy="7.800" r=".9"/><circle cx="16" cy="9.500" r=".9"/>',
  },
  {
    id: 'objet/baliste',
    label: 'Baliste',
    trace: '<path d="M4 18l14-9M6 8c5 0 9 4 9 9M4 18l1-4M4 18l4 .5M18 9l2-3"/>',
  },
  {
    id: 'objet/ecritoire',
    label: 'Écritoire',
    trace: '<path d="M4 14h9v2c2 1 2 5 0 5H4c-2 0-2-4 0-5zM3 12h11M8 11C10 6 15 3 21 3c0 5-4 8-10 8"/>',
  },
  {
    id: 'objet/plume',
    label: 'Plume',
    trace: '<path d="M4 21C7 13 13 7 20 4M6 17C6 9 12 4 21 3c0 8-5 13-13 13"/>',
  },
  {
    id: 'objet/flacon',
    label: 'Flacon',
    trace: '<path d="M10 3h4v6c4 1 5 4 5 7 0 4-3 5-7 5s-7-1-7-5c0-3 1-6 5-7zM9 3h6M5.500 15h13"/>',
  },
  {
    id: 'objet/lanterne',
    label: 'Lanterne',
    trace: '<path d="M8 9h8v9H8zM7 21h10v-3H7zM8 9l2-3h4l2 3M12 16c-2-1-1-3 0-4 1 1 2 3 0 4z"/><circle cx="12" cy="4" r="2"/>',
  },
  {
    id: 'objet/torche',
    label: 'Torche',
    trace: '<path d="M12 14v8M9 11h6l-1 4h-4zM12 11c-4-2-3-5 0-9 1 3 4 6 0 9z"/>',
  },
  {
    id: 'objet/bougie',
    label: 'Bougie',
    trace: '<path d="M10 9h4v8h-4zM5 17h14c-1 3-3 4-7 4s-6-1-7-4zM12 7c-1.500-1-1-3 0-4 1 1 1.500 3 0 4z"/>',
  },
  {
    id: 'objet/couchage',
    label: 'Sac de couchage',
    trace: '<path d="M18 7H5v11h13M8 6v13M14 6v13M9 6c0-3 5-3 5 0"/><ellipse cx="18" cy="12.500" rx="3" ry="5.500"/>',
  },
  {
    id: 'objet/grappin',
    label: 'Grappin',
    trace: '<path d="M12 7v14M4 11c0 7 6 7 8 4 2 3 8 3 8-4M4 11l-1.500 2M4 11l2 1.500M20 11l1.500 2M20 11l-2 1.500"/><circle cx="12" cy="5" r="2"/>',
  },
  {
    id: 'objet/pied-de-biche',
    label: 'Pied-de-biche',
    trace: '<path d="M5 21L16 7c2-3 5-1 4 2M4 19.500L6.500 21.500M18.500 8.500L21.500 9.500"/>',
  },
  {
    id: 'objet/perche',
    label: 'Perche',
    trace: '<path d="M4 21L20 3M7 15.500l2 2M15 6.500l2 2"/>',
  },
  {
    id: 'objet/canne-a-peche',
    label: 'Canne à pêche',
    trace: '<path d="M3 21L18 3M18 3v12c0 3-4 3-4 0M8 14l2 2"/>',
  },
  {
    id: 'objet/piege',
    label: 'Piège à mâchoires',
    trace: '<path d="M4 14l2-6 2 5 2-7 2 7 2-7 2 7 2-5 2 6"/><ellipse cx="12" cy="16" rx="9" ry="4.500"/>',
  },
  {
    id: 'objet/longue-vue',
    label: 'Longue-vue',
    trace: '<path d="M3 17l6-3 1.500 3-6 3zM8.500 13.500l6-3.500 2 4-6 3.500zM14 9l5-3 3 5.500-5 3z"/>',
  },
  {
    id: 'objet/briquet',
    label: 'Boîte à amadou',
    trace: '<path d="M4 12h16v8H4zM6 12l2-3h11l-2 3M13 8l3-3 3 2M9 6L7 3M12 5l0-3"/>',
  },
  {
    id: 'objet/luth',
    label: 'Luth',
    trace: '<path d="M13 11l6-7M17 3l3.500 3M13 10c4 2 4 7 1 9.500-3 2.500-8 2-9-1-1-4 3-9 8-8.500z"/><circle cx="10.5" cy="15" r="1.5"/>',
  },
  {
    id: 'objet/cartes',
    label: 'Paquet de cartes',
    trace: '<path d="M9 5h7v12H9zM9 7l-5 2 3 10 2-.700M16 7l4 2-3 10-3-2M12.500 13c-3-2-2-4 0-3 2-1 3 1 0 3z"/>',
  },
  {
    id: 'objet/menottes',
    label: 'Menottes',
    trace: '<path d="M9 9l2-2h2l2 2"/><circle cx="6.5" cy="14" r="4"/><circle cx="17.5" cy="14" r="4"/>',
  },
  {
    id: 'objet/seau',
    label: 'Seau',
    trace: '<path d="M5 9h14l-2 12H7zM5 9c0-8 14-8 14 0M6 13h12M6.800 18h10.400"/>',
  },
  {
    id: 'objet/sextant',
    label: 'Sextant',
    trace: '<path d="M12 4L4 17c5 4 11 4 16 0zM12 4l2 14M8 11h8"/>',
  },
  {
    id: 'objet/sphere-armillaire',
    label: 'Sphère armillaire',
    trace: '<path d="M12 19v3M8 22h8"/><circle cx="12" cy="11" r="8"/><ellipse cx="12" cy="11" rx="8" ry="3"/><ellipse cx="12" cy="11" rx="3" ry="8"/>',
  },
  {
    id: 'objet/craie',
    label: 'Craie et fusain',
    trace: '<path d="M4 16l9-9 3 3-9 9H4zM12 19l7-5 2 2-7 5h-2z"/>',
  },
  {
    id: 'objet/boulier',
    label: 'Boulier',
    trace: '<path d="M3 4h18v16H3zM3 9h18M3 15h18M7 7v4M10 7v4M16 7v4M8 13v4M14 13v4M17 13v4"/>',
  },
  {
    id: 'objet/pelle',
    label: 'Pelle',
    trace: '<path d="M19 3l-8 9M17 2l4 3M8 10l6 5c-1 4-5 6-9 6 0-4 0-8 3-11z"/>',
  },
  {
    id: 'objet/pioche',
    label: 'Pioche',
    trace: '<path d="M5 21L15 8M6 5c5-3 13 2 14 9-3-4-7-7-14-9z"/>',
  },
  {
    id: 'objet/clou',
    label: 'Clous',
    trace: '<path d="M5 4h5M7.500 4v15M14 7l5 2M16.500 8L13 21"/>',
  },
  {
    id: 'objet/crochetage',
    label: 'Outils de crochetage',
    trace: '<path d="M11 7L5 20M12 7v14l2 1M13 7l5 12 2-1"/><circle cx="12" cy="5" r="2.5"/>',
  },
  {
    id: 'objet/balai',
    label: 'Balai',
    trace: '<path d="M19 3l-8 10M8 11l6 5-4 6-7-5zM7 17l-1 2M10 18l-1 2"/>',
  },
  {
    id: 'objet/brosse',
    label: 'Brosse',
    trace: '<path d="M3 8c5-3 13-3 18 0v5H3zM5 13v5M9 13v5M12 13v5M15 13v5M19 13v5"/>',
  },
  {
    id: 'objet/peigne',
    label: 'Peigne',
    trace: '<path d="M3 7c5-3 13-3 18 0v11M3 7v11M3 11h18M7 11v7M11 11v7M15 11v7M18 11v7"/>',
  },
  {
    id: 'objet/miroir',
    label: 'Miroir',
    trace: '<path d="M12 16v6M9 9l3-4"/><ellipse cx="12" cy="9.500" rx="5.500" ry="6.500"/>',
  },
  {
    id: 'objet/ciseau',
    label: 'Ciseau',
    trace: '<path d="M5 20l1-4 6-6 2 2-6 6zM12 10l5-6 3 3-6 5"/>',
  },
  {
    id: 'objet/scie',
    label: 'Scie',
    trace: '<path d="M15 6L3 14l1 4 2-2 1 2 2-2 1 1 2-3 1 2 4-4zM15 6c4-2 7 1 6 4-1 2-3 2-5 2z"/>',
  },
  {
    id: 'objet/mortier',
    label: 'Mortier et pilon',
    trace: '<path d="M4 11h16c0 5-3 6-5 7l1 3H8l1-3c-2-1-5-2-5-7zM13 11l5-8"/>',
  },
  {
    id: 'objet/pinceau',
    label: 'Pinceau',
    trace: '<path d="M4 21l9-10M12 10l3 3M12 10c1-4 4-5 8-7-1 4-2 8-5 10"/>',
  },
  {
    id: 'objet/pince',
    label: 'Pince',
    trace: '<path d="M12 11L6 21M12 11l5 10M12 11C7 8 8 4 10 2v4l2 1 2-1V2c2 2 3 6-2 9z"/>',
  },
  {
    id: 'objet/pipe',
    label: 'Pipe',
    trace: '<path d="M4 10h7v6c2-1 4-4 10-7M4 10c0 7 1 10 4 10 2 0 4-2 4-5M7 7c-2-2 2-2 0-5"/>',
  },
  {
    id: 'objet/sifflet',
    label: 'Sifflet',
    trace: '<path d="M3 9h11M3 9v4h7M14 9a5 5 0 1 1-4 4M8 9v2"/><circle cx="14" cy="14" r="1.5"/>',
  },
  {
    id: 'objet/cor',
    label: 'Cor',
    trace: '<path d="M3 5l2-1c1 6 5 8 9 6l6-4M3 5c1 9 8 15 17 13"/><path d="M20 6c2 3 2 9 0 12-2-3-2-9 0-12z"/>',
  },
  {
    id: 'objet/etendard',
    label: 'Étendard',
    trace: '<path d="M5 2v20M5 4h15l-3 5 3 5H5"/>',
  },
  {
    id: 'objet/alambic',
    label: 'Alambic',
    trace: '<path d="M6 6c0-3 5-3 5 0l1 4c4 3 3 9 0 9H5c-3 0-4-6 0-9zM10 4c5-1 7 3 8 8M15 13h6l-1 7h-4z"/>',
  },
  {
    id: 'objet/poupee',
    label: 'Poupée',
    trace: '<path d="M9 11h6l2 9H7zM9 12l-4 3M15 12l4 3M10 20v2M14 20v2"/><circle cx="12" cy="7" r="4"/>',
  },
  {
    id: 'objet/ecuelle',
    label: 'Écuelle',
    trace: '<path d="M3 11h16c0 6-3 9-8 9s-8-3-8-9zM15 11l5-8"/>',
  },
  {
    id: 'objet/sablier',
    label: 'Sablier',
    trace: '<path d="M6 3h12M6 21h12M7 3c0 5 4 6 4 9s-4 4-4 9M17 3c0 5-4 6-4 9s4 4 4 9"/>',
  },
  {
    id: 'objet/pendule',
    label: 'Pendule',
    trace: '<path d="M5 3c5 2 7 5 7 9M12 12l4 4-4 6-4-6z"/>',
  },
  {
    id: 'objet/cachet',
    label: 'Cachet de cire',
    trace: '<path d="M11 12l5 3M15 10l-2 3M14 9c-1-4 2-7 5-6s3 5-2 8z"/><circle cx="8" cy="17" r="4.5"/>',
  },
  {
    id: 'objet/aiguille',
    label: 'Fil et aiguille',
    trace: '<path d="M4 6h9M4 18h9M5 6v12M12 6v12M5 10h7M5 14h7M12 15c5 2 3-6 6-9M20 3l-3 18"/>',
  },
  {
    id: 'objet/depouille',
    label: 'Dépouille',
    trace: '<path d="M10 2l2 2 2-2 1 4 5-1 1 3-4 2v5l4 3-3 3-4-3-2 3-2-3-4 3-3-3 4-3v-5L3 8l1-3 5 1z"/>',
  },
  {
    id: 'objet/lingot',
    label: 'Lingots',
    trace: '<path d="M9 5h6l2 6H7zM4 14h5l2 6H2zM15 14h5l2 6h-9z"/>',
  },
  {
    id: 'objet/pierre',
    label: 'Pierre',
    trace: '<path d="M3 17l2-8 6-5 7 2 3 7-2 7H6zM5 9l8 3 5-6M13 12l1 8"/>',
  },
  {
    id: 'objet/chiffon',
    label: 'Chiffon',
    trace: '<path d="M3 9c3-4 6-1 9-4s8 0 8 4c2 4 0 6 0 9-4 2-6 0-9 1s-8 1-7-4c-1-2-1-4-1-6zM13 7c-1 4 1 7 0 10M17 9c-1 3 0 5 0 7M7 12c1 2 0 3 0 5"/>',
  },
  {
    id: 'objet/rouage',
    label: 'Rouages',
    trace: '<path d="M9 6v2M9 20v2M1 14h2M15 14h2M3.500 8.500L5 10M13 18l1.500 1.500M3.500 19.500L5 18M13 10l1-1"/><circle cx="9" cy="14" r="5"/><circle cx="9" cy="14" r="1.5"/><circle cx="18" cy="5" r="2.5"/>',
  },
  {
    id: 'objet/besicles',
    label: 'Besicles',
    trace: '<path d="M10.500 12c0-1.500 3-1.500 3 0M3 11L2 7M21 11l1-4"/><circle cx="6.5" cy="13" r="4"/><circle cx="17.5" cy="13" r="4"/>',
  },
  {
    id: 'objet/trepied',
    label: 'Trépied',
    trace: '<path d="M8 4h8v4H8zM12 8L5 21M12 8l7 13M12 8v13M9 14h6"/>',
  },
  {
    id: 'objet/reliquaire',
    label: 'Reliquaire',
    trace: '<path d="M4 10l8-7 8 7v11H4zM3 21h18M8 18v-5c0-4 8-4 8 0v5zM10.500 16l3-3"/>',
  },
  {
    id: 'objet/bottes',
    label: 'Bottes',
    trace: '<path d="M5 3h6v10c2 2 5 2 5 5v2H5zM5 6h6M11 5h6v9c2 1 3 2 3 4v2h-4"/>',
  },
  {
    id: 'objet/chapeau',
    label: 'Chapeau',
    trace: '<path d="M2 15c4-3 16-3 20 0-5 4-15 4-20 0zM6 13C6 6 9 4 12 5c3-1 6 1 6 8M6.500 11c4 2 7 2 11 0"/>',
  },
  {
    id: 'objet/gants',
    label: 'Gants',
    trace: '<path d="M6 21l1-7-3-4c0-2 2-2 3 0V4c0-1.500 2-1.500 2 0V3c0-1.500 2-1.500 2 0v1c0-1.500 2-1.500 2 0v2c0-1.500 2-1.500 2 0v8l1 7zM7 17h8"/>',
  },
  {
    id: 'objet/tenue',
    label: 'Vêtement',
    trace: '<path d="M8 3L2 8l2 5 3-1v9h10v-9l3 1 2-5-6-5c-2 3-6 3-8 0zM7 15h10M12 6v6"/>',
  },
  {
    id: 'objet/insigne',
    label: 'Insigne',
    trace: '<path d="M9 2h6v6H9zM12 9l2 4 4 .500-3 3 1 4.500-4-2-4 2 1-4.500-3-3 4-.500z"/>',
  },
  {
    id: 'objet/casque',
    label: 'Casque',
    trace: '<path d="M5 19C3 9 6 3 12 3s9 6 7 16l-4 2v-7H9v7zM4.500 11h15M12 3v11"/>',
  },
  {
    id: 'objet/brassards',
    label: 'Brassards',
    trace: '<path d="M4 5c2-1 4-1 6 0L9 19c-1 1-3 1-4 0zM14 5c2-1 4-1 6 0l-1 14c-1 1-3 1-4 0zM4.500 10h5M14.500 10h5"/>',
  },
  {
    id: 'objet/jambieres',
    label: 'Jambières',
    trace: '<path d="M4 3h6l-1 14h2v4H5V17zM14 3h6l-1 14h2v4h-6V17zM4.500 9h5M14.500 9h5"/>',
  },
  {
    id: 'objet/mailles',
    label: 'Cotte de mailles',
    trace: '<path d="M8 3L2 7l2 5 3-1v10h10V11l3 1 2-5-6-4c-2 3-6 3-8 0zM7 12c2 1.500 3 1.500 5 0s3-1.500 5 0M7 16c2 1.500 3 1.500 5 0s3-1.500 5 0"/>',
  },
];
