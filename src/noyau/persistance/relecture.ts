/**
 * LA RELECTURE D'UNE SAUVEGARDE D'UN AUTRE FORMAT (MyEdO/game#7875) : celle qu'une version précédente du jeu a écrite passe au
 * format courant quand sa valeur va avec le type `SaveGame` du jour, et avec celui du contenu de son projet. Ce que le type a
 * gagné de facultatif, d'ids ou de variantes ne la refuse pas ; ce qu'il a perdu ou rendu requis la refuse si elle s'en sert.
 * Les formes viennent des types (`formes.generated.ts`, `scripts/gen-formats.mjs`), chargées au premier besoin.
 */
import { estObjet } from '../../lib/objet.mjs';
import { FORMAT_DES_CONTENUS_DE_PROJET, FORMAT_SAVE } from './formats.generated';

/** Le graphe de forme que rend `formesPartagees` : le rang de chaque racine, et chaque nœud, son étiquette et le rang de ses enfants. */
export interface Formes { racines: Readonly<Record<string, number>>; noeuds: readonly (readonly [string, ...number[]])[] }

type Lecteur = (valeur: unknown) => boolean;

/** Le lecteur de la racine `racine` de `formes` : `true` pour une valeur JSON qui va avec elle. Un champ que la forme ignore passe. */
export function lecteurDeLaForme({ racines, noeuds }: Formes, racine: string): Lecteur {
  const lecteurs: Lecteur[] = [];
  const vus = new Map<number, WeakMap<object, boolean>>();
  const lire = (i: number, v: unknown): boolean => {
    if (typeof v !== 'object' || v === null) return (lecteurs[i] ??= lecteurDe(i))(v);
    let deja = vus.get(i);
    if (!deja) vus.set(i, deja = new WeakMap());
    const connu = deja.get(v);
    if (connu !== undefined) return connu;
    const lu = (lecteurs[i] ??= lecteurDe(i))(v);
    deja.set(v, lu);
    return lu;
  };
  const lecteurDe = (i: number): Lecteur => {
    const [etiquette, ...enfants] = noeuds[i];
    if (etiquette === 'U') return (v) => enfants.some((e) => lire(e, v));
    if (etiquette === 'I') return (v) => enfants.every((e) => lire(e, v));
    if (etiquette === 'A') return (v) => Array.isArray(v) && v.every((x) => lire(enfants[0], x));
    if (etiquette.startsWith('lit:')) { const attendu: unknown = JSON.parse(etiquette.slice(4)); return (v) => v === attendu; }
    if (etiquette.startsWith('T')) return lecteurDeTuple(etiquette.slice(1), enfants);
    if (etiquette.startsWith('tpl:')) return lecteurDeGabarit(JSON.parse(etiquette.slice(4)) as string[], enfants);
    if (etiquette.startsWith('O{') || etiquette.startsWith('F{')) return lecteurDObjet(etiquette.slice(2, -1), enfants);
    return lecteurDePrimitif(etiquette);
  };
  const lecteurDeTuple = (signes: string, enfants: readonly number[]): Lecteur => {
    const requis = [...signes].filter((s) => s === '.').length, sansFin = signes.includes('*');
    return (v) => Array.isArray(v) && v.length >= requis && (sansFin || v.length <= signes.length)
      && v.every((x, k) => lire(enfants[Math.min(k, enfants.length - 1)], x) || (x === null && signes[k] === '?'));
  };
  const lecteurDeGabarit = (textes: readonly string[], enfants: readonly number[]): Lecteur => {
    const motif = new RegExp(`^${textes.map((texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([^]*)')}$`);
    return (v) => {
      const parts = typeof v === 'string' ? motif.exec(v) : null;
      return !!parts && enfants.every((e, k) => lire(e, parts[k + 1]) || (noeuds[e][0] === 'prim:number' && parts[k + 1].trim() !== '' && !Number.isNaN(Number(parts[k + 1]))));
    };
  };
  const lecteurDObjet = (corps: string, enfants: readonly number[]): Lecteur => {
    const champs: { nom: string; facultatif: boolean; de: number }[] = [], index: { cle: number; de: number }[] = [];
    let k = 0;
    for (const nom of corps ? corps.split(';') : []) {
      if (nom === '[]') index.push({ cle: enfants[k++], de: enfants[k++] });
      // Un champ à clé symbole ne s'écrit pas en JSON.
      else if (nom.startsWith('__@')) k++;
      else champs.push({ nom: nom.replace(/\?$/, ''), facultatif: nom.endsWith('?'), de: enfants[k++] });
    }
    // Une marque de type, sans autre champ, ne dit rien de la valeur qui la porte.
    if (corps && !champs.length && !index.length) return () => true;
    if (!corps) return (v) => v !== undefined && v !== null;
    // Une collection (`Map`, `Set`) s'écrit en JSON comme un objet vide.
    if (corps.split(';').includes('__@toStringTag')) return estObjet;
    const nommes = new Set(champs.map((c) => c.nom));
    return (v) => estObjet(v)
      && champs.every(({ nom, facultatif, de }) => (v[nom] === undefined ? facultatif || lire(de, undefined) : lire(de, v[nom])))
      && (!index.length || Object.entries(v).every(([cle, x]) => nommes.has(cle) || index.some((n) => lireLaCle(n.cle, cle) && lire(n.de, x))));
  };
  const lireLaCle = (i: number, cle: string): boolean => lire(i, cle) || (cle.trim() !== '' && lire(i, Number(cle)));
  return (v) => lire(racines[racine], v);
}

/** Une valeur JSON d'un type sans parties : `undefined` n'y a pas d'écriture. */
function lecteurDePrimitif(etiquette: string): Lecteur {
  switch (etiquette) {
    case 'prim:string': return (v) => typeof v === 'string';
    case 'prim:number': return (v) => typeof v === 'number';
    case 'prim:boolean': return (v) => typeof v === 'boolean';
    case 'prim:true': return (v) => v === true;
    case 'prim:false': return (v) => v === false;
    case 'prim:null': return (v) => v === null;
    case 'prim:object': return (v) => typeof v === 'object' && v !== null;
    case 'prim:undefined': case 'prim:void': case 'fn': return (v) => v === undefined;
    default: return () => false;
  }
}

let chargees: Promise<Formes> | undefined;
/** Les formes du jour, chargées à part de la page. */
const formesPersistees = (): Promise<Formes> => (chargees ??= import('./formes.generated').then((m) => JSON.parse(m.FORMES_PERSISTEES) as Formes));

type ObjetLu = Readonly<Record<string, unknown>>;

/** Les ops qu'une version publiée écrivait autrement, à la forme du jour. */
const OPS_REPRISES: Readonly<Record<string, ((o: ObjetLu) => ObjetLu) | undefined>> = {
  decalageDeMeteo: (o) => ({ ...o, op: 'decalageDuDe', table: 'meteo' }),
  decalageDeSite: (o) => ({ ...o, op: 'decalageDuDe', table: 'site' }),
  jaugeDeCampagne: (o) => ({ ...o, op: 'jauge', groupe: true }),
  entrepriseRachetee: (o) => ({ fois: 2, ...o }),
};

/** La valeur `v` d'une save, ses ops à la forme du jour. */
const valeurReprise = (_cle: string, v: unknown): unknown =>
  (estObjet(v) && typeof v.op === 'string' ? OPS_REPRISES[v.op]?.(v) ?? v : v);

/** Un Talent possédé (`TalentInstance`) ou accordé par un effet (`grantedTalent`) porte `id` là où il portait `talentId`, partout
 *  sous `v`, mutée. Le `talentId` d'un geste désigne un Talent et garde son nom. MyEdO/game#1610 */
function nommerLesTalentsParId(v: unknown): void {
  if (typeof v !== 'object' || v === null) return;
  for (const [cle, x] of Object.entries(v)) {
    nommerLesTalentsParId(x);
    if (!estObjet(x) || typeof x.talentId !== 'string' || (cle !== 'grantedTalent' && typeof x.times !== 'number')) continue;
    x.id = x.talentId;
    delete x.talentId;
  }
}

/** La save `texte` d'un autre format, au format courant et à celui `formatDuContenu` du contenu de projet du jeu qui la lit ;
 *  `null` quand sa valeur ne va pas avec eux, ou que son texte n'en est pas une. */
export async function sauvegardeAuFormatCourant(texte: string, formatDuContenu: string | null): Promise<string | null> {
  const formes = await formesPersistees();
  let save: unknown;
  try { save = JSON.parse(texte, valeurReprise); } catch { return null; }
  nommerLesTalentsParId(save);
  if (!lecteurDeLaForme(formes, 'FORMAT_SAVE')(save)) return null;
  const { data } = save as { data: { contenuDuProjet: { donnees: unknown } | null } };
  const { contenuDuProjet: contenu } = data;
  const projet = Object.entries(FORMAT_DES_CONTENUS_DE_PROJET).find(([, format]) => format === formatDuContenu)?.[0];
  if (contenu && (!projet || !lecteurDeLaForme(formes, projet)(contenu.donnees))) return null;
  return JSON.stringify({ ...(save as object), version: FORMAT_SAVE, data: { ...data, contenuDuProjet: contenu && { ...contenu, format: formatDuContenu } } });
}
