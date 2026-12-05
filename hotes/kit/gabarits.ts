/**
 * LES GABARITS D'ÉCRAN DU KIT (#5236) : chaque gabarit est une table sérialisable, sans fonction, que Godot peut lire
 * aussi : le cartouche de son titre (son icône, la zone qui le nomme), ses cadres à leur rôle de `CADRES`, chacun son
 * ruban et les zones qu'il porte dans leur ordre, et les zones de son socle. `monterLeGabarit` en est le seul interprète ;
 * le geste qui avance, propre à l'écran que le projet monte, lui est passé à part.
 * MyEdO/game#5236
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import type { ZonesDuSalon } from '../../src/hote/salon';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { carteDeLEntite, dessinerLesElements, rangDeLEntite, type DessinsDeLHote } from './elements';
import { actionDeCoin, esc } from './kit';
import { separateur } from './listes';
import { defile } from './pages';

/** Une zone que nomme un gabarit. */
type Zone = keyof (ZonesDeLEcran & ZonesDuSalon);

/** Un cadre d'un gabarit : son rôle dans la scène fixe, son ruban, les zones qu'il porte dans leur ordre. */
export interface CadreDuGabarit { role: keyof typeof CADRES; ruban: string; zones: readonly Zone[] }

/** Un gabarit : le cartouche de son titre (l'id de son icône, la zone de l'entité qui le nomme), ses cadres, les zones
 *  de son socle dans leur ordre. */
export interface Gabarit { titre: { icone: string; zone: Zone }; cadres: readonly CadreDuGabarit[]; socle: readonly Zone[] }

/** Les gabarits d'écran. `gestion` : la compagnie à composer (`nouvelle-partie`), créer le sien avant de recruter. */
export const GABARITS = {
  gestion: {
    titre: { icone: 'repos/chope', zone: 'groupe.titre' },
    cadres: [
      { role: 'colonne-gauche', ruban: 'Recruter', zones: ['groupe.gestes', 'groupe.candidats', 'groupe.pretires', 'groupe.roster', 'groupe.import'] },
      { role: 'campagnes', ruban: 'Campagnes', zones: ['groupe.campagnes'] },
    ],
    socle: ['groupe.heros', 'salon.sieges'],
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

/** Le cartouche de titre de l'entité `e` (`cartoucheAuTitre`) : son nom, puis deux sous-titres, ses lignes, puis le
 *  texte de ses autres éléments (`texteAuTitre`), chacun joint par `separateur`. */
const cartoucheDuTitre = (e: Entite, icone: string, d: DessinsDeLHote): string => cartoucheAuTitre({
  icone: d.icone(icone), nom: esc(e.nom), cle: 'titre',
  sous: [e.elements.filter((x) => x.type === 'ligne'), e.elements.filter((x) => x.type !== 'ligne')].map((xs) => xs.flatMap(texteAuTitre).join(separateur())),
});

/** Les cases du socle d'une zone `els` : chaque entité en carte (`carteDeLEntite`), puis ses autres éléments ensemble
 *  dans une case qui défile (`defile`), s'il en a. */
const casesDuSocle = (els: readonly Element[], d: DessinsDeLHote): string[] => {
  const autres = els.filter((e) => e.type !== 'entite');
  return [...els.flatMap((e) => (e.type === 'entite' ? [carteDeLEntite(e, d)] : [])), ...(autres.length ? [defile(dessinerLesElements(autres, d), { liste: true })] : [])];
};

/** L'écran plein du gabarit `nom` (`ecran` du kit) sur les zones `zones` qu'il nomme, aux dessins `d` de l'hôte : son
 *  cartouche de titre, chaque cadre qui montre quelque chose, son contenu en liste qui défile (`defile`), les cases de
 *  son socle (`casesDuSocle`), `o.geste`, la plaque du kit (`plaque`) que le projet dessine pour le geste qui fait
 *  avancer l'écran et dont il écoute le clic, en action de coin (`actionDeCoin`), et la croix si l'appelant a de quoi
 *  fermer l'écran (`o.fermer`). */
export function monterLeGabarit<N extends keyof Gabarits>(
  nom: N, zones: Pick<ZonesDeLEcran & ZonesDuSalon, ZonesDuGabarit<N>>, d: DessinsDeLHote, o: { geste?: string; fermer?: true } = {},
): string {
  const g: Gabarit = GABARITS[nom];
  const zone = (z: Zone): readonly Element[] => zones[z as ZonesDuGabarit<N>];
  const titre = zone(g.titre.zone).filter((e): e is Entite => e.type === 'entite');
  const cadres = g.cadres.flatMap((c) => {
    const corps = c.zones.map((z) => dessinerLaZone(zone(z), d)).join('');
    return corps ? [cadreA(CADRES[c.role], defile(corps, { liste: true }), { ruban: esc(c.ruban) })] : [];
  });
  return ecran({
    nom: titre.map((e) => e.nom).join(' '),
    cadres: [...titre.map((e) => cartoucheDuTitre(e, g.titre.icone, d)), ...cadres, ...(o.geste ? [actionDeCoin(o.geste, place(CADRES['action-de-coin']))] : [])].join(''),
    socle: { cartes: g.socle.flatMap((z) => casesDuSocle(zone(z), d)) },
    ...(o.fermer ? { fermer: d.icone('interface/fermer') } : {}),
  });
}
