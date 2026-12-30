/**
 * LE BORD EN SCÈNE (MyEdO/game#7801) : ceux qui servent le navire et ce que chacun y tient ; à droite les postes et les stations du choisi, ou son
 * Activité de la semaine en mer, et ce que la journée jouera. Chaînes HTML que dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Entite } from '../../src/hote/elements';
import { designe, joue, type DessinsDeLHote } from './elements';
import { aLaSuite, gesteDe, puceDe } from './elementsDeScene';
import { de } from './epreuve';
import { apercuDe, esc } from './kit';
import { appelDeScene, gravureDeScene, ligneDeScene, membreDeScene, outilsDeScene, panneauDeScene, pucesDeScene } from './piecesDeScene';
import { aDeux, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';
import { navireDeScene } from './routeDeScene';

/** Ce que l'écran montre : les `zones` de l'hôte, et le `membre` du bord dont on règle le service. */
export interface VueDuBord { zones: Partial<ZonesDeLEcran & ZonesDeLaSuite>; membre: string; refus: string | null }

/** Le gabarit du bord. */
export const BORD_DE_SCENE = { cadres: [], socle: [], classe: 'gs-bord' } as const;

/** Ce que le kit écrit lui-même du bord. */
const MOTS = { postes: 'Postes de bord', equipage: 'À bord', poste: 'Poste', station: 'Station', jouera: 'Ce que la journée jouera', revenir: 'Revenir au voyage' };

const HEROS = 'bord/heros/';
const boutonsDe = (e: Entite, base: string): Bouton[] => de(e.elements, 'bouton').filter((b) => b.id.startsWith(base));
/** Ce que `e` tient parmi ses boutons `base` ; rien s'il en laisse le choix au jeu. */
const tenuPar = (e: Entite, base: string): Bouton | undefined => boutonsDe(e, base).find((b) => b.presse && b.id !== `${base}libre`);
const tenueDe = (e: Entite): string => ['activite/', 'poste/', 'station/'].flatMap((base) => tenuPar(e, base)?.libelle ?? []).join(' · ');

export function bordDeScene({ zones: z, membre, refus }: VueDuBord, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], entites = de(corps, 'entite'), navire = entites.find((e) => e.id === 'bord/navire');
  const membres = entites.filter((e) => /^bord\/(heros|bete)\//.test(e.id)), choisi = membres.find((e) => e.id === membre) ?? membres[0];
  if (!navire || !choisi) return '';
  const semaine = boutonsDe(choisi, 'activite/').length > 0;
  const rangee = (b: Bouton): string => ligneDeScene({
    nom: b.libelle, precision: [b.exige, b.apercu ? null : b.detail].filter(Boolean).join(' · '), tenue: b.presse, designe: designe('bouton', b.id), attrs: joue(b.jeu), apercu: apercuDe(b.apercu), fermee: b.refus,
    marques: esc(membres.filter((e) => e !== choisi && !b.id.endsWith('/libre') && tenuPar(e, `${b.id.split('/')[0]}/`)?.id === b.id).map((e) => e.nom).join(', ')),
  });
  const groupes = ([[null, 'activite/'], [MOTS.poste, 'poste/'], [MOTS.station, 'station/']] as const).map(([titre, base]) => [titre, boutonsDe(choisi, base).map(rangee).join('')] as const).filter(([, lignes]) => lignes);
  const formulaires = de(choisi.elements, 'formulaire').map((f) => aLaSuite([f], d) + pucesDeScene((f.limites ?? []).map(puceDe))).join('');
  const paysage = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage ?? ['ciel-soir', 'relief-mer', 'voile-coins'];
  const gestes = de(z['fenetre.gestes'] ?? [], 'bouton'), [valider] = semaine ? gestes : [];
  const outils = [...de(navire.elements, 'bouton').map((b) => gesteDe(b)), ...(semaine ? gestes.slice(1).map((b) => gesteDe(b)) : [{ nom: MOTS.revenir, touche: 'Échap', attrs: 'data-bord="retour"' }])];
  const jouera = navire.jouera ?? [];
  return pleinEcranDeScene({
    classe: 'gs-bord', fond: gravureDeScene(paysage, d), titre: semaine ? z['fenetre.titre']?.[0]?.texte ?? '' : MOTS.postes, droite: navireDeScene(navire) + outilsDeScene(outils),
    pied: aDeux(panneauDeScene({
      titre: MOTS.equipage, cle: 'equipage',
      corps: membres.map((e) => membreDeScene({ id: e.id.startsWith(HEROS) ? e.id.slice(HEROS.length) : e.id.slice('bord/bete/'.length), nom: e.nom, dits: [tenueDe(e)].filter(Boolean), attrs: `data-bord-membre="${esc(e.id)}"`, tenu: e === choisi }, d)).join('')
        + (jouera.length ? `<h3>${esc(MOTS.jouera)}</h3>${jouera.map((p) => ligneDeScene({ nom: p.libelle, precision: p.valeur })).join('')}` : ''),
    }, d), panneauDeScene({
      titre: choisi.nom, cle: choisi.id, corps: `${refusDeScene(refus)}${groupes.map(([titre, lignes]) => (titre ? `<h3>${esc(titre)}</h3>` : '') + lignes).join('')}${formulaires}`,
      pied: valider ? appelDeScene({ ...gesteDe(valider), touche: 'Entrée' }) : '',
    }, d)),
  });
}
