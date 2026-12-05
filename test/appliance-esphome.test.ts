import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HubbActionButton } from '../src/elements/action-button';
import '../src/elements/appliance-panel';
import type { HubbAppliancePanel } from '../src/elements/appliance-panel';
import type { HubbEquipmentTile } from '../src/elements/equipment-tile';
import {
  applianceReach,
  buttonsFor,
  findParts,
  isPoweredOff,
  programOf,
  situation,
  stateText,
  type ApplianceParts,
} from '../src/model/appliances';
import { buildHouse } from '../src/model/build-house';
import type { HubbConfig } from '../src/model/types';
import { esphomeWasherEntities } from './fixtures/esphome-washer';
import { area, device, makeHass, type FakeHass } from './helpers/fake-hass';

// A washer driven by a home-made ESPHome board: generic entities with Portuguese names, not the
// Electrolux or LG integrations. The sheet must work with it the same way.
const CONFIG: HubbConfig = { name: 'Casa', entities: { 'sensor.lavadora_estado': { role: 'appliance' } } };

const washer = (state = 'Pronta', link = 'conectada', remaining = 'unknown', progress = 'unknown'): FakeHass =>
  makeHass({
    areas: [area('lavanderia', 'Lavanderia')],
    devices: [device('d_lavadora_esp', 'lavanderia', 'Lavadora')],
    entities: esphomeWasherEntities('d_lavadora_esp', state, link, remaining, progress),
  });

const partsOf = (h: FakeHass): ApplianceParts => findParts(h, 'd_lavadora_esp', 'sensor.lavadora_estado');

const CONFIG_IDS = [
  'switch.lavadora_keepalive',
  'switch.lavadora_partida_automatica',
  'switch.lavadora_heartbeat_00_20',
  'button.lavadora_refazer_partida',
  'button.lavadora_reiniciar_esp32',
  'number.lavadora_descoberta_apos_energia',
];

describe('an ESPHome washer: the parts of its device', () => {
  it('takes the marked sensor as the state, and leaves the configuration entities out of the sheet', () => {
    const parts = partsOf(washer());
    expect(parts.state).toBe('sensor.lavadora_estado');
    expect(parts.remaining).toBe('sensor.lavadora_tempo_restante');
    expect(parts.progress).toBe('sensor.lavadora_progresso');
    expect(parts.buttons).toEqual([
      { entityId: 'button.lavadora_avancar_etapa', command: 'advance' },
      { entityId: 'button.lavadora_desligar', command: 'off' },
      { entityId: 'button.lavadora_iniciar', command: 'start' },
      { entityId: 'button.lavadora_pausar', command: 'pause' },
      { entityId: 'button.lavadora_retomar', command: 'resume' },
    ]);
    // Program, then level, then the soak (Gustavo, 05/12).
    expect(parts.selects).toEqual(['select.lavadora_programa', 'select.lavadora_nivel_de_roupa', 'select.lavadora_molho']);
    expect(parts.switches).toEqual(['switch.lavadora_duplo_enxague', 'switch.lavadora_reutilizar_agua', 'switch.lavadora_turbo_centrifugacao']);
    expect(programOf(parts)).toBe('select.lavadora_programa');
  });

  it('reads the link between the board and the washer from the Portuguese conexao sensor', () => {
    expect(partsOf(washer()).connection).toBe('sensor.lavadora_conexao');
  });

  it('is one appliance of its room once its state sensor is marked', () => {
    const room = buildHouse(washer(), CONFIG).rooms.find((r) => r.areaId === 'lavanderia')!;
    expect(room.appliances.map((a) => [a.deviceId, a.entityId, a.name])).toEqual([['d_lavadora_esp', 'sensor.lavadora_estado', 'Lavadora']]);
    expect(room.appliances[0]!.parts.state).toBe('sensor.lavadora_estado');
  });
});

describe('an ESPHome washer: the state and the commands', () => {
  const commands = (state: string) => {
    const h = washer(state);
    const parts = partsOf(h);
    const off = isPoweredOff(h, parts);
    const now = situation(h, parts);
    const { main, more } = buttonsFor(parts, now, off);
    return { now, off, main: main.map((b) => b.entityId), more: more.map((b) => b.entityId) };
  };

  it('offers Iniciar and Desligar while it waits switched on: Pronta and Concluída', () => {
    for (const state of ['Pronta', 'Concluída']) {
      expect(commands(state)).toEqual({
        now: 'stopped',
        off: false,
        main: ['button.lavadora_iniciar', 'button.lavadora_desligar'],
        more: [],
      });
    }
  });

  it('offers Pausar and Desligar while it works, and Avançar etapa beside them: Lavando, Enxaguando and Centrifugando', () => {
    for (const state of ['Lavando', 'Enxaguando', 'Centrifugando']) {
      expect(commands(state)).toEqual({
        now: 'working',
        off: false,
        main: ['button.lavadora_pausar', 'button.lavadora_desligar'],
        more: ['button.lavadora_avancar_etapa'],
      });
    }
  });

  it('reads Pausada as paused, and offers Retomar, Desligar and Avançar etapa', () => {
    expect(commands('Pausada')).toEqual({
      now: 'paused',
      off: false,
      main: ['button.lavadora_retomar', 'button.lavadora_desligar'],
      more: ['button.lavadora_avancar_etapa'],
    });
  });

  it('reads Desligada as switched off, and offers Iniciar alone', () => {
    expect(commands('Desligada')).toEqual({
      now: 'stopped',
      off: true,
      main: ['button.lavadora_iniciar'],
      more: [],
    });
  });

  it('shows the state the board gives, as it is', () => {
    for (const state of ['Pronta', 'Lavando', 'Enxaguando', 'Centrifugando', 'Pausada', 'Concluída', 'Desligada']) {
      const h = washer(state);
      expect(stateText(h, partsOf(h), 'Lavadora')).toBe(state);
    }
  });
});

describe('an ESPHome washer: whether a command reaches it', () => {
  it('is out of reach when the board says desconectada, and in reach while it is conectada or negociando', () => {
    const reach = (link: string) => {
      const h = washer('Pronta', link);
      return applianceReach(h, partsOf(h));
    };
    expect([reach('conectada'), reach('negociando'), reach('desconectada')]).toEqual(['ok', 'ok', 'offline']);
  });
});

describe('an ESPHome washer: the sheet', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  async function mount(hass: FakeHass): Promise<HubbAppliancePanel> {
    const el = document.createElement('hubb-appliance-panel') as HubbAppliancePanel;
    el.hass = hass;
    el.item = buildHouse(hass, CONFIG).rooms.find((r) => r.areaId === 'lavanderia')!.appliances[0]!;
    document.body.appendChild(el);
    await el.updateComplete;
    return el;
  }

  it('never shows the configuration entities of the board', async () => {
    const el = await mount(washer('Pronta'));
    const shown = [
      ...[...el.shadowRoot!.querySelectorAll<HubbActionButton>('.commands hubb-action-button')].map((b) => b.item!.entityId),
      ...[...el.shadowRoot!.querySelectorAll<HubbEquipmentTile>('.options hubb-equipment-tile')].map((t) => t.item!.entityId),
    ];
    expect(shown).toEqual([
      'button.lavadora_iniciar',
      'button.lavadora_desligar',
      'switch.lavadora_duplo_enxague',
      'switch.lavadora_reutilizar_agua',
      'switch.lavadora_turbo_centrifugacao',
    ]);
    expect(shown.filter((id) => CONFIG_IDS.includes(id))).toEqual([]);
  });

  it('holds the time the board estimates in the ring while it washes, with the arc of its progress', async () => {
    const el = await mount(washer('Lavando', 'conectada', '32', '35'));
    const ring = el.shadowRoot!.querySelector('.ring')!;
    expect(ring.querySelector('strong')!.textContent).toBe('32 min');
    expect(ring.querySelector('.caption')!.textContent).toBe('para terminar');
    expect(ring.getAttribute('aria-valuenow')).toBe('35');
    expect(el.shadowRoot!.querySelector('.state')!.textContent).toBe('Lavando');
  });

  it('shows the state alone in the ring when the board has no estimate', async () => {
    const el = await mount(washer('Lavando'));
    const ring = el.shadowRoot!.querySelector('.ring')!;
    expect(ring.querySelector('strong')!.textContent).toBe('Lavando');
    expect(ring.querySelector('.caption')).toBeNull();
    expect(ring.hasAttribute('aria-valuenow')).toBe(false);
  });

  it('holds the time of the chosen program while it waits, Pronta or Desligada: the choices work switched off', async () => {
    for (const state of ['Pronta', 'Desligada']) {
      const el = await mount(washer(state, 'conectada', '49'));
      expect(el.shadowRoot!.querySelector('.ring strong')!.textContent).toBe('49 min');
      expect(el.shadowRoot!.querySelector('.ring .caption')!.textContent).toBe('de duração');
      expect(el.shadowRoot!.querySelector('.now .state')!.textContent).toBe(state);
      document.body.replaceChildren();
    }
  });

  it('locks the choices and the options while a cycle runs or waits paused, and says when they come back', async () => {
    for (const state of ['Lavando', 'Pausada']) {
      const el = await mount(washer(state));
      const root = el.shadowRoot!;
      expect([...root.querySelectorAll<HTMLSelectElement>('.choice select')].every((s) => s.disabled)).toBe(true);
      expect(root.querySelector('.options')!.hasAttribute('inert')).toBe(true);
      expect(root.querySelector('.locked')!.textContent!.trim()).toBe('As opções voltam ao fim do ciclo ou ao desligar.');
      document.body.replaceChildren();
    }
  });

  it('leaves the choices free while it is stopped, on or off', async () => {
    for (const state of ['Pronta', 'Desligada', 'Concluída']) {
      const el = await mount(washer(state));
      const root = el.shadowRoot!;
      expect([...root.querySelectorAll<HTMLSelectElement>('.choice select')].some((s) => s.disabled)).toBe(false);
      expect(root.querySelector('.options')!.hasAttribute('inert')).toBe(false);
      expect(root.querySelector('.locked')).toBeNull();
      document.body.replaceChildren();
    }
  });

  it('labels the board button Avançar etapa, after the commands of the moment', async () => {
    const el = await mount(washer('Enxaguando'));
    const buttons = [...el.shadowRoot!.querySelectorAll<HubbActionButton>('.commands hubb-action-button')];
    expect(buttons.map((b) => [b.item!.entityId, b.item!.name])).toEqual([
      ['button.lavadora_pausar', 'Pausar'],
      ['button.lavadora_desligar', 'Desligar'],
      ['button.lavadora_avancar_etapa', 'Avançar etapa'],
    ]);
  });

  it('presses Iniciar alone when the washer is switched off: it has no Ligar to wake it first', async () => {
    vi.useFakeTimers();
    const off = washer('Desligada');
    const el = await mount(off);
    const start = el.shadowRoot!.querySelector<HubbActionButton>('.commands hubb-action-button')!;
    expect(start.item!.entityId).toBe('button.lavadora_iniciar');
    await start.updateComplete;
    (start.shadowRoot!.querySelector('button') as HTMLButtonElement).click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(off.calls.map((c) => [c.domain, c.service, c.target])).toEqual([['button', 'press', { entity_id: 'button.lavadora_iniciar' }]]);
  });
});
