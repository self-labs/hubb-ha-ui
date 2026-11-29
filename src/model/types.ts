import type { ArtId } from '../art/drawings';
import type { ApplianceItem } from './appliances';
import type { FloorItem } from './floors';
import type { Place, ProfileId } from './profiles';
import type { Tablet } from './tablet';

export interface LightItem {
  entityId: string;
  name: string;
  dimmable: boolean;
}

/** A `switch` that Home Assistant shows as an outlet ("Mostrar como > Tomada"). */
export interface OutletItem {
  entityId: string;
  name: string;
  /** Its power sensor ("120 W"); missing on dashboards frozen before M4. */
  power?: string | null;
  /** Its energy sensor, for "Hoje" on the consumption sheet. */
  energy?: string | null;
}

/** A `switch` with the equipment role: a pump, a fan, a heater. */
export interface EquipmentItem {
  entityId: string;
  name: string;
  /** An `mdi:*` icon from the configuration; null draws the power icon. */
  icon: string | null;
  power?: string | null;
  energy?: string | null;
}

/** An air conditioner (`climate`) or a fan, in the Clima block. */
export interface ClimateItem {
  entityId: string;
  name: string;
  kind: 'climate' | 'fan';
  /** The modes its sheet offers (`entities.<id>.modes`); missing means every mode the device has. */
  modes?: string[];
  /** The settings under "Mais ajustes" (`entities.<id>.controls`); missing means all it has. */
  controls?: string[];
  /** Every function its device keeps in an entity of its own (Iluminação, Modo dormir). */
  extras?: ClimateExtra[];
  /** The functions the installer left off its sheet (`entities.<id>.hide`). */
  hide?: string[];
}

/** A function of an air conditioner that Home Assistant keeps in an entity of its own. */
export interface ClimateExtra {
  entityId: string;
  name: string;
  kind: 'switch' | 'select' | 'number';
}

/** A curtain, a blind or an awning. */
export interface CoverItem {
  entityId: string;
  name: string;
}

export interface MediaItem {
  entityId: string;
  name: string;
  /** Its Music Assistant player, the same device on its own entity (model/ma-pair.ts); null for none. */
  ma?: string | null;
}

/** What opens the house: a gate (`cover`), a lock, or a pulse relay, button or script with the gate role. */
export interface AccessItem {
  entityId: string;
  name: string;
  kind: 'cover' | 'lock' | 'pulse';
  /** A pulse gate: the door contact or cover that says whether it is open (`entities.<id>.sensor`). */
  sensor?: string;
}

/** A `button`, `input_button` or `script` with the action role. */
export interface ActionItem {
  entityId: string;
  name: string;
  icon: string | null;
}

/** A door, a window, a garage door or an opening sensor. */
export type OpeningKind = 'door' | 'window' | 'garage_door' | 'opening';

export interface OpeningItem {
  entityId: string;
  name: string;
  kind: OpeningKind;
  /** Null without a room: then only the security tab lists it. */
  roomName: string | null;
  path: string | null;
}

/** A sensor of a room, shown as a card in its Sensores block and edited like any item. */
export type SensorKind = OpeningKind | 'presence' | 'temperature' | 'humidity';

export interface SensorItem {
  entityId: string;
  name: string;
  kind: SensorKind;
  /** The pulse gate of the same room this contact is the sensor of: its card speaks for it. */
  pairedWith?: string;
}

/** A smoke, gas, carbon monoxide or leak sensor. */
export type DangerKind = 'smoke' | 'gas' | 'carbon_monoxide' | 'moisture';

/** What lights the red strip: a danger sensor, or an alarm going off. */
export type AlertKind = DangerKind | 'alarm';

export interface AlertItem {
  entityId: string;
  kind: AlertKind;
  /** Its name, which says where a sensor with no room is; missing on a dashboard frozen before it came. */
  name?: string;
  roomName: string | null;
  /** The room page the strip leads to; null leads to the security tab. */
  path: string | null;
}

export interface CameraItem {
  entityId: string;
  name: string;
  roomName: string | null;
}

export interface AlarmItem {
  entityId: string;
  name: string;
}

/** A gate, lock or pulse relay of a room, listed again on the security tab. */
export interface PlacedAccess extends AccessItem {
  roomName: string;
}

/** What the security tab shows: the house as a whole. */
export interface Security {
  alarms: AlarmItem[];
  cameras: CameraItem[];
  openings: OpeningItem[];
  access: PlacedAccess[];
}

/** What every screen gets from the strategy, whatever room it draws. */
export interface Shared {
  alerts: AlertItem[];
  /** Whether the security tab has anything to show, so the bar offers it. */
  security: boolean;
  /** Whether the bar offers Cenas: always to an administrator, to a resident when they have a scene. */
  scenes: boolean;
  /** The media players the resident sees in the house: who the sheet offers to play together with. */
  media?: string[];
  /** Each of those speakers and its Music Assistant player, for the sheet and Tocar junto. */
  mediaPairs?: Record<string, string>;
  /** Whether the bar offers Mídia: two or more speakers for whoever looks, and the tab not hidden for them. */
  mediaTab?: boolean;
  /** The wall tablet of the user who sees the panel (`tablets.<user_id>`); null for everyone else. */
  tablet?: Tablet | null;
  /** A home or a business: the icon of the first tab and "a casa" or "o local"; missing means a home. */
  place?: Place;
}

export interface SceneItem {
  entityId: string;
  name: string;
  areaId: string | null;
  /** Rooms a scene touches ("Sala e Quarto"); null for scripts or scenes with no known room. */
  description: string | null;
  /** The `mdi:*` icon Home Assistant gives it; missing on dashboards frozen before 21/10. */
  icon?: string | null;
  /** The light or switch its button follows (`entities.<id>.follows`); missing on dashboards frozen before 11/2026. */
  follows?: string | null;
}

export interface Room {
  areaId: string;
  /** View path: the area id, prefixed when it would clash with a fixed screen. */
  path: string;
  name: string;
  photo: string | null;
  icon: string | null;
  /** The drawing shown on the card and the header when there is no photo. */
  art: ArtId;
  /** A floor id of Home Assistant, after `rooms.<area>.floor`; null when the room has none. */
  floorId: string | null;
  /** Lights, including the `switch` entities given the light role. */
  lights: LightItem[];
  /** Only ever switched one by one: bulk actions and undo leave outlets alone. */
  outlets: OutletItem[];
  /** Switched one by one too, like the outlets. */
  equipment: EquipmentItem[];
  appliances: ApplianceItem[];
  actions: ActionItem[];
  climate: ClimateItem[];
  covers: CoverItem[];
  /** The covers shown as Flap (`role: flap`): the flap of a ceiling TV, in its own block after Cortinas. */
  flaps: CoverItem[];
  media: MediaItem[];
  access: AccessItem[];
  scenes: SceneItem[];
  /** What the configuration hides here (the hidden role, hide_entities), for the editor to show again. */
  hidden: HiddenItem[];
  /** Doors and windows of the room; "Janela aberta" while one is on. */
  openings: OpeningItem[];
  /** Motion, occupancy and presence sensors: "Ocupado" while one is on. */
  presence: string[];
  /** The thermometer and the hygrometer of the room, for "24° · 61%". */
  temperature: string | null;
  humidity: string | null;
  /** Every sensor of the room, for its Sensores block: doors, windows, presence, temperature, humidity. */
  sensors: SensorItem[];
  /** User ids this room is hidden for (`rooms.<area>.hidden_for`), for the tag of the edit mode. */
  hiddenFor: string[];
}

export interface HiddenItem {
  entityId: string;
  name: string;
}

export interface House {
  name: string;
  profile: ProfileId;
  /** Name of the first tab and of the home view: "Casa" for a home, "Início" elsewhere. */
  homeLabel: string;
  /** The floor tabs; empty unless the rooms shown sit on two or more floors. */
  floors: FloorItem[];
  rooms: Room[];
  /** Rooms hidden with rooms.<area>.hidden, for the editor to show again. */
  hiddenRooms: { areaId: string; name: string }[];
  scenes: SceneItem[];
  /** The scenes of the home screen: the pinned ones, else the first four of `scenes`; four at most. */
  homeScenes: SceneItem[];
  weatherEntityId: string | null;
  alerts: AlertItem[];
  security: Security;
  /** Rooms with only sensors: not on the home, but their page shows them when an alert leads there. */
  sensorRooms: Room[];
  /**
   * Areas with a device or an entity of their own that the home does not show (every item hidden, a
   * device with nothing placed): the edit mode lists them so the installer can open them. Administrators
   * only; empty otherwise.
   */
  quietRooms: Room[];
  /** Scenes and scripts not in Cenas yet, for "Adicionar cena" (administrators only; empty otherwise). */
  sceneCandidates: SceneCandidate[];
}

/** A scene or a script the installer can put in Cenas. */
export interface SceneCandidate {
  entityId: string;
  name: string;
}

/** Who sees a tab of the bar (`tabs.scenes`, `tabs.security`). */
export interface TabOverride {
  /** User ids of Home Assistant the tab is hidden for; administrators always see it. */
  hidden_for?: string[];
}

/** The tabs of the bar a person can be kept from. */
export type TabId = 'scenes' | 'security' | 'media';

export interface RoomOverride {
  order?: number;
  photo?: string;
  hidden?: boolean;
  /** A drawing id from src/art/drawings.ts; an id it does not know is ignored. */
  art?: string;
  /** A floor id of Home Assistant, to place the room on another floor without touching HA. */
  floor?: string;
  /** User ids of Home Assistant this is hidden for; administrators always see it. */
  hidden_for?: string[];
}

/** What the YAML says about one entity, before `readConfig` checks it. */
export interface EntityConfig {
  role?: string;
  /** The role it had before Não mostrar, given back by Mostrar. */
  shown_as?: string;
  name?: string;
  icon?: string;
  /** An area id; a scene or script also takes `none` (no room, only on Cenas). */
  area?: string;
  hide?: string[];
  /** A scene or script: the `light` or `switch` it follows; its button lights up while that one is on. */
  follows?: string;
  /** A scene or script on the home screen. */
  pinned?: boolean;
  remaining?: string;
  progress?: string;
  /** The power and energy sensors of an outlet or equipment, when the panel cannot match them. */
  power?: string;
  energy?: string;
  /** An air conditioner: the modes and the settings its sheet offers. */
  modes?: string[];
  controls?: string[];
  /** Place inside its block: lower first; items with none come after, by name. */
  order?: number;
  /** User ids of Home Assistant this is hidden for; administrators always see it. */
  hidden_for?: string[];
  /** How wide its card is: small (a third of the row), medium (half) or large (all of it). */
  size?: string;
  /** A pulse gate: the door contact or cover that says whether it is open. */
  sensor?: string;
  /** A speaker: the Music Assistant player that is the same device, or '' to keep them apart. */
  music_assistant?: string;
}

export interface HubbConfig {
  type?: string;
  name?: string;
  /** One of the eight places of src/model/profiles.ts; `home` when missing. */
  profile?: string;
  scenes?: string[];
  rooms?: Record<string, RoomOverride>;
  entities?: Record<string, EntityConfig>;
  hide_entities?: string[];
  tabs?: Partial<Record<TabId, TabOverride>>;
  /** Wall tablets, by the id of the Home Assistant user each is logged in as (src/model/tablet.ts). */
  tablets?: Record<string, TabletOverride>;
  /** The power sensor of the whole house, for the energy pill of the wide home; none: no pill. */
  house_power?: string;
}

/** What the YAML says about a wall tablet (`tablets.<user_id>`), before `readTablets` checks it. */
export interface TabletOverride {
  /** The area the tablet hangs in: the room it opens on and wakes up to. */
  room?: string;
  /** Minutes with no touch before it rests: 2, 5 (the default), 10, 15, or 0 for never. */
  rest_after?: number;
  /** A sensor that wakes it; `none` for none; missing: the presence sensors of its room. */
  presence?: string;
  /** The `notify` service of its Home Assistant app (`mobile_app_*`), to dim and light the screen. */
  notify?: string;
}
