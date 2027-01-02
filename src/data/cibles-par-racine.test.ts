import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { CIBLES_PAR_RACINE, genreDeCible } from '../noyau/effets/cibles';
import type { EffectOp } from '../engine/flowCore';
import { enTexte } from '../lib/enTexte';

/**
 * CLIQUET de donnée (#1874 C0) : toute feuille `ops` d'une racine de CATALOGUE (`src/data`) porte un `on`
 * de la table de SA racine (`CIBLES_PAR_RACINE`, `noyau/effets/cibles.ts`), ou n'en porte pas (défaut =
 * première entrée). Pendant catalogue de `EFFECT_HANDLERS.ops.refs` → `validateScene` pour la scène.
 *
 * La racine se lit au CHAMP de donnée qui porte la feuille — jamais à une liste d'ids. Une feuille qu'aucun
 * champ connu ne porte est une racine NEUVE : rouge, nommée, jusqu'à ce qu'elle entre au registre.
 */
const DATA = __dirname;

/** Les tables de Marques des Domaines (`tables.arcaneMark`) : `rollTable` impose le Test de leur rangée (`onTestImpose`). VDM 25 l.29 */
const TABLES_DE_MARQUES = new Set<unknown>((JSON.parse(readFileSync(join(DATA, 'domains.json'), 'utf8')) as { tables?: { arcaneMark?: string } }[]).map((d) => d.tables?.arcaneMark));

type RacineDeCatalogue = Exclude<keyof typeof CIBLES_PAR_RACINE, 'scene'>;

/** Le champ porteur, et l'entrée quand elle en décide (`selon`) → sa racine. L'ordre compte : le plus spécifique d'abord. */
const RACINE_PAR_CHAMP: readonly { racine: RacineDeCatalogue; champ: RegExp; fichier?: string; selon?: (entree: { id?: unknown; nature?: unknown }) => boolean }[] = [
  { racine: 'consommable', champ: /^\.entries\[\d+\]\.consequence[.[]/, fichier: 'tables.json', selon: (e) => e.nature === 'deterioration' },
  { racine: 'declenche', champ: /^\.entries\[\d+\]\.consequence[.[]/, fichier: 'tables.json', selon: (e) => TABLES_DE_MARQUES.has(e.id) },
  { racine: 'declenche', champ: /\.(ops|passive)\[\d+\]\.effects\[\d+\]\.flow[.[]/ },
  { racine: 'declenche', champ: /\.ops\[\d+\]\.(retour|siLanceurMort|puis)[.[]/ },
  { racine: 'critiqueDeCoque', champ: /\.(crewHit|aLaMontee\.coup|victimes\[\d+\])\.test[.[]/ },
  { racine: 'maladie', champ: /\.((onTick|dailyTest)\.test|aLaFin|persistance|perteLocalisee\.(aLaPerte|aLaLocalisation))[.[]/ },
  { racine: 'consommable', champ: /^(\.variants\[\d+\])?(\.preparations\[\d+\])?\.consumable[.[]/ },
  { racine: 'consommable', champ: /^\.entries\[\d+\]\.ops\[\d+\]\.flow[.[]/, fichier: 'miscast.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.incidentDeTir\.table\.entries\[\d+\]\.souffles\[\d+\]\.flow[.[]/, fichier: 'trappings.json' },
  { racine: 'consommable', champ: /^\.lecture\.effects[.[]/, fichier: 'trappings.json' },
  { racine: 'consommable', champ: /^\.repas[.[]/, fichier: 'etats-d-objet.json' },
  { racine: 'sort', champ: /^(\.variants\[\d+\])?(\.surincantation\[\d+\]\.options\[\d+\](\.epreuve)?)?\.((voisins\.)?effects|echec|(valeursDuSort\.)?target\.(structures|enChemin\.etapes\[\d+\](\.echec)?)|ritual\.(sacrifice|chaqueRound|sortes\[\d+\]\.effects))[.[]/, fichier: 'spells.json' },
  { racine: 'sort', champ: /^\.surincantationDesSorts\.(groupes\[\d+\]\.options\[\d+\]\.effects|imparfaite)[.[]/, fichier: 'regles.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.target\.entreLesCibles\.flow[.[]/, fichier: 'spells.json' },
  { racine: 'critique', champ: /^\.entries\[\d+\]\.(test|amputation\.flow|escalation\.(onNextCritWhileCondition\.test|perRound\.testAuCumul))[.[]/, fichier: 'criticals.json' },
  { racine: 'declenche', champ: /^(\.(variants|selonLObjet|phenomena)\[\d+\]|\.(faveurDuPacte|pression|derivedWeapon))?\.(effects|declenches|onHitEffects)\[\d+\]\.flow[.[]/ },
  { racine: 'declenche', champ: /^\.passive\[\d+\]\.flow[.[]/ },
  { racine: 'declenche', champ: /^\.selonLObjet\[\d+\]\.capabilities\.projection\.effects[.[]/, fichier: 'qualities.json' },
  { racine: 'declenche', champ: /^\.aLEcheance[.[]/, fichier: 'etats.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.aLaMort[.[]/, fichier: 'maladies.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.(effects|testDesDegats)[.[]/, fichier: 'breath-types.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.(gueuleDeBois|entries\[\d+\]\.ops\[\d+\]\.flow)[.[]/, fichier: 'drunkenness.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.entries\[\d+\]\.ops\[\d+\]\.(flow|perRound)[.[]/, fichier: 'miscast.json' },
  { racine: 'declenche', champ: /^\.entries\[\d+\]\.ops\[\d+\]\.flow[.[]/, fichier: 'tables.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.degatsDeChute\.auDelaDuBE\.test[.[]/, fichier: 'regles.json' },
  { racine: 'declenche', champ: /^\.(integrite\.(eboulement|effondrement)\.flow|tenebres\.course|geste\.flow)[.[]/, fichier: 'regles.json' },
  { racine: 'declenche', champ: /^\.geste\.flow[.[]/, fichier: 'petits-prodiges.json' },
  { racine: 'declenche', champ: /^\.entries\[\d+\]\.mount\.siForcee\.price[.[]/, fichier: 'tables.json' },
  { racine: 'declenche', champ: /^\.surmenage\.(temporaire|definitif|marque)[.[]/, fichier: 'domains.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.surincantation\[\d+\]\.options\[\d+\]\.attribut\[\d+\]\.flow[.[]/, fichier: 'spells.json' },
  { racine: 'declenche', champ: /^\.surincantation\[\d+\]\.options\[\d+\]\.attribut\[\d+\]\.flow[.[]/, fichier: 'domains.json' },
  { racine: 'declenche', champ: /^(\.variants\[\d+\])?\.surincantation\.groupes\[\d+\]\.options\[\d+\]\.attribut\[\d+\]\.flow[.[]/, fichier: 'talents.json' },
  { racine: 'consequenceDeRangee', champ: /^\.entries\[\d+\](\.enGeole)?\.consequence[.[]/, fichier: 'tables.json' },
  { racine: 'consequenceDeRangee', champ: /^\.evenements\[\d+\]\.consequence[.[]/, fichier: 'lieux-services.json' },
  { racine: 'consequenceDeRangee', champ: /^\.(orientation|arrivee)[.[]/, fichier: 'profils-de-voyage.json' },
  { racine: 'consequenceDeRangee', champ: /^\.(conditions|temperatures)\[\d+\]\.(consequence|epreuve)[.[]/, fichier: 'weather.json' },
  { racine: 'consequenceDeRangee', champ: /^\.complications\[\d+\]\.consequence[.[]/, fichier: 'methodes-d-intrigue.json' },
  { racine: 'consequenceDeRangee', champ: /^(\.variants\[\d+\])?\.resolution[.[]/, fichier: 'activities.json' },
  { racine: 'consequenceDeRangee', champ: /^\.hazards\.entries\[\d+\]\.(finDeRound|troupe)[.[]/, fichier: 'mass-battle.json' },
  { racine: 'declenche', champ: /^\.coup\.(reussite|echec)[.[]/, fichier: 'actions.json' },
  { racine: 'offre', champ: /^((\.variants\[\d+\])?\.flow|\.ouvrage(\.options\[\d+\]\.valeurs\[\d+\])?\.acheve)[.[]/, fichier: 'activities.json' },
  { racine: 'offre', champ: /^\.offres\[\d+\]\.flow[.[]/, fichier: 'lieux-services.json' },
  { racine: 'offre', champ: /^\.offres\[\d+\]\.flow[.[]/, fichier: 'talents.json' },
  { racine: 'offre', champ: /^\.phenomena\[\d+\]\.offres\[\d+\]\.flow[.[]/, fichier: 'arcane-phenomena.json' },
  { racine: 'offre', champ: /^\.sortie\.offres\[\d+\]\.flow[.[]/, fichier: 'generateurs.json' },
  { racine: 'offre', champ: /^\.avantLesRevenus[.[]/, fichier: 'careers.json' },
  { racine: 'offre', champ: /^\.suiteDesRevenus[.[]/, fichier: 'careers.json' },
];

/** `blocs` = les nœuds de Flow qui ENGLOBENT la feuille, du plus haut au plus proche (`kind` + chemin). */
type Feuille = { site: string; racine?: RacineDeCatalogue; on?: string; blocs: { kind: string; chemin: string }[] };

/** Toutes les feuilles `ops` d'un document de donnée, avec la racine que leur champ porteur désigne. */
function feuillesDeCatalogue(fichier: string, json: unknown): Feuille[] {
  const out: Feuille[] = [];
  const walk = (n: unknown, entree: { id?: unknown; nature?: unknown }, chemin: string, blocs: Feuille['blocs']): void => {
    if (Array.isArray(n)) { n.forEach((v, i) => walk(v, entree, `${chemin}[${i}]`, blocs)); return; }
    if (!n || typeof n !== 'object') return;
    const o = n as Record<string, unknown>;
    if (o.type === 'ops' && Array.isArray(o.ops)) {
      const racine = RACINE_PAR_CHAMP.find((r) => (!r.fichier || r.fichier === fichier) && r.champ.test(chemin) && (!r.selon || r.selon(entree)))?.racine;
      out.push({ site: `${fichier} ${enTexte(entree.id ?? '?')}${chemin}`, ...(racine ? { racine } : {}), ...(o.on !== undefined ? { on: genreDeCible(o.on as EffectOp['on']) } : {}), blocs });
    }
    const sous = typeof o.kind === 'string' ? [...blocs, { kind: o.kind, chemin }] : blocs;
    for (const [k, v] of Object.entries(o)) walk(v, entree, `${chemin}.${k}`, sous);
  };
  for (const entree of Array.isArray(json) ? json : [json]) {
    walk(entree, (entree ?? {}) as { id?: unknown }, '', []);
  }
  return out;
}

const feuilles = listerDossier(DATA)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => feuillesDeCatalogue(f, JSON.parse(readFileSync(join(DATA, f), 'utf8'))));

const horsTable = (fs: Feuille[]): string[] =>
  fs.filter((f) => f.racine && f.on !== undefined
    && !(CIBLES_PAR_RACINE[f.racine] as readonly { on: string }[]).some((c) => c.on === f.on))
    .map((f) => `${f.site} — on:'${f.on}' hors de la table \`${f.racine}\``);

/** Racine `maladie` : les blocs entre le nœud `test` PORTEUR (`.onTick.test`, `.dailyTest.test`) et la
 *  feuille. Tout autre que `sequence`/`effet` est rendu, nommé : `spellOps` (`engine/flowCore.ts`) l'aplatit. */
const blocsAplatis = (fs: Feuille[]): string[] =>
  fs.filter((f) => f.racine === 'maladie').flatMap((f) => {
    // Le Test à la fin d'un symptôme (`aLaFin`) et la `persistance` se lisent par `flattenFlow`, qui évalue leurs `si`.
    const porteur = f.blocs.findIndex((b) => /\.(onTick|dailyTest)\.test$/.test(b.chemin));
    return porteur < 0 ? [] : f.blocs.slice(porteur + 1).filter((b) => b.kind !== 'sequence' && b.kind !== 'effet')
      .map((b) => `${f.site} — bloc \`${b.kind}\` à ${b.chemin} : \`spellOps\` (\`engine/flowCore.ts\`) l’aplatit`);
  });

describe('cliquet de donnée — le `on` d’une feuille de catalogue appartient à la table de SA racine (#1874)', () => {
  it('aucune feuille `ops` sans racine connue', () => {
    expect(feuilles.filter((f) => !f.racine).map((f) => f.site),
      'feuille portée par un champ qu’aucune racine ne nomme : l’ajouter à `CIBLES_PAR_RACINE` et à `RACINE_PAR_CHAMP`').toEqual([]);
  });

  it('aucun `on` hors de la table de sa racine', () => {
    expect(horsTable(feuilles)).toEqual([]);
  });

  it('anti-vacuité : chaque racine de catalogue porte au moins une feuille', () => {
    const vues = new Set(feuilles.map((f) => f.racine));
    const racines = Object.keys(CIBLES_PAR_RACINE).filter((r) => r !== 'scene');
    expect(racines.filter((r) => !vues.has(r as RacineDeCatalogue)), 'racine sans feuille : le champ porteur a glissé').toEqual([]);
  });

  it('racine `maladie` : entre le Test porteur et la feuille, seulement des `sequence` et des `effet`', () => {
    expect(blocsAplatis(feuilles)).toEqual([]);
  });

  it('morsure : un `si` sous l’échec du cycle d’un symptôme est rendu, nommé', () => {
    const symptome = [{ id: 'sonde', onTick: { test: { kind: 'test', echec: { kind: 'si', condition: { kind: 'flag', expr: 'x' },
      alors: { kind: 'effet', effet: { type: 'ops', ops: [] } } } } } }];
    expect(blocsAplatis(feuillesDeCatalogue('symptoms.json', symptome)))
      .toEqual(['symptoms.json sonde.onTick.test.echec.alors.effet — bloc `si` à .onTick.test.echec : `spellOps` (`engine/flowCore.ts`) l’aplatit']);
  });

  it('les opérations du cumul et du consommable de variante gardent leur cible', () => {
    const effet = { type: 'ops', on: 'caster', ops: [] };
    const testAuCumul = { echec: { effet } };
    const critique = [{ id: 'sonde', entries: [{ escalation: { perRound: { testAuCumul } } }] }];
    const objet = [{ id: 'sonde', variants: [{ consumable: { reussite: { effet } } }] }];
    expect(horsTable(feuillesDeCatalogue('criticals.json', critique))).toEqual([
      "criticals.json sonde.entries[0].escalation.perRound.testAuCumul.echec.effet — on:'caster' hors de la table `critique`",
    ]);
    expect(horsTable(feuillesDeCatalogue('trappings.json', objet))).toEqual([
      "trappings.json sonde.variants[0].consumable.reussite.effet — on:'caster' hors de la table `consommable`",
    ]);
  });

  it('morsure : une feuille `on:caster` dans le cycle d’un symptôme est hors table', () => {
    const symptome = [{ id: 'sonde', onTick: { test: { kind: 'test', echec: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [] } } } } }];
    expect(horsTable(feuillesDeCatalogue('symptoms.json', symptome)))
      .toEqual(["symptoms.json sonde.onTick.test.echec.effet — on:'caster' hors de la table `maladie`"]);
  });
});
