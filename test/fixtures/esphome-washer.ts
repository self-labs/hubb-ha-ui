import type { FakeEntity } from '../helpers/fake-hass';

/**
 * A washer driven by a home-made ESPHome board: generic ESPHome entities with Portuguese names, all
 * on one device. The installer marks the state sensor with the appliance role (ESPHome is not among
 * the appliance platforms, or every ESPHome keypad would be suggested as one). The board keeps its
 * own settings and maintenance commands under the configuration category, which a resident never
 * sees, and the link between the board and the washer under diagnostic.
 */
export function esphomeWasherEntities(
  deviceId = 'd_lavadora_esp',
  state = 'Pronta',
  link = 'conectada',
  remaining = 'unknown',
  progress = 'unknown',
): FakeEntity[] {
  const e = (entity_id: string, s: string, friendly_name: string, attributes: Record<string, unknown> = {}, extra: Partial<FakeEntity> = {}): FakeEntity => ({
    entity_id,
    device_id: deviceId,
    state: s,
    attributes: { friendly_name, ...attributes },
    platform: 'esphome',
    ...extra,
  });
  const config = { entity_category: 'config' } as const;
  const diagnostic = { entity_category: 'diagnostic' } as const;
  return [
    e('sensor.lavadora_estado', state, 'Lavadora Estado'),
    e('sensor.lavadora_etapa', 'Molho', 'Lavadora Etapa'),
    e('sensor.lavadora_nivel_da_agua', 'Médio', 'Lavadora Nível da água'),
    e('sensor.lavadora_tempo_restante', remaining, 'Lavadora Tempo restante', { device_class: 'duration', unit_of_measurement: 'min' }),
    e('sensor.lavadora_progresso', progress, 'Lavadora Progresso', { unit_of_measurement: '%' }),
    e('sensor.lavadora_ciclos', '12', 'Lavadora Ciclos', {}, diagnostic),
    e('sensor.lavadora_conexao', link, 'Lavadora Conexão', {}, diagnostic),
    e('select.lavadora_programa', 'Normal', 'Lavadora Programa', { options: ['Normal', 'Rápido', 'Pesado'] }),
    e('select.lavadora_molho', 'Curto', 'Lavadora Molho', { options: ['Sem molho', 'Curto', 'Longo'] }),
    e('select.lavadora_nivel_de_roupa', 'Médio', 'Lavadora Nível de roupa', { options: ['Baixo', 'Médio', 'Alto'] }),
    e('switch.lavadora_reutilizar_agua', 'off', 'Lavadora Reutilizar água'),
    e('switch.lavadora_duplo_enxague', 'off', 'Lavadora Duplo enxágue'),
    e('switch.lavadora_turbo_centrifugacao', 'off', 'Lavadora Turbo centrifugação'),
    e('button.lavadora_iniciar', 'unknown', 'Lavadora Iniciar'),
    e('button.lavadora_desligar', 'unknown', 'Lavadora Desligar'),
    e('button.lavadora_pausar', 'unknown', 'Lavadora Pausar'),
    e('button.lavadora_retomar', 'unknown', 'Lavadora Retomar'),
    e('button.lavadora_avancar_etapa', 'unknown', 'Lavadora Avançar etapa'),
    e('switch.lavadora_keepalive', 'on', 'Lavadora Keepalive', {}, config),
    e('switch.lavadora_partida_automatica', 'on', 'Lavadora Partida automatica', {}, config),
    e('switch.lavadora_heartbeat_00_20', 'off', 'Lavadora Heartbeat 00 20', {}, config),
    e('button.lavadora_refazer_partida', 'unknown', 'Lavadora Refazer partida', {}, config),
    e('button.lavadora_reiniciar_esp32', 'unknown', 'Lavadora Reiniciar ESP32', {}, config),
    e('number.lavadora_descoberta_apos_energia', '30', 'Lavadora Descoberta apos energia', {}, config),
  ];
}
