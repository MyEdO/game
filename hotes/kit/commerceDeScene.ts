/**
 * LE COMMERCE EN SCÈNE (MyEdO/game#7801) : le marché ou le quai ; en tête ses services, à gauche ce qui s'y offre et ce que le groupe y porte, à
 * droite l'affaire qu'on y compose, ce que chacun en paie et le geste qui la conclut. Le Marchandage prend leur place. Chaînes HTML que
 * dessinent `routeDeScene.css` et `piecesDeScene.css`.
 */
import type { TenueAuCommerce } from '../../src/hote/commerce';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Curseur, Element, Entite } from '../../src/hote/elements';
import { decorDuMarche } from './decorDuMarche';
import { designe, joue, type DessinsDeLHote } from './elements';
import { aLaSuite, curseurDe, gesteDe, mesure } from './elementsDeScene';
import { choixDe, de, textesDe } from './epreuve';
import { fenetreDeScene } from './fenetreDeScene';
import { esc } from './kit';
import { appelDeScene, ligneDeScene, modesDeScene, outilsDeScene, panneauDeScene, peinture, pucesDeScene, reglageDeScene } from './piecesDeScene';
import { aDeux, fondPeint, pleinEcranDeScene, refusDeScene } from './pleinEcranDeScene';

/** `tenue` : le service ouvert, ce qu'il montre et la voie prise ; `auQuai` : le port, sinon la halle. */
export interface VueDuCommerce { zones: Partial<ZonesDeLEcran>; tenue: Pick<TenueAuCommerce, 'service' | 'choisi' | 'voie'>; auQuai: boolean; refus: string | null }

/** Le gabarit du commerce. */
export const COMMERCE_DE_SCENE = { cadres: [], socle: [], classe: 'gs-commerce' } as const;

/** Ce que le kit écrit lui-même au commerce. */
const MOTS = { etal: 'Sur place', parts: 'Chacun paie' };
const PART = 'part/', TOTAL = 'part/total';

const ouvre = (cle: 'service' | 'choisi' | 'voie', id: string): string => `data-commerce-${cle}="${esc(id)}"`;
const dit = (e: Entite, id: string): string => textesDe(e.elements.filter((x) => x.id === id));
const valeurDe = (e: Entite, id: string): string | null => de(e.elements, 'puce').find((p) => p.id === id)?.valeur ?? null;
const estOffre = (e: Entite): boolean => e.id.startsWith('offre/');
const voiesDe = (page: Entite): Bouton[] => choixDe(page.elements).filter((c) => !c.valeurs.some((b) => b.jauge)).flatMap((c) => c.valeurs);

/** Une chose tenue ou offerte : son dessin, son nom, ce qu'on en a et son prix ; la presser l'ouvre à la page. */
const chose = (e: Entite, choisi: string | undefined, d: DessinsDeLHote): string => ligneDeScene({
  tete: e.icone ? peinture(e.icone, d) : '', nom: e.nom, precision: dit(e, 'sous') || null, tenue: e.id === choisi, fermee: de(e.elements, 'bouton')[0]?.refus && !estOffre(e) ? de(e.elements, 'bouton')[0].refus : null,
  marques: esc(['quantite', 'dispo', 'enc', 'prix', 'nombre'].flatMap((id) => valeurDe(e, id) ?? []).join(' · ')), attrs: `${ouvre('choisi', e.id)}${estOffre(e) && de(e.elements, 'bouton')[0]?.refus === null ? ` ${joue(de(e.elements, 'bouton')[0].jeu)}` : ''}`,
});

/** Ce qui se tient au service : une offre, qui accueille et ses gestes, un porteur ou le navire, ce qu'il mesure et ce qu'il tient. */
function poste(e: Entite, choisi: string | undefined, d: DessinsDeLHote): string {
  const gestes = de(e.elements, 'bouton').map((b) => gesteDe(b));
  if (estOffre(e)) return chose(e, choisi, d) + (e.id === choisi && gestes.length > 1 ? outilsDeScene(gestes) : '');
  const mesures = e.elements.map((x) => (x.type === 'jauge' ? mesure(x.libelle, x.courant + (x.ajout ?? 0), x.max, x.texte) : '')).join('');
  return `<h3>${esc(e.nom)}</h3>${dit(e, 'accueil') ? `<p>${esc(dit(e, 'accueil'))}</p>` : ''}${mesures}${pucesDeScene(de(e.elements, 'puce').map((p) => ({ nom: p.libelle, valeur: p.valeur })))}${
    de(e.elements, 'entite').map((x) => chose(x, choisi, d)).join('')}${outilsDeScene(gestes)}`;
}

/** Une ligne de la page : la voie `b`, son Test, ce qu'elle rapporte ou coûte. */
const voie = (b: Bouton, prise: boolean, d: DessinsDeLHote): string => ligneDeScene({
  tete: b.dessin ? peinture(b.dessin, d) : '', nom: b.libelle, precision: b.exige ?? b.detail, marques: esc(b.prix ?? ''), tenue: prise, attrs: ouvre('voie', b.id), fermee: b.refus,
});
/** Le porteur `b` d'un chargement : sa place libre, sa charge. */
const porteur = (b: Bouton, d: DessinsDeLHote): string => ligneDeScene({
  tete: b.dessin ? peinture(b.dessin, d) : '', nom: b.libelle, precision: b.jauge?.texte ?? null, tenue: b.presse, designe: designe('bouton', b.id), attrs: joue(b.jeu), fermee: b.refus,
});

/** Ce qui se règle, à son nom. */
const reglage = (c: Curseur): string => reglageDeScene({ nom: c.libelle, reglage: curseurDe(c, c.texte ?? String(c.valeur)) });

/** Ce que la page `e` fait composer : chaque élément à sa pièce, dans l'ordre où l'hôte le range, hormis ses gestes et les parts. */
function blocs(e: Entite, choisi: string | undefined, prise: Bouton | undefined, d: DessinsDeLHote): string {
  const articles = de(e.elements, 'entite'), regles = (a: Entite) => de(a.elements, 'curseur');
  const ouvert = articles.some((a) => a.id === choisi) ? choisi : articles.find((a) => !regles(a).length)?.id;
  const bloc = (x: Element): string => {
    if (x.type === 'entite') {
      const [c] = regles(x);
      return c ? reglage({ ...c, libelle: [x.nom, valeurDe(x, 'prix')].filter(Boolean).join(' · ') }) : chose(x, ouvert, d);
    }
    if (x.type === 'choix') return x.valeurs.map((b) => (b.jauge ? porteur(b, d) : voie(b, b === prise, d))).join('');
    if (x.type === 'curseur') return x.id.startsWith(PART) ? '' : reglage(x);
    if (x.type === 'ligne') return x.ton === 'alerte' ? `<p class="gs-alerte">${esc(x.texte)}</p>` : '';
    return x.type === 'formulaire' ? aLaSuite([x], d) : '';
  };
  const comptes = de(e.elements, 'puce').filter((p) => !p.id.startsWith(PART));
  return e.elements.map(bloc).join('') + aLaSuite(prise?.page?.elements ?? [], d)
    + pucesDeScene(comptes.map((p) => ({ nom: p.libelle, valeur: p.valeur, dit: p.detail, tenue: p.id === 'total' })));
}

/** Ce que chacun paie de l'affaire, sa bourse au survol ; une part qui se règle, à son curseur. */
function parts(e: Entite): string {
  const puces = de(e.elements, 'puce').filter((p) => p.id.startsWith(PART) && p.id !== TOTAL), regles = de(e.elements, 'curseur').filter((c) => c.id.startsWith(PART));
  return puces.length || regles.length ? `<h3>${MOTS.parts}</h3>${pucesDeScene(puces.map((p) => ({ nom: p.libelle, valeur: p.valeur, dit: p.detail })))}${regles.map(reglage).join('')}` : '';
}

/** Le commerce des zones `zones` ; vide sans service ni jet. */
export function commerceDeScene({ zones: z, tenue, auQuai, refus }: VueDuCommerce, d: DessinsDeLHote): string {
  const services = z['commerce.services'] ?? [], [lieu] = z['exploration.lieu'] ?? [], rumeurs = z['commerce.rumeur'] ?? [], [main] = z['commerce.main'] ?? [];
  const ouvert = services.find((s) => s.id === tenue.service) ?? services.find((s) => s.elements.length), fond = fondPeint(decorDuMarche(auQuai));
  if (z['fenetre.titre']?.length) return pleinEcranDeScene({ classe: 'gs-commerce', fond, titre: lieu?.nom ?? '', pied: fenetreDeScene({ zones: z, rencontre: null, refus }, d) });
  if (!lieu || !ouvert) return '';
  const scene = de(ouvert.elements, 'entite'), offres = scene.filter(estOffre), postes = scene.filter((e) => !estOffre(e));
  // Ce qui s'ouvre à la page : le choix tenu, l'achat composé, le premier qui en ouvre une ; sinon la page du service.
  const ouvrables = [...offres, ...postes.flatMap((e) => de(e.elements, 'entite'))].filter((e) => e.page);
  const objet = ouvrables.find((e) => e.id === tenue.choisi) ?? offres.find((e) => de(e.elements, 'bouton').some((b) => b.presse)) ?? ouvrables[0];
  const choisi = ouvert.page ? tenue.choisi ?? objet?.id : objet?.id, page = objet?.page ?? ouvert.page, voies = page ? voiesDe(page) : [];
  const prise = voies.find((b) => b.id === tenue.voie && b.refus === null) ?? voies.find((b) => b.presse) ?? voies.find((b) => b.refus === null);
  const gestes = page ? [...(prise && !prise.page ? [prise] : []), ...de(page.elements, 'bouton')] : [], [premier, ...autres] = gestes, total = page && valeurDe(page, TOTAL);
  const sortie = de(z['fenetre.gestes'] ?? [], 'bouton').filter((b) => b.id.startsWith('fenetreFermer'));
  const nouvelles = rumeurs.map((r) => `<h3>${esc(r.libelle)}</h3><p>${esc(r.valeur ?? '')}</p>`).join('');
  return pleinEcranDeScene({
    classe: 'gs-commerce', fond, titre: lieu.nom, sous: [dit(lieu, 'sous'), main ? `${main.nom}${dit(main, 'sous') ? ` · ${dit(main, 'sous')}` : ''}` : ''].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join(''),
    milieu: services.length > 1 ? modesDeScene(services.map((s) => ({ nom: s.nom, attrs: s.elements.length || s.page ? ouvre('service', s.id) : 'disabled', tenue: s === ouvert }))) : '',
    droite: outilsDeScene(sortie.map((b) => gesteDe(b, 'Échap'))),
    pied: aDeux(panneauDeScene({ titre: services.length > 1 ? ouvert.nom : MOTS.etal, cle: ouvert.id, corps: (page ? '' : refusDeScene(refus)) + scene.map((e) => poste(e, choisi, d)).join('') + nouvelles }, d), page ? panneauDeScene({
      titre: page.nom, sousTitre: dit(page, 'sous') || null, cle: `${ouvert.id}/${choisi ?? ''}`, corps: refusDeScene(refus) + blocs(page, choisi, prise, d) + parts(page),
      pied: outilsDeScene(autres.map((b) => gesteDe(b))) + (premier ? appelDeScene({ ...gesteDe(premier), precision: total ?? premier.prix ?? undefined, touche: 'Entrée' }) : ''),
    }, d) : ''),
  });
}
