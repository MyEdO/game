// @vitest-environment jsdom
/** Le convertisseur du document de la version 2 (MyEdO/game#6549) : au chargement de la clé de la version 2 comme à
 *  l'import d'un fichier de la version 2, chaque rencontre nommée devient une scène sur l'arène vide où chacun de ses PNJ
 *  est posé à son camp et à son nombre, ennemi une fois sans camp écrit, son entité entière, gabarits compris ; le
 *  document se réécrit sous la clé de la version 3 et la clé de la version 2 s'efface. */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, fautesDeLEntite } from '../../../src/noyau';
import { entreesDuCodex, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { CLE_DU_STOCKAGE_V2 } from '../conversion-v2';
import { CLE_DU_STOCKAGE, FORMAT, type RencontreGardee } from '../mesPnj';
import { cat, choisir, ecrite, gardes, page, presser, recharger, rencontresGardees } from './page.testkit';

const profils = profilsDuBestiaire();
/** Un gabarit de créature qui ne requiert ni ne réserve rien, et un profil du bestiaire sans faute qu'il n'exclut pas. */
const def = entreesDuCodex('creatureTemplates').map((g) => entreeDe('creatureTemplates', g.id, cat)!).find((g) => !g.requiert && !g.seulement)!;
const gabarit = def.id;
const auGabarit = profilsDuBestiaire().find((p) => !def.exclut?.some((x) => x === p.id) && !fautesDeLEntite(personnageDuProfil(p.id, 'pnj-0'), cat).length)!.id;

/** Le PNJ du profil `rang` du bestiaire d'id `id` et de libellé `label`. */
const pnj = (rang: number, id: string, label: string): SceneEntity => ({ ...personnageDuProfil(profils[rang].id, id), label });
const ALLIE = pnj(0, 'pnj-allie', 'Allié de test');
const TRIPLE = pnj(1, 'pnj-triple', 'Ennemi triple');
const SANS_CAMP = pnj(2, 'pnj-sans-camp', 'Ennemi sans camp');

/** Le document de la version 2 où « Embuscade » range `ALLIE` allié une fois, `TRIPLE` ennemi trois fois, `SANS_CAMP`
 *  sans camp écrit et `gabarite` ennemi deux fois. */
const documentV2 = (gabarite: SceneEntity): string => JSON.stringify({
  format: FORMAT, version: 2, pnj: [
    { entite: ALLIE, rencontre: 'Embuscade', dansLeCamp: { camp: 'allies', fois: 1 } },
    { entite: TRIPLE, rencontre: 'Embuscade', dansLeCamp: { camp: 'ennemis', fois: 3 } },
    { entite: SANS_CAMP, rencontre: 'Embuscade' },
    { entite: gabarite, rencontre: 'Embuscade', dansLeCamp: { camp: 'ennemis', fois: 2 } },
  ],
});

/** Le PNJ gardé par la page sous un gabarit de créature appliqué par sa liste. */
function pnjAuGabarit(): SceneEntity {
  const racine = page();
  choisir(racine, 'profil', auGabarit);
  choisir(racine, 'ajouterGabarit', gabarit);
  return { ...ecrite(racine), id: 'pnj-gabarite', label: 'Ennemi au gabarit' };
}

/** Chaque membre de la rencontre qu'on lance de `r` : le libellé de son entité, son camp, les gabarits qu'elle porte. */
const membres = (r: RencontreGardee): [string | undefined, string, string[]][] =>
  r.scene.encounters.find((x) => x.id === r.combat)!.members!.map((m) => {
    const ent = r.scene.entities.find((x) => x.id === m.entityId.id);
    return [ent?.label, m.side === 'allie' ? 'allie' : 'ennemi', (ent?.combat?.gabarits ?? []).map((g) => g.id)];
  });
/** Les membres qu'« Embuscade » doit porter. */
const ATTENDUS: [string, string, string[]][] = [
  ['Allié de test', 'allie', []],
  ...Array.from({ length: 3 }, (): [string, string, string[]] => ['Ennemi triple', 'ennemi', []]),
  ['Ennemi sans camp', 'ennemi', []],
  ...Array.from({ length: 2 }, (): [string, string, string[]] => ['Ennemi au gabarit', 'ennemi', [gabarit]]),
];

beforeEach(() => localStorage.clear());

describe('le document de la version 2', () => {
  it('au chargement de sa clé, chaque PNJ est posé à son camp et à son nombre, gabarits compris ; le document passe sous la clé de la version 3 et la sienne s’efface', () => {
    const gabarite = pnjAuGabarit();
    localStorage.clear();
    localStorage.setItem(CLE_DU_STOCKAGE_V2, documentV2(gabarite));
    recharger();
    const [embuscade, ...autres] = rencontresGardees();
    expect([embuscade.nom, autres, [...membres(embuscade)].sort(), localStorage.getItem(CLE_DU_STOCKAGE_V2)]).toEqual(['Embuscade', [], [...ATTENDUS].sort(), null]);
    expect(gardes().map((p) => [p.entite, p.rencontre])).toEqual([ALLIE, TRIPLE, SANS_CAMP, gabarite].map((e) => [e, 'Embuscade']));
  }, 60_000);

  it('importé en fichier, il entre au document de la version 3 par la même conversion', async () => {
    const gabarite = pnjAuGabarit();
    const racine = page();
    presser(racine, 'voirMesPnj');
    const input = racine.querySelector<HTMLInputElement>('[data-a="importer"]')!;
    Object.defineProperty(input, 'files', { value: [new File([documentV2(gabarite)], 'pnj.json')], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.poll(() => racine.querySelector('.message[role="status"]')!.textContent).toBe('4 PNJ importé(s).');
    const [embuscade, ...autres] = rencontresGardees();
    expect([embuscade.nom, autres, [...membres(embuscade)].sort(), JSON.parse(localStorage.getItem(CLE_DU_STOCKAGE)!).version]).toEqual(['Embuscade', [], [...ATTENDUS].sort(), 3]);
  }, 60_000);
});
