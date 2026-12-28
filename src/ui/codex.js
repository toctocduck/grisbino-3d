import { $, element } from './dom.js';
import { natureSummary } from '../affinity.js';
import { BOSS_RUSH_BOSSES } from '../boss-rush.js';
import { bossCodexEntries, codexEntry, hiddenCodexEntry } from '../codex.js';
import { COLLECTIBLES, collectionSummary } from '../collectibles.js';
import { CHARACTERS, LEGACY_LEVELS, LEVEL_BLOCKS } from '../levels.js';
import { PanelViewer } from '../panel-viewer.js';

// Schermata codex: solo i suoi metodi, nessuno stato condiviso oltre a this.
export const codexScreen = {
  codexEntries(progress) {
    const freed = new Set(progress?.friends || []);
    const friends = Object.entries(CHARACTERS).map(([key, character]) => {
      const entry = codexEntry(character, key);
      return entry ? { ...entry, freed: freed.has(entry.name) } : null;
    }).filter(Boolean);
    // I sette boss della gabbia stanno in fondo e compaiono solo a gabbia
    // svuotata: prima la raccolta non deve nemmeno far sospettare che esistano.
    return [...friends, ...bossCodexEntries(progress)];
  }

  /**
   * Un solo canvas e un solo contesto WebGL per due pannelli: il canvas viene
   * spostato nel contenitore del pannello che si apre. Così la pagina non crea
   * un terzo contesto per la raccolta dei cimeli e non ne perde uno per strada.
   */,
  ensureViewer(hostId = 'codex-model-wrap') {
    const host = $(hostId), canvas = $('codex-model');
    if (!host || !canvas) return null;
    if (canvas.parentElement !== host) {
      // Il DOM dei test è finto: si accetta anche un contenitore senza figli.
      if (host.insertBefore) host.insertBefore(canvas, host.firstChild || null);
      else host.appendChild?.(canvas);
    }
    if (!this.viewer) {
      try { this.viewer = new PanelViewer(); } catch { this.viewer = null; }
    }
    const ok = this.viewer?.attach(canvas);
    if (!ok) { host.classList.add('hidden'); return null; }
    host.classList.remove('hidden');
    return this.viewer;
  }
,
  renderCodex(progress) {
    const entries = this.codexEntries(progress);
    const grid = $('codex-list');
    if (!grid || !entries.length) return entries;
    if (!Number.isInteger(this.codexIndex) || this.codexIndex < 0 || this.codexIndex >= entries.length) this.codexIndex = 0;
    grid.replaceChildren();
    entries.forEach((entry, index) => {
      // Un amico non liberato non ha testi: nome, mondo e scheda diventano ???,
      // e anche il colore della striscia sparisce, altrimenti lo tradirebbe.
      const shown = entry.freed ? entry : hiddenCodexEntry(entry);
      const card = element('button', `codex-card${entry.boss ? ' boss' : ''}${entry.freed ? '' : ' locked'}${index === this.codexIndex ? ' active' : ''}`);
      card.type = 'button';
      if (entry.freed && !entry.boss) card.dataset.friendKey = entry.key;
      if (entry.boss) card.dataset.bossKey = entry.key;
      const swatch = element('span', 'codex-swatch');
      swatch.style.background = entry.freed
        ? `#${(Number(entry.color) || 0x888888).toString(16).padStart(6, '0')}`
        : '#1a1a1a';
      card.appendChild(swatch);
      card.appendChild(element('span', 'codex-name', shown.name));
      card.appendChild(element('small', '', shown.world));
      card.setAttribute('aria-label', entry.freed
        ? `${entry.name}, ${entry.title}. ${entry.boss ? 'Boss della gabbia, battuto' : 'Liberato'}`
        : 'Amico non ancora liberato');
      card.addEventListener('click', () => { this.codexIndex = index; this.renderCodex(progress); });
      grid.appendChild(card);
    });
    const entry = entries[this.codexIndex];
    const shown = entry.freed ? entry : hiddenCodexEntry(entry);
    const detail = $('codex-detail');
    if (detail) {
      // Un boss non ha natura né arma da amico: la riga dice dove si incontra
      // e a che punto della fila sta, che è l'unica cosa che lo distingue.
      const meta = entry.boss
        ? `${entry.world} · boss ${entry.order} di ${BOSS_RUSH_BOSSES.length} · ${entry.hp} cuori`
        : entry.freed
          ? `${entry.world}${entry.instrument ? ` · ${entry.instrument}` : ''}${entry.weapon ? ` · arma: ${entry.weapon}` : ''}`
          : `${shown.world} · ${shown.instrument} · arma: ${shown.weapon}`;
      detail.replaceChildren();
      detail.appendChild(element('h3', '', shown.title));
      detail.appendChild(element('p', 'codex-meta', meta));
      // La natura si legge solo a scheda sbloccata: prima sarebbe un indizio.
      if (entry.freed && !entry.boss) detail.appendChild(element('p', 'codex-affinity', natureSummary(entry.name)));
      // Il colpo che usa in campo, con lo stesso nome che l'HUD mostra accanto
      // alle munizioni: non è l'arma da mischia, è quello che parte col tasto.
      if (entry.freed && !entry.boss && shown.shot) detail.appendChild(element('p', 'codex-shot', `Colpo: ${shown.shot}`));
      detail.appendChild(element('p', 'codex-lore', shown.lore));
      if (shown.line) detail.appendChild(element('blockquote', 'codex-line', `«${shown.line}»`));
      detail.appendChild(element('p', 'codex-status', entry.boss
        ? 'Battuto nella gabbia dei sette: scheda e modello sbloccati.'
        : entry.freed ? 'Liberato: scheda sbloccata.' : 'Non ancora liberato: scheda e sagoma restano al buio.'));
    }
    const headline = $('codex-count');
    if (headline) {
      const friends = entries.filter((entry) => !entry.boss);
      const bosses = entries.filter((entry) => entry.boss);
      const friendLine = `Amici liberati: ${friends.filter((entry) => entry.freed).length}/${friends.length}`;
      headline.textContent = bosses.length ? `${friendLine} · boss della gabbia: ${bosses.length}` : friendLine;
    }
    const viewer = this.ensureViewer('codex-model-wrap');
    if (viewer) {
      // Il modello gira per tutti: chi non è liberato diventa una sagoma nera,
      // così si legge il profilo senza vedere colori, vestiti o attrezzi. I boss
      // hanno un visore proprio, con l'inquadratura larga che serve a un modello
      // alto il doppio di un amico.
      if (entry.boss) viewer.showBoss(entry);
      else viewer.showFriend(entry, { silhouette: !entry.freed });
      $('codex-model-wrap')?.classList.toggle('locked', !entry.freed);
    }
    return entries;
  }
,
  openCodex(progress, index = null) {
    if (Number.isInteger(index)) this.codexIndex = index;
    this.ensureViewer('codex-model-wrap');
    this.renderCodex(progress);
    this.show(this.codex, true);
    // Il pannello è appena visibile: dimensiona e disegna subito, senza
    // aspettare il primo frame del loop.
    const canvas = $('codex-model');
    this.viewer?.resize(canvas?.clientWidth || 240, canvas?.clientHeight || 260);
    this.viewer?.update(0);
  }

  /** Il modello di un pannello gira anche fuori dal gioco: vale per entrambi. */,
  updatePanelModel(dt) {
    const open = (node) => Boolean(node) && !node.classList.contains('hidden');
    if (!open(this.codex) && !open(this.collection) && !open(this.teamPanel)) return;
    this.viewer?.update(dt);
  }

  /* ---------- collezionabili ---------- */,
  _regionLabel(region) {
    const block = LEVEL_BLOCKS.find((entry) => entry.id === region);
    if (block) return block.name;
    const legacyId = String(region || '').replace(/^legacy-/, '');
    const legacy = LEGACY_LEVELS.find((entry) => entry.id === legacyId);
    return legacy ? `Archivio · ${legacy.name}` : region;
  }
,
  renderCollection(progress) {
    const host = $('collection-body');
    const summary = collectionSummary(progress);
    if (!host) return summary;
    const found = progress?.collectibles || {};
    this.collectionProgress = progress;
    if (!Number.isInteger(this.collectionIndex) || this.collectionIndex < 0 || this.collectionIndex >= COLLECTIBLES.length) this.collectionIndex = 0;
    this.collectionButtons = [];
    host.replaceChildren();
    host.appendChild(element('p', 'collection-summary', `Cimeli trovati: ${summary.found}/${summary.total} · mancanti: ${summary.missing}`));
    const groups = new Map();
    for (const item of COLLECTIBLES) {
      if (!groups.has(item.region)) groups.set(item.region, []);
      groups.get(item.region).push(item);
    }
    for (const [region, items] of groups) {
      const bucket = summary.regions[region] || { found: 0, total: items.length };
      const section = element('section', 'collection-region');
      section.appendChild(element('h3', '', `${this._regionLabel(region)} · ${bucket.found}/${bucket.total}`));
      const list = element('ul', 'collection-list');
      for (const item of items) {
        const index = COLLECTIBLES.indexOf(item);
        const has = found[item.id] === true;
        const row = element('li');
        // Ogni cimelio si può scegliere: il pannello mostra il suo modello 3D.
        const card = element('button', `relic${has ? ' found' : ''}${index === this.collectionIndex ? ' active' : ''}`);
        card.type = 'button';
        card.dataset.relicId = item.id;
        card.setAttribute('aria-label', has ? `${item.name}: mostra il modello` : 'Cimelio non ancora trovato');
        card.appendChild(element('span', 'relic-dot', ''));
        const text = element('span', 'relic-text');
        text.appendChild(element('b', '', has ? item.name : 'Cimelio non trovato'));
        text.appendChild(element('small', '', has ? item.desc : 'Si sblocca raccogliendolo in una tappa della regione.'));
        card.appendChild(text);
        card.addEventListener('click', () => this.selectCollection(index));
        this.collectionButtons[index] = card;
        row.appendChild(card);
        list.appendChild(row);
      }
      section.appendChild(list);
      host.appendChild(section);
    }
    this.renderCollectionDetail(progress);
    return summary;
  }

  /**
   * Il cimelio scelto: modello 3D nel visore e scheda accanto. Chi non è ancora
   * stato trovato mostra la sagoma nera, come gli amici non liberati.
   */,
  renderCollectionDetail(progress = this.collectionProgress) {
    const item = COLLECTIBLES[this.collectionIndex];
    if (!item) return null;
    const found = progress?.collectibles || {};
    const has = found[item.id] === true;
    const viewer = this.ensureViewer('collection-model-wrap');
    if (viewer) viewer.showRelic(item, { silhouette: !has });
    $('collection-model-wrap')?.classList.toggle('locked', !has);
    const detail = $('collection-detail');
    if (!detail) return item;
    detail.replaceChildren();
    detail.appendChild(element('h3', '', has ? item.name : 'Cimelio non trovato'));
    detail.appendChild(element('p', 'collection-meta', this._regionLabel(item.region)));
    detail.appendChild(element('p', 'collection-desc', has
      ? item.desc
      : 'Si sblocca raccogliendolo in una tappa della regione. Finché non lo trovi, il modello resta una sagoma.'));
    detail.appendChild(element('p', 'collection-status', has
      ? 'Trovato: modello e scheda sbloccati.'
      : 'Mancante: la sagoma mostra la forma, ma non i colori.'));
    return item;
  }
,
  selectCollection(index, progress = this.collectionProgress) {
    if (!Number.isInteger(index) || index < 0 || index >= COLLECTIBLES.length) return null;
    this.collectionIndex = index;
    this.collectionButtons.forEach((card, i) => card?.classList.toggle('active', i === index));
    return this.renderCollectionDetail(progress);
  }
,
  openCollection(progress) {
    this.ensureViewer('collection-model-wrap');
    this.renderCollection(progress);
    this.show(this.collection, true);
    // Il pannello è appena visibile: dimensiona e disegna subito, senza
    // aspettare il primo frame del loop.
    const canvas = $('codex-model');
    this.viewer?.resize(canvas?.clientWidth || 240, canvas?.clientHeight || 220);
    this.viewer?.update(0);
  }

  /* ---------- OST: le tracce del gioco, zona per zona ---------- */
  /**
   * Elenco delle tracce, un pulsante per riga: frecce per scorrere e Spazio per
   * suonare valgono come negli altri pannelli, perché i gestori del focus
   * cercano proprio i `button`. L'ordine è quello di src/ost.js: prima i brani,
   * poi le zone, poi le tappe legacy.
   */
};
