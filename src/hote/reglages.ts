/**
 * LES RÉGLAGES d'un hôte (#3009) : les préférences de confort (`noyau/preferences.ts`) et les règles maison
 * (`engine/policy.ts`) en zones, chaque entrée rendue par la forme de son contrôle (`kind`), et le geste qui en règle
 * une, persisté dans le `Stockage` de l'hôte (`hote/preferences.ts`, `hote/reglesMaison.ts`) ; une règle maison se
 * compose aussi dans le catalogue de la partie ouverte.
 */
import {
  humanizeRefus,
  blessuresAuxArmesOffertes,
  coeurDeLaPartie,
  DIFFICULTY_NAMES,
  OPTIONAL_RULES,
  PREFERENCES,
  preferenceDef,
  regimeDesBlessures,
  regleDuPanneau,
  regleOffertePour,
  reglesMaisonMutables,
  valeurConforme,
  type Catalogue,
  type JeuDuNoyau,
  type Difficulty,
  type OptionalRule,
  type Preference,
  type PrefValue,
  type RuleValue,
} from '../noyau/index';
import { nommerLesRetraits } from './retraits';
import { avecSigne } from '../lib/avecSigne';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { Stockage } from '../lib/stockage';
import { entite, ligne, type Appel, type Bouton, type Choix, type Curseur, type Element, type Entite, type Ligne, type Ton } from './elements';
import { reglerUnePreference } from './preferences';
import { ErreurDeGeste } from './partie';
import { composerLeJeu } from './catalogue';
import {
  prendreLeTemoinDesReglesMaison,
  reglerUneRegleDeLaPartie,
  reglerUneRegleDuJeu,
  reglesDUnePartieNeuve,
  type JeuQuiSeRegle,
  type PartieReglee,
} from './reglesMaison';

/**
 * Les zones des réglages, que la méthode `reglages` rend avec ou sans partie ouverte. Chaque entrée y est rendue par
 * la forme de son contrôle : `flag` en choix « Non » ou « Oui », `mode` en choix de ses options, chacune à son libellé, en liste au-delà de
 * trois (`OPTIONS_EN_RANGEE`), `param` en curseur à ses bornes et à son pas. Le `jeu` d'une valeur, ou le geste du
 * curseur, est le geste que la méthode `reglages` reçoit : `{ type: 'preference' | 'regle', args: [id, valeur] }`, la
 * préférence ou la règle maison `id` réglée à `valeur` ; `{ type: 'pourcent', args: [id, valeur] }`, la préférence
 * bornée à [0, 1] réglée à `valeur` pour cent.
 */
export interface ZonesDesReglages {
  /** chaque préférence de confort de la table du noyau (`PREFERENCES`) : son contrôle, puis son aide en ligne ; une
   *  préférence bornée à [0, 1] (un volume) en curseur de 0 à 100 pour cent, au verbe `pourcent`. */
  'reglages.preferences': Element[];
  /**
   * chaque domaine des règles optionnelles en entité, dans l'ordre du registre (`regles/<domaine>`, nommée du
   * domaine) : le nombre de ses règles (`nombre`), la cire (`cire`, une icône) quand l'une d'elles est surchargée,
   * puis ses feuillets (`feuillet/<domaine>/<n>`).
   */
  'reglages.regles': Entite[];
  /** ce qui ferme les règles maison (`verrou`) ; celles que le registre a refusées à leur chargement, dites une fois. */
  'reglages.avis': Ligne[];
  /** « Fermer », dont le `jeu` `{ reglages: false }` ferme le panneau que `{ reglages: true }` ouvre. */
  'reglages.gestes': Bouton[];
}

/** Les zones que la page des réglages ajoute pour le kit. */
export interface ZonesDeLaPageDesReglages {
  /** l'entité qui nomme l'écran, ce qu'il règle en ligne (`sous`). */
  'reglages.titre': Entite[];
  /** chaque volet des préférences en entité (`volet/<volet>`), dans l'ordre de la table : ses préférences, chacune
   *  son contrôle puis son aide, comme `reglages.preferences`. */
  'reglages.volets': Entite[];
}

/**
 * Un feuillet du registre des règles maison, entité nommée de son domaine : douze règles au plus
 * (`REGLES_PAR_PAGE` sur chacune de ses deux pages), dans l'ordre du registre.
 */
export interface FeuilletDesReglages {
  /** `entite`. */
  type: 'entite';
  /** `feuillet/<domaine>/<n>`, `n` compté de 1. */
  id: string;
  /** `neutre`. */
  ton: Ton;
  /** le domaine. */
  nom: string;
  /**
   * en lignes : le compte des règles du domaine (`compte`), son rang parmi les feuillets du domaine (`folio`), le
   * compte de ses règles surchargées (`modifiees`, absente sans surcharge) ; quand la page de droite porte des
   * règles, la suite du domaine (`suite`) et la plage de ses règles (`plage`). Puis chaque règle en entité nommée de
   * son libellé, `gauche/<id>` sur la page de gauche, `droite/<id>` sur celle de droite, au ton `alerte` quand elle
   * est surchargée : la ligne de sa référence au livre (`ref`, la justification d'une valeur maison au détail), celle
   * de son aide (`aide`), celle de sa valeur quand elle est un nombre (`valeur`, signée pour un modificateur, au ton
   * `ferme` quand son contrôle est refusé), son contrôle (`regle/<id>`), « Défaut » quand elle est surchargée (`retablir/<id>`, dont le
   * `jeu` est `{ type: 'retablir', args: [id] }`), et le bouton de son action quand elle vaut `action.when`
   * (`action/<id>`, dont le `jeu` `{ suite: [{ type: run, args: [] }] }` est un geste de la partie, refusé sans
   * partie ouverte). En combat et chez un invité, chaque contrôle et chaque action sont refusés avec la raison du
   * noyau (`reglesMaisonMutables`).
   */
  elements: Element[];
}

/** Une entrée des réglages : une règle maison ou une préférence de confort. */
type Forme = OptionalRule | Preference;

/** Au-delà de ce nombre d'options, un `mode` se choisit en liste plutôt qu'en rangée (`Choix`). */
const OPTIONS_EN_RANGEE = 3;

/** Les règles d'une page du registre ; un feuillet en porte deux pages. */
export const REGLES_PAR_PAGE = 6;

/** Si l'entrée `f` est un réglage borné à [0, 1], qui se règle en pour cent. */
const enPourcent = (f: Forme): boolean => f.kind === 'param' && f.min === 0 && f.max === 1;

/** Le libellé du choix `o` de l'entrée `f` : celui que sa donnée lui donne (`libelles`), sinon le nom d'une
 *  Difficulté (LDB 12 l.143-151), sinon sa valeur. */
const libelleDuChoix = (f: Forme, o: string): string =>
  f.libelles?.[o] ?? (o in DIFFICULTY_NAMES ? t(`difficulty.${o as Difficulty}`) : o);

/** La valeur `v` de la règle `r` telle qu'elle se lit : signée pour un modificateur, en négatif pour un malus. */
const lecture = (r: OptionalRule, v: number): string =>
  r.kind !== 'param' || r.modificateur === undefined ? String(v) : avecSigne(r.modificateur === 'malus' ? -v : v);

/** Le contrôle de l'entrée `f`, de valeur `valeur`, dont le geste est le verbe `verbe` des réglages. */
function controle(verbe: 'preference' | 'regle', f: Forme, valeur: PrefValue, refus: string | null): Choix | Curseur {
  const id = `${verbe}/${f.id}`;
  const valeurDe = (v: PrefValue, libelle: string): Bouton => ({ type: 'bouton', id: `${id}/${v}`, libelle, jeu: { type: verbe, args: [f.id, v] }, presse: v === valeur, focus: false, detail: null, touche: null, refus });
  switch (f.kind) {
    case 'flag':
      return { type: 'choix', id, ton: 'neutre', libelle: f.label, focus: false, refus, valeurs: [valeurDe(false, t('valeur.non')), valeurDe(true, t('valeur.oui'))] };
    case 'mode':
      return { type: f.options.length > OPTIONS_EN_RANGEE ? 'liste' : 'choix', id, ton: 'neutre', libelle: f.label, focus: false, refus, valeurs: f.options.map((o) => valeurDe(o, libelleDuChoix(f, o))) };
    case 'param':
      return enPourcent(f)
        ? { type: 'curseur', id, ton: 'neutre', libelle: f.label, valeur: Math.round((valeur as number) * 100), min: 0, max: 100, pas: Math.round((f.step ?? 0.01) * 100), verbe: 'pourcent', arguments: [f.id], refus }
        : { type: 'curseur', id, ton: 'neutre', libelle: f.label, valeur: valeur as number, min: f.min, max: f.max, pas: f.step ?? 1, verbe, arguments: [f.id], refus };
  }
}

/** La préférence `p` en éléments : son contrôle, puis son aide en ligne, celle du choix tenu quand ses choix ont la
 *  leur (`aides`). */
function preferenceEnElements(p: Preference): Element[] {
  const aide = p.aides?.[String(p.get())] ?? p.hint;
  return [controle('preference', p, p.get(), null), ...(aide ? [ligne(`preference/${p.id}/aide`, aide)] : [])];
}

/** Les zones du kit de la page des réglages : son titre, les préférences par volet. */
export const zonesDeLaPageDesReglages = (): ZonesDeLaPageDesReglages => ({
  'reglages.titre': [entite('titre', t('ecran.reglages.titre'), [ligne('sous', t('ecran.reglages.sousTitre'))])],
  'reglages.volets': [...new Set(PREFERENCES.map((p) => p.volet))].map((volet) => entite(`volet/${volet}`, volet, PREFERENCES.filter((p) => p.volet === volet).flatMap(preferenceEnElements))),
});

/** Le pluriel d'un compte `n`, pour les patrons à `{s}`. */
const pluriel = (n: number) => ({ n, s: n > 1 ? 's' : '' });

/** L'action de la règle `r`, quand sa valeur `valeur` l'offre (`action.when`). */
const actionDe = (r: OptionalRule, valeur: RuleValue, refus: string | null, horsPartie: boolean): Bouton | null => (r.action?.when !== valeur ? null
  : { type: 'bouton', id: `action/${r.id}`, libelle: r.action.label, jeu: { suite: [{ type: r.action.run, args: [] }] }, presse: false, focus: false, detail: null, touche: null, refus: refus ?? (horsPartie ? t('ecran.reglages.horsPartie') : null), icone: r.action.icon });

/** Les valeurs `surcharges` changent-elles la règle `r` de son défaut. */
const estSurchargee = (r: OptionalRule, surcharges: Readonly<Record<string, RuleValue>>): boolean => (surcharges[r.id] ?? r.default) !== r.default;

/** La règle `r` en entité, `cote` sa page : sa référence, son aide, son contrôle, « Défaut » quand `surcharges` la
 *  porte, son action quand elle vaut `action.when`. `refus` : le verrou du noyau ; `horsPartie` : aucune partie
 *  ouverte, où son action ne se joue pas. */
function regleEnEntite(r: OptionalRule, cote: 'gauche' | 'droite', surcharges: Readonly<Record<string, RuleValue>>, refus: string | null, horsPartie: boolean): Entite {
  const surchargee = estSurchargee(r, surcharges);
  const valeur = surcharges[r.id] ?? r.default;
  const ref = r.maison === undefined ? r.citation : t('ecran.reglages.valeurMaison', { ref: r.citation });
  const action = actionDe(r, valeur, refus, horsPartie);
  return {
    type: 'entite', id: `${cote}/${r.id}`, ton: surchargee ? 'alerte' : 'neutre', nom: r.label,
    elements: [
      ligne('ref', ref, 'neutre', r.maison ?? null),
      ...(r.hint ? [ligne('aide', r.hint)] : []),
      ...(r.kind === 'param' ? [ligne('valeur', lecture(r, valeur as number), refus === null ? 'neutre' : 'ferme')] : []),
      controle('regle', r, valeur, refus),
      ...(surchargee ? [{ type: 'bouton' as const, id: `retablir/${r.id}`, libelle: t('ecran.reglages.defaut'), jeu: { type: 'retablir', args: [r.id] }, presse: false, focus: false, detail: null, touche: null, refus, icone: 'interface/revenir' }] : []),
      ...(action ? [action] : []),
    ],
  };
}

/** Décision commune au registre et aux gestes de réglage et de rétablissement. AA 41 l.5 ; CRB 038 l.96-98 ; #6164 */
function refusDuReglage(r: OptionalRule, cat: Catalogue): string | null {
  const coeur = coeurDeLaPartie(cat);
  if (!regleOffertePour(r, coeur)) return t('houseRules.refus.horsCoeur', { id: r.id, coeur });
  if (r.offreBlessures === 'supplement' && !blessuresAuxArmesOffertes(cat)) return t('houseRules.refus.sansAuxArmes');
  if (r.offreBlessures === 'crb' && regimeDesBlessures(cat).regime !== 'crb') return t('houseRules.refus.sansBlessuresCrb');
  return null;
}

/** AA 41 l.5 ; AA 45 l.43-45 ; CRB 038 l.45+92-98 ; CRB 116 l.7 ; #6164 */
const reglesOffertes = (cat: Catalogue): OptionalRule[] =>
  OPTIONAL_RULES.filter((r) => refusDuReglage(r, cat) === null).map((r) => regleDuPanneau(r, cat));

/** Le domaine `groupe` des règles `offertes` en entité : son nombre de règles, sa cire, ses feuillets. */
function domaineEnEntite(groupe: string, offertes: readonly OptionalRule[], surcharges: Readonly<Record<string, RuleValue>>, refus: string | null, horsPartie: boolean): Entite {
  const regles = offertes.filter((r) => r.group === groupe);
  const modifiees = regles.filter((r) => estSurchargee(r, surcharges)).length;
  const parFeuillet = 2 * REGLES_PAR_PAGE;
  const total = Math.ceil(regles.length / parFeuillet);
  const feuillets = Array.from({ length: total }, (_, i): FeuilletDesReglages => {
    const gauche = regles.slice(i * parFeuillet, i * parFeuillet + REGLES_PAR_PAGE);
    const droite = regles.slice(i * parFeuillet + REGLES_PAR_PAGE, (i + 1) * parFeuillet);
    const premiere = i * parFeuillet + REGLES_PAR_PAGE + 1;
    return {
      type: 'entite', id: `feuillet/${groupe}/${i + 1}`, ton: 'neutre', nom: groupe,
      elements: [
        ligne('compte', t('ecran.reglages.compte', pluriel(regles.length))),
        ligne('folio', t('ecran.reglages.feuillet', { n: i + 1, total })),
        ...(modifiees ? [ligne('modifiees', t('ecran.reglages.modifiees', pluriel(modifiees)))] : []),
        ...(droite.length ? [ligne('suite', t('ecran.reglages.suite', { domaine: groupe })), ligne('plage', t('ecran.reglages.plage', { de: premiere, a: premiere + droite.length - 1, n: regles.length }))] : []),
        ...gauche.map((r) => regleEnEntite(r, 'gauche', surcharges, refus, horsPartie)),
        ...droite.map((r) => regleEnEntite(r, 'droite', surcharges, refus, horsPartie)),
      ],
    };
  });
  return {
    type: 'entite', id: `regles/${groupe}`, ton: 'neutre', nom: groupe,
    elements: [ligne('nombre', String(regles.length)), ...(modifiees ? [{ type: 'icone' as const, id: 'cire', icone: 'interface/cire' }] : []), ...feuillets],
  };
}

/** Ce que les réglages lisent de la partie ouverte. */
type EtatRegle = Pick<JeuDuNoyau, 'battle' | 'net' | 'catalogue'>;

/** Le catalogue d'une partie neuve du jeu `jeu`, aux règles que le joueur y a réglées à `stockage`. */
const catalogueDUneNeuve = (stockage: Stockage | null, jeu: JeuQuiSeRegle): Catalogue => composerLeJeu({ ...jeu.composition, regles: reglesDUnePartieNeuve(stockage, jeu) });

/** Les règles de la partie `etat`, sinon d'une partie neuve du jeu `jeu` : celles qu'elle offre, aucune sans partie ni jeu, les valeurs
 *  qui remplacent leur défaut, ce qui les ferme, et ce que le registre en a retiré, dit une fois. */
function lireLesRegles(stockage: Stockage | null, jeu: JeuQuiSeRegle | null, etat: EtatRegle | null) {
  const cat = etat?.catalogue ?? (jeu && catalogueDUneNeuve(stockage, jeu));
  const verrou = etat && reglesMaisonMutables(etat);
  const retraits = jeu && prendreLeTemoinDesReglesMaison(stockage, jeu);
  return {
    surcharges: cat?.composition.regles ?? {}, refus: !verrou || verrou.mutable ? null : humanizeRefus(verrou.reason, etat.catalogue),
    offertes: cat ? reglesOffertes(cat) : [], retraits: retraits && t('houseRules.retirees', { liste: nommerLesRetraits(retraits) }),
  };
}

/** Les zones des réglages sur `stockage` ; `etat` : la partie ouverte, dont le catalogue porte les règles maison et le
 *  cœur, qui n'offre que ses règles (`regleOffertePour`), `null` sans partie, où valent celles d'une partie neuve du jeu `jeu`. */
export function zonesDesReglages(stockage: Stockage | null, jeu: JeuQuiSeRegle | null, etat: EtatRegle | null): ZonesDesReglages {
  const { surcharges, refus, offertes, retraits } = lireLesRegles(stockage, jeu, etat);
  const groupes = [...new Set(offertes.map((r) => r.group))];
  return {
    'reglages.preferences': PREFERENCES.flatMap(preferenceEnElements),
    'reglages.regles': groupes.map((groupe) => domaineEnEntite(groupe, offertes, surcharges, refus, etat === null)),
    'reglages.avis': [
      ...(refus === null ? [] : [ligne('verrou', refus)]),
      ...(retraits ? [ligne('retraits', retraits, 'alerte')] : []),
    ],
    'reglages.gestes': [{ type: 'bouton', id: 'fermer', libelle: t('ecran.reglages.fermer'), jeu: { reglages: false }, presse: false, focus: false, detail: null, touche: null, refus: null, icone: 'interface/fermer' }],
  };
}

/** Une règle de la partie telle que les options d'une partie en scène la montrent : son `aide` entière, sa valeur à lire quand elle
 *  est un nombre, si elle est maison, si le joueur l'a `changee`, sa valeur de `depart` au jeu ouvert, `duLivre` ou non, et le geste qui l'y remet. MyEdO/game#7875 */
export interface RegleEnScene {
  id: string; nom: string; aide: string | null; maison: boolean; changee: boolean; controle: Choix | Curseur; lecture: string | null;
  depart: { lecture: string; duLivre: boolean; remettre: Appel }; action: Bouton | null;
}
/** Une préférence de confort : son contrôle, ce qu'elle fait à sa valeur tenue, et ce qu'elle ferait aux `autres`. */
export interface PreferenceEnScene { controle: Choix | Curseur; aide: string | null; autres: readonly string[] }

/** Les réglages d'une partie en scène : ses préférences par volet, celles à garder sous la main, ses règles par famille, ce qui les ferme
 *  et ce que le registre en a retiré. */
export interface ReglagesEnScene {
  volets: Record<Preference['volet'], PreferenceEnScene[]>;
  familles: { nom: string; regles: RegleEnScene[] }[]; verrou: string | null; retraits: string | null;
}

function preferenceEnScene(p: Preference): PreferenceEnScene {
  const aide = p.aides?.[String(p.get())] ?? p.hint ?? null;
  return { controle: controle('preference', p, p.get(), null), aide, autres: Object.values(p.aides ?? {}).filter((x) => x !== aide) };
}

/** Les réglages en scène sur `stockage`, aux règles de la partie `etat`, sinon à celles d'une partie neuve du jeu `jeu` (`zonesDesReglages`),
 *  dont le départ est celui du jeu, `duJeu`, sinon le livre. */
export function reglagesEnScene(stockage: Stockage | null, jeu: JeuQuiSeRegle | null, etat: EtatRegle | null, duJeu: Readonly<Record<string, RuleValue>> = jeu?.composition.regles ?? {}): ReglagesEnScene {
  const { surcharges, refus, offertes, retraits } = lireLesRegles(stockage, jeu, etat);
  const deVolet = (volet: Preference['volet']) => PREFERENCES.filter((p) => p.volet === volet).map(preferenceEnScene);
  return {
    volets: { son: deVolet('son'), jeu: deVolet('jeu') },
    familles: [...new Set(offertes.map((r) => r.group))].map((nom) => ({ nom, regles: offertes.filter((r) => r.group === nom).map((r): RegleEnScene => {
      const depart = duJeu[r.id] ?? r.default, valeur = surcharges[r.id] ?? depart;
      const lire = (v: RuleValue): string => (r.kind === 'param' ? lecture(r, v as number).replace('.', ',') : r.kind === 'flag' ? t(v ? 'valeur.oui' : 'valeur.non') : libelleDuChoix(r, String(v)));
      return {
        id: r.id, nom: r.label, aide: r.hint ?? null, maison: r.maison !== undefined, changee: valeur !== depart, controle: controle('regle', r, valeur, refus),
        lecture: r.kind === 'param' ? lire(valeur) : null, depart: { lecture: lire(depart), duLivre: depart === r.default, remettre: r.id in duJeu ? { type: 'regle', args: [r.id, depart] } : { type: 'retablir', args: [r.id] } }, action: actionDe(r, valeur, refus, etat === null),
      };
    }) })),
    verrou: refus, retraits,
  };
}

/** Joue le geste des réglages `geste` ; `partie` : la partie ouverte, `null` sans partie. Une préférence se persiste à
 *  `stockage` ; une règle maison se compose dans le catalogue de `partie`, sinon se règle pour les parties neuves du jeu
 *  `jeu` (`hote/reglesMaison.ts`). Rend le résultat de la reprise de la cadence de `partie` quand le geste change la
 *  cadence de combat (`reprendreLaCadence`), que l'hôte remet à son `apresLAppel` comme celui de tout appel, `null`
 *  sinon. Lève l'erreur de validation d'un geste, d'un id ou d'une valeur que la table ou le registre refuse, d'une
 *  règle que son cœur n'offre pas (`regleOffertePour`) ou réglée sans partie ni jeu, et l'erreur de règle du verrou du
 *  noyau (`reglesMaisonMutables` : un combat en cours, un invité). */
export function jouerUnReglage<R>(
  stockage: Stockage | null,
  jeu: JeuQuiSeRegle | null,
  geste: { type: unknown; args: unknown },
  partie: (PartieReglee & { reprendreLaCadence: () => R }) | null,
): R | null {
  const args = Array.isArray(geste.args) ? geste.args : [];
  const [id, valeur] = args;
  const refuser = (categorie: 'validation' | 'regle', raison: string): never => {
    throw new ErreurDeGeste(categorie, categorie === 'validation' ? `reglages : ${raison}` : raison);
  };
  if (typeof id !== 'string') return refuser('validation', 'args, l’id du réglage d’abord');
  if (geste.type === 'preference' || geste.type === 'pourcent') {
    const def = preferenceDef(id);
    if (args.length !== 2 || !def || (geste.type === 'pourcent' && !enPourcent(def))) return refuser('validation', t('ecran.reglages.inconnu', { id }));
    const conforme = geste.type !== 'pourcent' ? valeur : typeof valeur === 'number' ? valeur / 100 : undefined;
    const lireCadence = preferenceDef('combat-cadence')!.get;
    const cadenceAvant = lireCadence();
    if (!reglerUnePreference(stockage, id, conforme)) return refuser('validation', t('ecran.reglages.nonConforme', { valeur: JSON.stringify(valeur), id }));
    return partie && cadenceAvant !== lireCadence() ? partie.reprendreLaCadence() : null;
  }
  if (geste.type !== 'regle' && geste.type !== 'retablir') return refuser('validation', 'type, `preference`, `pourcent`, `regle` ou `retablir`');
  const regle = OPTIONAL_RULES.find((r) => r.id === id);
  if (!regle || args.length !== (geste.type === 'regle' ? 2 : 1)) return refuser('validation', t('refus.regleOptionnelleInconnue', { id }));
  const cat = partie?.etat().catalogue ?? (jeu && catalogueDUneNeuve(stockage, jeu));
  if (!cat) return refuser('validation', 'une règle maison se règle dans une partie, ou pour un jeu');
  const refus = refusDuReglage(regle, cat);
  if (refus !== null) return refuser('validation', refus);
  const conforme = valeurConforme(regle, valeur);
  if (geste.type === 'regle' && !conforme) return refuser('validation', t('refus.valeurNonConforme', { valeur: JSON.stringify(valeur), id: regle.id }));
  const reglee = geste.type === 'regle' ? (valeur as RuleValue) : undefined;
  if (partie) {
    const verrou = reglerUneRegleDeLaPartie(partie, regle.id, reglee);
    if (verrou) return refuser('regle', humanizeRefus(verrou, cat));
  } else reglerUneRegleDuJeu(stockage, garanti(jeu, regle.id, 'jeu réglé'), regle.id, reglee);
  return null;
}
