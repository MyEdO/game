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
];
