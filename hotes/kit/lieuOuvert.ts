/** Le lieu où le groupe se tient, hors interlude (`ecranDuLieu` de `src/hote/ecran.ts`) : sa description à gauche, son plan
 *  au centre, ce qu'on y fait puis d'où l'on part à droite, aux rôles de la ville de l'interlude (`LIEU`, `lieu.ts`) ;
 *  « Ouvrir la carte », le journal et la sortie, à ceux de l'arrivée (`arrivee.ts`). MyEdO/game#7025 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import { offresDe } from './carnet';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { carteDeLEntite, dansLaCarte, designe, dessinerLesElements, gesteDuBouton, rangDeLEntite, type DessinsDeLHote } from './elements';
import { rang } from './figures';
import { coins, esc, medaillon, ouvrir, plaque, retour, rond } from './kit';
import { defile } from './pages';
import { glose, nom, rubrique, sousTitre } from './textes';

const MOTS = { surPlace: 'Sur place', partir: 'Partir', journal: 'Journal', rien: 'Aucun service en ce lieu.' };

type Zones = Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.corps' | 'fenetre.gestes' | 'groupe.heros' | 'carnet.titre'> & Partial<ZonesDeLaSuite>;

/** Les attributs du bouton `b`, fermé par sa raison. */
const attributs = (b: Bouton) => gesteDuBouton(b) + (b.refus === null ? '' : ` disabled title="${esc(b.refus)}"`);

/** Un service du lieu : son icône et son nom, l'accueil de son hôte, chacune de ses offres (`offresDe`) au bouton qui
 *  ouvre son annonce (`data-tableau`, `data-annonce`), puis ses autres gestes. */
function service(e: Entite, d: DessinsDeLHote): string {
  const offres = offresDe(e);
  const icone = e.elements.find((x) => x.type === 'icone');
  const annonces = offres.map((o) => plaque(esc(o.nom), `data-tableau="${esc(e.id)}" data-annonce="${esc(o.id)}"`, { icone: d.icone('fichier/document'), armee: true, gauche: true }));
  const autres = e.elements.filter((x) => x !== icone && !offres.some((o) => o === x));
  return `<div class="service" ${designe('entite', e.id, e.ton)}><div class="tete">${icone ? medaillon(d.icone(icone.icone), { taille: 'petit', inerte: true }) : ''}${nom({ texte: esc(e.nom), taille: 'moyen' })}</div>${annonces.join('')}${dessinerLesElements(autres, d)}</div>`;
}

/** Les trajets `ts` au départ du lieu : chacun sa destination et sa distance, ses modes au bout ; tous fermés de la même
 *  raison, elle se dit une fois et aucun mode ne se montre. */
function departs(ts: readonly Entite[], d: DessinsDeLHote): string {
  const choix = (t: Entite) => t.elements.flatMap((x) => (x.type === 'choix' ? [x] : []));
  const refus = new Set(ts.flatMap(choix).flatMap((c) => c.valeurs.map((v) => v.refus)));
  const [raison] = refus;
  const ferme = refus.size === 1 && raison ? raison : null;
  return (ferme === null ? '' : glose({ texte: esc(ferme) })) + ts.map((t) => {
    const distance = choix(t).map((c) => esc(c.libelle)).join(' · ');
    return `<div ${designe('entite', t.id, t.ton)}>${rang({
      portrait: '', nom: esc(t.nom), gothique: 'petit',
      ...(ferme === null ? { sous: distance, fin: choix(t).map((c) => dessinerLesElements(c.valeurs, d)).join('') } : { fin: sousTitre({ texte: distance }) }),
    })}</div>`;
  }).join('');
}

/** `avis` : ce qui vient d'arriver au groupe ou ce qu'un geste a refusé ; `suite` : les gestes de la page au pied des
 *  départs ; `journal` : le journal tient la place de ce qu'on fait sur place. */
export function lieuOuvert(z: Zones, d: DessinsDeLHote, o: { avis?: string; suite?: string; journal?: boolean } = {}): string {
  const corps = z['fenetre.corps'];
  const deType = <T extends Element['type']>(type: T, id: string) => corps.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);
  const famille = (prefixe: string) => corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe));
  const titre = z['fenetre.titre'].map((l) => l.texte).join(' · ');
  const prose = deType('ligne', 'lieu/description');
  const plan = deType('plan', 'lieu/plan');
  const carte = deType('bouton', 'lieu/carte');
  const trajets = famille('trajet/');
  const lignes = z['journal.lignes'] ?? [];
  const journal = !!o.journal && lignes.length > 0;
  const services = famille('service/').map((e) => service(e, d)).join('') + famille('poi/').map((e) => rangDeLEntite(e, d)).join('') + dessinerLesElements(famille('domaine/'), d);
  const surPlace = (services || glose({ texte: MOTS.rien, variante: 'vide' })) + (trajets.length ? rubrique({ texte: MOTS.partir }) + departs(trajets, d) : '') + (o.suite ?? '');
  const carnet = z['carnet.titre'].map((c) => rond(d.icone(c.elements.find((x) => x.type === 'icone')?.icone ?? 'navigation/carnet'), esc(c.nom), 'data-a="carnet"')).join('');
  const cadres = [
    cartoucheAuTitre({ icone: d.icone('scenario/ville'), nom: esc(titre), sous: esc(deType('ligne', 'lieu/date')?.texte ?? '') }),
    prose ? cadreA(CADRES['colonne-gauche'], defile(glose({ texte: esc(prose.texte) }), { liste: true }), { fond: 'bois', classe: 'recit-du-lieu' }) : '',
    o.avis ? `<div class="place-cadre nouvelles" ${place(CADRES.note)}>${o.avis}</div>` : '',
    plan ? cadreA(CADRES['carte-de-la-ville'], dessinerLesElements([plan], d), { fond: 'parchemin', classe: 'plan-du-lieu' }) : '',
    journal ? cadreA(CADRES['colonne-droite'], defile(dessinerLesElements(lignes, d), { liste: true }), { fond: 'bois', ruban: MOTS.journal, classe: 'sur-place', attrs: 'data-zone="journal.lignes"' })
      : cadreA(CADRES['colonne-droite'], defile(surPlace, { liste: true }), { fond: 'bois', ruban: MOTS.surPlace, classe: 'sur-place', attrs: 'data-zone="fenetre.corps"' }),
    carte ? ouvrir(esc(carte.libelle), d.icone('expedition/cartographie'), `${place(CADRES['ouvrir-1'])} ${attributs(carte)}`) : '',
    lignes.length ? ouvrir(MOTS.journal, d.icone('navigation/journal'), `${place(CADRES['ouvrir-2'])} data-a="journal" aria-pressed="${journal}"`) : '',
    ...z['fenetre.gestes'].map((g) => (g.type === 'bouton' ? retour(esc(g.libelle), d.icone('voyage/boussole'), `${place(CADRES.retour)} ${attributs(g)}`) : dessinerLesElements([g], d))),
    carnet ? coins(carnet, place(CADRES.coins)) : '',
  ].join('');
  return `<div class="lieu-ouvert">${ecran({ nom: titre, classe: 'lieu', cadres, socle: { cartes: z['groupe.heros'].map((h) => carteDeLEntite({ ...h, elements: h.elements.filter(dansLaCarte) }, d)) } })}</div>`;
}
