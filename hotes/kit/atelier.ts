/**
 * Le gabarit d'atelier (MyEdO/game#7507) : un outil qui range des choses et en montre une. Sa barre (le titre, ses lieux
 * en onglets, le menu de ses fichiers) ; à gauche la liste ou les réglages, sous leur tête et leurs onglets s'ils en ont ;
 * à droite la chose ouverte, ses gestes en tête, son pied. La vue est une donnée que le module dessine, hors ses deux
 * corps, déjà rendus par le kit. L'écran est à la taille réelle de la vue (`data-echelle`, `ajusterLaScene`) ; sous
 * 900 px, il montre un cadre à la fois (`montre`). `poserLEcran` (`pose.ts`) le pose zone par zone (`data-zone-posee`).
 */
import { CADRES, ecran, menuDeGestes, place } from './ecran';
import type { GesteDePage } from './elements';
import { cadre, esc, onglets, plaque, type DessinDIcone } from './kit';
import { valeursDuReglage, type ReglageDePage } from './saisies';
import { glose, nom, rubrique, titre } from './textes';

export interface DessinsDeLAtelier { icone: (id: string) => DessinDIcone }

/** Un geste que la page écoute (`data-a`, et `data-k` s'il a une clé), en plaque : `armee`, le principal ; `fermee`,
 *  désactivé ; `titre`, sa bulle. */
export interface GesteDeLAtelier { a: string; k?: string; libelle: string; armee?: boolean; fermee?: boolean; titre?: string }
/** Un onglet, son compte s'il en a un, `ouvert` pour un seul du rang. */
export interface OngletDeLAtelier { id: string; nom: string; compte?: number; ouvert?: boolean }
/** Un menu ⋮ : son nom et ses gestes ; sous eux, `aide`, le geste local que la page écoute (`data-geste`), puis `reglage`. */
export interface MenuDeLAtelier { nom: string; gestes: readonly GesteDeLAtelier[]; aide?: GesteDePage; reglage?: ReglageDePage }

/** Un corps, HTML déjà rendu par le kit ; `cle`, l'identité de ce qu'il montre : son défilement repart du haut quand elle change. */
export interface CorpsDeLAtelier { cle: string; html: string }

export interface VueDeLAtelier {
  titre: string;
  /** Les lieux de l'outil ; leur clic joue le geste `lieu`, l'id en `data-k`. */
  lieux: readonly OngletDeLAtelier[];
  fichiers?: MenuDeLAtelier;
  /** Le cadre montré sous 900 px. */
  montre: 'gauche' | 'droite';
  gauche: {
    /** La tête des réglages ; le clic d'un de leurs onglets joue le geste `onglet`, l'id en `data-k`. */
    tete?: { retour: GesteDeLAtelier; titre: string; geste?: GesteDeLAtelier; onglets?: readonly OngletDeLAtelier[] };
    corps: CorpsDeLAtelier;
  };
  droite: {
    /** Le geste qui rend la gauche, montré sous 900 px seulement. */
    retour?: GesteDeLAtelier;
    gestes?: readonly GesteDeLAtelier[];
    menu?: MenuDeLAtelier;
    corps: CorpsDeLAtelier;
    pied?: { texte?: string; gestes?: readonly GesteDeLAtelier[] };
  };
}

/** Chaque cadre à son rôle de `CADRES`, `extension` : les axes où il suit la vue, et ses zones de haut en bas. */
export const ATELIER = {
  cadres: [
    { role: 'barre-d-outils', fond: 'bois', extension: 'x', zones: ['titre', 'lieux', 'fichiers'] },
    { role: 'atelier-gauche', fond: 'parchemin', extension: 'y', zones: ['tete', 'onglets', 'corps'] },
    { role: 'atelier-droite', fond: 'parchemin', extension: 'xy', zones: ['gestes', 'corps', 'pied'] },
  ],
  socle: [],
  classe: 'lieu',
} as const satisfies { cadres: readonly { role: keyof typeof CADRES; fond: string; extension: string; zones: readonly string[] }[]; socle: readonly never[]; classe: 'lieu' };

type ZonesDe<C> = C extends { role: infer R extends string; zones: readonly (infer Z extends string)[] } ? `${R}/${Z}` : never;
/** Une zone de l'atelier, `<role>/<zone>`, que la pose remplace à part et qu'elle redessine si on la force. */
export type ZoneDeLAtelier = ZonesDe<(typeof ATELIER)['cadres'][number]>;

const geste = ({ a, k, libelle, armee, fermee, titre: bulle }: GesteDeLAtelier, icone?: DessinDIcone): string =>
  plaque(esc(libelle), `data-a="${esc(a)}"${k === undefined ? '' : ` data-k="${esc(k)}"`}`, { armee, fermee, titre: esc(bulle ?? ''), icone });
const gestes = (liste: readonly GesteDeLAtelier[] = []): string => liste.map((g) => geste(g)).join('');
const reglage = (r: ReglageDePage, d: DessinsDeLAtelier): string => rubrique({ texte: esc(r.nom) }) + valeursDuReglage(r, d);
const menu = (m: MenuDeLAtelier | undefined, d: DessinsDeLAtelier): string => {
  if (!m) return '';
  const aide = m.aide ? plaque(esc(m.aide.libelle), `data-geste="${esc(m.aide.id)}"`) : '';
  return menuDeGestes(esc(m.nom), gestes(m.gestes) + aide + (m.reglage ? reglage(m.reglage, d) : ''));
};
const rang = (liste: readonly OngletDeLAtelier[], joue: string): string =>
  onglets(liste.map(({ id, nom: n, compte }) => [esc(id), esc(n), compte]), esc(liste.find((o) => o.ouvert)?.id ?? ''), { geste: joue });

/** Ce que porte chaque zone, un corps à son identité. */
const zonesDe = ({ titre: t, lieux, fichiers, gauche: { tete, corps }, droite }: VueDeLAtelier, d: DessinsDeLAtelier): Record<ZoneDeLAtelier, string | CorpsDeLAtelier> => ({
  'barre-d-outils/titre': titre({ texte: esc(t), ecran: true }),
  'barre-d-outils/lieux': rang(lieux, 'lieu'),
  'barre-d-outils/fichiers': menu(fichiers, d),
  'atelier-gauche/tete': tete ? `${geste(tete.retour, d.icone('interface/chevron-gauche'))}${nom({ texte: esc(tete.titre) })}${tete.geste ? geste(tete.geste) : ''}` : '',
  'atelier-gauche/onglets': tete?.onglets ? rang(tete.onglets, 'onglet') : '',
  'atelier-gauche/corps': corps,
  'atelier-droite/gestes': `${droite.retour ? `<div class="retour-a-la-gauche">${geste(droite.retour, d.icone('interface/chevron-gauche'))}</div>` : ''}${gestes(droite.gestes)}${menu(droite.menu, d)}`,
  'atelier-droite/corps': droite.corps,
  'atelier-droite/pied': droite.pied ? `${droite.pied.texte ? glose({ texte: esc(droite.pied.texte) }) : ''}${gestes(droite.pied.gestes)}` : '',
});

/** L'écran d'atelier (`ATELIER`) sur la vue `vue`. Toutes ses zones sont toujours posées, vides au besoin : la pose
 *  retrouve chacune d'un état à l'autre. */
export function atelierDuKit(vue: VueDeLAtelier, d: DessinsDeLAtelier): string {
  const portees = zonesDe(vue, d);
  const zone = (cle: ZoneDeLAtelier, nomDeZone: string) => {
    const porte = portees[cle];
    return typeof porte === 'string' ? `<div class="zone-${nomDeZone}" data-zone-posee="${cle}">${porte}</div>`
      : `<div class="zone-corps defile" data-zone-posee="${cle}" data-defile="liste" data-cle="${esc(porte.cle)}">${porte.html}</div>`;
  };
  const cadres = ATELIER.cadres.map(({ role, fond, extension, zones }) =>
    `<div class="place-cadre ${role}" ${place(CADRES[role])} data-extension="${extension}">${
      cadre(zones.map((z) => zone(`${role}/${z}` as ZoneDeLAtelier, z)).join(''), { fond, classe: 'pan' })}</div>`).join('');
  return `<div class="atelier-du-kit" data-echelle="reelle" data-montre="atelier-${vue.montre}/corps">${ecran({ nom: vue.titre, classe: ATELIER.classe, cadres })}</div>`;
}
