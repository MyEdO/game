// @vitest-environment jsdom
/** L'export d'un PNJ pour le système « wfrp4e » de Foundry VTT : l'acteur rend les valeurs de la fiche. MyEdO/game#7946 */
import { beforeEach, describe, expect, it } from 'vitest';
import { auProfil, auRangDuTalent, ficheDuPersonnage, personnageDuProfil } from '../atelier';
import { avecLesSorts } from '../magie';
import { acteurFoundry, type ActeurFoundry, type ObjetFoundry } from '../foundry';
import type { FicheDuPorteur, SceneEntity } from '../../../src/noyau';
import { ficheDuNoyau, page, choisir, ecrite, presser } from './page.testkit';

beforeEach(() => localStorage.clear());

const exporte = (ent: SceneEntity): { a: ActeurFoundry; f: FicheDuPorteur } => ({ a: acteurFoundry(ent, { biographie: ['Garde du pont'], notes: 'Corrompu' })!, f: (ficheDuPersonnage(ent) as { fiche: FicheDuPorteur }).fiche });
const deType = (a: ActeurFoundry, type: string) => a.items.filter((x) => x.type === type);
const valeur = (x: ObjetFoundry, cle: string) => (x.system[cle] as { value: unknown }).value;
const ORDRE = ['ws', 'bs', 's', 't', 'i', 'ag', 'dex', 'int', 'wp', 'fel'];
type Caracs = Record<string, { initial: number; advances: number; modifier: number }>;
const total = (a: ActeurFoundry, cle: string) => { const c = (a.system.characteristics as Caracs)[cle]; return c.initial + c.advances + c.modifier; };

describe('acteurFoundry', () => {
  const carriere = (parcours: Record<string, number>) => auProfil(personnageDuProfil('humain'), 'humain', parcours);

  it('un PNJ de carrière : ses Caractéristiques, Compétences, Blessures et charge sont celles de sa fiche', () => {
    const { a, f } = exporte(carriere({ 'patrouilleur-routier': 2 }));
    expect([a.type, a.name]).toEqual(['npc', f.nom]);
    expect(ORDRE.map((k) => total(a, k))).toEqual(f.caracteristiques.map((c) => c.valeur));
    for (const c of f.competences) {
      const x = deType(a, 'skill').find((s) => s.name === c.libelle)!;
      expect(total(a, valeur(x, 'characteristic') as string) + (valeur(x, 'advances') as number) + (valeur(x, 'modifier') as number), c.libelle).toBe(c.valeur);
    }
    expect(deType(a, 'talent').map((x) => [x.name, valeur(x, 'advances')])).toEqual(f.talents.map((t) => [t.libelle, t.fois]));
    const { status, settings } = a.system as { status: { wounds: { max: number }; encumbrance: { max: number } }; settings: unknown };
    expect(status.wounds.max).toBe(f.blessures[1]);
    const charge = a.items.reduce((n, x) => n + (x.type !== 'money' && x.system.location && !valeur(x, 'location') ? (valeur(x, 'encumbrance') as number) * (valeur(x, 'quantity') as number) : 0), 0);
    expect(status.encumbrance.max).toBeGreaterThanOrEqual(charge - deType(a, 'armour').filter((x) => valeur(x, 'equipped')).length);
    expect(settings).toEqual({ autoCalc: { wounds: false, encumbrance: false } });
  });

  it('chaque objet a un identifiant de seize signes, unique ; un objet rangé nomme son contenant', () => {
    const { a, f } = exporte(carriere({ chasseur: 3 }));
    expect(a.items.every((x) => /^[a-zA-Z0-9]{16}$/.test(x._id))).toBe(true);
    expect(new Set(a.items.map((x) => x._id)).size).toBe(a.items.length);
    for (const p of f.possessions.filter((x) => x.contenant)) {
      const range = a.items.find((x) => x.name === p.libelle && x.system.location && valeur(x, 'location'))!;
      expect(a.items.find((x) => x._id === valeur(range, 'location'))?.name).toBe(p.contenant!.nom);
    }
  });

  it('un Soldat du bestiaire : ses armes portent leurs Dégâts et leurs Atouts, sans doubler son Trait Arme', () => {
    const { a, f } = exporte(personnageDuProfil('soldat-mercenaire-aguerri'));
    expect(deType(a, 'trait')).toEqual([]);
    const bouclier = deType(a, 'weapon').find((x) => x.name === 'Bouclier')!;
    expect([valeur(bouclier, 'damage'), valeur(bouclier, 'weaponGroup'), valeur(bouclier, 'reach')]).toEqual([String(f.armes.find((x) => x.libelle === 'Bouclier')!.profil.degats!.total), 'basic', 'vshort']);
    expect(valeur(bouclier, 'qualities')).toEqual([{ name: 'shield', value: 2 }, { name: 'defensive' }]);
    expect(valeur(bouclier, 'flaws')).toEqual([{ name: 'undamaging' }]);
    expect(deType(a, 'weapon').find((x) => x.name === 'Arbalète')!.system).toMatchObject({ range: { value: '60' }, ammunitionGroup: { value: 'crossbow' }, modeOverride: { value: 'ranged' } });
    expect(deType(a, 'armour').find((x) => x.name === 'Cotte de mailles')!.system.AP).toEqual({ head: 0, lArm: 2, rArm: 2, body: 2, lLeg: 0, rLeg: 0 });
  });

  it('un Troll : son Trait Arme fait les Dégâts imprimés, sa Taille est Grande', () => {
    const { a } = exporte(personnageDuProfil('troll'));
    const arme = deType(a, 'trait').find((x) => x.name === 'Arme')!;
    const attaque = arme.system.attack as { type: string; damage: { value: number; characteristic: string } };
    expect([attaque.type, attaque.damage.value + Math.floor(total(a, 's') / 10), valeur(arme, 'specification')]).toEqual(['melee', 9, '9']);
    expect(deType(a, 'trait').find((x) => x.name === 'Taille')!.system.specification).toEqual({ value: 'Grande' });
    expect((a.system.details as { size: unknown }).size).toEqual({ value: 'lrg' });
  });

  it('un lanceur : ses sorts portent leur Domaine et leur NI, ses prières leur sorte', () => {
    const sorcier = exporte(avecLesSorts(auRangDuTalent(carriere({ sorcier: 2 }), { id: 'magie-mineure' }, 1), ['choc']));
    expect(deType(sorcier.a, 'spell').map((x) => x.name)).toEqual(sorcier.f.sorts.map((x) => x.libelle));
    expect(deType(sorcier.a, 'spell').some((x) => (valeur(x, 'lore') as string[])[0] === 'petty')).toBe(true);
    const pretre = exporte(carriere({ pretre: 2 }));
    expect(deType(pretre.a, 'prayer').map((x) => x.name)).toEqual(pretre.f.prieres.map((x) => x.libelle));
    expect(deType(pretre.a, 'prayer').some((x) => valeur(x, 'type') === 'blessing')).toBe(true);
  });
});

it('« Exporter pour Foundry » télécharge l’acteur de la fiche ouverte', async () => {
  const creer = URL.createObjectURL;
  let fichier: Promise<string> | undefined;
  URL.createObjectURL = (b: Blob | MediaSource) => { fichier = (b as Blob).text(); return 'blob:'; };
  try {
    const racine = page();
    choisir(racine, 'profil', 'troll');
    presser(racine, 'exporterPourFoundry');
    await expect.poll(() => racine.querySelector('#toast')!.textContent).toContain('Fichier téléchargé');
    const acteur = JSON.parse(await fichier!) as ActeurFoundry;
    expect([acteur.name, acteur.type]).toEqual([ficheDuNoyau(ecrite(racine)).nom, 'npc']);
  } finally {
    URL.createObjectURL = creer;
  }
});
