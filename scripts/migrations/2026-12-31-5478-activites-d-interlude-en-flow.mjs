/**
 * #5478 — les Activités d'interlude se jouent par leur enchaînement (`flow`) : `resolver`, `issues`, `tests`, `difficulty`,
 * `classGate`, `endeavours` et les champs de leurs résolveurs les quittent ; « Semer la dissension » devient UNE entrée par
 * cœur, ses deux Tests enchaînés, et les tables qui la citent la nomment une fois.
 *
 * ENTRÉES : `src/data/activities.json`, `src/data/tables.json` (les SEULS écrits). IDEMPOTENT ; FAIL-FAST avant toute écriture.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { fragmentBlocs } from '../../src/data/schemas/source/decoupe.ts';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';

const chemin = (nom) => fileURLToPath(new URL(`../../src/data/${nom}`, import.meta.url));
const lire = (nom) => {
  const texte = fs.readFileSync(chemin(nom), 'utf8');
  const doc = JSON.parse(texte);
  if (serializeDataset(doc) !== texte) throw new Error(`${nom} : formatage non canonique`);
  return { nom, texte, doc };
};

/** L'adresse des blocs d'une section du livre, lue au moment où une entrée la reçoit. */
const blocs = (book, ch, choix) => fragmentBlocs(LECTEUR_DU_DISQUE.lire(book, ch), { secOcc: 1, ...choix });

const RETIRES = ['resolver', 'issues', 'tests', 'difficulty', 'classGate', 'endeavours', 'compteCommeRevenus', 'statut', 'recettes', 'difficulteDeConstruction',
  'materiauxDeConstruction', 'commandeDeConstruction', 'voiesParGroupe', 'evasion'];

const effet = (type, champs = {}) => ({ kind: 'effet', effet: { type, ...champs } });
const ops = (...liste) => effet('ops', { on: 'heros', ops: liste });
const suite = (...etapes) => ({ kind: 'sequence', etapes });
const seuil = (op, value) => ({ kind: 'slThreshold', op, value });
const si = (condition, alors, sinon) => ({ kind: 'si', condition, alors, ...(sinon ? { sinon } : {}) });
const jet = (test, reussite, echec = RIEN) => ({ kind: 'test', test, reussite, echec });
const RIEN = suite();
const testDe = ([premier, ...autres]) => ({ ...premier, ...(autres.length ? { ou: autres } : {}) });
/** Le Test, un cran plus dur hors des Classes `classes`. */
const horsClasse = (test, classes, depuis) => ({ ...test, difficultyBy: [{ when: { kind: 'not', of: { kind: 'classeDeCarriere', classes, ...(depuis ? { depuis } : {}) } }, crans: -1 }] });
const journal = (a) => (desc) => effet('journal', { desc, adapteDe: { book: a.source.book, page: a.source.page } });

const NOTE_DE_L_ECHEC = (a, on, palier) => {
  const bande = a.issues.find((b) => b.on === on && (palier === undefined || b.palier === palier));
  if (!bande?.note) throw new Error(`${a.id} : note « ${on} ${palier ?? ''} » absente`);
  return bande.note;
};

/** La moitié de la solde à l'échec, rien à l'Échec Stupéfiant au cœur 4e. LDB 08 l.110 ; CRB 048 l.143-155 */
const issuesDesRevenus = (champs, stupefiantSansSolde) => [
  effet('revenus', { pct: 100, ...champs }),
  stupefiantSansSolde
    ? si(seuil('<=', 'stupefiant'), effet('revenus', { pct: 0, ...champs }), effet('revenus', { pct: 50, ...champs }))
    : effet('revenus', { pct: 50, ...champs }),
];
const GAIN = { aComposer: 'gain', difficulty: 'accessible' };
const parCoeur = (test, champs) => ({
  flow: jet(test, ...issuesDesRevenus(champs, true)),
  variants: [{ when: { coeur: '5e' }, flow: jet(test, ...issuesDesRevenus(champs, false)) }],
});

const jeton = (contexte, illimite) => ({ op: 'grantReverseToken', characteristic: 'sociabilite', contexte, ...(illimite ? { illimite: true } : {}) });
const standing = (amount) => ops({ op: 'statusMod', amount, pourLaProchaineAventure: 'pendant' });
const PRIX_DE_LA_REPUTATION = { montant: { revenuMax: true }, payeur: 'heros' };

const invention = (a) => ({
  flow: jet(testDe(a.tests), effet('planifierLInvention', {
    recettes: a.recettes,
    difficulteDeConstruction: a.difficulteDeConstruction, materiaux: a.materiauxDeConstruction, commande: a.commandeDeConstruction,
  })),
});
const dressage = (a) => ({ flow: jet({ aComposer: 'dressage', difficulty: a.tests[0].difficulty }, effet('dresserLaBete', { voiesParGroupe: a.voiesParGroupe })) });
const reparation = (a) => ({ flow: jet({ aComposer: 'reparation', difficulty: a.difficulty }, effet('reparerLArmure')) });
const seul = (type, champs) => () => ({ flow: effet(type, champs) });

const DEUX = { activites: 2 };
const AGITATEURS = ['agitateur', 'agitateur-5e'];
const dissension = (ragot, charme, carrieres, stupefiantSansSolde) => {
  const [gagne, echec] = issuesDesRevenus({ carrieres }, stupefiantSansSolde);
  return jet(ragot, jet(charme, suite(
    ops(...['foule-acquise', 'oreille-d-une-foule'].map((id) => ({ op: 'effetDurable', effet: id, aDesigner: true, pourLaProchaineAventure: 'pendant' }))),
    gagne,
  ), echec), echec);
};

/** Ce que chaque entrée devient, depuis l'entrée d'avant. */
const FLOWS = {
  revenus: () => ({ flow: jet(GAIN, ...issuesDesRevenus({}, true)) }),
  'revenus-5e': () => ({ flow: jet(GAIN, ...issuesDesRevenus({}, false)) }),
  learn: (a) => ({ flow: jet({ aComposer: 'talent', difficulty: a.difficulty }, effet('apprendreLeTalent'), effet('apprendreLeTalent', { enVain: true })) }),
  'learn-5e': seul('apprendreLeTalent'),
  entrainement: seul('sEntrainer'),
  'entrainement-5e': seul('sEntrainer'),
  identify: (a) => ({
    flow: jet(testDe(a.tests),
      si(seuil('>=', 'impressionnant'), effet('identifierLObjet', { apprend: 'tout' }),
        si(seuil('>=', 'normal'), effet('identifierLObjet', { apprend: 'visible' }), effet('identifierLObjet', { apprend: 'uneCachee' }))),
      suite(effet('subirLEnergieEtudiee'), effet('identifierLObjet', { apprend: 'evident' }),
        si(seuil('<=', 'stupefiant'), effet('seMeprendre', { soupcons: 2 }),
          si(seuil('<=', 'impressionnant'), effet('seMeprendre', { soupcons: 1 }),
            si(seuil('<=', -2), effet('seMeprendre', { soupcons: 0 })))))),
  }),
  penitence: (a) => ({
    flow: jet(testDe(a.tests),
      suite(si(seuil('>=', 'impressionnant'), ops({ op: 'sinMod', amount: -2 }), ops({ op: 'sinMod', amount: -1 })), ops({ op: 'penitenceAchevee' })),
      si({ kind: 'not', of: { kind: 'maladresse' } }, ops({ op: 'condition', id: { id: 'extenue' }, pourLaProchaineAventure: 'pendant' }))),
  }),
  'entrainement-arme-inhabituelle': (a) => ({
    flow: jet({ aComposer: 'arme', difficulty: a.tests[0].difficulty }, effet('maitriserLArme'), journal(a)(NOTE_DE_L_ECHEC(a, 'echec'))),
  }),
  'tester-objets-magiques': (a) => ({
    descRef: { ...a.descRef, parts: [blocs('altdorf-couronne-de-l-empire', '93', { sec: 'tester-des-objets-magiques', b0: 0, finSec: 'resultats-du-test-de-recherche', finSecOcc: 1, b1: 0 })] },
    flow: jet(testDe(a.tests),
      si(seuil('>=', 'impressionnant'), effet('identifierLObjet', { apprend: 'tout' }), effet('identifierLObjet', { apprend: 'activation' })),
      suite(effet('subirLEnergieEtudiee'),
        si(seuil('<=', 'impressionnant'),
          suite(journal(a)(NOTE_DE_L_ECHEC(a, 'echec', 'impressionnant')), ops({ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' })),
          journal(a)(NOTE_DE_L_ECHEC(a, 'echec', 'normal'))))),
  }),
  mecenat: (a) => {
    const [classique, modere, moralisatrice, ennuyeuse, mauvaise, desastre] = a.issues.map((b) => journal(a)(b.note));
    const rendu = (pct, note, ...gain) => suite(note, effet('rendreLeMecenat', { pct }), ...(gain.length ? [ops(...gain)] : []));
    return {
      flow: jet(testDe(a.tests),
        si(seuil('>=', 6), rendu(120, classique, jeton('amateurDeTheatre', true)),
          si(seuil('>=', 3), rendu(100, modere, jeton('amateurDArt')), rendu(50, moralisatrice, jeton('amateurDArt')))),
        suite(si(seuil('<=', -6), desastre, si(seuil('<=', -3), mauvaise, ennuyeuse)), effet('rendreLeMecenat', { pct: 0 }))),
    };
  },
  'recherche-universitaire': (a) => ({ flow: jet(testDe(a.tests), effet('memoriserLeSort', { remiseParDR: 100 }), effet('subirLEnergieEtudiee')) }),
  dressage,
  'dressage-5e': dressage,
  'entrainement-au-combat': (a) => ({ flow: jet(horsClasse(testDe(a.tests), a.classGate.classes), ops({ op: 'grantReverseToken', competenceDuTest: true })) }),
  'avancement-de-carriere-5e': seul('changerDeCarriere', { porte: 'niveau' }),
  'changement-de-carriere-5e': seul('changerDeCarriere', { porte: 'carriere' }),
  'passer-commande': seul('passerCommande'),
  'passer-commande-5e': seul('passerCommande'),
  invention,
  'invention-5e': invention,
  'faites-moi-une-faveur': seul('acquitterLaFaveur'),
  'faites-moi-une-faveur-5e': seul('acquitterLaFaveur'),
  'recherche-de-savoir': (a) => ({
    flow: jet(horsClasse({ aComposer: 'savoirs', difficulty: a.tests[0].difficulty }, a.classGate.classes),
      journal(a)(NOTE_DE_L_ECHEC(a, 'reussite')), si(seuil('<=', 'impressionnant'), journal(a)(NOTE_DE_L_ECHEC(a, 'echec', 'impressionnant')))),
  }),
  reputation: (a) => ({
    flow: jet(horsClasse({ aComposer: 'gain', difficulty: a.difficulty }, a.classGate.classes),
      si(seuil('>=', 'stupefiant'), standing(2), standing(1)), si(seuil('<=', 'stupefiant'), standing(-1))),
    price: PRIX_DE_LA_REPUTATION,
  }),
  'reputation-5e': () => ({ flow: standing(1), price: PRIX_DE_LA_REPUTATION }),
  punchausen: (a) => ({
    flow: jet(horsClasse(testDe(a.tests), a.classGate.classes, 'toujours'),
      ops({ op: 'grantReverseToken', competenceDuTest: true }, { op: 'money', montant: { brass: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 12 } } } })),
  }),
  'accomplir-un-rituel': seul('accomplirLeRituel'),
  evasion: (a) => ({ flow: effet('sEvader', { voies: a.tests, ...a.evasion }) }),
  'payer-l-amende': () => ({ flow: effet('payerLAmende'), temps: { activites: 0 } }),
  'divertir-les-colons': (a) => parCoeur(testDe(a.tests), { statut: a.statut, horsDuRang: true }),
  'reparer-une-armure': reparation,
  'defendre-la-forteresse': (a) => parCoeur(testDe(a.tests), { statut: a.statut }),
  'suivre-l-ost': (a) => ({
    flow: jet(testDe(a.tests),
      suite(effet('revenus', { pct: 150 }), ops({ op: 'faveurAcquise', niveau: 'majeure' })),
      suite(effet('revenus', { pct: 150 }), ops({ op: 'faveurAcquise', niveau: 'majeure', sens: 'due' }))),
  }),
  'deblayer-l-eboulement': (a) => ({ flow: jet(testDe(a.tests), RIEN) }),
};

const activites = lire('activities.json');
const tables = lire('tables.json');

/** La dissension : ses deux entrées par cœur, repérage puis émeute, en une. LDB 23 l.234-246 ; CRB 048 l.129-137 */
const DISSENSION = [
  { de: 'semer-dissension-reperage', emeute: 'semer-dissension-emeute', id: 'semer-dissension', adresse: () => ({ book: 'livre-de-base', ch: '23', parts: [blocs('livre-de-base', '23', { sec: 'semer-la-dissension', b0: 1, b1: 5 })] }),
    maison: 'Difficulté du Test de Charme « déterminée par la façon dont la cible peut être mal vue » (LDB 23 l.240) : le livre ne donne que deux exemples (Facile, Difficile) ; Intermédiaire est la valeur maison.' },
  { de: 'semer-dissension-5e', emeute: 'semer-dissension-emeute-5e', id: 'semer-dissension-5e',
    maison: 'Difficulté du Test de Charme « determined by how unpopular the target is » (CRB 048 l.133) : le livre ne donne que deux exemples (Easy, Hard) ; Intermédiaire (Challenging) est la valeur maison.' },
];
const ENJEU_DE_LA_DISSENSION = [
  { genre: 'reussite', titre: 'Réussite des deux Tests', effet: 'la foule pourra être retournée contre la cible à la prochaine aventure.' },
  { genre: 'echec', titre: 'Échec de l’un des deux', effet: 'la dissension échoue.' },
];

const migrees = [];
let liste = activites.doc;
for (const { de, emeute, id, adresse, maison } of DISSENSION) {
  const seconde = liste.find((a) => a.id === emeute);
  if (!seconde) continue;
  const premiere = liste.find((a) => a.id === de);
  if (!premiere) throw new Error(`${de} : absente, ${emeute} présente`);
  const gate = (test) => (premiere.classGate ? horsClasse(test, premiere.classGate.classes) : test);
  const flow = dissension(gate(testDe(premiere.tests)), gate(testDe(seconde.tests)), AGITATEURS, id === 'semer-dissension');
  const { resolver: _r, tests: _t, classGate: _c, endeavours: _e, compteCommeRevenus: _k, ...reste } = premiere;
  const unie = { ...reste, id, label: 'Semer la dissension', ...(adresse ? { descRef: adresse() } : {}), flow, temps: DEUX, designe: seconde.designe, stake: ENJEU_DE_LA_DISSENSION, stakeForm: 'descripteur', maison };
  liste = liste.filter((a) => a.id !== emeute).map((a) => (a.id === de ? unie : a));
  migrees.push(id);
}
liste = liste.map((a) => {
  const faire = FLOWS[a.id];
  if (!faire || a.flow) return a;
  const { flow, temps = { activites: 1 }, price, variants, descRef } = faire(a);
  const reste = Object.fromEntries(Object.entries(a).filter(([k]) => !RETIRES.includes(k)));
  migrees.push(a.id);
  return { ...reste, flow, temps, ...(price ? { price } : {}), ...(variants ? { variants } : {}), ...(descRef ? { descRef } : {}) };
});
const muettes = liste.filter((a) => a.contexts.includes('interlude') && !a.flow && !a.ouvrage).map((a) => a.id);
if (muettes.length) throw new Error(`Activités d’interlude sans enchaînement : ${muettes.join(', ')}`);

const RENOMMEES = { 'semer-dissension-reperage': 'semer-dissension', 'semer-dissension-emeute': 'semer-dissension', 'semer-dissension-emeute-5e': 'semer-dissension-5e' };
let citations = 0;
const citer = (v) => {
  if (Array.isArray(v)) {
    const avant = v.map((x) => JSON.stringify(x));
    const neufs = v.map(citer);
    const apres = neufs.map((x) => JSON.stringify(x));
    return neufs.filter((_, i) => apres[i] === avant[i] || !apres.some((y, j) => y === apres[i] && (j < i || (j !== i && y === avant[j]))));
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, citer(x)]));
  if (typeof v === 'string' && Object.hasOwn(RENOMMEES, v)) { citations++; return RENOMMEES[v]; }
  return v;
};
const tablesNeuves = citer(tables.doc);

for (const [{ nom, texte }, doc] of [[activites, liste], [tables, tablesNeuves]]) {
  const neuf = serializeDataset(doc);
  if (neuf !== texte) fs.writeFileSync(chemin(nom), neuf);
}
console.log(migrees.length || citations ? `${migrees.length} Activité(s) en enchaînement, ${citations} citation(s) renommée(s)` : 'RIEN À FAIRE — aucune Activité d’interlude à résolveur.');
