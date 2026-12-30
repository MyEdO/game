/**
 * LES TABLES DE JEU EN SCÈNE (MyEdO/game#7801) : la salle le soir ; à gauche les jeux qu'on y joue, à droite celui du choix, qui s'y assoit, contre
 * qui et pour quelle mise. Chaînes HTML que dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Entite, Formulaire } from '../../src/hote/elements';
import { decorDeLaNuit } from './decorDeLaNuit';
import type { DessinsDeLHote } from './elements';
import { aLaSuite, gesteDe } from './elementsDeScene';
import { de, texteDe } from './epreuve';
import { esc } from './kit';
import { ligneDeScene, membreDeScene, outilsDeScene, panneauDeScene } from './piecesDeScene';
import { aDeux, fondPeint, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';
import { quandEnRoute } from './routeDeScene';

/** La table choisie, et le formulaire de celui qui s'y assoit. */
export interface TenueDeLaTaverne { table?: string; joueur?: string }
export interface VueDeLaTaverne { zones: Partial<ZonesDeLEcran & ZonesDeLaSuite>; tenue: TenueDeLaTaverne; refus: string | null }

/** Le gabarit des tables de jeu. */
export const TAVERNE_DE_SCENE = { cadres: [], socle: [], classe: 'gs-taverne' } as const;

/** Ce que le kit écrit lui-même de la salle. */
const MOTS = { tables: 'Les tables' };

const formulairesDe = (t: Entite): Formulaire[] => de(t.elements, 'formulaire');
/** L'id du héros que le formulaire `f` assoit. */
const joueurDe = (f: Formulaire): string => f.champs.flatMap((c) => (c.type === 'fixe' && c.nom === 'heroId' ? [String(c.valeur)] : []))[0] ?? '';

export function taverneDeScene({ zones: z, tenue, refus }: VueDeLaTaverne, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], tables = de(corps, 'entite').filter((e) => e.id.startsWith('taverne/jeu/')), bilan = texteDe(corps, 'taverne/bilan');
  const table = tables.find((t) => t.id === tenue.table) ?? tables.find((t) => formulairesDe(t).length) ?? tables[0], jeux = table ? formulairesDe(table) : [];
  const jeu = jeux.find((f) => f.id === tenue.joueur) ?? jeux.find((f) => f.refus === null) ?? jeux[0];
  const joueur = (f: Formulaire): string => {
    const id = joueurDe(f), objet = f.champs.find((c) => c.type === 'saisieObjet');
    return membreDeScene({ id, nom: z['groupe.heros']?.find((h) => h.id === `heros/${id}`)?.nom ?? '', dits: objet ? [objet.libelle] : [], mal: f.refus, attrs: `data-table-joueur="${esc(f.id)}"`, tenu: f === jeu }, d);
  };
  return pleinEcranDeScene({
    classe: 'gs-taverne', fond: fondPeint(decorDeLaNuit('taverne')), titre: z['fenetre.titre']?.[0]?.texte ?? '', sous: quandEnRoute(corps),
    droite: outilsDeScene(de(z['fenetre.gestes'] ?? [], 'bouton').map((b) => gesteDe(b, b.id.startsWith('fenetreFermer') ? 'Échap' : undefined))),
    pied: aDeux(panneauDeScene({
      titre: MOTS.tables, cle: 'tables', corps: `${bilan ? `<p>${esc(bilan)}</p>` : ''}${tables.map((t) => ligneDeScene({ nom: t.nom, tenue: t === table, attrs: `data-table="${esc(t.id)}"` })).join('')}`,
    }, d), table ? panneauDeScene({ titre: table.nom, cle: table.id, corps: `${refusDeScene(refus)}${jeux.map(joueur).join('')}${jeu ? aLaSuite([jeu], d) : ''}` }, d) : ''),
  });
}
