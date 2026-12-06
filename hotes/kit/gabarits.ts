/**
 * LES GABARITS D'ÉCRAN DU KIT (#5236) : chaque gabarit est une table sérialisable, sans fonction, que Godot peut lire
 * aussi : son titre (au cartouche, son icône et la zone qui le nomme ; ou en bannière d'issue, la zone qui la nomme),
 * ses cadres à leur rôle de `CADRES`, chacun son ruban et les zones qu'il porte dans leur ordre, et les zones de son
 * socle. `monterLeGabarit` en est le seul interprète ; le geste qui avance, propre à l'écran que le projet monte, lui est
 * passé à part.
 * MyEdO/game#5236 MyEdO/game#5742
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import type { ZonesDuRecit } from '../../src/hote/recit';
import type { ZonesDuSalon } from '../../src/hote/salon';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place, rangeeDeCases } from './ecran';
import { carteDeLEntite, dessinerLesElements, rangDeLEntite, type DessinsDeLHote } from './elements';
import { actionDeCoin, esc } from './kit';
import { separateur } from './listes';
import { defile, issue } from './pages';

/** Les zones que les gabarits nomment. */
type Zones = ZonesDeLEcran & ZonesDuSalon & ZonesDuRecit;
/** Une zone que nomme un gabarit. */
type Zone = keyof Zones;

/** Un cadre d'un gabarit : son rôle dans la scène fixe, son ruban, sa disposition (`en`) et les zones qu'il porte dans
 *  leur ordre. `liste` : ce qu'il porte en liste qui défile, chaque entité à son rang ; `cases` : comme le socle, chaque
 *  entité en carte, côte à côte, ses autres éléments ensemble dans une case qui défile (`casesDeLaZone`), sur le
 *  fond du socle. */
export interface CadreDuGabarit { role: keyof typeof CADRES; ruban: string; en: 'liste' | 'cases'; zones: readonly Zone[] }

/** Le titre d'un gabarit, la zone de l'entité qui le nomme : au `cartouche`, avec l'id de son icône ; ou en bannière
 *  d'`issue` (`issue` de `pages.ts`), sur la cour. */
export type TitreDuGabarit = { au: 'cartouche'; icone: string; zone: Zone } | { au: 'issue'; zone: Zone };

/** Un gabarit : son titre, ses cadres, les zones de son socle dans leur ordre. */
export interface Gabarit { titre: TitreDuGabarit; cadres: readonly CadreDuGabarit[]; socle: readonly Zone[] }

/** Les gabarits d'écran. `gestion` : la compagnie à composer (`nouvelle-partie`), créer le sien avant de recruter.
 *  `recit` : l'issue d'un combat, sa bannière, l'action unique dessous, sans socle ; ce que l'issue rend dans la fenêtre
 *  du bas (`dispositions.md` § « Par type d'écran », 7). */
export const GABARITS = {
  gestion: {
    titre: { au: 'cartouche', icone: 'repos/chope', zone: 'groupe.titre' },
    cadres: [
      { role: 'colonne-gauche', ruban: 'Recruter', en: 'liste', zones: ['groupe.gestes', 'groupe.candidats', 'groupe.pretires', 'groupe.roster', 'groupe.import'] },
      { role: 'campagnes', ruban: 'Campagnes', en: 'liste', zones: ['groupe.campagnes'] },
    ],
    socle: ['groupe.heros', 'salon.sieges'],
  },
  recit: {
    titre: { au: 'issue', zone: 'recit.titre' },
    cadres: [{ role: 'fenetre', ruban: 'Bilan', en: 'cases', zones: ['recit.bilan'] }],
    socle: [],
  },
} as const satisfies Record<string, Gabarit>;

type Gabarits = typeof GABARITS;
/** Les zones que nomme le gabarit `N`. */
type ZonesDuGabarit<N extends keyof Gabarits> = Gabarits[N]['titre']['zone'] | Gabarits[N]['socle'][number] | Gabarits[N]['cadres'][number]['zones'][number];

/** Les éléments `els` d'une zone dans un cadre : chaque entité à son rang (`rangDeLEntite`), les autres éléments du kit. */
const dessinerLaZone = (els: readonly Element[], d: DessinsDeLHote): string =>
  els.map((e) => (e.type === 'entite' ? rangDeLEntite(e, d) : dessinerLesElements([e], d))).join('');

/** Le texte d'un élément du titre au sous-titre : une ligne, une jauge (son libellé et son texte), une puce (son
 *  libellé et sa valeur). */
const texteAuTitre = (x: Element): string[] => {
  switch (x.type) {
    case 'ligne': return [esc(x.texte)];
    case 'jauge': return [`${esc(x.libelle)} ${esc(x.texte)}`];
    case 'puce': return [x.valeur === null ? esc(x.libelle) : `${esc(x.libelle)} ${esc(x.valeur)}`];
    default: return [];
  }
};

/** Le texte des éléments `xs` au titre (`texteAuTitre`), joint par `separateur`. */
const texteDuTitre = (xs: readonly Element[]): string => xs.flatMap(texteAuTitre).join(separateur());

/** Le titre de l'entité `e`, au `titre` du gabarit, aux dessins `d`, avec le geste `geste` de l'appelant : au cartouche
 *  (`cartoucheAuTitre`), son nom, puis deux sous-titres, ses lignes, puis le texte de ses autres éléments ; en bannière
 *  d'issue (`issue`), son nom, ses lignes dessous, puis le geste. */
const titreDeLEntite = (e: Entite, titre: TitreDuGabarit, d: DessinsDeLHote, geste: string): string => (titre.au === 'issue'
  ? issue(esc(e.nom), { suite: texteDuTitre(e.elements.filter((x) => x.type === 'ligne')), geste, cle: 'issue' })
  : cartoucheAuTitre({
    icone: d.icone(titre.icone), nom: esc(e.nom), cle: 'titre',
    sous: [e.elements.filter((x) => x.type === 'ligne'), e.elements.filter((x) => x.type !== 'ligne')].map(texteDuTitre),
  }));

/** Les cases d'une zone `els`, au socle ou dans un cadre `cases` : chaque entité en carte (`carteDeLEntite`), puis ses
 *  autres éléments ensemble dans une case qui défile (`defile`), s'il en a. */
const casesDeLaZone = (els: readonly Element[], d: DessinsDeLHote): string[] => {
  const autres = els.filter((e) => e.type !== 'entite');
  return [...els.flatMap((e) => (e.type === 'entite' ? [carteDeLEntite(e, d)] : [])), ...(autres.length ? [defile(dessinerLesElements(autres, d), { liste: true })] : [])];
};

/** L'écran plein du gabarit `nom` (`ecran` du kit) sur les zones `zones` qu'il nomme, aux dessins `d` de l'hôte : son
 *  titre (`titreDeLEntite`), chaque cadre qui montre quelque chose, en liste qui défile (`defile`) ou en rangée de
 *  cases (`casesDeLaZone`, `rangeeDeCases`), les cases de son socle, et la croix si l'appelant a de quoi fermer l'écran (`o.fermer`). `o.geste`, la
 *  plaque du kit (`plaque`) que le projet dessine pour le geste qui fait avancer l'écran et dont il écoute le clic, va en
 *  action de coin (`actionDeCoin`) ; sous la bannière d'un titre d'issue, qui se pose sur la cour (`ecran` neutre, sans
 *  socle). */
export function monterLeGabarit<N extends keyof Gabarits>(
  nom: N, zones: Pick<Zones, ZonesDuGabarit<N>>, d: DessinsDeLHote, o: { geste?: string; fermer?: true } = {},
): string {
  const g: Gabarit = GABARITS[nom];
  const zone = (z: Zone): readonly Element[] => zones[z as ZonesDuGabarit<N>];
  const titre = zone(g.titre.zone).filter((e): e is Entite => e.type === 'entite');
  const cadres = g.cadres.flatMap((c) => {
    if (c.en === 'cases') {
      const cases = casesDeLaZone(c.zones.flatMap(zone), d);
      return cases.length ? [cadreA(CADRES[c.role], rangeeDeCases(cases), { ruban: esc(c.ruban), fond: '', classe: 'en-cases' })] : [];
    }
    const corps = c.zones.map((z) => dessinerLaZone(zone(z), d)).join('');
    return corps ? [cadreA(CADRES[c.role], defile(corps, { liste: true }), { ruban: esc(c.ruban) })] : [];
  });
  const auCoin = g.titre.au === 'cartouche' && o.geste;
  return ecran({
    nom: titre.map((e) => e.nom).join(' '),
    ...(g.titre.au === 'issue' ? { classe: 'neutre' as const } : {}),
    cadres: [...titre.map((e) => titreDeLEntite(e, g.titre, d, o.geste ?? '')), ...cadres, ...(auCoin ? [actionDeCoin(auCoin, place(CADRES['action-de-coin']))] : [])].join(''),
    socle: { cartes: g.socle.flatMap((z) => casesDeLaZone(zone(z), d)) },
    ...(o.fermer ? { fermer: d.icone('interface/fermer') } : {}),
  });
}
