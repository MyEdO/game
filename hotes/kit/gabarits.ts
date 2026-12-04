/**
 * LES GABARITS D'ÉCRAN DU KIT (#5236) : chaque gabarit est une table sérialisable, sans fonction, que Godot peut lire
 * aussi : le cartouche de son titre (son icône, la zone qui le nomme), ses cadres à leur rôle de `CADRES`, chacun son
 * ruban et les zones qu'il porte dans leur ordre, et la zone de son socle. `monterLeGabarit` en est le seul interprète.
 * MyEdO/game#5236
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import type { ZonesDuSalon } from '../../src/hote/salon';
import { CADRES, cadreA, cartoucheAuTitre, ecran } from './ecran';
import { carteDeLEntite, dessinerLesElements, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { separateur } from './listes';

/** Une zone que nomme un gabarit. */
type Zone = keyof (ZonesDeLEcran & ZonesDuSalon);

/** Un cadre d'un gabarit : son rôle dans la scène fixe, son ruban, les zones qu'il porte dans leur ordre. */
export interface CadreDuGabarit { role: keyof typeof CADRES; ruban: string; zones: readonly Zone[] }

/** Un gabarit : le cartouche de son titre (l'id de son icône, la zone de l'entité qui le nomme), ses cadres, la zone
 *  des entités de son socle. */
export interface Gabarit { titre: { icone: string; zone: Zone }; cadres: readonly CadreDuGabarit[]; socle: Zone }

/** Les gabarits d'écran. `gestion` : la compagnie à composer (`nouvelle-partie`). */
export const GABARITS = {
  gestion: {
    titre: { icone: 'repos/chope', zone: 'groupe.titre' },
    cadres: [
      { role: 'colonne-gauche', ruban: 'Recruter', zones: ['groupe.pretires', 'groupe.roster', 'groupe.import'] },
      { role: 'campagnes', ruban: 'Campagnes', zones: ['groupe.campagnes'] },
    ],
    socle: 'groupe.heros',
  },
} as const satisfies Record<string, Gabarit>;

type Gabarits = typeof GABARITS;
/** Les zones que nomme le gabarit `N`. */
type ZonesDuGabarit<N extends keyof Gabarits> = Gabarits[N]['titre']['zone'] | Gabarits[N]['socle'] | Gabarits[N]['cadres'][number]['zones'][number];

/** Les éléments `els` d'une zone : chaque entité en carte (`carteDeLEntite`), les autres éléments du kit. */
const dessinerLaZone = (els: readonly Element[], d: DessinsDeLHote): string =>
  els.map((e) => (e.type === 'entite' ? carteDeLEntite(e, d) : dessinerLesElements([e], d))).join('');

/** Le cartouche de titre de l'entité `e` (`cartoucheAuTitre`) : son nom, ses lignes puis ses autres éléments en
 *  sous-titre. */
const cartoucheDuTitre = (e: Entite, icone: string, d: DessinsDeLHote): string => {
  const lignes = e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : []));
  return cartoucheAuTitre({
    icone: d.icone(icone), nom: esc(e.nom), cle: 'titre',
    sous: [lignes.join(separateur()), dessinerLesElements(e.elements.filter((x) => x.type !== 'ligne'), d)].filter(Boolean),
  });
};

/** L'écran plein du gabarit `nom` (`ecran` du kit) sur les zones `zones` qu'il nomme, aux dessins `d` de l'hôte : son
 *  cartouche de titre, chaque cadre qui montre quelque chose, et les entités de son socle en cartes. */
export function monterLeGabarit<N extends keyof Gabarits>(nom: N, zones: Pick<ZonesDeLEcran & ZonesDuSalon, ZonesDuGabarit<N>>, d: DessinsDeLHote): string {
  const g: Gabarit = GABARITS[nom];
  const zone = (z: Zone): readonly Element[] => zones[z as ZonesDuGabarit<N>];
  const titre = zone(g.titre.zone).filter((e): e is Entite => e.type === 'entite');
  const cadres = g.cadres.flatMap((c) => {
    const corps = c.zones.map((z) => dessinerLaZone(zone(z), d)).join('');
    return corps ? [cadreA(CADRES[c.role], corps, { ruban: esc(c.ruban) })] : [];
  });
  return ecran({
    nom: titre.map((e) => e.nom).join(' '),
    cadres: [...titre.map((e) => cartoucheDuTitre(e, g.titre.icone, d)), ...cadres].join(''),
    socle: { cartes: zone(g.socle).flatMap((e) => (e.type === 'entite' ? [carteDeLEntite(e, d)] : [])) },
    fermer: d.icone('interface/fermer'),
  });
}
