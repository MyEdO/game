/**
 * LA NUIT EN SCÈNE (MyEdO/game#7801) : la halte où le groupe s'arrête, derrière elle le feu, la salle de l'auberge ou le pont du navire. À gauche
 * chacun des dormeurs, son couchage et son repas ; à droite ce que la maison vend, la cadence du trajet et le geste qui endort tout le monde. Chaînes HTML que
 * dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import { decorDeLaNuit } from './decorDeLaNuit';
import { dansLaCarte, type DessinsDeLHote } from './elements';
import { aLaSuite, gesteDe, puceDe } from './elementsDeScene';
import { de, ligneDe } from './epreuve';
import { esc } from './kit';
import { appelDeScene, gravureDeScene, ligneDeScene, membreDeScene, outilsDeScene, panneauDeScene, pucesDeScene, vieDeScene } from './piecesDeScene';
import { aDeux, fondPeint, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';
import { cadenceDeScene, friseDuTrajet, quandEnRoute } from './routeDeScene';

type Corps = readonly Element[];
export interface VueDeLaNuit { zones: Partial<ZonesDeLEcran & ZonesDeLaSuite>; refus: string | null }

/** Ce que le kit écrit lui-même de la nuit. */
const MOTS = { dormeurs: 'Qui dort où', nuit: 'La nuit' };

/** Le fond de la nuit que disent les zones : le campement, la salle selon sa qualité, ou en mer le paysage de l'hôte. */
function fond(corps: Corps, d: DessinsDeLHote): string {
  const couches = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage ?? [];
  const qualite = couches.includes('halte-feu') ? 'bivouac' : !couches.includes('halte-toit') ? null
    : corps.some((e) => e.id === 'repos/qualite/pietre') ? 'pietre' : corps.some((e) => e.id === 'repos/qualite/grande') ? 'grande' : 'normale';
  return qualite ? fondPeint(decorDeLaNuit(qualite)) : gravureDeScene(couches, d);
}

/** Un dormeur : sa vie, ce qui l'attend cette nuit, puis ce qu'il règle de la sienne. */
function dormeur(h: Entite, d: DessinsDeLHote): string {
  const vie = de(h.elements, 'jauge').find((j) => j.id === 'blessures'), siens = h.elements.filter((e) => !dansLaCarte(e));
  // Une seule place offerte n'est pas un choix : elle se dit avec les États.
  const placeSeule = (e: Element) => (e.type === 'liste' && e.valeurs.length === 1 ? e.valeurs[0].libelle : null);
  const dites = [...de(siens, 'puce').map(puceDe), ...siens.flatMap((e) => { const nom = placeSeule(e); return nom === null ? [] : [{ nom, tenue: true }]; })];
  const reglages = siens.filter((e) => e.type !== 'puce' && placeSeule(e) === null);
  return `<li>${membreDeScene({ id: de(h.elements, 'portrait')[0]?.combattant ?? '', nom: h.nom, dits: vie?.texte ? [vie.texte] : [], mesure: vie ? vieDeScene([vie.courant, vie.max]) : '' }, d)}
    <div>${pucesDeScene(dites)}${aLaSuite(reglages, d)}</div></li>`;
}

export function nuitDeScene({ zones: z, refus }: VueDeLaNuit, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], heros = z['groupe.heros'] ?? [], gestes = z['fenetre.gestes'] ?? [];
  const boutons = gestes.filter((e): e is Bouton => e.type === 'bouton'), [dormir] = boutons.filter((b) => !b.id.startsWith('fenetreFermer')), autres = boutons.filter((b) => b !== dormir);
  const offres = de(corps, 'puce').filter((p) => p.id.startsWith('repos/offre/')), hote = de(corps, 'ligne').find((l) => l.id.startsWith('repos/qualite/'));
  const avis = [ligneDe(corps, 'repos/temps')].flatMap((l) => (l ? [{ nom: l.texte, mal: l.ton === 'alerte' }] : [])), note = ligneDe(corps, 'repos/note');
  const places = new Set<Element>([...offres, ...(hote ? [hote] : []), ...(note ? [note] : [])]);
  const reste = corps.filter((e) => !places.has(e) && !/^(scene|voyage|evenement|mer|fleuve|air)\//.test(e.id) && e.id !== 'repos/temps');
  return pleinEcranDeScene({
    classe: 'gs-nuit', fond: fond(corps, d), titre: (z['fenetre.titre'] ?? []).map((l) => l.texte).join(' · '), sous: quandEnRoute(corps), milieu: friseDuTrajet(corps),
    droite: outilsDeScene(autres.map((b) => gesteDe(b, b.id.startsWith('fenetreFermer') ? 'Échap' : undefined))),
    pied: aDeux(panneauDeScene({ titre: MOTS.dormeurs, cle: 'dormeurs', corps: `<ul class="gs-dormeurs">${heros.map((h) => dormeur(h, d)).join('')}</ul>` }, d), panneauDeScene({
      titre: hote?.texte ?? MOTS.nuit, cle: 'maison',
      corps: `${refusDeScene(refus)}${offres.map((o) => ligneDeScene({ nom: o.libelle, precision: o.detail, marques: esc(o.valeur ?? ''), tenue: o.prise })).join('')}${pucesDeScene(avis)}${aLaSuite([...(z['fenetre.etape'] ?? []), ...(z['fenetre.reglages'] ?? []), ...reste], d)}`,
      pied: `${cadenceDeScene(corps)}${note ? `<p class="gs-note${note.ton === 'alerte' ? ' manque' : ''}">${esc(note.texte)}</p>` : ''}${dormir ? appelDeScene({ ...gesteDe(dormir), touche: 'Entrée' }) : ''}`,
    }, d)),
  });
}
