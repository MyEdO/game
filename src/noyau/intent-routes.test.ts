/**
 * #1051, #2724 — la POSSESSION d'un intent (`netOwnership.routeDe`), lue des déclarations de chaque module
 * (`tablesPosees().gestes`) et des flux de jet. `intentAllowedFor` est une lecture de cette route + le REPLI universel.
 *
 *  - une action déclarée par deux modules (`tablesDuJeu.gestesDisjoints`) ou sans déclaration ne compile pas ;
 *  - un verbe de jet n'est jamais une action déclarée : sa route vient de `FLOW_VERBS` ;
 *  - FRONTIÈRE route ⇄ repli : ce qui n'est pas routé tombe sur `repliUniversel`, dont la population
 *    est COMPTÉE ici (une route trop large déplacerait ce compte).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { routeDe } from './netOwnership';
import { NOM_DU_VERBE_DE_JET } from './flowVerbs';
import { verbesDInvite } from './intentionsDeSiege';
import type { GestesDe } from './classesDesActions';
import { poserLesTables } from './tablesPosees';
import { gestesDisjoints, tablesDuJeu } from './tablesDuJeu';

const TABLES = tablesDuJeu();
poserLesTables(TABLES);

const JET = Object.values(NOM_DU_VERBE_DE_JET);
const GESTES = Object.keys(TABLES.gestes);

describe('#2724 — la déclaration d’un module est totale sur les actions qu’il joue', () => {
  interface ActionsDUnModule { agir: (id: string) => void; designerLeSupport: () => void }

  it('une action sans déclaration, sans siège ou sans sujets ne compile pas', () => {
    const totale = { agir: { classe: 'invité', qui: 'arg0' }, designerLeSupport: { classe: 'local' } } as const satisfies GestesDe<ActionsDUnModule>;
    // @ts-expect-error `agir` n'est pas déclarée
    const sansDeclaration: GestesDe<ActionsDUnModule> = { designerLeSupport: { classe: 'local' } };
    // @ts-expect-error un geste `invité` dit le siège qui le joue
    const sansSiege: GestesDe<ActionsDUnModule> = { ...totale, agir: { classe: 'invité' } };
    // @ts-expect-error un geste `monde` dit ce qu'il touche
    const sansSujets: GestesDe<ActionsDUnModule> = { ...totale, agir: { classe: 'monde' } };
    expect([sansDeclaration, sansSiege, sansSujets]).toHaveLength(3);
  });

  it('une action que le module ne joue pas ne se déclare pas chez lui', () => {
    // @ts-expect-error `inconnue` n'est pas une action du module
    const enTrop = { agir: { classe: 'hôte' }, designerLeSupport: { classe: 'local' }, inconnue: { classe: 'hôte' } } as const satisfies GestesDe<ActionsDUnModule>;
    expect(Object.keys(enTrop)).toContain('inconnue');
  });

  it('une action que deux modules déclarent ne compile pas, et lève', () => {
    const unModule = { agir: { classe: 'hôte' } } as const;
    const unAutre = { observer: { classe: 'local' }, agir: { classe: 'local' } } as const;
    expect(gestesDisjoints(unModule, { observer: unAutre.observer })).toEqual({ ...unModule, observer: unAutre.observer });
    // @ts-expect-error `agir` est déclarée deux fois
    expect(() => gestesDisjoints(unModule, unAutre)).toThrow(/« agir »/);
  });
});

describe('#1051 — les familles de routes sont DISJOINTES', () => {
  it('aucun verbe de jet n’est une action déclarée par un module', () => {
    expect(JET.filter((v) => GESTES.includes(v))).toEqual([]);
    expect(JET.filter((v, i) => JET.indexOf(v) !== i), 'doublon parmi les verbes de jet').toEqual([]);
  });

  it('chaque verbe de jet et chaque geste `monde` a sa route', () => {
    const monde = GESTES.filter((v) => TABLES.gestes[v as keyof typeof TABLES.gestes].classe === 'monde');
    expect(monde.length).toBeGreaterThan(0);
    expect([...JET, ...monde].filter((v) => typeof routeDe(v)?.rule !== 'function')).toEqual([]);
  });
});

describe('#1051 — frontière route ⇄ REPLI universel', () => {
  it('le repli n’est PAS une route : il porte les gestes routés au propriétaire de ce qu’ils touchent', () => {
    const repli = [...verbesDInvite()].filter((a) => !routeDe(a)).sort();
    expect(repli, 'population du repli universel : chacun se route au propriétaire du tour actif (`effacerLApercu`, `desarmerLeMode`, les verbes de la barre de l’actif, l’approvisionnement d’une pièce), ou du mobile (`franchirLArete`) ; un geste qui entre au repli ou en sort se nomme ici').toEqual([
      'acheterUneAction', 'achever', 'aiderLEquipe', 'annulerLeDeplacement', 'approvisionnerLArme', 'approvisionnerLaPiece', 'armerLAttaque', 'armerLeMode', 'aspergerDEau', 'basculerLaPosture',
      'basculerLeModeDeTouche', 'basculerLeVol', 'calmerLaMonture', 'chanterLaChanson', 'decoller', 'desarmerLaPiece', 'desarmerLeMode', 'dirigerLaMonture', 'effacerLApercu', 'encourager', 'entrerEnFrenesie', 'eteindreLaCoque',
      'faireUnBattement', 'franchirLArete', 'gagnerLAvantage', 'lancerLAttaqueDeZone', 'manoeuvrerLeNavire', 'manoeuvrerSurSoi', 'mettreFinALEntrave', 'mettrePiedATerre',
      'monterEnSelle', 'perdreDeLAltitude', 'plonger', 'pousserLEngin', 'prendreDeLAltitude', 'prendreLActionDePlus', 'prendreLaDefensive', 'prendreLaStation', 'prendreLaVisee', 'quitterLeCombat', 'quitterLePoste',
      'ramasserLObjet', 'rechargerLArme', 'remonter', 'rompreLEngagement', 'seMettreATerre', 'sePoser', 'seRelever', 'secourirUnNoye', 'servirLePoste',
      'tenterDIntimider', 'tenterDeDesarmer', 'tenterDeDistraire', 'tenterUnCoup', 'terminerLeTour', 'transmettreLaProtection', 'transmettreLeMomentum', 'transmettreLeMomentumAuRang',
    ]);
    expect(routeDe('armerLeMode'), 'un geste de tour ordinaire ne se route pas').toBeUndefined();
  });

  // La population est DÉRIVÉE : repli et routés PARTITIONNENT l'allowlist. La Détermination se joue à la barre comme
  // sur la rangée d'une bande, un seul geste `depenserLaDetermination(porteur, …)`, qui est routé.
  it('la population du repli est DÉRIVÉE (partition de l’allowlist) et la Détermination est routée', () => {
    const routes = [...verbesDInvite()].filter((a) => !!routeDe(a));
    const repli = [...verbesDInvite()].filter((a) => !routeDe(a));
    expect(repli.length + routes.length, 'partition exacte de l’allowlist').toBe(verbesDInvite().size);
    expect(routeDe('depenserLaDetermination'), 'la Détermination est routée (#1117, #3612 L5)').toBeDefined();
  });

  it('un intent INCONNU n’a pas de route (il tombe sur le repli, jamais sur une route voisine)', () => {
    expect(routeDe('intentQuiNExistePas')).toBeUndefined();
  });

  it('toute route est celle d’un geste que l’invité envoie (`verbesDInvite`)', () => {
    expect([...JET, ...GESTES].filter((a) => routeDe(a) && !verbesDInvite().has(a)), 'route d’un geste que le réseau ne porte pas').toEqual([]);
  });
});

describe('#1051 — les Activités d’interlude sont routées par une clé explicite chacune', () => {
  it('chaque verbe d’Activité a sa route et part du siège invité', () => {
    for (const a of ['deposerALaBanque', 'commanderLObjet', 'solderLaFaveur'] as const) {
      expect(routeDe(a), `${a} : aucune route`).toBeDefined();
      expect(verbesDInvite().has(a)).toBe(true);
    }
  });
});

/**
 * DoD FALSIFIABLE — `intentAllowedFor` ne porte AUCUNE branche par nom d'intent : sa décision est la route, plus le repli.
 * LIMITE DÉCLARÉE : la garde est TEXTUELLE (elle lit le corps de la fonction dans le fichier), elle prouve l'absence de
 * branchement par nom, pas l'absence de toute logique.
 */
describe('#1051 — DoD : aucune branche par nom d’intent dans `intentAllowedFor`', () => {
  const corps = (): string => {
    const src = readFileSync(join(process.cwd(), 'src', 'noyau', 'netOwnership.ts'), 'utf8');
    const i = src.indexOf('export function intentAllowedFor(');
    expect(i, 'fonction introuvable — la garde ne mesure plus rien').toBeGreaterThan(0);
    return src.slice(i, src.indexOf('\n}', i) + 2);
  };

  it('le corps ne compare JAMAIS `action` à un littéral (ni regex sur `action`)', () => {
    const c = corps();
    expect(/action\s*[=!]==/.test(c), 'branche par nom d’intent résiduelle').toBe(false);
    expect(/test\(action\)|action\.(startsWith|match)/.test(c), 'branchement par forme du nom').toBe(false);
  });

  it('le corps tient en quelques lignes : une lecture de route + le repli', () => {
    expect(corps().split('\n').length).toBeLessThanOrEqual(6);
  });
});
