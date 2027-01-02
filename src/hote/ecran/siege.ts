import { cleDuGeste, VERBE_DE_CHOIX, refusDuSiege, humanizeRefus } from '../../noyau/index';
import type { AxeDuChoix, FenetreAChoix, Jeu } from '../../noyau/index';
import type { Bouton, Element, Jeu as JeuDeLHote } from '../elements';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** L'élément `e` refait par `f`, ses enfants d'abord (les éléments d'une entité, les valeurs d'un choix, les éléments
 *  des points d'un plan, ceux de sa `page`), à toute profondeur. */
export function refaire(e: Element, f: (x: Element) => Element): Element {
  const parEnfant = (x: Element) => refaire(x, f);
  const page = 'page' in e && e.page ? { page: { ...e.page, elements: e.page.elements.map(parEnfant) } } : {};
  if (e.type === 'entite') return f({ ...e, elements: e.elements.map(parEnfant), ...page });
  if (e.type === 'bouton' && e.classes) return f({ ...e, classes: e.classes.map(parEnfant).filter((x): x is Bouton => x.type === 'bouton'), ...page });
  if (e.type === 'choix' || e.type === 'liste') return f({ ...e, valeurs: e.valeurs.map(parEnfant).filter((x): x is Bouton => x.type === 'bouton'), ...page });
  if (e.type === 'plan') return f({ ...e, points: e.points.map((p) => ({ ...p, elements: p.elements.map(parEnfant) })) });
  return f({ ...e, ...page });
}

/** Les clés des choix de fenêtre (`fenetreChoisir`) que jouent les boutons de `elements`, à toute profondeur
 *  (`refaire`) : un choix que le corps porte ne se redessine ni en réglage ni en geste. */
export function choixPortes(elements: readonly Element[]): Set<string> {
  const cles = new Set<string>();
  elements.forEach((e) => refaire(e, (x) => {
    if (x.type === 'bouton' && 'type' in x.jeu && x.jeu.type === VERBE_DE_CHOIX) cles.add(cleDuGeste({ verbe: VERBE_DE_CHOIX, fenetre: x.jeu.args[0] as FenetreAChoix, axe: x.jeu.args[1] as AxeDuChoix }));
    return x;
  }));
  return cles;
}

/** Le refus du siège local pour le jeu `jeu` (`refusDuSiege`) : celui de son verbe, le premier d'une suite ; `null`
 *  pour un jeu de l'hôte. */
function refusDuSiegeAuJeu(etat: Jeu, jeu: JeuDeLHote, cat: Catalogue = catalogueDuProcessus()): string | null {
  if ('type' in jeu) return humanizeRefus(refusDuSiege(etat, jeu), cat);
  return 'suite' in jeu ? jeu.suite.reduce<string | null>((r, a) => r ?? humanizeRefus(refusDuSiege(etat, a), cat), null) : null;
}

/** L'élément `e` refusé d'abord au siège local qui ne joue pas son geste (`refusDuSiege`, #5298), comme son clic : un
 *  bouton, par son jeu ; un formulaire, par son verbe et ses saisies fixes à leur position ; un choix dont le siège
 *  refuse toutes les valeurs, par ce refus. */
export function auSiege(etat: Jeu, e: Element, cat: Catalogue = catalogueDuProcessus()): Element {
  switch (e.type) {
    case 'bouton': return { ...e, refus: refusDuSiegeAuJeu(etat, e.jeu, cat) ?? e.refus };
    case 'formulaire': return { ...e, refus: humanizeRefus(refusDuSiege(etat, { type: e.verbe, args: e.champs.map((c) => (c.type === 'fixe' ? c.valeur : undefined)) }), cat) ?? e.refus };
    case 'choix':
    case 'liste': {
      const refus = e.valeurs.map((v) => refusDuSiegeAuJeu(etat, v.jeu, cat));
      const commun = refus.length && refus.every((r) => r !== null) ? refus[0] : null;
      return { ...e, refus: commun ?? e.refus };
    }
    default: return e;
  }
}
