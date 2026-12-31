/**
 * #5483 — les Activités que joue une boucle (voyage, convoi, mer, bataille, site, ouvrage) disent leur Test et ce que donne chaque issue
 * en UN Flow, `resolution` : `test`, `combined`, `freeSkill`, `difficulty`, `reussite`, `failExtenue`, `stageOutcome`, `issues`, `resolver` et
 * `prixParMarin` les quittent, leurs variantes comprises.
 *
 * ENTRÉES : `src/data/activities.json` et les Activités du livre de Malepierre (`projets/malepierre/composition.json`), les SEULS
 * écrits. IDEMPOTENT ; FAIL-FAST avant toute écriture.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const lire = (rel, ecrire) => {
  const chemin = fileURLToPath(new URL(`../../${rel}`, import.meta.url));
  const texte = fs.readFileSync(chemin, 'utf8');
  const doc = JSON.parse(texte);
  if (ecrire(doc) !== texte) throw new Error(`${rel} : formatage non canonique`);
  return { chemin, texte, doc, ecrire };
};
const commun = lire('src/data/activities.json', serializeDataset);
const malepierre = lire('projets/malepierre/composition.json', (doc) => `${JSON.stringify(doc, null, 1)}\n`);

const RETIRES = ['test', 'combined', 'freeSkill', 'difficulty', 'reussite', 'failExtenue', 'stageOutcome', 'issues', 'resolver', 'prixParMarin'];
const PALIERS = ['minime', 'normal', 'impressionnant', 'stupefiant'];
const RIEN = { kind: 'sequence', etapes: [] };

const effet = (type, champs = {}) => ({ kind: 'effet', effet: { type, ...champs } });
const surLeHeros = (ops) => effet('ops', { on: 'heros', ops });
const estVide = (f) => !f || (f.kind === 'sequence' && !f.etapes.length);
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const etapesDe = (f) => (estVide(f) ? [] : f.kind === 'sequence' ? f.etapes : [f]);
const suite = (...flows) => {
  const etapes = flows.flatMap(etapesDe);
  return etapes.length === 1 ? etapes[0] : { kind: 'sequence', etapes };
};
const seuil = (op, value) => ({ kind: 'slThreshold', op, value });
const non = (of) => ({ kind: 'not', of });
/** `si condition alors … sinon …`, sans branche vide. */
const si = (condition, alors, sinon) => (estVide(alors) ? (estVide(sinon) ? RIEN : { kind: 'si', condition: non(condition), alors: sinon })
  : { kind: 'si', condition, alors, ...(estVide(sinon) ? {} : { sinon }) });
/** `special` sous `condition`, `courant` sinon ; ce que `special` reprend de `courant` se joue une fois, avant lui. */
const plutot = (condition, special, courant) => {
  const [a, b] = [etapesDe(courant), etapesDe(special)];
  return a.length && a.every((e, i) => egal(e, b[i])) ? suite(courant, si(condition, suite(...b.slice(a.length)))) : si(condition, special, courant);
};

/** Le contenu de chaque palier de `parPalier` (du minime au stupéfiant), en `si` qui descendent du plus haut. */
const auxPaliers = (on, parPalier) => {
  let flow = parPalier[0];
  for (let i = 1; i < PALIERS.length; i++) if (!egal(parPalier[i], parPalier[i - 1])) flow = si(seuil(on === 'echec' ? '<=' : '>=', PALIERS[i]), parPalier[i], flow);
  return flow;
};

const MER = {
  opportunityTrade: () => effet('commerceDOpportunite'),
  seaChart: () => effet('cartographierLaMer'),
  crewTraining: (a) => effet('entrainerLEquipage', { prixParMarin: a.prixParMarin, difficulty: a.difficulty }),
  shipMaintenance: () => effet('entretenirLeNavire'),
};

/** Ce que joue une bande : ses ops sur qui tient l'Activité, sa conséquence, ce qu'elle pèse sur la bataille et les Scènes qu'elle enchaîne. */
const contenu = (b) => {
  const joue = suite(
    b.ops?.length ? surLeHeros(b.ops) : RIEN,
    b.consequence,
    ...(b.battle ?? []).map((o) => effet('peserSurLaBataille', o)),
    b.chains?.length ? effet('enchainerLesScenes', { scenes: b.chains }) : RIEN,
  );
  return b.when ? si({ kind: 'faitDeBataille', fait: b.when }, joue) : joue;
};

/** Les bandes de l'issue `on` hors critique et Maladresse : celles d'un palier ensemble, puis les autres sous leurs bornes. */
const desBandes = (bandes, on) => {
  const a = bandes.filter((b) => b.on === on || b.on === undefined);
  const paliers = a.filter((b) => b.palier && !b.stageOutcome);
  const autres = a.filter((b) => !b.palier);
  const bornees = autres.filter((b) => b.drMin !== undefined || b.drMax !== undefined);
  const [haute, basse] = bornees;
  const complementaires = bornees.length === 2 && haute.drMax === undefined && basse.drMin === undefined && basse.drMax === haute.drMin - 1;
  if (bornees.length > 1 && !complementaires) throw new Error(`bandes de DR à dire à la main : ${JSON.stringify(bornees)}`);
  return suite(
    auxPaliers(on, PALIERS.map((p) => suite(...paliers.filter((b) => b.palier === p).map(contenu)))),
    ...autres.filter((b) => !bornees.includes(b)).map((b) => (b.jet === undefined ? contenu(b) : si({ kind: 'deDuTest', value: b.jet }, contenu(b)))),
    ...(complementaires ? [plutot(seuil('<=', basse.drMax), contenu(basse), contenu(haute))]
      : bornees.map((b) => si(b.drMin !== undefined ? seuil('>=', b.drMin) : seuil('<=', b.drMax), contenu(b)))),
  );
};

/** L'issue d'Étape de l'issue `on` : celle de l'Activité, ou celle qu'une bande lui substitue à son palier. */
const alEtape = (a, on) => {
  const donner = (issue) => (issue ? effet('compterALEtape', { issue }) : RIEN);
  const propres = (a.issues ?? []).filter((b) => b.stageOutcome);
  if (propres.some((b) => !b.palier || !b.on)) throw new Error(`${a.id} : issue d’Étape hors d’un palier`);
  return auxPaliers(on, PALIERS.map((p) => donner(propres.find((b) => b.on === on && b.palier === p)?.stageOutcome ?? a.stageOutcome)));
};

const branche = (a, on) => {
  const bandes = a.issues ?? [];
  const a2 = desBandes(bandes, on);
  const [critique, maladresse] = ['critique', 'maladresse'].map((cle) => suite(...bandes.filter((b) => b.on === cle).map(contenu)));
  return suite(
    alEtape(a, on),
    on === 'reussite' && a.resolver ? MER[a.resolver](a) : RIEN,
    on === 'reussite' && a.reussite?.length ? { ...surLeHeros(a.reussite), effet: { type: 'ops', on: a.repare ? 'navire' : 'heros', ops: a.reussite } } : RIEN,
    on === 'reussite' ? suite(a2, estVide(critique) ? RIEN : si({ kind: 'double' }, critique)) : estVide(maladresse) ? a2 : plutot({ kind: 'maladresse' }, maladresse, a2),
    on === 'echec' && a.failExtenue ? surLeHeros([{ op: 'condition', id: { id: 'extenue' }, value: 1 }]) : RIEN,
  );
};

/** Le produit fini d'un artefact, au total des deux Tests de ses créateurs. ADE II 21 l.102-115 */
const produitFini = (a) => {
  const [incassable, atout, , retard, , table, , defauts, reprise, perdu] = a.issues.map((b) => b.consequence);
  const { ops } = a.issues.at(-1);
  return si(seuil('>=', 6), incassable, si(seuil('>=', 4), atout, si(non(seuil('>=', 2)),
    si({ kind: 'any', of: [seuil('>=', 1), { kind: 'issueReussie' }] }, retard,
      si(seuil('>=', -1), table, si(seuil('>=', -3), defauts, si(seuil('>=', -5), reprise,
        suite(perdu, effet('surLesCreateurs', { ops })))))))));
};

/** Une Scène de combat n'a pas de Test : sa victoire et sa défaite en tiennent lieu. ADE II 29 l.30-36 */
const auCombat = (a) => {
  const sans = (on, fait) => branche({ ...a, issues: a.issues.map((b) => (b.when === fait ? { ...b, when: undefined } : b)) }, on);
  return si({ kind: 'faitDeBataille', fait: 'combatWon' }, sans('reussite', 'combatWon'), sans('echec', 'combatLost'));
};

const resoudre = (a) => {
  if (a.id === 'produit-fini') return produitFini(a);
  const test = a.freeSkill ? { libre: a.freeSkill, difficulty: a.difficulty } : a.test && { ...a.test, ...(a.combined ? { combine: a.combined } : {}) };
  if (test) return { kind: 'test', test, reussite: branche(a, 'reussite'), echec: branche(a, 'echec') };
  const seule = a.sceneKind === 'combat' ? auCombat(a) : branche(a, 'reussite');
  return estVide(seule) ? undefined : seule;
};

const aEcrire = (a) => RETIRES.some((cle) => cle in a);
let migrees = 0;
const migrer = (activites) => activites.map((a) => {
  if (a.flow || !(aEcrire(a) || a.variants?.some(aEcrire))) return a;
  migrees++;
  const place = (e, resolution) => {
    const champs = Object.entries(e);
    const ou = Math.max(0, champs.findIndex(([cle]) => RETIRES.includes(cle)));
    const garde = champs.map((c, i) => (i === ou && resolution ? ['resolution', resolution] : c)).filter(([cle]) => !RETIRES.includes(cle));
    return Object.fromEntries(garde);
  };
  const { variants, ...base } = place(a, resoudre(a));
  return { ...base, ...(variants ? { variants: variants.map((v) => (aEcrire(v) ? place(v, resoudre({ ...a, ...v })) : v)) } : {}) };
});

const { livre } = malepierre.doc;
for (const { chemin, texte, neuf } of [
  { ...commun, neuf: migrer(commun.doc) },
  { ...malepierre, neuf: { ...malepierre.doc, livre: { ...livre, 'activities.json': migrer(livre['activities.json']) } } },
].map((d) => ({ ...d, neuf: d.ecrire(d.neuf) }))) if (neuf !== texte) fs.writeFileSync(chemin, neuf);
console.log(migrees ? `${migrees} Activité(s) de boucle en Flow` : 'RIEN À FAIRE — aucune Activité de boucle hors de sa résolution.');
