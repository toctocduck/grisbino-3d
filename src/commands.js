// Elenco dei comandi, in un posto solo, per il menu pausa e per la guida.
// Deve restare allineato a src/input.js: i tasti citati sono quelli gestiti.

export const COMMANDS = {
  desktop: [
    { keys: ['WASD'], text: 'muoviti sulle isole' },
    { keys: ['Mouse'], text: 'visuale libera a 360°' },
    { keys: ['Frecce'], text: 'inclina la camera' },
    { keys: ['Spazio'], text: 'salta, doppio salto, planata tenendo premuto' },
    { keys: ['Shift'], text: 'TURBO degli stivali con puzzetta posteriore' },
    { keys: ['E', 'Click'], text: "Colpo di basso, o l'arma dell'amico in campo" },
    { keys: ['Q'], text: 'lancia il colpo del personaggio, uno per tiro' },
    { keys: ['1', '2', '3'], text: 'poteri temporanei, una carica per uso' },
    { keys: ['P', 'Esc'], text: 'pausa' },
    { keys: ['M'], text: 'audio on/off' },
    { keys: ['\\'], text: 'console dei codici, in pausa' },
  ],
  // Solo build apk: il sito web non mostra più comandi touch.
  touch: [
    { keys: ['Levetta'], text: 'muoviti sulle isole' },
    { keys: ['Swipe'], text: 'inclina la camera, poi torna al centro' },
    { keys: ['SALTO/PLANA'], text: 'salta, doppio salto, planata tenendo premuto' },
    { keys: ['TURBO'], text: 'scatto con puzzetta che ferisce dietro' },
    { keys: ['ATTACCA'], text: "Colpo di basso immediato, o l'arma dell'amico" },
    { keys: ['FETTA'], text: 'lancia il colpo del personaggio, uno per tiro' },
    { keys: ['Icone poteri'], text: 'tocca per attivare un potere' },
    { keys: ['Start'], text: 'pausa' },
    { keys: ['Select'], text: 'audio on/off' },
    { keys: ['Codici'], text: 'console dei codici, dal pannello pausa' },
  ],
  controller: [
    { keys: ['Stick sinistro', 'D-pad'], text: 'muoviti' },
    { keys: ['Stick destro'], text: 'camera libera, come il mouse' },
    { keys: ['A/Cross'], text: 'salto, doppio salto, planata' },
    { keys: ['B/Cerchio'], text: "Colpo di basso, o l'arma dell'amico" },
    { keys: ['X/Quadrato'], text: 'TURBO con puzzetta' },
    { keys: ['Y/Triangolo'], text: 'lancia il colpo del personaggio' },
    { keys: ['LB/RB/LT'], text: 'i tre poteri temporanei' },
    { keys: ['Start'], text: 'pausa' },
    { keys: ['Select'], text: 'audio on/off' },
    { keys: ['D-pad', 'A'], text: 'nei menu: sposta e conferma' },
  ],
  menu: [
    { keys: ['Regioni'], text: 'scegli una regione sulla mappa di Furryland' },
    { keys: ['Sotto-mappa'], text: 'scegli la tappa; le tappe bloccate spiegano cosa manca' },
    { keys: ['Esc'], text: 'dalla sotto-mappa torna alla mappa globale' },
    { keys: ['Collezione'], text: 'schede amici, cimeli trovati e salvataggi .grisb' },
  ],
};

/**
 * Gruppi di comandi per il riepilogo in pausa: sempre tastiera e controller.
 * Il gruppo `touch` resta in COMMANDS perché lo usa la build apk, ma il sito
 * web non lo mostra più: da telefono il gioco non viene nemmeno caricato.
 */
export function commandGroups() {
  return [
    { id: 'desktop', title: 'Tastiera e mouse', items: COMMANDS.desktop },
    { id: 'controller', title: 'Controller', items: COMMANDS.controller },
    { id: 'menu', title: 'Menu e mappa', items: COMMANDS.menu },
  ];
}
