/**
 * Migration #6196 — le nœud de Flow `choix` porte une liste d'options nommées par id (`options`) au lieu de deux
 * branches (`oui`, `non`).
 *
 * GESTE : `{ kind: 'choix', oui, non?, coutEnAvantage? | cout?, alternative?, prix? }` devient `{ kind: 'choix', options: [{ id,
 * label, cout?, prix?, flow? }] }`, le coût (`{ en, points }`, en Avantage quand l'entrée écrit `coutEnAvantage`) et le prix passant sur l'option qu'ils achètent. Une branche absente ou
 * vide n'écrit pas de `flow`. Une décision sans nom propre devient les options `oui` et `non` ; une alternative écrite
 * en « sinon », chaînée ou non, devient une seule liste, nommée par `NOMMES`.
 *
 * ENTRÉES : les jeux de données `src/data/*.json`, `src/scenes/fixtures/paquet-de-test.json` et les projets livrés
 * (`cheminsDesProjetsLivres`).
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage, une chaîne de choix sans entrée à `NOMMES`,
 * ou une entrée dont le compte d'options diffère de ses branches : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : un nœud à `options` est laissé intact ; rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { cheminsDesProjetsLivres } from '../guards/lib/projetsLivres.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const canoniqueDeScene = (doc) => `${JSON.stringify(doc, null, 1)}\n`;
const documents = [
  ...readdirSync(join(ROOT, 'src/data')).filter((f) => f.endsWith('.json')).map((f) => ({ rel: `src/data/${f}`, canonique: serializeDataset })),
  ...['src/scenes/fixtures/paquet-de-test.json', ...cheminsDesProjetsLivres(ROOT)].map((rel) => ({ rel, canonique: canoniqueDeScene })),
];

const PROMESSE = { invite: 'Comment répondre de la Faveur due ?', reste: [['promettre', 'Promettre de l’acquitter pendant la prochaine aventure'], ['refuser', 'Refuser, au prix d’un point de Standing']] };
const acquitter = (n) => ({ invite: PROMESSE.invite, options: [['acquitter', `L’acquitter (${n})`], ...PROMESSE.reste] });
const niveaux = (n) => (n === 1 ? 'un niveau' : `${n} niveaux`);
const garder = (n) => [`Garder ${niveaux(n)} de Seigneur de guerre et ${n === 1 ? 'tous les DR' : 'le reste'} en Rounds (sinon : un niveau de plus)`, {
  invite: 'Comment partager vos DR ?', options: [['garder', `Garder ${niveaux(n)} de Seigneur de guerre et ${n === 1 ? 'tous les DR' : 'le reste'} en Rounds`], ['monter', 'Prendre un niveau de plus']],
}];

/** Les alternatives nommées : l'invite de tête d'avant → l'invite et les options d'après, dans l'ordre des branches. */
const NOMMES = {
  'Accomplir le Rituel au lever du soleil, vers le Clair (sinon : au coucher, vers le Sombre)': {
    invite: 'Quand accomplir le Rituel ?', options: [['lever', 'Au lever du soleil, vers le Clair'], ['coucher', 'Au coucher du soleil, vers le Sombre']],
  },
  ...Object.fromEntries([1, 2, 3, 4, 5].map(garder)),
  'Augmenter votre Force Mentale de +10 (sinon : Capacité de Combat, Capacité de Tir, Force, Endurance, Initiative, Agilité, Dextérité, Intelligence ou Sociabilité)': {
    invite: 'Quelle Caractéristique augmenter de +10 ?',
    options: [['force-mentale', 'Force Mentale'], ['capacite-de-combat', 'Capacité de Combat'], ['capacite-de-tir', 'Capacité de Tir'], ['force', 'Force'], ['endurance', 'Endurance'],
      ['initiative', 'Initiative'], ['agilite', 'Agilité'], ['dexterite', 'Dextérité'], ['intelligence', 'Intelligence'], ['sociabilite', 'Sociabilité']],
  },
  "Tête : la cible gagne 1 État Sonné, et doit réussir un Test Accessible (+20) de Résistance ou subir un État Inconscient qui dure le temps de la durée du Sort (sinon : Corps, Bras ou Jambe)": {
    invite: 'Quelle Localisation poignarder ?',
    options: [
      ['tete', 'Tête : la cible gagne 1 État Sonné, et doit réussir un Test Accessible (+20) de Résistance ou subir un État Inconscient qui dure le temps de la durée du Sort'],
      ['corps', "Corps : la cible souffre d'agonie, subit +1 État Exténué, et doit réussir un Test Difficile (-20) de Résistance ou subir l'État À Terre"],
      ['bras', "Bras : le bras devient inutilisable, comme s'il avait été amputé (voir page 180). Si la cible tenait quelque chose à la main, elle le lâche automatiquement"],
      ['jambe', 'Jambe : la jambe devient inutilisable, comme si elle avait été amputée (voir page 180)'],
    ],
  },
  'Une nuée de rats géants (sinon : araignées géantes ou serpents)': {
    invite: 'Quelle nuée invoquer ?', options: [['rat-geant', 'Rats géants'], ['araignee-geante', 'Araignées géantes'], ['serpent', 'Serpents']],
  },
  'Guérir (Bonus de Sociabilité) Blessures (sinon : traiter 1 maladie contractée naturellement)': {
    invite: 'Quel soin apporter ?', options: [['blessures', 'Guérir (Bonus de Sociabilité) Blessures'], ['maladie', 'Traiter 1 maladie contractée naturellement']],
  },
  'Purger un poison (sinon : une maladie)': { invite: 'Que purger ?', options: [['poison', 'Un poison'], ['maladie', 'Une maladie']] },
  "Chaque +1 DR : ajouter un État Empêtré à la cible (sinon, la faire léviter de 2 mètres de plus, jusqu'à 10 mètres)": {
    invite: 'Que faire de chaque +1 DR ?', options: [['empetre', 'Ajouter un État Empêtré à la cible'], ['lever', "Faire léviter la cible de 2 mètres de plus, jusqu'à 10 mètres"]],
  },
  "Lancé sur vous : recevoir plutôt +2 DR à vos Tests de Charme, sous réserve de ne dire que la vérité (sinon : +2 DR aux Tests pour résister au Charme et à l'Intimidation) ?": {
    invite: 'Lancé sur vous : quel bonus recevoir ?',
    options: [['charme', '+2 DR à vos Tests de Charme, sous réserve de ne dire que la vérité'], ['resistance', "+2 DR aux Tests pour résister au Charme et à l'Intimidation"]],
  },
  "En cas d'urgence : projeter l'acide sur un ennemi qui porte une armure en métal (sinon : graver la surface) ?": {
    invite: "Que faire de l'acide ?", options: [['projeter', "En cas d'urgence : le projeter sur un ennemi qui porte une armure en métal"], ['graver', 'Graver la surface']],
  },
  'Connaître le moment le plus opportun pour une action future (sinon : localiser un objet ou modifier un prochain lancer de dés)': {
    invite: 'Que demander à la prémonition ?',
    options: [['moment', 'Connaître le moment le plus opportun pour une action future'], ['objet', 'Localiser un objet perdu ou volé'], ['lancer', 'Modifier un prochain lancer de dés de + ou − 10']],
  },
  'Augmenter ou réduire le charme de la cible (Sociabilité de + ou − 10)': {
    invite: 'Comment changer la cible ?',
    options: [['charme', 'Augmenter son charme (+10 de Sociabilité)'], ['laideur', 'Réduire son charme (−10 de Sociabilité)'], ['mort', 'Elle semble être morte'], ['meconnaissable', 'Elle devient méconnaissable']],
  },
  "Aucun son ne s'échappe de la Zone d'Effet (sinon : aucun son n'entre dans la zone, ou aucun son n'y est produit)": {
    invite: "Quel silence imposer à la Zone d'Effet ?",
    options: [['sortie', "Aucun son ne s'en échappe"], ['entree', "Aucun son n'y entre"], ['interieur', "Aucun son n'est produit à l'intérieur"]],
  },
  'Contraindre les esprits : soumettre les esprits présents à vos ordres (sinon : arracher des fantômes au voile de la mort)': {
    invite: 'Quel usage faire du Sort ?', options: [['soumettre', 'Soumettre les esprits présents à vos ordres'], ['invoquer', 'Arracher des fantômes au voile de la mort']],
  },
  'Soumettre la cible à la Haine pendant (Bonus de Force Mentale) semaines ?': {
    invite: 'Quel sentiment inspirer à la cible ?',
    options: [['haine', 'La Haine, pendant (Bonus de Force Mentale) semaines'], ['animosite', "L'Animosité, pendant (Bonus de Force Mentale) jours"], ['prejuge', 'Le Préjugé, pendant (Bonus de Force Mentale) heures']],
  },
  "Amener la cible à l'Animosité pendant (Bonus de Force Mentale) jours, plutôt qu'au Préjugé ?": {
    invite: 'Quel sentiment inspirer à la cible ?',
    options: [['animosite', "L'Animosité, pendant (Bonus de Force Mentale) jours"], ['prejuge', 'Le Préjugé, pendant (Bonus de Force Mentale) heures']],
  },
  "Bête indomptée : soumettre un humain à la transformation répugnante (+4 DR) plutôt qu'un animal domestique ?": {
    invite: 'Bête indomptée : que devient la cible ?', options: [['humain', 'Un humain soumis à la transformation répugnante (+4 DR)'], ['animal', 'Un animal domestique féroce et entêté']],
  },
  'Vaporisation de musc : asperger une cible, ou marquer un territoire ?': {
    invite: 'Que faire du musc ?', options: [['asperger', 'Asperger une cible'], ['territoire', 'Marquer un territoire']],
  },
  'Bénédiction de Slaanesh : augmenter votre Intelligence de +10 (sinon votre Sociabilité)': {
    invite: 'Quelle Caractéristique augmenter de +10 ?', options: [['intelligence', 'Intelligence'], ['sociabilite', 'Sociabilité']],
  },
  'Engeance du Chaos : tirer la Corruption au Tableau de Corruption mentale (sinon physique)': {
    invite: 'À quel Tableau tirer la Corruption ?', options: [['mentale', 'Corruption mentale'], ['physique', 'Corruption physique']],
  },
  'Se relever d’un bond (Athlétisme)': {
    invite: 'Se relever d’un bond ?', options: [['athletisme', 'Par un Test d’Athlétisme'], ['acrobaties', 'Par un Test de Représentation (Acrobaties)'], ['non', 'Non']],
  },
  'Payer la rançon': { invite: 'Comment récupérer l’équipage enlevé ?', options: [['rancon', 'Payer la rançon'], ['discretion', 'Les libérer en douce'], ['non', 'Renoncer']] },
  'Verser le pot-de-vin': { invite: 'Comment passer le contrôle ?', options: [['potDeVin', 'Verser le pot-de-vin'], ['droits', 'Payer les droits de douane'], ['non', 'Laisser saisir la cargaison']] },
  'Payer les extorqueurs ?': { invite: 'Comment répondre aux extorqueurs ?', options: [['payer', 'Les payer'], ['notable', 'Laisser un notable de la colonie couvrir le paiement'], ['non', 'Refuser']] },
  'Ralentir le sang : chaque État Hémorragique retiré devient un État Exténué (sinon : le retirer seulement)': {
    invite: 'Que faire de chaque État Hémorragique ?', options: [['ralentir', 'Ralentir le sang : il devient un État Exténué'], ['retirer', 'Le retirer seulement']],
  },
  'Acquitter la Faveur (3 Activités) ?': acquitter('3 Activités'),
  'Acquitter la Faveur (2 Activités) ?': acquitter('2 Activités'),
  'Acquitter la Faveur (1 Activité) ?': acquitter('1 Activité'),
};
const OUI_NON = [['oui', 'Oui'], ['non', 'Non']];

const vide = (f) => f === undefined || (f.kind === 'sequence' && f.etapes.length === 0);
const estChoix = (f) => f?.kind === 'choix' && 'oui' in f;
const coutDe = (n) => n.cout ?? (n.coutEnAvantage === undefined ? undefined : { en: 'avantage', points: n.coutEnAvantage });
const gratuit = (n) => coutDe(n) === undefined && n.prix === undefined;
const alternative = ({ invite, oui }) => estChoix(oui) && /sinon le réduire/.test(oui.invite) && !invite.includes('sinon');

/** Les branches d'un `choix`, sa chaîne de refus dépliée : chacune porte le coût et le prix qui l'achètent. */
const branches = (n) => [
  ...(gratuit(n) && alternative(n) ? branches(n.oui) : [{ cout: coutDe(n), prix: n.prix, flow: n.oui }]),
  ...(estChoix(n.non) ? branches(n.non) : [{ flow: n.non }]),
];

/** `noeud` et ses enfants, chaque `choix` binaire en liste d'options ; `compte` reçoit chaque nœud réécrit. */
function choixEnOptions(noeud, compte = { gestes: 0, arrets: [] }) {
  if (Array.isArray(noeud)) return noeud.map((v) => choixEnOptions(v, compte));
  if (!noeud || typeof noeud !== 'object') return noeud;
  if (!estChoix(noeud)) return Object.fromEntries(Object.entries(noeud).map(([k, v]) => [k, choixEnOptions(v, compte)]));
  const { oui: _oui, non: _non, coutEnAvantage: _avantage, cout: _cout, alternative: _due, prix: _prix, ...tete } = noeud;
  const nomme = NOMMES[noeud.invite];
  const suite = branches(noeud);
  const noms = nomme?.options ?? OUI_NON;
  if (suite.length !== noms.length) compte.arrets.push(`« ${noeud.invite} » : ${suite.length} branche(s) pour ${noms.length} nom(s)`);
  compte.gestes += 1;
  return {
    ...tete,
    ...(nomme ? { invite: nomme.invite } : {}),
    options: suite.map(({ cout, prix, flow }, i) => ({
      id: noms[i]?.[0], label: noms[i]?.[1],
      ...(cout === undefined ? {} : { cout }),
      ...(prix === undefined ? {} : { prix }),
      ...(vide(flow) ? {} : { flow: choixEnOptions(flow, compte) }),
    })),
  };
}

const arrets = [];
const ecritures = [];
let gestes = 0;
for (const { rel, canonique } of documents) {
  const brut = readFileSync(join(ROOT, rel), 'utf8');
  const doc = JSON.parse(brut);
  const compte = { gestes: 0, arrets: [] };
  const apres = choixEnOptions(doc, compte);
  if (!compte.gestes) continue;
  if (brut !== canonique(doc)) arrets.push(`${rel} : formatage non canonique`);
  arrets.push(...compte.arrets.map((a) => `${rel} : ${a}`));
  gestes += compte.gestes;
  ecritures.push([rel, canonique(apres)]);
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const [rel, texte] of ecritures) writeFileSync(join(ROOT, rel), texte, 'utf8');
console.log(`migration 6196 (choix à options) : ${gestes} nœud(s), ${ecritures.length} fichier(s).`);
