/**
 * Le parcours par étapes au gabarit du kit (`parcours`, #6916) : la frise de ses étapes (`friseDesEtapes`), le choix de
 * l'étape ouverte à ses places (`choix/<place>`, `PLACES`), le détail de l'élément pressé, le registre de ce que chaque
 * étape a retenu au porteur du parcours (`registreDesEtapes`), les gestes de pas au coin (`gestesDePas`) et le groupe en
 * bande (`bandeDuGroupe`). Un parcours est une donnée (`Parcours`) : ses zones, les places de chaque étape et la pièce
 * de chacune (`PIECES`, `DETAILS`) ; ce qu'aucune place ne prend va à la place sans ids quand l'étape en déclare une.
 * Chaînes HTML que dispose `parcours.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Element, Entite, Ligne } from '../../src/hote/elements';
import { CADRES, auxPlaces, cadreA, ecran, place } from './ecran';
import { bandeDuGroupe, elementsDeLaPlace, type DessinsDeLHote } from './elements';
import { friseDesEtapes, gestesDePas, registreDesEtapes } from './etapes';
import type { PlaceDuGabarit } from './gabarits';
import { cadre, esc } from './kit';
import { filet } from './listes';
import { DETAILS, PIECES } from './pieces';

/** Une place du choix d'une étape : les éléments qu'elle prend au corps du parcours (`PlaceDuGabarit` ; sans `ids`, ceux
 *  qu'aucune autre place ne prend), la pièce qui les rend (`PIECES`) ; `rubrique`, `note` : les mots qu'elle porte ;
 *  `classe` : celle de sa liste ; `lit`, elle lit ses éléments sans les prendre aux autres places ; `filet`, elle se pose
 *  sous un filet. */
export type PlaceDuParcours = PlaceDuGabarit & { piece: keyof typeof PIECES; note?: string; lit?: true; filet?: true };

/** La disposition d'une étape : la classe de ses panneaux (`serre`, leurs écarts resserrés ; `ident`, le porteur
 *  présenté), les places de son choix, le détail de l'élément pressé (son ruban, un mot, la ligne de sa page qui le
 *  porte ou la puce du porteur ; les éléments qu'il ouvre ; sa pièce ; son titre quand l'étape le nomme). */
export interface DispositionDeLEtape {
  classe?: string;
  choix: Readonly<Record<string, PlaceDuParcours>>;
  detail: { ruban: string | { ligne: string } | { porteur: string }; ids: readonly string[]; piece: keyof typeof DETAILS; titre?: string };
}

/** Un parcours : ses zones (le titre qui porte ses étapes, `Ligne.etapes` ; le corps de l'étape ouverte ; ses gestes de
 *  pas ; celle du bouton qui l'ouvre, dont la page est son porteur ; son groupe), les mots de son groupe en bande, la
 *  disposition de chaque étape, par son id. */
export interface Parcours<E extends string = string> {
  zones: Readonly<Record<'etapes' | 'corps' | 'pas' | 'porteur' | 'groupe', keyof ZonesDeLEcran>>;
  groupe: { titre: string; vide: string };
  etapes: Readonly<Record<E, DispositionDeLEtape>>;
}

/** L'élément de type `type` et d'id `id` parmi `els`. */
const parId = <T extends Element['type']>(els: readonly Element[] | undefined, type: T, id: string) =>
  els?.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);

/** Le ruban du détail : son mot, la ligne de la page du pressé qui le porte, ou le libellé de la puce du porteur. */
const rubanDu = (ruban: DispositionDeLEtape['detail']['ruban'], pressee: Element | undefined, porteur: Entite | undefined) =>
  (typeof ruban === 'string' ? ruban : 'ligne' in ruban ? parId(pressee && 'page' in pressee ? pressee.page?.elements : undefined, 'ligne', ruban.ligne)?.texte ?? '' : parId(porteur?.elements, 'puce', ruban.porteur)?.libelle ?? '');

/** Le parcours `p` au gabarit (`GABARITS.parcours`) sur les zones `z` : la frise des étapes de son titre et la croix du
 *  bouton qui l'ouvre ; le choix de l'étape ouverte, chaque place de sa disposition sa pièce ; le détail de l'élément
 *  pressé (`o.pressee`, le premier sinon) ; le registre de son porteur (la page du bouton qui l'ouvre), les gestes de
 *  pas au coin et le groupe en bande. Vide sans étape ouverte. */
export function parcoursParEtapes(z: Partial<ZonesDeLEcran>, p: Parcours, d: DessinsDeLHote, o: { pressee?: string } = {}): string {
  const lues: Partial<Record<string, readonly Element[]>> = z;
  const zone = (nom: keyof Parcours['zones']) => lues[p.zones[nom]] ?? [];
  const etapes = zone('etapes').find((l): l is Ligne & { etapes: Bouton[] } => l.type === 'ligne' && !!l.etapes)?.etapes;
  const ouverte = etapes?.find((b) => b.presse);
  const disposition = ouverte && (p.etapes[ouverte.id] as DispositionDeLEtape | undefined);
  if (!etapes || !ouverte || !disposition) return '';
  const ouvrir = zone('porteur').find((b): b is Bouton => b.type === 'bouton' && !!b.page);
  const placees = Object.values(disposition.choix).filter((x) => x.ids && !x.lit).flatMap((x) => elementsDeLaPlace(x, lues));
  const contenus = Object.fromEntries(Object.entries(disposition.choix).map(([nom, x]) => {
    const els = x.ids ? elementsDeLaPlace(x, lues) : zone('corps').filter((e) => !placees.includes(e));
    return [nom, els.length ? `${x.filet ? filet({ fondu: true, losange: true }) : ''}${PIECES[x.piece](els, x, d, o.pressee, ouvrir?.page)}` : ''];
  }));
  const detail = disposition.detail;
  const ouverts = elementsDeLaPlace({ zone: p.zones.corps, ids: detail.ids }, lues);
  const pressee = ouverts.find((e) => e.id === o.pressee) ?? ouverts[0];
  const cadres = [
    '<div id="mur" class="bois"></div>',
    `<div class="place-cadre" ${place(CADRES.etapes)}>${cadre(friseDesEtapes(etapes, ouvrir, d), { fond: 'bois', attrs: 'id="etapes" data-piece="etapes"' })}</div>`,
    cadreA(CADRES.choix, auxPlaces('choix', contenus, 'parcoursParEtapes'), { classe: `panneau-de-pieces ${disposition.classe ?? ''}`, attrs: 'id="choix" data-piece="choix"' }),
    cadreA(CADRES.detail, `<div class="page-c">${DETAILS[detail.piece](ouverts, pressee, d, detail.titre, ouvrir?.page)}</div>`, { ruban: esc(rubanDu(detail.ruban, pressee, ouvrir?.page)), classe: `panneau-de-pieces ${disposition.classe ?? ''}`, attrs: 'id="detail" data-piece="detail"' }),
    cadreA(CADRES['registre-des-etapes'], registreDesEtapes(ouvrir?.page, etapes), { fond: 'bois', classe: 'panneau-de-pieces', attrs: 'id="registre-des-etapes" data-piece="registre-des-etapes"' }),
    cadreA(CADRES['pas-du-parcours'], gestesDePas(zone('pas').filter((b): b is Bouton => b.type === 'bouton'), d), { fond: 'bois', attrs: 'id="pas" data-piece="pas-du-parcours"' }),
    cadreA(CADRES['groupe-en-bande'], bandeDuGroupe(zone('groupe').filter((e): e is Entite => e.type === 'entite'), d, p.groupe), { fond: 'bois', attrs: 'id="groupe-en-bande" data-piece="groupe-en-bande"' }),
  ].join('');
  return ecran({ nom: ouverte.libelle, cadres: `<div class="parcours-par-etapes">${cadres}</div>` });
}
