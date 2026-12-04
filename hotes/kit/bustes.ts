/**
 * Les bustes du kit (#5236), chacun un `<svg>` rendu que `portrait` (`./kit`) encadre : la silhouette prend la teinte
 * du camp, ses détails sombres la classe `.s`, clairs la classe `.c` (`portraits.css`). La planche du kit et les
 * maquettes (`Kit.BUSTES`) les lisent.
 */
const buste = (corps: string) => `<svg viewBox="0 0 78 90" preserveAspectRatio="xMidYMax slice">${corps}</svg>`;
const BASE = '<path d="M14 90c0-18 8-26 20-28l-2-8c-6-5-8-16-4-24 4-7 18-7 22 0 4 8 2 19-4 24l-2 8c12 2 20 10 20 28z"/>';
const MIRA = buste(`${BASE}<path d="M22 40c-3-17 5-29 17-29s20 12 17 29c4 10 4 22 2 33l-8-6c2-10 1-20-3-27-4-5-12-5-16 0-4 7-5 17-3 27l-8 6c-2-11-2-23 2-33z" class="s"/>`);

export const BUSTES = {
  ilyanwe: buste('<path d="M16 90c0-17 7-25 19-27l-2-8c-6-5-8-15-5-23 3-8 19-8 22 0 3 8 1 18-5 23l-2 8c12 2 19 10 19 27z"/><path d="M25 37l-10-10 10 3zM53 37l10-10-10 3z"/><path d="M21 41c-3-17 5-30 18-30s21 13 18 30c4 10 5 23 3 36l-9-7c2-10 1-21-3-28-4-5-14-5-18 0-4 7-5 18-3 28l-9 7c-2-13-1-26 3-36z" class="s"/>'),
  berta: buste('<path d="M14 90c0-18 8-26 20-28l-2-8c-6-5-8-16-4-24 4-7 18-7 22 0 4 8 2 19-4 24l-2 8c12 2 20 10 20 28z"/><path d="M24 31c0-12 7-19 15-19s15 7 15 19c-10-5-20-5-30 0z" class="s"/><path d="M52 33c7 9 7 22 2 33l-6-3c4-10 4-19-1-27z" class="s"/>'),
  gobelin: buste('<path d="M18 90c0-14 8-20 17-22l-1-5c-8-4-11-13-8-21 3-8 23-8 26 0 3 8 0 17-8 21l-1 5c9 2 17 8 17 22z"/><path d="M27 45L5 34l20 21zM51 45l22-11-20 21z"/><path d="M24 47c-2-16 5-27 15-31 10 4 17 15 15 31-10-6-20-6-30 0z" class="s"/>'),
  orc: buste('<path d="M4 90c0-22 11-30 25-32l-1-6c-8-5-11-17-7-26 4-9 32-9 36 0 4 9 1 21-7 26l-1 6c14 2 25 10 25 32z"/><path d="M21 33c7-6 29-6 36 0l-3 5c-9-4-21-4-30 0z" class="s"/><path d="M29 54l-2-11 6 8zM49 54l2-11-6 8z" class="c"/>'),
  cheval: buste('<path d="M10 90c0-24 6-38 18-46l-6-20 9 6c4-8 10-12 18-12l2-12 7 13c8 6 13 16 14 28l-12 10-8-10c-4 6-5 14-3 22l6 21z"/><path d="M33 22c-2 14 0 26 6 36l-9 6c-6-12-7-26-3-40z" class="s"/>'),
  bjorn: buste(`${BASE}<path d="M24 31c0-12 7-19 15-19s15 7 15 19c-10-5-20-5-30 0z" class="s"/>`),
  mira: MIRA,
  aldric: buste(`${BASE}<path d="M25 30c0-11 6-18 14-18s14 7 14 18c-9-4-19-4-28 0z" class="s"/><path d="M25 27c9-4 19-4 28 0v5c-9-4-19-4-28 0z" class="c"/>`),
  greta: buste(`${BASE}<circle cx="39" cy="8" r="6.500" class="s"/><path d="M24 33c-1-13 6-21 15-21s16 8 15 21c-4-7-9-10-15-10s-11 3-15 10z" class="s"/>`),
  hote: buste(`${BASE}<path d="M22 34c-2-14 6-23 17-23s19 9 17 23c-3-8-9-12-17-12s-14 4-17 12z" class="s"/><circle cx="39" cy="9" r="5" class="s"/>`),
  docteur: buste(`${BASE}<path d="M21 28h36l-3 6H24zM27 28c0-11 5-17 12-17s12 6 12 17z" class="s"/>`),
  brasseur: buste('<path d="M8 90c0-20 10-27 24-29l-1-7c-7-5-9-17-5-25 4-8 22-8 26 0 4 8 2 20-5 25l-1 7c14 2 24 9 24 29z"/><path d="M25 30c0-10 6-16 14-16s14 6 14 16c-9-3-19-3-28 0z" class="s"/>'),
  batelier: buste(`${BASE}<path d="M18 30h42l-2 5H20zM25 30c1-12 6-18 14-18s13 6 14 18z" class="s"/>`),
  cocher: buste(`${BASE}<path d="M17 27h44v4H17zM27 27V13h24v14z" class="s"/>`),
  drapier: buste(`${BASE}<path d="M22 31c0-13 8-20 17-20s17 7 17 20c-5-5-11-7-17-7s-12 2-17 7z" class="s"/><path d="M22 30h34v4H22z" class="s"/>`),
  gustav: buste('<path d="M6 90c0-21 11-28 25-30l-1-6c-8-5-10-18-6-27 4-9 26-9 30 0 4 9 2 22-6 27l-1 6c14 2 25 9 25 30z"/><path d="M24 30c1-4 3-7 6-9-3 4-4 7-4 11zM54 30c-1-4-3-7-6-9 3 4 4 7 4 11z" class="s"/><path d="M30 48c6 4 12 4 18 0-2 6-16 6-18 0z" class="s"/>'),
  astrid: buste(`${BASE}<path d="M21 26c1-9 9-15 20-14 9 1 15 6 14 13-11-3-23-3-34 1z" class="s"/><path d="M23 34c-1 8 0 16 2 22l5-3c-2-7-2-13 0-19zM55 34c1 8 0 16-2 22l-5-3c2-7 2-13 0-19z" class="s"/>`),
  /* les voyageurs à recruter de la nouvelle partie ; Wanda porte le buste de Mira */
  kirsten: buste(`${BASE}<path d="M23 36c-3-15 5-25 16-25s19 10 16 25l-3 8c1-9-1-17-4-20-5-4-13-4-18 0-3 3-5 11-4 20z" class="s"/>`),
  harbull: buste('<path d="M16 90c0-15 8-21 19-23l-1-6c-8-4-11-14-7-22 4-8 20-8 24 0 4 8 1 18-7 22l-1 6c11 2 19 8 19 23z"/><path d="M24 40c-3-13 4-22 15-22s18 9 15 22c-2-7-8-10-15-10s-13 3-15 10z" class="s"/>'),
  sigrid: buste(`${BASE}<path d="M22 34c-2-14 6-23 17-23s19 9 17 23c-3-8-9-12-17-12s-14 4-17 12z" class="s"/><path d="M36 13h6v12h-6zM31 17h16v4H31z" class="c"/>`),
  malmir: buste('<path d="M16 90c0-17 7-25 19-27l-2-8c-6-5-8-15-5-23 3-8 19-8 22 0 3 8 1 18-5 23l-2 8c12 2 19 10 19 27z"/><path d="M25 37l-10-10 10 3zM53 37l10-10-10 3z"/><path d="M24 30c0-12 7-19 15-19s15 7 15 19c-10-5-20-5-30 0z" class="s"/>'),
  wanda: MIRA,
  /* les possessions : le navire, la bête, le véhicule */
  navire: buste('<path d="M6 66h66l-9 17H16z"/><path d="M37 12h4v54h-4z"/><path d="M13 23c17 5 35 5 52 0 3 12 3 25-1 35-17 5-33 5-50 0-4-10-4-23-1-35z"/><path d="M41 12l14 4-14 4z"/>'),
  mule: buste('<path d="M18 90c0-20 5-33 13-41-6-8-8-17-6-27l-7-18 11 13c3-2 6-3 10-3s7 1 10 3l10-13-6 18c2 10 0 19-6 27 8 8 14 21 14 41z"/><path d="M33 22c2 8 2 16 0 24M45 22c-2 8-2 16 0 24" stroke="#1c1410" stroke-width="2" fill="none"/>'),
  charrette: buste('<path d="M8 30h54l6 8v20H8z"/><path d="M62 44h14v4H62z"/><circle cx="26" cy="66" r="15" fill="none" stroke="#2a1f17" stroke-width="5"/><path d="M26 51v30M11 66h30M15.500 55.500l21 21M36.500 55.500l-21 21" stroke="#2a1f17" stroke-width="2.500"/>'),
  /* le héros qui se dessine : au trait de sanguine, avec ses repères */
  esquisse: buste('<path d="M14 90c0-18 8-26 20-28l-2-8c-6-5-8-16-4-24 4-7 18-7 22 0 4 8 2 19-4 24l-2 8c12 2 20 10 20 28"/><path d="M21 26c1-9 9-15 20-14 9 1 15 6 14 13-11-3-23-3-34 1z" class="s"/><path d="M39 2v88M10 42h58" class="repere"/>'),
};
