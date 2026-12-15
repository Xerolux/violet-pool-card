/**
 * Violet Pool Card – Custom Lovelace Card for Home Assistant
 * © 2026 Xerolux | https://github.com/Xerolux/violet-pool-card
 *
 * Main Component – Violet Pool Card LitElement
 * Controls and visualises the Violet Pool Controller in Home Assistant.
 * Created by Xerolux | MIT License
 */

import { LitElement, html, css, TemplateResult, CSSResultGroup } from 'lit';
import { property, state } from 'lit/decorators.js';

// Import components
import './components/status-badge';
import './components/value-display';
import './components/detail-status';
import './components/warning-chips';
import './components/slider-control';
import './components/quick-actions';
import './components/duration-slider';
import './components/action-selector';
import './components/safety-toggle';
import './components/speed-slider';
import './components/calibration-status';
import './components/error-dashboard';
import './components/system-update';
import './components/pool-flow-diagram';
import type { QuickAction } from './components/quick-actions';

// Import utilities
import { ServiceCaller } from './utils/service-caller';
import { EntityHelper } from './utils/entity-helper';
import {
  dosedTodayMl,
  dosingStatus,
  dosingStatusEntries,
  isDosingActive,
  operatingMode,
  outputStateFromCode,
  pumpSpeedLevel,
  runtimeSeconds as integrationRuntimeSeconds,
} from './utils/integration-attributes';
import {
  CARD_TYPES_REQUIRING_ENTITY,
  CARD_TYPE_MAIN_ENTITY,
  buildEntityIndex,
  defaultDetailEntities,
  fallbackSuffix,
  resolveEntityId,
  resolveSlotEntity,
  type SlotResolution,
  type RegistryDisplayEntry,
} from './utils/entity-registry';
import {
  detectDosingType,
  dosingChannel,
  dosingMeasurement,
  isDosingType,
  normalizeDosingType,
  type DosingChannel,
  type DosingType,
} from './utils/dosing-type';
import { StateColorHelper } from './utils/state-color';
import { i18n, type TranslationKey } from './utils/i18n';
import {
  SATURATION_BALANCED_RANGE,
  isMissing,
  saturationIndex,
} from './utils/saturation-index';
import { PerformanceMonitor } from './utils/performance';
import { pumpSVG, heaterSVG, solarSVG, coverSVG, lightSVG, chemGaugeSVG, filterGaugeSVG, chartSVG, backwashSVG, refillSVG, solarSurplusSVG, flowRateSVG, inletSVG, counterCurrentSVG, chlorineCanisterSVG, phPlusCanisterSVG, phMinusCanisterSVG, flocculantCanisterSVG, waterThermometerSVG, phOrbSVG, chlorineOrbSVG, saltCrystalSVG, orpEnergySVG, automationRulesSVG, diagnosticsPulseSVG } from './utils/animated-icons';
import { SeverityModel, type SeverityAlert } from './utils/severity-model';
import { TrendHelper } from './utils/trend-helper';
import { getSystemCardGroups } from './utils/system-dashboard';
import {
  buildPoolFlowModel,
  type PoolFlowEntities,
  type PoolFlowMode,
  type PoolFlowOptions,
} from './utils/pool-flow';
import {
  resolveThresholds,
  resolveOrpBand,
  resolveAlertLevel,
  evaluate,
  levelColor,
  levelLabel,
  shouldReport,
  percentOfRange,
  formatRange,
  METRIC_DECIMALS,
  METRIC_UNITS,
  type ThresholdsConfig,
  type AlertLevel,
} from './utils/thresholds';


// HomeAssistant types
interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
  last_updated: string;
  context: { id: string; parent_id: unknown; user_id: unknown };
}

interface HomeAssistant {
  states: { [entity_id: string]: HassEntity };
  callService: (domain: string, service: string, serviceData?: Record<string, unknown>) => Promise<unknown>;
  locale?: { language: string };
  language?: string;
  /** Home Assistant's entity registry, as every card receives it. */
  entities?: Record<string, RegistryDisplayEntry>;
}

// ─────────────────────────── Exported helper types ───────────────────────────
export type CardSize = 'small' | 'medium' | 'large' | 'fullscreen';
export type Theme = 'classic' | 'midnight' | 'elegance' | 'vibrant' | 'pure' | 'frost' | 'glow' | 'metallic' | 'ocean' | 'sunset' | 'forest' | 'aurora' | 'lagoon';
export type Animation = 'none' | 'subtle' | 'smooth' | 'energetic';

/** Per-entity config for the details card — either a bare entity ID or a structured object. */
interface EntityConfig {
  entity: string;
  name?: string;
  icon?: string;
}

interface LovelaceCardConfig {
  type: string;
  entity?: string;
  entities?: (string | EntityConfig)[];
  card_type: 'pump' | 'heater' | 'solar' | 'dosing' | 'overview' | 'pool_flow' | 'details' | 'sensor' | 'cover' | 'light' | 'compact' | 'system' | 'chemical' | 'filter' | 'backwash' | 'refill' | 'overflow' | 'error' | 'calibration' | 'update' | 'solar_surplus' | 'flow_rate' | 'inlet' | 'counter_current' | 'chlorine_canister' | 'ph_plus_canister' | 'ph_minus_canister' | 'flocculant_canister' | 'digital_rules' | 'diagnostics' | 'maintenance' | 'alerts' | 'statistics' | 'comparison';
  name?: string;
  icon?: string;

  // Chemistry card options
  chemistry_type?: 'chlorine' | 'salt' | 'bromine' | 'ozone';
  show_temperature?: boolean;
  show_ph?: boolean;
  show_orp?: boolean;
  show_chlorine?: boolean;
  show_salt?: boolean;
  show_inlet?: boolean;

  // Pool flow diagram options
  flow_mode?: PoolFlowMode;
  flow_show_heater?: boolean;
  flow_show_solar?: boolean;
  flow_show_dosing?: boolean;
  flow_show_backwash?: boolean;
  flow_show_refill?: boolean;
  flow_show_chemistry?: boolean;
  flow_show_facts?: boolean;

  // PREMIUM DESIGN SYSTEM
  size?: CardSize;
  theme?: Theme;
  animation?: Animation;
  layout_variant?: 'standard' | 'glass' | 'dashboard' | 'focus';
  alarm_style?: 'soft' | 'outline' | 'pulse';
  accessibility_mode?: 'standard' | 'high_contrast' | 'reduced_motion';
  dashboard_mode?: 'default' | 'operations' | 'chemistry' | 'maintenance' | 'compact_mobile' | 'alarm_center';

  // Legacy (backward compatible)
  style?: 'standard' | 'modern' | 'luxury';
  show_flow_animation?: boolean;

  // Display Options
  show_state?: boolean;
  show_detail_status?: boolean;
  show_controls?: boolean;
  show_runtime?: boolean;
  show_history?: boolean;
  dosing_type?: 'chlorine' | 'free_chlorine' | 'electrolysis' | 'ph_minus' | 'ph_plus' | 'flocculant';

  // Customization
  accent_color?: string;
  icon_color?: string;
  gradient?: string;
  blur_intensity?: number;

  // Advanced customization
  custom_width?: number;
  custom_height?: number;
  custom_padding?: number;
  border_radius?: number;
  shadow_intensity?: 'none' | 'low' | 'medium' | 'high';

  // Actions
  tap_action?: Record<string, unknown>;
  hold_action?: Record<string, unknown>;
  double_tap_action?: Record<string, unknown>;
}

export interface VioletPoolCardConfig extends LovelaceCardConfig {
  // Dynamic entity naming - supports multiple controllers
  entity_prefix?: string;

  // Individual entity overrides
  pump_entity?: string;
  heater_entity?: string;
  solar_entity?: string;
  chlorine_entity?: string;
  ph_minus_entity?: string;
  ph_plus_entity?: string;
  pool_temp_entity?: string;
  outside_temp_entity?: string;
  absorber_temp_entity?: string;
  target_heater_temp_entity?: string;
  target_solar_temp_entity?: string;
  ph_value_entity?: string;
  orp_value_entity?: string;
  target_orp_entity?: string;
  target_ph_entity?: string;
  target_chlorine_entity?: string;
  target_entity?: string;

  // New entity types
  cover_entity?: string;
  light_entity?: string;
  filter_entity?: string;
  filter_pressure_entity?: string;
  backwash_entity?: string;
  refill_entity?: string;
  solar_surplus_entity?: string;
  flow_rate_entity?: string;
  inlet_entity?: string;
  counter_current_entity?: string;
  chlorine_level_entity?: string;
  ph_plus_level_entity?: string;
  ph_minus_level_entity?: string;
  flocculant_level_entity?: string;
  digital_rules_entity?: string;
  diagnostics_entity?: string;

  // Extended entity overrides for specialised card types
  pool_level_entity?: string;
  water_level_entity?: string;
  refill_valve_entity?: string;
  chlorine_value_entity?: string;
  solar_power_entity?: string;
  export_entity?: string;
  surplus_threshold?: number;
  title?: string;

  // Canister / level card helpers
  salt_level_entity?: string;
  level_entity?: string;
  max_level?: number;

  // User-configurable target ranges for the water values (see utils/thresholds)
  thresholds?: ThresholdsConfig;
  /**
   * Show the Langelier saturation index on the chemistry card.
   *
   * The controller measures pH and water temperature; calcium hardness and
   * alkalinity come from a test kit, so they are configured here - as a fixed
   * number, or as the entity id of an `input_number` holding the last result.
   */
  show_saturation_index?: boolean;
  /** Calcium hardness as ppm CaCO3: a number, or an entity holding one. */
  calcium_hardness?: number | string;
  /** Total alkalinity as ppm CaCO3: a number, or an entity holding one. */
  total_alkalinity?: number | string;
  /** Cyanuric acid in ppm. Optional; corrects the alkalinity when present. */
  cyanuric_acid?: number | string;
  /** Total dissolved solids in ppm. Defaults to 1000 when absent. */
  total_dissolved_solids?: number | string;
  /** How chatty the card is about out-of-range readings: all | warning | critical | none. */
  alerts?: AlertLevel;
  /** Legacy shorthand for `alerts: none`. */
  show_alerts?: boolean;
}

export class VioletPoolCard extends LitElement {
  @property({ attribute: false })
  public set hass(hass: HomeAssistant) {
    const oldHass = this._hass;
    this._hass = hass;
    // Detect language: prefer locale.language, fallback to language property
    const langStr = hass.locale?.language || hass.language;
    if (langStr) {
      // Switch i18n to German if language starts with 'de', else fallback to English
      i18n.setLanguage(langStr.startsWith('de') ? 'de' : 'en');
    }
    // Custom accessor: Lit does not generate one, so trigger the update manually
    this.requestUpdate('hass', oldHass);
  }

  public get hass(): HomeAssistant {
    return this._hass;
  }

  private _hass!: HomeAssistant;
  @state() private config!: VioletPoolCardConfig;

  public setConfig(config: VioletPoolCardConfig): void {
    if (!config.card_type) {
      throw new Error('You need to define a card_type');
    }

    // Only card types that cannot resolve an entity themselves need one
    // spelled out. Demanding it from every other type is what stopped
    // `card_type: pump` from working on its own.
    if (CARD_TYPES_REQUIRING_ENTITY.has(config.card_type) && !config.entity) {
      throw new Error('You need to define an entity');
    }

    if (config.dosing_type !== undefined) {
      const normalized = normalizeDosingType(config.dosing_type);
      if (normalized) {
        config = { ...config, dosing_type: normalized };
      }
    }

    // Enable performance monitoring in development
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      PerformanceMonitor.enable();
    }

    this.config = {
      show_state: true,
      show_detail_status: true,
      show_controls: true,
      show_runtime: false,
      show_history: false,
      size: 'medium',
      theme: 'classic',
      animation: 'smooth',
      layout_variant: 'glass',
      alarm_style: 'pulse',
      accessibility_mode: 'standard',
      dashboard_mode: 'default',
      blur_intensity: 10,
      style: 'standard',
      show_flow_animation: false,
      entity_prefix: 'violet_pool_controller',
      ...config,
    };
  }

  // Cache for computed card classes and styles
  private _cardClassCache = new Map<string, string>();
  private _cardStyleCache = new Map<string, string>();

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    // Clear render caches to free memory when card is removed from DOM
    this._cardClassCache.clear();
    this._cardStyleCache.clear();
    PerformanceMonitor.clearMetrics();
  }

  /** Cached registry index, rebuilt when Home Assistant hands over a new one. */
  private _entityIndexSource?: Record<string, RegistryDisplayEntry>;
  private _entityIndex = new Map<string, string>();

  /**
   * The lookup table "domain + translation key -> entity id" for this
   * controller. Empty until Home Assistant has handed the registry over.
   */
  private get _registryIndex(): Map<string, string> {
    const entities = this.hass?.entities;
    if (entities !== this._entityIndexSource) {
      this._entityIndexSource = entities;
      this._entityIndex = buildEntityIndex(entities, this.config?.entity_prefix);
    }
    return this._entityIndex;
  }

  /**
   * Resolve one of the integration's entities.
   *
   * The registry is asked first, so the card finds the entity whatever its id
   * happens to be. Only when the integration reports nothing for it does the
   * old guess from the prefix remain - that keeps setups working whose ids the
   * registry cannot explain (a renamed entity, a template sensor).
   */
  private _buildEntityId(domain: string, suffix: string): string {
    const prefix = this.config.entity_prefix || 'violet_pool_controller';
    return (
      resolveEntityId(this._registryIndex, domain, suffix) ??
      `${domain}.${prefix}_${fallbackSuffix(suffix)}`
    );
  }

  /**
   * Resolves a slot, accepting the read-only sensor when the switch that would
   * carry the controls is not available.
   */
  private _resolveSlot(domain: string, suffix: string): SlotResolution | undefined {
    return resolveSlotEntity(this._registryIndex, domain, suffix, (id) =>
      Boolean(this.hass?.states[id])
    );
  }

  /**
   * The note shown when a card is reading the sensor because its switch is
   * disabled in the entity registry - the state is there, the buttons are not.
   */
  private _renderDisabledSwitchNote(switchId: string | undefined): TemplateResult {
    return html`
      <div class="chem-alert-hint">
        <ha-icon icon="mdi:eye-off-outline"></ha-icon>
        <span>${i18n.t('switch_disabled_hint', { entity: switchId ?? '' })}</span>
      </div>
    `;
  }

  /**
   * The entity a card shows: the configured one, otherwise the default for its
   * card type, resolved through the registry like every other entity.
   */
  private _mainEntityId(config: VioletPoolCardConfig): string | undefined {
    if (config.entity) {
      return config.entity;
    }
    // The dosing card serves four channels. Without this the card type alone
    // always resolved the chlorine switch, so `dosing_type: ph_minus` could
    // only be reached by naming the entity by hand.
    if (config.card_type === 'dosing') {
      const type = isDosingType(config.dosing_type) ? config.dosing_type : 'chlorine';
      const channel = dosingChannel(type);
      const isLiquidChlorine = type === 'chlorine' || type === 'free_chlorine';
      const prefix = this.config.entity_prefix || 'violet_pool_controller';
      const candidates = [
        this._registryIndex.get(`select:${channel.modeTranslationKey}`),
        this._registryIndex.get(`sensor:${channel.translationKey}`),
        this._registryIndex.get(`switch:${channel.translationKey}`),
        `select.${prefix}_${isLiquidChlorine ? 'chlorine_dosing_mode' : type === 'ph_minus' ? 'ph_minus_dosing_mode' : type === 'ph_plus' ? 'ph_plus_dosing_mode' : 'flocculant_dosing_mode'}`,
        `select.${prefix}_${isLiquidChlorine ? 'chlordosier_modus' : type === 'ph_minus' ? 'ph_dosier_modus' : type === 'ph_plus' ? 'ph_dosier_modus_2' : 'flockungsmittel_modus'}`,
        `sensor.${prefix}_${isLiquidChlorine ? 'chlorine_dosing_system' : type === 'ph_minus' ? 'ph_minus_dosing_system' : type === 'ph_plus' ? 'ph_plus_dosing_system' : 'flocculant_dosing_system'}`,
        `sensor.${prefix}_${isLiquidChlorine ? 'chlor_dosiersystem' : type === 'ph_minus' ? 'ph_dosiersystem' : type === 'ph_plus' ? 'ph_dosiersystem_2' : 'flockmittel_dosiersystem'}`,
        `sensor.${prefix}_${isLiquidChlorine ? 'chlordosierung' : type === 'ph_minus' ? 'ph_dosierung' : type === 'ph_plus' ? 'ph_dosierung_2' : 'flockungsmitteldosierung'}`,
        `switch.${prefix}_${isLiquidChlorine ? 'chlorine_dosing' : type === 'ph_minus' ? 'dosing_ph_minus' : type === 'ph_plus' ? 'dosing_ph_plus' : 'flocculant_dosing'}`,
        `switch.${prefix}_${channel.legacySuffix}`,
      ];
      for (const cand of candidates) {
        if (cand && this.hass?.states && this.hass.states[cand]) {
          return cand;
        }
      }
      return (
        resolveEntityId(this._registryIndex, 'switch', channel.legacySuffix) ??
        this._registryIndex.get(`switch:${channel.translationKey}`) ??
        this._buildEntityId('switch', channel.legacySuffix)
      );
    }
    const fallback = CARD_TYPE_MAIN_ENTITY[config.card_type];
    return fallback ? this._getEntityId(config.card_type as keyof VioletPoolCardConfig, fallback.domain, fallback.suffix) : undefined;
  }

  /** The registry's translation key for an entity, when it reports one. */
  private _translationKeyOf(entityId: string | undefined): string | undefined {
    if (!entityId) {
      return undefined;
    }
    return this.hass?.entities?.[entityId]?.translation_key;
  }

  private _getEntityId(
    configKey: keyof VioletPoolCardConfig,
    domain: string,
    suffix: string,
    entitiesIndex?: number
  ): string {
    const configValue = this.config[configKey] as string | undefined;
    if (configValue) {
      return configValue;
    }
    if (entitiesIndex !== undefined && this.config.entities && this.config.entities[entitiesIndex]) {
      const entry = this.config.entities[entitiesIndex];
      return typeof entry === 'string' ? entry : entry.entity;
    }
    const direct = this._buildEntityId(domain, suffix);
    if (this.hass?.states && this.hass.states[direct]) {
      return direct;
    }

    const candidateMap: Record<string, string[]> = {
      filterpumpe: ['filter_pump', 'pump', 'filterpumpe', 'pumpe'],
      beleuchtung: ['light', 'lighting', 'beleuchtung'],
      beckenwasser: ['pool_temperature', 'water_temperature', 'poolwasser', 'wassertemperatur', 'beckenwasser', 'onewire1_value'],
      poolwasser: ['pool_temperature', 'water_temperature', 'beckenwasser', 'wassertemperatur', 'poolwasser', 'onewire1_value'],
      redoxpotential: ['orp_value', 'redox_potential', 'orp_wert', 'pool_redox', 'redox', 'orp', 'redoxpotential'],
      orp_wert: ['orp_value', 'redox_potential', 'redoxpotential', 'pool_redox', 'orp_wert'],
      solarabsorber: ['solar', 'solar_absorber', 'solar_heizer', 'sonnenkollektor', 'solarabsorber'],
      sonnenkollektor: ['solar', 'solar_absorber', 'solar_heizer', 'solarabsorber', 'sonnenkollektor'],
      chlor_dosierung: ['chlorine_dosing_mode', 'chlordosier_modus', 'chlorine_dosing_system', 'chlor_dosiersystem', 'chlordosierung', 'chlorine_dosing', 'chlor_dosierung'],
      dosierung_ph_2: ['ph_minus_dosing_mode', 'ph_dosier_modus', 'ph_minus_dosing_system', 'ph_dosiersystem', 'ph_dosierung', 'dosing_ph_minus', 'dosierung_ph_2'],
      dosierung_ph_1: ['ph_plus_dosing_mode', 'ph_dosier_modus_2', 'ph_plus_dosing_system', 'ph_dosiersystem_2', 'ph_dosierung_2', 'dosing_ph_plus', 'dosierung_ph_1'],
      flockmittel: ['flocculant_dosing_mode', 'flockungsmittel_modus', 'flocculant_dosing_system', 'flockmittel_dosiersystem', 'flockungsmitteldosierung', 'flocculant_dosing', 'flockmittel'],
      abdeckung: ['pool_cover', 'cover', 'pool_abdeckung', 'abdeckung'],
      redox_sollwert: ['orp_setpoint', 'target_orp', 'orp_sollwert', 'redox_sollwert'],
      ph_sollwert: ['ph_setpoint', 'target_ph', 'ph_sollwert'],
      dos_1_cl_remaining_range: ['dos_1_cl_remaining_range', 'chlor_kanisterinhalt_ml', 'chlorine_level', 'chlorine_canister_level'],
      dos_4_phm_remaining_range: ['dos_4_phm_remaining_range', 'ph_kanisterinhalt_ml', 'ph_minus_level', 'ph_minus_canister_level'],
      dos_5_php_remaining_range: ['dos_5_php_remaining_range', 'ph_kanisterinhalt_ml_2', 'ph_plus_level', 'ph_plus_canister_level'],
      dos_6_floc_remaining_range: ['dos_6_floc_remaining_range', 'flockmittel_kanisterinhalt_ml', 'flocculant_level', 'flocculant_canister_level'],
      chlorine_level: ['dos_1_cl_remaining_range', 'chlor_kanisterinhalt_ml', 'chlorine_level', 'chlorine_canister_level'],
      ph_minus_level: ['dos_4_phm_remaining_range', 'ph_kanisterinhalt_ml', 'ph_minus_level', 'ph_minus_canister_level'],
      ph_plus_level: ['dos_5_php_remaining_range', 'ph_kanisterinhalt_ml_2', 'ph_plus_level', 'ph_plus_canister_level'],
      flocculant_level: ['dos_6_floc_remaining_range', 'flockmittel_kanisterinhalt_ml', 'flocculant_level', 'flocculant_canister_level'],
      filterdruck: ['filter_pressure', 'filterdruck', 'adc1_value'],
      uberlaufbehalter: ['overflow_level', 'water_level', 'uberlaufbehalter', 'adc2_value'],
      pumpen_durchfluss: ['flow_rate', 'durchfluss', 'pumpen_durchfluss'],
      durchfluss: ['flow_rate', 'pumpen_durchfluss', 'durchfluss'],
      heizung: ['heater', 'pool_heater', 'pool_heizer', 'heizer', 'heizung'],
      ruckspulung: ['backwash_status', 'backwash_mode', 'backwash', 'ruckspulstatus', 'ruckspul_modus', 'ruckspulung'],
      refill: ['refill_status', 'refill_mode', 'refill', 'nachfullung', 'nachfullstatus', 'nachfull_modus', 'uberlaufbehalter'],
      chlorgehalt: ['chlorine_value', 'chlorine', 'pot_value', 'chlorgehalt'],
    };

    const domainCandidates: Record<string, string[]> = {
      switch: ['switch', 'binary_sensor', 'sensor', 'select'],
      climate: ['climate', 'switch', 'sensor'],
      sensor: ['sensor', 'binary_sensor', 'number'],
      number: ['number', 'sensor'],
      select: ['select', 'sensor', 'switch'],
      cover: ['cover'],
    };

    const domains = domainCandidates[domain] || [domain];
    const candidates = candidateMap[suffix] || [suffix];

    for (const d of domains) {
      for (const alt of candidates) {
        const altId = this._buildEntityId(d, alt);
        if (this.hass?.states && this.hass.states[altId]) {
          return altId;
        }
      }
    }

    return direct;
  }

  /**
   * Returns human-readable state label
   */
  private _getFriendlyState(state: string, cardType?: string): string {
    const map: Record<string, string> = {
      'on': i18n.t('state_on'),
      'off': i18n.t('state_off'),
      'auto': i18n.t('state_auto'),
      'heat': i18n.t('state_heat'),
      'heating': i18n.t('state_heat'),
      'cool': i18n.t('state_cool'),
      'cooling': i18n.t('state_cool'),
      'idle': i18n.t('state_idle'),
      'unavailable': i18n.t('state_unavailable'),
      'unknown': i18n.t('unknown'),
      'manual': i18n.t('state_manual'),
      'open': i18n.t('state_open'),
      'closed': i18n.t('state_closed'),
      'opening': i18n.t('state_opening'),
      'closing': i18n.t('state_closing'),
    };
    if (cardType === 'pump' && state === 'on') return i18n.t('state_running');
    return map[state] ?? state.charAt(0).toUpperCase() + state.slice(1);
  }

  /** Error card shown when a configured entity does not exist in Home Assistant. */
  private _renderEntityNotFound(entityId?: string): TemplateResult {
    return html` <ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('data_not_available')}</span><span class="error-entity">${entityId || ''}</span></div></div></ha-card> `;
  }

  /**
   * Returns percentage (0-100) of value within min-max range, clamped.
   */
  private _getValuePercent(value: number, min: number, max: number): number {
    if (max <= min) return 0;
    return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  }

  private _getEffectiveAlarmStyle(config: VioletPoolCardConfig = this.config): 'soft' | 'outline' | 'pulse' {
    if (config.accessibility_mode === 'reduced_motion' && config.alarm_style === 'pulse') {
      return 'outline';
    }
    return config.alarm_style || 'soft';
  }

  private _renderRecommendationList(recommendations: SeverityAlert[], title?: string): TemplateResult {
    if (recommendations.length === 0) return html``;
    const heading = title ?? i18n.t('recommendations');

    return html`
      <div class="recommendation-panel">
        <div class="section-title">
          <ha-icon icon="mdi:lightbulb-on-outline" style="--mdc-icon-size: 14px"></ha-icon>
          <span>${heading}</span>
          <span class="section-count">${recommendations.length}</span>
        </div>
        <div class="recommendation-list">
          ${recommendations.map((item) => html`
            <div class="recommendation-row severity-${item.severity}">
              <div class="recommendation-icon">
                <ha-icon icon="${item.icon}" style="--mdc-icon-size: 16px"></ha-icon>
              </div>
              <div class="recommendation-copy">
                <span class="recommendation-title">${item.text}</span>
                <span>${item.recommendation || item.text}</span>
              </div>
            </div>
          `)}
        </div>
      </div>
    `;
  }

  private _renderSparkline(values: number[], color = 'var(--card-accent,var(--vpc-primary))', ariaLabel = i18n.t('label_trend')): TemplateResult {
    if (values.length < 2) return html``;

    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const points = values.map((value, index) => {
      const x = (index / Math.max(values.length - 1, 1)) * 100;
      const y = 100 - (((value - min) / range) * 100);
      return `${x},${y}`;
    }).join(' ');

    return html`
      <div class="sparkline-wrap" role="img" aria-label="${ariaLabel}">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="sparkline-svg">
          <polyline points="${points}" class="sparkline-line" style="--sparkline-color:${color}"></polyline>
        </svg>
      </div>
    `;
  }

  private _renderChemIcon(kind: 'temperature' | 'ph' | 'orp' | 'chlorine' | 'salt', color: string, active = true): TemplateResult {
    const icon = kind === 'temperature'
      ? waterThermometerSVG(active, color)
      : kind === 'ph'
        ? phOrbSVG(active, color)
        : kind === 'orp'
          ? orpEnergySVG(active, color)
          : kind === 'salt'
            ? saltCrystalSVG(active, color)
            : chlorineOrbSVG(active, color);

    return html`<span class="chem-svg-icon" aria-hidden="true">${icon}</span>`;
  }

  private _renderDosingVisual(dosingType: string, color: string, currentValue?: number, maxValue?: number): TemplateResult {
    const level = currentValue ?? maxValue ?? 66;
    const capacity = maxValue || 100;

    if (dosingType === 'chlorine' || dosingType === 'free_chlorine') {
      return html`<span class="chem-svg-icon" aria-hidden="true">${chlorineCanisterSVG(level, capacity, color)}</span>`;
    }
    if (dosingType === 'ph_plus') {
      return html`<span class="chem-svg-icon" aria-hidden="true">${phPlusCanisterSVG(level, capacity, color)}</span>`;
    }
    if (dosingType === 'ph_minus') {
      return html`<span class="chem-svg-icon" aria-hidden="true">${phMinusCanisterSVG(level, capacity, color)}</span>`;
    }
    if (dosingType === 'flocculant') {
      return html`<span class="chem-svg-icon" aria-hidden="true">${flocculantCanisterSVG(level, capacity, color)}</span>`;
    }

    return html`<ha-icon icon="${this._getDosingIcon(dosingType)}"></ha-icon>`;
  }

  /**
   * Open more-info dialog for an entity
   */
  private _showMoreInfo(entityId: string): void {
    const event = new CustomEvent('hass-more-info', {
      detail: { entityId },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }

  /**
   * Convert HSV to RGB for color wheel
   */
  private _hsvToRgb(h: number, s: number, v: number): [number, number, number] {
    let r = 0, g = 0, b = 0;

    if (s === 0) {
      r = g = b = v; // achromatic (gray)
    } else {
      const i = Math.floor(h * 6);
      const f = h * 6 - i;
      const p = v * (1 - s);
      const q = v * (1 - f * s);
      const t = v * (1 - (1 - f) * s);

      switch (i % 6) {
        case 0: r = v; g = t; b = p; break;
        case 1: r = q; g = v; b = p; break;
        case 2: r = p; g = v; b = t; break;
        case 3: r = p; g = q; b = v; break;
        case 4: r = t; g = p; b = v; break;
        case 5: r = v; g = p; b = q; break;
      }
    }

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  private _getRgbColorName(rgb: [number, number, number] | null): string {
    if (!rgb) return i18n.t('color_none');

    const [r, g, b] = rgb;

    // Check for near-white
    if (r > 200 && g > 200 && b > 200) return i18n.t('color_white');

    // Check for near-black
    if (r < 50 && g < 50 && b < 50) return i18n.t('color_black');

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    // Hue calculation
    let hue = 0;
    if (delta !== 0) {
      if (max === r) {
        hue = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
      } else if (max === g) {
        hue = ((b - r) / delta + 2) / 6;
      } else {
        hue = ((r - g) / delta + 4) / 6;
      }
    }

    // Saturation
    const saturation = max === 0 ? 0 : delta / max;

    // Determine color name based on hue
    if (saturation < 0.1) {
      return i18n.t('color_gray');
    }

    if (hue < 0.05 || hue >= 0.95) return i18n.t('color_red');
    if (hue < 0.15) return i18n.t('color_orange');
    if (hue < 0.25) return i18n.t('color_yellow');
    if (hue < 0.4) return i18n.t('color_green');
    if (hue < 0.55) return i18n.t('color_cyan');
    if (hue < 0.7) return i18n.t('color_blue');
    if (hue < 0.85) return i18n.t('color_magenta');
    return i18n.t('color_red');
  }

  protected render(): TemplateResult {
    if (!this.config || !this.hass) {
      return html``;
    }

    PerformanceMonitor.markStart('card-render');

    if (this.config.entity) {
      const entity = this.hass.states[this.config.entity];
      if (!entity) {
        return this._renderEntityNotFound(this.config.entity);
      }
    }

    let result: TemplateResult;
    switch (this.config.card_type) {
      case 'pump':
        result = this.renderPumpCard(); break;
      case 'heater':
        result = this.renderHeaterCard(); break;
      case 'solar':
        result = this.renderSolarCard(); break;
      case 'dosing':
        result = this.renderDosingCard(); break;
      case 'overview':
        result = this.renderOverviewCard(); break;
      case 'pool_flow':
        result = this.renderPoolFlowCard(); break;
      case 'compact':
        result = this.renderCompactCard(); break;
      case 'system':
        result = this.renderSystemCard(); break;
      case 'details':
        result = this.renderDetailsCard(); break;
      case 'chemical':
        result = this.renderChemicalCard(); break;
      case 'sensor':
        result = this.renderSensorCard(); break;
      case 'cover':
        result = this.renderCoverCard(); break;
      case 'light':
        result = this.renderLightCard(); break;
      case 'filter':
        result = this.renderFilterCard(); break;
      case 'backwash':
        result = this.renderBackwashCard(); break;
      case 'refill':
        result = this.renderRefillCard(); break;
      case 'solar_surplus':
        result = this.renderSolarSurplusCard(); break;
      case 'flow_rate':
        result = this.renderFlowRateCard(); break;
      case 'inlet':
        result = this.renderInletCard(); break;
      case 'counter_current':
        result = this.renderCounterCurrentCard(); break;
      case 'chlorine_canister':
        result = this.renderChlorineCanisterCard(); break;
      case 'ph_plus_canister':
        result = this.renderPhPlusCanisterCard(); break;
      case 'ph_minus_canister':
        result = this.renderPhMinusCanisterCard(); break;
      case 'flocculant_canister':
        result = this.renderFlocculantCanisterCard(); break;
      case 'digital_rules':
        result = this.renderDigitalRulesCard(); break;
      case 'diagnostics':
        result = this.renderDiagnosticsCard(); break;
      case 'maintenance':
        result = this.renderCalibrationCard(); break;
      case 'alerts':
        result = this.renderErrorCard(); break;
      case 'statistics':
        result = this.renderStatisticsCard(); break;
      case 'comparison':
        result = this.renderComparisonCard(); break;
      case 'calibration':
        result = this.renderCalibrationCard(); break;
      case 'error':
        result = this.renderErrorCard(); break;
      case 'overflow':
        result = this.renderOverflowCard(); break;
      case 'update':
        result = this.renderUpdateCard(); break;
      default:
        result = html` <ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">Unknown Card Type</span><span class="error-entity">${this.config.card_type}</span></div></div></ha-card> `;
    }

    const renderTime = PerformanceMonitor.markEnd('card-render');
    if (renderTime > 0) {
      PerformanceMonitor.logCardMetrics(this.config.card_type, renderTime);
    }

    return result;
  }

  private _getCardClasses(isActive: boolean, config: VioletPoolCardConfig): string {
    const cacheKey = `${isActive}-${config.size || 'medium'}-${config.theme || config.style}-${config.animation}-${config.show_flow_animation}-${config.layout_variant || 'standard'}-${config.alarm_style || 'soft'}-${config.accessibility_mode || 'standard'}-${config.dashboard_mode || 'default'}`;
    
    const cached = this._cardClassCache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const classes = [];

    classes.push(`size-${config.size || 'medium'}`);

    if (config.theme) {
      classes.push(`theme-${config.theme}`);
    } else {
      classes.push(config.style || 'standard');
    }

    if (config.accessibility_mode) {
      classes.push(`a11y-${config.accessibility_mode.replace('_', '-')}`);
    }

    if (config.animation && config.animation !== 'none' && config.accessibility_mode !== 'reduced_motion') {
      classes.push(`animation-${config.animation}`);
    } else if (config.accessibility_mode === 'reduced_motion') {
      classes.push('animation-none');
    }

    if (config.layout_variant) {
      classes.push(`layout-${config.layout_variant}`);
    }

    if (config.alarm_style) {
      classes.push(`alarm-${config.alarm_style}`);
    }

    if (config.dashboard_mode) {
      classes.push(`mode-${config.dashboard_mode}`);
    }

    if ((config.show_flow_animation || config.animation === 'energetic') && isActive) {
      classes.push('flow-active');
    }

    if (isActive) {
      classes.push('is-active');
    }

    const result = classes.join(' ');
    this._cardClassCache.set(cacheKey, result);
    
    // Limit cache size
    if (this._cardClassCache.size > 50) {
      const firstKey = this._cardClassCache.keys().next().value;
      if (firstKey) {
        this._cardClassCache.delete(firstKey);
      }
    }

    return result;
  }

  private _getCardStyles(config: VioletPoolCardConfig): string {
    const cacheKey = `${config.custom_width}-${config.custom_height}-${config.custom_padding}-${config.border_radius}-${config.shadow_intensity}`;
    
    const cached = this._cardStyleCache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const styles: string[] = [];

    if (config.custom_width) {
      styles.push(`width: ${config.custom_width}px;`);
    }

    if (config.custom_height) {
      styles.push(`height: ${config.custom_height}px;`);
    }

    if (config.custom_padding) {
      styles.push(`--vpc-spacing: ${config.custom_padding}px;`);
    }

    if (config.border_radius) {
      styles.push(`--vpc-radius: ${config.border_radius}px;`);
    }

    if (config.shadow_intensity) {
      const shadows = {
        none: 'none',
        low: '0 2px 8px rgba(0,0,0,0.06)',
        medium: '0 4px 20px rgba(0,0,0,0.1), 0 2px 6px rgba(0,0,0,0.05)',
        high: '0 8px 30px rgba(0,0,0,0.15), 0 4px 12px rgba(0,0,0,0.08)',
      };
      styles.push(`--vpc-shadow: ${shadows[config.shadow_intensity]};`);
    }

    const result = styles.join(' ');
    this._cardStyleCache.set(cacheKey, result);
    
    // Limit cache size
    if (this._cardStyleCache.size > 50) {
      const firstKey = this._cardStyleCache.keys().next().value;
      if (firstKey) {
        this._cardStyleCache.delete(firstKey);
      }
    }

    return result;
  }

  /**
   * Render loading skeleton for entity while data loads
   */
  private _renderLoadingSkeleton(config: VioletPoolCardConfig): TemplateResult {
    return html`
      <ha-card class="${this._getCardClasses(false, config)}" style="${this._getCardStyles(config)}">
        <div class="accent-bar" style="opacity: 0.3;"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="background: linear-gradient(90deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.05) 100%); background-size: 1000px 100%; animation: skeleton-loading 2s infinite;"></div>
            <div class="header-info">
              <div style="width: 120px; height: 18px; background: linear-gradient(90deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.05) 100%); background-size: 1000px 100%; animation: skeleton-loading 2s infinite; border-radius: 4px; margin-bottom: 8px;"></div>
              <div style="width: 80px; height: 14px; background: linear-gradient(90deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.05) 100%); background-size: 1000px 100%; animation: skeleton-loading 2s infinite; border-radius: 4px;"></div>
            </div>
          </div>
          <div style="margin-top: 12px; height: 48px; background: linear-gradient(90deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.05) 100%); background-size: 1000px 100%; animation: skeleton-loading 2s infinite; border-radius: 8px;"></div>
          <div style="margin-top: 12px; height: 44px; background: linear-gradient(90deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.05) 100%); background-size: 1000px 100%; animation: skeleton-loading 2s infinite; border-radius: 8px;"></div>
        </div>
      </ha-card>
    `;
  }

  /**
   * Render Quick-Settings Panel with common pool actions
   */
  private _renderQuickSettingsPanel(): TemplateResult {
    const heaterEntityId = this._getEntityId('heater_entity', 'climate', 'heizung', 1);

    return html`
      <div style="display: grid; gap: 8px; padding: 12px; background: var(--vpc-surface); border-radius: 12px; margin-top: 12px;">
        <!-- Heater Control -->
        <button style="padding: 10px; border: 1px solid var(--vpc-warning); border-radius: 8px; background: transparent; color: var(--vpc-warning); font-weight: 600; cursor: pointer; font-size: 12px;"
                @click="${(e: Event) => { e.stopPropagation(); this.hass.callService('climate', 'set_temperature', { entity_id: heaterEntityId, temperature: 26 }); }}">
          🔥 ${i18n.t('heater_plus_two')}
        </button>
      </div>
    `;
  }

  /**
   * Get accent color for card type
   */
  private _getAccentColor(cardType: string, config: VioletPoolCardConfig): string {
    if (config.accent_color) return config.accent_color;
    switch (cardType) {
      case 'pump': return '#2196F3';
      case 'heater': return '#FF5722';
      case 'solar': return '#FF9800';
      case 'dosing': return '#4CAF50';
      case 'overview': return '#7C4DFF';
      case 'cover': return '#5AC8FA';
      case 'light': return '#AF52DE';
      case 'filter': return '#FF9500';
      case 'backwash': return '#00BCD4';
      case 'refill': return '#00BCD4';
      case 'solar_surplus': return '#FFB300';
      case 'flow_rate': return '#2196F3';
      case 'inlet': return '#00BCD4';
      case 'counter_current': return '#9C27B0';
      case 'chlorine_canister': return '#4CAF50';
      case 'ph_plus_canister': return '#2196F3';
      case 'ph_minus_canister': return '#FF9800';
      case 'flocculant_canister': return '#9C27B0';
      case 'digital_rules': return '#00BCD4';
      case 'diagnostics': return '#9C27B0';
      case 'calibration': return '#FF6B6B';
      case 'error': return '#FF3B30';
      case 'overflow': return '#FF9500';
      case 'update': return '#00B4FF';
      default: return '#2196F3';
    }
  }

  private renderSystemCard(): TemplateResult {
    const pumpEntity = this._getEntityId('pump_entity', 'switch', 'filterpumpe', 0);
    const heaterEntity = this._getEntityId('heater_entity', 'climate', 'heizung', 1);
    const solarEntity = this._getEntityId('solar_entity', 'climate', 'solarabsorber', 2);
    const dosingEntity = this._getEntityId('chlorine_entity', 'switch', 'chlor_dosierung', 3);
    const layoutVariant = this.config.layout_variant || 'glass';
    const dashboardMode = this.config.dashboard_mode || 'default';

    const createSubConfig = (type: string, entity: string, extra: Partial<VioletPoolCardConfig> = {}): VioletPoolCardConfig | null => {
      if (!['overview', 'chemical', 'details'].includes(type) && !this.hass.states[entity]) return null;
      return {
        ...this.config,
        card_type: type as VioletPoolCardConfig['card_type'],
        entity: entity,
        // Ensure entity_prefix is always propagated to sub-cards (bug fix)
        entity_prefix: this.config.entity_prefix || 'violet_pool_controller',
        ...extra
      };
    };

    const coverEntitySys = this._getEntityId('cover_entity', 'cover', 'abdeckung');
    const lightEntitySys = this._getEntityId('light_entity', 'switch', 'beleuchtung');
    const filterEntitySys = this._getEntityId('filter_entity', 'sensor', 'filterdruck');
    const backwashEntitySys = this._getEntityId('backwash_entity', 'switch', 'ruckspulung');
    const refillEntitySys = this._getEntityId('refill_entity', 'sensor', 'uberlaufbehalter');
    const solarSurplusEntitySys = this._getEntityId('solar_surplus_entity', 'sensor', 'pv_uberschuss_status');
    const flowRateEntitySys = this._getEntityId('flow_rate_entity', 'sensor', 'pumpen_durchfluss');
    const inletEntitySys = this._getEntityId('inlet_entity', 'sensor', 'inlet_status');
    const counterCurrentEntitySys = this._getEntityId('counter_current_entity', 'switch', 'counter_current');
    const chlorineCanisterEntitySys = this._getEntityId('chlorine_level_entity', 'sensor', 'dos_1_cl_remaining_range');
    const phPlusCanisterEntitySys = this._getEntityId('ph_plus_level_entity', 'sensor', 'dos_5_php_remaining_range');
    const phMinusCanisterEntitySys = this._getEntityId('ph_minus_level_entity', 'sensor', 'dos_4_phm_remaining_range');
    const flocculantCanisterEntitySys = this._getEntityId('flocculant_level_entity', 'sensor', 'dos_6_floc_remaining_range');
    const digitalRulesEntitySys = this._getEntityId('digital_rules_entity', 'switch', 'schaltregel_1');
    const diagnosticsEntitySys = this._getEntityId('diagnostics_entity', 'sensor', 'diagnostics_status');

    const overviewConfig = createSubConfig('overview', '', { name: 'Pool Overview' });
    const pumpConfig = createSubConfig('pump', pumpEntity, { show_runtime: true });
    const heaterConfig = createSubConfig('heater', heaterEntity);
    const solarConfig = createSubConfig('solar', solarEntity);
    const dosingConfig = createSubConfig('dosing', dosingEntity, { dosing_type: 'chlorine' });
    const coverConfig = createSubConfig('cover', coverEntitySys);
    const lightConfig = createSubConfig('light', lightEntitySys);
    const filterConfig = createSubConfig('filter', filterEntitySys);
    const backwashConfig = createSubConfig('backwash', backwashEntitySys);
    const refillConfig = createSubConfig('refill', refillEntitySys);
    const solarSurplusConfig = createSubConfig('solar_surplus', solarSurplusEntitySys);
    const flowRateConfig = createSubConfig('flow_rate', flowRateEntitySys);
    const inletConfig = createSubConfig('inlet', inletEntitySys);
    const counterCurrentConfig = createSubConfig('counter_current', counterCurrentEntitySys);
    const chlorineCanisterConfig = createSubConfig('chlorine_canister', chlorineCanisterEntitySys);
    const phPlusCanisterConfig = createSubConfig('ph_plus_canister', phPlusCanisterEntitySys);
    const phMinusCanisterConfig = createSubConfig('ph_minus_canister', phMinusCanisterEntitySys);
    const flocculantCanisterConfig = createSubConfig('flocculant_canister', flocculantCanisterEntitySys);
    const digitalRulesConfig = createSubConfig('digital_rules', digitalRulesEntitySys, { name: 'Digital Rules' });
    const diagnosticsConfig = createSubConfig('diagnostics', diagnosticsEntitySys, { name: 'Diagnostics' });
    const chemicalConfig = createSubConfig('chemical', '', { name: 'Water Chemistry', show_controls: false });
    const groups = getSystemCardGroups(
      dashboardMode,
      [pumpConfig, heaterConfig, solarConfig, dosingConfig, counterCurrentConfig],
      [coverConfig, lightConfig, filterConfig, flowRateConfig, inletConfig, solarSurplusConfig, backwashConfig, refillConfig, chlorineCanisterConfig, phPlusCanisterConfig, phMinusCanisterConfig, flocculantCanisterConfig, digitalRulesConfig, diagnosticsConfig],
      [filterConfig, backwashConfig, refillConfig, coverConfig, lightConfig, diagnosticsConfig],
      [heaterConfig, pumpConfig, solarConfig, counterCurrentConfig],
      [filterConfig, dosingConfig, solarSurplusConfig, coverConfig, diagnosticsConfig]
    );
    const controlCards = groups.controlCards;
    const utilityCards = groups.utilityCards;

    const totalCards = [overviewConfig, chemicalConfig, ...controlCards, ...utilityCards].filter(Boolean).length;

    return html`
      <div class="system-shell layout-${layoutVariant} mode-${dashboardMode}">
        <div class="system-hero-panel">
          <div class="system-hero-copy">
            <span class="system-kicker">Violet Control Center</span>
            <h2>${this.config.name || 'Pool Dashboard'}</h2>
            <p>${i18n.t('dashboard_summary', { count: totalCards, mode: dashboardMode.replace('_', ' ') })}</p>
          </div>
          <div class="system-hero-pills">
            <span class="system-pill">Layout: ${layoutVariant}</span>
            <span class="system-pill">Mode: ${dashboardMode.replace('_', ' ')}</span>
            <span class="system-pill">Theme: ${this.config.theme || this.config.style || 'classic'}</span>
            <span class="system-pill">Animation: ${this.config.animation || 'smooth'}</span>
          </div>
        </div>

        ${overviewConfig ? html`<div class="system-overview-slot">${this.renderOverviewCard(overviewConfig)}</div>` : ''}
        ${dashboardMode === 'chemistry' && chemicalConfig ? html`<div class="system-overview-slot">${this.renderChemicalCard(chemicalConfig)}</div>` : ''}
        ${dashboardMode === 'alarm_center' && chemicalConfig ? html`<div class="system-overview-slot">${this.renderChemicalCard(chemicalConfig)}</div>` : ''}

        ${controlCards.length > 0 ? html`
          <div class="system-section-block">
            <div class="system-section-header">
              <div>
                <span class="system-section-kicker">Steuerung</span>
                <h3>Aktive Technik</h3>
              </div>
              <span class="system-section-count">${controlCards.length} Karten</span>
            </div>
            <div class="system-grid system-grid-primary">
              ${controlCards.map((card) => (card ? this._renderCardByType(card) : html``))}
            </div>
          </div>
        ` : ''}

        ${utilityCards.length > 0 ? html`
          <div class="system-section-block">
            <div class="system-section-header">
              <div>
                <span class="system-section-kicker">Peripherie</span>
                <h3>${i18n.t('overview_comfort_maintenance')}</h3>
              </div>
              <span class="system-section-count">${utilityCards.length} Karten</span>
            </div>
            <div class="system-grid system-grid-secondary">
              ${utilityCards.map((card) => (card ? this._renderCardByType(card) : html``))}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  private _renderCardByType(card: VioletPoolCardConfig): TemplateResult {
    switch (card.card_type) {
      case 'pump': return this.renderPumpCard(card);
      case 'heater': return this.renderHeaterCard(card);
      case 'solar': return this.renderSolarCard(card);
      case 'dosing': return this.renderDosingCard(card);
      case 'cover': return this.renderCoverCard(card);
      case 'light': return this.renderLightCard(card);
      case 'filter': return this.renderFilterCard(card);
      case 'backwash': return this.renderBackwashCard(card);
      case 'refill': return this.renderRefillCard(card);
      case 'solar_surplus': return this.renderSolarSurplusCard(card);
      case 'flow_rate': return this.renderFlowRateCard(card);
      case 'pool_flow': return this.renderPoolFlowCard(card);
      case 'inlet': return this.renderInletCard(card);
      case 'counter_current': return this.renderCounterCurrentCard(card);
      case 'chlorine_canister': return this.renderChlorineCanisterCard(card);
      case 'ph_plus_canister': return this.renderPhPlusCanisterCard(card);
      case 'ph_minus_canister': return this.renderPhMinusCanisterCard(card);
      case 'flocculant_canister': return this.renderFlocculantCanisterCard(card);
      case 'digital_rules': return this.renderDigitalRulesCard(card);
      case 'diagnostics': return this.renderDiagnosticsCard(card);
      default: return html``;
    }
  }

  private renderPumpCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) return this._renderLoadingSkeleton(config);
    const state = entity.state;
    const name = config.name || entity.attributes.friendly_name || 'Pump';
    const accentColor = this._getAccentColor('pump', config);

    // Read what the integration publishes, not the raw controller keys: the
    // speed used to come back undefined here, so a running pump drew as "OFF".
    const currentSpeed = pumpSpeedLevel(entity.attributes) ?? 0;
    const currentMode = operatingMode(entity.attributes) || 'manual';

    const rpmValues = [0, 1, 2, 3].map(
      (band) => Number(entity.attributes?.[`PUMP_RPM_${band}`]) || 0
    );
    const currentRPM = rpmValues[currentSpeed] || 0;

    const runtimeSeconds = integrationRuntimeSeconds(entity.attributes) ?? 0;
    const detailState =
      (entity.attributes?.PUMPSTATE as string) || (entity.attributes?.raw_state as string) || '';
    const runtimeHours = Math.floor(runtimeSeconds / 3600);
    const runtimeMinutes = Math.floor((runtimeSeconds % 3600) / 60);
    const runtimeDisplay = runtimeHours > 0
      ? `${runtimeHours}h ${runtimeMinutes}min`
      : `${runtimeMinutes}min`;

    const speedColor = StateColorHelper.getPumpSpeedColor(currentSpeed);
    const isRunning = state === 'on' || currentSpeed > 0;
    const pumpRecommendations = SeverityModel.getPumpRecommendations(currentSpeed, isRunning, currentMode).map((text) => ({
      text,
      severity: currentSpeed >= 3 ? 'warning' as const : 'info' as const,
      icon: currentSpeed >= 3 ? 'mdi:flash-alert' : 'mdi:leaf-circle',
      recommendation: text,
    }));
    const speedLabels = ['OFF', 'ECO', 'Normal', 'Boost'];
    const speedColors = ['#8E8E93', '#34C759', '#FF9F0A', '#FF3B30'];
    const speedIcons = ['mdi:power-off', 'mdi:speedometer-slow', 'mdi:speedometer-medium', 'mdi:speedometer'];

    // Mode Quick Actions (OFF/AUTO/MANUAL)
    const modeActions: QuickAction[] = [
      {
        icon: 'mdi:power-off',
        label: 'OFF',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.forcePumpOff(entityId);
        },
        active: currentMode === 'off' || !isRunning,
        color: '#757575',
      },
      {
        icon: 'mdi:leaf',
        label: 'ECO',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.setPumpEcoMode(entityId);
        },
        active: false,
        color: '#34C759',
      },
      {
        icon: 'mdi:flash',
        label: 'BOOST',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.setPumpBoostMode(entityId);
        },
        active: false,
        color: '#FF3B30',
      },
      {
        icon: 'mdi:autorenew',
        label: 'AUTO',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.setPumpAuto(entityId);
        },
        active: currentMode === 'auto',
        color: '#2196F3',
      },
    ];

    // Timer Quick Actions (30min, 1h, 2h, 4h)
    const timerActions: QuickAction[] = [
      {
        icon: 'mdi:timer-outline',
        label: '30m',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.controlPump(entityId, 'speed_control', currentSpeed > 0 ? currentSpeed : 2, 30 * 60);
        },
        active: false,
        color: '#4CAF50',
      },
      {
        icon: 'mdi:timer',
        label: '1h',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.controlPump(entityId, 'speed_control', currentSpeed > 0 ? currentSpeed : 2, 60 * 60);
        },
        active: false,
        color: '#4CAF50',
      },
      {
        icon: 'mdi:timer-sand',
        label: '2h',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.controlPump(entityId, 'speed_control', currentSpeed > 0 ? currentSpeed : 2, 2 * 60 * 60);
        },
        active: false,
        color: '#4CAF50',
      },
      {
        icon: 'mdi:timer-sand-full',
        label: '4h',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.controlPump(entityId, 'speed_control', currentSpeed > 0 ? currentSpeed : 2, 4 * 60 * 60);
        },
        active: false,
        color: '#4CAF50',
      },
    ];

    return html` <ha-card class="${this._getCardClasses(isRunning, config)}" style="--card-accent: ${accentColor}" @click="${() => this._showMoreInfo(entityId)}" ><div class="accent-bar"></div><div class="card-content"><div class="header"><div class="header-icon ${isRunning ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">${config.icon ? html`<ha-icon icon="${config.icon}" class="${isRunning ? 'pump-running' : ''}"></ha-icon>` : pumpSVG(currentSpeed, accentColor)}</div><div class="header-info"><span class="name">${name}</span><span class="header-subtitle" style="${isRunning ? `color: ${speedColor.color}` : ''}">
                ${isRunning
                  ? `${speedLabels[currentSpeed]}${currentRPM > 0 ? ` \u00B7 ${currentRPM} RPM` : ''}`
                  : this._getFriendlyState(state, 'pump')}
              </span>
            </div>
            ${config.show_state
              ? html`<vpc-status-badge .state="${state}" .pulse="${isRunning}"></vpc-status-badge>`
              : ''}
          </div>

          <div class="insight-grid insight-grid-pump">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_mode')}</span>
              <span class="insight-value">${currentMode.toUpperCase()}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_power')}</span>
              <span class="insight-value" style="color:${speedColor.color}">${speedLabels[currentSpeed]}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">RPM</span>
              <span class="insight-value">${currentRPM || 0}</span>
            </div>
          </div>

          <!-- Speed Segments Visual Indicator -->
          <div class="speed-segments-container">
            <div class="speed-segments">
              ${[1, 2, 3].map(level => {
                const speedHelp = [
                  '',
                  i18n.t('pump_mode_eco_desc'),
                  i18n.t('pump_mode_normal_desc'),
                  i18n.t('pump_mode_boost_desc')
                ];
                return html` <button class="speed-segment tooltip-wrap ${currentSpeed === level ? 'seg-active' : currentSpeed > level ? 'seg-past' : ''}" style="--seg-color: ${speedColors[level]}" @click="${(e: Event) => { e.stopPropagation(); const sc = new ServiceCaller(this.hass); sc.setPumpSpeed(entityId, level); }}" ><ha-icon icon="${speedIcons[level]}" style="--mdc-icon-size: 14px"></ha-icon><span>${speedLabels[level]}</span>
                  <div class="t-tip t-up">
                    <div class="t-tip-title">${speedLabels[level]}-Geschwindigkeit</div>
                    <div class="t-tip-desc">${speedHelp[level]}</div>
                  </div>
                </button> `;
              })}
            </div>
            <button
              class="speed-off-btn tooltip-wrap ${currentSpeed === 0 ? 'seg-active' : ''}"
              style="--seg-color: ${speedColors[0]}"
              @click="${(e: Event) => { e.stopPropagation(); const sc = new ServiceCaller(this.hass); sc.turnOff(entityId); }}"
            >
              <ha-icon icon="mdi:power" style="--mdc-icon-size: 16px"></ha-icon>
              <div class="t-tip t-up">
                <div class="t-tip-title">${i18n.t('pump_off_title')}</div>
                <div class="t-tip-desc">${i18n.t('pump_off_desc')}</div>
              </div>
            </button>
          </div>

          <!-- Mode Control (OFF/AUTO/MANUAL) -->
          ${config.show_controls
            ? html`<vpc-quick-actions .actions="${modeActions}"></vpc-quick-actions>`
            : ''}

          <!-- Timer Control (30min, 1h, 2h, 4h) -->
          ${config.show_controls
            ? html`
              <div style="display: flex; gap: 8px; margin-top: 12px;">
                <div style="flex: 1; font-size: 11px; font-weight: 600; color: var(--vpc-text-secondary); text-transform: uppercase; letter-spacing: 0.5px;">
                  Timer
                </div>
              </div>
              <vpc-quick-actions .actions="${timerActions}"></vpc-quick-actions>
            `
            : ''}

          ${config.show_detail_status && detailState
            ? html`<vpc-detail-status .raw="${detailState}" alertStyle="${this._getEffectiveAlarmStyle(config)}"></vpc-detail-status>`
            : ''}
          ${config.show_runtime && runtimeSeconds > 0
            ? html` <div class="info-row"><ha-icon icon="mdi:timer-outline"></ha-icon><span class="info-label">Runtime</span><span class="info-value">${runtimeDisplay}</span></div> `
            : ''}
          ${this._renderRecommendationList(pumpRecommendations)}
        </div>
      </ha-card>
    `;
  }

  private renderHeaterCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity || this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) return this._renderEntityNotFound(entityId);
    const state = entity.state;
    const name = config.name || entity.attributes.friendly_name || 'Heater';
    const accentColor = this._getAccentColor('heater', config);

    const poolTempSensorId = this._getEntityId('pool_temp_entity', 'sensor', 'beckenwasser');
    const poolTempSensor = this.hass.states[poolTempSensorId];
    const currentTemp = EntityHelper.getCurrentTemperature(entity) ?? (poolTempSensor ? parseFloat(poolTempSensor.state) : undefined);

    const targetTempSensorId = this._getEntityId('target_heater_temp_entity', 'number', 'heizer_sollwert');
    const targetTempEntity = this.hass.states[targetTempSensorId];
    const targetTemp = EntityHelper.getTargetTemperature(entity) ?? (targetTempEntity ? parseFloat(targetTempEntity.state) : undefined);

    const minTemp = EntityHelper.getMinTemperature(entity) || 18;
    const maxTemp = EntityHelper.getMaxTemperature(entity) || 35;

    const heaterState = (entity.attributes?.HEATERSTATE as string) || '';

    const outsideSensorId = this._getEntityId('outside_temp_entity', 'sensor', 'aussentemperatur');
    const outsideSensor = this.hass.states[outsideSensorId];
    const outsideTemp = (entity.attributes?.outside_temperature as number | null | undefined) ?? (outsideSensor ? parseFloat(outsideSensor.state) : undefined);
    const minOutsideTemp = (entity.attributes?.min_outside_temperature as number) || 14.5;

    const isBlockedByOutsideTemp =
      (heaterState as string).includes('BLOCKED_BY_OUTSIDE_TEMP') ||
      (outsideTemp != null && outsideTemp < minOutsideTemp);

    const tempColor = currentTemp !== undefined
      ? StateColorHelper.getTemperatureColor(currentTemp)
      : undefined;

    const quickActions: QuickAction[] = [
      {
        icon: 'mdi:power-off',
        label: 'OFF',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          if (entityId.startsWith('climate.')) {
            await serviceCaller.setHvacMode(entityId, 'off');
          } else {
            await serviceCaller.turnOff(entityId);
          }
        },
        active: state === 'off',
        color: '#757575',
        confirmMessage: undefined,
      },
      {
        icon: 'mdi:autorenew',
        label: 'AUTO',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          if (entityId.startsWith('climate.')) {
            await serviceCaller.setHvacMode(entityId, 'auto');
          } else {
            await serviceCaller.turnOn(entityId);
          }
        },
        active: state === 'auto',
        color: '#2196F3',
      },
      {
        icon: 'mdi:fire',
        label: 'HEAT',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          if (entityId.startsWith('climate.')) {
            await serviceCaller.setHvacMode(entityId, 'heat');
          } else {
            await serviceCaller.turnOn(entityId);
          }
        },
        active: state === 'heat' || state === 'heating' || state === 'on',
        color: '#FF5722',
      },
    ];
    const isHeating = state === 'heating' || state === 'heat' || state === 'on';
    const heaterRecommendations = SeverityModel.getHeaterRecommendations({
      currentTemp,
      targetTemp,
      outsideTemp,
      minOutsideTemp,
      isBlockedByOutsideTemp,
    });
    const tempPct = currentTemp !== undefined
      ? this._getValuePercent(currentTemp, minTemp, maxTemp)
      : undefined;
    const targetPct = targetTemp !== undefined
      ? this._getValuePercent(targetTemp, minTemp, maxTemp)
      : undefined;

    return html` <ha-card class="${this._getCardClasses(isHeating, config)}" style="--card-accent: ${accentColor}" @click="${() => this._showMoreInfo(entityId)}" ><div class="accent-bar"></div><div class="card-content"><div class="header"><div class="header-icon ${isHeating ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">${config.icon ? html`<ha-icon icon="${config.icon}" class="${isHeating ? 'heater-active' : ''}"></ha-icon>` : heaterSVG(isHeating, accentColor)}</div><div class="header-info"><span class="name">${name}</span><span class="header-subtitle">${this._getFriendlyState(state)}</span></div> ${config.show_state ? html`<vpc-status-badge .state="${state}"></vpc-status-badge>`
              : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_actual')}</span>
              <span class="insight-value">${currentTemp !== undefined ? `${currentTemp.toFixed(1)}°C` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_target')}</span>
              <span class="insight-value">${targetTemp !== undefined ? `${targetTemp.toFixed(1)}°C` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_outside')}</span>
              <span class="insight-value">${outsideTemp != null ? `${outsideTemp.toFixed(1)}°C` : 'n/a'}</span>
            </div>
          </div>

          ${config.show_detail_status && heaterState
            ? html`<vpc-detail-status .raw="${heaterState}" alertStyle="${this._getEffectiveAlarmStyle(config)}"></vpc-detail-status>`
            : ''}

          <div class="temp-section">
            <div class="temp-display">
              <span class="temp-current" style="color: ${tempColor?.color || 'inherit'}">
                ${currentTemp !== undefined ? currentTemp.toFixed(1) : '--'}°C
              </span>
              ${targetTemp !== undefined
                ? html`<span class="temp-target">/ ${targetTemp.toFixed(1)}°C</span>`
                : ''}
            </div>

            ${tempPct !== undefined
              ? html`
                <div class="temp-slider-wrap">
                  <div class="temp-slider-bar">
                    <div class="temp-slider-fill" style="width: ${tempPct}%; background: ${tempColor?.color || accentColor};"></div>
                    ${targetPct !== undefined
                      ? html`<div class="temp-slider-target" style="left: ${targetPct}%"></div>`
                      : ''}
                  </div>
                  <div class="temp-slider-labels">
                    <span>${minTemp}°C</span>
                    <span>${maxTemp}°C</span>
                  </div>
                </div>
              `
              : ''}
          </div>

          <!-- Info rows -->
          ${outsideTemp != null
            ? html`
              <div class="info-row tooltip-wrap" style="margin-top: 8px;">
                <ha-icon icon="mdi:sun-thermometer" style="--mdc-icon-size:17px;color:var(--vpc-text-secondary)"></ha-icon>
                <span class="info-label">${i18n.t('label_outside')}</span>
                <span class="info-value">${outsideTemp.toFixed(1)}°C</span>
                <div class="t-tip">
                  <div class="t-tip-title">${i18n.t('outside_temp')}</div>
                  <div class="t-tip-desc">${i18n.t('outside_temp_desc')}</div>
                  <div class="t-tip-ideal"><ha-icon icon="mdi:snowflake-alert"></ha-icon>${i18n.t('min_release_temp', { value: minOutsideTemp.toFixed(1) })}</div>
                </div>
              </div>
            `
            : ''}

          ${config.show_controls
            ? html`
                ${targetTemp !== undefined
                  ? html`
                      <vpc-slider-control
                        .label="${i18n.t('target')}"
                        .min="${minTemp}"
                        .max="${maxTemp}"
                        step="0.5"
                        .value="${targetTemp}"
                        unit="°C"
                        showMinMax
                        @value-changed="${(e: CustomEvent) => this._handleTemperatureChange(e, entityId)}"
                      ></vpc-slider-control>
                    `
                  : ''}
                <vpc-quick-actions .actions="${quickActions}"></vpc-quick-actions>
              `
            : ''}
          ${this._renderRecommendationList(heaterRecommendations)}
        </div>
      </ha-card>
    `;
  }

  private async _handleTemperatureChange(e: CustomEvent, entityId: string) {
    const temperature = e.detail.value;
    const serviceCaller = new ServiceCaller(this.hass);
    if (entityId.startsWith('climate.')) {
      await serviceCaller.setTemperature(entityId, temperature);
    } else {
      const targetEntity = this._getEntityId('target_heater_temp_entity', 'number', 'heizer_sollwert');
      if (targetEntity && this.hass?.states[targetEntity]) {
        await this.hass.callService('number', 'set_value', { entity_id: targetEntity, value: temperature });
      }
    }
  }

  private renderSolarCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity || this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) return this._renderEntityNotFound(entityId);
    const state = entity.state;
    const name = config.name || entity.attributes.friendly_name || 'Solar';
    const accentColor = this._getAccentColor('solar', config);

    const poolTempSensorId = this._getEntityId('pool_temp_entity', 'sensor', 'beckenwasser');
    const poolTempSensor = this.hass.states[poolTempSensorId];
    const poolTemp = EntityHelper.getCurrentTemperature(entity) ?? (poolTempSensor ? parseFloat(poolTempSensor.state) : undefined);

    const absorberSensorId = this._getEntityId('absorber_temp_entity', 'sensor', 'solarabsorber');
    const absorberSensor = this.hass.states[absorberSensorId];
    const absorberTemp = (entity.attributes?.absorber_temperature as number | null | undefined) ?? (absorberSensor ? parseFloat(absorberSensor.state) : undefined);

    const targetTempSensorId = this._getEntityId('target_solar_temp_entity', 'number', 'solar_sollwert');
    const targetTempEntity = this.hass.states[targetTempSensorId];
    const targetTemp = EntityHelper.getTargetTemperature(entity) ?? (targetTempEntity ? parseFloat(targetTempEntity.state) : undefined);

    const minTemp = EntityHelper.getMinTemperature(entity) || 18;
    const maxTemp = EntityHelper.getMaxTemperature(entity) || 32;

    const tempDelta = absorberTemp != null && poolTemp !== undefined
      ? absorberTemp - poolTemp
      : undefined;

    const solarState = entity.attributes?.SOLARSTATE || '';

    const quickActions: QuickAction[] = [
      {
        icon: 'mdi:power-off',
        label: 'OFF',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          if (entityId.startsWith('climate.')) {
            await serviceCaller.setHvacMode(entityId, 'off');
          } else {
            await serviceCaller.turnOff(entityId);
          }
        },
        active: state === 'off',
        color: '#757575',
        confirmMessage: undefined,
      },
      {
        icon: 'mdi:autorenew',
        label: 'AUTO',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          if (entityId.startsWith('climate.')) {
            await serviceCaller.setHvacMode(entityId, 'auto');
          } else {
            await serviceCaller.turnOn(entityId);
          }
        },
        active: state === 'auto',
        color: '#2196F3',
      },
      {
        icon: 'mdi:white-balance-sunny',
        label: 'SOLAR',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          if (entityId.startsWith('climate.')) {
            await serviceCaller.setHvacMode(entityId, 'heat');
          } else {
            await serviceCaller.turnOn(entityId);
          }
        },
        active: state === 'heat' || state === 'heating' || state === 'on',
        color: '#FF9800',
      },
      {
        icon: 'mdi:solar-power',
        label: 'PV+',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.managePvSurplus('activate', 2);
        },
        active: false,
        color: '#FFD700',
        confirmMessage: 'Activate PV surplus heating with pump speed 2?',
      },
    ];

    const isSolarActive = state === 'heating' || state === 'heat' || state === 'on';
    const solarRecommendations = SeverityModel.getSolarRecommendations({
      poolTemp,
      targetTemp,
      absorberTemp,
      tempDelta,
    });
    const poolTempPct = poolTemp !== undefined
      ? this._getValuePercent(poolTemp, minTemp, maxTemp)
      : undefined;
    const targetTempPct = targetTemp !== undefined
      ? this._getValuePercent(targetTemp, minTemp, maxTemp)
      : undefined;

    return html` <ha-card class="${this._getCardClasses(isSolarActive, config)}" style="--card-accent: ${accentColor}" @click="${() => this._showMoreInfo(entityId)}" ><div class="accent-bar"></div><div class="card-content"><div class="header"><div class="header-icon ${isSolarActive ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">${config.icon ? html`<ha-icon icon="${config.icon}" class="${isSolarActive ? 'solar-active' : ''}"></ha-icon>` : solarSVG(isSolarActive, accentColor)}</div><div class="header-info"><span class="name">${name}</span><span class="header-subtitle">${this._getFriendlyState(state)}</span></div> ${config.show_state ? html`<vpc-status-badge .state="${state}"></vpc-status-badge>`
              : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">Pool</span>
              <span class="insight-value">${poolTemp !== undefined ? `${poolTemp.toFixed(1)}°C` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Absorber</span>
              <span class="insight-value">${absorberTemp != null ? `${absorberTemp.toFixed(1)}°C` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Delta</span>
              <span class="insight-value">${tempDelta !== undefined ? `${tempDelta > 0 ? '+' : ''}${tempDelta.toFixed(1)}°C` : 'n/a'}</span>
            </div>
          </div>

          ${config.show_detail_status && solarState
            ? html`<vpc-detail-status .raw="${solarState}" alertStyle="${this._getEffectiveAlarmStyle(config)}"></vpc-detail-status>`
            : ''}

          <div class="solar-temps">
            <!-- Solar temperature comparison: pool vs absorber -->
            <div class="solar-temp-comparison">
              ${poolTemp !== undefined
                ? html` <div class="solar-temp-tile"><ha-icon icon="mdi:pool" style="--mdc-icon-size: 18px"></ha-icon><div class="solar-temp-tile-val">${poolTemp.toFixed(1)}°C</div><div class="solar-temp-tile-label">Pool</div></div> `
                : ''}
              ${tempDelta !== undefined
                ? html` <div class="solar-delta-badge tooltip-wrap ${tempDelta >= 3 ? 'delta-great' : tempDelta > 0 ? 'delta-ok' : 'delta-low'}" style="position:relative"><ha-icon icon="${tempDelta >= 0 ? 'mdi:trending-up' : 'mdi:trending-down'}" style="--mdc-icon-size: 16px"></ha-icon><span>${tempDelta > 0 ? '+' : ''}${tempDelta.toFixed(1)}°C</span>
                  <div class="t-tip">
                    <div class="t-tip-title"><ha-icon icon="mdi:delta"></ha-icon>Temperaturdifferenz</div>
                    <div class="t-tip-desc">${i18n.t('solar_delta_desc')} ${tempDelta >= 3 ? i18n.t('solar_delta_strong') : tempDelta > 0 ? i18n.t('solar_delta_weak') : i18n.t('solar_delta_none')}</div>
                    <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${i18n.t('solar_delta_ideal')}</div>
                  </div>
                </div> `
                : ''}
              ${absorberTemp != null
                ? html` <div class="solar-temp-tile"><ha-icon icon="mdi:solar-panel" style="--mdc-icon-size: 18px"></ha-icon><div class="solar-temp-tile-val">${absorberTemp.toFixed(1)}°C</div><div class="solar-temp-tile-label">Absorber</div></div> `
                : ''}
            </div>
            ${poolTempPct !== undefined
              ? html` <div class="temp-range-bar"><div class="temp-range-track"><div class="temp-range-fill" style="width: ${poolTempPct}%; background: ${accentColor}"></div> ${targetTempPct !== undefined ? html`<div class="temp-range-target" style="left: ${targetTempPct}%"></div>`
                        : ''}
                    </div>
                    <div class="temp-range-labels">
                      <span>${minTemp}°C</span>
                      <span>${maxTemp}°C</span>
                    </div>
                  </div>
                `
              : ''}
            ${tempDelta !== undefined
              ? html` <div class="delta-hint-text"> ${tempDelta < 0 ? '❄ Too cold for solar heating' : tempDelta < 3 ? '⚡ Solar heating possible' : '☀ Ideal conditions for solar heating'} </div> `
              : ''}
          </div>

          ${config.show_controls
            ? html` ${targetTemp !== undefined ? html`
                      <vpc-slider-control
                        label="Target Temperature"
                        .min="${minTemp}"
                        .max="${maxTemp}"
                        step="0.5"
                        .value="${targetTemp}"
                        unit="°C"
                        showMinMax
                        @value-changed="${(e: CustomEvent) => this._handleTemperatureChange(e, entityId)}"
                      ></vpc-slider-control>
                    `
                  : ''}
                <vpc-quick-actions .actions="${quickActions}"></vpc-quick-actions>
              `
            : ''}
          ${this._renderRecommendationList(solarRecommendations)}
        </div>
      </ha-card>
    `;
  }

  /**
   * The entity the dosing card shows: the channel's switch when it is
   * available, otherwise the sensor of the same channel.
   */
  private _dosingSlot(config: VioletPoolCardConfig): SlotResolution | undefined {
    if (config.entity) {
      return undefined;
    }
    const channel = isDosingType(config.dosing_type)
      ? dosingChannel(config.dosing_type)
      : dosingChannel('chlorine');
    const slot = this._resolveSlot('switch', channel.legacySuffix);
    if (slot && this.hass?.states?.[slot.entityId]) {
      return slot;
    }
    return undefined;
  }

  /**
   * A reading of the channel the dosing card is showing, by the suffix the
   * integration files it under - `dos_1_cl_daily`, `dos_4_phm_state`.
   */
  private _dosingChannelState(channel: DosingChannel, suffix: string): HassEntity | undefined {
    const entityId = this._registryIndex.get(`sensor:${channel.translationKey}_${suffix}`);
    return entityId ? this.hass?.states[entityId] : undefined;
  }

  private renderDosingCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const slot = this._dosingSlot(config);
    const entityId = config.entity || slot?.entityId || this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) return this._renderEntityNotFound(entityId);
    const readOnly = slot ? !slot.controllable : entityId.startsWith('sensor.');
    // The sensor standing in for a disabled switch passes the controller's
    // numeric state through, so `0` arrives where `off` belongs.
    const state = outputStateFromCode(entity.state) ?? entity.state;
    const name = config.name || entity.attributes.friendly_name || 'Dosing';
    const accentColor = this._getAccentColor('dosing', config);

    const dosingType: DosingType =
      config.dosing_type ??
      detectDosingType(entityId, this._translationKeyOf(entityId)) ??
      'chlorine';
    const channel = dosingChannel(dosingType);
    const isLiquidChlorine = dosingType === 'chlorine' || dosingType === 'free_chlorine';
    const isChlorination = isLiquidChlorine || dosingType === 'electrolysis';
    const supportsManualDosing = dosingType !== 'electrolysis';
    /** What the `smart_dosing` service calls this channel. */
    const dosName = dosingType === 'electrolysis' ? 'Electrolysis' : channel.serviceValue;

    // Status: from entity attributes, or fall back to controller sensors
    const prefix = this.config.entity_prefix || 'violet_pool_controller';
    const rawDosingState =
      dosingStatus(entity.attributes) ??
      this._dosingChannelState(channel, 'state')?.state ??
      (() => {
        const candidates = [
          `sensor.${prefix}_${isLiquidChlorine ? 'chlordosierung' : dosingType === 'electrolysis' ? 'electrolysis_status' : dosingType === 'ph_minus' ? 'ph_dosierung' : dosingType === 'ph_plus' ? 'ph_dosierung_2' : 'flockungsmitteldosierung'}`,
          `sensor.${prefix}_${isLiquidChlorine ? 'chlor_dosiersystem' : dosingType === 'electrolysis' ? 'elektrolyse_dosiersystem' : dosingType === 'ph_minus' ? 'ph_dosiersystem' : dosingType === 'ph_plus' ? 'ph_dosiersystem_2' : 'flockmittel_dosiersystem'}`,
          `sensor.${prefix}_${isLiquidChlorine ? 'chlorine_dosing_system' : dosingType === 'electrolysis' ? 'electrolysis_system' : dosingType === 'ph_minus' ? 'ph_minus_dosing_system' : dosingType === 'ph_plus' ? 'ph_plus_dosing_system' : 'flocculant_dosing_system'}`,
        ];
        for (const cand of candidates) {
          if (this.hass?.states?.[cand]) return this.hass.states[cand].state;
        }
        return undefined;
      })();

    const dosingState = dosingStatusEntries(rawDosingState);

    let currentValue: number | undefined;
    let targetValue: number | undefined;
    let minValue: number | undefined;
    let maxValue: number | undefined;
    let unit = '';

    const chlorineSensorId = this._getEntityId('chlorine_value_entity', 'sensor', 'chlorgehalt');
    const chlorineSensor = this.hass.states[chlorineSensorId];
    const hasDirectChlorine = Boolean(
      config.chlorine_value_entity ||
      (chlorineSensor && !isNaN(parseFloat(chlorineSensor.state)))
    );
    const chlorinationMeasurement = dosingMeasurement(dosingType, hasDirectChlorine);
    const usesDirectChlorine = chlorinationMeasurement === 'free_chlorine';

    if (isChlorination) {
      if (usesDirectChlorine) {
        const parsedChlorine = chlorineSensor ? parseFloat(chlorineSensor.state) : NaN;
        currentValue = Number.isFinite(parsedChlorine) ? parsedChlorine : undefined;
        const targetClId = dosingType === 'electrolysis'
          ? this._registryIndex.get('number:chlorine_setpoint_electrolysis') ?? this._getEntityId('target_chlorine_entity', 'number', 'chlor_sollwert')
          : this._getEntityId('target_chlorine_entity', 'number', 'chlor_sollwert');
        const targetEntity = this.hass.states[targetClId];
        targetValue = targetEntity ? parseFloat(targetEntity.state) : undefined;
        minValue = Number(targetEntity?.attributes?.min) || 0.1;
        maxValue = Number(targetEntity?.attributes?.max) || 2.5;
        unit = (chlorineSensor?.attributes?.unit_of_measurement as string) || 'mg/l';
      } else {
        const orpSensorId = this._getEntityId('orp_value_entity', 'sensor', 'redoxpotential');
        const orpSensor = this.hass.states[orpSensorId];
        currentValue = orpSensor ? parseFloat(orpSensor.state) : undefined;
        const targetOrpId = dosingType === 'electrolysis'
          ? this._registryIndex.get('number:orp_setpoint_electrolysis') ?? this._getEntityId('target_orp_entity', 'number', 'redox_sollwert')
          : this._getEntityId('target_orp_entity', 'number', 'redox_sollwert');
        const targetEntity = this.hass.states[targetOrpId];
        targetValue = targetEntity ? parseFloat(targetEntity.state) : undefined;
        minValue = Number(targetEntity?.attributes?.min) || 600;
        maxValue = Number(targetEntity?.attributes?.max) || 800;
        unit = 'mV';
      }
    } else if (dosingType === 'ph_minus' || dosingType === 'ph_plus') {
      const phSensorId = this._getEntityId('ph_value_entity', 'sensor', 'ph_wert');
      const phSensor = this.hass.states[phSensorId];
      currentValue = phSensor ? parseFloat(phSensor.state) : undefined;
      const targetPhId = this._getEntityId('target_ph_entity', 'number', 'ph_sollwert');
      const targetEntity = this.hass.states[targetPhId];
      targetValue = targetEntity ? parseFloat(targetEntity.state) : undefined;
      minValue = Number(targetEntity?.attributes?.min) || 6.8;
      maxValue = Number(targetEntity?.attributes?.max) || 7.8;
      unit = '';
    }

    const dosingVolume24h =
      dosedTodayMl(entity.attributes) ??
      (() => {
        const daily = this._dosingChannelState(channel, 'daily')?.state;
        const parsed = daily !== undefined ? Number(daily) : NaN;
        if (Number.isFinite(parsed)) return parsed;

        const candidates = [
          `sensor.${prefix}_${isLiquidChlorine ? 'chlor_tagesdosierung_ml' : dosingType === 'electrolysis' ? 'electrolysis_daily_production' : dosingType === 'ph_minus' ? 'ph_tagesdosierung_ml' : dosingType === 'ph_plus' ? 'ph_tagesdosierung_ml_2' : 'flockmittel_tagesdosierung_ml'}`,
          `sensor.${prefix}_dos_${isLiquidChlorine ? '1_cl' : dosingType === 'electrolysis' ? '2_elo' : dosingType === 'ph_minus' ? '4_phm' : dosingType === 'ph_plus' ? '5_php' : '6_floc'}_daily`,
        ];
        for (const cand of candidates) {
          if (this.hass?.states?.[cand]) {
            const val = parseFloat(this.hass.states[cand].state);
            if (!isNaN(val)) return val;
          }
        }
        return undefined;
      })();
    const dosingDailyUnit = dosingType === 'electrolysis' ? 'mg' : 'ml';

    const quickActions: QuickAction[] = [
      {
        icon: 'mdi:power-off',
        label: 'OFF',
        action: async () => {
          if (entityId.startsWith('select.')) {
            await this.hass.callService('select', 'select_option', { entity_id: entityId, option: 'off' });
          } else if (entityId.startsWith('switch.')) {
            const serviceCaller = new ServiceCaller(this.hass);
            await serviceCaller.turnOff(entityId);
          } else {
            const serviceCaller = new ServiceCaller(this.hass);
            await serviceCaller.smartDosing(entityId, dosName, 'stop');
          }
        },
        active: state === 'off' || state === '0',
        color: '#757575',
      },
      {
        icon: 'mdi:autorenew',
        label: 'AUTO',
        action: async () => {
          if (entityId.startsWith('select.')) {
            await this.hass.callService('select', 'select_option', { entity_id: entityId, option: 'auto' });
          } else if (entityId.startsWith('switch.')) {
            const serviceCaller = new ServiceCaller(this.hass);
            await serviceCaller.turnOn(entityId);
          } else {
            const serviceCaller = new ServiceCaller(this.hass);
            await serviceCaller.smartDosing(entityId, dosName, 'auto');
          }
        },
        active: state === 'on' || state === 'auto' || state === '1' || state === 'ready',
        color: '#2196F3',
      },
      {
        icon: 'mdi:play-circle',
        label: 'Dose 30s',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.manualDose(entityId, dosName, 30);
        },
        color: '#4CAF50',
        confirmMessage: 'Start manual dosing for 30 seconds?',
      },
      {
        icon: 'mdi:play-speed',
        label: 'Dose 60s',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.manualDose(entityId, dosName, 60);
        },
        color: '#FF9800',
        confirmMessage: 'Start manual dosing for 60 seconds?',
      },
      {
        icon: 'mdi:stop-circle',
        label: 'STOP',
        action: async () => {
          const serviceCaller = new ServiceCaller(this.hass);
          await serviceCaller.stopDosing(entityId, dosName);
        },
        color: '#FF3B30',
        confirmMessage: 'Stop current dosing?',
      },
    ];
    const visibleQuickActions = supportsManualDosing ? quickActions : quickActions.slice(0, 2);

    // On means the channel is switched on right now; the status says so a
    // second time while it runs. Neither is `ACTIVE`, which is what this used
    // to look for - so the card never once showed itself dosing.
    const isDosing = state === 'on' || isDosingActive(dosingState);

    // Get color and percent for current value – judged against the same
    // user-configurable target ranges the chemistry card uses.
    const dosingBands = resolveThresholds(config.thresholds);
    const dosingBand = isChlorination
      ? (usesDirectChlorine ? (dosingBands.chlorine ?? { min: 0.3, max: 1.5, low: 0.1, high: 2.0, range: [0, 3] as [number, number] }) : resolveOrpBand(config.thresholds?.orp, targetValue))
      : dosingBands.ph;
    const dosingEval = evaluate(currentValue, dosingBand);
    const valueColor = currentValue !== undefined
      ? { color: levelColor(dosingEval.level), intensity: 'medium' as const }
      : undefined;

    const valuePct = currentValue !== undefined && minValue !== undefined && maxValue !== undefined
      ? this._getValuePercent(currentValue, minValue, maxValue)
      : undefined;
    const targetPct = targetValue !== undefined && minValue !== undefined && maxValue !== undefined
      ? this._getValuePercent(targetValue, minValue, maxValue)
      : undefined;

    const decimals = isChlorination ? (usesDirectChlorine ? 2 : 0) : 1;
    const dosingLabel = isChlorination ? (usesDirectChlorine ? 'Chlor' : 'ORP') : dosingType === 'ph_minus' ? 'pH' : dosingType === 'ph_plus' ? 'pH' : 'Floc';
    const valueStatusLabel = valueColor ? levelLabel(dosingEval) : '';
    const dosingRecommendations = SeverityModel.getDosingRecommendations({
      dosingType,
      currentValue,
      targetValue,
      dosingState,
    });

    return html` <ha-card class="${this._getCardClasses(isDosing, config)}" style="--card-accent: ${accentColor}" @click="${() => this._showMoreInfo(entityId)}" ><div class="accent-bar"></div><div class="card-content"><div class="header"><div class="header-icon ${isDosing ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">${config.icon ? html`<ha-icon icon="${config.icon}" class="${isDosing ? 'dosing-active' : ''}" ></ha-icon>` : this._renderDosingVisual(dosingType, accentColor, currentValue, maxValue)}</div><div class="header-info"><span class="name">${name}</span><span class="header-subtitle">${this._getFriendlyState(state)}</span></div> ${config.show_state ? html`<vpc-status-badge .state="${state}" .pulse="${isDosing}"></vpc-status-badge>`
              : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('dosing_type_label')}</span>
              <span class="insight-value">${i18n.t(`dosing_type_${dosingType}` as TranslationKey)}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('dosing_target_label')}</span>
              <span class="insight-value">${targetValue !== undefined ? `${targetValue.toFixed(decimals)}${unit}` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('dosing_24h_label')}</span>
              <span class="insight-value">${typeof dosingVolume24h === 'number' ? `${dosingVolume24h.toFixed(0)} ${dosingDailyUnit}` : 'n/a'}</span>
            </div>
          </div>

          ${currentValue !== undefined
            ? html` <!-- Dosing value hero with progress bar --><div class="dosing-value-block tooltip-wrap" style="position:relative"><div class="dosing-value-row"><div class="dosing-value-main" style="color: ${valueColor?.color || 'var(--vpc-text)'}"><span class="dosing-label-tag">${dosingLabel}</span><span class="dosing-current-value">${currentValue.toFixed(decimals)}</span><span class="dosing-current-unit">${unit}</span></div><div class="dosing-status-pill" style="background: ${valueColor?.color ? valueColor.color + '18' : 'rgba(0,0,0,0.05)'}; color: ${valueColor?.color || 'var(--vpc-text-secondary)'}"> ${valueStatusLabel} </div></div>
              <div class="t-tip t-up">
                <div class="t-tip-title"><ha-icon icon="${this._getDosingIcon(dosingType)}"></ha-icon>${isChlorination ? (usesDirectChlorine ? i18n.t('dosing_tooltip_chlorine') : i18n.t('dosing_tooltip_orp')) : i18n.t('dosing_tooltip_ph')}</div>
                <div class="t-tip-desc">${isChlorination ? (usesDirectChlorine ? i18n.t('chlorine_desc_value', { value: currentValue.toFixed(2), unit, target: targetValue !== undefined ? i18n.t('target_suffix', { value: `${targetValue.toFixed(2)} ${unit}` }) : '' }) : i18n.t('orp_desc_value', { value: currentValue.toFixed(0), target: targetValue !== undefined ? i18n.t('target_suffix_mv', { value: targetValue.toFixed(0) }) : '' })) : i18n.t('ph_desc_value', { value: currentValue.toFixed(1), target: targetValue !== undefined ? i18n.t('target_suffix', { value: targetValue.toFixed(1) }) : '' })}</div>
                <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${isChlorination ? (usesDirectChlorine ? i18n.t('dosing_optimal_chlorine') : i18n.t('dosing_optimal_orp')) : i18n.t('dosing_optimal_ph')}</div>
              </div> ${valuePct !== undefined ? html`
                        <div class="chem-range-bar">
                          <div class="chem-range-track">
                            <div class="chem-range-fill" style="width: ${valuePct}%; background: ${valueColor?.color || accentColor}"></div>
                            ${targetPct !== undefined && targetValue !== undefined
                              ? html` <div class="chem-range-target" style="left: ${targetPct}%"><div class="chem-target-line"></div><div class="chem-target-label">${targetValue.toFixed(decimals)}${unit}</div></div> `
                              : ''}
                          </div>
                          <div class="chem-range-labels">
                            <span>${minValue !== undefined ? minValue.toFixed(decimals) : ''}${unit}</span>
                            <span>${maxValue !== undefined ? maxValue.toFixed(decimals) : ''}${unit}</span>
                          </div>
                        </div>
                      `
                    : ''}
                </div>
              `
            : ''}

          ${config.show_detail_status && Array.isArray(dosingState) && dosingState.length > 0
            ? html`<vpc-warning-chips .warnings="${dosingState}" defaultType="warning" styleVariant="${this._getEffectiveAlarmStyle(config)}"></vpc-warning-chips>`
            : ''}

          ${readOnly
            ? this._renderDisabledSwitchNote(
                slot?.unavailableSwitch ?? this._buildEntityId('switch', channel.legacySuffix)
              )
            : ''}

          ${config.show_controls && !readOnly
            ? html`
              ${supportsManualDosing ? html`
                <!-- Enhanced Dosing Controls -->
                <div style="background: var(--vpc-surface); border-radius: 10px; padding: 12px; margin-bottom: 12px;">
                <div style="font-size: 11px; font-weight: 600; color: var(--vpc-text-secondary); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px;">
                  ${i18n.t('dosing_manual_control')}
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
                  <button style="padding: 8px; border: none; border-radius: 6px; background: ${accentColor}; color: white; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).manualDose(entityId, dosName, 30, false); }}">
                    <ha-icon icon="mdi:play" style="--mdc-icon-size: 14px;"></ha-icon> 30s
                  </button>
                  <button style="padding: 8px; border: none; border-radius: 6px; background: ${accentColor}; color: white; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).manualDose(entityId, dosName, 60, false); }}">
                    <ha-icon icon="mdi:play" style="--mdc-icon-size: 14px;"></ha-icon> 60s
                  </button>
                  <button style="padding: 8px; border: none; border-radius: 6px; background: #34C759; color: white; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).autoDose(entityId, dosName); }}">
                    <ha-icon icon="mdi:auto-fix" style="--mdc-icon-size: 14px;"></ha-icon> Auto
                  </button>
                  <button style="padding: 8px; border: none; border-radius: 6px; background: #FF3B30; color: white; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).stopDosing(entityId, dosName); }}">
                    <ha-icon icon="mdi:stop" style="--mdc-icon-size: 14px;"></ha-icon> Stop
                  </button>
                </div>
                </div>
              ` : ''}

              <vpc-quick-actions .actions="${visibleQuickActions}"></vpc-quick-actions>
            `
            : ''}

          ${config.show_history && dosingVolume24h !== undefined
            ? html` <div class="info-row"><ha-icon icon="mdi:chart-line"></ha-icon><span class="info-label">${i18n.t('dosing_last_24h')}</span><span class="info-value">${dosingVolume24h}${dosingDailyUnit}</span></div> `
            : ''}
          ${this._renderRecommendationList(dosingRecommendations)}
        </div>
      </ha-card>
    `;
  }

  private _getDosingIcon(dosingType: string): string {
    switch (dosingType) {
      case 'chlorine': return 'mdi:flask-outline';
      case 'free_chlorine': return 'mdi:test-tube';
      case 'electrolysis': return 'mdi:lightning-bolt-circle';
      case 'ph_minus': return 'mdi:flask-minus';
      case 'ph_plus': return 'mdi:flask-plus';
      case 'flocculant': return 'mdi:flask';
      default: return 'mdi:flask-outline';
    }
  }

  private renderOverviewCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const name = config.name || 'Pool Status';
    const accentColor = this._getAccentColor('overview', config);
    const layoutVariant = config.layout_variant || 'glass';
    const alarmStyle = this._getEffectiveAlarmStyle(config);

    const pumpEntityId = this._getEntityId('pump_entity', 'switch', 'filterpumpe', 0);
    const heaterEntityId = this._getEntityId('heater_entity', 'climate', 'heizung', 1);
    const solarEntityId = this._getEntityId('solar_entity', 'climate', 'solarabsorber', 2);
    const chlorineEntityId = this._getEntityId('chlorine_entity', 'switch', 'chlor_dosierung', 3);
    const phEntityId = this._getEntityId('ph_minus_entity', 'switch', 'dosierung_ph_2', 4);

    const pumpEntity = this.hass.states[pumpEntityId];
    const heaterEntity = this.hass.states[heaterEntityId];
    const solarEntity = this.hass.states[solarEntityId];
    const chlorineEntity = this.hass.states[chlorineEntityId];
    const phEntity = this.hass.states[phEntityId];

    const poolTempSensorId = this._getEntityId('pool_temp_entity', 'sensor', 'beckenwasser', 5);
    const phSensorId = this._getEntityId('ph_value_entity', 'sensor', 'ph_wert', 6);
    const orpSensorId = this._getEntityId('orp_value_entity', 'sensor', 'redoxpotential', 7);
    const targetOrpId = this._getEntityId('target_orp_entity', 'number', 'redox_sollwert');

    const poolTempSensor = this.hass.states[poolTempSensorId];
    const phSensor = this.hass.states[phSensorId];
    const orpSensor = this.hass.states[orpSensorId];
    const targetOrpEntity = this.hass.states[targetOrpId];

    const poolTemp = poolTempSensor ? parseFloat(poolTempSensor.state) : undefined;
    const phValue = phSensor ? parseFloat(phSensor.state) : undefined;
    const orpValue = orpSensor ? parseFloat(orpSensor.state) : undefined;
    const targetOrp = targetOrpEntity ? parseFloat(targetOrpEntity.state) : undefined;

    // User-configurable target ranges (see `thresholds` in the card config).
    const bands = resolveThresholds(config.thresholds);
    bands.orp = resolveOrpBand(config.thresholds?.orp, targetOrp);
    const alertLevel = resolveAlertLevel(config.alerts, config.show_alerts);

    const tempEval = evaluate(poolTemp, bands.temperature);
    const phEval = evaluate(phValue, bands.ph);
    const orpEval = evaluate(orpValue, bands.orp);

    // Color-coded values – derived from the same evaluation as the labels.
    const tempColor = poolTemp !== undefined ? StateColorHelper.getTemperatureColor(poolTemp) : undefined;
    const phColor = phValue !== undefined ? { color: levelColor(phEval.level), intensity: 'medium' as const } : undefined;
    const orpColor = orpValue !== undefined ? { color: levelColor(orpEval.level), intensity: 'medium' as const } : undefined;

    const phStatus = phEval.level === 'unknown' ? 'unknown' : phEval.ok ? 'ok' : 'warning';
    const orpStatus = orpEval.level === 'unknown' ? 'unknown' : orpEval.ok ? 'ok' : orpEval.side === 'low' ? 'warning' : 'high';

    const activeDevices: Array<{icon: string; name: string; status: string; state: string; entityId: string}> = [];

    if (pumpEntity) {
      const pumpState = (pumpEntity.attributes?.PUMPSTATE as string) || '';
      const parsedPumpState = EntityHelper.parsePumpState(pumpState);
      activeDevices.push({
        icon: 'mdi:pump',
        name: i18n.t('pump_short'),
        status: parsedPumpState.status || pumpEntity.state,
        state: pumpEntity.state,
        entityId: pumpEntityId,
      });
    }

    if (heaterEntity) {
      const heaterState = (heaterEntity.attributes?.HEATERSTATE as string) || '';
      const parsedHeaterState = EntityHelper.parseHeaterState(heaterState);
      activeDevices.push({
        icon: 'mdi:radiator',
        name: i18n.t('heater_short'),
        status: parsedHeaterState.status || heaterEntity.state,
        state: heaterEntity.state,
        entityId: heaterEntityId,
      });
    }

    if (solarEntity) {
      const solarState = (solarEntity.attributes?.SOLARSTATE as string) || '';
      const parsedSolarState = EntityHelper.parseSolarState(solarState);
      activeDevices.push({
        icon: 'mdi:solar-power',
        name: 'Solar',
        status: parsedSolarState.status || solarEntity.state,
        state: solarEntity.state,
        entityId: solarEntityId,
      });
    }

    if (chlorineEntity) {
      const clState = chlorineEntity.attributes?.DOS_1_CL_STATE || [];
      const statusText = Array.isArray(clState) && clState.length > 0
        ? EntityHelper.formatSnakeCase(clState[0])
        : chlorineEntity.state;
      activeDevices.push({
        icon: 'mdi:flask-outline',
        name: i18n.t('chlorine_short'),
        status: statusText,
        state: chlorineEntity.state,
        entityId: chlorineEntityId,
      });
    }

    if (phEntity) {
      const phState = phEntity.attributes?.DOS_2_PHM_STATE || [];
      const statusText = Array.isArray(phState) && phState.length > 0
        ? EntityHelper.formatSnakeCase(phState[0])
        : phEntity.state;
      activeDevices.push({
        icon: 'mdi:flask-minus',
        name: i18n.t('ph_minus'),
        status: statusText,
        state: phEntity.state,
        entityId: phEntityId,
      });
    }

    // Cover entity
    const coverEntityId = this._getEntityId('cover_entity', 'cover', 'abdeckung');
    const coverEntity = this.hass.states[coverEntityId];
    if (coverEntity) {
      const pos = coverEntity.attributes?.current_position;
      const isMoving = coverEntity.state === 'opening' || coverEntity.state === 'closing';
      activeDevices.push({
        icon: coverEntity.state === 'open' ? 'mdi:window-shutter-open' : isMoving ? 'mdi:window-shutter' : 'mdi:window-shutter',
        name: (coverEntity.attributes.friendly_name as string) || i18n.t('device_cover'),
        status: pos != null ? `${Math.round(Number(pos))}%${isMoving ? (coverEntity.state === 'opening' ? ' ↑' : ' ↓') : ''}` : (coverEntity.state === 'open' ? 'Offen' : 'Zu'),
        state: coverEntity.state === 'open' ? 'on' : coverEntity.state === 'closed' ? 'off' : 'auto',
        entityId: coverEntityId,
      });
    }

    // Light entity
    const lightEntityId = this._getEntityId('light_entity', 'switch', 'beleuchtung');
    const lightEntity = this.hass.states[lightEntityId];
    if (lightEntity) {
      const br = lightEntity.attributes?.brightness as number | undefined;
      const brText = br != null ? ` · ${Math.round(br / 255 * 100)}%` : '';
      activeDevices.push({
        icon: lightEntity.state === 'on' ? 'mdi:lightbulb-on' : 'mdi:lightbulb-off-outline',
        name: (lightEntity.attributes.friendly_name as string) || i18n.t('device_light'),
        status: lightEntity.state === 'on' ? `${i18n.t('state_on_short')}${brText}` : i18n.t('state_off'),
        state: lightEntity.state,
        entityId: lightEntityId,
      });
    }

    const alertEntries: Array<{ text: string; severity: 'warning' | 'critical'; icon: string }> = [];

    // Filter entity
    const filterEntityId = this._getEntityId('filter_entity', 'sensor', 'filterdruck');
    const filterEntity = this.hass.states[filterEntityId];
    if (filterEntity) {
      const pressureVal = parseFloat(filterEntity.state);
      activeDevices.push({
        icon: 'mdi:filter',
        name: (filterEntity.attributes.friendly_name as string) || 'Filter',
        status: !isNaN(pressureVal) ? `${pressureVal.toFixed(2)} bar` : filterEntity.state,
        state: !isNaN(pressureVal) && pressureVal > 1.2 ? 'auto' : 'on',
        entityId: filterEntityId,
      });
    }

    // Pool level
    const poolLevelEntityId = this._getEntityId('pool_level_entity', 'sensor', 'uberlaufbehalter');
    const poolLevelEntity = this.hass.states[poolLevelEntityId];
    if (poolLevelEntity) {
      const levelVal = parseFloat(poolLevelEntity.state);
      activeDevices.push({
        icon: 'mdi:water-percent',
        name: (poolLevelEntity.attributes.friendly_name as string) || i18n.t('level_name'),
        status: !isNaN(levelVal) ? `${levelVal.toFixed(0)}%` : poolLevelEntity.state,
        state: 'on',
        entityId: poolLevelEntityId,
      });
    }

    // Flow rate / Durchfluss
    const flowRateEntityId = this._getEntityId('flow_rate_entity', 'sensor', 'pumpen_durchfluss');
    const flowRateEntity = this.hass.states[flowRateEntityId];
    if (flowRateEntity) {
      const flowVal = parseFloat(flowRateEntity.state);
      const unit = flowRateEntity.attributes.unit_of_measurement || 'm³/h';
      activeDevices.push({
        icon: 'mdi:water-flow',
        name: (flowRateEntity.attributes.friendly_name as string) || i18n.t('device_flow_rate'),
        status: !isNaN(flowVal) ? `${flowVal.toFixed(2)} ${unit}` : flowRateEntity.state,
        state: flowVal > 0 ? 'on' : 'off',
        entityId: flowRateEntityId,
      });
    }

    // Inlet
    const inletEntityId = this._getEntityId('inlet_entity', 'sensor', 'inlet');
    const inletEntity = this.hass.states[inletEntityId];
    if (inletEntity) {
      const inletVal = parseFloat(inletEntity.state);
      const unit = inletEntity.attributes.unit_of_measurement || '';
      activeDevices.push({
        icon: 'mdi:water-inlet',
        name: (inletEntity.attributes.friendly_name as string) || i18n.t('inlet_name'),
        status: !isNaN(inletVal) ? `${inletVal.toFixed(2)} ${unit}` : inletEntity.state,
        state: inletVal > 0 ? 'on' : 'off',
        entityId: inletEntityId,
      });
    }

    // Chlorine value / Chlor-Wert (sensor)
    const chlorineValueEntityId = this._getEntityId('chlorine_value_entity', 'sensor', 'chlorgehalt');
    const chlorineValueEntity = this.hass.states[chlorineValueEntityId];
    if (chlorineValueEntity) {
      const clVal = parseFloat(chlorineValueEntity.state);
      const unit = chlorineValueEntity.attributes.unit_of_measurement || 'ppm';
      activeDevices.push({
        icon: 'mdi:flask-outline',
        name: (chlorineValueEntity.attributes.friendly_name as string) || i18n.t('device_chlorine_value'),
        status: !isNaN(clVal) ? `${clVal.toFixed(2)} ${unit}` : chlorineValueEntity.state,
        state: 'on',
        entityId: chlorineValueEntityId,
      });
    }

    if (shouldReport(orpEval.level, alertLevel)) {
      alertEntries.push({
        text: orpEval.side === 'low' ? i18n.t('orp_too_low') : i18n.t('orp_too_high'),
        severity: orpEval.level === 'critical' ? 'critical' : 'warning',
        icon: 'mdi:lightning-bolt',
      });
    }
    if (shouldReport(phEval.level, alertLevel)) {
      alertEntries.push({
        text: i18n.t('ph_out_of_range'),
        severity: phEval.level === 'critical' ? 'critical' : 'warning',
        icon: 'mdi:ph',
      });
    }
    if (shouldReport(tempEval.level, alertLevel) && tempEval.level === 'critical') {
      alertEntries.push({
        text: tempEval.side === 'low' ? i18n.t('status_very_cold') : i18n.t('status_too_warm'),
        severity: 'warning',
        icon: 'mdi:thermometer-alert',
      });
    }

    if ((pumpEntity?.attributes?.PUMPSTATE as string | undefined)?.includes('ANTI_FREEZE')) {
      const outsideTempRaw = heaterEntity?.attributes?.outside_temperature as number | null | undefined;
      alertEntries.push({
        text: `${i18n.t('frost_protection_active')}${outsideTempRaw != null ? ` (${outsideTempRaw.toFixed(1)}°C)` : ''}`,
        severity: 'critical',
        icon: 'mdi:snowflake-alert',
      });
    }

    const anyActive = activeDevices.some(d => ['on', 'auto', 'heat', 'heating'].includes(d.state));
    const activeCount = activeDevices.filter(d => ['on', 'auto', 'heat', 'heating'].includes(d.state)).length;
    const idleCount = Math.max(activeDevices.length - activeCount, 0);
    const alertCount = alertEntries.length;
    const criticalAlerts = alertEntries.filter((entry) => entry.severity === 'critical').length;
    const heroTone = criticalAlerts > 0 ? 'critical' : alertCount > 0 ? 'warning' : anyActive ? 'active' : 'calm';
    const heroTitle = criticalAlerts > 0
      ? i18n.t('check_now')
      : alertCount > 0
      ? i18n.t('hero_attention')
      : anyActive
      ? i18n.t('hero_running_stable')
      : i18n.t('hero_idle');
    const heroMessage = criticalAlerts > 0
      ? i18n.t('critical_alarms', { count: criticalAlerts })
      : alertCount > 0
      ? (alertCount === 1 ? i18n.t('hero_one_notice') : i18n.t('hero_notices', { count: alertCount }))
      : anyActive
      ? `${activeCount} aktive Funktion${activeCount === 1 ? '' : 'en'} laufen aktuell.`
      : i18n.t('status_all_quiet');
    const quickFacts = [
      { label: 'Aktiv', value: String(activeCount), tone: anyActive ? 'success' : 'muted' },
      { label: 'Idle', value: String(idleCount), tone: idleCount > 0 ? 'muted' : 'success' },
      { label: 'Alarme', value: String(alertCount), tone: alertCount > 0 ? (criticalAlerts > 0 ? 'danger' : 'warning') : 'success' },
    ];

    // Progress percentages for chemistry tiles (scaled to the configured ranges)
    const tempPct = poolTemp !== undefined ? tempEval.percent : undefined;
    const phPct = phValue !== undefined ? phEval.percent : undefined;
    const orpPct = orpValue !== undefined ? orpEval.percent : undefined;

    // Ideal zone positions for the range bars, from the configured thresholds
    const phIdealStartPct = percentOfRange(bands.ph.min, bands.ph.range);
    const phIdealEndPct = percentOfRange(bands.ph.max, bands.ph.range);
    const orpIdealStartPct = percentOfRange(bands.orp.min, bands.orp.range);
    const orpIdealEndPct = percentOfRange(bands.orp.max, bands.orp.range);
    const tempIdealStartPct = percentOfRange(bands.temperature.min, bands.temperature.range);
    const tempIdealEndPct = percentOfRange(bands.temperature.max, bands.temperature.range);
    const metricSnapshot = [
      {
        label: 'Wassertemp.',
        value: poolTemp !== undefined ? `${poolTemp.toFixed(1)}°C` : i18n.t('no_data'),
        tone: tempColor?.color || 'var(--vpc-text-secondary)',
        trend: TrendHelper.getEntityTrend(poolTempSensor),
      },
      {
        label: 'pH',
        value: phValue !== undefined ? phValue.toFixed(1) : i18n.t('no_data'),
        tone: phColor?.color || 'var(--vpc-text-secondary)',
        trend: TrendHelper.getEntityTrend(phSensor),
      },
      {
        label: 'ORP',
        value: orpValue !== undefined ? `${orpValue.toFixed(0)} mV` : i18n.t('no_data'),
        tone: orpColor?.color || 'var(--vpc-text-secondary)',
        trend: TrendHelper.getEntityTrend(orpSensor),
      },
    ];

    return html`
      <ha-card class="${this._getCardClasses(anyActive, config)}" style="--card-accent: ${accentColor}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${anyActive ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">
              <ha-icon icon="mdi:pool"></ha-icon>
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle">
                ${anyActive ? `${activeCount} ${activeCount === 1 ? i18n.t('device_active') : i18n.t('devices_active')}` : i18n.t('all_systems_idle')}
              </span>
            </div>
            ${alertCount > 0
              ? html`<div class="overview-warning-badge">${alertCount}</div>`
              : anyActive
              ? html`<div class="overview-active-dot"></div>`
              : ''}
          </div>

          <div class="overview-hero overview-hero-${heroTone} layout-${layoutVariant}">
            <div class="overview-hero-main">
              <span class="overview-kicker">Live Snapshot</span>
              <div class="overview-hero-title-row">
                <h3>${heroTitle}</h3>
                ${alertCount > 0 ? html`<span class="overview-alert-chip ${alarmStyle}">${criticalAlerts > 0 ? 'Kritischer Alarm' : 'Alarm aktiv'}</span>` : ''}
              </div>
              <p>${heroMessage}</p>
            </div>
            <div class="overview-facts">
              ${quickFacts.map((fact) => html`
                <div class="overview-fact tone-${fact.tone}">
                  <span class="overview-fact-label">${fact.label}</span>
                  <span class="overview-fact-value">${fact.value}</span>
                </div>
              `)}
            </div>
          </div>

          <div class="overview-snapshot-grid">
            ${metricSnapshot.map((metric) => html`
              <div class="snapshot-card">
                <span class="snapshot-label">${metric.label}</span>
                <span class="snapshot-value" style="color:${metric.tone}">${metric.value}</span>
                ${metric.trend.length > 1 ? this._renderSparkline(metric.trend, metric.tone, `${metric.label} Trend`) : ''}
              </div>
            `)}
          </div>

          <!-- Water Chemistry - Apple Health style metric tiles -->
          <div class="chemistry-grid">
            ${poolTemp !== undefined
              ? html` <div class="chemistry-card tooltip-wrap" style="--chem-color: ${tempColor?.color || '#4CAF50'}" @click="${(e: Event) => { e.stopPropagation(); this._showMoreInfo(poolTempSensorId); }}"><div class="chem-icon-wrap">${this._renderChemIcon('temperature', tempColor?.color || '#4CAF50', true)}</div><span class="chemistry-val">${poolTemp.toFixed(1)}°</span><span class="chemistry-unit">°C</span><span class="chemistry-label">${tempEval.ok ? 'Ideal' : tempEval.side === 'low' ? 'Kalt' : 'Warm'}</span> ${tempPct !== undefined ? html`<div class="chem-mini-bar"><div class="chem-mini-ideal" style="left:${tempIdealStartPct}%;width:${tempIdealEndPct - tempIdealStartPct}%"></div><div class="chem-mini-fill" style="width: ${tempPct}%; background: ${tempColor?.color || '#4CAF50'}"></div></div>`
                      : ''}
                  <div class="t-tip">
                    <div class="t-tip-title"><ha-icon icon="mdi:thermometer-water"></ha-icon>Wassertemperatur</div>
                    <div class="t-tip-desc">${i18n.t('pool_temp_desc_comfort')}</div>
                    <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.temperature, 0, '°C')} ${i18n.t('label_comfort')}</div>
                  </div>
                  </div>
                `
              : ''}
            ${phValue !== undefined
              ? html` <div class="chemistry-card tooltip-wrap" style="--chem-color: ${phColor?.color || '#4CAF50'}" @click="${(e: Event) => { e.stopPropagation(); this._showMoreInfo(phSensorId); }}"><div class="chem-icon-wrap">${this._renderChemIcon('ph', phColor?.color || '#4CAF50', phStatus === 'ok')}</div><span class="chemistry-val">${phValue.toFixed(1)}</span><span class="chemistry-unit">pH</span><span class="chemistry-label">${levelLabel(phEval)}</span> ${phPct !== undefined ? html`
                          <div class="chem-mini-bar">
                            <div class="chem-mini-ideal" style="left: ${phIdealStartPct}%; width: ${phIdealEndPct - phIdealStartPct}%"></div>
                            <div class="chem-mini-fill" style="width: ${phPct}%; background: ${phColor?.color || '#4CAF50'}"></div>
                          </div>
                        `
                      : ''}
                  <div class="t-tip">
                    <div class="t-tip-title"><ha-icon icon="mdi:ph"></ha-icon>${i18n.t('metric_ph')}</div>
                    <div class="t-tip-desc">${i18n.t('ph_desc_long')}</div>
                    <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.ph, METRIC_DECIMALS.ph)} Optimal</div>
                    ${!phEval.ok && phEval.side === 'low' ? html`<div class="t-tip-warn"><ha-icon icon="mdi:arrow-up"></ha-icon>${i18n.t('ph_add_plus')}</div>` : !phEval.ok && phEval.side === 'high' ? html`<div class="t-tip-warn"><ha-icon icon="mdi:arrow-down"></ha-icon>${i18n.t('ph_add_minus')}</div>` : ''}
                  </div>
                  </div>
                `
              : ''}
            ${orpValue !== undefined
              ? html` <div class="chemistry-card tooltip-wrap" style="--chem-color: ${orpColor?.color || '#4CAF50'}" @click="${(e: Event) => { e.stopPropagation(); this._showMoreInfo(orpSensorId); }}"><div class="chem-icon-wrap">${this._renderChemIcon('orp', orpColor?.color || '#4CAF50', orpStatus === 'ok')}</div><span class="chemistry-val">${orpValue.toFixed(0)}</span><span class="chemistry-unit">mV</span><span class="chemistry-label">${levelLabel(orpEval)}</span> ${orpPct !== undefined ? html`
                          <div class="chem-mini-bar">
                            <div class="chem-mini-ideal" style="left: ${orpIdealStartPct}%; width: ${orpIdealEndPct - orpIdealStartPct}%"></div>
                            <div class="chem-mini-fill" style="width: ${orpPct}%; background: ${orpColor?.color || '#4CAF50'}"></div>
                          </div>
                        `
                      : ''}
                  <div class="t-tip">
                    <div class="t-tip-title"><ha-icon icon="mdi:lightning-bolt"></ha-icon>ORP – Desinfektionskraft</div>
                    <div class="t-tip-desc">${i18n.t('orp_desc_long')}</div>
                    <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.orp, METRIC_DECIMALS.orp, METRIC_UNITS.orp)} Optimal</div>
                    ${!orpEval.ok && orpEval.side === 'low' ? html`<div class="t-tip-warn"><ha-icon icon="mdi:flask-outline"></ha-icon>${i18n.t('dosing_increase')}</div>` : !orpEval.ok && orpEval.side === 'high' ? html`<div class="t-tip-warn"><ha-icon icon="mdi:flask-outline"></ha-icon>${i18n.t('dosing_reduce')}</div>` : ''}
                  </div>
                  </div>
                `
              : ''}
          </div>

          <!-- Quick Settings Panel -->
          ${config.show_controls !== false ? this._renderQuickSettingsPanel() : ''}

          <!-- Device List - clean rows -->
          ${activeDevices.length > 0
            ? html` <div class="overview-section"><div class="section-title"><span>${i18n.t('devices')}</span><span class="section-count">${activeDevices.length}</span></div><div class="device-list"> ${activeDevices.map( (device) => html`
                        <div class="device-row"
                          @click="${(e: Event) => { e.stopPropagation(); this._showMoreInfo(device.entityId); }}">
                          <div class="device-icon-wrap ${['on', 'auto', 'heat', 'heating'].includes(device.state) ? 'device-icon-active' : ''}">
                            <ha-icon icon="${device.icon}"></ha-icon>
                          </div>
                          <div class="device-info">
                            <span class="device-name">${device.name}</span>
                            <span class="device-status">${device.status}</span>
                          </div>
                          <div class="device-dot ${['on', 'auto', 'heat', 'heating'].includes(device.state) ? 'dot-active' : 'dot-inactive'}"></div>
                        </div>
                      `
                    )}
                  </div>
                </div>
              `
            : ''}

          ${alertEntries.length > 0
            ? html`
                <div class="overview-section">
                  <div class="section-title warning-title">
                    <ha-icon icon="mdi:alert-outline" style="--mdc-icon-size: 14px"></ha-icon>
                    <span>${i18n.t('alerts')}</span>
                  </div>
                  <div class="warning-list alarm-style-${alarmStyle}">
                    ${alertEntries.map((alert) => html`
                      <div class="warning-row severity-${alert.severity}">
                        <div class="warning-row-icon">
                          <ha-icon icon="${alert.icon}" style="--mdc-icon-size: 16px"></ha-icon>
                        </div>
                        <div class="warning-row-copy">
                          <span class="warning-row-title">${alert.severity === 'critical' ? 'Kritischer Alarm' : 'Hinweis'}</span>
                          <span>${alert.text}</span>
                        </div>
                      </div>
                    `)}
                  </div>
                </div>
              `
            : html` <div class="all-ok-display"><ha-icon icon="mdi:check-circle" style="--mdc-icon-size: 18px"></ha-icon><span>${i18n.t('all_systems_normal')}</span></div> `}
        </div>
      </ha-card>
    `;
  }

  private renderPoolFlowCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entities: PoolFlowEntities = {
      pump: config.pump_entity || this._getEntityId('pump_entity', 'switch', 'filterpumpe'),
      filterPressure: config.filter_pressure_entity || this._getEntityId('filter_pressure_entity', 'sensor', 'filterdruck'),
      flowRate: config.flow_rate_entity || this._getEntityId('flow_rate_entity', 'sensor', 'pumpen_durchfluss'),
      poolTemperature: config.pool_temp_entity || this._getEntityId('pool_temp_entity', 'sensor', 'beckenwasser'),
      poolLevel: config.pool_level_entity || this._getEntityId('pool_level_entity', 'sensor', 'uberlaufbehalter'),
      heater: config.heater_entity || this._getEntityId('heater_entity', 'climate', 'heizung'),
      solar: config.solar_entity || this._getEntityId('solar_entity', 'climate', 'solarabsorber'),
      dosing: config.chlorine_entity || this._getEntityId('chlorine_entity', 'switch', 'chlor_dosierung'),
      backwash: config.backwash_entity || this._getEntityId('backwash_entity', 'select', 'ruckspul_modus'),
      refill: config.refill_entity || this._getEntityId('refill_entity', 'select', 'refill_mode'),
      ph: config.ph_value_entity || this._getEntityId('ph_value_entity', 'sensor', 'ph_wert'),
      orp: config.orp_value_entity || this._getEntityId('orp_value_entity', 'sensor', 'redoxpotential'),
      chlorine: config.chlorine_value_entity || this._getEntityId('chlorine_value_entity', 'sensor', 'chlorgehalt'),
    };
    const options: PoolFlowOptions = {
      mode: config.flow_mode || 'complete',
      showHeater: config.flow_show_heater !== false,
      showSolar: config.flow_show_solar !== false,
      showDosing: config.flow_show_dosing !== false,
      showBackwash: config.flow_show_backwash !== false,
      showRefill: config.flow_show_refill !== false,
      showChemistry: config.flow_show_chemistry !== false,
      showFacts: config.flow_show_facts !== false,
    };
    const model = buildPoolFlowModel(this.hass, entities, options);
    const accentColor = this._getAccentColor('flow_rate', config);

    return html`
      <ha-card
        class="${this._getCardClasses(model.active, config)}"
        style="--card-accent:${accentColor};${this._getCardStyles(config)}"
      >
        <div class="accent-bar"></div>
        <div class="card-content">
          <pool-flow-diagram
            .hass="${this.hass}"
            .entities="${entities}"
            .options="${options}"
            .title="${config.name || i18n.t('pool_flow_title')}"
          ></pool-flow-diagram>
        </div>
      </ha-card>
    `;
  }

  private renderDetailsCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const title = config.name || config.title || 'Details';
    const icon = config.icon;
    // Without a configured list the card used to refuse to render, which left
    // the reporter no way of knowing what belonged in it. It now falls back to
    // the readings and outputs this installation actually has.
    const entities: (string | EntityConfig)[] = config.entities?.length
      ? config.entities
      : defaultDetailEntities(this._registryIndex, (id) => Boolean(this.hass?.states[id]));

    if (!entities.length) {
      return html`
        <ha-card class="${this._getCardClasses(false, config)}" style="${this._getCardStyles(config)}">
          <div class="error-state">
            <div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div>
            <div class="error-info">
              <span class="error-title">${i18n.t('details_no_entities_title')}</span>
              <span class="error-entity">${i18n.t('details_no_entities_hint')}</span>
            </div>
          </div>
        </ha-card>
      `;
    }

    return html`
      <ha-card class="${this._getCardClasses(false, config)}" style="${this._getCardStyles(config)}">
        <div class="card-content" style="padding: var(--vpc-spacing, 16px);">
          ${title ? html`
          <div class="card-header" style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
            ${icon ? html`<div class="header-icon" style="width:38px;height:38px;border-radius:10px;background:var(--vpc-surface);display:flex;align-items:center;justify-content:center;color:var(--vpc-primary);"><ha-icon icon="${icon}"></ha-icon></div>` : ''}
            <div class="name" style="font-size:16px;font-weight:600;color:var(--vpc-text);margin:0;">${title}</div>
          </div>
          ` : ''}
          <div class="device-list">
            ${entities.map(entityConf => {
              let entityId = '';
              let entityName = '';
              let entityIcon = '';

              if (typeof entityConf === 'string') {
                entityId = entityConf;
              } else {
                entityId = entityConf.entity;
                entityName = entityConf.name ?? '';
                entityIcon = entityConf.icon ?? '';
              }

              const stateObj = this.hass.states[entityId];
              if (!stateObj) {
                return html`
                  <div class="device-row">
                    <div class="device-info">
                      <div class="device-name">${entityId}</div>
                      <div class="device-status" style="color:var(--vpc-danger, #FF3B30)">Not found</div>
                    </div>
                  </div>
                `;
              }

              const domain = entityId.split('.')[0];
              const dispName = entityName || stateObj.attributes.friendly_name || entityId;
              let dispIcon = entityIcon || stateObj.attributes.icon;

              if (!dispIcon) {
                if (domain === 'switch' || domain === 'light' || domain === 'binary_sensor') {
                  dispIcon = stateObj.state === 'on' ? 'mdi:check-circle' : 'mdi:circle-outline';
                } else if (domain === 'sensor' && stateObj.attributes.device_class === 'temperature') {
                  dispIcon = 'mdi:thermometer';
                } else if (domain === 'sensor' && stateObj.attributes.unit_of_measurement === '%') {
                  dispIcon = 'mdi:water-percent';
                } else {
                  dispIcon = 'mdi:information-outline';
                }
              }

              const isSwitchLike = ['switch', 'light', 'input_boolean'].includes(domain);
              const isBinary = domain === 'binary_sensor';
              const isOn = stateObj.state === 'on';
              const isActionable = isSwitchLike;

              let dispState = stateObj.state;
              if (stateObj.attributes.unit_of_measurement) {
                dispState += ' ' + stateObj.attributes.unit_of_measurement;
              }

              const onClick = () => {
                if (isActionable) {
                  this.hass.callService('homeassistant', 'toggle', { entity_id: entityId });
                } else {
                  const event = new CustomEvent('hass-more-info', {
                    detail: { entityId: entityId },
                    bubbles: true,
                    composed: true,
                  });
                  this.dispatchEvent(event);
                }
              };

              return html`
                <div class="device-row" @click="${onClick}">
                  <div class="device-icon-wrap ${isOn && (isSwitchLike || isBinary) ? 'device-icon-active' : ''}">
                    <ha-icon icon="${dispIcon}"></ha-icon>
                  </div>
                  <div class="device-info">
                    <div class="device-name">${dispName}</div>
                    <div class="device-status">${dispState}</div>
                  </div>
                  ${isSwitchLike ? html`
                    <div class="device-dot ${isOn ? 'dot-active' : 'dot-inactive'}"></div>
                  ` : ''}
                </div>
              `;
            })}
          </div>
        </div>
      </ha-card>
    `
  }


  private renderCompactCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) {
      return this._renderEntityNotFound(entityId);
    }
    const state = entity.state;
    const name = config.name || entity.attributes.friendly_name || 'Entity';
    const domain = entityId.split('.')[0];

    let icon = config.icon;
    if (!icon) {
      if (domain === 'switch' && entityId.includes('pump')) {
        icon = 'mdi:pump';
      } else if (domain === 'climate' && entityId.includes('heater')) {
        icon = 'mdi:radiator';
      } else if (domain === 'climate' && entityId.includes('solar')) {
        icon = 'mdi:solar-power';
      } else if (domain === 'switch' && entityId.includes('dos')) {
        icon = 'mdi:flask-outline';
      } else if (domain === 'cover') {
        icon = entity.state === 'open' ? 'mdi:window-shutter-open' : 'mdi:window-shutter';
      } else if (domain === 'light') {
        icon = entity.state === 'on' ? 'mdi:lightbulb-on' : 'mdi:lightbulb-off-outline';
      } else if (domain === 'sensor' && entityId.includes('filter')) {
        icon = 'mdi:filter';
      } else {
        icon = 'mdi:circle';
      }
    }

    let detailStatus = '';
    let currentValue = '';

    if (entity.attributes?.PUMPSTATE) {
      const parsedState = EntityHelper.parsePumpState(entity.attributes.PUMPSTATE as string);
      detailStatus = parsedState.status;
      if (parsedState.level !== undefined && parsedState.level > 0) {
        currentValue = `Level ${parsedState.level}`;
      }
    } else if (entity.attributes?.HEATERSTATE) {
      const parsedState = EntityHelper.parseHeaterState(entity.attributes.HEATERSTATE as string);
      detailStatus = parsedState.status;
      const temp = EntityHelper.getCurrentTemperature(entity);
      if (temp !== undefined) {
        currentValue = `${temp.toFixed(1)}°C`;
      }
    } else if (entity.attributes?.SOLARSTATE) {
      const parsedState = EntityHelper.parseSolarState(entity.attributes.SOLARSTATE as string);
      detailStatus = parsedState.status;
      const temp = EntityHelper.getCurrentTemperature(entity);
      if (temp !== undefined) {
        currentValue = `${temp.toFixed(1)}°C`;
      }
    } else if (Object.keys(entity.attributes || {}).some(key => key.includes('DOS_') && key.includes('_STATE'))) {
      const dosingStateKey = Object.keys(entity.attributes || {}).find(
        key => key.includes('DOS_') && key.includes('_STATE')
      );
      const dosingState = dosingStateKey ? entity.attributes[dosingStateKey] : [];
      if (Array.isArray(dosingState) && dosingState.length > 0) {
        detailStatus = EntityHelper.formatSnakeCase(dosingState[0]);
      }

      const dosingType = config.dosing_type ??
        detectDosingType(entityId, this._translationKeyOf(entityId)) ?? 'chlorine';
      if (dosingType === 'chlorine' || dosingType === 'free_chlorine' || dosingType === 'electrolysis') {
        const chlorineSensorId = this._getEntityId('chlorine_value_entity', 'sensor', 'chlorgehalt');
        const chlorineSensor = this.hass.states[chlorineSensorId];
        const chlorineValue = chlorineSensor ? parseFloat(chlorineSensor.state) : NaN;
        const measurement = dosingMeasurement(dosingType, Number.isFinite(chlorineValue));
        if (measurement === 'free_chlorine' && Number.isFinite(chlorineValue)) {
          const chlorineUnit = (chlorineSensor.attributes.unit_of_measurement as string) || 'mg/l';
          currentValue = `${chlorineValue.toFixed(2)} ${chlorineUnit}`;
        } else if (measurement === 'orp') {
          const orpSensorId = this._getEntityId('orp_value_entity', 'sensor', 'redoxpotential');
          const orpSensor = this.hass.states[orpSensorId];
          if (orpSensor) {
            const orpVal = parseFloat(orpSensor.state);
            if (!isNaN(orpVal)) currentValue = `${orpVal.toFixed(0)}mV`;
          }
        }
      } else if (dosingType === 'ph_minus' || dosingType === 'ph_plus') {
        const phSensorId = this._getEntityId('ph_value_entity', 'sensor', 'ph_wert');
        const phSensor = this.hass.states[phSensorId];
        if (phSensor) {
          const phVal = parseFloat(phSensor.state);
          if (!isNaN(phVal)) currentValue = `pH ${phVal.toFixed(1)}`;
        }
      }
    } else if (domain === 'cover') {
      const pos = entity.attributes?.current_position as number | null | undefined;
      if (pos != null) currentValue = `${Math.round(pos)}%`;
      detailStatus = this._getFriendlyState(entity.state);
    } else if (domain === 'light') {
      const br = entity.attributes?.brightness as number | null | undefined;
      if (br != null) currentValue = `${Math.round(br / 255 * 100)}%`;
      detailStatus = entity.state === 'on' ? i18n.t('on') : i18n.t('off');
    } else if (domain === 'sensor') {
      const unit = entity.attributes?.unit_of_measurement || '';
      const num = parseFloat(entity.state);
      if (!isNaN(num)) currentValue = `${num % 1 === 0 ? num.toFixed(0) : num.toFixed(1)}${unit}`;
      detailStatus = (entity.attributes.device_class as string) || '';
    }

    const isActive = state === 'on' || state === 'auto' || state === 'heat' || state === 'heating' || state === 'open' || state === 'opening';

    return html` <ha-card class="compact-card ${this._getCardClasses(isActive, config)}" @click="${() => this._showMoreInfo(entityId)}" ><div class="card-content compact"><div class="compact-icon ${isActive ? 'compact-icon-active' : ''}"><ha-icon icon="${icon}" class="${isActive ? 'active' : 'inactive'}" ></ha-icon></div><div class="compact-info"><span class="name">${name}</span><div class="compact-details"> ${currentValue ? html`<span class="compact-value">${currentValue}</span>` : ''}
              ${detailStatus ? html`<span class="compact-detail">${detailStatus}</span>` : ''}
            </div>
          </div>
          <vpc-status-badge .state="${state}"></vpc-status-badge>
        </div>
      </ha-card>
    `;
  }

  /**
   * Reads a value the controller cannot measure.
   *
   * Calcium hardness, alkalinity and cyanuric acid come from a test kit, so
   * the configuration carries either the number itself or the id of an entity
   * holding it - typically an `input_number` the owner updates after testing.
   */
  private _configuredNumber(value: number | string | undefined): number | undefined {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value !== 'string' || value.trim() === '') {
      return undefined;
    }
    const asNumber = Number(value);
    if (Number.isFinite(asNumber)) {
      return asNumber;
    }
    const state = this.hass?.states[value];
    if (!state) {
      return undefined;
    }
    const parsed = parseFloat(state.state);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  /** The saturation-index block of the chemistry card. */
  private _renderSaturationIndex(
    config: VioletPoolCardConfig,
    ph: number | undefined,
    temperatureC: number | undefined
  ): TemplateResult {
    const result = saturationIndex({
      ph,
      temperatureC,
      calciumHardness: this._configuredNumber(config.calcium_hardness),
      totalAlkalinity: this._configuredNumber(config.total_alkalinity),
      cyanuricAcid: this._configuredNumber(config.cyanuric_acid),
      tds: this._configuredNumber(config.total_dissolved_solids),
    });

    if (isMissing(result)) {
      const names: Record<string, string> = {
        ph: i18n.t('saturation_missing_ph'),
        temperatureC: i18n.t('saturation_missing_temperature'),
        calciumHardness: i18n.t('saturation_missing_calcium'),
        totalAlkalinity: i18n.t('saturation_missing_alkalinity'),
      };
      const fields = result.missing.map((field) => names[field] ?? field).join(', ');
      return html`
        <div class="chem-alert-panel is-warning">
          <div class="chem-alert-head">
            <ha-icon icon="mdi:scale-balance"></ha-icon>
            <span>${i18n.t('saturation_missing_title')}</span>
          </div>
          <div class="chem-alert-hint">
            <ha-icon icon="mdi:tune-variant"></ha-icon>
            <span>${i18n.t('saturation_missing_hint', { fields })}</span>
          </div>
        </div>
      `;
    }

    const color =
      result.level === 'balanced'
        ? 'var(--vpc-success, #34C759)'
        : result.level === 'scaling'
          ? 'var(--vpc-warning, #FF9F0A)'
          : 'var(--vpc-danger, #FF3B30)';
    const label =
      result.level === 'balanced'
        ? i18n.t('saturation_balanced')
        : result.level === 'scaling'
          ? i18n.t('saturation_scaling')
          : i18n.t('saturation_corrosive');
    // The scale runs -1 .. +1; anything beyond that is pinned to the end.
    const markerPct = Math.min(100, Math.max(0, (result.index + 1) * 50));
    const balancedStart = (1 - SATURATION_BALANCED_RANGE) * 50;
    const balancedWidth = SATURATION_BALANCED_RANGE * 100;
    const signed = `${result.index > 0 ? '+' : ''}${result.index.toFixed(2)}`;

    return html`
      <div class="dosing-value-block" style="position: relative">
        <div class="dosing-value-row">
          <div class="dosing-value-main" style="color: ${color}">
            <span class="dosing-label-tag">${i18n.t('saturation_index_short')}</span>
            <span class="dosing-current-value">${signed}</span>
          </div>
          <div
            class="dosing-status-pill"
            style="background: color-mix(in srgb, ${color} 12%, transparent); color: ${color}"
          >
            ${label}
          </div>
        </div>
        <div class="chem-range-bar">
          <div class="chem-range-track">
            <div
              class="chem-range-zone"
              style="left: ${balancedStart}%; width: ${balancedWidth}%"
            ></div>
            <div class="chem-range-target" style="left: ${markerPct}%">
              <div class="chem-target-line"></div>
              <div class="chem-target-label">${signed}</div>
            </div>
          </div>
          <div class="chem-range-labels">
            <span>-1.0</span>
            <span>+1.0</span>
          </div>
        </div>
        <div class="chem-alert-hint">
          <ha-icon icon="mdi:scale-balance"></ha-icon>
          <span>
            ${i18n.t('saturation_method')} ·
            ${i18n.t('saturation_ph_saturation', { value: result.phSaturation.toFixed(2) })}${result.cyaCorrected
              ? html` ·
                  ${i18n.t('saturation_cya_note', {
                    value: String(result.carbonateAlkalinity),
                  })}`
              : ''}
          </span>
        </div>
      </div>
    `;
  }

  private renderChemicalCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const name = config.name || i18n.t('water_chemistry');
    const accentColor = '#4CAF50';
    const chemistryType = config.chemistry_type || 'chlorine';

    // Get sensors with show_ config options
    const showTemp = config.show_temperature !== false;
    const showPh = config.show_ph !== false;
    const showOrp = config.show_orp !== false && chemistryType === 'chlorine';
    const showChlorine = config.show_chlorine !== false && chemistryType === 'chlorine';
    const showSalt = config.show_salt === true && chemistryType === 'salt';
    const showInlet = config.show_inlet === true;

    // Get sensor entities
    const poolTempSensorId = showTemp ? this._getEntityId('pool_temp_entity', 'sensor', 'beckenwasser', 5) : null;
    const phSensorId = showPh ? this._getEntityId('ph_value_entity', 'sensor', 'ph_wert', 6) : null;
    const orpSensorId = showOrp ? this._getEntityId('orp_value_entity', 'sensor', 'redoxpotential', 7) : null;
    const chlorineSensorId = showChlorine
      ? this._getEntityId('chlorine_value_entity', 'sensor', 'chlorgehalt')
      : null;
    const saltSensorId = showSalt ? (config.salt_level_entity || this._buildEntityId('sensor', 'salzgehalt')) : null;
    const inletEntityId = showInlet ? (config.inlet_entity || this._buildEntityId('switch', 'inlet')) : null;
    const targetPhId = this._getEntityId('target_ph_entity', 'number', 'ph_sollwert');
    const targetOrpId = showOrp ? this._getEntityId('target_orp_entity', 'number', 'redox_sollwert') : null;

    // Get sensor states
    const poolTempSensor = poolTempSensorId ? this.hass.states[poolTempSensorId] : undefined;
    const phSensor = phSensorId ? this.hass.states[phSensorId] : undefined;
    const orpSensor = orpSensorId ? this.hass.states[orpSensorId] : undefined;
    const chlorineSensor = chlorineSensorId ? this.hass.states[chlorineSensorId] : undefined;
    const saltSensor = saltSensorId ? this.hass.states[saltSensorId] : undefined;
    const inletEntity = inletEntityId ? this.hass.states[inletEntityId] : undefined;
    const targetPhEntity = this.hass.states[targetPhId];
    const targetOrpEntity = targetOrpId ? this.hass.states[targetOrpId] : undefined;

    // Parse values
    const poolTemp = poolTempSensor ? parseFloat(poolTempSensor.state) : undefined;
    const phValue = phSensor ? parseFloat(phSensor.state) : undefined;
    const orpValue = orpSensor ? parseFloat(orpSensor.state) : undefined;
    const chlorineValue = chlorineSensor ? parseFloat(chlorineSensor.state) : undefined;
    const saltValue = saltSensor ? parseFloat(saltSensor.state) : undefined;
    const isInletActive = inletEntity ? (inletEntity.state === 'on' || inletEntity.state === 'active') : undefined;
    const targetPh = targetPhEntity ? parseFloat(targetPhEntity.state) : 7.2;
    const targetOrp = targetOrpEntity ? parseFloat(targetOrpEntity.state) : 700;

    // User-configurable target ranges (see `thresholds` in the card config).
    const bands = resolveThresholds(config.thresholds);
    bands.orp = resolveOrpBand(config.thresholds?.orp, targetOrp);
    const alertLevel = resolveAlertLevel(config.alerts, config.show_alerts);

    const tempEval = evaluate(poolTemp, bands.temperature);
    const phEval = evaluate(phValue, bands.ph);
    const orpEval = evaluate(orpValue, bands.orp);
    const chlorineEval = evaluate(chlorineValue, bands.chlorine);
    const saltEval = evaluate(saltValue, bands.salt);

    // Colors are derived from the *same* evaluation as the status text, so a
    // reading labelled "too high" can never be painted green (bug up to v0.3.0).
    const tempColor = { color: poolTemp !== undefined ? StateColorHelper.getTemperatureColor(poolTemp).color : levelColor('unknown') };
    const phColor = { color: levelColor(phEval.level) };
    const orpColor = { color: levelColor(orpEval.level) };
    const chlorineColor = levelColor(chlorineEval.level);
    const saltColor = levelColor(saltEval.level);

    // Temperature keeps its descriptive wording; the rest uses the generic
    // low/optimal/high labels driven by the configured band.
    const getTempStatus = (t?: number) => {
      if (t === undefined) return '';
      if (tempEval.ok) return i18n.t('status_perfect');
      if (tempEval.side === 'low') return tempEval.level === 'critical' ? i18n.t('status_very_cold') : i18n.t('status_cool');
      return tempEval.level === 'critical' ? i18n.t('status_too_warm') : i18n.t('status_pleasantly_warm');
    };

    const getPhStatus = (ph?: number) => {
      if (ph === undefined) return i18n.t('unknown');
      if (phEval.ok) return i18n.t('optimal');
      if (phEval.side === 'low') return phEval.level === 'critical' ? i18n.t('status_too_acidic') : i18n.t('status_slightly_acidic');
      return phEval.level === 'critical' ? i18n.t('status_too_alkaline') : i18n.t('status_slightly_alkaline');
    };

    const getOrpStatus = (orp?: number) => (orp === undefined ? i18n.t('unknown') : levelLabel(orpEval));
    const getChlorineStatus = (cl?: number) => (cl === undefined ? i18n.t('unknown') : levelLabel(chlorineEval));
    const getSaltStatus = (salt?: number) => (salt === undefined ? i18n.t('unknown') : levelLabel(saltEval));

    const phOk = phEval.ok;
    const orpOk = orpEval.ok;
    const chlorineOk = chlorineEval.ok;
    const saltOk = saltEval.ok;

    // Only report what is actually shown, actually measured and loud enough for
    // the configured alert level.
    const reported = [
      {
        visible: showPh,
        evaluation: phEval,
        kind: 'ph' as const,
        label: i18n.t('chem_label_ph'),
        reading: phValue !== undefined ? phValue.toFixed(METRIC_DECIMALS.ph) : '',
        advice: phEval.side === 'low' ? i18n.t('rec_ph_low') : i18n.t('rec_ph_high'),
        color: phColor.color,
      },
      {
        visible: showOrp,
        evaluation: orpEval,
        kind: 'orp' as const,
        label: i18n.t('chem_label_orp'),
        reading: orpValue !== undefined ? `${orpValue.toFixed(METRIC_DECIMALS.orp)} mV` : '',
        advice: orpEval.side === 'low' ? i18n.t('rec_orp_low') : i18n.t('rec_orp_high'),
        color: orpColor.color,
      },
      {
        visible: showChlorine,
        evaluation: chlorineEval,
        kind: 'chlorine' as const,
        label: 'Chlorgehalt',
        reading: chlorineValue !== undefined ? `${chlorineValue.toFixed(METRIC_DECIMALS.chlorine)} mg/l` : '',
        advice: chlorineEval.side === 'low' ? i18n.t('rec_chlorine_low') : i18n.t('rec_chlorine_high'),
        color: chlorineColor,
      },
      {
        visible: showSalt,
        evaluation: saltEval,
        kind: 'salt' as const,
        label: 'Salzgehalt',
        reading: saltValue !== undefined ? `${saltValue.toFixed(METRIC_DECIMALS.salt)} ppm` : '',
        advice: saltEval.side === 'low' ? i18n.t('rec_salt_low') : i18n.t('rec_salt_high'),
        color: saltColor,
      },
      {
        visible: showTemp,
        evaluation: tempEval,
        kind: 'temperature' as const,
        label: 'Wassertemperatur',
        reading: poolTemp !== undefined ? `${poolTemp.toFixed(METRIC_DECIMALS.temperature)} °C` : '',
        advice: tempEval.side === 'low' ? i18n.t('advice_warm_up') : i18n.t('advice_cool_down'),
        color: tempColor.color,
      },
    ].filter(({ visible, evaluation }) => visible && shouldReport(evaluation.level, alertLevel));

    const issuesCount = reported.length;
    const criticalCount = reported.filter(({ evaluation }) => evaluation.level === 'critical').length;

    // Separate from `issuesCount`: a value can be out of range while the user
    // has silenced its alert. In that case the card stays quiet, but it must
    // not claim the water is fine either.
    const outOfRangeCount = [showPh && phEval, showOrp && orpEval, showChlorine && chlorineEval,
      showSalt && saltEval, showTemp && tempEval]
      .filter((evaluation) => evaluation && !evaluation.ok).length;

    const overallStatus = issuesCount === 0
      ? i18n.t('optimal')
      : criticalCount > 0
        ? i18n.t('status_action_needed')
        : i18n.t('status_attention');
    const overallColor = issuesCount === 0
      ? 'var(--vpc-success, #34C759)'
      : criticalCount > 0
        ? 'var(--vpc-danger, #FF3B30)'
        : 'var(--vpc-warning, #FF9F0A)';
    const overallIcon = issuesCount === 0 ? 'mdi:water-check' : criticalCount > 0 ? 'mdi:alert-circle' : 'mdi:alert';

    const tempPct = poolTemp !== undefined ? tempEval.percent : undefined;
    const tempRange = bands.temperature.range;
    const tempZoneStart = percentOfRange(bands.temperature.min, tempRange);
    const tempZoneWidth = percentOfRange(bands.temperature.max, tempRange) - tempZoneStart;

    return html`
      <ha-card class="${this._getCardClasses(issuesCount === 0, config)}" style="--card-accent: ${accentColor}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent: ${accentColor}">
              ${config.icon ? html`<ha-icon icon="${config.icon}"></ha-icon>` : this._renderChemIcon(chemistryType === 'salt' ? 'salt' : 'chlorine', accentColor, issuesCount === 0)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle">${outOfRangeCount === 0
                ? i18n.t('water_quality_optimal')
                : i18n.t('chem_values_out_of_range', {
                    count: String(outOfRangeCount),
                    total: String(reported.filter((item) => item.visible).length),
                  })}</span>
            </div>
            <!-- Compact badge: the subtitle already spells the status out, so
                 repeating the full wording here only squeezed the card title. -->
            <div class="chem-overall-badge" title="${overallStatus}" style="background: color-mix(in srgb, ${overallColor} 12%, transparent); color: ${overallColor}; border: 1px solid color-mix(in srgb, ${overallColor} 25%, transparent);">
              <ha-icon icon="${overallIcon}" style="--mdc-icon-size: 14px"></ha-icon>
              <span>${issuesCount === 0 ? i18n.t('optimal') : String(issuesCount)}</span>
            </div>
          </div>

          ${poolTemp !== undefined ? html`
            <div class="chem-section tooltip-wrap">
              <div class="chem-section-header">
                <span class="chem-inline-icon">${this._renderChemIcon('temperature', tempColor?.color || 'var(--vpc-text-secondary)', true)}</span>
                <span>Wassertemperatur</span>
                <span class="chem-section-status" style="color: ${tempColor?.color}">${getTempStatus(poolTemp)}</span>
              </div>
              <div class="chem-big-value" style="color: ${tempColor?.color || 'var(--vpc-text)'}">
                <span class="chem-big-num">${poolTemp.toFixed(1)}</span>
                <span class="chem-big-unit">°C</span>
              </div>
              ${tempPct !== undefined ? html`
                <div class="chem-gauge-bar">
                  <div class="chem-gauge-track">
                    <div class="chem-gauge-zone" style="left: ${tempZoneStart}%; width: ${tempZoneWidth}%"></div>
                    <div class="chem-gauge-fill" style="width: ${tempPct}%; background: ${tempColor?.color || accentColor}"></div>
                  </div>
                  <div class="chem-gauge-labels">
                    <span>${tempRange[0].toFixed(0)}°C</span>
                    <span class="chem-zone-label">Komfortzone ${bands.temperature.min.toFixed(0)}–${bands.temperature.max.toFixed(0)}°C</span>
                    <span>${tempRange[1].toFixed(0)}°C</span>
                  </div>
                </div>
              ` : ''}
              <div class="t-tip">
                <div class="t-tip-title"><ha-icon icon="mdi:thermometer-water"></ha-icon>Wassertemperatur</div>
                <div class="t-tip-desc">${i18n.t('pool_temp_desc_configured')}</div>
                <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.temperature, 0, '°C')} ${i18n.t('label_comfort')}</div>
              </div>
            </div>
          ` : ''}

          ${isInletActive !== undefined ? html`
            <div class="info-row tooltip-wrap" style="margin-top: 12px;">
              <ha-icon icon="mdi:arrow-right-bold" style="--mdc-icon-size:17px;color:${isInletActive ? '#00BCD4' : 'var(--vpc-text-secondary)'}"></ha-icon>
              <span class="info-label">${i18n.t('inlet_name')}</span>
              <span class="info-value" style="color:${isInletActive ? '#00BCD4' : 'var(--vpc-text-secondary)'}">${isInletActive ? 'Aktiv' : 'Inaktiv'}</span>
              <div class="t-tip">
                <div class="t-tip-title">${i18n.t('inlet_name')}</div>
                <div class="t-tip-desc">${i18n.t('inlet_desc_long')}</div>
                ${isInletActive ? html`<div class="t-tip-ideal"><ha-icon icon="mdi:check-circle"></ha-icon>Wasserzirkulation aktiv</div>` : ''}
              </div>
            </div>
          ` : ''}

          <div class="chem-dual-grid">
            ${phValue !== undefined ? html`
              <div class="chem-metric-card tooltip-wrap" style="--chem-color: ${phColor?.color || '#4CAF50'}" @click="${(e: Event) => { e.stopPropagation(); if (phSensorId) this._showMoreInfo(phSensorId); }}">
                <div class="chem-metric-header">
                  <span class="chem-inline-icon">${this._renderChemIcon('ph', phColor?.color || '#4CAF50', phOk)}</span>
                  <span>${i18n.t('metric_ph')}</span>
                </div>
                <div class="chem-gauge-slot">
                  ${chemGaugeSVG({
                    value: phValue,
                    range: bands.ph.range,
                    ideal: [bands.ph.min, bands.ph.max],
                    color: phColor.color,
                    decimals: METRIC_DECIMALS.ph,
                    ariaLabel: `pH ${phValue.toFixed(1)} – ${getPhStatus(phValue)}`,
                  })}
                </div>
                <div class="chem-metric-status" style="color: ${phColor.color}">${getPhStatus(phValue)}</div>
                <div class="t-tip">
                  <div class="t-tip-title"><ha-icon icon="mdi:ph"></ha-icon>${i18n.t('metric_ph')}</div>
                  <div class="t-tip-desc">${i18n.t('ph_desc_target', { target: targetPh.toFixed(1) })}</div>
                  <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.ph, METRIC_DECIMALS.ph)} Optimal</div>
                  ${!phOk ? html`<div class="t-tip-warn"><ha-icon icon="mdi:flask"></ha-icon>${phEval.side === 'low' ? 'pH+ zugeben' : 'pH- zugeben'}</div>` : ''}
                </div>
              </div>
            ` : ''}

            ${orpValue !== undefined ? html`
              <div class="chem-metric-card tooltip-wrap" style="--chem-color: ${orpColor?.color || '#4CAF50'}" @click="${(e: Event) => { e.stopPropagation(); if (orpSensorId) this._showMoreInfo(orpSensorId); }}">
                <div class="chem-metric-header">
                  <span class="chem-inline-icon">${this._renderChemIcon('orp', orpColor?.color || '#4CAF50', orpOk)}</span>
                  <span>Redoxwert</span>
                </div>
                <div class="chem-gauge-slot">
                  ${chemGaugeSVG({
                    value: orpValue,
                    range: bands.orp.range,
                    ideal: [bands.orp.min, bands.orp.max],
                    color: orpColor.color,
                    unit: METRIC_UNITS.orp,
                    decimals: METRIC_DECIMALS.orp,
                    ariaLabel: `Redox ${orpValue.toFixed(0)} mV – ${getOrpStatus(orpValue)}`,
                  })}
                </div>
                <div class="chem-metric-status" style="color: ${orpColor.color}">${getOrpStatus(orpValue)}</div>
                <div class="t-tip">
                  <div class="t-tip-title"><ha-icon icon="mdi:lightning-bolt"></ha-icon>Redoxwert (ORP)</div>
                  <div class="t-tip-desc">${i18n.t('orp_desc_target', { target: targetOrp?.toFixed(0) || '700' })}</div>
                  <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.orp, METRIC_DECIMALS.orp, METRIC_UNITS.orp)} Optimal</div>
                  ${!orpOk ? html`<div class="t-tip-warn"><ha-icon icon="mdi:flask-outline"></ha-icon>${orpEval.side === 'low' ? i18n.t('chlorine_raise') : i18n.t('chlorine_reduce')}</div>` : ''}
                </div>
              </div>
            ` : ''}
          </div>

          ${chlorineValue !== undefined ? html`
            <div class="chem-section tooltip-wrap" style="margin-top: 12px;">
              <div class="chem-section-header">
                <span class="chem-inline-icon">${this._renderChemIcon('chlorine', chlorineColor, chlorineOk)}</span>
                <span>Chlorgehalt</span>
                <span class="chem-section-status" style="color: ${chlorineColor}">${getChlorineStatus(chlorineValue)}</span>
              </div>
              <div class="chem-big-value" style="color: ${chlorineOk ? 'var(--vpc-text)' : chlorineColor}">
                <span class="chem-big-num">${chlorineValue.toFixed(2)}</span>
                <span class="chem-big-unit">mg/l</span>
              </div>
              <div class="t-tip">
                <div class="t-tip-title"><ha-icon icon="mdi:flask"></ha-icon>Chlorgehalt</div>
                <div class="t-tip-desc">${i18n.t('chlorine_desc')}</div>
                <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.chlorine, METRIC_DECIMALS.chlorine, METRIC_UNITS.chlorine)} Optimal</div>
                ${!chlorineOk ? html`<div class="t-tip-warn"><ha-icon icon="mdi:alert"></ha-icon>${chlorineEval.side === 'low' ? i18n.t('chlorine_too_low') : i18n.t('chlorine_too_high')}</div>` : ''}
              </div>
            </div>
          ` : ''}

          ${saltValue !== undefined ? html`
            <div class="chem-section tooltip-wrap" style="margin-top: 12px;">
              <div class="chem-section-header">
                <span class="chem-inline-icon">${this._renderChemIcon('salt', saltColor, saltOk)}</span>
                <span>Salzgehalt</span>
                <span class="chem-section-status" style="color: ${saltColor}">${getSaltStatus(saltValue)}</span>
              </div>
              <div class="chem-big-value" style="color: ${saltOk ? 'var(--vpc-text)' : saltColor}">
                <span class="chem-big-num">${saltValue.toFixed(0)}</span>
                <span class="chem-big-unit">ppm</span>
              </div>
              <div class="t-tip">
                <div class="t-tip-title"><ha-icon icon="mdi:shaker"></ha-icon>Salzgehalt</div>
                <div class="t-tip-desc">${i18n.t('salt_desc')}</div>
                <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${formatRange(bands.salt, METRIC_DECIMALS.salt, METRIC_UNITS.salt)} Optimal</div>
                ${!saltOk ? html`<div class="t-tip-warn"><ha-icon icon="mdi:alert"></ha-icon>${saltEval.side === 'low' ? i18n.t('salt_too_low') : i18n.t('salt_too_high')}</div>` : ''}
              </div>
            </div>
          ` : ''}

          ${config.show_saturation_index
            ? this._renderSaturationIndex(config, phValue, poolTemp)
            : ''}

          ${issuesCount > 0 ? html`
            <div class="chem-alert-panel ${criticalCount > 0 ? 'is-critical' : 'is-warning'}">
              <div class="chem-alert-head">
                <ha-icon icon="${criticalCount > 0 ? 'mdi:alert-circle' : 'mdi:alert-outline'}"></ha-icon>
                <span>${criticalCount > 0 ? i18n.t('status_action_needed') : i18n.t('recommendations')}</span>
                <span class="chem-alert-count">${issuesCount}</span>
              </div>
              ${reported.map((item) => html`
                <div class="chem-alert-row severity-${item.evaluation.level}" style="--rec-color: ${item.color}">
                  <span class="chem-inline-icon chem-inline-icon-small">${this._renderChemIcon(item.kind, item.color, false)}</span>
                  <div class="chem-alert-copy">
                    <span class="chem-alert-title">${item.label}: ${levelLabel(item.evaluation)}${item.reading ? ` (${item.reading})` : ''}</span>
                    <span class="chem-alert-advice">${item.advice}</span>
                  </div>
                </div>
              `)}
              <div class="chem-alert-hint">
                <ha-icon icon="mdi:tune-variant"></ha-icon>
                <span>${i18n.t('chem_threshold_hint')}</span>
              </div>
            </div>
          ` : outOfRangeCount === 0 ? html`
            <div class="all-ok-display">
              <ha-icon icon="mdi:water-check" style="--mdc-icon-size: 18px"></ha-icon>
              <span>${i18n.t('water_quality_optimal')}</span>
            </div>
          ` : ''}
        </div>
      </ha-card>
    `;
  }

  private renderSensorCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) {
      return this._renderEntityNotFound(entityId);
    }
    const state = entity.state;
    const name = config.name || (entity.attributes.friendly_name as string) || 'Sensor';
    const unit = (entity.attributes.unit_of_measurement as string) || '';
    const accentColor = config.accent_color || this._getAccentColor('overview', config);

    const numValue = parseFloat(state);
    const isNumeric = !isNaN(numValue);
    const deviceClass = entity.attributes.device_class as string | undefined;

    const tooltipMap: Record<string, { title: string; desc: string; ideal?: string }> = {
      temperature: { title: i18n.t('metric_temperature'), desc: i18n.t('sensor_desc_temperature'), ideal: '24 - 30 °C' },
      ph: { title: i18n.t('metric_ph'), desc: i18n.t('ph_desc_short'), ideal: '7.0 – 7.4' },
      voltage: { title: i18n.t('metric_orp_voltage'), desc: i18n.t('sensor_desc_orp'), ideal: '650 - 750 mV' },
      humidity: { title: i18n.t('metric_humidity'), desc: i18n.t('sensor_desc_humidity') },
      pressure: { title: i18n.t('metric_pressure'), desc: i18n.t('sensor_desc_pressure') },
    };
    const tooltip = (deviceClass && tooltipMap[deviceClass]) || { title: name, desc: i18n.t('sensor_desc_generic') };

    const displayValue = isNumeric
      ? (numValue % 1 === 0 ? numValue.toFixed(0) : numValue.toFixed(1))
      : state;

    return html`
      <ha-card class="${this._getCardClasses(false, config)}" style="--card-accent: ${accentColor}" @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent: ${accentColor}">
              <ha-icon icon="${config.icon || (deviceClass === 'temperature' ? 'mdi:thermometer' : deviceClass === 'ph' ? 'mdi:ph' : 'mdi:gauge')}"></ha-icon>
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle">${deviceClass ? deviceClass.charAt(0).toUpperCase() + deviceClass.slice(1) : 'Sensor'}</span>
            </div>
          </div>
          ${isNumeric ? html`
            <div style="padding: 12px 0; min-height: 100px; display: flex; flex-direction: column; align-items: center;">
              <div style="height: 70px; width: 100%; display: flex; align-items: center;">
                ${chartSVG([numValue * 0.8, numValue, numValue * 1.1, numValue * 0.9, numValue, numValue * 1.05], accentColor)}
              </div>
              <div class="sensor-big-value" style="margin-top: 8px;">
                <span class="sensor-num">${displayValue}</span>
                ${unit ? html`<span class="sensor-unit">${unit}</span>` : ''}
              </div>
            </div>
          ` : html`
            <div class="sensor-value-display">
              <div class="sensor-big-value">
                <span class="sensor-state-text">${state}</span>
              </div>
            </div>
          `}

          <div class="tooltip-wrap" style="width: 100%; position: relative;">
            <div class="t-tip" style="position: static; opacity: 0.7; background: var(--vpc-surface); transform: none; width: 100%; max-width: 100%; margin-top: 8px; padding: 8px; border: none; box-shadow: none; border-radius: 8px;">
              <div class="t-tip-title"><ha-icon icon="mdi:information-outline"></ha-icon>${tooltip.title}</div>
              <div class="t-tip-desc">${tooltip.desc}</div>
              ${tooltip.ideal ? html`<div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${tooltip.ideal}</div>` : ''}
            </div>
          </div>
        </div>
      </ha-card>
    `;
  }

  private renderStatisticsCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity;
    if (!entityId) return this._renderEntityNotFound('statistics.entity');
    const entity = this.hass.states[entityId];
    if (!entity) return this._renderEntityNotFound(entityId);

    const currentValue = Number(entity.state);
    if (!Number.isFinite(currentValue)) return this.renderSensorCard(config);

    const trend = TrendHelper.getEntityTrend(entity);
    const samples = trend.length ? trend : [currentValue];
    const minimum = Math.min(...samples);
    const maximum = Math.max(...samples);
    const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const unit = (entity.attributes.unit_of_measurement as string) || '';
    const name = config.name || (entity.attributes.friendly_name as string) || 'Statistics';
    const accentColor = config.accent_color || this._getAccentColor('overview', config);
    const decimals = Math.abs(currentValue) >= 100 ? 0 : 1;
    const format = (value: number): string => `${value.toFixed(decimals)}${unit ? ` ${unit}` : ''}`;

    return html`
      <ha-card class="${this._getCardClasses(false, config)}" style="--card-accent:${accentColor}" @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent:${accentColor}"><ha-icon icon="${config.icon || 'mdi:chart-line'}"></ha-icon></div>
            <div class="header-info"><span class="name">${name}</span><span class="header-subtitle">${i18n.t('label_trend')}</span></div>
          </div>
          <div class="sensor-big-value" style="margin:12px 0 8px;">
            <span class="sensor-num">${currentValue.toFixed(decimals)}</span>${unit ? html`<span class="sensor-unit">${unit}</span>` : ''}
          </div>
          ${samples.length > 1 ? this._renderSparkline(samples, accentColor, `${name} Trend`) : ''}
          <div class="insight-grid" style="margin-top:12px;">
            <div class="insight-card"><span class="insight-label">Minimum</span><span class="insight-value">${format(minimum)}</span></div>
            <div class="insight-card"><span class="insight-label">Mittelwert</span><span class="insight-value">${format(average)}</span></div>
            <div class="insight-card"><span class="insight-label">Maximum</span><span class="insight-value">${format(maximum)}</span></div>
          </div>
        </div>
      </ha-card>
    `;
  }

  private renderComparisonCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity;
    const targetEntityId = config.target_entity;
    if (!entityId) return this._renderEntityNotFound('comparison.entity');
    if (!targetEntityId) return this._renderEntityNotFound('comparison.target_entity');

    const entity = this.hass.states[entityId];
    const targetEntity = this.hass.states[targetEntityId];
    if (!entity) return this._renderEntityNotFound(entityId);
    if (!targetEntity) return this._renderEntityNotFound(targetEntityId);

    const currentValue = Number(entity.state);
    const targetValue = Number(targetEntity.state);
    if (!Number.isFinite(currentValue) || !Number.isFinite(targetValue)) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">Comparison requires numeric entities</span><span class="error-entity">${entityId} / ${targetEntityId}</span></div></div></ha-card>`;
    }

    const name = config.name || `${entity.attributes.friendly_name || entityId} vs. Soll`;
    const unit = (entity.attributes.unit_of_measurement as string) || (targetEntity.attributes.unit_of_measurement as string) || '';
    const delta = currentValue - targetValue;
    const entityKey = entityId.toLowerCase();
    const tolerance = entityKey.includes('ph_') ? 0.2 : entityKey.includes('orp') || entityKey.includes('redox') ? 40 : Math.max(0.5, Math.abs(targetValue) * 0.03);
    const withinTarget = Math.abs(delta) <= tolerance;
    const accentColor = withinTarget ? 'var(--vpc-success,#34C759)' : 'var(--vpc-warning,#FF9F0A)';
    const decimals = entityKey.includes('ph_') ? 2 : Math.abs(currentValue) >= 100 ? 0 : 1;
    const relativeDelta = targetValue === 0 ? undefined : (delta / Math.abs(targetValue)) * 100;

    return html`
      <ha-card class="${this._getCardClasses(!withinTarget, config)}" style="--card-accent:${accentColor}" @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent:${accentColor}"><ha-icon icon="${config.icon || 'mdi:compare-horizontal'}"></ha-icon></div>
            <div class="header-info"><span class="name">${name}</span><span class="header-subtitle">${withinTarget ? i18n.t('within_target') : i18n.t('off_target')}</span></div>
          </div>
          <div class="insight-grid">
            <div class="insight-card"><span class="insight-label">${i18n.t('label_actual')}</span><span class="insight-value">${currentValue.toFixed(decimals)}${unit ? ` ${unit}` : ''}</span></div>
            <div class="insight-card"><span class="insight-label">${i18n.t('label_target')}</span><span class="insight-value">${targetValue.toFixed(decimals)}${unit ? ` ${unit}` : ''}</span></div>
            <div class="insight-card"><span class="insight-label">Differenz</span><span class="insight-value" style="color:${accentColor}">${delta > 0 ? '+' : ''}${delta.toFixed(decimals)}${unit ? ` ${unit}` : ''}</span></div>
          </div>
          ${relativeDelta !== undefined ? html`<div class="info-row" style="margin-top:10px;"><ha-icon icon="${delta >= 0 ? 'mdi:trending-up' : 'mdi:trending-down'}"></ha-icon><span class="info-label">Relative Abweichung</span><span class="info-value">${relativeDelta > 0 ? '+' : ''}${relativeDelta.toFixed(1)} %</span></div>` : ''}
        </div>
      </ha-card>
    `;
  }

  private renderCoverCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.cover_entity || config.entity || this._buildEntityId('cover', 'abdeckung');
    const entity = this.hass.states[entityId];
    if (!entity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('cover_not_found')}</span><span class="error-entity">${entityId}</span></div></div></ha-card>`;
    }

    const state = entity.state;
    const name = config.name || entity.attributes.friendly_name || i18n.t('cover_name');
    const isOpen = state === 'open' || state === 'opening';
    const isMoving = state === 'opening' || state === 'closing';
    const accentColor = this._getAccentColor('cover', config);

    const stateLabels: Record<string, string> = {
      open: i18n.t('cover_opened'), closed: 'Geschlossen',
      opening: i18n.t('cover_opening'), closing: i18n.t('cover_closing'), stopped: 'Gestoppt',
    };
    const coverStatusColor = state === 'open' ? 'var(--vpc-success,#34C759)'
      : state === 'closed' ? accentColor
      : isMoving ? 'var(--vpc-warning,#FF9F0A)'
      : 'var(--vpc-text-secondary)';

    const badgeState = state === 'open' ? 'on' : state === 'closed' ? 'off' : 'auto';

    return html`
      <ha-card class="${this._getCardClasses(state === 'open' || isMoving, config)}"
               style="--card-accent: ${accentColor}"
               @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${state !== 'closed' ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}"></ha-icon>`
                : html`<ha-icon icon="${state === 'open' ? 'mdi:window-shutter-open' : isMoving ? 'mdi:window-shutter' : 'mdi:window-shutter'}"></ha-icon>`}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="color:${coverStatusColor}">${stateLabels[state] || state}</span>
            </div>
            ${config.show_state !== false ? html`<vpc-status-badge .state="${badgeState}" .pulse="${isMoving}"></vpc-status-badge>` : ''}
          </div>

          <!-- Animated pool visualization -->
          <div class="cover-visual">
            ${coverSVG(isOpen ? 100 : 0, isMoving, accentColor)}
          </div>

          ${isMoving ? html`
            <!-- Moving indicator -->
            <div class="info-row" style="margin-top: 8px;">
              <ha-icon icon="mdi:rotate-3d-variant" style="--mdc-icon-size:17px"></ha-icon>
              <span class="info-label">Status</span>
              <span class="cover-moving-pill">${state === 'opening' ? i18n.t('cover_opening_pill') : i18n.t('cover_closing_pill')}</span>
            </div>
          ` : ''}

          <!-- Open / Close buttons only -->
          ${config.show_controls !== false ? html`
            <div class="cover-controls" style="margin-top: ${isMoving ? '8px' : '12px'};">
              <button class="cover-btn ${state === 'open' ? 'cvr-active' : ''}"
                      style="--cvr-btn-color: ${state === 'open' ? 'var(--vpc-success,#34C759)' : accentColor}"
                      @click="${(e: Event) => { e.stopPropagation(); this.hass.callService('cover', 'open_cover', { entity_id: entityId }); }}">
                <ha-icon icon="mdi:arrow-up" style="--mdc-icon-size:17px"></ha-icon>
                <span>${i18n.t('cover_open_action')}</span>
              </button>
              <button class="cover-btn ${state === 'closed' ? 'cvr-active' : ''}"
                      style="--cvr-btn-color: ${state === 'closed' ? accentColor : 'var(--vpc-text-secondary)'}"
                      @click="${(e: Event) => { e.stopPropagation(); this.hass.callService('cover', 'close_cover', { entity_id: entityId }); }}">
                <ha-icon icon="mdi:arrow-down" style="--mdc-icon-size:17px"></ha-icon>
                <span>${i18n.t('cover_close_action')}</span>
              </button>
            </div>
          ` : ''}
        </div>
      </ha-card>`;
  }

  private renderLightCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.light_entity || config.entity || this._buildEntityId('switch', 'beleuchtung');
    const entity = this.hass.states[entityId];
    if (!entity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('light_not_found')}</span><span class="error-entity">${entityId}</span></div></div></ha-card>`;
    }

    const state = entity.state;
    const isOn = state === 'on';
    const name = config.name || entity.attributes.friendly_name || i18n.t('light_name');
    const brightness: number = Number(entity.attributes.brightness ?? 128);
    const brightnessPercent = Math.round((brightness / 255) * 100);
    const rgb: [number, number, number] | null = (entity.attributes.rgb_color as [number, number, number]) ?? null;
    const rgbStr = rgb ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` : null;
    const accentColor = rgbStr || config.accent_color || this._getAccentColor('light', config);
    const colorTemp = entity.attributes.color_temp;
    const effect = entity.attributes.effect;

    return html`
      <ha-card class="${this._getCardClasses(isOn, config)}"
               style="--card-accent: ${accentColor}"
               @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar" style="${isOn && rgb ? `background:${rgbStr};opacity:1` : ''}"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${isOn ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}"></ha-icon>`
                : lightSVG(isOn, rgb, brightness, accentColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="${isOn ? `color:${accentColor}` : ''}">
                ${isOn ? (effect ? effect : brightnessPercent + '%') : 'Aus'}
              </span>
            </div>
            ${config.show_state !== false ? html`<vpc-status-badge .state="${state}" .pulse="${isOn}"></vpc-status-badge>` : ''}
          </div>

          ${isOn ? html`
            <!-- Current Color Display -->
            <div style="margin-bottom: 12px; padding: 10px; background: var(--vpc-surface); border-radius: 10px; text-align: center;">
              <div style="font-size: 11px; font-weight: 600; color: var(--vpc-text-secondary); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">
                Aktuelle Farbe
              </div>
              <div style="font-size: 14px; font-weight: 600; color: var(--vpc-text); display: flex; align-items: center; justify-content: center; gap: 8px;">
                ${rgb ? html`<div style="width: 24px; height: 24px; border-radius: 50%; background: rgb(${rgb[0]},${rgb[1]},${rgb[2]}); border: 2px solid var(--vpc-text-secondary);"></div>` : ''}
                <span>${this._getRgbColorName(rgb)}</span>
              </div>
            </div>

            <!-- Color Circle Picker -->
            <div style="margin-bottom: 12px;">
              <div style="font-size: 11px; font-weight: 600; color: var(--vpc-text-secondary); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
                ${i18n.t('pick_colour')}
              </div>
              <div style="position: relative; width: 100%; padding-bottom: 100%; border-radius: 50%; overflow: hidden; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.15);"
                   @click="${(e: MouseEvent) => {
                     e.stopPropagation();
                     const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                     const x = e.clientX - rect.left;
                     const y = e.clientY - rect.top;
                     const centerX = rect.width / 2;
                     const centerY = rect.height / 2;
                     const dx = x - centerX;
                     const dy = y - centerY;
                     const distance = Math.sqrt(dx * dx + dy * dy);
                     const maxDistance = rect.width / 2;

                     if (distance <= maxDistance) {
                       let angle = Math.atan2(dy, dx) * (180 / Math.PI);
                       angle = (angle + 360) % 360;
                       const rgb = this._hsvToRgb(angle / 360, 1, 1);
                       this.hass.callService(entityId.startsWith('light.') ? 'light' : 'switch', 'turn_on', { entity_id: entityId, rgb_color: rgb });
                     }
                   }}">
                <svg viewBox="0 0 200 200" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id="hue-gradient-${entityId}" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" style="stop-color:rgb(255,0,0)"/>
                      <stop offset="17%" style="stop-color:rgb(255,255,0)"/>
                      <stop offset="33%" style="stop-color:rgb(0,255,0)"/>
                      <stop offset="50%" style="stop-color:rgb(0,255,255)"/>
                      <stop offset="67%" style="stop-color:rgb(0,0,255)"/>
                      <stop offset="83%" style="stop-color:rgb(255,0,255)"/>
                      <stop offset="100%" style="stop-color:rgb(255,0,0)"/>
                    </linearGradient>
                  </defs>
                  <circle cx="100" cy="100" r="98" fill="url(#hue-gradient-${entityId})"/>
                  <circle cx="100" cy="100" r="60" fill="white" fill-opacity="0.95"/>
                  ${rgb ? html`
                    <circle cx="100" cy="100" r="40" fill="rgb(${rgb[0]},${rgb[1]},${rgb[2]})" style="filter: drop-shadow(0 2px 8px rgba(0,0,0,0.3));"/>
                  ` : html`
                    <circle cx="100" cy="100" r="40" fill="#ccc" style="filter: drop-shadow(0 2px 8px rgba(0,0,0,0.3));"/>
                  `}
                  ${!rgb ? html`
                    <text x="100" y="105" text-anchor="middle" font-size="12" fill="rgba(0,0,0,0.4)" font-weight="600">Klicken</text>
                  ` : ''}
                </svg>
              </div>
            </div>

            <!-- Quick color presets -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 12px;">
              ${[
                { label: 'Rot', rgb: [255, 0, 0], icon: '🔴' },
                { label: i18n.t('colour_green'), rgb: [0, 255, 0], icon: '🟢' },
                { label: 'Blau', rgb: [0, 0, 255], icon: '🔵' },
                { label: 'Gelb', rgb: [255, 255, 0], icon: '🟡' },
                { label: 'Cyan', rgb: [0, 255, 255], icon: '🔷' },
                { label: 'Magenta', rgb: [255, 0, 255], icon: '🟣' },
                { label: 'Orange', rgb: [255, 165, 0], icon: '🟠' },
                { label: i18n.t('colour_white'), rgb: [255, 255, 255], icon: '⚪' },
              ].map(preset => html`
                <button style="padding: 6px; border: 2px solid ${rgb && rgb[0] === preset.rgb[0] && rgb[1] === preset.rgb[1] && rgb[2] === preset.rgb[2] ? accentColor : 'transparent'}; border-radius: 8px; background: rgb(${preset.rgb[0]}, ${preset.rgb[1]}, ${preset.rgb[2]}); color: white; font-weight: 600; cursor: pointer; transition: all 0.2s; font-size: 10px; text-shadow: 0 1px 2px rgba(0,0,0,0.3);"
                        @click="${(e: Event) => { e.stopPropagation(); this.hass.callService(entityId.startsWith('light.') ? 'light' : 'switch', 'turn_on', { entity_id: entityId, rgb_color: preset.rgb }); }}"
                        @mouseover="${(e: Event) => (e.target as HTMLElement).style.transform = 'scale(1.05)'}"
                        @mouseout="${(e: Event) => (e.target as HTMLElement).style.transform = 'scale(1)'}">
                  ${preset.icon}
                </button>
              `)}
            </div>

            <!-- Color temperature slider (if supported) -->
            ${colorTemp ? html`
              <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px;">
                <div style="padding: 10px; background: var(--vpc-surface); border-radius: 10px;">
                  <div style="font-size: 11px; font-weight: 600; color: var(--vpc-text); margin-bottom: 6px;">Farbtemperatur</div>
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                    <div style="width: 25px; text-align: center; font-size: 10px; color: var(--vpc-text-secondary);">🔵<br/>6500K</div>
                    <input type="range" min="154" max="500" value="${colorTemp || 250}" style="flex: 1; height: 6px; cursor: pointer;"
                           @change="${(e: Event) => {
                             const mirek = parseInt((e.target as HTMLInputElement).value);
                             this.hass.callService(entityId.startsWith('light.') ? 'light' : 'switch', 'turn_on', { entity_id: entityId, color_temp: mirek });
                           }}"/>
                    <div style="width: 25px; text-align: center; font-size: 10px; color: var(--vpc-text-secondary);">🟠<br/>2000K</div>
                  </div>
                  <div style="margin-top: 6px; padding: 6px; background: linear-gradient(90deg, #FFA500 0%, #FFD700 50%, #87CEEB 100%); border-radius: 4px; height: 16px;"></div>
                </div>
              </div>
            ` : ''}

            <!-- Brightness -->
            <div class="info-row">
              <ha-icon icon="mdi:brightness-6" style="--mdc-icon-size:17px"></ha-icon>
              <span class="info-label">Helligkeit</span>
              <span class="info-value">${brightnessPercent}%</span>
            </div>
            <div class="cover-pos-bar">
              <div class="cover-pos-fill" style="width:${brightnessPercent}%;background:${accentColor}"></div>
            </div>

            ${config.show_controls !== false ? html`
              <div class="light-brightness-row">
                <vpc-slider-control
                  label="Helligkeit"
                  min="1" max="100" step="5"
                  .value="${brightnessPercent}" unit="%"
                  @value-changed="${(e: CustomEvent) => {
                    e.stopPropagation();
                    this.hass.callService(entityId.startsWith('light.') ? 'light' : 'switch', 'turn_on', { entity_id: entityId, brightness_pct: e.detail.value });
                  }}"
                ></vpc-slider-control>
              </div>

              <!-- DMX Scene Control -->
              <div style="margin-top: 12px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px;">
                <button style="padding: 8px; border: none; border-radius: 8px; background: var(--vpc-surface); color: var(--vpc-text); font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                        @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).controlDmxScenes('all_on'); }}">
                  <ha-icon icon="mdi:lightbulb-on" style="--mdc-icon-size:14px"></ha-icon> All ON
                </button>
                <button style="padding: 8px; border: none; border-radius: 8px; background: var(--vpc-surface); color: var(--vpc-text); font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                        @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).controlDmxScenes('all_off'); }}">
                  <ha-icon icon="mdi:lightbulb-off" style="--mdc-icon-size:14px"></ha-icon> All OFF
                </button>
                <button style="padding: 8px; border: none; border-radius: 8px; background: var(--vpc-surface); color: var(--vpc-text); font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                        @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).controlDmxScenes('sequence', 2); }}">
                  <ha-icon icon="mdi:play-speed" style="--mdc-icon-size:14px"></ha-icon> Sequence
                </button>
                <button style="padding: 8px; border: none; border-radius: 8px; background: #FF6B9D; color: white; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;"
                        @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).controlDmxScenes('party_mode'); }}">
                  <ha-icon icon="mdi:party-popper" style="--mdc-icon-size:14px"></ha-icon> Party! 🎉
                </button>
              </div>
            ` : ''}
          ` : ''}

          ${config.show_controls !== false ? html`
            <div class="cover-controls">
              <button class="cover-btn cover-btn-open ${isOn ? 'cvr-active' : ''}"
                      style="--cvr-btn-color:${accentColor}"
                      @click="${(e: Event) => { e.stopPropagation(); this.hass.callService(entityId.startsWith('light.') ? 'light' : 'switch', 'turn_on', { entity_id: entityId }); }}">
                <ha-icon icon="mdi:lightbulb-on" style="--mdc-icon-size:17px"></ha-icon>
                <span>An</span>
              </button>
              <button class="cover-btn cover-btn-close ${!isOn ? 'cvr-active' : ''}"
                      @click="${(e: Event) => { e.stopPropagation(); this.hass.callService(entityId.startsWith('light.') ? 'light' : 'switch', 'turn_off', { entity_id: entityId }); }}">
                <ha-icon icon="mdi:lightbulb-off" style="--mdc-icon-size:17px"></ha-icon>
                <span>${i18n.t('state_off')}</span>
              </button>
            </div>
          ` : ''}
        </div>
      </ha-card>`;
  }

  private renderFilterCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const pressureEntityId = config.filter_pressure_entity || config.entity || this._buildEntityId('sensor', 'filterdruck');
    const backwashEntityId = config.backwash_entity;

    const pressureEntity = this.hass.states[pressureEntityId];
    if (!pressureEntity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('filter_not_found')}</span><span class="error-entity">${pressureEntityId}</span></div></div></ha-card>`;
    }

    const pressure: number = parseFloat(pressureEntity.state) || 0;
    const name = config.name || pressureEntity.attributes.friendly_name || i18n.t('filter_pressure_name');
    const accentColor = this._getAccentColor('filter', config);
    


    const backwashEntity = backwashEntityId ? this.hass.states[backwashEntityId] : undefined;
    const isBackwashing = backwashEntity ? backwashEntity.state === 'on' : false;
    const pressureTrend = TrendHelper.getEntityTrend(pressureEntity);

    // Pressure zones: 0-0.5 low, 0.5-1.2 normal, 1.2-1.6 elevated, >1.6 critical
    const pressureColor = pressure < 0.5 ? 'var(--vpc-text-secondary)'
      : pressure < 1.2 ? 'var(--vpc-success,#34C759)'
      : pressure < 1.6 ? 'var(--vpc-warning,#FF9F0A)'
      : 'var(--vpc-danger,#FF3B30)';
    const pressureLabel = pressure < 0.5 ? i18n.t('level_low_short')
      : pressure < 1.2 ? 'Normal'
      : pressure < 1.6 ? i18n.t('filter_pressure_raised')
      : i18n.t('filter_pressure_critical');
    const maintenanceLevel = pressure < 1.2 ? i18n.t('maintenance_ok') : pressure < 1.6 ? i18n.t('maintenance_soon') : i18n.t('maintenance_now');
    const filterRecommendations: SeverityAlert[] = pressure < 1.2
      ? [{ text: i18n.t('filter_in_range'), severity: 'ok', icon: 'mdi:check-circle', recommendation: i18n.t('filter_no_action') }]
      : pressure < 1.6
      ? [{ text: i18n.t('filter_pressure_high'), severity: 'warning', icon: 'mdi:filter-alert', recommendation: i18n.t('filter_plan_backwash') }]
      : [{ text: i18n.t('filter_pressure_critical_alert'), severity: 'critical', icon: 'mdi:alert-octagon', recommendation: i18n.t('filter_backwash_now') }];
    const trendDelta = TrendHelper.getTrendDelta(pressureTrend);


    return html`
      <ha-card class="${this._getCardClasses(false, config)}"
               style="--card-accent: ${accentColor}"
               @click="${() => this._showMoreInfo(pressureEntityId)}">
        <div class="accent-bar"></div>
        <div class="card-content" style="padding: 12px;">
          <div class="header" style="margin-bottom: 8px;">
            <div class="header-icon" style="--icon-accent: ${accentColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}"></ha-icon>`
                : html`<ha-icon icon="${isBackwashing ? 'mdi:rotate-right' : 'mdi:gauge'}" class="${isBackwashing ? 'pump-running' : ''}"></ha-icon>`}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="${isBackwashing ? 'color:var(--vpc-warning,#FF9F0A)' : ''}">
                ${isBackwashing ? i18n.t('backwash_running') : pressureLabel}
              </span>
            </div>
          </div>

          <!-- Pressure gauge with animated needle -->
          <div class="filter-gauge-wrap" style="padding: 4px 0;">
            ${filterGaugeSVG(pressure, 3)}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('metric_pressure')}</span>
              <span class="insight-value" style="color:${pressureColor}">${pressure.toFixed(2)} bar</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_maintenance')}</span>
              <span class="insight-value">${maintenanceLevel}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_trend')}</span>
              <span class="insight-value">${trendDelta !== undefined ? `${trendDelta > 0 ? '+' : ''}${trendDelta.toFixed(2)} bar` : 'n/a'}</span>
            </div>
          </div>

          ${pressureTrend.length > 1 ? this._renderSparkline(pressureTrend, pressureColor, i18n.t('filter_pressure_trend')) : ''}

          <!-- Detailed status row -->
          <div class="info-row ${pressure >= 1.6 ? 'info-row-warning' : ''}" style="margin-top: 8px;">
            <ha-icon icon="mdi:gauge" style="--mdc-icon-size:16px;color:${pressureColor}"></ha-icon>
            <span class="info-label" style="font-size: 12px;">Status</span>
            <span class="info-value" style="color:${pressureColor};font-size: 13px;">${pressureLabel}</span>
          </div>

          ${config.show_controls !== false && backwashEntity ? html`
            <div class="cover-controls" style="margin-top: 8px;">
              <button class="cover-btn ${isBackwashing ? 'cover-btn-close cvr-active' : 'cover-btn-open'}"
                      style="--cvr-btn-color:${accentColor}"
                      @click="${(e: Event) => { e.stopPropagation(); this.hass.callService('switch', isBackwashing ? 'turn_off' : 'turn_on', { entity_id: backwashEntityId }); }}">
                <ha-icon icon="${isBackwashing ? 'mdi:stop' : 'mdi:rotate-right'}" style="--mdc-icon-size:16px"></ha-icon>
                <span style="font-size: 12px;">${isBackwashing ? i18n.t('action_stop') : i18n.t('backwash_action')}</span>
              </button>
            </div>
          ` : ''}
          ${this._renderRecommendationList(filterRecommendations, i18n.t('maintenance'))}
        </div>
      </ha-card>`;
  }

  private renderBackwashCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const slot =
      config.backwash_entity || config.entity
        ? undefined
        : this._resolveSlot('switch', 'ruckspulung');
    const entityId =
      config.backwash_entity ||
      config.entity ||
      slot?.entityId ||
      this._getEntityId('backwash_entity', 'switch', 'ruckspulung');
    const readOnly = slot ? !slot.controllable : !entityId.startsWith('switch.');
    const entity = this.hass.states[entityId];
    if (!entity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('backwash_not_found')}</span><span class="error-entity">${entityId}</span></div></div></ha-card>`;
    }

    // Same as the dosing card: when the backwash switch is disabled by default
    // the card shows the sensor, and that one reports the controller's state
    // code rather than on/off.
    const state = outputStateFromCode(entity.state) ?? entity.state;
    const isRunning = state === 'on';
    const name = config.name || entity.attributes.friendly_name || i18n.t('backwash_name');
    const accentColor = this._getAccentColor('backwash', config);
    const disabledNote = readOnly
      ? this._renderDisabledSwitchNote(
          slot?.unavailableSwitch ?? this._buildEntityId('switch', 'ruckspulung')
        )
      : '';

    // Get optional duration info
    const duration = Number(entity.attributes?.duration || 0); // in minutes
    const remaining = Number(entity.attributes?.remaining || 0); // in minutes
    const progressPct = duration > 0 ? Math.min(100, Math.max(0, ((duration - remaining) / duration) * 100)) : 0;
    const backwashRecommendations: SeverityAlert[] = [];

    if (isRunning) {
      backwashRecommendations.push({
        severity: 'info',
        icon: 'mdi:progress-clock',
        text: i18n.t('backwash_active'),
        recommendation: remaining > 0 ? i18n.t('backwash_remaining', { minutes: remaining }) : i18n.t('backwash_watch_cycle'),
      });
      if (duration > 20) {
        backwashRecommendations.push({
          severity: 'warning',
          icon: 'mdi:timer-alert-outline',
          text: i18n.t('backwash_long_cycle'),
          recommendation: i18n.t('backwash_long_cycle_hint'),
        });
      }
    } else {
      backwashRecommendations.push({
        severity: 'info',
        icon: 'mdi:check-circle-outline',
        text: i18n.t('backwash_ready'),
        recommendation: i18n.t('backwash_when_hint'),
      });
    }

    return html`
      <ha-card class="${this._getCardClasses(isRunning, config)}"
               style="--card-accent: ${accentColor}"
               @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          ${disabledNote}
          <div class="header">
            <div class="header-icon ${isRunning ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${isRunning ? 'pump-running' : ''}"></ha-icon>`
                : backwashSVG(isRunning, accentColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="${isRunning ? 'color:var(--vpc-warning,#FF9F0A)' : ''}">
                ${isRunning ? i18n.t('backwash_running') : 'Bereit'}
              </span>
            </div>
            ${config.show_state !== false ? html`<vpc-status-badge .state="${isRunning ? 'on' : 'off'}" .pulse="${isRunning}"></vpc-status-badge>` : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">Zyklus</span>
              <span class="insight-value">${duration > 0 ? `${duration} min` : 'Auto'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Verbleibend</span>
              <span class="insight-value">${isRunning ? (remaining > 0 ? `${remaining} min` : 'Laeuft') : 'Standby'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Fortschritt</span>
              <span class="insight-value">${isRunning ? `${progressPct.toFixed(0)}%` : '0%'}</span>
            </div>
          </div>

          <div style="margin: 2px 0 0; padding: 12px; background: var(--vpc-surface); border-radius: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--vpc-text);">${i18n.t('backwash_cycle')}</span>
              <span style="font-size: 12px; color: var(--vpc-text-secondary);">${isRunning ? `${remaining > 0 ? `${remaining} min offen` : 'Laeuft'}` : 'Bereit'}</span>
            </div>
            <div style="width: 100%; height: 10px; background: var(--vpc-bg); border-radius: 6px; overflow: hidden;">
              <div style="height: 100%; background: linear-gradient(90deg, ${accentColor} 0%, color-mix(in srgb, ${accentColor} 70%, white) 100%); width: ${isRunning ? progressPct : 0}%; transition: width 1s linear;"></div>
            </div>
          </div>

          <!-- Backwash info -->
          <div class="info-row tooltip-wrap" style="margin-top: 8px;">
            <ha-icon icon="mdi:information-outline" style="--mdc-icon-size:17px"></ha-icon>
            <span class="info-label">Status</span>
            <span class="info-value">${isRunning ? 'Aktiv' : 'Inaktiv'}</span>
            <div class="t-tip">
              <div class="t-tip-title">${i18n.t('backwash_name')}</div>
              <div class="t-tip-desc">${i18n.t('backwash_desc', { duration })}</div>
            </div>
          </div>

          ${config.show_controls !== false && !readOnly ? html`
            <div class="cover-controls" style="margin-top: 12px;">
              <button class="cover-btn ${isRunning ? 'cover-btn-close cvr-active' : 'cover-btn-open'}"
                      style="--cvr-btn-color: ${isRunning ? '#FF3B30' : accentColor}"
                      @click="${(e: Event) => {
                        e.stopPropagation();
                        this.hass.callService('switch', isRunning ? 'turn_off' : 'turn_on', { entity_id: entityId });
                      }}">
                <ha-icon icon="${isRunning ? 'mdi:stop' : 'mdi:play'}" style="--mdc-icon-size:17px"></ha-icon>
                <span>${isRunning ? i18n.t('action_stop') : i18n.t('action_start')}</span>
              </button>
            </div>
          ` : ''}
          ${this._renderRecommendationList(backwashRecommendations)}
        </div>
      </ha-card>`;
  }

  /**
   * Render Refill Card - shows water level and refill status
   */
  private renderRefillCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const levelSensorId = config.water_level_entity || config.entity || this._getEntityId('water_level_entity', 'sensor', 'uberlaufbehalter');
    const valveSlot = config.refill_valve_entity
      ? undefined
      : this._resolveSlot('switch', 'refill');
    const valveEntityId = config.refill_valve_entity || valveSlot?.entityId || this._getEntityId('refill_valve_entity', 'switch', 'refill');

    const levelSensor = this.hass.states[levelSensorId];
    if (!levelSensor) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('water_sensor_not_found')}</span><span class="error-entity">${levelSensorId}</span></div></div></ha-card>`;
    }

    const level = parseFloat(levelSensor.state) || 0;
    const maxLevel = config.max_level || 100;
    const name = config.name || levelSensor.attributes.friendly_name || i18n.t('water_level_name');
    const accentColor = this._getAccentColor('refill', config);

    const valveEntity = valveEntityId ? this.hass.states[valveEntityId] : undefined;
    const valveState = valveEntity
      ? outputStateFromCode(valveEntity.state) ?? valveEntity.state
      : undefined;
    const valveReadOnly = valveSlot
      ? !valveSlot.controllable
      : Boolean(valveEntityId && !valveEntityId.startsWith('switch.'));
    const isRefilling = valveState === 'on';
    const isLow = level < (maxLevel * 0.3);

    const percent = Math.min((level / maxLevel) * 100, 100);
    const levelColor = isLow ? 'var(--vpc-danger,#FF3B30)' : level < maxLevel * 0.7 ? 'var(--vpc-warning,#FF9F0A)' : 'var(--vpc-success,#34C759)';
    const levelLabel = isLow ? i18n.t('level_low_short') : level < maxLevel * 0.7 ? i18n.t('level_normal') : i18n.t('level_full');
    const levelTrend = TrendHelper.getEntityTrend(levelSensor);
    const levelDelta = TrendHelper.getTrendDelta(levelTrend) ?? 0;
    const refillRecommendations: SeverityAlert[] = [];

    if (isLow) {
      refillRecommendations.push({
        severity: 'critical',
        icon: 'mdi:water-alert',
        text: i18n.t('water_level_low'),
        recommendation: isRefilling ? i18n.t('refill_running_hint') : i18n.t('refill_start_hint'),
      });
    } else if (isRefilling) {
      refillRecommendations.push({
        severity: 'info',
        icon: 'mdi:water-plus',
        text: i18n.t('refill_active'),
        recommendation: i18n.t('refill_check_final'),
      });
    }
    if (levelDelta < -2) {
      refillRecommendations.push({
        severity: 'warning',
        icon: 'mdi:trending-down',
        text: 'Pegel sinkt',
        recommendation: i18n.t('refill_watch_losses'),
      });
    }

    return html`
      <ha-card class="${this._getCardClasses(!isLow, config)}"
               style="--card-accent: ${isLow ? '#FF3B30' : accentColor}"
               @click="${() => this._showMoreInfo(levelSensorId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          ${valveReadOnly
            ? this._renderDisabledSwitchNote(
                valveSlot?.unavailableSwitch ?? this._buildEntityId('switch', 'refill')
              )
            : ''}
          <div class="header">
            <div class="header-icon" style="--icon-accent: ${isLow ? '#FF3B30' : accentColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${isRefilling ? 'pump-running' : ''}"></ha-icon>`
                : refillSVG(level, maxLevel, isLow ? '#FF3B30' : accentColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="color:${levelColor}">
                ${isRefilling ? i18n.t('refill_in_progress') : levelLabel}
              </span>
            </div>
            ${config.show_state !== false ? html`
              <div style="text-align: right;">
                <span style="font-size: 18px; font-weight: bold; color: ${levelColor};">${percent.toFixed(0)}%</span>
              </div>
            ` : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('level_name')}</span>
              <span class="insight-value">${percent.toFixed(0)}%</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_trend')}</span>
              <span class="insight-value">${levelTrend.length > 1 ? `${levelDelta >= 0 ? '+' : ''}${levelDelta.toFixed(1)}` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Ventil</span>
              <span class="insight-value">${valveEntity ? (isRefilling ? 'Offen' : 'Zu') : 'n/a'}</span>
            </div>
          </div>

          <div style="margin: 2px 0 0; padding: 12px; background: var(--vpc-surface); border-radius: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--vpc-text);">${i18n.t('level_name')}</span>
              <span style="font-size: 12px; color: var(--vpc-text-secondary);">${level.toFixed(1)} / ${maxLevel}</span>
            </div>
            <div style="width: 100%; height: 24px; background: var(--vpc-bg); border-radius: 12px; overflow: hidden; position: relative;">
              <div style="height: 100%; background: linear-gradient(90deg, ${levelColor} 0%, ${levelColor}dd 100%); width: ${percent}%; transition: width 0.5s ease; position: relative;">
                ${isRefilling ? html`
                  <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: repeating-linear-gradient(90deg, transparent, transparent 10px, rgba(255,255,255,0.3) 10px, rgba(255,255,255,0.3) 20px); animation: shimmer 2s linear infinite;"></div>
                ` : ''}
              </div>
              <!-- Percentage text on bar -->
              <span style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: 11px; font-weight: bold; color: ${percent > 50 ? 'white' : 'var(--vpc-text)'}; text-shadow: 0 0 2px rgba(0,0,0,0.3); z-index: 1; pointer-events: none;">${percent.toFixed(0)}%</span>
            </div>
            ${levelTrend.length > 1 ? this._renderSparkline(levelTrend, levelColor, i18n.t('water_level_trend')) : ''}
          </div>

          <!-- Info rows -->
          <div class="info-row tooltip-wrap" style="margin-top: 8px;">
            <ha-icon icon="mdi:water" style="--mdc-icon-size:17px;color:${levelColor}"></ha-icon>
            <span class="info-label">Pegel</span>
            <span class="info-value" style="color:${levelColor}">${levelLabel}</span>
            <div class="t-tip">
              <div class="t-tip-title">Wasserstand</div>
              <div class="t-tip-desc">${i18n.t('refill_level_desc')}</div>
              <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>${(maxLevel * 0.7).toFixed(0)} - ${maxLevel} Optimal</div>
            </div>
          </div>

          ${valveEntity && config.show_controls !== false && !valveReadOnly ? html`
            <div class="cover-controls" style="margin-top: 12px;">
              <button class="cover-btn ${isRefilling ? 'cover-btn-close cvr-active' : 'cover-btn-open'}"
                      style="--cvr-btn-color: ${isRefilling ? '#34C759' : accentColor}"
                      @click="${(e: Event) => {
                        e.stopPropagation();
                        this.hass.callService('switch', isRefilling ? 'turn_off' : 'turn_on', { entity_id: valveEntityId });
                      }}">
                <ha-icon icon="${isRefilling ? 'mdi:stop' : 'mdi:water-plus'}" style="--mdc-icon-size:17px"></ha-icon>
                <span>${isRefilling ? i18n.t('action_stop') : i18n.t('refill_action')}</span>
              </button>
            </div>
          ` : ''}
          ${this._renderRecommendationList(refillRecommendations)}
        </div>
      </ha-card>`;
  }

  /**
   * Render PV Surplus Card - shows solar energy surplus and export status
   */
  private renderSolarSurplusCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const powerSensorId = config.solar_power_entity || config.entity || this._buildEntityId('sensor', 'pv_uberschuss_status');
    const exportEntityId = config.export_entity;

    const powerSensor = this.hass.states[powerSensorId];
    if (!powerSensor) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('pv_sensor_not_found')}</span><span class="error-entity">${powerSensorId}</span></div></div></ha-card>`;
    }

    const power = parseFloat(powerSensor.state) || 0;
    const threshold = config.surplus_threshold || 0;
    const name = config.name || powerSensor.attributes.friendly_name || i18n.t('pv_surplus_name');
    const accentColor = this._getAccentColor('solar', config);

    const exportEntity = exportEntityId ? this.hass.states[exportEntityId] : undefined;
    const isExporting = exportEntity ? exportEntity.state === 'on' : false;

    const hasSurplus = power > threshold;
    const surplusColor = isExporting ? '#4CAF50' : hasSurplus ? '#FF9F0A' : 'var(--vpc-text-secondary)';

    return html`
      <ha-card class="${this._getCardClasses(hasSurplus || isExporting, config)}"
               style="--card-accent: ${isExporting ? '#4CAF50' : hasSurplus ? accentColor : 'var(--vpc-text-secondary)'}"
               @click="${() => this._showMoreInfo(powerSensorId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${hasSurplus || isExporting ? 'icon-active' : ''}" style="--icon-accent: ${surplusColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${hasSurplus || isExporting ? 'pump-running' : ''}"></ha-icon>`
                : solarSurplusSVG(hasSurplus, isExporting, surplusColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="color:${surplusColor}">
                ${isExporting ? 'Einspeisung' : hasSurplus ? i18n.t('pv_surplus') : i18n.t('pv_no_surplus')}
              </span>
            </div>
            ${config.show_state !== false ? html`
              <div style="text-align: right;">
                <span style="font-size: 18px; font-weight: bold; color: ${surplusColor};">${power.toFixed(0)} W</span>
              </div>
            ` : ''}
          </div>

          <!-- Power visualization -->
          <div style="margin: 12px 0; padding: 12px; background: var(--vpc-surface); border-radius: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--vpc-text);">${i18n.t('label_power')}</span>
              <span style="font-size: 12px; color: var(--vpc-text-secondary);">Schwellwert: ${threshold} W</span>
            </div>
            <div style="width: 100%; height: 24px; background: var(--vpc-bg); border-radius: 12px; overflow: hidden; position: relative;">
              <div style="height: 100%; background: linear-gradient(90deg, var(--vpc-text-secondary) 0%, ${surplusColor} 100%); width: ${Math.min(power / (threshold * 2) * 100, 100)}%; transition: width 0.5s ease;"></div>
              <!-- Threshold marker -->
                  <div style="position: absolute; top: 0; bottom: 0; left: ${threshold > 0 ? Math.min(threshold / (threshold * 2) * 100, 100) : 0}%; width: 2px; background: rgba(0,0,0,0.5); z-index: 2; pointer-events: none;"></div>
            </div>
            ${power > threshold ? html`
              <div style="margin-top: 6px; font-size: 11px; color: ${surplusColor}; font-weight: 600;">
                <ha-icon icon="mdi:sun-wireless" style="--mdc-icon-size:12px"></ha-icon>
                ${i18n.t('pv_surplus_watts', { watts: (power - threshold).toFixed(0) })}
              </div>
            ` : ''}
          </div>

          <!-- Info rows -->
          <div class="info-row tooltip-wrap" style="margin-top: 8px;">
            <ha-icon icon="mdi:solar-power" style="--mdc-icon-size:17px;color:${surplusColor}"></ha-icon>
            <span class="info-label">Status</span>
            <span class="info-value" style="color:${surplusColor}">${isExporting ? 'Einspeisung aktiv' : hasSurplus ? i18n.t('pv_surplus_available') : 'Netzbezug'}</span>
            <div class="t-tip">
              <div class="t-tip-title">${i18n.t('pv_surplus_name')}</div>
              <div class="t-tip-desc">${i18n.t('pv_surplus_desc')}</div>
              ${isExporting ? html`<div class="t-tip-ideal"><ha-icon icon="mdi:export"></ha-icon>Einspeisung ins Netz aktiv</div>` : ''}
            </div>
          </div>

          ${config.show_controls !== false && exportEntity ? html`
            <div class="cover-controls" style="margin-top: 12px;">
              <button class="cover-btn ${isExporting ? 'cvr-active' : ''}"
                      style="--cvr-btn-color: ${isExporting ? '#4CAF50' : accentColor}"
                      @click="${(e: Event) => {
                        e.stopPropagation();
                        this.hass.callService('switch', isExporting ? 'turn_off' : 'turn_on', { entity_id: exportEntityId });
                      }}">
                <ha-icon icon="${isExporting ? 'mdi:export' : 'mdi:import'}" style="--mdc-icon-size:17px"></ha-icon>
                <span>${isExporting ? i18n.t('action_stop') : i18n.t('action_feed_in')}</span>
              </button>
            </div>
          ` : ''}
        </div>
      </ha-card>`;
  }

  /**
   * Render Flow Rate Card - displays water flow rate with animation
   */
  private renderFlowRateCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity || this._mainEntityId(config);
    if (!entityId) return this._renderLoadingSkeleton(config);
    const entity = this.hass.states[entityId];
    if (!entity) return this._renderEntityNotFound(entityId);
    const flowRate = parseFloat(entity.state);
    const unit = entity.attributes?.unit_of_measurement || 'm³/h';
    const name = config.name || entity.attributes.friendly_name || 'Flow Rate';
    const accentColor = this._getAccentColor('flow_rate', config);

    const isFlowing = flowRate > 0;
    const flowColor = isFlowing ? StateColorHelper.getFlowRateColor(flowRate) : undefined;
    const flowTrend = TrendHelper.getEntityTrend(entity);
    const flowDelta = TrendHelper.getTrendDelta(flowTrend) ?? 0;
    const minToday = ((entity.attributes?.min_today as number) || 0);
    const maxToday = ((entity.attributes?.max_today as number) || 0);
    const flowRecommendations: SeverityAlert[] = [];

    if (!isFlowing) {
      flowRecommendations.push({
        severity: 'critical',
        icon: 'mdi:water-off-outline',
        text: i18n.t('flow_none'),
        recommendation: i18n.t('flow_check_path'),
      });
    } else if (flowRate < 10) {
      flowRecommendations.push({
        severity: 'warning',
        icon: 'mdi:trending-down',
        text: i18n.t('flow_low'),
        recommendation: i18n.t('flow_low_hint'),
      });
    } else if (flowRate > 25) {
      flowRecommendations.push({
        severity: 'info',
        icon: 'mdi:trending-up',
        text: i18n.t('flow_high'),
        recommendation: i18n.t('flow_high_hint'),
      });
    }

    return html`
      <ha-card class="${this._getCardClasses(isFlowing, config)}"
               style="--card-accent: ${accentColor}"
               @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${isFlowing ? 'icon-active' : ''}" style="--icon-accent: ${accentColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${isFlowing ? 'flow-active' : ''}"></ha-icon>`
                : flowRateSVG(flowRate, 30, accentColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle">${isFlowing ? 'Flowing' : 'No Flow'}</span>
            </div>
            ${config.show_state ? html`<vpc-status-badge .state="${isFlowing ? 'on' : 'off'}"></vpc-status-badge>` : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">Jetzt</span>
              <span class="insight-value">${flowRate.toFixed(1)} ${unit}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Min/Max</span>
              <span class="insight-value">${minToday.toFixed(1)} / ${maxToday.toFixed(1)}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_trend')}</span>
              <span class="insight-value">${flowTrend.length > 1 ? `${flowDelta >= 0 ? '+' : ''}${flowDelta.toFixed(1)}` : 'n/a'}</span>
            </div>
          </div>

          <div class="info-row tooltip-wrap" style="margin-top: 12px;">
            <ha-icon icon="mdi:water"></ha-icon>
            <span class="info-label">Current Flow</span>
            <span class="info-value" style="color: ${flowColor?.color || 'var(--vpc-text)'}; font-weight: 600;">${flowRate.toFixed(2)} ${unit}</span>
            <div class="t-tip">
              <div class="t-tip-title"><ha-icon icon="mdi:water"></ha-icon>Flow Rate</div>
              <div class="t-tip-desc">Current water flow rate through the system. Normal range: 15-25 m³/h for standard pools.</div>
              <div class="t-tip-ideal"><ha-icon icon="mdi:target"></ha-icon>Ideal: 15-25 m³/h</div>
            </div>
          </div>

          <div style="width: 100%; height: 24px; background: var(--vpc-surface); border-radius: 12px; overflow: hidden; position: relative; margin-top: 12px;">
            <div style="height: 100%; background: linear-gradient(90deg, ${flowColor?.color || accentColor} 0%, ${flowColor?.color || accentColor}dd 100%); width: ${Math.min(100, Math.max(0, (flowRate / 30) * 100))}%; transition: width 0.5s ease; position: relative;">
              ${isFlowing ? html`
                <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: repeating-linear-gradient(90deg, transparent, transparent 10px, rgba(255,255,255,0.3) 10px, rgba(255,255,255,0.3) 20px); animation: shimmer 2s linear infinite;"></div>
              ` : ''}
            </div>
            <span style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: 11px; font-weight: bold; color: var(--vpc-text); z-index: 1;">${Math.round((flowRate / 30) * 100)}%</span>
          </div>
          ${flowTrend.length > 1 ? this._renderSparkline(flowTrend, flowColor?.color || accentColor, i18n.t('flow_trend')) : ''}

          ${config.show_detail_status ? html`
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
              <div style="background: var(--vpc-surface); border-radius: 8px; padding: 8px;">
                <div style="font-size: 11px; color: var(--vpc-text-secondary);">Min Today</div>
                <div style="font-size: 14px; font-weight: 600;">${minToday.toFixed(2)} ${unit}</div>
              </div>
              <div style="background: var(--vpc-surface); border-radius: 8px; padding: 8px;">
                <div style="font-size: 11px; color: var(--vpc-text-secondary);">Max Today</div>
                <div style="font-size: 14px; font-weight: 600;">${maxToday.toFixed(2)} ${unit}</div>
              </div>
            </div>
          ` : ''}

          ${this._renderRecommendationList(flowRecommendations)}
        </div>
      </ha-card>
    `;
  }

  /**
   * Render Inlet Card - displays pool inlet/jet status with animation
   */
  private renderInletCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity || this._buildEntityId('switch', 'inlet');
    const entity = this.hass.states[entityId];
    if (!entity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('inlet_not_found')}</span><span class="error-entity">${entityId}</span></div></div></ha-card>`;
    }

    const state = entity.state;
    const isInflowing = state === 'on' || state === 'active';
    const name = config.name || entity.attributes.friendly_name || i18n.t('inlet_name');
    const accentColor = this._getAccentColor('inlet', config);

    const inflowColor = isInflowing ? accentColor : 'var(--vpc-text-secondary)';

    // Check for flow rate sensor
    const flowSensorId = config.flow_rate_entity || this._buildEntityId('sensor', 'pumpen_durchfluss');
    const flowSensor = this.hass.states[flowSensorId];
    const flow = flowSensor ? parseFloat(flowSensor.state) || 0 : undefined;
    const inletTrend = flowSensor ? TrendHelper.getEntityTrend(flowSensor) : [];
    const inletDelta = TrendHelper.getTrendDelta(inletTrend) ?? 0;
    const inletRecommendations: SeverityAlert[] = [];

    if (isInflowing && (!flow || flow <= 0)) {
      inletRecommendations.push({
        severity: 'critical',
        icon: 'mdi:pipe-disconnected',
        text: i18n.t('inlet_active_no_flow'),
        recommendation: i18n.t('inlet_check_valve'),
      });
    } else if (!isInflowing && flow && flow > 0.3) {
      inletRecommendations.push({
        severity: 'warning',
        icon: 'mdi:water-sync',
        text: i18n.t('flow_residual'),
        recommendation: i18n.t('flow_residual_hint'),
      });
    } else if (isInflowing) {
      inletRecommendations.push({
        severity: 'info',
        icon: 'mdi:check-circle-outline',
        text: i18n.t('inlet_stable'),
        recommendation: i18n.t('flow_mixing_hint'),
      });
    }

    return html`
      <ha-card class="${this._getCardClasses(isInflowing, config)}"
               style="--card-accent: ${inflowColor}"
               @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${isInflowing ? 'icon-active' : ''}" style="--icon-accent: ${inflowColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${isInflowing ? 'pump-running' : ''}"></ha-icon>`
                : inletSVG(isInflowing, inflowColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="color:${inflowColor}">
                ${isInflowing ? 'Aktiv' : 'Inaktiv'}
              </span>
            </div>
            ${config.show_state !== false ? html`
              <div style="text-align: right;">
                ${flow !== undefined ? html`<span style="font-size: 18px; font-weight: bold; color: ${inflowColor};">${flow.toFixed(1)} m³/h</span>` : ''}
              </div>
            ` : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">Status</span>
              <span class="insight-value">${isInflowing ? 'On' : 'Off'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Flow</span>
              <span class="insight-value">${flow !== undefined ? `${flow.toFixed(1)} m³/h` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_trend')}</span>
              <span class="insight-value">${inletTrend.length > 1 ? `${inletDelta >= 0 ? '+' : ''}${inletDelta.toFixed(1)}` : 'n/a'}</span>
            </div>
          </div>

          <!-- Info rows -->
          <div class="info-row tooltip-wrap" style="margin-top: 8px;">
            <ha-icon icon="mdi:arrow-right-bold" style="--mdc-icon-size:17px;color:${inflowColor}"></ha-icon>
            <span class="info-label">Status</span>
            <span class="info-value" style="color:${inflowColor}">${isInflowing ? i18n.t('inlet_flowing') : 'Ausgeschaltet'}</span>
            <div class="t-tip">
              <div class="t-tip-title">${i18n.t('inlet_name')}</div>
              <div class="t-tip-desc">${i18n.t('inlet_desc_short')}</div>
              ${isInflowing ? html`<div class="t-tip-ideal"><ha-icon icon="mdi:check-circle"></ha-icon>Wasserzirkulation aktiv</div>` : ''}
            </div>
          </div>

          ${flow !== undefined ? html`
            <div class="info-row tooltip-wrap" style="margin-top: 8px; flex-direction: column; align-items: stretch;">
              <div style="display:flex;align-items:center;gap:10px;">
                <ha-icon icon="mdi:speedometer" style="--mdc-icon-size:17px"></ha-icon>
                <span class="info-label">${i18n.t('device_flow_rate')}</span>
                <span class="info-value">${flow.toFixed(1)} m³/h</span>
              </div>
              ${inletTrend.length > 1 ? this._renderSparkline(inletTrend, inflowColor, i18n.t('inlet_trend')) : ''}
              <div class="t-tip">
                <div class="t-tip-title">${i18n.t('inlet_flow_title')}</div>
                <div class="t-tip-desc">${i18n.t('inlet_flow_desc')}</div>
              </div>
            </div>
          ` : ''}
          ${this._renderRecommendationList(inletRecommendations)}

          ${config.show_controls !== false ? html`
            <div class="cover-controls" style="margin-top: 12px;">
              <button class="cover-btn ${isInflowing ? 'cvr-active' : ''}"
                      style="--cvr-btn-color: ${isInflowing ? inflowColor : accentColor}"
                      @click="${(e: Event) => {
                        e.stopPropagation();
                        this.hass.callService('switch', isInflowing ? 'turn_off' : 'turn_on', { entity_id: entityId });
                      }}">
                <ha-icon icon="${isInflowing ? 'mdi:stop' : 'mdi:play'}" style="--mdc-icon-size:17px"></ha-icon>
                <span>${isInflowing ? i18n.t('action_stop') : i18n.t('action_start')}</span>
              </button>
            </div>
          ` : ''}
        </div>
      </ha-card>`;
  }

  /**
   * Render Counter Current Card - displays counter current system with animation
   */
  private renderCounterCurrentCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const entityId = config.entity || this._buildEntityId('switch', 'counter_current');
    const entity = this.hass.states[entityId];
    if (!entity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('counter_current_not_found')}</span><span class="error-entity">${entityId}</span></div></div></ha-card>`;
    }

    const state = entity.state;
    const isActive = state === 'on' || state === 'active';
    const name = config.name || entity.attributes.friendly_name || 'Gegenstromanlage';
    const accentColor = this._getAccentColor('counter_current', config);

    const activeColor = isActive ? accentColor : 'var(--vpc-text-secondary)';

    // Check for speed/power level
    const speedLevel = entity.attributes?.speed_level as number | undefined || entity.attributes?.power_level as number | undefined;
    const speedPercent = speedLevel !== undefined ? (speedLevel / 10) * 100 : undefined;
    const performanceLabel = speedLevel === undefined ? i18n.t('state_manual') : speedLevel <= 3 ? 'Soft' : speedLevel <= 7 ? 'Sport' : 'Power';
    const currentRecommendations: SeverityAlert[] = [];

    if (isActive && speedLevel !== undefined && speedLevel <= 3) {
      currentRecommendations.push({ severity: 'info', icon: 'mdi:swim', text: i18n.t('counter_current_gentle'), recommendation: i18n.t('counter_current_gentle_hint') });
    }
    if (isActive && speedLevel !== undefined && speedLevel >= 8) {
      currentRecommendations.push({ severity: 'warning', icon: 'mdi:lightning-bolt-outline', text: i18n.t('counter_current_high'), recommendation: i18n.t('counter_current_high_hint') });
    }
    if (!isActive) {
      currentRecommendations.push({ severity: 'info', icon: 'mdi:power-standby', text: i18n.t('counter_current_ready'), recommendation: i18n.t('counter_current_ready_hint') });
    }

    return html`
      <ha-card class="${this._getCardClasses(isActive, config)}"
               style="--card-accent: ${activeColor}"
               @click="${() => this._showMoreInfo(entityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${isActive ? 'icon-active' : ''}" style="--icon-accent: ${activeColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${isActive ? 'pump-running' : ''}"></ha-icon>`
                : counterCurrentSVG(isActive, activeColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="color:${activeColor}">
                ${isActive ? 'Aktiv' : 'Inaktiv'}
              </span>
            </div>
            ${config.show_state !== false && speedPercent !== undefined ? html`
              <div style="text-align: right;">
                <span style="font-size: 18px; font-weight: bold; color: ${activeColor};">${i18n.t('level_step', { value: speedLevel ?? 0 })}</span>
              </div>
            ` : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_power')}</span>
              <span class="insight-value">${speedLevel !== undefined ? i18n.t('level_step', { value: speedLevel }) : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Profil</span>
              <span class="insight-value">${performanceLabel}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Status</span>
              <span class="insight-value">${isActive ? 'Training' : 'Standby'}</span>
            </div>
          </div>

          ${speedPercent !== undefined ? html`
            <!-- Power level visualization -->
            <div style="margin: 12px 0; padding: 12px; background: var(--vpc-surface); border-radius: 12px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <span style="font-size: 12px; font-weight: 600; color: var(--vpc-text);">Leistungsstufe</span>
                <span style="font-size: 12px; color: var(--vpc-text-secondary);">${i18n.t('level_step_of', { value: speedLevel ?? 0 })}</span>
              </div>
              <div style="width: 100%; height: 24px; background: var(--vpc-bg); border-radius: 12px; overflow: hidden; position: relative;">
                <div style="height: 100%; background: linear-gradient(90deg, var(--vpc-text-secondary) 0%, ${activeColor} 100%); width: ${speedPercent}%; transition: width 0.5s ease;"></div>
              </div>
            </div>
          ` : ''}

          <!-- Info rows -->
          <div class="info-row tooltip-wrap" style="margin-top: 8px;">
            <ha-icon icon="mdi:swap-horizontal" style="--mdc-icon-size:17px;color:${activeColor}"></ha-icon>
            <span class="info-label">Status</span>
            <span class="info-value" style="color:${activeColor}">${isActive ? 'Gegenstrom aktiv' : 'Ausgeschaltet'}</span>
            <div class="t-tip">
              <div class="t-tip-title">Gegenstromanlage</div>
              <div class="t-tip-desc">${i18n.t('counter_current_desc')}</div>
              ${isActive ? html`<div class="t-tip-ideal"><ha-icon icon="mdi:swim"></ha-icon>Perfekt zum Training</div>` : ''}
            </div>
          </div>

          ${speedLevel !== undefined ? html`
            <div class="info-row tooltip-wrap" style="margin-top: 8px;">
              <ha-icon icon="mdi:speedometer" style="--mdc-icon-size:17px"></ha-icon>
              <span class="info-label">${i18n.t('label_power')}</span>
              <span class="info-value">${i18n.t('level_step_of', { value: speedLevel ?? 0 })}</span>
              <div class="t-tip">
                <div class="t-tip-title">Leistungsstufe</div>
                <div class="t-tip-desc">${i18n.t('counter_current_level_desc')}</div>
              </div>
            </div>
          ` : ''}

          ${config.show_controls !== false ? html`
            <div class="cover-controls" style="margin-top: 12px;">
              <button class="cover-btn ${isActive ? 'cvr-active' : ''}"
                      style="--cvr-btn-color: ${isActive ? activeColor : accentColor}"
                      @click="${(e: Event) => {
                        e.stopPropagation();
                        this.hass.callService('switch', isActive ? 'turn_off' : 'turn_on', { entity_id: entityId });
                      }}">
                <ha-icon icon="${isActive ? 'mdi:stop' : 'mdi:play'}" style="--mdc-icon-size:17px"></ha-icon>
                <span>${isActive ? i18n.t('action_stop') : i18n.t('action_start')}</span>
              </button>
            </div>
          ` : ''}
          ${this._renderRecommendationList(currentRecommendations)}
        </div>
      </ha-card>`;
  }

  /**
   * Render Chlorine Canister Card - displays chlorine canister with fill level
   */
  private renderChlorineCanisterCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    return this._renderCanisterCard(
      config,
      'chlorine_canister',
      'chlorine',
      i18n.t('dosing_type_chlorine'),
      i18n.t('canister_chlorine'),
      'mdi:flask',
      chlorineCanisterSVG
    );
  }

  /**
   * Render pH Plus Canister Card - displays pH plus canister with fill level
   */
  private renderPhPlusCanisterCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    return this._renderCanisterCard(
      config,
      'ph_plus_canister',
      'ph_plus',
      'pH Plus',
      i18n.t('canister_ph_plus'),
      'mdi:flask-plus',
      phPlusCanisterSVG
    );
  }

  /**
   * Render pH Minus Canister Card - displays pH minus canister with fill level
   */
  private renderPhMinusCanisterCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    return this._renderCanisterCard(
      config,
      'ph_minus_canister',
      'ph_minus',
      'pH Minus',
      i18n.t('canister_ph_minus'),
      'mdi:flask-minus',
      phMinusCanisterSVG
    );
  }

  /**
   * Render Flocculant Canister Card - displays flocculant canister with fill level
   */
  private renderFlocculantCanisterCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    return this._renderCanisterCard(
      config,
      'flocculant_canister',
      'flocculant',
      i18n.t('dosing_type_flocculant'),
      i18n.t('canister_flocculant'),
      'mdi:water-opacity',
      flocculantCanisterSVG
    );
  }

  /**
   * Generic canister card renderer
   */
  private _renderCanisterCard(
    config: VioletPoolCardConfig,
    cardType: string,
    entitySuffix: string,
    shortLabel: string,
    defaultName: string,
    defaultIcon: string,
    svgFunction: (fillLevel: number, maxLevel: number, color: string) => TemplateResult
  ): TemplateResult {
    const sensorEntityId = config.level_entity || config.entity || this._getEntityId(
      (entitySuffix === 'chlorine' ? 'chlorine_level_entity' :
       entitySuffix === 'ph_plus' ? 'ph_plus_level_entity' :
       entitySuffix === 'ph_minus' ? 'ph_minus_level_entity' : 'flocculant_level_entity') as keyof VioletPoolCardConfig,
      'sensor',
      `${entitySuffix}_level`
    );
    const sensorEntity = this.hass.states[sensorEntityId];

    if (!sensorEntity) {
      return html`<ha-card><div class="error-state"><div class="error-icon"><ha-icon icon="mdi:alert-circle-outline"></ha-icon></div><div class="error-info"><span class="error-title">${i18n.t('sensor_not_found', { name: defaultName })}</span><span class="error-entity">${sensorEntityId}</span></div></div></ha-card>`;
    }

    const currentLevel = parseFloat(sensorEntity.state) || 0;
    const maxLevel = config.max_level || 5000;
    const name = config.name || sensorEntity.attributes.friendly_name || defaultName;
    const accentColor = this._getAccentColor(cardType, config);
    const fillPercent = Math.min((currentLevel / maxLevel) * 100, 100);
    const isLow = fillPercent < 20;
    const isEmpty = fillPercent < 5;
    const statusColor = isEmpty ? 'var(--vpc-danger, #FF3B30)' : isLow ? 'var(--vpc-warning, #FF9F0A)' : accentColor;
    const statusText = isEmpty ? i18n.t('level_empty') : isLow ? i18n.t('level_low_short') : 'OK';
    const canisterTrend = TrendHelper.getEntityTrend(sensorEntity);
    const canisterDelta = TrendHelper.getTrendDelta(canisterTrend) ?? 0;
    const usagePerDay = Number(sensorEntity.attributes?.daily_usage_ml || 0);
    const estimatedDays = usagePerDay > 0 ? currentLevel / usagePerDay : undefined;
    const canisterRecommendations: SeverityAlert[] = [];

    if (isEmpty) {
      canisterRecommendations.push({ severity: 'critical', icon: 'mdi:cup-off', text: `${shortLabel} fast leer`, recommendation: i18n.t('canister_swap_now') });
    } else if (isLow) {
      canisterRecommendations.push({ severity: 'warning', icon: 'mdi:cup-water', text: `${shortLabel} knapp`, recommendation: estimatedDays !== undefined ? `Voraussichtliche Reserve: ${estimatedDays.toFixed(1)} Tage.` : 'Ersatzkanister bereitlegen.' });
    }
    if (canisterDelta < -50) {
      canisterRecommendations.push({ severity: 'info', icon: 'mdi:trending-down', text: i18n.t('canister_usage_visible'), recommendation: i18n.t('canister_usage_hint') });
    }

    return html`
      <ha-card class="${this._getCardClasses(!isEmpty, config)}"
               style="--card-accent: ${statusColor}"
               @click="${() => this._showMoreInfo(sensorEntityId)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon ${isLow ? 'icon-active' : ''}" style="--icon-accent: ${statusColor}">
              ${config.icon
                ? html`<ha-icon icon="${config.icon}" class="${isLow ? 'pump-running' : ''}"></ha-icon>`
                : svgFunction(currentLevel, maxLevel, statusColor)}
            </div>
            <div class="header-info">
              <span class="name">${name}</span>
              <span class="header-subtitle" style="color:${statusColor}">
                ${statusText}
              </span>
            </div>
            ${config.show_state !== false ? html`
              <div style="text-align: right;">
                <span style="font-size: 18px; font-weight: bold; color: ${statusColor};">${currentLevel.toFixed(0)} ml</span>
              </div>
            ` : ''}
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">${i18n.t('fill_label')}</span>
              <span class="insight-value">${fillPercent.toFixed(0)}%</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_trend')}</span>
              <span class="insight-value">${canisterTrend.length > 1 ? `${canisterDelta >= 0 ? '+' : ''}${canisterDelta.toFixed(0)} ml` : 'n/a'}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Reserve</span>
              <span class="insight-value">${estimatedDays !== undefined ? `${estimatedDays.toFixed(1)} d` : 'n/a'}</span>
            </div>
          </div>

          <div style="margin: 2px 0 0; padding: 12px; background: var(--vpc-surface); border-radius: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--vpc-text);">${i18n.t('level_name')}</span>
              <span style="font-size: 12px; color: var(--vpc-text-secondary);">Max: ${maxLevel} ml</span>
            </div>
            <div style="width: 100%; height: 24px; background: var(--vpc-bg); border-radius: 12px; overflow: hidden; position: relative;">
              <div style="height: 100%; background: linear-gradient(90deg, ${statusColor} 0%, ${isEmpty ? '#FF3B30' : isLow ? '#FF9F0A' : accentColor} 100%); width: ${fillPercent}%; transition: width 0.5s ease;"></div>
            </div>
            <div style="margin-top: 6px; font-size: 11px; color: ${statusColor}; font-weight: 600;">
              <ha-icon icon="mdi:cup" style="--mdc-icon-size:12px"></ha-icon>
              ${i18n.t('canister_filled', { percent: fillPercent.toFixed(0) })}
            </div>
            ${canisterTrend.length > 1 ? this._renderSparkline(canisterTrend, statusColor, `${shortLabel} Trend`) : ''}
          </div>

          <div class="info-row tooltip-wrap" style="margin-top: 8px;">
            <ha-icon icon="${defaultIcon}" style="--mdc-icon-size:17px;color:${statusColor}"></ha-icon>
            <span class="info-label">Status</span>
            <span class="info-value" style="color:${statusColor}">${isEmpty ? i18n.t('canister_empty_hint') : isLow ? i18n.t('level_low') : i18n.t('level_sufficient')}</span>
            <div class="t-tip">
              <div class="t-tip-title"><ha-icon icon="${defaultIcon}"></ha-icon>${i18n.t('canister_of', { label: shortLabel })}</div>
              <div class="t-tip-desc">${i18n.t('canister_level_desc', { label: shortLabel })}</div>
              ${isEmpty ? html`<div class="t-tip-warn"><ha-icon icon="mdi:alert"></ha-icon>${i18n.t('canister_is_empty')}</div>` : isLow ? html`<div class="t-tip-warn"><ha-icon icon="mdi:alert"></ha-icon>${i18n.t('canister_refill_soon')}</div>` : html`<div class="t-tip-ideal"><ha-icon icon="mdi:check-circle"></ha-icon>${i18n.t('level_in_range')}</div>`}
            </div>
          </div>

          ${isLow ? html`
            <div style="margin-top: 12px; padding: 10px; background: color-mix(in srgb, ${statusColor} 10%, transparent); border: 1px solid color-mix(in srgb, ${statusColor} 20%, transparent); border-radius: 8px; font-size: 12px; color: ${statusColor};">
              <ha-icon icon="mdi:information" style="--mdc-icon-size:14px;vertical-align:middle;margin-right:4px;"></ha-icon>
              <span style="vertical-align:middle;">${i18n.t('canister_remaining', { amount: currentLevel.toFixed(0) })}</span>
            </div>
          ` : ''}
          ${this._renderRecommendationList(canisterRecommendations, `${shortLabel}-Hinweise`)}
        </div>
      </ha-card>`;
  }



  static get styles(): CSSResultGroup {
    return css`:host{--vpc-font:-apple-system, 'SF Pro Display', 'SF Pro Text', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;--vpc-spacing:18px;--vpc-radius:20px;--vpc-inner-radius:12px;--vpc-bg:var(--ha-card-background, var(--card-background-color, #ffffff));--vpc-surface:rgba(120,120,128,0.06);--vpc-border:none;--vpc-shadow:0 2px 20px rgba(0,0,0,0.07), 0 1px 3px rgba(0,0,0,0.04);--vpc-backdrop:none;--vpc-primary:var(--primary-color, #007AFF);--vpc-success:#34C759;--vpc-warning:#FF9F0A;--vpc-danger:#FF3B30;--vpc-purple:#AF52DE;--vpc-teal:#5AC8FA;--vpc-orange:#FF9500;--vpc-indigo:#5856D6;--vpc-text:var(--primary-text-color, #1C1C1E);--vpc-text-secondary:var(--secondary-text-color, #6D6D72);--vpc-text-tertiary:rgba(60,60,67,0.45);--vpc-icon-size:22px;--vpc-transition:all 0.28s cubic-bezier(0.34, 1.4, 0.64, 1);--vpc-transition-fast:all 0.18s ease;--card-accent:var(--primary-color, #007AFF);--icon-accent:var(--card-accent);--vpc-focus-ring:0 0 0 2px color-mix(in srgb, var(--vpc-primary, #007AFF) 55%, transparent);display:block;font-family:var(--vpc-font);}ha-card.theme-classic{--vpc-bg:#ffffff;--vpc-shadow:0 2px 20px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.04);--vpc-radius:22px;--vpc-inner-radius:13px;--vpc-surface:rgba(120,120,128,0.06);--vpc-primary:#007AFF;}ha-card.theme-midnight{--vpc-bg:#1C1C1E;--vpc-surface:rgba(255,255,255,0.06);--vpc-border:1px solid rgba(255,255,255,0.08);--vpc-shadow:0 4px 30px rgba(0,0,0,0.4);--vpc-radius:22px;--vpc-text:#FFFFFF;--vpc-text-secondary:#8E8E93;--vpc-text-tertiary:rgba(255,255,255,0.25);--vpc-primary:#0A84FF;--vpc-success:#30D158;--vpc-warning:#FFD60A;--vpc-danger:#FF453A;}ha-card.theme-elegance, ha-card.theme-frost{--vpc-bg:rgba(255,255,255,0.72);--vpc-backdrop:blur(24px) saturate(180%);--vpc-radius:26px;--vpc-border:1px solid rgba(255,255,255,0.4);--vpc-shadow:0 8px 40px rgba(31,38,135,0.12), 0 2px 8px rgba(0,0,0,0.06);}ha-card.theme-vibrant{--vpc-radius:18px;--vpc-spacing:20px;--vpc-shadow:0 1px 3px rgba(0,0,0,0.05), 0 0 0 1px rgba(0,0,0,0.04);}ha-card.theme-pure{--vpc-radius:14px;--vpc-shadow:none;--vpc-border:1px solid rgba(0,0,0,0.07);--vpc-surface:transparent;}ha-card.theme-glow{--vpc-bg:#0D0D14;--vpc-border:1px solid rgba(0,212,255,0.2);--vpc-shadow:0 0 30px rgba(0,212,255,0.07);--vpc-radius:14px;--vpc-primary:#00D4FF;--vpc-text:#E8E8F0;--vpc-text-secondary:#6E6E80;--vpc-surface:rgba(0,212,255,0.04);--vpc-success:#00E676;--vpc-warning:#FFEA00;--vpc-danger:#FF1744;}ha-card.theme-metallic{--vpc-bg:linear-gradient(145deg, rgba(255,255,255,0.96) 0%, rgba(248,248,255,0.96) 100%);--vpc-radius:24px;--vpc-shadow:0 12px 50px -8px rgba(80,80,160,0.15), 0 0 0 1px rgba(255,255,255,0.9);--vpc-border:1px solid rgba(255,255,255,0.7);}ha-card.theme-ocean{--vpc-bg:#0077BE;--vpc-primary:#00A8E8;--vpc-surface:rgba(0,168,232,0.12);--vpc-text:#FFFFFF;--vpc-text-secondary:rgba(255,255,255,0.75);--vpc-shadow:0 6px 28px rgba(0,119,190,0.3);--vpc-radius:20px;}ha-card.theme-sunset{--vpc-bg:linear-gradient(135deg, #FF6B35 0%, #F7931E 100%);--vpc-primary:#FFF8DC;--vpc-surface:rgba(255,248,220,0.18);--vpc-text:#FFFFFF;--vpc-text-secondary:rgba(255,255,255,0.8);--vpc-shadow:0 8px 32px rgba(255,107,53,0.35);--vpc-radius:22px;}ha-card.theme-forest{--vpc-bg:#228B22;--vpc-primary:#90EE90;--vpc-surface:rgba(144,238,144,0.15);--vpc-text:#FFFFFF;--vpc-text-secondary:rgba(255,255,255,0.75);--vpc-shadow:0 6px 28px rgba(34,139,34,0.35);--vpc-radius:20px;}ha-card.theme-aurora{--vpc-bg:linear-gradient(135deg, #00C9FF 0%, #92FE9D 50%, #5EE7DF 100%);--vpc-primary:#FFFFFF;--vpc-surface:rgba(255,255,255,0.16);--vpc-text:#FFFFFF;--vpc-text-secondary:rgba(255,255,255,0.8);--vpc-shadow:0 10px 40px rgba(0,201,255,0.25);--vpc-radius:24px;}ha-card.theme-lagoon{--vpc-bg:linear-gradient(160deg, #0d1b2a 0%, #102a43 55%, #0a1520 100%);--vpc-surface:rgba(255,255,255,0.06);--vpc-primary:#9b6dff;--vpc-text:#e6f1ff;--vpc-text-secondary:#8fa3bd;--vpc-text-tertiary:#5a6f87;--vpc-success:#3dd68c;--vpc-warning:#ffb454;--vpc-danger:#ff5470;--vpc-border:1px solid rgba(255,255,255,0.08);--vpc-shadow:0 8px 32px rgba(0,0,0,0.45);--vpc-backdrop:blur(12px) saturate(140%);--vpc-radius:22px;--vpc-inner-radius:16px;--card-accent:#9b6dff;--icon-accent:#9b6dff;}ha-card.theme-lagoon .header-icon{background:color-mix(in srgb, var(--vpc-primary) 16%, transparent);}ha-card.theme-lagoon .header-icon.icon-active{box-shadow:0 0 0 4px color-mix(in srgb, var(--vpc-primary) 14%, transparent);}ha-card.theme-lagoon .speed-segment.seg-active{background:color-mix(in srgb, var(--seg-color) 18%, transparent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--seg-color) 50%, transparent);}ha-card.theme-lagoon:hover{box-shadow:0 12px 40px rgba(0,0,0,0.55);}@media (prefers-color-scheme:dark){ha-card.theme-classic{--vpc-bg:#1C1C1E;--vpc-surface:rgba(255,255,255,0.06);--vpc-border:1px solid rgba(255,255,255,0.08);--vpc-text:#FFFFFF;--vpc-text-secondary:#8E8E93;--vpc-primary:#0A84FF;--vpc-success:#30D158;--vpc-warning:#FFD60A;--vpc-danger:#FF453A;}ha-card.theme-elegance, ha-card.theme-frost{--vpc-bg:rgba(18,18,30,0.80);--vpc-border:1px solid rgba(255,255,255,0.09);--vpc-shadow:0 8px 40px rgba(0,0,0,0.45);}ha-card.theme-metallic{--vpc-bg:linear-gradient(145deg, rgba(28,28,38,0.97) 0%, rgba(20,20,32,0.97) 100%);--vpc-border:1px solid rgba(255,255,255,0.07);}ha-card.theme-pure{--vpc-border:1px solid rgba(255,255,255,0.07);}ha-card.theme-vibrant{--vpc-shadow:0 1px 3px rgba(0,0,0,0.2), 0 0 0 1px rgba(255,255,255,0.04);}ha-card.theme-ocean{--vpc-bg:#005A8F;--vpc-primary:#6DD5FA;--vpc-surface:rgba(109,213,250,0.10);--vpc-shadow:0 8px 32px rgba(0,90,143,0.5);}ha-card.theme-sunset{--vpc-bg:linear-gradient(135deg, #D4502D 0%, #C7761A 100%);--vpc-primary:#FFE4B5;--vpc-surface:rgba(255,228,181,0.12);--vpc-shadow:0 8px 32px rgba(212,80,45,0.5);}ha-card.theme-forest{--vpc-bg:#1A5C1A;--vpc-primary:#98FB98;--vpc-surface:rgba(152,251,152,0.10);--vpc-shadow:0 8px 32px rgba(26,92,26,0.5);}}ha-card{font-family:var(--vpc-font);padding:var(--vpc-spacing);background:var(--vpc-bg);border-radius:var(--vpc-radius);box-shadow:var(--vpc-shadow);border:var(--vpc-border);backdrop-filter:var(--vpc-backdrop);-webkit-backdrop-filter:var(--vpc-backdrop);transition:transform 0.22s cubic-bezier(0.34,1.4,0.64,1), box-shadow 0.22s ease;overflow:visible;position:relative;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;}ha-card:hover{transform:translateY(-2px);box-shadow:0 8px 30px rgba(0,0,0,0.11), 0 2px 6px rgba(0,0,0,0.05);}ha-card:active{transform:scale(0.985);box-shadow:0 2px 8px rgba(0,0,0,0.07);transition:transform 0.1s ease, box-shadow 0.1s ease;}ha-card.theme-midnight:hover{box-shadow:0 8px 30px rgba(0,0,0,0.5);}ha-card.theme-glow:hover{box-shadow:0 0 40px rgba(0,212,255,0.12), 0 4px 20px rgba(0,0,0,0.3);}ha-card.theme-glow.is-active{box-shadow:0 0 50px rgba(0,212,255,0.2), inset 0 0 20px rgba(0,212,255,0.04);border-color:rgba(0,212,255,0.35);}.accent-bar{position:absolute;top:0;left:0;right:0;height:3px;background:var(--card-accent);opacity:0.65;transition:opacity 0.3s ease, height 0.3s ease;}ha-card.is-active .accent-bar{height:4px;opacity:1;}ha-card.theme-glow .accent-bar{background:linear-gradient(90deg, #00D4FF, #7C4DFF, #00D4FF);box-shadow:0 0 12px rgba(0,212,255,0.5);height:2px;animation:neon-flow 3s linear infinite;}ha-card.theme-pure .accent-bar{height:2px;opacity:0.45;}@keyframes neon-flow{0%{background-position:0% 50%;}100%{background-position:200% 50%;}}.card-content{display:flex;flex-direction:column;gap:14px;}.card-content.compact{flex-direction:row;align-items:center;gap:14px;}.header{display:flex;align-items:center;gap:14px;}.header-icon{width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, var(--icon-accent, var(--vpc-primary)) 12%, transparent);transition:background 0.25s ease, box-shadow 0.25s ease;flex-shrink:0;}.header-icon.icon-active{background:color-mix(in srgb, var(--icon-accent, var(--vpc-primary)) 18%, transparent);box-shadow:0 0 0 5px color-mix(in srgb, var(--icon-accent, var(--vpc-primary)) 8%, transparent);}ha-card.theme-glow .header-icon{background:rgba(0,212,255,0.08);border:1px solid rgba(0,212,255,0.18);}ha-card.theme-glow .header-icon.icon-active{box-shadow:0 0 16px rgba(0,212,255,0.25);}.header-icon ha-icon{--mdc-icon-size:24px;color:var(--icon-accent, var(--vpc-primary));}.header-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}.name{font-family:var(--vpc-font);font-size:16px;font-weight:600;letter-spacing:-0.3px;color:var(--vpc-text);line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.header-subtitle{font-family:var(--vpc-font);font-size:13px;font-weight:400;color:var(--vpc-text-secondary);line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}ha-icon{--mdc-icon-size:var(--vpc-icon-size);color:var(--vpc-primary);transition:color 0.2s ease;}@keyframes rotate{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}@keyframes pulse-glow{0%, 100%{opacity:1;transform:scale(1);}50%{opacity:0.65;transform:scale(0.95);}}@keyframes breathe{0%, 100%{transform:scale(1);opacity:1;}50%{transform:scale(1.08);opacity:0.85;}}@keyframes spin-slow{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}.pump-running{animation:rotate 1.8s linear infinite;}.heater-active{animation:breathe 2.5s ease-in-out infinite;color:var(--vpc-danger, #FF3B30);}.solar-active{animation:breathe 3s ease-in-out infinite;color:var(--vpc-warning, #FF9F0A);}.dosing-active{animation:pulse-glow 2s ease-in-out infinite;color:var(--vpc-success, #34C759);}.speed-segments-container{display:flex;align-items:center;gap:8px;}.speed-segments{display:flex;flex:1;gap:6px;}.speed-segment{flex:1;display:flex;align-items:center;justify-content:center;gap:4px;padding:9px 6px;border-radius:var(--vpc-inner-radius, 12px);border:none;background:var(--vpc-surface, rgba(120,120,128,0.06));color:var(--vpc-text-secondary);font-family:var(--vpc-font);font-size:12px;font-weight:500;cursor:pointer;transition:all 0.18s ease;-webkit-tap-highlight-color:transparent;letter-spacing:-0.2px;position:relative;overflow:visible;}.speed-segment:hover{background:color-mix(in srgb, var(--seg-color) 10%, transparent);color:var(--seg-color);}.speed-segment.seg-active{background:color-mix(in srgb, var(--seg-color) 15%, transparent);color:var(--seg-color);font-weight:600;box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--seg-color) 40%, transparent);}.speed-segment.seg-past{background:color-mix(in srgb, var(--seg-color) 08%, transparent);color:color-mix(in srgb, var(--seg-color) 70%, var(--vpc-text-secondary));}.speed-off-btn{width:38px;height:38px;border-radius:12px;border:none;background:var(--vpc-surface);color:var(--vpc-text-secondary);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all 0.18s ease;flex-shrink:0;-webkit-tap-highlight-color:transparent;}.speed-off-btn:hover{background:rgba(255,59,48,0.1);color:var(--vpc-danger, #FF3B30);}.speed-off-btn.seg-active{background:rgba(255,59,48,0.12);color:var(--vpc-danger, #FF3B30);box-shadow:inset 0 0 0 1.5px rgba(255,59,48,0.3);}ha-card.theme-glow .speed-segment{border:1px solid rgba(0,212,255,0.1);}ha-card.theme-glow .speed-segment.seg-active{box-shadow:0 0 12px color-mix(in srgb, var(--seg-color) 50%, transparent);}.temp-hero{display:flex;align-items:center;gap:12px;padding:6px 0 4px;}.temp-hero-main{display:flex;align-items:baseline;gap:4px;}.temp-hero-value{font-family:var(--vpc-font);font-size:44px;font-weight:700;line-height:1;letter-spacing:-2px;color:var(--temp-color, var(--vpc-text));}.temp-hero-unit{font-size:22px;font-weight:400;color:var(--temp-color, var(--vpc-text));opacity:0.65;letter-spacing:-0.5px;}.temp-hero-target-pill{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:100px;background:var(--vpc-surface);font-size:13px;font-weight:500;color:var(--vpc-text-secondary);white-space:nowrap;}.temp-range-bar, .chem-range-bar{display:flex;flex-direction:column;gap:5px;}.temp-range-track, .chem-range-track{height:6px;background:var(--vpc-surface);border-radius:100px;position:relative;overflow:visible;}.temp-range-fill, .chem-range-fill{height:100%;border-radius:100px;transition:width 0.5s cubic-bezier(0.34,1.4,0.64,1);}.temp-range-target{position:absolute;top:50%;transform:translate(-50%, -50%);width:3px;height:14px;background:var(--vpc-text-secondary);border-radius:2px;opacity:0.7;}.temp-range-labels, .chem-range-labels{display:flex;justify-content:space-between;font-size:11px;font-weight:400;color:var(--vpc-text-tertiary, rgba(60,60,67,0.45));letter-spacing:0px;}.dosing-value-block{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:var(--vpc-inner-radius, 12px);background:var(--vpc-surface);}ha-card.theme-glow .dosing-value-block{background:rgba(0,212,255,0.04);border:1px solid rgba(0,212,255,0.08);}.dosing-value-row{display:flex;align-items:center;justify-content:space-between;gap:10px;}.dosing-value-main{display:flex;align-items:baseline;gap:6px;}.dosing-label-tag{font-size:12px;font-weight:600;letter-spacing:0.5px;text-transform:uppercase;color:var(--vpc-text-secondary);}.dosing-current-value{font-family:var(--vpc-font);font-size:32px;font-weight:700;line-height:1;letter-spacing:-1px;}.dosing-current-unit{font-size:15px;font-weight:400;opacity:0.65;}.dosing-status-pill{padding:4px 10px;border-radius:100px;font-size:12px;font-weight:600;white-space:nowrap;}.chem-range-target{position:absolute;top:50%;transform:translate(-50%, -50%);display:flex;flex-direction:column;align-items:center;gap:2px;}.chem-target-line{width:2px;height:14px;background:var(--vpc-text);border-radius:2px;opacity:0.5;}.chem-target-label{position:absolute;top:16px;font-size:9px;font-weight:600;color:var(--vpc-text-secondary);white-space:nowrap;transform:translateX(-50%);}.chem-mini-bar{width:100%;height:4px;background:var(--vpc-surface, rgba(120,120,128,0.1));border-radius:100px;overflow:hidden;position:relative;margin-top:4px;}.chem-mini-fill{height:100%;border-radius:100px;transition:width 0.5s cubic-bezier(0.34,1.4,0.64,1);}.chem-mini-ideal{position:absolute;top:0;height:100%;background:rgba(52,199,89,0.18);border-radius:2px;}.solar-temp-comparison{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;background:var(--vpc-surface);border-radius:var(--vpc-inner-radius, 12px);}ha-card.theme-glow .solar-temp-comparison{background:rgba(0,212,255,0.04);border:1px solid rgba(0,212,255,0.08);}.solar-temp-tile{display:flex;flex-direction:column;align-items:center;gap:4px;flex:1;}.solar-temp-tile ha-icon{--mdc-icon-size:18px;color:var(--vpc-text-secondary);}.solar-temp-tile-val{font-size:20px;font-weight:700;letter-spacing:-0.5px;color:var(--vpc-text);line-height:1;}.solar-temp-tile-label{font-size:11px;font-weight:500;color:var(--vpc-text-secondary);text-transform:uppercase;letter-spacing:0.3px;}.solar-delta-badge{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 12px;border-radius:100px;font-size:12px;font-weight:700;}.delta-great{background:rgba(52,199,89,0.12);color:var(--vpc-success, #34C759);}.delta-ok{background:rgba(255,159,10,0.12);color:var(--vpc-warning, #FF9F0A);}.delta-low{background:rgba(255,59,48,0.10);color:var(--vpc-danger, #FF3B30);}.delta-hint-text{font-size:12px;font-weight:400;color:var(--vpc-text-secondary);padding:2px 0;}.chemistry-grid{display:grid;grid-template-columns:repeat(3, 1fr);gap:8px;}.chemistry-card{display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 8px 12px;border-radius:var(--vpc-inner-radius, 12px);background:var(--vpc-surface);cursor:pointer;transition:transform 0.18s ease, background 0.18s ease;position:relative;overflow:visible;}.chemistry-card::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;background:var(--chem-color, var(--vpc-primary));opacity:0.6;border-radius:100px;}.chemistry-card:hover{transform:scale(1.02);background:color-mix(in srgb, var(--chem-color) 8%, var(--vpc-surface));}ha-card.theme-glow .chemistry-card{background:rgba(0,212,255,0.04);border:1px solid rgba(0,212,255,0.08);}.chem-icon-wrap{width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, var(--chem-color, var(--vpc-primary)) 12%, transparent);margin-bottom:4px;}.chem-icon-wrap ha-icon{--mdc-icon-size:16px;color:var(--chem-color, var(--vpc-primary));}.chemistry-val{font-family:var(--vpc-font);font-size:18px;font-weight:700;letter-spacing:-0.5px;color:var(--chem-color, var(--vpc-text));line-height:1;}.chemistry-unit{font-size:11px;font-weight:500;color:var(--vpc-text-secondary);letter-spacing:0.2px;}.chemistry-label{font-size:10px;font-weight:500;color:var(--vpc-text-secondary);text-transform:uppercase;letter-spacing:0.4px;}.overview-warning-badge{width:22px;height:22px;border-radius:50%;background:var(--vpc-danger, #FF3B30);color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;}.overview-active-dot{width:10px;height:10px;border-radius:50%;background:var(--vpc-success, #34C759);box-shadow:0 0 8px rgba(52,199,89,0.5);flex-shrink:0;animation:pulse-glow 2s ease-in-out infinite;}.overview-section{display:flex;flex-direction:column;gap:6px;}.section-title{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--vpc-text-secondary);text-transform:uppercase;letter-spacing:0.6px;padding:0 2px;}.section-count{margin-left:auto;font-size:11px;font-weight:500;color:var(--vpc-text-tertiary);}.warning-title ha-icon{color:var(--vpc-warning, #FF9F0A);}.warning-title{color:var(--vpc-warning, #FF9F0A);}.temp-hero{display:flex;align-items:baseline;gap:4px;padding:8px 0;}.temp-hero-value{font-size:42px;font-weight:800;line-height:1;color:var(--temp-color, var(--vpc-text));letter-spacing:-1px;}.temp-hero-unit{font-size:22px;font-weight:500;color:var(--temp-color, var(--vpc-text));opacity:0.7;}.temp-hero-target{font-size:16px;font-weight:500;color:var(--vpc-text-secondary);margin-left:12px;}.info-row{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:var(--vpc-inner-radius, 12px);background:var(--vpc-surface);font-size:14px;color:var(--vpc-text);font-family:var(--vpc-font);}ha-card.theme-glow .info-row{background:rgba(0,212,255,0.04);border:1px solid rgba(0,212,255,0.08);}.info-row ha-icon{--mdc-icon-size:17px;color:var(--vpc-text-secondary);flex-shrink:0;}.info-label{flex:1;font-weight:400;color:var(--vpc-text-secondary);}.info-value{font-weight:600;color:var(--vpc-text);letter-spacing:-0.2px;}.info-badge{padding:3px 9px;border-radius:100px;font-size:11px;font-weight:600;}.info-badge.warning{background:color-mix(in srgb, var(--vpc-warning, #FF9F0A) 12%, transparent);color:var(--vpc-warning, #FF9F0A);}.info-row-warning{background:color-mix(in srgb, var(--vpc-warning, #FF9F0A) 06%, transparent);border:1px solid color-mix(in srgb, var(--vpc-warning, #FF9F0A) 18%, transparent);}.solar-temps{display:flex;flex-direction:column;gap:8px;}.chemistry-grid{display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;}.chemistry-card{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 8px;border-radius:14px;background:rgba(var(--rgb-primary-text-color, 0,0,0), 0.03);cursor:pointer;transition:var(--vpc-transition);border:1px solid transparent;}.chemistry-card:hover{background:rgba(var(--rgb-primary-text-color, 0,0,0), 0.06);transform:translateY(-1px);}ha-card.theme-glow .chemistry-card{background:rgba(0, 255, 255, 0.04);border:1px solid rgba(0, 255, 255, 0.08);}.chemistry-card ha-icon{--mdc-icon-size:20px;color:var(--chem-color, var(--vpc-primary));}.chemistry-val{font-size:16px;font-weight:700;color:var(--chem-color, var(--vpc-text));line-height:1;}.chemistry-label{font-size:11px;font-weight:500;color:var(--vpc-text-secondary);text-transform:uppercase;letter-spacing:0.3px;}.overview-section{display:flex;flex-direction:column;gap:8px;}.section-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--vpc-text-secondary);text-transform:uppercase;letter-spacing:0.5px;padding:0 2px;}.section-title ha-icon{--mdc-icon-size:16px;color:var(--vpc-text-secondary);}.warning-title ha-icon{color:#ef6c00;}.warning-title{color:#ef6c00;}.device-list{display:flex;flex-direction:column;gap:3px;}.device-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:var(--vpc-inner-radius, 12px);background:var(--vpc-surface);cursor:pointer;transition:background 0.18s ease, transform 0.15s ease;}.device-row:hover{background:color-mix(in srgb, var(--vpc-primary) 6%, var(--vpc-surface));transform:scale(1.005);}ha-card.theme-glow .device-row{background:rgba(0,212,255,0.04);border:1px solid rgba(0,212,255,0.06);}.device-icon-wrap{width:32px;height:32px;border-radius:9px;background:var(--vpc-surface);display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:background 0.2s ease;}.device-icon-wrap ha-icon{--mdc-icon-size:18px;color:var(--vpc-text-secondary);}.device-icon-active{background:color-mix(in srgb, var(--vpc-primary) 12%, transparent);}.device-icon-active ha-icon{color:var(--vpc-primary) !important;}.device-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;}.device-name{font-weight:500;font-size:14px;letter-spacing:-0.1px;color:var(--vpc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.device-status{color:var(--vpc-text-secondary);font-size:12px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.device-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}.dot-active{background:var(--vpc-success, #34C759);box-shadow:0 0 6px rgba(52,199,89,0.5);}.dot-inactive{background:var(--vpc-text-secondary);opacity:0.25;}.warning-list{display:flex;flex-direction:column;gap:5px;}.warning-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--vpc-inner-radius, 12px);background:color-mix(in srgb, var(--vpc-warning, #FF9F0A) 8%, transparent);border:1px solid color-mix(in srgb, var(--vpc-warning, #FF9F0A) 20%, transparent);font-size:13px;font-weight:500;color:var(--vpc-warning, #FF9F0A);}.warning-row ha-icon{color:var(--vpc-warning, #FF9F0A);flex-shrink:0;}.all-ok-display{display:flex;align-items:center;justify-content:center;gap:8px;padding:14px;border-radius:var(--vpc-inner-radius, 12px);background:color-mix(in srgb, var(--vpc-success, #34C759) 8%, transparent);border:1px solid color-mix(in srgb, var(--vpc-success, #34C759) 18%, transparent);color:var(--vpc-success, #34C759);font-weight:500;font-size:14px;}.all-ok-display ha-icon{color:var(--vpc-success, #34C759);}ha-card.compact-card{padding:12px 14px;}.compact-icon{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--vpc-surface);flex-shrink:0;transition:background 0.2s ease;}.compact-icon-active{background:color-mix(in srgb, var(--vpc-primary) 12%, transparent);}.compact-icon ha-icon{--mdc-icon-size:20px;}.compact-icon ha-icon.active{color:var(--vpc-primary);}.compact-icon ha-icon.inactive{color:var(--vpc-text-secondary);opacity:0.45;}.compact-info{flex:1;min-width:0;}.compact-details{display:flex;gap:8px;font-size:12px;margin-top:2px;align-items:center;}.compact-value{font-weight:600;color:var(--vpc-text);letter-spacing:-0.2px;}.compact-detail{color:var(--vpc-text-secondary);font-size:11px;}.system-grid{display:grid;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));gap:20px;}.error-state{display:flex;align-items:center;gap:14px;padding:20px;}.error-icon{width:44px;height:44px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:rgba(244, 67, 54, 0.1);}.error-icon ha-icon{--mdc-icon-size:24px;color:#d32f2f;}.error-info{display:flex;flex-direction:column;gap:2px;}.error-title{font-size:14px;font-weight:600;color:#d32f2f;}.error-entity{font-size:12px;color:var(--vpc-text-secondary);font-family:monospace;}ha-card.size-small{--vpc-spacing:12px;--vpc-icon-size:20px;--vpc-radius:16px;}ha-card.size-small .header-icon{width:38px;height:38px;border-radius:11px;}ha-card.size-small .name{font-size:14px;}ha-card.size-small .temp-hero-value{font-size:34px;letter-spacing:-1.5px;}ha-card.size-large{--vpc-spacing:22px;--vpc-icon-size:28px;--vpc-radius:26px;}ha-card.size-large .header-icon{width:54px;height:54px;border-radius:17px;}ha-card.size-large .name{font-size:18px;}ha-card.size-large .temp-hero-value{font-size:56px;letter-spacing:-3px;}ha-card.size-fullscreen{--vpc-spacing:28px;--vpc-icon-size:32px;--vpc-radius:28px;height:100%;min-height:80vh;}ha-card.size-fullscreen .header-icon{width:60px;height:60px;border-radius:19px;}ha-card.size-fullscreen .name{font-size:20px;}ha-card.size-fullscreen .temp-hero-value{font-size:68px;letter-spacing:-4px;}ha-card.animation-none{transition:none !important;}ha-card.animation-none:hover, ha-card.animation-none:active{transform:none !important;}ha-card.animation-subtle{transition:transform 0.15s ease, box-shadow 0.15s ease;}ha-card.animation-subtle:hover{transform:translateY(-1px);}ha-card.animation-smooth{transition:transform 0.25s cubic-bezier(0.34,1.4,0.64,1), box-shadow 0.25s ease;}ha-card.animation-energetic{transition:transform 0.2s cubic-bezier(0.34,1.6,0.64,1), box-shadow 0.2s ease;}ha-card.animation-energetic:hover{transform:translateY(-4px) scale(1.008);}@keyframes flow-gradient{0%{background-position:0% 50%;}100%{background-position:200% 50%;}}ha-card.flow-active .accent-bar{background:linear-gradient(90deg, var(--card-accent), color-mix(in srgb, var(--card-accent) 60%, white), var(--card-accent));background-size:200% 100%;animation:flow-gradient 2.5s linear infinite;}.error-state{display:flex;align-items:center;gap:14px;padding:20px;}.error-icon{width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, var(--vpc-danger, #FF3B30) 10%, transparent);flex-shrink:0;}.error-icon ha-icon{--mdc-icon-size:24px;color:var(--vpc-danger, #FF3B30);}.error-info{display:flex;flex-direction:column;gap:3px;}.error-title{font-size:15px;font-weight:600;color:var(--vpc-danger, #FF3B30);letter-spacing:-0.2px;}.error-entity{font-size:12px;color:var(--vpc-text-secondary);font-family:'SF Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace;opacity:0.7;}.system-grid{display:grid;grid-template-columns:repeat(auto-fit, minmax(300px, 1fr));gap:16px;}@media (max-width:600px){.chemistry-grid{grid-template-columns:repeat(3, 1fr);gap:6px;}.chemistry-card{padding:11px 6px 10px;}.chemistry-val{font-size:16px;}.system-grid{grid-template-columns:1fr;}.temp-hero-value{font-size:38px;letter-spacing:-1.5px;}.dosing-current-value{font-size:28px;}.speed-segment{font-size:11px;padding:8px 4px;}}@media (pointer:coarse){.speed-segment, .speed-off-btn, .device-row, .chemistry-card{min-height:44px;}}.speed-segment{min-width:0;}.speed-segment span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;}:host{--vpc-pressed-scale:0.97;}ha-card :focus-visible,.speed-segment:focus-visible,.speed-off-btn:focus-visible,.chemistry-card:focus-visible,.device-row:focus-visible{outline:none;box-shadow:var(--vpc-focus-ring);border-radius:var(--vpc-inner-radius, 12px);}@media (prefers-reduced-motion: reduce){ha-card,ha-card:hover,ha-card:active,.pump-running,.heater-active,.solar-active,.dosing-active,.chemistry-card:hover,.device-row:hover,.overview-active-dot{animation:none !important;transition:none !important;transform:none !important;}ha-card.animation-smooth,ha-card.animation-energetic,ha-card.animation-subtle{transition:none !important;}ha-card.animation-smooth:hover,ha-card.animation-energetic:hover,ha-card.animation-subtle:hover{transform:none !important;}}
  .chem-svg-icon{display:inline-flex;align-items:center;justify-content:center;width:100%;height:100%;}
  .chem-svg-icon svg{width:100%;height:100%;display:block;}
  .header-icon .chem-svg-icon{width:28px;height:28px;}
  .header-icon.icon-active .chem-svg-icon{filter:drop-shadow(0 0 10px color-mix(in srgb, var(--icon-accent, var(--vpc-primary)) 26%, transparent));}
  .chem-icon-wrap .chem-svg-icon{width:18px;height:18px;}
  .chem-inline-icon{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex-shrink:0;}
  .chem-inline-icon .chem-svg-icon{width:16px;height:16px;}
  .chem-inline-icon-small{width:14px;height:14px;}
  .chem-inline-icon-small .chem-svg-icon{width:14px;height:14px;}
  .chem-metric-header .chem-inline-icon{width:15px;height:15px;}
  @keyframes wave-drift{0%,100%{transform:translateX(0px);}50%{transform:translateX(1.5px);}}
/* === TOOLTIP SYSTEM === */
  .tooltip-wrap{position:relative;z-index:1;contain:layout style paint;}
  .t-tip{position:absolute;top:calc(100% + 7px);left:50%;transform:translateX(-50%) translateY(-4px) scale(0.94);transform-origin:top center;z-index:99999;min-width:148px;max-width:250px;padding:9px 12px;background:rgba(18,18,26,0.94);backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%);border:1px solid rgba(255,255,255,0.11);border-radius:11px;box-shadow:0 8px 28px rgba(0,0,0,0.4),0 2px 6px rgba(0,0,0,0.25);opacity:0;pointer-events:none;transition:opacity 0.13s ease,transform 0.17s cubic-bezier(0.34,1.4,0.64,1),transition-delay 0s;white-space:normal;text-align:left;will-change:transform,opacity;word-wrap:break-word;overflow-wrap:break-word;}
  .tooltip-wrap:hover .t-tip{opacity:1;transform:translateX(-50%) translateY(0) scale(1);transition-delay:0.15s;pointer-events:auto;}
  .t-tip.t-up{top:auto;bottom:calc(100% + 7px);transform-origin:bottom center;transform:translateX(-50%) translateY(4px) scale(0.94);}
  .tooltip-wrap:hover .t-tip.t-up{transform:translateX(-50%) translateY(0) scale(1);}
.t-tip-title{font-size:11.5px;font-weight:600;color:rgba(255,255,255,0.94);margin-bottom:4px;display:flex;align-items:center;gap:5px;}
.t-tip-title ha-icon{--mdc-icon-size:13px;color:rgba(255,255,255,0.55);flex-shrink:0;}
.t-tip-desc{font-size:11px;color:rgba(255,255,255,0.67);line-height:1.55;}
.t-tip-ideal{display:flex;align-items:center;gap:5px;margin-top:6px;padding:3px 8px;background:rgba(52,199,89,0.18);border-radius:6px;font-size:10.5px;font-weight:600;color:#34C759;}
.t-tip-ideal ha-icon{--mdc-icon-size:11px;flex-shrink:0;}
.t-tip-warn{display:flex;align-items:center;gap:5px;margin-top:5px;padding:3px 8px;background:rgba(255,159,10,0.16);border-radius:6px;font-size:10.5px;font-weight:600;color:#FF9F0A;}
/* === CHEMICAL CARD === */
.chem-overall-badge{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:100px;font-size:11.5px;font-weight:600;flex-shrink:0;white-space:nowrap;}
@media (max-width:380px){.chem-overall-badge span{display:none;}.chem-overall-badge{padding:5px 7px;}}
.chem-overall-badge ha-icon{--mdc-icon-size:14px;}
  .chem-section{background:var(--vpc-surface);border-radius:var(--vpc-inner-radius,12px);padding:13px 15px;display:flex;flex-direction:column;gap:9px;position:relative;overflow:hidden;contain:layout style paint;}
.chem-section-header{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:500;color:var(--vpc-text-secondary);}
.chem-section-status{margin-left:auto;font-weight:600;font-size:12px;}
.chem-big-value{display:flex;align-items:baseline;gap:5px;}
.chem-big-num{font-size:42px;font-weight:700;letter-spacing:-2px;line-height:1;}
.chem-big-unit{font-size:20px;font-weight:400;opacity:0.6;letter-spacing:-0.5px;}
.chem-gauge-bar{display:flex;flex-direction:column;gap:5px;}
  .chem-gauge-track{height:7px;background:rgba(0,0,0,0.07);border-radius:100px;position:relative;overflow:hidden;}
ha-card.theme-midnight .chem-gauge-track,ha-card.theme-glow .chem-gauge-track{background:rgba(255,255,255,0.08);}
.chem-gauge-fill{height:100%;border-radius:100px;transition:width 0.55s cubic-bezier(0.34,1.4,0.64,1);}
.chem-gauge-zone{position:absolute;top:0;height:100%;background:rgba(52,199,89,0.22);border-radius:2px;}
.chem-gauge-labels{display:flex;justify-content:space-between;font-size:10.5px;color:var(--vpc-text-tertiary);}
.chem-zone-label{font-size:10.5px;color:var(--vpc-success,#34C759);font-weight:500;}
.chem-dual-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;}
  .chem-metric-card{background:var(--vpc-surface);border-radius:var(--vpc-inner-radius,12px);padding:13px 12px;display:flex;flex-direction:column;gap:6px;cursor:pointer;transition:transform 0.15s ease,border-color 0.15s ease;border:1px solid transparent;position:relative;overflow:hidden;contain:layout style paint;}
.chem-metric-card:hover{transform:scale(1.025);border-color:color-mix(in srgb,var(--chem-color,var(--vpc-primary)) 22%,transparent);}
.chem-metric-header{display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--vpc-text-secondary);}
.chem-metric-header ha-icon{color:var(--chem-color,var(--vpc-primary));--mdc-icon-size:15px;}
.chem-metric-value{font-size:34px;font-weight:700;letter-spacing:-1.5px;line-height:1;color:var(--chem-color,var(--vpc-text));}
.chem-metric-unit{font-size:12px;font-weight:500;color:var(--vpc-text-secondary);margin-top:-3px;}
.chem-metric-status{font-size:11px;font-weight:600;color:var(--chem-color,var(--vpc-text-secondary));}
.chem-metric-bar{display:flex;flex-direction:column;gap:4px;}
.chem-metric-track{height:5px;background:rgba(0,0,0,0.07);border-radius:100px;position:relative;overflow:visible;}
ha-card.theme-midnight .chem-metric-track{background:rgba(255,255,255,0.08);}
.chem-metric-ideal{position:absolute;top:0;height:100%;background:rgba(52,199,89,0.2);border-radius:2px;}
.chem-metric-fill{height:100%;border-radius:100px;background:var(--chem-color,var(--vpc-primary));transition:width 0.5s ease;}
.chem-metric-target{position:absolute;top:50%;transform:translate(-50%,-50%);width:2px;height:13px;background:var(--vpc-text);border-radius:1px;opacity:0.45;}
.chem-metric-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--vpc-text-tertiary);}
.chem-recommendations{display:flex;flex-direction:column;gap:6px;}
.chem-rec-row{display:flex;align-items:center;gap:9px;padding:9px 12px;border-radius:var(--vpc-inner-radius,12px);background:color-mix(in srgb,var(--rec-color,var(--vpc-warning)) 9%,transparent);border:1px solid color-mix(in srgb,var(--rec-color,var(--vpc-warning)) 22%,transparent);font-size:12.5px;font-weight:500;color:var(--rec-color,var(--vpc-warning));}
.chem-rec-row ha-icon{--mdc-icon-size:15px;flex-shrink:0;}
/* Gauge slot: reserves a fixed, responsive box so the two tiles stay aligned */
.chem-gauge-slot{width:100%;aspect-ratio:100/76;max-height:108px;margin:2px auto 0;display:flex;align-items:center;justify-content:center;}
@supports not (aspect-ratio: 1){.chem-gauge-slot{height:92px;}}
.chem-metric-card{--vpc-gauge-track:rgba(120,120,128,0.18);}
ha-card.theme-midnight .chem-metric-card,ha-card.theme-glow .chem-metric-card,ha-card.theme-lagoon .chem-metric-card{--vpc-gauge-track:rgba(255,255,255,0.14);}
/* Combined alert + recommendation panel (one panel instead of two duplicates) */
  .chem-alert-panel{margin-top:14px;display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:var(--vpc-inner-radius,12px);background:color-mix(in srgb,var(--alert-color) 8%,transparent);border:1px solid color-mix(in srgb,var(--alert-color) 22%,transparent);contain:layout style;}
.chem-alert-panel.is-warning{--alert-color:var(--vpc-warning,#FF9F0A);}
.chem-alert-panel.is-critical{--alert-color:var(--vpc-danger,#FF3B30);}
.chem-alert-head{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;color:var(--alert-color);}
.chem-alert-head ha-icon{--mdc-icon-size:17px;flex-shrink:0;}
.chem-alert-count{margin-left:auto;min-width:19px;height:19px;padding:0 6px;border-radius:100px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;background:color-mix(in srgb,var(--alert-color) 18%,transparent);}
.chem-alert-row{display:flex;align-items:flex-start;gap:9px;padding:8px 10px;border-radius:10px;background:var(--vpc-surface);}
.chem-alert-row .chem-inline-icon{margin-top:1px;flex-shrink:0;}
.chem-alert-copy{display:flex;flex-direction:column;gap:2px;min-width:0;}
.chem-alert-title{font-size:12.5px;font-weight:600;color:var(--rec-color,var(--vpc-text));}
.chem-alert-advice{font-size:11.5px;line-height:1.35;color:var(--vpc-text-secondary);}
.chem-alert-hint{display:flex;align-items:center;gap:6px;padding-top:2px;font-size:10.5px;line-height:1.35;color:var(--vpc-text-tertiary);}
.chem-alert-hint ha-icon{--mdc-icon-size:13px;flex-shrink:0;}
/* === SENSOR CARD === */
  .sensor-value-display{background:var(--vpc-surface);border-radius:var(--vpc-inner-radius,12px);padding:18px 16px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;contain:layout style paint;}
.sensor-big-value{display:flex;align-items:baseline;gap:6px;}
.sensor-num{font-size:40px;font-weight:700;letter-spacing:-2.5px;line-height:1;color:var(--card-accent,var(--vpc-primary));}
.sensor-unit{font-size:18px;font-weight:400;opacity:0.6;letter-spacing:-0.5px;color:var(--card-accent,var(--vpc-text));}
.sensor-state-text{font-size:28px;font-weight:600;color:var(--vpc-text);}
/* === DETAIL CARD TOOLTIP FIX === */
  .device-row{overflow:hidden;contain:layout style paint;}
/* === ANIMATED SVG ICONS === */
@keyframes flicker{0%,100%{transform:scaleX(1) skewX(0deg);opacity:1;}25%{transform:scaleX(1.06) skewX(-2deg);opacity:0.88;}50%{transform:scaleX(0.96) skewX(1.5deg);opacity:0.82;}75%{transform:scaleX(1.04) skewX(-1deg);opacity:0.94;}}
@keyframes light-glow{0%,100%{opacity:1;transform:scale(1);}50%{opacity:0.65;transform:scale(1.07);}}
@keyframes flow-dot{0%,100%{opacity:0.7;transform:scale(1);}50%{opacity:0.3;transform:scale(0.6);}}
.header-icon svg{display:block;width:100%;height:100%;}
/* === COVER CARD === */
.cover-visual{padding:2px 0;}
.cover-pos-bar{height:5px;background:var(--vpc-surface);border-radius:100px;overflow:hidden;margin-top:-4px;}
.cover-pos-fill{height:100%;border-radius:100px;transition:width 0.55s cubic-bezier(0.34,1.4,0.64,1);}
  .cover-moving-pill{padding:2px 8px;border-radius:100px;font-size:11px;font-weight:600;background:rgba(255,159,10,0.14);color:var(--vpc-warning,#FF9F0A);white-space:nowrap;max-width:120px;overflow:hidden;text-overflow:ellipsis;}
.cover-controls{display:flex;gap:7px;}
.cover-btn{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border:none;border-radius:var(--vpc-inner-radius,12px);background:var(--vpc-surface);color:var(--vpc-text-secondary);font-family:var(--vpc-font);font-size:11.5px;font-weight:500;cursor:pointer;transition:all 0.18s ease;-webkit-tap-highlight-color:transparent;}
.cover-btn:hover{background:color-mix(in srgb,var(--card-accent) 12%,transparent);color:var(--card-accent);}
.cover-btn-open.cvr-active{background:rgba(52,199,89,0.13);color:var(--vpc-success,#34C759);box-shadow:inset 0 0 0 1.5px rgba(52,199,89,0.32);}
.cover-btn-stop.cvr-active{background:rgba(255,159,10,0.13);color:var(--vpc-warning,#FF9F0A);box-shadow:inset 0 0 0 1.5px rgba(255,159,10,0.32);}
.cover-btn-close.cvr-active{background:rgba(255,59,48,0.12);color:var(--vpc-danger,#FF3B30);box-shadow:inset 0 0 0 1.5px rgba(255,59,48,0.3);}
/* === LIGHT CARD === */
.light-color-swatch{height:54px;border-radius:var(--vpc-inner-radius,12px);display:flex;align-items:center;justify-content:center;transition:background 0.4s ease,box-shadow 0.4s ease;}
.light-color-label{font-size:11.5px;font-weight:600;color:white;text-shadow:0 1px 4px rgba(0,0,0,0.45);letter-spacing:0.1px;}
.light-brightness-row{margin-top:-4px;}
.light-color-swatch{position:relative;overflow:hidden;}
.light-color-swatch input[type=color]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:none;padding:0;}
.light-color-hint{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:10.5px;font-weight:600;color:rgba(255,255,255,0.65);pointer-events:none;}
/* === FILTER CARD === */
.filter-gauge-wrap{display:flex;justify-content:center;padding:4px 0 0;--vpc-gauge-track:rgba(120,120,128,0.18);}
ha-card.theme-midnight .filter-gauge-wrap,ha-card.theme-glow .filter-gauge-wrap,ha-card.theme-lagoon .filter-gauge-wrap{--vpc-gauge-track:rgba(255,255,255,0.14);}
.filter-gauge-wrap svg{max-width:168px;}
.overview-hero{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(220px,1fr);gap:14px;padding:16px;border-radius:20px;margin:14px 0 12px;background:linear-gradient(135deg,rgba(255,255,255,0.16),rgba(255,255,255,0.06));border:1px solid rgba(255,255,255,0.18);box-shadow:0 16px 40px rgba(15,23,42,0.12);backdrop-filter:blur(calc(var(--vpc-blur,10px) * 1.4)) saturate(145%);-webkit-backdrop-filter:blur(calc(var(--vpc-blur,10px) * 1.4)) saturate(145%);}
.overview-hero-main{display:flex;flex-direction:column;gap:7px;min-width:0;}
.overview-kicker,.system-kicker,.system-section-kicker{font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--vpc-text-secondary);}
.overview-hero-title-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.overview-hero h3,.system-section-header h3{margin:0;font-size:24px;line-height:1.1;letter-spacing:-0.03em;color:var(--vpc-text);}
.overview-hero p,.system-hero-copy p{margin:0;color:var(--vpc-text-secondary);font-size:13px;line-height:1.5;}
.overview-hero-warning{background:linear-gradient(135deg,rgba(255,159,10,0.16),rgba(255,159,10,0.05));border-color:rgba(255,159,10,0.34);}
.overview-hero-critical{background:linear-gradient(135deg,rgba(255,59,48,0.18),rgba(255,59,48,0.05));border-color:rgba(255,59,48,0.34);}
.overview-hero-active{background:linear-gradient(135deg,rgba(0,122,255,0.16),rgba(90,200,250,0.05));border-color:rgba(90,200,250,0.28);}
.overview-alert-chip{display:inline-flex;align-items:center;padding:5px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:var(--vpc-danger,#FF3B30);background:rgba(255,59,48,0.12);}
.overview-alert-chip.outline{background:transparent;border:1px solid rgba(255,59,48,0.4);}
.overview-alert-chip.pulse{animation:alert-chip-pulse 1.4s ease-in-out infinite;box-shadow:0 0 0 0 rgba(255,59,48,0.35);}
.overview-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;}
.overview-fact,.snapshot-card,.system-pill{padding:12px 14px;border-radius:16px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.1);display:flex;flex-direction:column;gap:4px;min-width:0;}
.overview-fact-label,.snapshot-label{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:var(--vpc-text-secondary);}
.overview-fact-value,.snapshot-value{font-size:20px;font-weight:700;letter-spacing:-0.03em;color:var(--vpc-text);}
.tone-success .overview-fact-value{color:var(--vpc-success,#34C759);}
.tone-warning .overview-fact-value{color:var(--vpc-warning,#FF9F0A);}
.tone-danger .overview-fact-value{color:var(--vpc-danger,#FF3B30);}
.tone-muted .overview-fact-value{color:var(--vpc-text-secondary);}
.overview-snapshot-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px;}
.alarm-style-outline .warning-row,.alarm-style-outline .warning-row.severity-critical{background:transparent;border-width:1.5px;}
.alarm-style-pulse .warning-row{animation:warning-pulse 1.8s ease-in-out infinite;}
.warning-row{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:var(--vpc-inner-radius,12px);background:color-mix(in srgb,var(--vpc-warning,#FF9F0A) 10%,transparent);border:1px solid color-mix(in srgb,var(--vpc-warning,#FF9F0A) 22%,transparent);font-size:13px;font-weight:500;color:var(--vpc-warning,#FF9F0A);position:relative;overflow:hidden;}
.warning-row.severity-critical{background:color-mix(in srgb,var(--vpc-danger,#FF3B30) 12%,transparent);border-color:color-mix(in srgb,var(--vpc-danger,#FF3B30) 28%,transparent);color:var(--vpc-danger,#FF3B30);box-shadow:0 0 0 1px color-mix(in srgb,var(--vpc-danger,#FF3B30) 18%,transparent),0 0 24px rgba(255,59,48,0.12);}
.warning-row-icon{width:28px;height:28px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.12);flex-shrink:0;}
.warning-row-copy{display:flex;flex-direction:column;gap:2px;min-width:0;}
.warning-row-title{font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;opacity:0.86;}
.system-shell{display:flex;flex-direction:column;gap:18px;}
.system-hero-panel{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:18px 20px;border-radius:22px;background:linear-gradient(135deg,rgba(255,255,255,0.14),rgba(255,255,255,0.05));border:1px solid rgba(255,255,255,0.14);box-shadow:0 18px 44px rgba(15,23,42,0.12);backdrop-filter:blur(16px) saturate(145%);-webkit-backdrop-filter:blur(16px) saturate(145%);}
.system-hero-copy{display:flex;flex-direction:column;gap:8px;min-width:0;}
.system-hero-copy h2{margin:0;font-size:28px;line-height:1.05;letter-spacing:-0.04em;color:var(--vpc-text);}
.system-hero-pills{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;}
.system-pill{font-size:12px;font-weight:600;color:var(--vpc-text);}
.system-overview-slot{display:block;}
.system-section-block{display:flex;flex-direction:column;gap:12px;}
.system-section-header{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:0 4px;}
.system-section-count{font-size:12px;font-weight:700;color:var(--vpc-text-secondary);text-transform:uppercase;letter-spacing:0.08em;}
.system-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;}
.system-grid-secondary{grid-template-columns:repeat(auto-fit,minmax(280px,1fr));}
.layout-dashboard .system-grid-primary{grid-template-columns:repeat(auto-fit,minmax(360px,1fr));}
.mode-compact_mobile .system-grid,.mode-compact_mobile .system-grid-secondary,.mode-compact_mobile .system-grid-primary{grid-template-columns:1fr;}
.mode-compact_mobile .system-hero-pills{display:none;}
.mode-alarm_center .system-overview-slot:first-of-type .overview-hero{border-width:2px;}
.mode-maintenance .recommendation-panel .recommendation-row.severity-warning,.mode-maintenance .recommendation-panel .recommendation-row.severity-critical{box-shadow:0 0 0 1px rgba(255,159,10,0.12);}
.layout-focus .warning-row.severity-critical,.layout-focus .overview-alert-chip{animation:alert-chip-pulse 1.2s ease-in-out infinite;}
.layout-standard .overview-hero,.layout-standard .system-hero-panel{backdrop-filter:none;-webkit-backdrop-filter:none;background:var(--vpc-surface);}
@keyframes warning-pulse{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}
@keyframes alert-chip-pulse{0%{box-shadow:0 0 0 0 rgba(255,59,48,0.35)}70%{box-shadow:0 0 0 10px rgba(255,59,48,0)}100%{box-shadow:0 0 0 0 rgba(255,59,48,0)}}
.insight-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0;}
.insight-card{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:16px;background:var(--vpc-surface);border:1px solid rgba(255,255,255,0.08);}
.insight-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--vpc-text-secondary);}
.insight-value{font-size:18px;font-weight:700;letter-spacing:-0.03em;color:var(--vpc-text);}
.recommendation-panel{display:flex;flex-direction:column;gap:8px;margin-top:12px;}
.recommendation-list{display:flex;flex-direction:column;gap:8px;}
.recommendation-row{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);}
.recommendation-row.severity-warning{background:color-mix(in srgb,var(--vpc-warning,#FF9F0A) 8%,transparent);border-color:color-mix(in srgb,var(--vpc-warning,#FF9F0A) 20%,transparent);}
.recommendation-row.severity-critical{background:color-mix(in srgb,var(--vpc-danger,#FF3B30) 8%,transparent);border-color:color-mix(in srgb,var(--vpc-danger,#FF3B30) 20%,transparent);}
.recommendation-row.severity-info{background:color-mix(in srgb,var(--card-accent,var(--vpc-primary)) 8%,transparent);border-color:color-mix(in srgb,var(--card-accent,var(--vpc-primary)) 18%,transparent);}
.recommendation-icon{width:28px;height:28px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.14);color:inherit;flex-shrink:0;}
.recommendation-copy{display:flex;flex-direction:column;gap:2px;min-width:0;color:var(--vpc-text);}
.recommendation-title{font-size:12px;font-weight:700;color:inherit;}
.sparkline-wrap{width:100%;height:36px;margin-top:6px;}
.sparkline-svg{width:100%;height:100%;overflow:visible;}
.sparkline-line{fill:none;stroke:var(--sparkline-color);stroke-width:4;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;opacity:0.9;}
.a11y-high-contrast{--vpc-surface:rgba(255,255,255,0.14) !important;--vpc-text-secondary:color-mix(in srgb,var(--vpc-text) 72%,white) !important;}
.a11y-high-contrast .warning-row,.a11y-high-contrast .recommendation-row{border-width:2px;}
.a11y-reduced-motion *, .a11y-reduced-motion *::before, .a11y-reduced-motion *::after{animation:none !important;transition:none !important;scroll-behavior:auto !important;}
@media (max-width:900px){.overview-hero,.system-hero-panel{grid-template-columns:1fr;display:grid;align-items:flex-start;}.overview-snapshot-grid,.overview-facts{grid-template-columns:1fr;}.system-hero-pills{justify-content:flex-start;}}
@media (max-width:600px){.insight-grid{grid-template-columns:1fr;}}
ha-card{will-change:transform,box-shadow;}
ha-card::before{content:'';position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;opacity:0;background:radial-gradient(120% 90% at 15% 0%,color-mix(in srgb,var(--card-accent,var(--vpc-primary)) 20%,transparent),transparent 56%);transition:opacity .24s ease;}
ha-card:hover::before,ha-card.is-active::before{opacity:.9;}
ha-card.theme-glass .header-icon,ha-card.layout-glass .header-icon{box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 10px 22px color-mix(in srgb,var(--icon-accent,var(--vpc-primary)) 16%,transparent);}
.temp-range-fill,.chem-range-fill,.chem-metric-fill,.cover-pos-fill{position:relative;overflow:hidden;}
.temp-range-fill::after,.chem-range-fill::after,.chem-metric-fill::after,.cover-pos-fill::after{content:'';position:absolute;inset:0;transform:translateX(-120%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.34),transparent);animation:vpc-shine 2.8s ease-in-out infinite;}
@keyframes vpc-shine{0%,65%{transform:translateX(-120%);}100%{transform:translateX(130%);}}
@media (prefers-reduced-motion:reduce){ha-card,ha-card *{animation:none !important;transition:none !important;}ha-card:hover{transform:none;}}
`;

  }

  public getCardSize(): number {
    switch (this.config?.card_type) {
      case 'compact':
        return 1;
      case 'overview':
        return 5;
      case 'pool_flow':
        return 6;
      case 'details':
        return Math.ceil((this.config.entities?.length || 1) / 2) + 1;
      case 'chemical':
        return 6;
      case 'sensor':
        return 2;
      case 'cover':
        return 4;
      case 'light':
        return 3;
      default:
        return 3;
    }
  }

  /** Layout hints for Home Assistant sections-view dashboards (HA 2024.3+). */
  public getGridOptions(): { columns: number; min_columns: number; rows?: number; min_rows?: number } {
    switch (this.config?.card_type) {
      case 'compact':
        return { columns: 6, min_columns: 4, rows: 1, min_rows: 1 };
      case 'sensor':
        return { columns: 6, min_columns: 4, min_rows: 2 };
      case 'overview':
      case 'pool_flow':
      case 'chemical':
      case 'system':
      case 'details':
        return { columns: 12, min_columns: 6, min_rows: 4 };
      default:
        return { columns: 12, min_columns: 6, min_rows: 3 };
    }
  }

  private renderDigitalRulesCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const accentColor = this._getAccentColor('digital_rules', config);

    type DigitalRuleKey = 'DIRULE_1' | 'DIRULE_2' | 'DIRULE_3' | 'DIRULE_4' | 'DIRULE_5' | 'DIRULE_6' | 'DIRULE_7';
    const rules: Array<{ id: DigitalRuleKey; label: string; tone: string; summary: string }> = [
      { id: 'DIRULE_1', label: 'Rule 1', tone: '#34C759', summary: i18n.t('rule_summary_1') },
      { id: 'DIRULE_2', label: 'Rule 2', tone: '#00BCD4', summary: i18n.t('rule_summary_2') },
      { id: 'DIRULE_3', label: 'Rule 3', tone: '#FF9F0A', summary: i18n.t('rule_summary_3') },
      { id: 'DIRULE_4', label: 'Rule 4', tone: '#AF52DE', summary: i18n.t('rule_summary_4') },
      { id: 'DIRULE_5', label: 'Rule 5', tone: '#5AC8FA', summary: i18n.t('rule_summary_5') },
      { id: 'DIRULE_6', label: 'Rule 6', tone: '#FF6B35', summary: i18n.t('rule_summary_6') },
      { id: 'DIRULE_7', label: 'Rule 7', tone: '#5856D6', summary: i18n.t('rule_summary_7') },
    ];
    const activeRules = rules.length;
    const ruleRecommendations: SeverityAlert[] = [
      { severity: 'info', icon: 'mdi:flash-outline', text: i18n.t('rules_controllable'), recommendation: i18n.t('rules_controllable_hint') },
      { severity: 'warning', icon: 'mdi:shield-lock-outline', text: i18n.t('rules_lock_deliberately'), recommendation: i18n.t('rules_lock_hint') },
    ];

    return html`
      <ha-card class="${this._getCardClasses(true, config)}" style="--card-accent: ${accentColor}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent: ${accentColor}">
              ${config.icon ? html`<ha-icon icon="${config.icon}"></ha-icon>` : automationRulesSVG(activeRules, accentColor)}
            </div>
            <div class="header-info">
              <span class="name">${config.name || 'Digital Rules'}</span>
              <span class="header-subtitle">${activeRules} Automation Rules</span>
            </div>
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">Rules</span>
              <span class="insight-value">${activeRules}</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Aktionen</span>
              <span class="insight-value">Trigger / Lock</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Rolle</span>
              <span class="insight-value">Automation</span>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 4px;">
            ${rules.map(rule => html`
              <div style="background: color-mix(in srgb, ${rule.tone} 10%, var(--vpc-surface)); border: 1px solid color-mix(in srgb, ${rule.tone} 18%, transparent); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span style="width:10px;height:10px;border-radius:50%;background:${rule.tone};box-shadow:0 0 10px color-mix(in srgb, ${rule.tone} 40%, transparent);"></span>
                  <div style="font-size: 12px; font-weight: 700; color: var(--vpc-text);">${rule.label}</div>
                </div>
                <div style="font-size:11px;color:var(--vpc-text-secondary);">${rule.summary}</div>
                <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                  <button style="flex: 1; padding: 6px; border: none; border-radius: 6px; background: ${accentColor}; color: white; font-size: 10px; font-weight: 600; cursor: pointer;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).manageDigitalRules(rule.id, 'trigger'); }}">
                    Trigger
                  </button>
                  <button style="flex: 1; padding: 6px; border: none; border-radius: 6px; background: #FF9F0A; color: white; font-size: 10px; font-weight: 600; cursor: pointer;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).manageDigitalRules(rule.id, 'lock'); }}">
                    Lock
                  </button>
                  <button style="flex: 1; padding: 6px; border: none; border-radius: 6px; background: #34C759; color: white; font-size: 10px; font-weight: 600; cursor: pointer;"
                          @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).manageDigitalRules(rule.id, 'unlock'); }}">
                    Unlock
                  </button>
                </div>
              </div>
            `)}
          </div>
          ${this._renderRecommendationList(ruleRecommendations)}
        </div>
      </ha-card>
    `;
  }

  private renderDiagnosticsCard(config: VioletPoolCardConfig = this.config): TemplateResult {
    const accentColor = this._getAccentColor('diagnostics', config);
    const deviceId = config.entity || 'violet_pool_controller';
    const diagnosticsActive = true;
    const diagnosticRecommendations: SeverityAlert[] = [
      { severity: 'info', icon: 'mdi:wifi-check', text: i18n.t('check_connection_first'), recommendation: i18n.t('diagnostics_connection_hint') },
      { severity: 'warning', icon: 'mdi:file-document-outline', text: i18n.t('diagnostics_export_logs'), recommendation: i18n.t('diagnostics_export_hint') },
    ];

    return html`
      <ha-card class="${this._getCardClasses(true, config)}" style="--card-accent: ${accentColor}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent: ${accentColor}">
              ${config.icon ? html`<ha-icon icon="${config.icon}"></ha-icon>` : diagnosticsPulseSVG(diagnosticsActive, accentColor)}
            </div>
            <div class="header-info">
              <span class="name">${config.name || 'Diagnostics'}</span>
              <span class="header-subtitle">System Health & Logs</span>
            </div>
          </div>

          <div class="insight-grid">
            <div class="insight-card">
              <span class="insight-label">Scope</span>
              <span class="insight-value">Controller</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">Tools</span>
              <span class="insight-value">4 Aktionen</span>
            </div>
            <div class="insight-card">
              <span class="insight-label">${i18n.t('label_mode')}</span>
              <span class="insight-value">Support</span>
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 16px;">
            <!-- Connection Status -->
            <button style="padding: 12px 16px; border: none; border-radius: 10px; background: var(--vpc-surface); color: var(--vpc-text); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 10px;"
                    @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).testConnection(deviceId); }}">
              <ha-icon icon="mdi:wifi-check" style="--mdc-icon-size: 20px; color: #34C759;"></ha-icon>
              <span>Test Connection</span>
            </button>

            <!-- Error Summary -->
            <button style="padding: 12px 16px; border: none; border-radius: 10px; background: var(--vpc-surface); color: var(--vpc-text); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 10px;"
                    @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).getErrorSummary(deviceId, true); }}">
              <ha-icon icon="mdi:alert-circle" style="--mdc-icon-size: 20px; color: #FF9F0A;"></ha-icon>
              <span>Error Summary</span>
            </button>

            <!-- Export Logs -->
            <button style="padding: 12px 16px; border: none; border-radius: 10px; background: var(--vpc-surface); color: var(--vpc-text); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 10px;"
                    @click="${(e: Event) => { e.stopPropagation(); new ServiceCaller(this.hass).exportDiagnosticLogs(deviceId, 500); }}">
              <ha-icon icon="mdi:file-document-outline" style="--mdc-icon-size: 20px; color: #2196F3;"></ha-icon>
              <span>Export Logs (500 lines)</span>
            </button>

            <!-- Clear Error History -->
            <button style="padding: 12px 16px; border: none; border-radius: 10px; background: #FF3B30; color: white; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 10px;"
                    @click="${(e: Event) => { e.stopPropagation(); if (confirm('Clear error history?')) new ServiceCaller(this.hass).clearErrorHistory(deviceId); }}">
              <ha-icon icon="mdi:trash-can-outline" style="--mdc-icon-size: 20px;"></ha-icon>
              <span>Clear Error History</span>
            </button>
          </div>
          ${this._renderRecommendationList(diagnosticRecommendations)}
        </div>
      </ha-card>
    `;
  }

  private renderCalibrationCard(): TemplateResult {
    return html`
      <ha-card class="${this._getCardClasses(false, this.config)}" style="${this._getCardStyles(this.config)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <calibration-status .hass="${this.hass}" .deviceName="${this.config.name || 'Calibration Status'}"></calibration-status>
        </div>
      </ha-card>
    `;
  }

  private renderErrorCard(): TemplateResult {
    return html`
      <ha-card class="${this._getCardClasses(false, this.config)}" style="${this._getCardStyles(this.config)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <error-dashboard .hass="${this.hass}" .deviceName="${this.config.name || 'Error Dashboard'}"></error-dashboard>
        </div>
      </ha-card>
    `;
  }

  private renderOverflowCard(): TemplateResult {
    return html`
      <ha-card class="${this._getCardClasses(false, this.config)}" style="${this._getCardStyles(this.config)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <div class="header">
            <div class="header-icon" style="--icon-accent: #00BCD4">
              ${refillSVG(50, 100, '#00BCD4')}
            </div>
            <div class="header-info">
              <span class="name">${this.config.name || 'Overflow Protection'}</span>
              <span class="header-subtitle">Water Level Control</span>
            </div>
          </div>
          <div style="padding: 12px 0;">
            <p style="color: rgba(255,255,255,0.6); font-size: 12px;">Overflow protection status and configuration.</p>
          </div>
        </div>
      </ha-card>
    `;
  }

  private renderUpdateCard(): TemplateResult {
    return html`
      <ha-card class="${this._getCardClasses(false, this.config)}" style="${this._getCardStyles(this.config)}">
        <div class="accent-bar"></div>
        <div class="card-content">
          <system-update .hass="${this.hass}" .deviceName="${this.config.name || 'System Update'}"></system-update>
        </div>
      </ha-card>
    `;
  }

  public static getStubConfig(): VioletPoolCardConfig {
    // The overview card renders without a specific entity, so the card picker
    // shows a real preview instead of an "entity not found" error.
    return {
      type: 'custom:violet-pool-card',
      entity_prefix: 'violet_pool_controller',
      card_type: 'overview',
    };
  }

  public static async getConfigElement() {
    await import('./editor/violet-pool-card-editor');
    return document.createElement('violet-pool-card-editor');
  }
}

if (!customElements.get('violet-pool-card')) {
  customElements.define('violet-pool-card', VioletPoolCard);
}

// Register card for card picker
declare global {
  interface Window {
    customCards: Array<{
      type: string;
      name: string;
      description: string;
      preview?: boolean;
      documentationURL?: string;
    }>;
  }
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'violet-pool-card',
  name: 'Violet Pool Card',
  description: 'Pool controller card with pump, heater, solar, dosing and water chemistry views',
  preview: true,
  documentationURL: 'https://github.com/Xerolux/violet-pool-card',
});
