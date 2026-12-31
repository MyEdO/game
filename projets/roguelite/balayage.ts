// Balayage : chaque rencontre de chaque destination (meutes, élites, maître) contre un groupe de quatre recrues du
// roster complet (`PROFILS`), sur plusieurs graines. Signale les impasses, les combats de moins de 5 pas et le taux de victoire.
// Mode `sorts` : pour chaque voie du roster (Collège, dieu) et chaque niveau de carrière, un lanceur qui connaît les
// sorts que la Salle d'armes lui propose (`sortsProposes`), et les sorts `essais` en plus, combat aux côtés d'un
// Soldat, d'un Chasseur et d'un Ratier de son niveau contre les rencontres des destinations : ses tentatives
// de lancer, ses lancers réussis, et ceux qui portent un effet vu au combat (Blessures infligées, État gagné par la
// cible, soutien d'un membre du groupe), par voie et niveau puis par sort.
// Mode `paliers` : chaque rencontre de chaque destination contre le groupe complet attendu à son palier (`attendu`) :
// un front, un tireur, un soigneur et un lanceur des carrières que le relais du palier ouvre, portés par le plan
// conseillé au niveau attendu, son équipement acheté aux échoppes du palier, leur voie apprise (`apprendreLaVoie`).
// Mode `ia` : ce que l'IA fait des deux camps sous le cœur nommé, sur N combats des rencontres tournantes contre le
// groupe attendu au palier : tours, soins, tours d'un soigneur dont un compagnon est à mi-Blessures ou Hémorragique,
// focalisations, incantations, sorts distincts, et durée de décision (la reprise la plus longue de chaque tour).
// Usage : npx tsx projets/roguelite/balayage.ts <graines> [destination]
//         npx tsx projets/roguelite/balayage.ts paliers <graines> [destination]
//         npx tsx projets/roguelite/balayage.ts sorts <graines> [essai,essai…]
//         npx tsx projets/roguelite/balayage.ts ia <4e|5e> <combats> [premier combat]
import {
  DESTINATIONS,
  suivreLePlanDuHeros,
  type Destination,
  type IdEtablissement,
  type Role,
  PROFILS,
  acheter,
  ameliorer,
  dieuDe,
  nouvellePartie,
  recrue,
  sortsProposes,
  voieDe,
  type PartieDuRoguelite,
  type Heros,
  type Profil,
} from './src/jeu';
import { poserLaBourse, poserLesTrophees } from './src/jeu/bourse.testkit';
import { areneDuCombat, bilanDesCombats, combatParReprise, RENCONTRE_DE_L_ARENE, type IssueDuCombat } from '../../src/hote/combat';
import { ouvrirLeLancement } from '../../src/hote/partie';
import { choisirSansJoueur } from '../../src/hote/rencontre';
import {
  combattreEnAuto,
  JEU_DU_ROGUELITE,
  nomDeCreature,
  porterAuNiveau,
  refLabel,
  sourceDeLaGraine,
  type Catalogue,
  type Combatant,
} from './src/noyau';
import { castingKindOf, COND, levelsForCareer, type Coeur } from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
/** Le héros `h` apprend à la Salle d'armes le Talent de sa voie et les sorts qu'elle lui propose, s'il en a une. */
export function apprendreLaVoie(e: PartieDuRoguelite, h: Heros): void {
  const v = voieDe(h.c.career, h.c, e.etat.catalogue);
  if (!v) return;
  acheter(e, h.c.id, { genre: 'talent', ref: { id: v.talent, spec: v.spec } });
  for (const id of sortsProposes(e, e.heros(h.c.id)!)) acheter(e, h.c.id, { genre: 'sort', id });
}

/** Ce qu'un groupe complet a atteint quand il part vers la destination de palier `palier` : le niveau de carrière que
 *  la Salle d'armes du même palier enseigne (`niveauMaximal`), et le même palier de la forge (MyEdO/game#4963). */
export const attendu = (palier: number): { niveau: number; forge: number } => ({ niveau: palier + 1, forge: palier });
/** Les rôles d'un groupe complet (#4947, « Roster »). */
const ROLES_DU_GROUPE: readonly Role[] = ['front', 'tireur', 'soigneur', 'lanceur'];
/** Chaque rencontre de chaque destination, et son lieu. */
const RENCONTRES = DESTINATIONS.flatMap((d) => [...d.meutes, ...d.elites, d.boss].map((ennemis) => ({ ennemis, lieu: d })));

/** Le groupe que `composer` tire de la `i`-ième partie neuve, refermée aussitôt. */
function groupeDUnePartie(i: number, composer: (e: PartieDuRoguelite) => Combatant[]): Combatant[] {
  const e = nouvellePartie(7000 + i * 10);
  try { return composer(e); } finally { e.session.partie.fermer(); }
}

/** Le groupe complet attendu à la destination `d`, la `i`-ième carrière de chaque rôle que le relais du palier ouvre. */
const groupeAttendu = (d: Destination, i: number): Combatant[] => groupeDUnePartie(i, (e) => {
  const { niveau, forge } = attendu(d.palier);
  poserLaBourse(e, 1e6); poserLesTrophees(e, 99);
  const cibles: Partial<Record<IdEtablissement, number>> = { relais: Math.min(d.palier, 2), salle: niveau - 1, forge };
  for (const [b, palier] of Object.entries(cibles) as [IdEtablissement, number][]) while (e.niveaux[b] < palier) ameliorer(e, b);
  return ROLES_DU_GROUPE.map((role) => {
    const offertes = PROFILS.filter((p) => p.role === role && p.relais <= e.niveaux.relais);
    const { id } = recrue(e, offertes[i % offertes.length]).c;
    e.heros(id)!.c.xp = 1e6;
    suivreLePlanDuHeros(e, id);
    apprendreLaVoie(e, e.heros(id)!);
    return e.heros(id)!.c;
  });
});

/** Balaie chaque rencontre sur `N` graines, la destination `destination` seule si elle est nommée, contre quatre
 *  recrues du roster complet, ou contre le groupe complet attendu au palier de la destination (`auPalier`). */
function balayer(N: number, destination: string | undefined, auPalier: boolean): void {
  for (const d of DESTINATIONS.filter((x) => !destination || x.id === destination)) {
    const groupes = Array.from({ length: N }, (_, i) => (auPalier ? groupeAttendu(d, i) : groupeDUnePartie(i, (e) => [0, 1, 2, 3].map((k) => recrue(e, PROFILS[(i * 4 + k) % PROFILS.length]).c))));
    if (auPalier) console.log(`${d.id} : ${groupes.map((g) => g.map((c) => `${c.career}${c.careerLevel}`).join('+')).join(' · ')}`);
    for (const [genre, liste] of [['meute', d.meutes], ['élite', d.elites], ['maître', [d.boss]]] as const) {
      for (const ennemis of liste) {
        const t0 = Date.now();
        const issues = groupes.map((g, i) => {
          const r = combattreEnAuto(g, ennemis, 9000 + i, composerLeJeu(JEU_DU_ROGUELITE.composition), d);
          if (r.groupe.length + r.morts.length < g.length) console.log('   groupe rendu incomplet', r.issue, r.groupe.length, r.morts.length);
          return r;
        });
        const { victoires, impasses, parCamp } = bilanDesCombats(issues);
        const courts = issues.filter((r) => r.pas.length < 5).length;
        console.log(`${d.id} ${genre} ${ennemis.map((id) => nomDeCreature(id, composerLeJeu(JEU_DU_ROGUELITE.composition))).join('+')} : ${victoires}/${N} victoires, ${impasses} impasses, ${courts} courts, ${parCamp.groupe?.morts ?? 0} morts, ${((Date.now() - t0) / N).toFixed(0)} ms`);
      }
    }
  }
}

/** Les lancers d'un sort : tentés, réussis, et avec un effet vu au combat. */
interface Lancers { tentes: number; reussis: number; effet: number }
const AUCUN: Lancers = { tentes: 0, reussis: 0, effet: 0 };
const ajouter = (a: Lancers, b: Lancers): Lancers => ({ tentes: a.tentes + b.tentes, reussis: a.reussis + b.reussis, effet: a.effet + b.effet });
const COMPAGNONS = ['soldat', 'chasseur', 'ratier'];
const profil = (id: string): Profil => PROFILS.find((p) => p.id === id)!;

/** Le héros de la carrière `p` au niveau `niveau`, tiré jusqu'à servir le dieu `dieu` s'il est nommé, qui a appris à
 *  la Salle d'armes le Talent de sa voie et les sorts qu'elle lui propose, puis les `essais`. */
function lanceur(e: PartieDuRoguelite, p: Profil, niveau: number, dieu: string | undefined, essais: readonly string[]): Heros {
  let h = recrue(e, p);
  while (dieu && dieuDe(h.c) !== dieu) h = recrue(e, p);
  Object.assign(h.c, porterAuNiveau(h.c, niveau, e.etat.forgerUnId, sourceDeLaGraine));
  h.c.xp = 1e6;
  apprendreLaVoie(e, h);
  const voie = e.heros(h.c.id)!;
  if (voie.c.talents.some((t) => castingKindOf(t.talentId) === 'arcane')) voie.c.spells = [...new Set([...(voie.c.spells ?? []), ...essais])];
  return voie;
}

/** Les lancers du lanceur `id` sur un combat joué sous le catalogue `cat`, par sort : un sort réussi porte un effet s'il
 *  inflige des Blessures, si sa cible gagne un État au même pas, ou s'il vise un membre du groupe (un soutien, que le
 *  noyau applique). */
function compter(id: string, groupe: readonly Combatant[], ennemis: readonly string[], graine: number, lieu: Destination, cat: Catalogue, par: Map<string, Lancers>): void {
  for (const pas of combattreEnAuto(groupe, ennemis, graine, cat, lieu).pas) {
    for (const c of pas.coups) {
      if (c.genre !== 'spell' || c.de !== id) continue;
      const l = { ...(par.get(c.sort!) ?? AUCUN) };
      l.tentes++;
      if (c.touche) { l.reussis++; if (c.blessures > 0 || pas.etats.some((x) => x.porteur === c.vers) || groupe.some((g) => g.id === c.vers)) l.effet++; }
      par.set(c.sort!, l);
    }
  }
}

const cellule = (l: Lancers, combats: number): string => `${l.tentes} (${(l.tentes / combats).toFixed(1)}/combat) · ${l.reussis} · ${l.effet}`;

/** Mesure les lancers de chaque voie du roster, niveau par niveau, sur `N` combats, puis par sort,
 *  tous niveaux confondus ; imprime deux tableaux Markdown. */
function mesurerLesSorts(N: number, essais: readonly string[]): void {
  const voies = [...PROFILS.filter((p) => p.voie).map((p) => ({ p, dieu: undefined as string | undefined, spec: p.voie!.spec })),
    ...profil('pretre-guerrier').dieux!.map((dieu) => ({ p: profil('pretre-guerrier'), dieu, spec: dieu }))];
  const parSort = new Map<string, Map<string, Lancers>>();
  console.log(`${N} combats par case, rencontres tournantes parmi ${RENCONTRES.length} ; case : tentatives (par combat) · réussis · avec effet\n`);
  console.log('| Voie | Niveau | Avec magie-vdm-incantation | Sans |\n|---|---|---|---|');
  const base = composerLeJeu(JEU_DU_ROGUELITE.composition);
  const catalogues = [true, false].map((vdm) => ({ vdm, cat: composerLeJeu({ ...JEU_DU_ROGUELITE.composition, regles: { ...JEU_DU_ROGUELITE.composition.regles, 'magie-vdm-incantation': vdm } }) }));
  for (const { p, dieu, spec } of voies) {
    for (const { niveau: niveau } of levelsForCareer(p.id, base).filter((l) => l.niveau >= p.niveau)) {
      const cases = catalogues.map(({ vdm, cat }) => {
        const par = new Map<string, Lancers>();
        for (let i = 0; i < N; i++) {
          const groupe = groupeDUnePartie(i, (e) => {
            poserLaBourse(e, 1e6); poserLesTrophees(e, 99); while (!ameliorer(e, 'salle'));
            return [lanceur(e, p, niveau, dieu, essais).c, ...COMPAGNONS.map((c) => porterAuNiveau(recrue(e, profil(c)).c, Math.min(niveau, ...levelsForCareer(c, base).slice(-1).map((l) => l.niveau)), e.etat.forgerUnId, sourceDeLaGraine))];
          });
          const { ennemis, lieu } = RENCONTRES[i % RENCONTRES.length];
          compter(groupe[0].id, groupe, ennemis, 9000 + i, lieu, cat, par);
        }
        const cle = `${spec} ${vdm ? 'avec' : 'sans'}`;
        const cumul = parSort.get(cle) ?? new Map<string, Lancers>();
        for (const [s, l] of par) cumul.set(s, ajouter(cumul.get(s) ?? AUCUN, l));
        parSort.set(cle, cumul);
        return cellule([...par.values()].reduce(ajouter, AUCUN), N);
      });
      console.log(`| ${spec} | ${niveau} | ${cases[0]} | ${cases[1]} |`);
    }
  }
  console.log('\n| Voie | Sort | Tentatives | Réussis | Avec effet |\n|---|---|---|---|---|');
  for (const [spec, par] of parSort) {
    for (const [s, l] of [...par].sort((a, b) => b[1].tentes - a[1].tentes)) console.log(`| ${spec} | ${refLabel('spells', { id: s })} | ${l.tentes} | ${l.reussis} | ${l.effet} |`);
  }
}

/** Ce que l'IA des deux camps a fait d'un combat ; `decisions`, la reprise la plus longue de chaque tour, en ms. */
interface ConduiteDeLIA { tours: number; soins: number; toursDuSoigneur: number; focalisations: number; incantations: number; sorts: Set<string>; decisions: number[] }

/** Joue le combat du `groupe`, dont `soigneurs` tient le rôle, contre `ennemis` au `lieu`, et relève la conduite de l'IA. */
function releverLIA(groupe: readonly Combatant[], soigneurs: ReadonlySet<string>, ennemis: readonly string[], graine: number, lieu: Destination, coeur: Coeur): { issue: IssueDuCombat; conduite: ConduiteDeLIA } {
  const scene = areneDuCombat({ effectif: groupe.length, adversaires: ennemis.map((id) => ({ creature: { id } })), lumiere: lieu.lumiere, terrain: lieu.terrain, lisiere: lieu.lisiere });
  const o = ouvrirLeLancement({ graine, regles: JEU_DU_ROGUELITE.composition.regles, coeur, cadence: 'auto', desFixes: false }, { ...JEU_DU_ROGUELITE, formatDuContenu: null },
    () => ({ party: structuredClone([...groupe]), scene, projet: null, combatDirect: RENCONTRE_DE_L_ARENE }), () => {});
  const conduite: ConduiteDeLIA = { tours: 0, soins: 0, toursDuSoigneur: 0, focalisations: 0, incantations: 0, sorts: new Set(), decisions: [] };
  const lignes = new Set<unknown>();
  const blessures = new Map<string, number>();
  let tour = '';
  try {
    const combat = combatParReprise(o, [o.lancement], { choisir: choisirSansJoueur });
    for (;;) {
      const debut = performance.now();
      const pas = combat.next();
      const duree = performance.now() - debut;
      if (pas.done) return { issue: pas.value, conduite };
      const b = o.partie.etat().battle;
      if (!b) continue;
      const actif = b.order[b.turn];
      if (tour !== `${b.round}:${actif}`) {
        tour = `${b.round}:${actif}`;
        conduite.tours++;
        conduite.decisions.push(0);
        if (soigneurs.has(actif) && b.combatants.some((c) => c.camp === 'groupe' && c.id !== actif && !c.dead && (c.wounds.current * 2 <= c.wounds.max || c.conditions.some((e) => e.id === COND.hemorragique)))) conduite.toursDuSoigneur++;
      }
      conduite.decisions.push(Math.max(conduite.decisions.pop()!, duree));
      for (const c of b.combatants) {
        if (c.wounds.current > (blessures.get(c.id) ?? Infinity)) conduite.soins++;
        blessures.set(c.id, c.wounds.current);
      }
      for (const { entree } of b.log) {
        if (lignes.has(entree)) continue;
        lignes.add(entree);
        if (entree.sorte === 'focalisation') conduite.focalisations++;
        if (entree.sorte === 'incantation') { conduite.incantations++; conduite.sorts.add(entree.sort.id); }
      }
    }
  } finally {
    o.partie.fermer();
  }
}

const mediane = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;

/** Mesure la conduite de l'IA sous le cœur `coeur` sur `N` combats dès le `premier` ; imprime un tableau Markdown. */
function mesurerLIA(coeur: Coeur, N: number, premier: number): void {
  const releves: ReturnType<typeof releverLIA>[] = [];
  const ligne = (nom: string, r: readonly ReturnType<typeof releverLIA>[]) => {
    const somme = (champ: 'tours' | 'soins' | 'toursDuSoigneur' | 'focalisations' | 'incantations') => r.reduce((n, { conduite }) => n + conduite[champ], 0);
    const decisions = r.flatMap(({ conduite }) => conduite.decisions);
    const { victoires } = bilanDesCombats(r.map(({ issue }) => issue));
    console.log(`| ${nom} | ${victoires} | ${somme('tours')} | ${somme('soins')} | ${somme('toursDuSoigneur')} | ${somme('focalisations')} | ${somme('incantations')} | ${new Set(r.flatMap(({ conduite }) => [...conduite.sorts])).size} | ${mediane(decisions).toFixed(0)} | ${Math.max(...decisions).toFixed(0)} |`);
  };
  console.log(`| Combat (${coeur}) | Victoires | Tours | Soins | Tours du soigneur, compagnon en danger | Focalisations | Incantations | Sorts distincts | Décision médiane (ms) | Décision maximale (ms) |\n|---|---|---|---|---|---|---|---|---|---|`);
  for (let i = premier; i < premier + N; i++) {
    const { ennemis, lieu } = RENCONTRES[i % RENCONTRES.length];
    const groupe = groupeAttendu(lieu, i);
    const r = releverLIA(groupe, new Set([groupe[ROLES_DU_GROUPE.indexOf('soigneur')].id]), ennemis, 9000 + i, lieu, coeur);
    releves.push(r);
    ligne(`${i} ${lieu.id} ${ennemis.join('+')} ${r.issue.issue}`, [r]);
  }
  ligne('Total', releves);
}

if (import.meta.main) {
  if (process.argv[2] === 'ia') mesurerLIA(process.argv[3] as Coeur, Number(process.argv[4] ?? 26), Number(process.argv[5] ?? 0));
  else if (process.argv[2] === 'sorts') mesurerLesSorts(Number(process.argv[3] ?? 10), process.argv[4]?.split(',') ?? []);
  else if (process.argv[2] === 'paliers') balayer(Number(process.argv[3] ?? 10), process.argv[4], true);
  else balayer(Number(process.argv[2] ?? 10), process.argv[3], false);
}
