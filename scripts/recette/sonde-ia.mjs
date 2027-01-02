import { fileURLToPath } from 'node:url';
import { parseSync } from 'rolldown/utils';
import { normalizePath } from 'vite';

const PAGE = 'hotes/pions/pageDeCampagne.ts';
const TOUR = 'src/noyau/combat/decisionDuTour.ts';
const FONCTIONS = {
  'src/noyau/monde/ai.ts': ['compterLesAppuis', 'compterLesPerils', 'choisir', 'decider'],
  'src/noyau/monde/aiSpellValue.ts': ['mesurerLeCoup'],
  'src/noyau/monde/path.ts': ['reachable', 'cheminsDepuis', 'distancesDeMarcheVers', 'distancesDeTirVers', 'pathTo'],
  'src/noyau/monde/ai/montee.ts': ['situationDe', 'arsenalDe', 'moyensDe'],
  'src/noyau/monde/ai/propositions.ts': [
    'proposerSesCapacites', 'proposerLesGestesOfferts', 'proposerLesAttaquesDeZone', 'proposerSaPriere',
    'proposerLesSorts', 'proposerLesTirs', 'proposerLaMelee', 'proposerLesAssauts', 'proposerLesDeuxArmes',
    'proposerLaReposition', 'proposerLesPostes', 'proposerLeBut',
  ],
};

// Module virtuel partagé par les modules instrumentés d'un même fil. Une réponse est synchrone.
function creerSonde() {
  let mesure, actif;
  const profondeur = Object.create(null);
  function cumuler(table, cle, ms) {
    const paire = (table[cle] ??= [0, 0]);
    paire[0]++;
    paire[1] += ms;
  }
  return {
    repondre(demande, produire) {
      if (!('bataille' in demande)) return produire();
      const { partie } = demande.bataille;
      mesure = {
        map: partie.sceneLabel, bandes: partie.data.compagnies.map(c => [c.faction, c.reserve.length]),
        ds: [], autres: {}, journal: [], parAttaquant: Object.create(null), coupsSousSorts: [0, 0], raisonnementMs: 0,
      };
      const debut = performance.now();
      try {
        const reponse = produire();
        mesure.total = performance.now() - debut;
        return { ...reponse, mesure };
      } finally {
        actif = undefined;
        mesure = undefined;
      }
    },
    commencer(enemy, round, scene) {
      if (!mesure) return;
      actif = {
        id: enemy.id, nom: enemy.label, profil: enemy.creatureId ?? enemy.porteurDeFiche?.ref ?? enemy.id,
        round, scene, xy: enemy.pos, temps: {},
      };
      mesure.ds.push(actif);
    },
    entree(ms) {
      if (actif) actif.entree = ms;
    },
    candidats(ia) {
      if (actif) actif.choix = ia.candidates.length;
    },
    premierChoix(action, ms) {
      if (!actif) return;
      actif.action = action;
      actif.ms = ms;
      mesure.raisonnementMs += ms;
      actif = undefined;
    },
    reprise(ms) {
      if (mesure) mesure.raisonnementMs += ms;
    },
    consigner(entree, action) {
      if (mesure) mesure.journal.push([entree.round, entree.id, action, !!entree.redecision]);
    },
    entrer(nom) {
      profondeur[nom] = (profondeur[nom] ?? 0) + 1;
      return performance.now();
    },
    // Tous les appels comptent. Seul l'appel extérieur de même nom porte le temps inclusif.
    sortir(nom, debut, attaquant) {
      const ms = --profondeur[nom] === 0 ? performance.now() - debut : 0;
      if (!mesure) return;
      cumuler(actif?.temps ?? mesure.autres, nom, ms);
      if (attaquant) {
        cumuler(mesure.parAttaquant, attaquant.id, ms);
        if (profondeur.proposerLesSorts) cumuler(mesure, 'coupsSousSorts', ms);
      }
    },
  };
}

function remplacer(source, fichier, repere, remplacement) {
  if (!source.includes(repere) || source.indexOf(repere) !== source.lastIndexOf(repere))
    throw new Error(`Sonde IA — ${fichier} : repère absent ou ambigu « ${repere} »`);
  return source.replace(repere, remplacement);
}

function instrumenterTour(source) {
  const avant = (repere, code) => { source = remplacer(source, TOUR, repere, `${code}\n${repere}`); };
  const apres = (repere, code) => { source = remplacer(source, TOUR, repere, `${repere}\n${code}`); };
  const entree = 'const input = buildAiInput(enemy, get);';
  avant(entree, '__sondeIA.commencer(enemy, battle.round, get().scene?.id); const __debutIA = performance.now();');
  apres(entree, '__sondeIA.entree(performance.now() - __debutIA);');
  avant('for (let reste = GESTES_AVANT_L_ACTION_MAX;', '__sondeIA.premierChoix(d.action.kind, performance.now() - __debutIA);');
  avant('d.input = buildAiInput(d.acteur, get);', 'const __repriseIA = performance.now();');
  apres('Object.assign(d, decider(d, d.input));', '__sondeIA.reprise(performance.now() - __repriseIA);');
  avant('if (AI_TURN_LOG.length >', '__sondeIA.consigner(AI_TURN_LOG.at(-1), jouee.kind);');
  return source;
}

function instrumenterFonctions(source, fichier) {
  const { program, errors } = parseSync(fichier, source);
  if (errors.length) throw new Error(`${fichier} : ${errors.map(e => e.message).join(', ')}`);
  const attendues = new Set(FONCTIONS[fichier]);
  // Les déclarations sont de premier niveau, l'insertion à rebours conserve les positions du parseur.
  for (const instruction of program.body.toReversed()) {
    const f = instruction.declaration ?? instruction;
    if (f.type !== 'FunctionDeclaration' || !f.body || !attendues.delete(f.id?.name)) continue;
    const nom = f.id.name;
    const parametre = { mesurerLeCoup: 'attacker', choisir: 'ia' }[nom];
    if (parametre && f.params[0]?.name !== parametre)
      throw new Error(`Sonde IA — ${fichier} : premier paramètre de ${nom} attendu « ${parametre} »`);
    const debut = f.body.start + 1;
    const fin = f.body.end - 1;
    source = `${source.slice(0, debut)}
      ${nom === 'choisir' ? '__sondeIA.candidats(ia);' : ''}
      const __debutIA = __sondeIA.entrer('${nom}');
      try { ${source.slice(debut, fin)} }
      finally { __sondeIA.sortir('${nom}', __debutIA${nom === 'mesurerLeCoup' ? ', attacker' : ''}); }
    ${source.slice(fin)}`;
  }
  if (attendues.size) throw new Error(`Sonde IA — ${fichier} : fonctions absentes ${[...attendues].join(', ')}`);
  return source;
}

/** Greffon Vite réservé à la construction de recette. */
export function sondeIA() {
  const virtuel = 'virtual:sonde-ia';
  const fichiers = new Map([PAGE, TOUR, ...Object.keys(FONCTIONS)].map(f => [normalizePath(fileURLToPath(new URL(`../../${f}`, import.meta.url))), f]));
  const manquants = new Set();
  return {
    name: 'sonde-ia',
    enforce: 'pre',
    buildStart() {
      for (const fichier of fichiers.values()) manquants.add(fichier);
    },
    resolveId(id) {
      if (id === virtuel) return `\0${virtuel}`;
    },
    load(id) {
      if (id === `\0${virtuel}`) return `export default (${creerSonde})();`;
    },
    transform(source, id) {
      const fichier = fichiers.get(normalizePath(id));
      if (!fichier) return;
      manquants.delete(fichier);
      if (fichier === PAGE) {
        const appel = 'repondreEnFond(config.partie, data.enFond)';
        source = remplacer(source, PAGE, appel, `__sondeIA.repondre(data.enFond, () => ${appel})`);
      } else if (fichier === TOUR) source = instrumenterTour(source);
      else source = instrumenterFonctions(source, fichier);
      return `import __sondeIA from '${virtuel}';\n${source}`;
    },
    buildEnd(erreur) {
      if (!erreur && manquants.size) throw new Error(`Sonde IA — modules absents : ${[...manquants].join(', ')}`);
    },
  };
}
