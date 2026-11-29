import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setEditing } from '../src/editing';
import type { HubbToast } from '../src/elements/toast';
import { reportArea, resetLayoutForTests } from '../src/layout';
import { buildHouse, newRoom, normalizeHouse } from '../src/model/build-house';
import type { HubbConfig, House } from '../src/model/types';
import '../src/screens/home-screen';
import '../src/screens/room-screen';
import type { HubbScreen } from '../src/screens/base';
import { resetSelectionForTests } from '../src/selection';
import { generateDashboard } from '../src/strategy/generate';
import { admin, flush, withDashboard } from './helpers/fake-dashboard';
import { area, device, makeHass, type FakeHass } from './helpers/fake-hass';

/**
 * A room whose every item the installer hid (Banho), a room with only a device and nothing placed
 * (Depósito), a room with only an entity hidden in Home Assistant itself (Lavabo), an area with nothing
 * at all (Vazio) and an ordinary room (Sala).
 */
function house(): FakeHass {
  return makeHass({
    areas: [area('banho', 'Banho'), area('deposito', 'Depósito'), area('lavabo', 'Lavabo'), area('vazio', 'Vazio'), area('sala', 'Sala')],
    devices: [device('dev_bomba', 'deposito', 'Bomba')],
    entities: [
      { entity_id: 'light.banho_teto', area_id: 'banho', name: 'Teto', state: 'off' },
      { entity_id: 'switch.banho_exaustor', area_id: 'banho', name: 'Exaustor', state: 'off' },
      { entity_id: 'light.lavabo', area_id: 'lavabo', name: 'Lavabo', state: 'off', hidden: true },
      { entity_id: 'light.sala_teto', area_id: 'sala', name: 'Teto', state: 'off' },
    ],
  });
}

const HIDDEN: HubbConfig = { entities: { 'light.banho_teto': { role: 'hidden' }, 'switch.banho_exaustor': { role: 'hidden' } } };

describe('rooms with nothing on the home: the model', () => {
  it('lists, for an administrator, the areas with something attached that the home does not show', () => {
    const h = admin(house());
    const built = buildHouse(h, HIDDEN);
    expect(built.rooms.map((r) => r.areaId)).toEqual(['sala']);
    expect(built.quietRooms.map((r) => r.areaId)).toEqual(['banho', 'deposito', 'lavabo']);
    expect(built.quietRooms.find((r) => r.areaId === 'banho')!.hidden.map((i) => i.entityId)).toEqual(['switch.banho_exaustor', 'light.banho_teto']);
    expect(built.quietRooms.find((r) => r.areaId === 'deposito')!.hidden).toEqual([]);
  });

  it('leaves out an area with nothing attached and a room hidden on purpose (it has its own list)', () => {
    const built = buildHouse(admin(house()), { ...HIDDEN, rooms: { deposito: { hidden: true } } });
    expect(built.quietRooms.map((r) => r.areaId)).toEqual(['banho', 'lavabo']);
    expect(built.hiddenRooms.map((r) => r.areaId)).toEqual(['deposito']);
  });

  it('gives a resident nothing of it', () => {
    expect(buildHouse(house(), HIDDEN).quietRooms).toEqual([]);
  });

  it('fills the list in for a dashboard frozen before it existed', () => {
    const frozen = { ...buildHouse(admin(house()), HIDDEN) } as Partial<House>;
    delete frozen.quietRooms;
    expect(normalizeHouse(frozen as House).quietRooms).toEqual([]);
  });
});

describe('rooms with nothing on the home: their pages', () => {
  const viewOf = (config: ReturnType<typeof generateDashboard>, path: string) => config.views.find((v) => v.path === path);
  const roomOf = (view: ReturnType<typeof viewOf>) => (view?.cards?.[0] as { type: string; room?: { areaId: string; hidden: { entityId: string }[] } } | undefined);

  it('an administrator has a page for each, the hidden items listed on it', () => {
    const h = admin(house());
    const config = generateDashboard(HIDDEN, h);
    for (const r of buildHouse(h, HIDDEN).quietRooms) expect(roomOf(viewOf(config, r.path))?.type).toBe('custom:hubb-room-screen');
    expect(roomOf(viewOf(config, 'banho'))?.room?.hidden.map((i) => i.entityId)).toEqual(['switch.banho_exaustor', 'light.banho_teto']);
    expect(roomOf(viewOf(config, 'deposito'))?.room?.areaId).toBe('deposito');
  });

  it('the home card receives the list for an administrator only', () => {
    const homeOf = (h: FakeHass) => (viewOf(generateDashboard(HIDDEN, h), 'home')?.cards?.[0] as unknown as { house: House }).house;
    expect(homeOf(admin(house())).quietRooms.map((r) => r.areaId)).toEqual(['banho', 'deposito', 'lavabo']);
    expect(homeOf(house()).quietRooms).toEqual([]);
  });

  it('a resident still gets the card that sends them home', () => {
    const config = generateDashboard(HIDDEN, house());
    expect(config.views.some((v) => v.path === 'banho' || v.path === 'deposito')).toBe(false);
    expect(config.views.filter((v) => (v.cards?.[0] as { type: string } | undefined)?.type === 'custom:hubb-redirect-card').length).toBeGreaterThanOrEqual(4);
  });
});

type Screen = HubbScreen & { setConfig(c: unknown): void };

async function mountHome(h: FakeHass, options: HubbConfig = HIDDEN): Promise<Screen> {
  const el = document.createElement('hubb-home-screen') as Screen;
  el.setConfig({ type: 'custom:hubb-home-screen', house: buildHouse(h, options), options });
  el.hass = h;
  document.body.appendChild(el);
  await flush();
  await el.updateComplete;
  return el;
}

const quietRows = (el: Screen) => [...el.shadowRoot!.querySelectorAll('.quiet-rooms .hidden-row')];

describe('rooms with nothing on the home: the edit mode of the home', () => {
  beforeEach(() => history.replaceState(null, '', '/hubb-ui/home'));
  afterEach(() => {
    setEditing(false);
    resetLayoutForTests();
    resetSelectionForTests();
    for (const el of document.querySelectorAll('hubb-home-screen')) (el.shadowRoot?.querySelector('hubb-toast') as HubbToast | null)?.hide();
    document.body.replaceChildren();
  });

  it('lists them while editing only, and a tap opens the page of the room', async () => {
    const el = await mountHome(admin(house()));
    expect(el.shadowRoot!.querySelector('.quiet-rooms')).toBeNull();
    setEditing(true);
    await flush();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.quiet-rooms h2')?.textContent).toBe('Cômodos sem nada visível');
    expect(quietRows(el).map((r) => r.querySelector('span')?.textContent)).toEqual(['Banho', 'Depósito', 'Lavabo']);
    (quietRows(el)[1]!.querySelector('button') as HTMLButtonElement).click();
    await flush();
    expect(location.pathname).toBe('/hubb-ui/deposito');
  });

  it('shows nothing of it to a resident', async () => {
    setEditing(true);
    const el = await mountHome(house());
    expect(el.shadowRoot!.querySelector('.quiet-rooms')).toBeNull();
  });

  it('lists them when the home has no room left to show', async () => {
    setEditing(true);
    const el = await mountHome(admin(house()), { entities: { ...HIDDEN.entities, 'light.sala_teto': { role: 'hidden' } } });
    expect(quietRows(el).map((r) => r.querySelector('span')?.textContent)).toEqual(['Banho', 'Depósito', 'Lavabo', 'Sala']);
  });

  it('lists the hidden rooms when the last room shown was hidden, and Mostrar brings it back', async () => {
    const h = admin(house());
    const options: HubbConfig = { ...HIDDEN, rooms: { sala: { hidden: true } } };
    const saves = withDashboard(h, { strategy: { type: 'custom:hubb', ...options } });
    setEditing(true);
    const el = await mountHome(h, options);
    expect(el.shadowRoot!.querySelector('.empty')).not.toBeNull();
    const hidden = el.shadowRoot!.querySelector('.hidden-rooms')!;
    expect(hidden.querySelector('h2')?.textContent).toBe('Cômodos escondidos');
    expect([...hidden.querySelectorAll('.hidden-row span')].map((s) => s.textContent)).toEqual(['Sala']);
    expect(quietRows(el).map((r) => r.querySelector('span')?.textContent)).toEqual(['Banho', 'Depósito', 'Lavabo']);
    (hidden.querySelector('button.show') as HTMLButtonElement).click();
    await flush();
    await flush();
    expect(saves.at(-1)!.rooms).toEqual({});
  });

  it('keeps the hidden rooms out of the empty home outside the edit mode', async () => {
    const el = await mountHome(admin(house()), { ...HIDDEN, rooms: { sala: { hidden: true } } });
    expect(el.shadowRoot!.querySelector('.empty')).not.toBeNull();
    expect(el.shadowRoot!.querySelector('.hidden-rooms')).toBeNull();
  });

  it('on a wide screen a tap opens the room on the right, with its hidden items', async () => {
    reportArea({ left: 0, top: 0, width: 1280, height: 800 }, 800);
    setEditing(true);
    const el = await mountHome(admin(house()));
    (quietRows(el)[0]!.querySelector('button') as HTMLButtonElement).click();
    await flush();
    await el.updateComplete;
    expect(location.pathname).toBe('/hubb-ui/home');
    const pane = el.shadowRoot!.querySelector('section.pane hubb-room-screen[embedded]') as (Screen & { config: { room: { areaId: string } } }) | null;
    expect(pane?.config.room.areaId).toBe('banho');
    await pane!.updateComplete;
    expect([...pane!.shadowRoot!.querySelectorAll('.hidden-items .hidden-row')]).toHaveLength(2);
  });

  it('on a wide screen with no room left on the home, a tap still opens the room on the right', async () => {
    reportArea({ left: 0, top: 0, width: 1280, height: 800 }, 800);
    setEditing(true);
    const el = await mountHome(admin(house()), { entities: { ...HIDDEN.entities, 'light.sala_teto': { role: 'hidden' } } });
    (quietRows(el)[0]!.querySelector('button') as HTMLButtonElement).click();
    await flush();
    await el.updateComplete;
    expect(location.pathname).toBe('/hubb-ui/home');
    const pane = el.shadowRoot!.querySelector('section.pane hubb-room-screen[embedded]') as (Screen & { config: { room: { areaId: string } } }) | null;
    expect(pane?.config.room.areaId).toBe('banho');
  });
});

describe('rooms with nothing on the home: a page with nothing at all', () => {
  afterEach(() => {
    setEditing(false);
    document.body.replaceChildren();
  });

  it('draws in the edit mode without breaking', async () => {
    const h = admin(house());
    setEditing(true);
    const el = document.createElement('hubb-room-screen') as Screen;
    el.setConfig({ type: 'custom:hubb-room-screen', room: newRoom(h, 'deposito'), lightIds: [], options: {} });
    el.hass = h;
    document.body.appendChild(el);
    await flush();
    await el.updateComplete;
    expect(el.shadowRoot!.textContent).toContain('Depósito');
  });
});
