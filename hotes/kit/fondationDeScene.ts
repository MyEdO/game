/**
 * LA BANDE QUI SE RECRUTE, EN SCÈNE (MyEdO/game#5215 ; MyEdO/game#7875) : sans chef, ceux qui peuvent la mener, debout devant leur lieu ;
 * avec lui, ses recrues, puis ses membres, chacun à son onglet ; à droite la fiche de celui que le joueur regarde et le geste qui le prend.
 * La même page sert à la fondation, au camp et au groupe qui se compose (MyEdO/game#7801). Zones de `src/hote/fondation.ts`. Chaînes
 * HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { Bouton, Entite, Puce } from '../../src/hote/elements';
import type { comptesDeLaFondation, ZonesDeLaFondation } from '../../src/hote/fondation';
import { rangDeCompagnons } from './compagnieDeScene';
import { designe, elementDe, gesteDuBouton, joue, type DessinsDeLHote, type GesteDePage } from './elements';
import { apercuDe, esc } from './kit';
import { ecu } from './ecu';
import {
  appelDeScene,
  bourseDeScene,
  demandeDeScene,
  ligneDeScene,
  modesDeScene,
  outilsDeScene,
  pageDeScene,
  panneauDeScene,
  piedDeScene,
  pucesDeScene,
  scoresDeScene,
  type GesteDeScene,
  type ValeurDeScene,
} from './piecesDeScene';

export interface VueDeLaFondation {
  zones: ZonesDeLaFondation;
  comptes: ReturnType<typeof comptesDeLaFondation>;
  /** L'entité que le joueur regarde : un chef possible, une recrue, un membre ; sans elle, le premier chef, ou la première recrue à sa portée. */
  regardee: string | undefined;
  /** Le geste qui fait partir la bande, `null` au camp d'une bande déjà en campagne, et celui qui quitte la page. */
  geste: GesteDePage | null;
  retour: GesteDePage;
  refus: string | null;
  /** Comment la page nomme ceux que le joueur a pris ; par défaut, sa bande. */
  equipe?: string;
  /** Les gestes de la page à côté de celui qui la quitte, et le choix qu'elle offre tant que personne n'est pris. */
  outils?: readonly GesteDeScene[];
  choix?: readonly ValeurDeScene[];
  /** Ce qui se demande avant de perdre le groupe : rien d'autre ne se joue. */
  demande?: Parameters<typeof demandeDeScene>[0];
  /** Les dés de qui vient d'entrer tiennent la main devant la page, qui ne montre alors la fiche de personne. */
  sousLesDes?: boolean;
}

/** Ce que le kit écrit lui-même à la page. */
const MOTS = { recrues: 'À recruter', bande: 'Votre bande', complet: 'Plus personne ne se présente.', combat: 'Au combat', competences: 'Compétences', talents: 'Talents et traits', sorts: 'Sorts et prières', aNommer: 'lieutenant à nommer' };

/** Le rang de `e` dans la bande, celui qu'il y tient ou celui qu'il y prendra. */
const rangDe = (e: Entite): Puce | undefined => e.elements.find((x): x is Puce => x.type === 'puce' && x.id.startsWith('rang-de-bande/'));
const RANG_EN_PIED: Record<string, 'chef' | 'lieutenant' | undefined> = { 'rang-de-bande/chef': 'chef', 'rang-de-bande/lieutenant': 'lieutenant' };
const rangEnPied = (e: Entite) => RANG_EN_PIED[rangDe(e)?.id ?? ''];

const texte = (e: Entite, id: string): string => elementDe(e.elements, 'ligne', id)?.texte ?? '';
const portrait = (e: Entite): string | undefined => e.elements.flatMap((x) => (x.type === 'portrait' ? [x.combattant] : []))[0];
const boutons = (e: Entite): Bouton[] => e.elements.filter((x): x is Bouton => x.type === 'bouton');
/** Le geste qui prend `e` : le dernier de ses boutons. */
const prise = (e: Entite): Bouton => boutons(e).slice(-1)[0];
const gesteDe = (b: Bouton): GesteDeScene => ({ nom: b.libelle, designe: designe('bouton', b.id), attrs: `${joue(b.jeu)}${apercuDe(b.apercu)}`, fermee: b.refus });

/** Le personnage `e` debout, que le joueur regarde ou non, `sous` son nom ce qu'il est ou ce qu'il coûte. */
const debout = (e: Entite, sous: string, regarde: boolean, rang: 'chef' | 'lieutenant' | undefined, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" data-regarde="${esc(e.id)}" aria-pressed="${regarde}">${piedDeScene(portrait(e)!, rang, d)}<b>${esc(e.nom)}</b><span>${esc(sous)}</span></button>`;

/** La place du chef que le joueur crée, sur la silhouette de `modele`. */
function aCreer(e: Entite, modele: string | undefined, d: DessinsDeLHote): string {
  const [creer] = boutons(e);
  return `<button type="button" class="gs-compagnon gs-libre" ${gesteDuBouton(creer)}>${modele ? piedDeScene(modele, undefined, d) : ''}<b>${esc(creer.libelle)}</b><span>${esc(texte(e, 'metier'))}</span></button>`;
}

/** Une Attaque de la fiche : son nom, son Test, puis ses Dégâts, sa portée ou son Allonge, ses Atouts et ses Défauts, chacun à son aperçu. */
function attaque(a: Entite): string {
  const lire = (id: string) => elementDe(a.elements, 'puce', id);
  const [degats, portee, allonge, test] = [lire('degats/total'), lire('portee'), lire('allonge'), lire('test')];
  const faits = [degats && `${degats.libelle} ${degats.valeur}`, portee ? `${portee.libelle} ${portee.valeur}` : allonge && `${allonge.libelle} ${allonge.valeur?.toLowerCase()}`, lire('munition')?.libelle].filter(Boolean).join(', ');
  const qualites = a.elements.filter((x): x is Puce => x.type === 'puce' && x.id.startsWith('qualite/'));
  return ligneDeScene({ nom: a.nom, precision: faits || null, marques: test ? `<em>${esc(test.valeur ?? '')}</em>` : undefined, apercu: apercuDe(lire('arme')?.apercu) })
    + pucesDeScene(qualites.map((q) => ({ nom: q.libelle, apercu: apercuDe(q.apercu) })));
}

/** La fiche de `e` : son rang et ce qu'il vaut, son profil, ses Attaques, ses sorts et ses prières, ses Compétences, ses Talents et ses Traits, chacun à son aperçu. */
function fiche(e: Entite): string {
  const rang = rangDe(e);
  const puces = e.elements.filter((x): x is Puce => x.type === 'puce' && x !== rang);
  const parmi = (...genres: string[]) => puces.filter((p) => genres.some((g) => p.id.startsWith(`${g}/`)));
  const enPuces = (titre: string, liste: readonly Puce[]) => (liste.length ? `<h3>${titre}</h3>${pucesDeScene(liste.map((p) => ({ nom: p.libelle, valeur: p.valeur, apercu: apercuDe(p.apercu) })))}` : '');
  const attaques = e.elements.filter((x): x is Entite => x.type === 'entite' && x.id.startsWith('arme/'));
  const suite = parmi('competence', 'talent', 'trait', 'sort');
  return (rang ? ligneDeScene({ nom: rang.libelle, dit: rang.detail, designe: designe('puce', rang.id) }) : '') + scoresDeScene(puces.filter((p) => !suite.includes(p)).map((p) => ({ valeur: p.valeur ?? '–', nom: p.libelle, apercu: apercuDe(p.apercu) })), 6)
    + (attaques.length ? `<h3>${MOTS.combat}</h3>${attaques.map(attaque).join('')}` : '')
    + enPuces(MOTS.sorts, parmi('sort')) + enPuces(MOTS.competences, parmi('competence')) + enPuces(MOTS.talents, parmi('talent', 'trait'));
}

export function fondationDeScene({ zones: z, comptes, regardee, geste, retour, refus, equipe = MOTS.bande, outils = [], choix, demande, sousLesDes }: VueDeLaFondation, d: DessinsDeLHote): string {
  const titre = z['fondation.titre'][0], chefs = z['fondation.chefs'], membres = z['fondation.membres'], recrues = z['fondation.recrues'];
  const prets = chefs.filter(portrait);
  // Un membre renvoyé laisse la main au premier de la bande.
  const membre = membres.find((e) => e.id === regardee) ?? (regardee?.startsWith('membre/') ? membres[0] : undefined);
  const aPrendre = membres.length || !chefs.length ? recrues : prets;
  const vu = membre ?? aPrendre.find((e) => e.id === regardee) ?? aPrendre.find((e) => prise(e).refus === null) ?? aPrendre[0];
  const partir = geste && { nom: geste.libelle, designe: `data-id="${esc(geste.id)}"`, attrs: `data-geste="${esc(geste.id)}"`, fermee: geste.refus };
  const { effectif } = comptes;
  const complet = !!effectif && effectif.membres >= effectif.max;
  const prendre = vu && !membre && !(complet && partir) ? appelDeScene({ ...gesteDe(prise(vu)), touche: 'Entrée' }) : '';
  const siens = vu ? boutons(vu).slice(0, membre ? undefined : -1).map(gesteDe) : [];
  const enBande = [...siens, ...(prendre && membres.length && partir ? [{ ...partir, touche: 'E' }] : [])];
  const aNommer = membres.some((e) => !rangEnPied(e) && elementDe(e.elements, 'bouton', 'lieutenant')?.refus === null);
  const pied = demande ? demandeDeScene(demande) : outilsDeScene(enBande) + (prendre || (partir ? appelDeScene({ ...partir, touche: 'Entrée' }) : ''));
  return pageDeScene({
    classe: 'gs-compagnie gs-fondation', titre: texte(titre, 'etape'), refus,
    sous: `<p class="gs-devise">${titre.blason ? ecu(titre.blason, d) : ''}${esc([titre.nom, effectif && `${effectif.membres} sur ${effectif.max}`].filter(Boolean).join(' · '))}</p>${membres.length ? modesDeScene([
      { nom: MOTS.recrues, attrs: 'data-regarde=""', tenue: !membre }, { nom: equipe, marque: aNommer ? MOTS.aNommer : undefined, attrs: `data-regarde="${esc(membres[0].id)}"`, tenue: !!membre },
    ]) : choix?.length ? modesDeScene(choix) : ''}${bourseDeScene({ argent: comptes.argent, dit: comptes.gages?.texte, manque: comptes.gages?.manque }, d)}`,
    outils: [...outils, ...(demande ? [] : [{ nom: retour.libelle, touche: 'Échap', attrs: `data-geste="${esc(retour.id)}"`, fermee: retour.refus }])],
    corps: (membre ? rangDeCompagnons(membres.map((e) => debout(e, rangEnPied(e) ? rangDe(e)!.libelle : texte(e, 'metier'), e === vu, rangEnPied(e), d)).join(''), membres.length, 6)
      : rangDeCompagnons(aPrendre.map((e) => debout(e, texte(e, 'prix') || texte(e, 'metier'), e === vu, undefined, d)).join('')
        + chefs.filter((e) => !portrait(e)).map((e) => aCreer(e, portrait(prets[0]), d)).join(''), aPrendre.length + chefs.filter((e) => !portrait(e)).length, 6))
      + (sousLesDes ? '' : panneauDeScene(vu ? {
        titre: vu.nom, rang: membre && rangEnPied(membre), cle: vu.id, corps: fiche(vu), pied,
        sousTitre: [texte(vu, 'metier'), texte(vu, 'espece'), texte(vu, 'reste'), [texte(vu, 'prix'), texte(vu, 'gages')].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
      } : { titre: MOTS.recrues, cle: 'recrues', corps: `<p>${MOTS.complet}</p>`, pied }, d)),
  });
}
