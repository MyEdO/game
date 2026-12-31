/** Une carte graphique de papier : un contexte WebGL 2 qui accepte tout et ne dessine rien. */

/** Chaque constante y vaut son nom. */
export const gl: object = new Proxy({
  getParameter: (nom: string) => nom === 'VERSION' ? 'WebGL 2.0' : /BOX|VIEWPORT/.test(nom) ? [0, 0, 1, 1] : 4096,
  getContextAttributes: () => ({}),
  getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
  getProgramParameter: (_: object, nom: string) => nom === 'LINK_STATUS' || 0,
  getProgramInfoLog: () => '',
  getShaderInfoLog: () => '',
  checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE',
} as Record<string | symbol, unknown>, {
  get: (connus, nom) => connus[nom] ?? (/^[A-Z0-9_]+$/.test(String(nom)) ? nom : /^create|^getUniformLocation/.test(String(nom)) ? () => ({}) : () => null),
});
