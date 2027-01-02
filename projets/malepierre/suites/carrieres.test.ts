/** LES CARRIÈRES DE MALEPIERRE (MyEdO/game#7875) : chaque Compétence et chaque Talent qu'elles offrent servent dans la campagne, chaque
 *  objet de leurs rangs s'y achète, et leurs plans remplissent les cases de chaque rang. CRB 018 l.19-27 ; CRB 048 l.45 */
import { afterEach, describe, expect, it } from 'vitest';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { MINUTES_PER_DAY } from '../../../src/engine/clock';
import { ventesDesObjets } from '../../../src/noyau/achatsEnVue';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { entite } from '../../../src/hote/elements';
import { paragraphes, presentationDeLaPage } from '../../../src/hote/presentation';
import { PROFILS } from '../contenu';
import { IDS_DES_BANDES as BANDES, LIVRE } from '../livre';
import { JEU } from '../partie';
import { ouvrirLaCampagne } from './bandes.testkit';

type Ref = { id: string; spec?: string; choix?: string[] };
type Dotation = { id?: string; lot?: Ref[]; of?: Dotation[] };
interface Rang { carriere: { id: string }; niveau: number; skills: Ref[]; talents: Ref[]; characteristics: string[]; trappings: Dotation[] }
interface Plan { id: string; carriere: { id: string }; talents: Record<string, Ref[]>; skills: Record<string, Ref[]>; characteristics: Record<string, string[]>; equipement: Record<string, Ref[]> }

const lu = <T>(x: unknown): T => x as T;
/** Les carrières que la campagne écrit pour les bandes qui se disputent Mordheim. */
const DES_BANDES = lu<{ id: string; desc: string; factions?: string[] }[]>(LIVRE['careers.json']).filter((c) => c.factions?.some((f) => (BANDES as readonly string[]).includes(f)));
const CARRIERES = DES_BANDES.map((c) => c.id);
const RANGS = lu<Rang[]>(LIVRE['careerLevels.json']).filter((r) => CARRIERES.includes(r.carriere.id));
const PLANS = lu<Plan[]>(LIVRE['plans-de-carriere.json']).filter((p) => CARRIERES.includes(p.carriere.id));
const SEUILS = [10, 12, 14];

/** Ce que demandent les combats, les poursuites, le marché, le camp et les ruines, quels que soient les lieux. */
const DU_JEU = [
  'corps-a-corps', 'projectiles', 'esquive', 'calme', 'resistance', 'intimidation', 'commandement', 'charme', 'athletisme', 'escalade', 'discretion', 'perception',
  'pistage', 'piegeage', 'guerison', 'soin-aux-animaux', 'focalisation', 'langue', 'priere', 'dressage', 'marchandage', 'evaluation', 'ragot',
];
/** Ce que demandent les fouilles : la Compétence de chacun de leurs Tests. */
const desFouilles = (x: unknown): string[] => (Array.isArray(x) ? x.flatMap(desFouilles) : x && typeof x === 'object'
  ? Object.entries(x).flatMap(([cle, v]) => (cle === 'skill' ? [(v as Ref).id] : desFouilles(v))) : []);
const SERVENT = new Set([...DU_JEU, ...desFouilles(LIVRE['activities.json'])]);
const SANS_EMPLOI = ['savoir-vivre', 'discret', 'sixieme-sens', 'lire-ecrire', 'sens-aiguise', 'visions-sacrees', 'insignifiant', 'maitrise-des-des', 'artiste', 'magnum-opus', 'linguistique', 'faire-la-manche'];

const objets = (d: Dotation): string[] => (d.of ? d.of.flatMap(objets) : d.lot ? d.lot.map((x) => x.id) : [d.id!]);

const ouvertes: PartieDeLHote[] = [];
afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });

it.each(BANDES)('« %s » n’a que des carrières de la campagne, de quatre rangs chacune', (bande) => {
  const siennes = DES_BANDES.filter((c) => c.factions!.includes(bande)).map((c) => c.id);
  const recrues = PROFILS[`recrues-${bande}`]!.recrues.flatMap((r) => ('carriere' in r && r.carriere ? [r.carriere as string] : []));
  expect(recrues.filter((c) => !siennes.includes(c))).toEqual([]);
  expect(siennes.map((id) => RANGS.filter((r) => r.carriere.id === id).length)).toEqual(siennes.map(() => 4));
});

describe.each(CARRIERES)('la carrière « %s »', (id) => {
  const rangs = RANGS.filter((r) => r.carriere.id === id);
  it('n’offre que des Compétences et des Talents qui servent', () => {
    expect(rangs.flatMap((r) => r.skills.map((s) => s.id)).filter((s) => !SERVENT.has(s))).toEqual([]);
    expect(rangs.flatMap((r) => r.talents.map((t) => t.id)).filter((t) => SANS_EMPLOI.includes(t))).toEqual([]);
  });
});

it('chaque carrière de la campagne s’ouvre sur sa propre accroche, non sur celle de sa classe', () => {
  const catalogue = composerLeJeu(JEU.composition);
  const propos = ({ id, desc }: (typeof DES_BANDES)[number]) => presentationDeLaPage({ collection: 'careers', id }, entite(id, '', paragraphes(desc)), catalogue).elements.find((x) => x.id === 'propos');
  expect(DES_BANDES.filter((c) => { const l = propos(c); return l?.type !== 'ligne' || l.texte !== c.desc.split('\n\n')[0]; }).map((c) => c.id)).toEqual([]);
});

it.each(PLANS.map((p) => [p.id, p] as const))('le plan « %s » reste dans sa carrière et remplit les cases de chaque rang', (_, p) => {
  const rangs = RANGS.filter((r) => r.carriere.id === p.carriere.id);
  for (const n of [1, 2, 3, 4]) {
    const offerts = rangs.filter((r) => r.niveau <= n);
    expect(p.talents[n].map((t) => t.id).filter((t) => !offerts.some((r) => r.talents.some((x) => x.id === t))), `Talents du rang ${n}`).toEqual([]);
    expect(p.characteristics[n].filter((c) => !offerts.some((r) => r.characteristics.includes(c))), `Caractéristiques du rang ${n}`).toEqual([]);
    expect(p.skills[n].filter((s) => !offerts.some((r) => r.skills.some((x) => x.id === s.id && (x.choix ? x.choix.includes(s.spec!) : x.spec === s.spec)))), `Compétences du rang ${n}`).toEqual([]);
    if (n === 4) continue;
    const voulus = new Set(Object.entries(p.equipement).flatMap(([rang, objets]) => (Number(rang) <= n + 1 ? objets.map((x) => x.id) : [])));
    const possessions = rangs.find((r) => r.niveau === n + 1)!.trappings.filter((d) => objets(d).some((o) => voulus.has(o))).length;
    expect(p.talents[n].length + p.skills[n].length + p.characteristics[n].length + possessions, `cases du rang ${n}`).toBeGreaterThanOrEqual(SEUILS[n - 1]);
  }
});

it.each(BANDES)('la cité vend à « %s » chaque objet des rangs de ses carrières, une semaine ou l’autre', (bande) => {
  const siennes = DES_BANDES.filter((c) => c.factions!.includes(bande)).map((c) => c.id);
  const manquent = new Set(RANGS.filter((r) => siennes.includes(r.carriere.id)).flatMap((r) => r.trappings.flatMap(objets)));
  const o = ouvrirLaCampagne(1, [bande]);
  ouvertes.push(o);
  const s = o.partie.etat();
  for (let semaine = 0; semaine < 12 && manquent.size; semaine++) {
    const alors = { ...s, gameTime: s.gameTime + semaine * 7 * MINUTES_PER_DAY };
    for (const [id, ventes] of ventesDesObjets(alors, s.compagnieDuGroupe, new Set(manquent))) if (ventes.length) manquent.delete(id);
  }
  expect([...manquent]).toEqual([]);
}, 120_000);
