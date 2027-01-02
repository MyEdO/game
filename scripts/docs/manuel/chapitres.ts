/**
 * LE MANUEL D'UNE CAMPAGNE (MyEdO/game#7827) : ce qu'un paquet de campagne raconte, en chapitres de Markdown. D'abord la part du
 * joueur (origines, ambitions, lieux et gens), puis la solution : chaque affaire, et chaque conversation réplique par réplique,
 * ses conditions, ses prix, ses Tests et ce qui s'ensuit. Tout vient de la donnée : une réplique de plus au paquet est une
 * ligne de plus au manuel. PUR.
 */
import { kmDeLaRoute } from '../../../src/noyau/mesureDesRoutes';
import { COMMANDES, GESTES_DE_SCENE } from '../../../hotes/kit/commandes';
import { contracter, enTete } from '../../../src/i18n';
import { enListe } from '../../../src/lib/enListe';
import { formatMoney, fromBrass } from '../../../src/engine/money';
import { coeurDeLaPartie, type Catalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { careerLabelFor, refLabel, testSkillLabel } from '../../../src/data/schemas/catalogue/libelles';
import { humanizeCondition } from '../../../src/noyau/codex/mots/conditions';
import { branchesDuTest } from '../../../src/engine/flowCore';
import { combineDit, humanizeFlow } from '../../../src/noyau/codex/mots/flux';
import { composerLeJeu } from '../../../src/hote/catalogue';
import type { ContenuDUnJeu } from '../../../src/hote/contenu';
import { paquetDuJeu } from '../../../src/noyau';
import type { ProjectDoc } from '../../../src/noyau/documentDeProjet';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte } from '../../../src/engine/types';

export interface Chapitre { id: string; partie: 'joueur' | 'solution'; titre: string; corps: string }

type Paquet = Pick<ProjectDoc, 'scenes' | 'worldMap' | 'narratif'>;
type Lieu = NonNullable<Paquet['worldMap']>['places'][number];
type Scene = Paquet['scenes'][number];
type Dialogue = Scene['dialogues'][number];
type Reponse = Dialogue['nodes'][number]['choix'][number];
type Flow = NonNullable<Reponse['flow']>;
type Condition = NonNullable<Reponse['when']>;
type Personne = Scene['entities'][number];

/** Où se dit une réplique : chez qui, dans quel lieu. */
interface Replique { qui: string; lieu: string; dit: string; reponse: Reponse }

/** Une réplique se cite telle quelle ; un geste se dit en italique. */
const cite = (texte: string): string => (texte.startsWith('«') ? texte : `*${texte.replace(/\.$/, '')}*`);

/** Les Flows contenus dans `f`, lui compris. */
function flowsDe(f: Flow): Flow[] {
  switch (f.kind) {
    case 'sequence': return [f, ...f.etapes.flatMap(flowsDe)];
    case 'si': return [f, ...flowsDe(f.alors), ...(f.sinon ? flowsDe(f.sinon) : [])];
    case 'test': return [f, ...branchesDuTest(f).flatMap(([, branche]) => flowsDe(branche))];
    default: return [f];
  }
}
const effetsDe = (f: Flow | undefined) => (f ? flowsDe(f).flatMap((x) => (x.kind === 'effet' ? [x.effet] : [])) : []);

export function chapitresDeLaCampagne({ scenes, worldMap, narratif }: Paquet, cat: Catalogue): Chapitre[] {
  const lieux = worldMap?.places ?? [];
  const nomDuLieu = (id: string): string => lieux.find((l) => l.id === id)?.label ?? id;
  const scene = (id: string): Scene => scenes.find((s) => s.id === id)!;
  const scenesDuLieu = (l: Lieu): Scene[] => [...new Set([l.scene, ...(l.services ?? []).map((x) => x.scene)].flatMap((r) => (r ? [r.id] : [])))].map(scene);
  const gensDe = (s: Scene): Personne[] => s.entities.filter((e) => e.kind === 'personnage' && !!e.label);
  const metierDe = (p: Personne): string | undefined => {
    const [career] = Object.keys(p.carrieres ?? {});
    return career ? careerLabelFor({ career, sex: p.appearance?.sex } as never, cat) : undefined;
  };
  const nomDe = (id: string): string => scenes.flatMap((s) => s.entities).find((e) => e.id === id)?.label ?? id;

  /** Le fil des conversations d'une personne : la sienne, puis celles qu'elle ouvre. */
  const conversationsDe = (s: Scene, p: Personne): Dialogue[] => {
    const vus: Dialogue[] = [];
    const suivre = (id: string | undefined): void => {
      const d = s.dialogues.find((x) => x.id === id);
      if (!d || vus.includes(d)) return;
      vus.push(d);
      for (const e of d.nodes.flatMap((n) => n.choix.flatMap((c) => effetsDe(c.flow)))) if (e.type === 'startDialogue' && (!e.speakerId || e.speakerId.id === p.id)) suivre(e.dialogue.id);
    };
    suivre(p.dialogueId?.id);
    for (const e of s.dialogues.flatMap((d) => d.nodes.flatMap((n) => n.choix.flatMap((c) => effetsDe(c.flow))))) if (e.type === 'startDialogue' && e.speakerId?.id === p.id) suivre(e.dialogue.id);
    return vus;
  };

  const repliques: Replique[] = lieux.flatMap((l) => scenesDuLieu(l).flatMap((s) => gensDe(s).flatMap((p) =>
    conversationsDe(s, p).flatMap((d) => d.nodes.flatMap((n) => n.choix.map((reponse) => ({ qui: p.label!, lieu: l.label, dit: cite(reponse.label), reponse })))))));
  /** Ce qui pose chaque marque de l'histoire : la réplique, ou l'issue d'un combat. */
  const poses = new Map<string, { dit: string; qui: string | null }[]>();
  const noter = (marque: string, dit: string, qui: string | null): void => {
    const deja = poses.get(marque) ?? [];
    if (!deja.some((x) => x.dit === dit && x.qui === qui)) poses.set(marque, [...deja, { dit, qui }]);
  };
  for (const { reponse, dit, qui } of repliques) for (const e of effetsDe(reponse.flow)) if (e.type === 'setFlag') noter(e.flag, dit, qui);
  for (const o of narratif.origines ?? []) for (const e of effetsDe(o.flow)) if (e.type === 'setFlag') noter(e.flag, `l’origine « ${o.titre} »`, null);
  for (const s of scenes) for (const c of s.encounters ?? []) for (const [suite, dit] of [[c.onVictory, 'une victoire'], [c.onDefeat, 'une défaite ou une fuite']] as const) for (const e of effetsDe(suite)) if (e.type === 'setFlag') noter(e.flag, `${dit} ${dit === 'une victoire' ? 'sur' : 'devant'} ${enListe((c.members ?? []).map((m) => ('entityId' in m && m.entityId ? nomDe(m.entityId.id) : 'l’adversaire')), 'et')}`, null);

  const laMarque = (marque: string, chez: string | null): string => {
    const [premiere, ...autres] = poses.get(marque) ?? [];
    if (!premiere) throw new Error(`manuel : rien ne pose la marque « ${marque} » qu'une condition attend`);
    const ou = premiere.qui && premiere.qui !== chez ? ` (${premiere.qui})` : '';
    return `${premiere.dit}${ou}${autres.length ? ' ou une autre voie' : ''}`;
  };
  /** Ce qu'exige `c`, dit à quelqu'un qui parle à `chez`. */
  const condition = (c: Condition, chez: string | null, non = false): string => {
    switch (c.kind) {
      case 'flag': {
        const [avant, apres] = [[] as string[], [] as string[]];
        for (const mot of c.expr.split(',').map((x) => x.trim())) (mot.startsWith('!') === non ? apres : avant).push(laMarque(mot.replace('!', ''), chez));
        return enListe([...(apres.length ? [`après ${enListe(apres, 'et')}`] : []), ...(avant.length ? [`avant ${enListe(avant, 'et')}`] : [])], non ? 'ou' : 'et');
      }
      case 'all': return enListe(c.of.map((x) => condition(x, chez, non)), non ? 'ou' : 'et');
      case 'any': return enListe(c.of.map((x) => condition(x, chez, non)), non ? 'et' : 'ou');
      case 'not': return condition(c.of, chez, !non);
      default: return humanizeCondition(c, narratif.etats, non, cat);
    }
  };

  /** Ce que fait `f`, une ligne par conséquence. */
  const consequences = (f: Flow, chez: string | null): string[] => {
    switch (f.kind) {
      case 'sequence': return f.etapes.flatMap((e) => consequences(e, chez));
      case 'si': {
        const [alors, sinon] = [consequences(f.alors, chez), f.sinon ? consequences(f.sinon, chez) : []];
        return [...(alors.length ? [`${enTete(condition(f.condition, chez))} : ${alors.join(' ; ')}`] : []), ...(sinon.length ? [`sinon : ${sinon.join(' ; ')}`] : [])];
      }
      case 'test': {
        const dit = (x: Flow, rien: string): string => consequences(x, chez).join(' ; ') || rien;
        const combine = combineDit(f, (x) => dit(x, 'rien'), cat);
        return [`**Test de ${testSkillLabel(f.test, cat) ?? 'Caractéristique'}, ${libelleDeDifficulte(f.test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat))}.** Réussi : ${dit(f.reussite, 'rien de plus')}.${combine ? ` ${combine.premiere} seule : ${combine.seule}. ${combine.seconde} seule : ${combine.autre}.` : ''} Raté : ${dit(f.echec, 'rien')}.`];
      }
      case 'effet': return effet(f.effet, chez);
      default: return [humanizeFlow(f, narratif.etats, cat)].filter(Boolean);
    }
  };
  const effet = (e: Extract<Flow, { kind: 'effet' }>['effet'], chez: string | null): string[] => {
    switch (e.type) {
      case 'setFlag': case 'sessionEnd': return [];
      case 'setObjective': return [`l’affaire *${e.titre}* s’écrit au carnet`];
      case 'clearObjective': { const t = e.id && titresDesAffaires.get(e.id); return t ? [`l’affaire *${t}* est close`] : []; }
      case 'revelerLesObjectifs': return ['les objectifs secrets se révèlent'];
      case 'giveTrapping': return [`on reçoit ${e.count && e.count > 1 ? `${e.count} × ` : ''}${'custom' in e && e.custom ? e.custom : refLabel('trappings', e.objet!, undefined, cat)}`];
      case 'startDialogue': return [`la suite se dit avec ${e.speakerId ? nomDe(e.speakerId.id) : chez ?? 'lui'}`];
      case 'startCombat': return ['**un combat**'];
      case 'openTavernGames': return ['une partie de dés'];
      case 'openMerchant': return ['l’échoppe s’ouvre'];
      case 'journal': return [];
      case 'poserAmbition': return [`l’Ambition devient *${narratif.ambitions?.find((a) => a.id === e.ambitionId)?.titre ?? e.ambitionId}*`];
      case 'engagerAGages': return ['un compagnon s’engage à gages'];
      case 'revealClue': return [`l’indice *${narratif.indices.find((i) => i.id === e.indiceId)?.titre ?? e.indiceId}* est découvert`];
      case 'ops': return e.ops.flatMap((o) => (o.op === 'money' && typeof o.montant === 'object' ? [`${(o.montant as { brass?: number }).brass! < 0 ? 'on perd' : 'on gagne'} ${formatMoney(fromBrass(Math.abs((o.montant as { brass?: number }).brass!)))}`]
        : o.op === 'px' ? [`${String(o.amount)} PX`]
          : o.op === 'ouvrirLePassage' ? ['le niveau suivant de la Carrière s’ouvre']
            : o.op === 'payerEnObjets' ? [`on donne ${o.count > 1 ? `${o.count} × ` : ''}${refLabel('trappings', o.objet as never, undefined, cat)}`]
              : [humanizeFlow({ kind: 'effet', effet: { ...e, ops: [o] } } as Flow, narratif.etats, cat)].filter(Boolean)));
      default: return [humanizeFlow({ kind: 'effet', effet: e }, narratif.etats, cat)].filter(Boolean);
    }
  };
  /** Ce qui ouvre, avance ou clôt une affaire : une origine, ou une réplique. */
  const ouvertures: { par: string; flow: Flow | undefined }[] = [
    ...(narratif.origines ?? []).map((o) => ({ par: `l’origine « ${o.titre} »`, flow: o.flow })),
    ...repliques.map((r) => ({ par: `${r.dit} (${r.qui}, ${r.lieu})`, flow: r.reponse.flow })),
  ];
  const titresDesAffaires = new Map(ouvertures.flatMap(({ flow }) => effetsDe(flow).flatMap((e) => (e.type === 'setObjective' ? [[e.id as string, e.titre] as const] : []))));

  const reponseEnLigne = (r: Reponse, rangs: ReadonlyMap<string, number>, chez: string): string => {
    const prix = r.price?.montant && 'brass' in r.price.montant ? `coûte ${formatMoney(fromBrass(r.price.montant.brass as number))}` : null;
    const offre = r.offre && lieux.flatMap((l) => l.services ?? []).find((x) => x.id === r.offre!.etablissement.id);
    const suites = [
      ...(r.flow ? consequences(r.flow, chez) : []),
      ...(offre ? [`${offre.offres?.find((o) => o.id === r.offre!.offre)?.label ?? 'ce que propose la maison'} (${offre.label})`] : []),
      ...(r.next ? [`allez au **${rangs.get(r.next.id)}**`] : []),
    ];
    const exige = [r.when ? condition(r.when, chez) : null, prix].filter(Boolean).join(' ; ');
    return `- ${cite(r.label)}${exige ? ` *(${exige})*` : ''}${suites.length ? ` : ${suites.join(' ; ')}` : ''}`;
  };
  const conversation = (s: Scene, p: Personne): string => {
    const conversations = conversationsDe(s, p);
    if (!conversations.length) return '';
    let rang = 0;
    return [`### ${[p.label, metierDe(p)].filter(Boolean).join(', ')}`, ...conversations.flatMap((d) => {
      const rangs = new Map(d.nodes.map((n) => [n.id as string, ++rang]));
      const entrees = [
        ...(d.reprises ?? []).map((r) => `- ${enTete(condition(r.when, p.label!))} : commencez au **${rangs.get(r.noeud.id)}**`),
        ...(d.reprises?.length ? [`- Sinon : commencez au **${rangs.get(d.start.id)}**`] : []),
      ];
      return [...(entrees.length ? [entrees.join('\n')] : []), ...d.nodes.flatMap((n) => [`**${rangs.get(n.id)}**\n\n${n.desc}`, n.choix.map((c) => reponseEnLigne(c, rangs, p.label!)).join('\n')])];
    })].join('\n\n');
  };

  const origines: Chapitre[] = (narratif.origines ?? []).length ? [{
    id: 'origines', partie: 'joueur', titre: 'Où commence votre histoire ?',
    corps: narratif.origines!.map((o) => [`### ${o.titre}`, `*${o.sousTitre ? `${o.sousTitre.texte}. ` : ''}${o.lieu ? `On commence ${contracter('à', nomDuLieu(o.lieu.id))}.` : ''}*`, o.desc, ...(o.when ? [`**Ouverte à qui remplit ceci :** ${condition(o.when, null)}.`] : ['**Ouverte à tous.**'])].join('\n\n')).join('\n\n'),
  }] : [];
  const ambitions: Chapitre[] = (narratif.ambitions ?? []).length ? [{
    id: 'ambitions', partie: 'joueur', titre: 'Que voulez-vous ?',
    corps: narratif.ambitions!.map((a) => [`### ${a.titre}`, a.desc, a.etapes.map((e) => `- ${e.desc}`).join('\n')].filter(Boolean).join('\n\n')).join('\n\n'),
  }] : [];
  const voyages = (l: Lieu): string => enListe((worldMap?.routes ?? []).flatMap((r) => (r.a.id === l.id ? [[r.b.id, kmDeLaRoute(worldMap!, r)] as const] : r.b.id === l.id ? [[r.a.id, kmDeLaRoute(worldMap!, r)] as const] : [])).map(([id, km]) => `${contracter('à', nomDuLieu(id))} (${km} km)`), 'et');
  const guide: Chapitre = {
    id: 'lieux', partie: 'joueur', titre: 'Les lieux et les gens',
    corps: lieux.map((l) => [
      `### ${l.label}`, scene(l.scene!.id).desc ?? '',
      scenesDuLieu(l).map((s, i) => {
        const gens = gensDe(s).map((p) => [p.label, metierDe(p)].filter(Boolean).join(', '));
        return gens.length ? `- **${i ? s.label : 'Dehors'}** : ${gens.join(' ; ')}` : '';
      }).filter(Boolean).join('\n'),
      voyages(l) ? `*De là, on va ${voyages(l)}.*` : '',
    ].filter(Boolean).join('\n\n')).join('\n\n'),
  };

  const PLUS_CITEES = 3;
  const dites = (rs: readonly string[]): string => {
    const uniques = [...new Set(rs)];
    return uniques.length > PLUS_CITEES + 1 ? `${uniques.slice(0, PLUS_CITEES).join(', ')}, ou ${uniques.length - PLUS_CITEES} autres répliques` : enListe(uniques, 'ou');
  };
  const affaires: Chapitre = {
    id: 'affaires', partie: 'solution', titre: 'Les affaires, du début à la fin',
    corps: [...titresDesAffaires.keys()].map((id) => {
      const etapes = ouvertures.flatMap(({ par, flow }) => effetsDe(flow).flatMap((e) => (e.type === 'setObjective' && e.id === id ? [{ par, but: e }] : [])));
      const fins = ouvertures.filter(({ flow }) => effetsDe(flow).some((e) => e.type === 'clearObjective' && e.id === id));
      const { titre, vers } = etapes[0].but;
      const homonymes = [...titresDesAffaires.values()].filter((x) => x === titre).length > 1 && vers && 'who' in vers && vers.who;
      return [`### ${titre}${homonymes ? `, ${nomDe(vers.who!)}` : ''}`,
        [...etapes.reduce((m, x) => {
          const cle = `${x.but.titre}\n${x.but.desc ?? ''}`;
          return m.set(cle, [...(m.get(cle) ?? []), x]);
        }, new Map<string, typeof etapes>()).values()].map((memes) => {
          const { titre, desc, vers } = memes[0].but;
          const ou = vers && 'lieu' in vers && vers.lieu ? ` Mène ${contracter('à', nomDuLieu(vers.lieu.id))}${vers.who ? `, voir ${nomDe(vers.who)}` : ''}.` : '';
          return `1. **${titre}**${desc ? ` : ${desc}` : ''} S’ouvre par ${dites(memes.map((x) => x.par))}.${ou}`;
        }).join('\n'),
        fins.length ? `**Elle se clôt par** ${dites(fins.map((x) => x.par))}.` : ''].filter(Boolean).join('\n\n');
    }).join('\n\n'),
  };
  const solutions: Chapitre[] = lieux.flatMap((l) => {
    const corps = scenesDuLieu(l).map((s, i) => {
      const dites = gensDe(s).map((p) => conversation(s, p)).filter(Boolean);
      return dites.length ? [`## ${i ? s.label : 'Dehors'}`, ...dites].join('\n\n') : '';
    }).filter(Boolean).join('\n\n');
    return corps ? [{ id: `solution-${l.id}`, partie: 'solution' as const, titre: l.label, corps }] : [];
  });
  const commandes: Chapitre = {
    id: 'commandes', partie: 'joueur', titre: 'Les commandes',
    corps: [...GESTES_DE_SCENE.map(({ geste, usage }) => `- **${geste}** : ${usage}`), ...Object.values(COMMANDES).map(({ touche, usage }) => `- **${touche}** : ${usage}`)].join('\n'),
  };
  return [commandes, ...origines, ...ambitions, guide, affaires, ...solutions];
}

/** Les chapitres du jeu dont `contenu` porte la campagne, sous sa composition. */
export const chapitresDuJeu = ({ campagnes, composition }: ContenuDUnJeu): Chapitre[] => chapitresDeLaCampagne(paquetDuJeu(campagnes[0]), composerLeJeu(composition));
