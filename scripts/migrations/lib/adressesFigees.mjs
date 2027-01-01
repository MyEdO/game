/**
 * Le geste commun des migrations qui ADRESSENT une prose inline par une TABLE FIGÉE `id → cible` : chaque
 * cible est PROUVÉE (`prouver`, `scripts/source/lieux.mjs`) avant d'être écrite ; une seule preuve qui
 * échoue et RIEN n'est écrit. Une entrée inline hors table est NOMMÉE (`restantes`), jamais touchée ;
 * une entrée adressée n'a plus de `desc` : IDEMPOTENT.
 *
 * Un nœud IMBRIQUÉ se vise par la clé de son chemin : l'id de l'entrée, ou du document quand la racine n'est pas une
 * liste, puis chaque champ traversé, une rangée nommée par son `id`, à défaut par la règle de sa garde (`when.rule`),
 * à défaut par son rang : `criticals-ldb-tete.entries.coup-a-l-il`, `fuite.variants.combat-aa-avantage-groupe`,
 * `sea-navigation.orientation.reperes.0`. Sa `source` est la sienne, sinon celle de son plus proche ancêtre.
 *
 * FORMATAGE PRÉSERVÉ : réécriture TEXTUELLE ancrée sur le couple `"desc": <chaîne JSON>` exact de l'entrée
 * (`remplacerAncre`), les nœuds de même prose et de même cible d'un seul geste ; le compte TEXTUEL est confronté au
 * compte STRUCTUREL.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sigleDe } from '../../raw/_lib.mjs';
import { LECTEUR_DU_DISQUE, prouver } from '../../source/lieux.mjs';
import { estObjet } from '../../../src/lib/objet.mjs';
import { jsonIndente, remplacerAncre } from '../../source/reecriture-ancree.mjs';
import { estDeContenu, unitesDuTexte } from '../../../src/data/schemas/source/decoupe/unites.ts';
import { estErreur, fragmentBlocs, fragmentCellule, ouDeLAdresse, resoudreAdresse } from '../../../src/data/schemas/source/decoupe/chapitre.ts';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** Les nœuds imbriqués sous `noeud`, à toute profondeur, chacun sous sa clé et à sa source effective. */
function noeudsImbriques(noeud, cle, source) {
  return Object.entries(noeud ?? {}).flatMap(([nom, valeur]) =>
    (Array.isArray(valeur) ? valeur.map((v, rang) => [`${cle}.${nom}.${v?.id ?? v?.when?.rule ?? rang}`, v]) : [[`${cle}.${nom}`, valeur]])
      .filter(([, v]) => estObjet(v))
      .flatMap(([sous, v]) => {
        const effectif = { ...v, source: v.source ?? source };
        return [[sous, effectif], ...noeudsImbriques(v, sous, effectif.source)];
      }));
}

/** Une entrée et les nœuds imbriqués que la table vise, chacun sous sa clé. */
const noeudsVises = (entree, id, adresses) =>
  [[id, entree], ...noeudsImbriques(entree, id, entree?.source).filter(([cle]) => Object.hasOwn(adresses, cle))];

/**
 * Migre le TEXTE d'un document (tableau d'entrées, ou entrée unique) par la table `adresses` ; sur panne, le texte
 * rendu est l'entrée intacte.
 * @param {string} brut
 * @param {Readonly<Record<string, { ch: string, sec: string, secOcc: number, b0: number, b1: number, ajoute?: object[] }>>} adresses
 * @param {string} fichier chemin du document, pour les messages
 * @param {import('../../source/lieux.mjs').LecteurDeLivres} [lecteur] le lecteur du Source des preuves (`prouver`) : le disque par défaut
 * @param {(entree: object, cible: object, lecteur: import('../../source/lieux.mjs').LecteurDeLivres) => { ref?: object, erreur?: string }} [preuveDe] la preuve d'une cible : `prouver` par défaut
 * @returns {{ texte: string, gestes: { id: string, adresse: string }[], restantes: string[], echecs: string[] }}
 */
export function migrerParAdressesFigees(brut, adresses, fichier, lecteur = LECTEUR_DU_DISQUE, preuveDe = prouver) {
  /** @type {string[]} */
  const echecs = [];
  /** @type {string[]} */
  const restantes = [];
  /** @type {{ id: string, desc: string, ref: object }[]} */
  const gestes = [];

  const noeuds = [JSON.parse(brut)].flat().flatMap((entree, i) => noeudsVises(entree, typeof entree?.id === 'string' ? entree.id : `[${i}]`, adresses));
  for (const [id, entree] of noeuds) {
    const ou = `${fichier} ${id}`;
    const aDesc = typeof entree?.desc === 'string' && entree.desc.length > 0;
    if (!aDesc) continue;
    if (entree?.descRef !== undefined) {
      echecs.push(`${ou} : \`desc\` ET \`descRef\` — un texte, un porteur`);
      continue;
    }
    const cible = Object.hasOwn(adresses, id) ? adresses[id] : undefined;
    if (!cible) {
      restantes.push(`${ou} : hors table`);
      continue;
    }
    const livre = entree?.source?.book;
    if (typeof livre !== 'string' || !sigleDe(livre)) {
      echecs.push(`${ou} : ${livre ? `livre sans extraction FR (${livre})` : 'sans `source.book`'}`);
      continue;
    }
    const preuve = preuveDe({ ...entree, id }, cible, lecteur);
    if (preuve.erreur) {
      echecs.push(`${fichier} ${preuve.erreur}`);
      continue;
    }
    gestes.push({ id, desc: entree.desc, ref: preuve.ref });
  }

  let texte = brut;
  let remplacements = 0;
  if (echecs.length === 0) {
    for (const [geste, ...memes] of Map.groupBy(gestes, ({ desc, ref }) => JSON.stringify([desc, ref])).values()) {
      const fois = 1 + memes.length;
      const pose = remplacerAncre(texte, `"desc": ${JSON.stringify(geste.desc)}`, ({ indentation }) => `"descRef": ${jsonIndente(geste.ref, indentation)}`, fois);
      if (pose.erreur) {
        echecs.push(`${fichier} ${geste.id} : ${pose.erreur}`);
        continue;
      }
      texte = pose.texte;
      remplacements += fois;
    }
  }
  if (echecs.length === 0 && remplacements !== gestes.length) {
    echecs.push(`compte TEXTUEL (${remplacements}) ≠ compte STRUCTUREL (${gestes.length})`);
  }
  return {
    texte: echecs.length === 0 ? texte : brut,
    gestes: gestes.map(({ id, ref }) => ({ id, adresse: ouDeLAdresse(ref) })),
    restantes,
    echecs,
  };
}

/** Ce qu'un texte donne à lire : ses unités de contenu, sans puce, tiret d'attribution ni marque de citation, ligature
 *  œ défaite, blancs retirés autour de la ponctuation. */
const lecture = (md) => unitesDuTexte(md.replace(/^\s*>/gmu, '').replace(/^\s*(?:\\?[-–—]|\*)\s|•/gmu, '')).filter(estDeContenu)
  .map((u) => u.norm).join(' ').replace(/œ/gu, 'oe').replace(/Œ/gu, 'Oe').replace(/\s*([^\p{L}\p{N}\s])\s*/gu, '$1');

/** PROUVE que le rendu ENTIER d'une cible (un passage, une case de table, ou les `parts` d'un montage) se lit comme
 *  la desc (`lecture`), sans perte ni ajout : `{ ref }`, ou `{ erreur }` nominative. `mots` nomme les coquilles de la
 *  desc que le livre n'a pas et les passages du livre que la desc omettait, en couples `[ancien, nouveau]`, chaque
 *  ancien présent une seule fois. */
function prouverLaLecture(entree, cible, lecteur) {
  const book = entree.source.book;
  const { ch, mots = [], parts = [cible] } = cible;
  const chapitre = lecteur.lire(book, ch);
  if (!chapitre) return { erreur: `${entree.id} → ${book} ch.${ch} : chapitre introuvable` };
  const ref = { book, ch, parts: parts.map((choix) => (choix.row === undefined ? fragmentBlocs(chapitre, choix) : fragmentCellule(chapitre, choix))) };
  const ou = `${entree.id} → ${ouDeLAdresse(ref)}`;
  const rendu = resoudreAdresse(chapitre, ref);
  if (estErreur(rendu)) return { erreur: `${ou} : ne résout pas — ${rendu.error} : ${rendu.detail}` };
  let desc = entree.desc;
  for (const [ancien, nouveau] of mots) {
    const morceaux = desc.split(ancien);
    if (morceaux.length !== 2) return { erreur: `${ou} : « ${ancien} » présent ${morceaux.length - 1} fois dans la desc, 1 attendue` };
    desc = morceaux.join(nouveau);
  }
  if (lecture(rendu.md) !== lecture(desc)) return { erreur: `${ou} : le rendu ne se lit pas comme la desc` };
  return { ref };
}

/**
 * JOUE une migration dont chaque cible rend la desc entière (`prouverLaLecture`) : `tables` porte, par document, ses
 * cibles `id → cible`. Chaque entrée d'une racine liste se migre seule (`migrerParAdressesFigees`), l'ancre d'une prose
 * que deux entrées portent restant unique dans la sienne ; une racine objet est une seule entrée. Une preuve qui
 * échoue : aucun document n'est écrit, sortie 1 nominative. Un document parti dans un autre n'a plus de cible.
 * @param {...Readonly<Record<string, Readonly<Record<string, object>>>>} tables
 */
export function jouerParLecture(...tables) {
  const bilans = [...new Set(tables.flatMap(Object.keys))].filter((fichier) => existsSync(path.join(ROOT, fichier))).map((fichier) => {
    const cibles = Object.assign({}, ...tables.map((table) => table[fichier]));
    const chemin = path.join(ROOT, fichier);
    const brut = readFileSync(chemin, 'utf8');
    const gestes = [];
    const echecs = [];
    const migrer = (entree) => {
      const bilan = migrerParAdressesFigees(entree, cibles, fichier, LECTEUR_DU_DISQUE, prouverLaLecture);
      gestes.push(...bilan.gestes);
      echecs.push(...bilan.echecs);
      return bilan.texte;
    };
    const texte = brut.startsWith('[') ? brut.replace(/^ {2}\{\n[^]*?\n {2}\}/gmu, migrer) : migrer(brut);
    return { fichier, chemin, brut, texte, gestes, echecs };
  });
  const echecs = bilans.flatMap((b) => b.echecs);
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  for (const b of bilans) {
    if (b.texte !== b.brut) writeFileSync(b.chemin, b.texte, 'utf8');
    console.log(`${b.fichier} — ${b.gestes.length} adressée(s)`);
    for (const g of b.gestes) console.log(`  ${g.id.padEnd(40)} ${g.adresse}`);
  }
}
