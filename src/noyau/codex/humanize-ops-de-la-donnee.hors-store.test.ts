// LDB 40 l.58
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { humanizeCastBonus, humanizeFlowSentence } from './mots/flux';
import { humanizeCondition } from './mots/conditions';
import { humanizeOp } from './humanize';
import { t } from '../../i18n';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { miscastTableId, miscastTableRows, type MiscastSeverity } from '../../engine/miscast';
import { tirerAuDe } from '../../engine/miscast.testkit';
import { collectionDuCatalogue, regle } from '../../data/schemas/catalogue/catalogue';
import { file as fichierDesMaladies } from '../../data/schemas/defs/sante/maladies';
import { CHAR_KEYS } from '../../engine/types';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import { libelleEffet, type Flow } from '../../data/schemas/defs-scenes/effets';
import { walkFlow, type Condition, type EffectOp } from '../../engine/flowCore';

const CAT = catalogueDuProcessus();
const activities = collectionDuCatalogue('activities', CAT);
const mutations = collectionDuCatalogue('mutations', CAT);
const maneuvers = collectionDuCatalogue('maneuvers', CAT);
const trappings = collectionDuCatalogue('trappings', CAT);
const domains = collectionDuCatalogue('domains', CAT);
const spells = collectionDuCatalogue('spells', CAT);
const etats = collectionDuCatalogue('etats', CAT);
const talents = collectionDuCatalogue('talents', CAT);
const traits = collectionDuCatalogue('traits', CAT);
const groups = collectionDuCatalogue('groups', CAT);
const maladies = collectionDuCatalogue('maladies', CAT);
const symptoms = collectionDuCatalogue('symptoms', CAT);
const skills = collectionDuCatalogue('skills', CAT);
const creatures = collectionDuCatalogue('creatures', CAT);
const FAMILLES = new Set([
  'statusMod', 'removeTrait', 'deitySkillMod', 'suppressTalents', 'deityBan', 'prayerForAction', 'reduceToZero',
  'damageWornGear', 'transform', 'endTransform', 'diseaseTestMod', 'aggravateSymptom', 'grantSymptom',
]);

function opsDe(noeud: unknown, out: GameOp[] = []): GameOp[] {
  if (Array.isArray(noeud)) for (const x of noeud) opsDe(x, out);
  else if (noeud && typeof noeud === 'object') {
    const o = noeud as { op?: unknown };
    if (typeof o.op === 'string' && FAMILLES.has(o.op)) out.push(o as GameOp);
    for (const v of Object.values(noeud)) opsDe(v, out);
  }
  return out;
}

/** Les ops de chaque rangée des tables d'Incantation imparfaite et de Colère des dieux, tirées au dé FIGÉ sur la
 *  rangée, le lanceur à 3 Points de Péché. */
function opsDesContrecoups(): GameOp[] {
  return (['mineure', 'majeure', 'colere'] as MiscastSeverity[]).flatMap((gravite) =>
    miscastTableRows(miscastTableId(gravite, catalogueDuProcessus()), catalogueDuProcessus()).flatMap((rangee) => {
      const tire = tirerAuDe(gravite, rangee.min, CAT, { peche: gravite === 'colere' ? 0 : 3 });
      return opsDe([tire.ops, tire.targetOps]);
    }));
}
const OPS = [...opsDe([activities, mutations, maneuvers, CAT[fichierDesMaladies], trappings]), ...opsDesContrecoups()];

describe('humanizeOp — les ops de la donnée réelle', () => {
  it('chaque famille est portée par la donnée', () => {
    expect([...new Set(OPS.map((o) => o.op))].sort()).toEqual([...FAMILLES].sort());
  });

  it('chaque op se dit en une phrase résolue', () => {
    for (const o of OPS) {
      const texte = humanizeOp(o, CAT);
      expect(texte.length, JSON.stringify(o)).toBeGreaterThan(0);
      expect(texte, JSON.stringify(o)).not.toMatch(/\{|\}|undefined|NaN/);
    }
  });

  it('le sens du montant choisit le verbe : Standing perdu ou gagné, malus ou bonus aux Tests de maladie', () => {
    for (const o of OPS) {
      if (o.op === 'diseaseTestMod') {
        const verbe = o.amount >= 0 ? 'gagne' : 'subit';
        expect(humanizeOp(o, CAT).startsWith(t(`codex.op.modificateurDeTestDeMaladie.${verbe}`, { mod: '' }).split(' ')[0]), JSON.stringify(o)).toBe(true);
      }
      if (o.op === 'statusMod' && typeof o.amount === 'number' && !o.aComposer) {
        expect(humanizeOp(o, CAT).split(' ')[0], JSON.stringify(o)).toBe(o.amount < 0 ? 'perd' : 'gagne');
      }
    }
  });

  it('la DONNÉE livrée se lit : Fièvre (Grave) → Inconscient, fenêtre en minutes (LDB 20 l.164)', () => {
    const fievre = symptoms.find((s) => s.id === 'fievre')!;
    const op = (fievre.passiveBySeverity?.grave ?? []).find((o) => o.op === 'condition') as GameOp;
    expect(op, 'la Fièvre (Grave) ne porte plus l’Inconscient en passif').toBeTruthy();
    const dit = humanizeOp(op, CAT);
    expect(dit).toContain("gagne l'État *Inconscient*");
    expect(dit).toContain(`${regle('maladie-conscience-determination-minutes', CAT)} minutes`);
  });
});

const AUCUN_ETAT: readonly EtatDeclare[] = [];

/** Ids KEBAB (multi-segment) connus des registres : « en-flammes », « magie-des-arcanes »,
 *  « force-mentale »… — jamais un mot français de prose (« peut-être »). Une sortie JOUEUR qui en
 *  contient un a laissé fuir un id BRUT. */
const ENTREES = [...etats, ...talents, ...traits, ...groups, ...maladies, ...symptoms, ...skills, ...creatures];
/** Un mot composé d'un nom d'entrée (« À sang-froid ») s'écrit comme un id sans en être la fuite. */
const NOMS = ENTREES.map((x) => x.label.toLowerCase());
const KEBAB_IDS: string[] = ENTREES.map((x): string => x.id).concat(CHAR_KEYS)
  .filter((id) => id.includes('-') && !NOMS.some((nom) => nom.includes(id)));

const firstKebab = (s: string): string | undefined => KEBAB_IDS.find((id) => s.includes(id));

/** Conditions (nœuds `si`, `when`/`difficultyBy` des `test`) d'un Flow. */
function collectConditions(flow: Flow): Condition[] {
  const out: Condition[] = [];
  walkFlow(flow, (n) => {
    if (n.kind === 'si') out.push(n.condition);
    if (n.kind === 'test') { if (n.test.when) out.push(n.test.when); for (const d of n.test.difficultyBy ?? []) out.push(d.when); }
  });
  return out;
}

/** GameOps des feuilles EffectOp d'un Flow (hors `narrative` — prose verbatim, pas un id). */
function collectOps(flow: Flow): GameOp[] {
  const out: GameOp[] = [];
  walkFlow(flow, (n) => {
    if (n.kind !== 'effet') return;
    const e = n.effet as EffectOp;
    if (e && e.type === 'ops') for (const o of e.ops) if (o.op !== 'narrative') out.push(o);
  });
  return out;
}

describe('humanize — registre JOUEUR', () => {
  it('ce qu’un choix de scène note pour elle seule ne se dit pas', () => {
    const drapeau: Flow = { kind: 'effet', effet: { type: 'setFlag', flag: 'porte-ouverte', value: true } } as Flow;
    expect(humanizeFlowSentence(drapeau, AUCUN_ETAT, CAT)).toBe('');
  });

  it('rend le rider du Domaine du Feu en phrase lisible (sans →, sans NON(, sans id brut)', () => {
    const feu = domains.find((d) => d.id === 'feu')!;
    const phrase = humanizeFlowSentence(feu.effects![0].flow as Flow, AUCUN_ETAT, CAT);
    // Lisible : État et Talent en libellé.
    expect(phrase).toContain('En flammes');
    expect(phrase).toContain('Magie des Arcanes (Feu)');
    expect(phrase).toContain('adversaire');
    expect(phrase).toContain('ne possède pas');
    // Aucune fuite technique.
    expect(phrase).not.toContain('→');
    expect(phrase).not.toContain('->');
    expect(phrase).not.toContain('NON(');
    expect(firstKebab(phrase)).toBeUndefined();
  });

  it('op `fall` : la CHUTE dit sa table, jamais son id de table (#1657, MDG 70 l.27)', () => {
    const chute = humanizeOp({ op: 'fall', hauteur: { table: { id: 'tomberDuGreement' } } }, CAT);
    // MDG 70 l.27, l.33-37
    expect(chute).toBe(
      'tombe de la hauteur que dit « Tomber du gréement » (Gréement 1d10/2d10/3d10 m, Nid-de-pie 12/25/40 m, selon la Taille du bateau)',
    );
    expect(chute, 'l’id de table a fui à l’écran').not.toContain('tomberDuGreement');
    expect(chute, 'un id de station a fui à l’écran').not.toContain('nid-de-pie ');
    expect(() => humanizeOp({ op: 'fall', hauteur: { table: { id: 'tomberDeLaLune' } } }, CAT), 'une table inconnue lève en se nommant (#3065)').toThrow('tomberDeLaLune');
  });

  it('humanizeCastBonus : français JOUEUR, sans jargon ni Markdown (contexte plein texte)', () => {
    const feu = domains.find((d) => d.id === 'feu')!;
    expect(humanizeCastBonus(feu.castBonus!, CAT)).toBe('+10 par cible affectée par En flammes, dans un rayon du Bonus de Force Mentale en mètres');
  });
});

describe('humanize — GARDE structurelle (toutes les données réelles)', () => {
  it('domaines : humanize ne jette jamais et ne fuit aucun id/→ brut', () => {
    for (const d of domains) {
      for (const e of d.effects ?? []) {
        const flow = e.flow as Flow;
        const full = humanizeFlowSentence(flow, AUCUN_ETAT, CAT);
        expect(full, `${d.id}: →/->/NON(`).not.toMatch(/→|->|NON\(/);
        for (const c of collectConditions(flow)) {
          const s = humanizeCondition(c, AUCUN_ETAT, false, CAT);
          expect(firstKebab(s), `${d.id} cond « ${s} »`).toBeUndefined();
        }
        for (const o of collectOps(flow)) {
          const s = humanizeOp(o, CAT);
          expect(firstKebab(s), `${d.id} op ${o.op} « ${s} »`).toBeUndefined();
        }
      }
      if (d.castBonus) expect(firstKebab(humanizeCastBonus(d.castBonus, CAT)), d.id).toBeUndefined();
      for (const o of (d.casterOps ?? []) as GameOp[]) {
        if (o.op === 'narrative') continue;
        expect(firstKebab(humanizeOp(o, CAT)), `${d.id} casterOp ${o.op}`).toBeUndefined();
      }
    }
  });

  it('sorts : humanize ne jette jamais et ne fuit aucun id/→ brut', () => {
    for (const s of spells) {
      const flow = s.effects as Flow | undefined;
      if (!flow) continue;
      // Les `narrative` (prose VERBATIM) peuvent porter un « → » de source → l'arbre si/test (le VRAI
      // risque « → » d'atelier) est couvert par la garde des DOMAINES (sans narrative). Ici : pas de
      // « NON( » structurel, et aucun id kebab par condition/op.
      const full = humanizeFlowSentence(flow, AUCUN_ETAT, CAT);
      expect(full, `${s.id}: NON(`).not.toContain('NON(');
      for (const c of collectConditions(flow)) {
        const str = humanizeCondition(c, AUCUN_ETAT, false, CAT);
        expect(firstKebab(str), `${s.id} cond « ${str} »`).toBeUndefined();
      }
      for (const o of collectOps(flow)) {
        const str = humanizeOp(o, CAT);
        expect(firstKebab(str), `${s.id} op ${o.op} « ${str} »`).toBeUndefined();
      }
    }
  });
});

it('un Effet qui n’est pas une liste d’opérations se dit par son libellé, jamais par son type', () => {
  const flow: Flow = { kind: 'effet', effet: { type: 'givePossession', nature: 'bete', possession: { id: 'chat-doue', type: 'creature' } } };
  expect(humanizeFlowSentence(flow, [], CAT)).toBe(libelleEffet('givePossession'));
});

it.each([
  ['horreurs-noires', /pour tous ceux qui la voient, .*6 DR, tombe sous Peur 4 .*4 DR, tombe sous Peur 3 .*2 DR, tombe sous Peur 2 .*tombe sous Peur 1/],
  ['cendre-et-poussiere', /vortex.*pour tous ceux qui la voient, .*4 DR, tombe sous Peur 2/],
])('%s : sa zone dit ce qu’éprouve qui la voit, vortex ou non (VDM 51 l.136 ; VDM 57 l.66)', (id, dite) => {
  const lues: string[] = [];
  walkFlow(spells.find((s) => s.id === id)!.effects as Flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') lues.push(...n.effet.ops.map((op) => humanizeOp(op, CAT))); });
  expect(lues.join(' ')).toMatch(dite);
});
