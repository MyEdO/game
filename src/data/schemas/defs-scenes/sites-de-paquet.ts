/**
 * SITES DE CONDITION ET D'EFFET d'un paquet de campagne (#2539) — UN énumérateur, partagé par le visiteur
 * des références narratives (`./refs-narratives.ts`) et par la garde « lu ⇒ produit » d'un projet (#2539).
 * Une liste de sites tenue ailleurs rate le site suivant.
 *
 * Sites, dans l'ordre du document :
 *  - scène : `when` des déclencheurs, des choix de dialogue et des évènements de Round (`auRound`) ; chaque RACINE de Flow (`racinesDeFlow` :
 *    déclencheurs, actions d'entité, choix de dialogue, `onVictory`, `onDefeat`, évènements de Round) et l'arbre entier par `walkFlow` —
 *    `condition` des `si`, `when` et `difficultyBy[].when` des `test`, feuilles `effet`, leur `when`, les `when` des
 *    cadres de leur `intrigue`, et les Flows qu'elles PORTENT (`carriedFlows`) ; `crossTest` et `roundTest` des zones d'effet ;
 *  - carte du monde : `when` des lieux, de leurs établissements, des offres de ceux-ci, des routes et de leurs péripéties, Flow des offres
 *    et de ce que rapporte un lieu, Effects des péripéties de route ;
 *  - narratif : `when` de chaque fin de campagne, `quand` des étapes d'Ambition.
 * Chaque site rend son CHEMIN complet (renommage, fautes), son LIEU lisible (messages de garde) et son
 * PORTEUR (la liste à clé du document et l'id de l'élément — portée d'une faute de `validateScene`). La
 * forme n'est pas vérifiée : le document peut être brut (avant `normalizeScene`).
 */
import { carriedFlows, isFlowNode, racinesDeFlow, walkFlow, type CheminDeFlow, type Flow, type GenreDeRacineDeFlow } from '../../../engine/flowCore';
import { estObjet } from '../../../lib/objet.mjs';

type Chemin = readonly (string | number)[];
type Objet = Record<string, unknown>;

/** L'élément du document qui porte un site : sa liste à clé (`triggers`, `routes`…, `narratif` pour la
 *  clôture) et son id. */
export interface PorteurDeSite {
  readonly liste: string;
  readonly id: string;
}

/** Une Condition RACINE d'un site (ses sous-Conditions se parcourent par `noeudsDeCondition`). */
export interface SiteDeCondition {
  readonly chemin: Chemin;
  readonly lieu: string;
  readonly porteur: PorteurDeSite;
  readonly condition: Objet;
}

/** Un Effet (feuille `effet`, péripétie de route). */
export interface SiteDEffet {
  readonly chemin: Chemin;
  readonly lieu: string;
  readonly porteur: PorteurDeSite;
  readonly effet: Objet;
}

export interface SitesDuPaquet {
  readonly conditions: SiteDeCondition[];
  readonly effets: SiteDEffet[];
}

/** Ce que l'énumérateur lit d'un paquet. */
export interface PaquetASites {
  readonly scenes: readonly unknown[];
  readonly worldMap?: unknown;
  readonly narratif?: unknown;
}

const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objet = (v: unknown): Objet => (estObjet(v) ? v : {});
const idDe = (o: Objet): string => (typeof o.id === 'string' ? o.id : '?');

const NOM_DE_RACINE: { readonly [G in GenreDeRacineDeFlow]: string } = {
  trigger: 'déclencheur', entity: 'action', dialogue: 'dialogue', encounter: 'rencontre',
};
const LISTE_DE_RACINE: { readonly [G in GenreDeRacineDeFlow]: string } = {
  trigger: 'triggers', entity: 'entities', dialogue: 'dialogues', encounter: 'encounters',
};

const vide = (): { conditions: SiteDeCondition[]; effets: SiteDEffet[] } => ({ conditions: [], effets: [] });
type Sortie = ReturnType<typeof vide>;

/** Où vit un site : son lieu lisible et son porteur. */
type Ou = { readonly lieu: string; readonly porteur: PorteurDeSite };

function pousseCondition(out: Sortie, v: unknown, chemin: Chemin, ou: Ou): void {
  if (estObjet(v)) out.conditions.push({ chemin, ...ou, condition: v });
}

/** Sites d'un `FlowTest` : son `when` et chaque `difficultyBy[].when`. */
function sitesDeTest(test: unknown, chemin: Chemin, ou: Ou, out: Sortie): void {
  const t = objet(test);
  pousseCondition(out, t.when, [...chemin, 'when'], ou);
  liste(t.difficultyBy).forEach((d, k) => pousseCondition(out, objet(d).when, [...chemin, 'difficultyBy', k, 'when'], ou));
}

function sitesDEffet(effet: unknown, chemin: Chemin, ou: Ou, out: Sortie): void {
  if (!estObjet(effet)) return;
  out.effets.push({ chemin, ...ou, effet });
  pousseCondition(out, effet.when, [...chemin, 'when'], ou);
  liste(objet(effet.intrigue).cadres).forEach((c, i) => pousseCondition(out, objet(c).when, [...chemin, 'intrigue', 'cadres', i, 'when'], ou));
  for (const porte of carriedFlows(effet)) sitesDeFlow(porte.flow, [...chemin, ...porte.chemin], ou, out);
}

function sitesDeFlow(flow: Flow<unknown>, chemin: Chemin, ou: Ou, out: Sortie): void {
  walkFlow(flow, (noeud, sous: CheminDeFlow) => {
    const ici = [...chemin, ...sous];
    switch (noeud.kind) {
      case 'effet': return sitesDEffet(noeud.effet, [...ici, 'effet'], ou, out);
      case 'si': return pousseCondition(out, noeud.condition, [...ici, 'condition'], ou);
      case 'test': return sitesDeTest(noeud.test, [...ici, 'test'], ou, out);
      case 'choix': return noeud.options.forEach((o, i) => pousseCondition(out, o.when, [...ici, 'options', i, 'when'], ou));
      case 'repartition': return pousseCondition(out, noeud.parmi, [...ici, 'parmi'], ou);
      case 'sequence':
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return;
      default:
        noeud satisfies never;
    }
  });
}

/** Les sites d'UNE scène, chemins préfixés de `chemin`. */
export function sitesDeLaScene(scene: unknown, chemin: Chemin = []): SitesDuPaquet {
  const out = vide();
  const sc = objet(scene);
  const nom = idDe(sc);
  liste(sc.triggers).forEach((t, i) => {
    const id = idDe(objet(t));
    pousseCondition(out, objet(t).when, [...chemin, 'triggers', i, 'when'], { lieu: `${nom} › déclencheur ${id}`, porteur: { liste: 'triggers', id } });
  });
  liste(sc.dialogues).forEach((d, i) => {
    const id = idDe(objet(d));
    const ou = { lieu: `${nom} › dialogue ${id}`, porteur: { liste: 'dialogues' as const, id } };
    liste(objet(d).reprises).forEach((r, j) => pousseCondition(out, objet(r).when, [...chemin, 'dialogues', i, 'reprises', j, 'when'], ou));
    liste(objet(d).nodes).forEach((n, j) =>
      liste(objet(n).choix).forEach((c, k) => pousseCondition(out, objet(c).when, [...chemin, 'dialogues', i, 'nodes', j, 'choix', k, 'when'], ou)),
    );
  });
  liste(sc.encounters).forEach((e, i) => {
    const id = idDe(objet(e));
    liste(objet(e).auRound).forEach((x, j) => pousseCondition(out, objet(x).when, [...chemin, 'encounters', i, 'auRound', j, 'when'], { lieu: `${nom} › rencontre ${id}`, porteur: { liste: 'encounters', id } }));
  });
  for (const r of racinesDeFlow(scene))
    if (isFlowNode(r.flow)) sitesDeFlow(r.flow, [...chemin, ...r.chemin], { lieu: `${nom} › ${NOM_DE_RACINE[r.porteur.genre]} ${r.porteur.id}`, porteur: { liste: LISTE_DE_RACINE[r.porteur.genre], id: r.porteur.id } }, out);
  liste(sc.effectZones).forEach((z, i) => {
    const id = idDe(objet(z));
    for (const champ of ['crossTest', 'roundTest']) sitesDeTest(objet(z)[champ], [...chemin, 'effectZones', i, champ], { lieu: `${nom} › zone ${id}`, porteur: { liste: 'effectZones', id } }, out);
  });
  return out;
}

/** Les sites de la carte du monde, chemins préfixés de `chemin`. */
export function sitesDeLaCarte(worldMap: unknown, chemin: Chemin = []): SitesDuPaquet {
  const out = vide();
  const carte = objet(worldMap);
  liste(carte.places).forEach((l, i) => {
    const id = idDe(objet(l));
    const ou = { lieu: `carte › lieu ${id}`, porteur: { liste: 'places', id } };
    pousseCondition(out, objet(l).when, [...chemin, 'places', i, 'when'], ou);
    const { rapporte } = objet(l);
    if (isFlowNode(rapporte)) sitesDeFlow(rapporte, [...chemin, 'places', i, 'rapporte'], ou, out);
    liste(objet(l).services).forEach((s, j) => {
      const service = [...chemin, 'places', i, 'services', j];
      pousseCondition(out, objet(s).when, [...service, 'when'], ou);
      liste(objet(s).offres).forEach((o, k) => {
        const { when, flow } = objet(o);
        pousseCondition(out, when, [...service, 'offres', k, 'when'], ou);
        if (isFlowNode(flow)) sitesDeFlow(flow, [...service, 'offres', k, 'flow'], ou, out);
      });
    });
  });
  liste(carte.routes).forEach((r, i) => {
    const id = idDe(objet(r));
    const ou = { lieu: `carte › route ${id}`, porteur: { liste: 'routes', id } };
    pousseCondition(out, objet(r).when, [...chemin, 'routes', i, 'when'], ou);
    liste(objet(r).perils).forEach((p, j) => {
      pousseCondition(out, objet(p).when, [...chemin, 'routes', i, 'perils', j, 'when'], ou);
      liste(objet(p).effects).forEach((e, k) => sitesDEffet(e, [...chemin, 'routes', i, 'perils', j, 'effects', k], ou, out));
    });
  });
  return out;
}

/** Les sites d'un accès réservé `acces` (`champsDAcces`) : son `when`, et celui de chaque cas de son `refus`. */
function sitesDeLAcces(acces: Objet, chemin: Chemin, ou: Ou, out: Sortie): void {
  pousseCondition(out, acces.when, [...chemin, 'when'], ou);
  liste(objet(acces.refus).cas).forEach((c, i) => pousseCondition(out, objet(c).when, [...chemin, 'refus', 'cas', i, 'when'], ou));
}

/** Les sites du narratif (le `when` de chaque fin de campagne, le `quand` de chaque étape d'Ambition, l'accès, les variantes et
 *  le flux de chaque origine), chemins préfixés de `chemin`. */
export function sitesDuNarratifDuPaquet(narratif: unknown, chemin: Chemin = []): SitesDuPaquet {
  const out = vide();
  liste(objet(narratif).clotures).forEach((c, i) =>
    pousseCondition(out, objet(c).when, [...chemin, 'clotures', i, 'when'], { lieu: `narratif › fin « ${idDe(objet(c))} »`, porteur: { liste: 'clotures', id: idDe(objet(c)) } }));
  liste(objet(narratif).ambitions).forEach((a, i) => liste(objet(a).etapes).forEach((e, j) =>
    pousseCondition(out, objet(e).when, [...chemin, 'ambitions', i, 'etapes', j, 'when'], { lieu: `narratif › Ambition « ${idDe(objet(a))} »`, porteur: { liste: 'ambitions', id: idDe(objet(a)) } })));
  liste(objet(narratif).origines).forEach((x, i) => {
    const o = objet(x);
    const ici = [...chemin, 'origines', i];
    const ou = { lieu: `narratif › origine « ${idDe(o)} »`, porteur: { liste: 'origines', id: idDe(o) } };
    sitesDeLAcces(o, ici, ou, out);
    liste(o.selonLePersonnage).forEach((v, j) => pousseCondition(out, objet(v).when, [...ici, 'selonLePersonnage', j, 'when'], ou));
    if (isFlowNode(o.flow)) sitesDeFlow(o.flow, [...ici, 'flow'], ou, out);
  });
  return out;
}

/** TOUS les sites d'un paquet, dans l'ordre du document. */
export function sitesDuPaquet(p: PaquetASites): SitesDuPaquet {
  const parts = [
    ...p.scenes.map((s, i) => sitesDeLaScene(s, ['scenes', i])),
    sitesDeLaCarte(p.worldMap, ['worldMap']),
    sitesDuNarratifDuPaquet(p.narratif, ['narratif']),
  ];
  return { conditions: parts.flatMap((x) => x.conditions), effets: parts.flatMap((x) => x.effets) };
}

/** Chaque nœud d'une Condition (elle-même et ses sous-Conditions `all`/`any`/`not`), avec son chemin. */
export function noeudsDeCondition(cond: Objet, chemin: Chemin): { noeud: Objet; chemin: Chemin }[] {
  const out: { noeud: Objet; chemin: Chemin }[] = [{ noeud: cond, chemin }];
  if (Array.isArray(cond.of)) cond.of.forEach((c, j) => { if (estObjet(c)) out.push(...noeudsDeCondition(c, [...chemin, 'of', j])); });
  else if (estObjet(cond.of)) out.push(...noeudsDeCondition(cond.of, [...chemin, 'of']));
  return out;
}
