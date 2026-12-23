/* eslint-env es6, browser, commonjs */
"use strict";

import $ from "jquery";
import Modal from "bootstrap/js/dist/modal";
import Tab from "bootstrap/js/dist/tab";

var app;

/**
 * SolarNetwork Foundation Subscription Explorer app.
 *
 * @class
 * @param {Object} [options] optional configuration options
 */
var samplerApp = function (options) {
  const self = { version: "1.6.0" };
  const config = Object.assign({ numMonths: 60 }, options);

  /**
   * A Map of tier key -> [{start:x, rate:y},...] array.
   *
   * @type Map
   */
  var tiers;

  /**
   * The monthly costs table.
   *
   * @type JQuery
   */
  var monthCostsTable;

  /**
   * The input form.
   *
   * @type HTMLFormElement
   */
  var form;

  /**
   * Flag to show/hide all months.
   *
   * @type boolean
   */
  var showAllMonths = false;

  /**
   * Flag to include SolarFlux costs.
   * @type boolean
   */
  var includeFlux = false;

  /**
   * Flag to include OCPP costs.
   * @type boolean
   */
  var includeOcpp = false;

  /**
   * Flag to include OSCP costs.
   * @type boolean
   */
  var includeOscp = false;

  /**
   * Flag to include DNP3 costs.
   * @type boolean
   */
  var includeDnp3 = false;

  /**
   * Flag to include OAuth costs.
   * @type boolean
   */
  var includeOAuth = false;

  /**
   * Flag to include Cloud Integration costs.
   * @type boolean
   */
  var includeC2C = false;

  /**
   * A Map of data size unit -> SI (power of ten) byte multiplier exponent.
   *
   * @type Map
   */
  const dataSizeUnitExponents = new Map([
    ["B", 0],
    ["KB", 3],
    ["MB", 6],
    ["GB", 9],
  ]);

  /**
   * A Map of power unit -> SI (power of ten) watt multiplier exponent.
   *
   * @type Map
   */
  const powerUnitExponents = new Map([
    ["W", 0],
    ["kW", 3],
    ["MW", 6],
    ["GW", 9],
  ]);

  /**
   * A Map of time period unit -> number of periods per month.
   *
   * @type Map
   */
  const periodsPerMonth = new Map([
    ["Hour", (24 * 365) / 12],
    ["Day", 365 / 12],
    ["Month", 1],
  ]);

  /**
   * The instructions wizard form.
   *
   * @type HTMLFormElement
   */
  var instrWizForm;

  /**
   * The instructions wizard field values when it was shown, to restore if closed without applying.
   *
   * @type Object
   */
  var instrWizSavedValues;

  /**
   * A Map of look-back time unit -> number of hours.
   *
   * @type Map
   */
  const lookbackHours = new Map([
    ["Minute", 1 / 60],
    ["Hour", 1],
    ["Day", 24],
  ]);

  /**
   * Estimated SolarUser API response sizes, in bytes, from the JSON the API returns.
   *
   * A response has an envelope and usually a small object, such as an instruction or a token.
   * Nodes are as in a node list, with their location; sources are as their metadata; events are
   * with their tags and data.
   *
   * @type Object
   */
  const apiDataSizes = Object.freeze({ request: 500, node: 600, source: 200, event: 400 });

  /**
   * The suggested events / day for the User API Data wizard: a base amount, plus an amount for
   * each OCPP charger (status changes and instruction results, not every charger message).
   *
   * @type Object
   */
  const apiWizEventsPerDay = Object.freeze({ base: 50, ocppCharger: 40 });

  /**
   * The User API Data wizard form.
   *
   * @type HTMLFormElement
   */
  var apiWizForm;

  /**
   * The User API Data wizard field values when it was shown, to restore if closed without
   * applying.
   *
   * @type Object
   */
  var apiWizSavedValues;

  /**
   * Estimated SolarFlux message sizes, in bytes, from the CBOR that nodes and SolarNetwork publish.
   *
   * A datum has its creation date, source ID, and encoding version, plus each property name and
   * value. An event has its ID, tags, message, and data.
   *
   * @type Object
   */
  const fluxMessageSizes = Object.freeze({ datum: 40, property: 15, event: 350 });

  /**
   * The datum SolarNetwork publishes to SolarFlux for each OCPP charger, as measured on
   * SolarNetwork: datum / charger / hour and properties / datum.
   *
   * @type Object
   */
  const fluxOcppChargerDatum = Object.freeze({ perHour: 22.55, properties: 10.6 });

  /**
   * The SolarFlux Data In wizard form.
   *
   * @type HTMLFormElement
   */
  var fluxInWizForm;

  /**
   * The SolarFlux Data In wizard field values when it was shown, to restore if closed without
   * applying.
   *
   * @type Object
   */
  var fluxInWizSavedValues;

  /**
   * The SolarFlux Data Out wizard form.
   *
   * @type HTMLFormElement
   */
  var fluxOutWizForm;

  /**
   * The SolarFlux Data Out wizard field values when it was shown, to restore if closed without
   * applying.
   *
   * @type Object
   */
  var fluxOutWizSavedValues;

  /**
   * The datum published to SolarFlux that the SolarFlux Data Out wizard's apps can subscribe to,
   * from `fluxDatumPublished()` when the wizard was shown.
   *
   * @type Object
   */
  var fluxOutWizPublished;

  /**
   * Estimated Cloud Integrations data sizes, in bytes, from the responses SolarNetwork received
   * over a month in late 2026.
   *
   * Device systems return only the data that is new since the last poll, so `deviceDatum` is the
   * data for each datum each time it is fetched. SMA returns whole days, so `smaDatum` is the
   * data for each datum each time a poll fetches the day so far. Weather and irradiance systems
   * return the latest data on every poll, so `weatherPoll` is the data for each poll, and
   * `forecastPoll` the data for each poll of an OpenWeatherMap forecast.
   *
   * @type Object
   */
  const c2cDataSizes = Object.freeze({
    deviceDatum: 300,
    smaDatum: 600,
    weatherPoll: 1000,
    forecastPoll: 16500,
  });

  /**
   * The average days of data each Cloud Integrations rake task run fetches, as measured on
   * SolarNetwork: a run fetches one day, then keeps going a day at a time while the system has
   * changed its data.
   *
   * @type Object
   */
  const c2cRakeDaysPerRun = Object.freeze({ device: 1.5, sma: 5 });

  /**
   * The Cloud Integrations Data wizard form.
   *
   * @type HTMLFormElement
   */
  var c2cWizForm;

  /**
   * The Cloud Integrations Data wizard field values when it was shown, to restore if closed
   * without applying.
   *
   * @type Object
   */
  var c2cWizSavedValues;

  /**
   * The Cloud Integrations datum stored, from the Cloud Integrations Data wizard when it was last
   * applied, with `datumPerHour` and `propertiesPerHour` properties; or `undefined` if the Cloud
   * Integrations Data has not been set by the wizard, or has been entered directly since.
   *
   * @type Object
   */
  var c2cWizApplied;

  const numFormat = new Intl.NumberFormat("en-NZ");
  const decimalFormat = new Intl.NumberFormat("en-NZ", { maximumFractionDigits: 2 });
  const costFormat = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD" });
  var recalcTimer;

  /**
   * Get a configuration form field number.
   *
   * @param {String} key the form element key
   * @param {Number} [val] the value to set
   * @returns {Number} the field value
   */
  function configurationNumber(key, val) {
    if (val !== undefined) {
      form[key].value = val;
      return val;
    }
    return Number(form[key].value || form[key].placeholder);
  }

  /**
   * Multiply a number by a power of ten, without binary floating point noise.
   *
   * @param {Number} val the number to shift
   * @param {Number} exp the power of ten to multiply by
   * @returns {Number} the shifted number
   */
  function shiftDecimal(val, exp) {
    if (!val || !Number.isFinite(val)) {
      return val;
    }
    const [mantissa, valExp] = val.toExponential().split("e");
    return Number(`${mantissa}e${Number(valExp) + exp}`);
  }

  /**
   * Get a configuration form data size field, in bytes.
   *
   * @param {String} key the form element key
   * @returns {Number} the field value, converted from its selected unit to whole bytes
   */
  function configurationBytes(key) {
    const exp = dataSizeUnitExponents.get(form[key].dataset.unit) || 0;
    return Math.round(shiftDecimal(configurationNumber(key), exp));
  }

  /**
   * Get a configuration form power field, in watts.
   *
   * @param {String} key the form element key
   * @returns {Number} the field value, converted from its selected unit to whole watts
   */
  function configurationWatts(key) {
    const exp = powerUnitExponents.get(form[key].dataset.unit) || 0;
    return Math.round(shiftDecimal(configurationNumber(key), exp));
  }

  /**
   * Get the units of a configuration form field with a unit menu.
   *
   * @param {HTMLInputElement} field the field: an `input.power` power field, or an
   *                                 `input.data-size` data size field
   * @returns {Map} the field's units, from `powerUnitExponents` or `dataSizeUnitExponents`
   */
  function fieldUnitExponents(field) {
    return field.classList.contains("power") ? powerUnitExponents : dataSizeUnitExponents;
  }

  /**
   * Replace element contents with `data-tprop` attributes matching keys in a Map.
   *
   * @param {JQuery} el the element to replace template values on
   * @param {Map} data the data template values
   */
  function replaceTemplateProperties(el, data) {
    var sel;
    for (let [k, v] of data) {
      sel = `[data-tprop='${k}']`;
      el.find(sel).addBack(sel).text(v);
    }
  }

  /**
   * Calculate the cost of a usage against a set of tier rates.
   *
   * We assume the tiers are ordered, and start at 0.
   *
   * @param {Number} count the tier usage
   * @param {Array<Object>} tiers array of tier data with start/rate props (order assumed)
   */
  function calculateCost(count, tiers) {
    var cost = 0;
    var prevTier = tiers[0];
    for (let i = 1, len = tiers.length; i < len && count > 0; i += 1) {
      let tier = tiers[i];
      let tierCount = Math.min(count, tier.start - prevTier.start);
      cost += tierCount * prevTier.rate;
      count -= tierCount;
      prevTier = tier;
    }
    cost += count * prevTier.rate; // catch last tier
    return cost;
  }

  function recalc() {
    const templateRow = monthCostsTable.children("thead").children("tr.template");
    const tbody = monthCostsTable.children("tbody");

    const nodeCount = configurationNumber("nodeCount");
    const sourcesPerNodeCount = configurationNumber("sourcesPerNodeCount");
    const datumPerSourcePerHourCount = configurationNumber("datumPerSourcePerHourCount");
    const propertiesPerDatumCount = configurationNumber("propertiesPerDatumCount");
    const queriedDatumPerSourcePerHourCount = configurationNumber(
      "queriedDatumPerSourcePerHourCount",
    );
    const instructionsIssuedPerNodePerMonthCount = configurationNumber(
      "instructionsIssuedPerNodePerMonthCount",
    );
    const userApiDataPerMonthCount = configurationBytes("userApiData");
    const fluxInPerMonthCount = configurationBytes("fluxDataIn");
    const fluxOutPerMonthCount = configurationBytes("fluxDataOut");
    const ocppChargersPerMonthCount = configurationNumber("ocppChargerCount");
    const oscpCapacityGroupsPerMonthCount = configurationNumber("oscpCapacityGroupCount");
    const oscpCapacityPerMonthCount = configurationWatts("oscpCapacity");
    const dnp3DataPointsPerMonthCount = configurationNumber("dnp3DataPointCount");
    const oauthCredsPerMonthCount = configurationNumber("oauthCredentialCount");
    const c2cDataPerMonthCount = configurationBytes("c2cData");

    // Cloud Integrations datum are stored like node datum, when the wizard has estimated them
    const c2cStored =
      includeC2C && c2cWizApplied ? c2cWizApplied : { datumPerHour: 0, propertiesPerHour: 0 };
    const nodeDatumPerHourCount = nodeCount * sourcesPerNodeCount * datumPerSourcePerHourCount;
    const datumPerHourCount = configurationNumber(
      "datumPerHourCount",
      nodeDatumPerHourCount + c2cStored.datumPerHour,
    );
    const propertiesPerHourCount = configurationNumber(
      "propertiesPerHourCount",
      nodeDatumPerHourCount * propertiesPerDatumCount + c2cStored.propertiesPerHour,
    );

    const hoursPerMonth = (24 * 365) / 12;

    const propInCountPerMonth = propertiesPerHourCount * hoursPerMonth;
    const propInCostPerMonth = calculateCost(propInCountPerMonth, tiers.get("datum-props-in"));
    const datumQueriedPerMonth =
      nodeCount * sourcesPerNodeCount * queriedDatumPerSourcePerHourCount * hoursPerMonth;
    const datumQueriedCostPerMonth = calculateCost(datumQueriedPerMonth, tiers.get("datum-out"));
    const instructionsIssuedPerMonth = instructionsIssuedPerNodePerMonthCount * nodeCount;
    const instructionsIssuedCostPerMonth = calculateCost(
      instructionsIssuedPerMonth,
      tiers.get("instr-issued"),
    );
    const userApiDataCostPerMonth = calculateCost(userApiDataPerMonthCount, tiers.get("api-data"));

    const rowData = new Map();
    rowData.set("propInCount", numFormat.format(propInCountPerMonth));
    rowData.set("datumQueriedCount", numFormat.format(datumQueriedPerMonth));
    rowData.set("propInCost", costFormat.format(propInCostPerMonth));
    rowData.set("datumQueriedCost", costFormat.format(datumQueriedCostPerMonth));
    rowData.set("instructionsIssuedCost", costFormat.format(instructionsIssuedCostPerMonth));
    rowData.set("userApiDataCost", costFormat.format(userApiDataCostPerMonth));

    var runningTotalCost = 0;

    tbody.empty();
    for (let monthNum = 1, len = config.numMonths; monthNum <= len; monthNum += 1) {
      rowData.set("year", Math.ceil(monthNum / 12));
      rowData.set("month", monthNum);

      let datumDaysStoredCount = Math.floor(
        datumPerHourCount * hoursPerMonth * monthNum + // raw
          hoursPerMonth * monthNum + // hour agg
          (hoursPerMonth / 24) * monthNum + // day agg
          monthNum, // month add
      );
      rowData.set("datumDaysStoredCount", numFormat.format(datumDaysStoredCount));

      let datumDaysStoredCost = calculateCost(datumDaysStoredCount, tiers.get("datum-days-stored"));
      rowData.set("datumDaysStoredCost", costFormat.format(datumDaysStoredCost));

      let fluxDataInCost = includeFlux
        ? calculateCost(fluxInPerMonthCount, tiers.get("flux-data-in"))
        : 0;
      rowData.set("fluxDataInCost", costFormat.format(fluxDataInCost));

      let fluxDataOutCost = includeFlux
        ? calculateCost(fluxOutPerMonthCount, tiers.get("flux-data-out"))
        : 0;
      rowData.set("fluxDataOutCost", costFormat.format(fluxDataOutCost));

      let ocppChargerCost = includeOcpp
        ? calculateCost(ocppChargersPerMonthCount, tiers.get("ocpp-chargers"))
        : 0;
      rowData.set("ocppChargerCost", costFormat.format(ocppChargerCost));

      let oscpCapacityGroupCost = includeOscp
        ? calculateCost(oscpCapacityGroupsPerMonthCount, tiers.get("oscp-cap-groups"))
        : 0;
      rowData.set("oscpCapacityGroupCost", costFormat.format(oscpCapacityGroupCost));

      let oscpCapacityCost = includeOscp
        ? calculateCost(oscpCapacityPerMonthCount, tiers.get("oscp-cap"))
        : 0;
      rowData.set("oscpCapacityCost", costFormat.format(oscpCapacityCost));

      let dnp3DataPointCost = includeDnp3
        ? calculateCost(dnp3DataPointsPerMonthCount, tiers.get("dnp3-data-points"))
        : 0;
      rowData.set("dnp3DataPointCost", costFormat.format(dnp3DataPointCost));

      let oauthCredCost = includeOAuth
        ? calculateCost(oauthCredsPerMonthCount, tiers.get("oauth-client-creds"))
        : 0;
      rowData.set("oauthCredCost", costFormat.format(oauthCredCost));

      let c2cDataCost = includeC2C ? calculateCost(c2cDataPerMonthCount, tiers.get("c2c-data")) : 0;
      rowData.set("c2cDataCost", costFormat.format(c2cDataCost));

      let monthCost = Number(
        Number(
          propInCostPerMonth +
            datumQueriedCostPerMonth +
            datumDaysStoredCost +
            instructionsIssuedCostPerMonth +
            userApiDataCostPerMonth +
            fluxDataInCost +
            fluxDataOutCost +
            ocppChargerCost +
            oscpCapacityGroupCost +
            oscpCapacityCost +
            dnp3DataPointCost +
            oauthCredCost +
            c2cDataCost,
        ).toFixed(2),
      );
      rowData.set("monthCost", costFormat.format(monthCost));

      runningTotalCost += monthCost;
      rowData.set("runningTotalCost", costFormat.format(runningTotalCost));

      let row = templateRow.clone(true);
      row.removeClass("template");
      replaceTemplateProperties(row, rowData);
      if (monthNum % 12 === 0) {
        row.addClass("year-end");
      } else if (!showAllMonths && monthNum > 1) {
        row.addClass("hidden");
      }
      tbody.append(row);
    }
  }

  function subscriptionName(key) {
    if (key === "datum-props-in") {
      return "Properties Posted";
    } else if (key === "datum-out") {
      return "Datum Queried";
    } else if (key === "datum-days-stored") {
      return "Datum Days Stored";
    } else if (key === "instr-issued") {
      return "Instructions Issued";
    } else if (key === "api-data") {
      return "User API";
    } else if (key === "ocpp-chargers") {
      return "OCPP Chargers";
    } else if (key === "oscp-cap-groups") {
      return "OSCP Capacity Groups";
    } else if (key === "oscp-cap") {
      return "OSCP Capacity";
    } else if (key === "dnp3-data-points") {
      return "DNP3 Data Points";
    } else if (key === "oauth-client-creds") {
      return "OAuth Credentials";
    } else if (key === "flux-data-in") {
      return "SolarFlux Data In";
    } else if (key === "flux-data-out") {
      return "SolarFlux Data Out";
    } else if (key === "c2c-data") {
      return "Cloud Integrations Data";
    } else {
      return "?";
    }
  }

  function subscriptionMillionsBase(key) {
    if (
      key === "ocpp-chargers" ||
      key === "oscp-cap-groups" ||
      key === "dnp3-data-points" ||
      key === "oauth-client-creds"
    ) {
      return 0.000001;
    } else if (key === "instr-issued") {
      return 0.1;
    } else if (key === "datum-props-in" || key === "oscp-cap") {
      return 1;
    } else if (key === "datum-out") {
      return 10;
    } else {
      return 100;
    }
  }

  function setupSubscriptionRatesTable(table, hiddenTable) {
    const templateRow = table.children("thead").children("tr.template");
    const rowData = new Map();
    for (let [key, tierData] of tiers) {
      rowData.set("subscriptionName", subscriptionName(key));
      const millionsBase = subscriptionMillionsBase(key);
      const tbody = $("<tbody>");
      tbody.addClass(key);
      for (let i = 0, len = tierData.length; i < len; i += 1) {
        const tier = tierData[i];
        const nextTier = i + 1 < len ? tierData[i + 1] : undefined;

        rowData.set("name", `${i + 1}`);
        rowData.set("start", `> ${numFormat.format(tier.start)}`);
        if (millionsBase < 0.1) {
          rowData.set("rate", `${costFormat.format(tier.rate)} / each`);
        } else {
          rowData.set(
            "rate",
            `${costFormat.format(tier.rate * millionsBase * 1_000_000)} / ${millionsBase} million`,
          );
        }

        if (nextTier) {
          let maxCount = nextTier.start - tier.start;
          rowData.set("maximumCount", numFormat.format(maxCount));
          rowData.set("maximumCost", costFormat.format(maxCount * tier.rate));
        } else {
          rowData.delete("maximumCount");
          rowData.delete("maximumCost");
        }

        let row = templateRow.clone(true);
        row.removeClass("template");
        replaceTemplateProperties(row, rowData);
        tbody.append(row);
      }
      if (
        key === "flux-data-in" ||
        key === "flux-data-out" ||
        key === "oauth-client-creds" ||
        key === "c2c-data" ||
        key === "ocpp-chargers" ||
        key === "oscp-cap-groups" ||
        key === "oscp-cap" ||
        key === "dnp3-data-points"
      ) {
        hiddenTable.append(tbody);
      } else {
        table.append(tbody);
      }
    }
  }

  function toggleShowAllMonths() {
    let btn = $(this);
    let showAll = btn.hasClass("years");
    if (showAll) {
      monthCostsTable.find("tbody tr.hidden").removeClass("hidden");
    } else {
      monthCostsTable.find("tbody tr:nth-child(n+2)").not(".year-end").addClass("hidden");
    }
    btn.toggleClass("years", !showAll);
    showAllMonths = showAll;
    return false;
  }

  function toggleShowFlux() {
    let btn = $(this);
    let showAll = btn.hasClass("inc-flux");
    if (showAll) {
      $(".flux.hidden").removeClass("hidden");
    } else {
      $(".flux").addClass("hidden");
    }
    toggleTierRateGroup("flux-data-in", showAll);
    toggleTierRateGroup("flux-data-out", showAll);
    btn.toggleClass("inc-flux", !showAll);
    includeFlux = showAll;
    recalc();
    return false;
  }

  function toggleShowOcpp() {
    let btn = $(this);
    let showAll = btn.hasClass("inc-ocpp");
    if (showAll) {
      $(".ocpp.hidden").removeClass("hidden");
    } else {
      $(".ocpp").addClass("hidden");
    }
    toggleTierRateGroup("ocpp-chargers", showAll);
    btn.toggleClass("inc-ocpp", !showAll);
    includeOcpp = showAll;
    recalc();
    return false;
  }

  function toggleShowOscp() {
    let btn = $(this);
    let showAll = btn.hasClass("inc-oscp");
    if (showAll) {
      $(".oscp.hidden").removeClass("hidden");
    } else {
      $(".oscp").addClass("hidden");
    }
    toggleTierRateGroup("oscp-cap-groups", showAll);
    toggleTierRateGroup("oscp-cap", showAll);
    btn.toggleClass("inc-oscp", !showAll);
    includeOscp = showAll;
    recalc();
    return false;
  }

  function toggleShowDnp3() {
    let btn = $(this);
    let showAll = btn.hasClass("inc-dnp3");
    if (showAll) {
      $(".dnp3.hidden").removeClass("hidden");
    } else {
      $(".dnp3").addClass("hidden");
    }
    toggleTierRateGroup("dnp3-data-points", showAll);
    btn.toggleClass("inc-dnp3", !showAll);
    includeDnp3 = showAll;
    recalc();
    return false;
  }

  function toggleShowOauth() {
    let btn = $(this);
    let showAll = btn.hasClass("inc-oauth");
    if (showAll) {
      $(".oauth.hidden").removeClass("hidden");
    } else {
      $(".oauth").addClass("hidden");
    }
    toggleTierRateGroup("oauth-client-creds", showAll);
    btn.toggleClass("inc-oauth", !showAll);
    includeOAuth = showAll;
    recalc();
    return false;
  }

  function toggleShowC2C() {
    let btn = $(this);
    let showAll = btn.hasClass("inc-c2c");
    if (showAll) {
      $(".c2c.hidden").removeClass("hidden");
    } else {
      $(".c2c").addClass("hidden");
    }
    toggleTierRateGroup("c2c-data", showAll);
    btn.toggleClass("inc-c2c", !showAll);
    includeC2C = showAll;
    recalc();
    return false;
  }

  /**
   * Add a unit drop-down menu to a form field's input group.
   *
   * The menu goes at the end of the group, or before an element with the `input-group-end` class.
   *
   * @param {HTMLInputElement} field the field, whose `data-unit` attribute holds its selected unit
   * @param {Iterable<String>} units the units to show in the menu
   */
  function addUnitMenu(field, units) {
    const unit = field.dataset.unit;
    const toggle = $(
      '<button class="btn btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">',
    ).text(unit);
    const menu = $('<ul class="dropdown-menu dropdown-menu-end">');
    for (let u of units) {
      const item = $('<button class="dropdown-item" type="button">').attr("data-unit", u).text(u);
      if (u === unit) {
        item.addClass("active").attr("aria-current", "true");
      }
      menu.append($("<li>").append(item));
    }
    const group = $(field).closest(".input-group");
    const end = group.children(".input-group-end").first();
    if (end.length) {
      end.before(toggle, menu);
    } else {
      group.append(toggle, menu);
    }
  }

  /**
   * Select a unit in a form field's unit drop-down menu.
   *
   * @param {HTMLInputElement} field the field
   * @param {String} unit the unit to select
   */
  function selectUnit(field, unit) {
    const group = $(field).closest(".input-group");
    field.dataset.unit = unit;
    group.find(".dropdown-toggle").text(unit);
    group.find(".dropdown-item").each(function () {
      if (this.dataset.unit === unit) {
        $(this).addClass("active").attr("aria-current", "true");
      } else {
        $(this).removeClass("active").removeAttr("aria-current");
      }
    });
  }

  /**
   * Add a unit drop-down menu after each `input.data-size` and `input.power` form field.
   *
   * Each field's `data-unit` attribute holds its selected unit, from the `fieldUnitExponents()`
   * keys. Values in the base unit, bytes or watts, are whole numbers.
   */
  function setupUnitFields() {
    $(form)
      .find("input.data-size, input.power")
      .each(function () {
        const units = fieldUnitExponents(this);
        addUnitMenu(this, units.keys());
        this.step = units.get(this.dataset.unit) === 0 ? "1" : "any";
      });
  }

  /**
   * Handle a unit menu selection, converting the field value to the selected unit.
   */
  function changeUnit() {
    const field = $(this).closest(".input-group").find("input[data-unit]").get(0);
    const units = fieldUnitExponents(field);
    const unit = this.dataset.unit;
    const prevUnit = field.dataset.unit;
    if (unit === prevUnit) {
      return;
    }
    const baseUnit = units.get(unit) === 0;
    if (field.value !== "") {
      let val = shiftDecimal(Number(field.value), units.get(prevUnit) - units.get(unit));
      if (baseUnit) {
        // bytes and watts are whole numbers only
        val = Math.round(val);
      }
      field.value = val;
    }
    field.step = baseUnit ? "1" : "any";
    selectUnit(field, unit);
    recalc();
  }

  /**
   * Set up the instructions wizard modal.
   */
  function setupInstructionsWizard() {
    instrWizForm = document.getElementById("instructions-wizard-form");
    const modal = document.getElementById("instructions-wizard");
    const updateField = instrWizForm.instrWizUpdateCount;
    addUnitMenu(updateField, periodsPerMonth.keys());
    $(instrWizForm).on("click", ".dropdown-item[data-unit]", function () {
      selectUnit(updateField, this.dataset.unit);
      updateInstructionsWizard();
    });
    $(instrWizForm).on("input", "input", updateInstructionsWizard);
    $(instrWizForm).on("submit", function (event) {
      event.preventDefault();
      if (applyInstructionsWizard()) {
        instrWizSavedValues = undefined;
        Modal.getOrCreateInstance(modal).hide();
      }
    });
    modal.addEventListener("show.bs.modal", showInstructionsWizard);
    modal.addEventListener("shown.bs.modal", function () {
      instrWizForm.instrWizNodeCount.select();
    });
    modal.addEventListener("hidden.bs.modal", function () {
      // discard changes when closed without applying them
      if (instrWizSavedValues) {
        restoreInstructionsWizard(instrWizSavedValues);
        instrWizSavedValues = undefined;
      }
    });
  }

  /**
   * Restore the instructions wizard fields.
   *
   * @param {Object} values the field values, from `instructionsWizardValues()`
   */
  function restoreInstructionsWizard(values) {
    instrWizForm.instrWizNodeCount.value = values.nodes;
    instrWizForm.instrWizControlCount.value = values.controls;
    instrWizForm.instrWizUpdateCount.value = values.updates;
    selectUnit(instrWizForm.instrWizUpdateCount, values.period);
    updateInstructionsWizard();
  }

  /**
   * Get the instructions wizard field values.
   *
   * @returns {Object} the field values, with `nodes`, `controls`, `updates`, and `period`
   *                   properties
   */
  function instructionsWizardValues() {
    return {
      nodes: instrWizForm.instrWizNodeCount.value,
      controls: instrWizForm.instrWizControlCount.value,
      updates: instrWizForm.instrWizUpdateCount.value,
      period: instrWizForm.instrWizUpdateCount.dataset.unit,
    };
  }

  /**
   * Prepare the instructions wizard to be shown, limiting its node count to the configured nodes.
   *
   * The node count defaults to the configured nodes, and keeps following them unless a
   * smaller node count is chosen.
   */
  function showInstructionsWizard() {
    const field = instrWizForm.instrWizNodeCount;
    const nodeCount = Math.max(0, Math.floor(configurationNumber("nodeCount")));
    if (field.value === "" || field.value === field.max || Number(field.value) > nodeCount) {
      field.value = nodeCount;
    }
    field.max = nodeCount;
    $(instrWizForm).find(".instr-wiz-node-max").text(numFormat.format(nodeCount));
    instrWizSavedValues = instructionsWizardValues();
    updateInstructionsWizard();
  }

  /**
   * Calculate the instructions wizard result.
   *
   * The instructions are averaged over all the configured nodes, because the configuration form
   * applies the instructions issued / node / month to every node.
   *
   * @returns {Object|undefined} the result, with `nodeCount`, `instrNodeCount`, `total`, and
   *                             `perNode` properties, or `undefined` if a wizard field is invalid
   */
  function instructionsWizardResult() {
    var valid = true;
    $(instrWizForm)
      .find("input:not([readonly])")
      .each(function () {
        const fieldValid = this.value !== "" && this.validity.valid;
        $(this).toggleClass("is-invalid", !fieldValid);
        valid = valid && fieldValid;
      });
    if (!valid) {
      return undefined;
    }
    const nodeCount = Number(instrWizForm.instrWizNodeCount.max);
    const instrNodeCount = Number(instrWizForm.instrWizNodeCount.value);
    const updateField = instrWizForm.instrWizUpdateCount;
    const total =
      instrNodeCount *
      Number(instrWizForm.instrWizControlCount.value) *
      Number(updateField.value) *
      periodsPerMonth.get(updateField.dataset.unit);
    const perNode = nodeCount > 0 ? Number((total / nodeCount).toFixed(2)) : 0;
    return { nodeCount, instrNodeCount, total, perNode };
  }

  /**
   * Update the instructions wizard result fields.
   */
  function updateInstructionsWizard() {
    const result = instructionsWizardResult();
    $(instrWizForm).find("button[type=submit]").prop("disabled", !result);
    const resultField = instrWizForm.instrWizResult;
    const totalText = $("#instrWizTotal");
    if (!result) {
      resultField.value = "";
      totalText.text("");
      return;
    }
    resultField.value = decimalFormat.format(result.perNode);
    const total = countText(result.total, "instruction", "instructions");
    const nodes = countText(result.nodeCount, "node", "nodes");
    if (result.instrNodeCount < result.nodeCount) {
      const instrNodes = countText(result.instrNodeCount, "node", "nodes");
      totalText.text(
        `That is ${total} / month on ${instrNodes}, averaged over the ${nodes} in the cost explorer form.`,
      );
    } else {
      totalText.text(`That is ${total} / month across ${nodes}.`);
    }
  }

  /**
   * Format a count with a singular or plural noun.
   *
   * @param {Number} count the count
   * @param {String} singular the noun to use when `count` is 1
   * @param {String} plural the noun to use otherwise
   * @returns {String} the formatted count and noun
   */
  function countText(count, singular, plural) {
    return `${decimalFormat.format(count)} ${count === 1 ? singular : plural}`;
  }

  /**
   * Apply the instructions wizard result to the configuration form.
   *
   * @returns {boolean} `true` if the result was applied, `false` if a wizard field is invalid
   */
  function applyInstructionsWizard() {
    const result = instructionsWizardResult();
    if (!result) {
      return false;
    }
    configurationNumber("instructionsIssuedPerNodePerMonthCount", result.perNode);
    recalc();
    return true;
  }

  /**
   * Express a data size in the largest data size unit that keeps its value at least 1.
   *
   * @param {Number} bytes the data size, in bytes
   * @returns {Object} the size, with `value` (in whole bytes or to 2 decimal places) and `unit`
   *                   properties
   */
  function dataSize(bytes) {
    var unit = "B";
    for (let [u, exp] of dataSizeUnitExponents) {
      if (bytes >= shiftDecimal(1, exp)) {
        unit = u;
      }
    }
    const value =
      unit === "B"
        ? Math.round(bytes)
        : Number(shiftDecimal(bytes, -dataSizeUnitExponents.get(unit)).toFixed(2));
    return { value, unit };
  }

  /**
   * Format a data size, in the largest data size unit that keeps its value at least 1.
   *
   * @param {Number} bytes the data size, in bytes
   * @returns {String} the formatted size and unit
   */
  function dataSizeText(bytes) {
    const size = dataSize(bytes);
    return `${decimalFormat.format(size.value)} ${size.unit}`;
  }

  /**
   * Validate a wizard form's number fields, marking the invalid ones.
   *
   * Disabled fields, such as those in a disabled fieldset, and fields hidden with their category
   * are not validated.
   *
   * @param {HTMLFormElement} wizForm the wizard form
   * @returns {boolean} `true` if all the enabled number fields are valid
   */
  function validateWizardFields(wizForm) {
    var valid = true;
    $(wizForm)
      .find("input[type=number]")
      .each(function () {
        const field = $(this);
        const fieldValid =
          field.is(":disabled") ||
          field.closest(".hidden").length > 0 ||
          (this.value !== "" && this.validity.valid);
        field.toggleClass("is-invalid", !fieldValid);
        valid = valid && fieldValid;
      });
    return valid;
  }

  /**
   * Get a wizard number field's value, or its default value if it is blank or invalid.
   *
   * @param {HTMLInputElement} field the field
   * @returns {Number} the field value
   */
  function fieldNumberOrDefault(field) {
    return Number(field.value !== "" && field.validity.valid ? field.value : field.defaultValue);
  }

  /**
   * Describe which of a wizard form's tabs have invalid fields, as one may not be shown.
   *
   * @param {HTMLFormElement} wizForm the wizard form
   * @returns {String} the description, or an empty string if no tab has an invalid field
   */
  function invalidWizardTabsText(wizForm) {
    const tabs = $(wizForm)
      .find(".tab-pane")
      .filter(function () {
        return $(this).find(".is-invalid").length > 0;
      })
      .map(function () {
        return $(`[data-bs-target="#${this.id}"]`).text().trim();
      })
      .get();
    return tabs.length > 0
      ? `Correct the highlighted fields on the ${tabs.join(" and ")} tab${tabs.length > 1 ? "s" : ""}.`
      : "";
  }

  /**
   * Set a configuration form data size field, in the largest data size unit that keeps its value
   * at least 1.
   *
   * @param {HTMLInputElement} field the field
   * @param {Number} bytes the data size, in bytes
   */
  function setDataSizeField(field, bytes) {
    const size = dataSize(bytes);
    field.value = size.value;
    field.step = size.unit === "B" ? "1" : "any";
    selectUnit(field, size.unit);
  }

  /**
   * Get the suggested events / day, from a base amount plus an amount for each configured OCPP
   * charger.
   *
   * @returns {Number} the suggested events / day
   */
  function suggestedEventsPerDay() {
    const chargerCount = includeOcpp ? Math.max(0, configurationNumber("ocppChargerCount")) : 0;
    return apiWizEventsPerDay.base + chargerCount * apiWizEventsPerDay.ocppCharger;
  }

  /**
   * Set an events / day field to the suggested events / day, unless it has been changed from a
   * previous suggestion.
   *
   * @param {HTMLInputElement} field the field
   * @returns {Number} the suggested events / day
   */
  function followSuggestedEventsPerDay(field) {
    const eventCount = suggestedEventsPerDay();
    if (field.value === "" || field.value === field.dataset.suggested) {
      field.value = eventCount;
    }
    field.dataset.suggested = String(eventCount);
    return eventCount;
  }

  /**
   * Set up the User API Data wizard modal.
   */
  function setupApiDataWizard() {
    apiWizForm = document.getElementById("api-data-wizard-form");
    const modal = document.getElementById("api-data-wizard");
    addUnitMenu(apiWizForm.apiWizRequestCount, periodsPerMonth.keys());
    addUnitMenu(apiWizForm.apiWizCheckCount, periodsPerMonth.keys());
    addUnitMenu(apiWizForm.apiWizLookback, lookbackHours.keys());
    const wiz = $(apiWizForm);
    wiz.find(".api-wiz-size-request").text(dataSizeText(apiDataSizes.request));
    wiz.find(".api-wiz-size-node").text(dataSizeText(apiDataSizes.node));
    wiz.find(".api-wiz-size-source").text(dataSizeText(apiDataSizes.source));
    wiz.find(".api-wiz-event-base").text(numFormat.format(apiWizEventsPerDay.base));
    wiz.find(".api-wiz-event-ocpp").text(numFormat.format(apiWizEventsPerDay.ocppCharger));
    wiz.on("click", ".dropdown-item[data-unit]", function () {
      selectUnit($(this).closest(".input-group").find("input").get(0), this.dataset.unit);
      updateApiDataWizard();
    });
    wiz.on("input", "input[type=number]", updateApiDataWizard);
    apiWizForm.apiWizEvents.addEventListener("change", function () {
      document.getElementById("apiWizEventFields").disabled = !this.checked;
      updateApiDataWizard();
    });
    wiz.on("submit", function (event) {
      event.preventDefault();
      if (applyApiDataWizard()) {
        apiWizSavedValues = undefined;
        Modal.getOrCreateInstance(modal).hide();
      }
    });
    modal.addEventListener("show.bs.modal", showApiDataWizard);
    modal.addEventListener("shown.bs.modal", function () {
      apiWizForm.apiWizAppCount.select();
    });
    modal.addEventListener("hidden.bs.modal", function () {
      // discard changes when closed without applying them
      if (apiWizSavedValues) {
        restoreApiDataWizard(apiWizSavedValues);
        apiWizSavedValues = undefined;
      }
    });
  }

  /**
   * Restore the User API Data wizard fields.
   *
   * @param {Object} values the field values, from `apiDataWizardValues()`
   */
  function restoreApiDataWizard(values) {
    const f = apiWizForm;
    f.apiWizAppCount.value = values.apps;
    f.apiWizRequestCount.value = values.requests;
    selectUnit(f.apiWizRequestCount, values.requestPeriod);
    f.apiWizNodeCount.value = values.nodes;
    f.apiWizSourceCount.value = values.sources;
    f.apiWizEvents.checked = values.events;
    document.getElementById("apiWizEventFields").disabled = !values.events;
    f.apiWizEventCount.value = values.eventCount;
    f.apiWizCheckCount.value = values.checks;
    selectUnit(f.apiWizCheckCount, values.checkPeriod);
    f.apiWizLookback.value = values.lookback;
    selectUnit(f.apiWizLookback, values.lookbackUnit);
    updateApiDataWizard();
  }

  /**
   * Get the User API Data wizard field values.
   *
   * @returns {Object} the field values
   */
  function apiDataWizardValues() {
    const f = apiWizForm;
    return {
      apps: f.apiWizAppCount.value,
      requests: f.apiWizRequestCount.value,
      requestPeriod: f.apiWizRequestCount.dataset.unit,
      nodes: f.apiWizNodeCount.value,
      sources: f.apiWizSourceCount.value,
      events: f.apiWizEvents.checked,
      eventCount: f.apiWizEventCount.value,
      checks: f.apiWizCheckCount.value,
      checkPeriod: f.apiWizCheckCount.dataset.unit,
      lookback: f.apiWizLookback.value,
      lookbackUnit: f.apiWizLookback.dataset.unit,
    };
  }

  /**
   * Prepare the User API Data wizard to be shown, following the configuration form.
   *
   * The wizard opens on its Apps tab. The nodes / request default to the configured nodes, and
   * keep following them unless a smaller count is chosen. The sources / request are limited to
   * the configured sources. The events / day keep following the suggested count, from the
   * configured OCPP chargers, until changed.
   */
  function showApiDataWizard() {
    const f = apiWizForm;
    const wiz = $(f);
    Tab.getOrCreateInstance(document.getElementById("api-wiz-apps-tab")).show();

    const nodeCount = Math.max(0, Math.floor(configurationNumber("nodeCount")));
    const nodeField = f.apiWizNodeCount;
    if (
      nodeField.value === "" ||
      nodeField.value === nodeField.max ||
      Number(nodeField.value) > nodeCount
    ) {
      nodeField.value = nodeCount;
    }
    nodeField.max = nodeCount;
    wiz.find(".api-wiz-node-max").text(numFormat.format(nodeCount));
    wiz.find(".api-wiz-node-max-text").text(countText(nodeCount, "node", "nodes"));

    const sourceCount = Math.max(
      0,
      Math.floor(nodeCount * configurationNumber("sourcesPerNodeCount")),
    );
    const sourceField = f.apiWizSourceCount;
    if (Number(sourceField.value) > sourceCount) {
      sourceField.value = sourceCount;
    }
    sourceField.max = sourceCount;
    wiz.find(".api-wiz-source-max").text(numFormat.format(sourceCount));
    wiz.find(".api-wiz-source-max-text").text(countText(sourceCount, "source", "sources"));

    const eventCount = followSuggestedEventsPerDay(f.apiWizEventCount);
    wiz.find(".api-wiz-event-default").text(numFormat.format(eventCount));

    apiWizSavedValues = apiDataWizardValues();
    updateApiDataWizard();
  }

  /**
   * Calculate the User API Data wizard result.
   *
   * Every check for events reads all the events in its look-back, so each app reads each event
   * once for every check in the look-back, and at least once.
   *
   * @returns {Object|undefined} the result, with `appCount`, `requestCount`, `requestSize`,
   *                             `requestBytes`, `eventCount`, `eventReads` (per app),
   *                             `eventBytes`, and `total` properties, or `undefined` if a wizard
   *                             field is invalid
   */
  function apiDataWizardResult() {
    if (!validateWizardFields(apiWizForm)) {
      return undefined;
    }
    const f = apiWizForm;
    const appCount = Number(f.apiWizAppCount.value);
    const requestField = f.apiWizRequestCount;
    const requestCount =
      appCount * Number(requestField.value) * periodsPerMonth.get(requestField.dataset.unit);
    const requestSize =
      apiDataSizes.request +
      Number(f.apiWizNodeCount.value) * apiDataSizes.node +
      Number(f.apiWizSourceCount.value) * apiDataSizes.source;
    const requestBytes = requestCount * requestSize;

    var eventCount = 0;
    var eventReads = 0;
    if (f.apiWizEvents.checked) {
      const checkField = f.apiWizCheckCount;
      const checksPerMonth =
        Number(checkField.value) * periodsPerMonth.get(checkField.dataset.unit);
      eventCount = Number(f.apiWizEventCount.value) * periodsPerMonth.get("Day");
      if (checksPerMonth > 0) {
        const checkHours = periodsPerMonth.get("Hour") / checksPerMonth;
        const lookbackField = f.apiWizLookback;
        const lookback =
          Number(lookbackField.value) * lookbackHours.get(lookbackField.dataset.unit);
        eventReads = Math.max(1, lookback / checkHours);
      }
    }
    const eventBytes = appCount * eventCount * eventReads * apiDataSizes.event;

    return {
      appCount,
      requestCount,
      requestSize,
      requestBytes,
      eventCount,
      eventReads,
      eventBytes,
      total: requestBytes + eventBytes,
    };
  }

  /**
   * Update the User API Data wizard result fields.
   */
  function updateApiDataWizard() {
    const result = apiDataWizardResult();
    const f = apiWizForm;
    $(f).find("button[type=submit]").prop("disabled", !result);
    const totalText = $("#apiWizTotal");
    if (!result) {
      f.apiWizRequestSize.value = "";
      f.apiWizResult.value = "";
      totalText.text(invalidWizardTabsText(f));
      return;
    }
    f.apiWizRequestSize.value = dataSizeText(result.requestSize);
    f.apiWizResult.value = dataSizeText(result.total);
    const requests = countText(Math.round(result.requestCount), "request", "requests");
    // the sizes only break the total down, so they are left out when there is only one part
    var text = `That is ${requests} / month`;
    if (f.apiWizEvents.checked) {
      const events = countText(Math.round(result.eventCount), "event", "events");
      const reads =
        result.eventReads === 1 ? "once" : countText(result.eventReads, "time", "times");
      const apps = result.appCount === 1 ? "" : ` by each of the ${result.appCount} apps`;
      text += ` (${dataSizeText(result.requestBytes)})`;
      text += `, plus ${events} / month read ${reads}${apps} (${dataSizeText(result.eventBytes)})`;
    }
    totalText.text(`${text}.`);
  }

  /**
   * Apply the User API Data wizard result to the configuration form, in the largest data size
   * unit that keeps its value at least 1.
   *
   * Its events / day are shared with the SolarFlux Data Out wizard, so the two agree.
   *
   * @returns {boolean} `true` if the result was applied, `false` if a wizard field is invalid
   */
  function applyApiDataWizard() {
    const result = apiDataWizardResult();
    if (!result) {
      return false;
    }
    setDataSizeField(form.userApiData, result.total);
    if (apiWizForm.apiWizEvents.checked) {
      fluxOutWizForm.fluxOutWizEventCount.value = apiWizForm.apiWizEventCount.value;
    }
    recalc();
    return true;
  }

  /**
   * Estimate the size of a datum published to SolarFlux.
   *
   * @param {Number} propertyCount the properties in the datum
   * @returns {Number} the estimated size, in bytes
   */
  function fluxDatumSize(propertyCount) {
    return fluxMessageSizes.datum + propertyCount * fluxMessageSizes.property;
  }

  /**
   * Set up the SolarFlux Data In wizard modal.
   */
  function setupFluxInWizard() {
    fluxInWizForm = document.getElementById("flux-in-wizard-form");
    const modal = document.getElementById("flux-in-wizard");
    const wiz = $(fluxInWizForm);
    wiz.find(".flux-wiz-size-datum").text(dataSizeText(fluxMessageSizes.datum));
    wiz.find(".flux-wiz-size-property").text(dataSizeText(fluxMessageSizes.property));
    wiz.on("input", "input[type=number]", updateFluxInWizard);
    wiz.on("submit", function (event) {
      event.preventDefault();
      if (applyFluxInWizard()) {
        fluxInWizSavedValues = undefined;
        Modal.getOrCreateInstance(modal).hide();
      }
    });
    modal.addEventListener("show.bs.modal", showFluxInWizard);
    modal.addEventListener("shown.bs.modal", function () {
      fluxInWizForm.fluxInWizNodeCount.select();
    });
    modal.addEventListener("hidden.bs.modal", function () {
      // discard changes when closed without applying them
      if (fluxInWizSavedValues) {
        restoreFluxInWizard(fluxInWizSavedValues);
        fluxInWizSavedValues = undefined;
      }
    });
  }

  /**
   * Restore the SolarFlux Data In wizard fields.
   *
   * @param {Object} values the field values, from `fluxInWizardValues()`
   */
  function restoreFluxInWizard(values) {
    const f = fluxInWizForm;
    f.fluxInWizNodeCount.value = values.nodes;
    f.fluxInWizSourceCount.value = values.sources;
    f.fluxInWizDatumCount.value = values.datum;
    f.fluxInWizPropCount.value = values.props;
    updateFluxInWizard();
  }

  /**
   * Get the SolarFlux Data In wizard field values.
   *
   * @returns {Object} the field values, with `nodes`, `sources`, `datum`, and `props` properties
   */
  function fluxInWizardValues() {
    const f = fluxInWizForm;
    return {
      nodes: f.fluxInWizNodeCount.value,
      sources: f.fluxInWizSourceCount.value,
      datum: f.fluxInWizDatumCount.value,
      props: f.fluxInWizPropCount.value,
    };
  }

  /**
   * Make the SolarFlux Data In wizard fields follow the configuration form.
   *
   * The nodes and the sources / node default to the configured ones, and keep following them
   * unless smaller counts are chosen. The datum / source / hour and the properties / datum keep
   * following the configured ones until changed.
   */
  function followFluxInWizard() {
    const f = fluxInWizForm;
    const wiz = $(f);

    const nodeCount = Math.max(0, Math.floor(configurationNumber("nodeCount")));
    const nodeField = f.fluxInWizNodeCount;
    if (
      nodeField.value === "" ||
      nodeField.value === nodeField.max ||
      Number(nodeField.value) > nodeCount
    ) {
      nodeField.value = nodeCount;
    }
    nodeField.max = nodeCount;
    wiz.find(".flux-in-wiz-node-max").text(numFormat.format(nodeCount));
    wiz.find(".flux-in-wiz-node-max-text").text(countText(nodeCount, "node", "nodes"));

    const sourceCount = Math.max(0, configurationNumber("sourcesPerNodeCount"));
    const sourceField = f.fluxInWizSourceCount;
    if (
      sourceField.value === "" ||
      sourceField.value === sourceField.max ||
      Number(sourceField.value) > sourceCount
    ) {
      sourceField.value = sourceCount;
    }
    sourceField.max = sourceCount;
    wiz.find(".flux-in-wiz-source-max").text(decimalFormat.format(sourceCount));
    wiz.find(".flux-in-wiz-source-max-text").text(countText(sourceCount, "source", "sources"));

    for (let [fieldName, key, cls] of [
      ["fluxInWizDatumCount", "datumPerSourcePerHourCount", ".flux-in-wiz-datum-default"],
      ["fluxInWizPropCount", "propertiesPerDatumCount", ".flux-in-wiz-prop-default"],
    ]) {
      const field = f[fieldName];
      const suggested = String(Math.max(0, configurationNumber(key)));
      if (field.value === "" || field.value === field.dataset.suggested) {
        field.value = suggested;
      }
      field.dataset.suggested = suggested;
      wiz.find(cls).text(decimalFormat.format(Number(suggested)));
    }
  }

  /**
   * Prepare the SolarFlux Data In wizard to be shown, following the configuration form.
   */
  function showFluxInWizard() {
    followFluxInWizard();
    fluxInWizSavedValues = fluxInWizardValues();
    updateFluxInWizard();
  }

  /**
   * Calculate the SolarFlux Data In wizard result.
   *
   * @returns {Object|undefined} the result, with `datumCount`, `datumSize`, and `total`
   *                             properties, or `undefined` if a wizard field is invalid
   */
  function fluxInWizardResult() {
    if (!validateWizardFields(fluxInWizForm)) {
      return undefined;
    }
    const f = fluxInWizForm;
    const datumCount =
      Number(f.fluxInWizNodeCount.value) *
      Number(f.fluxInWizSourceCount.value) *
      Number(f.fluxInWizDatumCount.value) *
      periodsPerMonth.get("Hour");
    const datumSize = fluxDatumSize(Number(f.fluxInWizPropCount.value));
    return { datumCount, datumSize, total: datumCount * datumSize };
  }

  /**
   * Update the SolarFlux Data In wizard result fields.
   */
  function updateFluxInWizard() {
    const result = fluxInWizardResult();
    const f = fluxInWizForm;
    $(f).find("button[type=submit]").prop("disabled", !result);
    const totalText = $("#fluxInWizTotal");
    if (!result) {
      f.fluxInWizDatumSize.value = "";
      f.fluxInWizResult.value = "";
      totalText.text("");
      return;
    }
    f.fluxInWizDatumSize.value = dataSizeText(result.datumSize);
    f.fluxInWizResult.value = dataSizeText(result.total);
    totalText.text(
      `That is ${countText(Math.round(result.datumCount), "datum", "datum")} / month.`,
    );
  }

  /**
   * Apply the SolarFlux Data In wizard result to the configuration form, in the largest data size
   * unit that keeps its value at least 1.
   *
   * @returns {boolean} `true` if the result was applied, `false` if a wizard field is invalid
   */
  function applyFluxInWizard() {
    const result = fluxInWizardResult();
    if (!result) {
      return false;
    }
    setDataSizeField(form.fluxDataIn, result.total);
    recalc();
    return true;
  }

  /**
   * Estimate the datum published to SolarFlux, that apps can subscribe to.
   *
   * The datum nodes publish come from the configured SolarFlux Data In, counted at the size of
   * the SolarFlux Data In wizard's datum. When OCPP is shown, the datum SolarNetwork publishes for
   * the configured OCPP chargers are added, and when Cloud Integrations is shown, the datum it
   * publishes for the SolarFlux Data Out wizard's published streams.
   *
   * @returns {Object} the datum, with `nodeCount`, `nodeBytes`, `nodeDatumSize`, `chargerCount`,
   *                   `ocppCount`, `ocppBytes`, the `withC2cDatumPublished()` properties,
   *                   `count`, and `bytes` properties
   */
  function fluxDatumPublished() {
    followFluxInWizard();
    const propField = fluxInWizForm.fluxInWizPropCount;
    const props =
      propField.value !== "" && propField.validity.valid
        ? Number(propField.value)
        : Math.max(0, configurationNumber("propertiesPerDatumCount"));
    const nodeDatumSize = fluxDatumSize(props);
    const nodeBytes = configurationBytes("fluxDataIn");
    const nodeCount = nodeDatumSize > 0 ? nodeBytes / nodeDatumSize : 0;
    const chargerCount = includeOcpp ? Math.max(0, configurationNumber("ocppChargerCount")) : 0;
    const ocppCount = chargerCount * fluxOcppChargerDatum.perHour * periodsPerMonth.get("Hour");
    const ocppBytes = ocppCount * fluxDatumSize(fluxOcppChargerDatum.properties);
    return withC2cDatumPublished({
      nodeCount,
      nodeBytes,
      nodeDatumSize,
      chargerCount,
      ocppCount,
      ocppBytes,
    });
  }

  /**
   * Add the datum Cloud Integrations publishes to SolarFlux to the datum published.
   *
   * When Cloud Integrations is shown, the SolarFlux Data Out wizard's published streams are each
   * counted at the Cloud Integrations Data wizard's datum / stream / hour and properties / datum.
   *
   * @param {Object} published the datum published, from `fluxDatumPublished()`, whose node and
   *                           OCPP properties are kept
   * @returns {Object} a copy of `published` with `c2cStreamCount`, `c2cDatumPerHour`,
   *                   `c2cProperties`, `c2cCount`, and `c2cBytes` properties, and `count` and
   *                   `bytes` totals that include them
   */
  function withC2cDatumPublished(published) {
    const streamField = fluxOutWizForm.fluxOutWizC2cStreamCount;
    const c2cStreamCount =
      includeC2C && streamField.value !== "" && streamField.validity.valid
        ? Number(streamField.value)
        : 0;
    const c2cDatumPerHour = fieldNumberOrDefault(c2cWizForm.c2cWizDatumCount);
    const c2cProperties = fieldNumberOrDefault(c2cWizForm.c2cWizPropCount);
    const c2cCount = c2cStreamCount * c2cDatumPerHour * periodsPerMonth.get("Hour");
    const c2cBytes = c2cCount * fluxDatumSize(c2cProperties);
    return Object.assign({}, published, {
      c2cStreamCount,
      c2cDatumPerHour,
      c2cProperties,
      c2cCount,
      c2cBytes,
      count: published.nodeCount + published.ocppCount + c2cCount,
      bytes: published.nodeBytes + published.ocppBytes + c2cBytes,
    });
  }

  /**
   * Set up the SolarFlux Data Out wizard modal.
   */
  function setupFluxOutWizard() {
    fluxOutWizForm = document.getElementById("flux-out-wizard-form");
    const modal = document.getElementById("flux-out-wizard");
    const wiz = $(fluxOutWizForm);
    wiz.find(".flux-wiz-size-event").text(dataSizeText(fluxMessageSizes.event));
    wiz.find(".flux-out-wiz-event-base").text(numFormat.format(apiWizEventsPerDay.base));
    wiz.find(".flux-out-wiz-event-ocpp").text(numFormat.format(apiWizEventsPerDay.ocppCharger));
    wiz.on("input", "input[type=number]", updateFluxOutWizard);
    for (let [switchName, fieldsetId] of [
      ["fluxOutWizDatum", "fluxOutWizDatumFields"],
      ["fluxOutWizEvents", "fluxOutWizEventFields"],
    ]) {
      fluxOutWizForm[switchName].addEventListener("change", function () {
        document.getElementById(fieldsetId).disabled = !this.checked;
        updateFluxOutWizard();
      });
    }
    wiz.on("submit", function (event) {
      event.preventDefault();
      if (applyFluxOutWizard()) {
        fluxOutWizSavedValues = undefined;
        Modal.getOrCreateInstance(modal).hide();
      }
    });
    modal.addEventListener("show.bs.modal", showFluxOutWizard);
    modal.addEventListener("shown.bs.modal", function () {
      const field = fluxOutWizForm.fluxOutWizDatum.checked
        ? fluxOutWizForm.fluxOutWizDatumAppCount
        : fluxOutWizForm.fluxOutWizDatum;
      field.focus();
      if (field.select) {
        field.select();
      }
    });
    modal.addEventListener("hidden.bs.modal", function () {
      // discard changes when closed without applying them
      if (fluxOutWizSavedValues) {
        restoreFluxOutWizard(fluxOutWizSavedValues);
        fluxOutWizSavedValues = undefined;
      }
    });
  }

  /**
   * Restore the SolarFlux Data Out wizard fields.
   *
   * @param {Object} values the field values, from `fluxOutWizardValues()`
   */
  function restoreFluxOutWizard(values) {
    const f = fluxOutWizForm;
    f.fluxOutWizDatum.checked = values.datum;
    document.getElementById("fluxOutWizDatumFields").disabled = !values.datum;
    f.fluxOutWizC2cStreamCount.value = values.c2cStreams;
    f.fluxOutWizDatumAppCount.value = values.datumApps;
    f.fluxOutWizDatumShare.value = values.datumShare;
    f.fluxOutWizEvents.checked = values.events;
    document.getElementById("fluxOutWizEventFields").disabled = !values.events;
    f.fluxOutWizEventAppCount.value = values.eventApps;
    f.fluxOutWizEventCount.value = values.eventCount;
    f.fluxOutWizEventShare.value = values.eventShare;
    updateFluxOutWizard();
  }

  /**
   * Get the SolarFlux Data Out wizard field values.
   *
   * @returns {Object} the field values
   */
  function fluxOutWizardValues() {
    const f = fluxOutWizForm;
    return {
      datum: f.fluxOutWizDatum.checked,
      c2cStreams: f.fluxOutWizC2cStreamCount.value,
      datumApps: f.fluxOutWizDatumAppCount.value,
      datumShare: f.fluxOutWizDatumShare.value,
      events: f.fluxOutWizEvents.checked,
      eventApps: f.fluxOutWizEventAppCount.value,
      eventCount: f.fluxOutWizEventCount.value,
      eventShare: f.fluxOutWizEventShare.value,
    };
  }

  /**
   * Prepare the SolarFlux Data Out wizard to be shown, following the configuration form.
   *
   * The wizard opens on its Datum tab. The datum published follow the configured SolarFlux Data
   * In and OCPP chargers, and the Cloud Integrations Data wizard's datum / stream / hour. The
   * events / day keep following the suggested count until changed.
   */
  function showFluxOutWizard() {
    const f = fluxOutWizForm;
    const wiz = $(f);
    Tab.getOrCreateInstance(document.getElementById("flux-out-wiz-datum-tab")).show();

    fluxOutWizPublished = fluxDatumPublished();

    const eventCount = followSuggestedEventsPerDay(f.fluxOutWizEventCount);
    wiz.find(".flux-out-wiz-event-default").text(numFormat.format(eventCount));

    fluxOutWizSavedValues = fluxOutWizardValues();
    updateFluxOutWizard();
  }

  /**
   * Show the datum published in the SolarFlux Data Out wizard, with where they come from.
   *
   * @param {Object} published the datum published, from `fluxDatumPublished()`
   */
  function updateFluxOutWizardPublished(published) {
    const f = fluxOutWizForm;
    $(f).find(".flux-out-wiz-c2c-datum").text(decimalFormat.format(published.c2cDatumPerHour));
    $(f).find(".flux-out-wiz-c2c-props").text(decimalFormat.format(published.c2cProperties));
    f.fluxOutWizDatumAvailable.value =
      `${countText(Math.round(published.count), "datum", "datum")} / month` +
      (published.bytes > 0 ? ` (${dataSizeText(published.bytes)})` : "");
    const parts = [];
    if (published.nodeBytes > 0) {
      parts.push(
        `From the SolarFlux Data In in the cost explorer form, at about ` +
          `${dataSizeText(published.nodeDatumSize)} per datum`,
      );
    }
    if (published.chargerCount > 0) {
      const chargers = countText(published.chargerCount, "OCPP charger", "OCPP chargers");
      parts.push(
        `${countText(Math.round(published.ocppCount), "datum", "datum")} ` +
          `(${dataSizeText(published.ocppBytes)}) for the ${chargers} in the cost explorer ` +
          `form, at about ${decimalFormat.format(fluxOcppChargerDatum.perHour)} datum / charger / hour`,
      );
    }
    if (published.c2cStreamCount > 0) {
      const streams = countText(
        published.c2cStreamCount,
        "Cloud Integrations stream",
        "Cloud Integrations streams",
      );
      parts.push(
        `${countText(Math.round(published.c2cCount), "datum", "datum")} ` +
          `(${dataSizeText(published.c2cBytes)}) for the ${streams} published, at ` +
          `${decimalFormat.format(published.c2cDatumPerHour)} datum / stream / hour`,
      );
    }
    var help = parts.length > 0 ? `${parts.join(", plus ")}.` : "";
    if (published.nodeBytes <= 0) {
      help +=
        `${help ? " " : ""}The datum from nodes come from the SolarFlux Data In in the cost ` +
        `explorer form, so set it first, for example with its wizard.`;
    }
    $("#fluxOutWizDatumAvailableHelp").text(help);
  }

  /**
   * Calculate the SolarFlux Data Out wizard result.
   *
   * Each subscribing app receives its own copy of every datum and event it subscribes to.
   *
   * @returns {Object|undefined} the result, with `parts` (each with `noun`, `appCount`,
   *                             `countPerApp`, and `bytesPerApp` properties) and `total`
   *                             properties, or `undefined` if a wizard field is invalid
   */
  function fluxOutWizardResult() {
    if (!validateWizardFields(fluxOutWizForm)) {
      return undefined;
    }
    const f = fluxOutWizForm;
    const published = withC2cDatumPublished(fluxOutWizPublished || fluxDatumPublished());
    const parts = [];
    if (f.fluxOutWizDatum.checked) {
      const share = Number(f.fluxOutWizDatumShare.value) / 100;
      parts.push({
        noun: ["datum", "datum"],
        appCount: Number(f.fluxOutWizDatumAppCount.value),
        countPerApp: published.count * share,
        bytesPerApp: published.bytes * share,
      });
    }
    if (f.fluxOutWizEvents.checked) {
      const share = Number(f.fluxOutWizEventShare.value) / 100;
      const countPerApp = Number(f.fluxOutWizEventCount.value) * periodsPerMonth.get("Day") * share;
      parts.push({
        noun: ["event", "events"],
        appCount: Number(f.fluxOutWizEventAppCount.value),
        countPerApp,
        bytesPerApp: countPerApp * fluxMessageSizes.event,
      });
    }
    const total = parts.reduce((sum, part) => sum + part.appCount * part.bytesPerApp, 0);
    return { parts, total };
  }

  /**
   * Update the SolarFlux Data Out wizard result fields.
   */
  function updateFluxOutWizard() {
    fluxOutWizPublished = withC2cDatumPublished(fluxOutWizPublished || fluxDatumPublished());
    updateFluxOutWizardPublished(fluxOutWizPublished);
    const result = fluxOutWizardResult();
    const f = fluxOutWizForm;
    $(f).find("button[type=submit]").prop("disabled", !result);
    const totalText = $("#fluxOutWizTotal");
    if (!result) {
      f.fluxOutWizResult.value = "";
      totalText.text(invalidWizardTabsText(f));
      return;
    }
    f.fluxOutWizResult.value = dataSizeText(result.total);
    if (result.parts.length < 1) {
      totalText.text("No apps subscribe.");
      return;
    }
    // the sizes only break the total down, so they are left out when they would repeat it
    const parts = result.parts.map((part) => {
      var text = `${countText(Math.round(part.countPerApp), ...part.noun)} / month`;
      if (result.parts.length > 1 || part.appCount !== 1) {
        text += ` (${dataSizeText(part.bytesPerApp)})`;
      }
      if (part.appCount !== 1) {
        text += ` to each of the ${countText(part.appCount, "app", "apps")}`;
      }
      return text;
    });
    totalText.text(`That is ${parts.join(", plus ")}.`);
  }

  /**
   * Apply the SolarFlux Data Out wizard result to the configuration form, in the largest data
   * size unit that keeps its value at least 1.
   *
   * Its events / day are shared with the User API Data wizard, so the two agree.
   *
   * @returns {boolean} `true` if the result was applied, `false` if a wizard field is invalid
   */
  function applyFluxOutWizard() {
    const result = fluxOutWizardResult();
    if (!result) {
      return false;
    }
    setDataSizeField(form.fluxDataOut, result.total);
    if (fluxOutWizForm.fluxOutWizEvents.checked) {
      apiWizForm.apiWizEventCount.value = fluxOutWizForm.fluxOutWizEventCount.value;
    }
    recalc();
    return true;
  }

  /**
   * Set up the Cloud Integrations Data wizard modal.
   */
  function setupC2cWizard() {
    c2cWizForm = document.getElementById("c2c-wizard-form");
    const modal = document.getElementById("c2c-wizard");
    const wiz = $(c2cWizForm);
    wiz.find(".c2c-wiz-size-device").text(dataSizeText(c2cDataSizes.deviceDatum));
    wiz.find(".c2c-wiz-size-sma").text(dataSizeText(c2cDataSizes.smaDatum));
    wiz.find(".c2c-wiz-size-weather").text(dataSizeText(c2cDataSizes.weatherPoll));
    wiz.find(".c2c-wiz-size-forecast").text(dataSizeText(c2cDataSizes.forecastPoll));
    wiz
      .find(".c2c-wiz-forecast-streams")
      .text(numFormat.format(Math.round(c2cDataSizes.forecastPoll / c2cDataSizes.weatherPoll)));
    wiz.find(".c2c-wiz-rake-device").text(decimalFormat.format(c2cRakeDaysPerRun.device));
    wiz.find(".c2c-wiz-rake-sma").text(decimalFormat.format(c2cRakeDaysPerRun.sma));
    wiz.on("input", "input[type=number]", updateC2cWizard);
    wiz.on("submit", function (event) {
      event.preventDefault();
      if (applyC2cWizard()) {
        c2cWizSavedValues = undefined;
        Modal.getOrCreateInstance(modal).hide();
      }
    });
    modal.addEventListener("show.bs.modal", showC2cWizard);
    modal.addEventListener("shown.bs.modal", function () {
      c2cWizForm.c2cWizStreamCount.select();
    });
    modal.addEventListener("hidden.bs.modal", function () {
      // discard changes when closed without applying them
      if (c2cWizSavedValues) {
        restoreC2cWizard(c2cWizSavedValues);
        c2cWizSavedValues = undefined;
      }
    });
  }

  /**
   * Restore the Cloud Integrations Data wizard fields.
   *
   * @param {Object} values the field values, from `c2cWizardValues()`
   */
  function restoreC2cWizard(values) {
    const f = c2cWizForm;
    f.c2cWizStreamCount.value = values.streams;
    f.c2cWizSmaStreamCount.value = values.smaStreams;
    f.c2cWizDatumCount.value = values.datum;
    f.c2cWizPropCount.value = values.props;
    f.c2cWizRakeCount.value = values.rakes;
    f.c2cWizWeatherCount.value = values.weatherStreams;
    f.c2cWizPollMinutes.value = values.pollMinutes;
    updateC2cWizard();
  }

  /**
   * Get the Cloud Integrations Data wizard field values.
   *
   * @returns {Object} the field values
   */
  function c2cWizardValues() {
    const f = c2cWizForm;
    return {
      streams: f.c2cWizStreamCount.value,
      smaStreams: f.c2cWizSmaStreamCount.value,
      datum: f.c2cWizDatumCount.value,
      props: f.c2cWizPropCount.value,
      rakes: f.c2cWizRakeCount.value,
      weatherStreams: f.c2cWizWeatherCount.value,
      pollMinutes: f.c2cWizPollMinutes.value,
    };
  }

  /**
   * Prepare the Cloud Integrations Data wizard to be shown.
   */
  function showC2cWizard() {
    c2cWizSavedValues = c2cWizardValues();
    updateC2cWizard();
  }

  /**
   * Calculate the Cloud Integrations Data wizard result.
   *
   * Polling fetches each device datum once, as device systems return only new data, but SMA
   * returns whole days, so each poll fetches the day so far: on average, each SMA datum is
   * fetched by half the polls in a day, and at least once. Each rake task fetches its days of
   * data once a day. Weather and irradiance systems return the latest data on every poll.
   *
   * Every stream stores its datum / stream / hour, each with the properties / datum.
   *
   * @returns {Object|undefined} the result, with `parts` (each with `noun`, `count`, `fetches`
   *                             (for datum only), and `bytes` properties), `datumPerHour` and
   *                             `propertiesPerHour` (stored), and `total` properties, or
   *                             `undefined` if a wizard field is invalid
   */
  function c2cWizardResult() {
    if (!validateWizardFields(c2cWizForm)) {
      return undefined;
    }
    const f = c2cWizForm;
    const datumPerStreamPerHour = Number(f.c2cWizDatumCount.value);
    const datumPerStream = datumPerStreamPerHour * periodsPerMonth.get("Hour");
    const rakeCount = Number(f.c2cWizRakeCount.value);
    const pollsPerDay = (24 * 60) / Number(f.c2cWizPollMinutes.value);
    const parts = [];

    const streamCount = Number(f.c2cWizStreamCount.value);
    if (streamCount > 0) {
      const count = streamCount * datumPerStream;
      const fetches = 1 + rakeCount * c2cRakeDaysPerRun.device;
      parts.push({
        noun: ["datum", "datum"],
        count,
        fetches,
        bytes: count * fetches * c2cDataSizes.deviceDatum,
      });
    }

    const smaStreamCount = Number(f.c2cWizSmaStreamCount.value);
    if (smaStreamCount > 0) {
      const count = smaStreamCount * datumPerStream;
      const fetches = Math.max(1, pollsPerDay / 2) + rakeCount * c2cRakeDaysPerRun.sma;
      parts.push({
        noun: ["SMA datum", "SMA datum"],
        count,
        fetches,
        bytes: count * fetches * c2cDataSizes.smaDatum,
      });
    }

    const weatherCount = Number(f.c2cWizWeatherCount.value);
    if (weatherCount > 0) {
      const count = weatherCount * pollsPerDay * periodsPerMonth.get("Day");
      parts.push({
        noun: ["weather or irradiance poll", "weather and irradiance polls"],
        count,
        bytes: count * c2cDataSizes.weatherPoll,
      });
    }

    const datumPerHour = (streamCount + smaStreamCount + weatherCount) * datumPerStreamPerHour;
    const propertiesPerHour = datumPerHour * Number(f.c2cWizPropCount.value);
    const total = parts.reduce((sum, part) => sum + part.bytes, 0);
    return { parts, datumPerHour, propertiesPerHour, total };
  }

  /**
   * Describe the Cloud Integrations datum stored per month.
   *
   * @param {Object} stored the datum stored, with `datumPerHour` and `propertiesPerHour`
   *                        properties
   * @returns {String} the description
   */
  function c2cDatumStoredText(stored) {
    const hours = periodsPerMonth.get("Hour");
    const datum = countText(Math.round(stored.datumPerHour * hours), "datum", "datum");
    const props = countText(Math.round(stored.propertiesPerHour * hours), "property", "properties");
    return `${datum} / month (${props})`;
  }

  /**
   * Update the Cloud Integrations Data wizard result fields.
   */
  function updateC2cWizard() {
    const result = c2cWizardResult();
    const f = c2cWizForm;
    $(f).find("button[type=submit]").prop("disabled", !result);
    const totalText = $("#c2cWizTotal");
    if (!result) {
      f.c2cWizDatumStored.value = "";
      f.c2cWizResult.value = "";
      totalText.text("");
      return;
    }
    f.c2cWizDatumStored.value = c2cDatumStoredText(result);
    f.c2cWizResult.value = dataSizeText(result.total);
    if (result.parts.length < 1) {
      totalText.text("No datum streams are collected.");
      return;
    }
    // the sizes only break the total down, so they are left out when there is only one part
    const parts = result.parts.map((part) => {
      var text = `${countText(Math.round(part.count), ...part.noun)} / month`;
      if (part.fetches !== undefined) {
        const fetches = part.fetches === 1 ? "once" : `${decimalFormat.format(part.fetches)} times`;
        text += `, each fetched ${fetches}`;
      }
      if (result.parts.length > 1) {
        text += ` (${dataSizeText(part.bytes)})`;
      }
      return text;
    });
    totalText.text(`That is ${parts.join(", plus ")}.`);
  }

  /**
   * Apply the Cloud Integrations Data wizard result to the configuration form, in the largest data
   * size unit that keeps its value at least 1.
   *
   * The datum stored are kept too, to add to the Properties Posted and Datum Days Stored, until the
   * Cloud Integrations Data is entered directly.
   *
   * @returns {boolean} `true` if the result was applied, `false` if a wizard field is invalid
   */
  function applyC2cWizard() {
    const result = c2cWizardResult();
    if (!result) {
      return false;
    }
    setDataSizeField(form.c2cData, result.total);
    c2cWizApplied = Object.freeze({
      datumPerHour: result.datumPerHour,
      propertiesPerHour: result.propertiesPerHour,
    });
    updateC2cDataWizardNote();
    recalc();
    return true;
  }

  /**
   * Forget the Cloud Integrations Data wizard's datum stored, because the Cloud Integrations Data
   * has been entered directly.
   */
  function clearC2cWizardApplied() {
    if (!c2cWizApplied) {
      return;
    }
    c2cWizApplied = undefined;
    updateC2cDataWizardNote();
  }

  /**
   * Show, under the Cloud Integrations Data field, the datum stored that the Cloud Integrations
   * Data wizard adds to the Properties Posted and Datum Days Stored, if any.
   */
  function updateC2cDataWizardNote() {
    const note = $("#c2cDataWizardNote");
    if (!c2cWizApplied || c2cWizApplied.datumPerHour <= 0) {
      note.addClass("hidden").text("");
      return;
    }
    note
      .text(
        `From the wizard, which also adds its ${c2cDatumStoredText(c2cWizApplied)} to the ` +
          `Properties Posted and Datum Days Stored.`,
      )
      .removeClass("hidden");
  }

  function toggleTierRateGroup(key, show) {
    var src, dest;
    if (show) {
      src = $("#tier-rates-hidden");
      dest = $("#tier-rates");
    } else {
      dest = $("#tier-rates-hidden");
      src = $("#tier-rates");
    }
    src.find("tbody." + key).appendTo(dest);
  }

  function start() {
    return self;
  }

  function stop() {
    return self;
  }

  function init() {
    monthCostsTable = $("#monthly-costs");
    form = document.getElementById("configuration");

    // disable submit on form
    $(form).on("submit", function () {
      return false;
    });

    // craete map of tier -> [data]
    tiers = new Map();
    options.tierData.forEach((row) => {
      let key = row[0];
      let data = tiers.get(key);
      if (!data) {
        data = [];
        tiers.set(key, data);
      }
      data.push(Object.freeze({ start: row[1], rate: row[2] }));
    });

    // listen for changes on all non-derived form elements to recalculate output
    $(form)
      .find("input:not(.derived)")
      .on("keyup change", function () {
        // add a small delay after each keypress before actually attempting to recalculate
        if (recalcTimer) {
          clearTimeout(recalcTimer);
        }
        recalcTimer = setTimeout(recalc, 500);
      });

    $("#toggle-inc-flux").on("change", toggleShowFlux);
    $("#toggle-inc-ocpp").on("change", toggleShowOcpp);
    $("#toggle-inc-oscp").on("change", toggleShowOscp);
    $("#toggle-inc-dnp3").on("change", toggleShowDnp3);
    $("#toggle-inc-oauth").on("change", toggleShowOauth);
    $("#toggle-inc-c2c").on("change", toggleShowC2C);
    $("#toggle-years-only").on("change", toggleShowAllMonths);

    setupUnitFields();
    $(form).on("click", ".dropdown-item[data-unit]", changeUnit);
    // a Cloud Integrations Data entered directly says nothing of the datum stored
    form.c2cData.addEventListener("input", clearC2cWizardApplied);
    setupInstructionsWizard();
    setupApiDataWizard();
    setupFluxInWizard();
    setupC2cWizard();
    setupFluxOutWizard();

    setupSubscriptionRatesTable($("#tier-rates"), $("#tier-rates-hidden"));
    recalc();

    return Object.defineProperties(self, {
      start: { value: start },
      stop: { value: stop },
    });
  }

  return init();
};

export default function startApp() {
  var config = {};
  config.tierData = [
    ["datum-props-in", 0, 0.00000575],
    ["datum-props-in", 500000, 0.00000345],
    ["datum-props-in", 10000000, 0.00000092],
    ["datum-props-in", 500000000, 0.00000023],
    ["datum-out", 0, 0.000000115],
    ["datum-out", 10_000_000, 0.000000046],
    ["datum-out", 1_000_000_000, 0.000000005],
    ["datum-out", 100_000_000_000, 0.000000002],
    ["datum-days-stored", 0, 0.0000000575],
    ["datum-days-stored", 10_000_000, 0.0000000115],
    ["datum-days-stored", 1_000_000_000, 0.00000000345],
    ["datum-days-stored", 100_000_000_000, 0.0000000023],
    ["instr-issued", 0, 0.0001],
    ["instr-issued", 10_000, 0.00005],
    ["instr-issued", 100_000, 0.00002],
    ["instr-issued", 1_000_000, 0.00001],
    ["api-data", 0, 0.00000005],
    ["api-data", 100_000_000, 0.0000000175],
    ["api-data", 1_000_000_000, 0.000000008],
    ["api-data", 10_000_000_000, 0.0000000035],
    ["flux-data-in", 0, 0.00000001],
    ["flux-data-in", 1_000_000_000, 0.000000006],
    ["flux-data-in", 10_000_000_000, 0.000000003],
    ["flux-data-in", 100_000_000_000, 0.0000000015],
    ["flux-data-out", 0, 0.000000009],
    ["flux-data-out", 1_000_000_000, 0.0000000055],
    ["flux-data-out", 10_000_000_000, 0.0000000025],
    ["flux-data-out", 100_000_000_000, 0.0000000012],
    ["ocpp-chargers", 0, 2],
    ["ocpp-chargers", 250, 1],
    ["ocpp-chargers", 12_500, 0.5],
    ["ocpp-chargers", 500_000, 0.3],
    ["dnp3-data-points", 0, 1],
    ["dnp3-data-points", 20, 0.6],
    ["dnp3-data-points", 100, 0.4],
    ["dnp3-data-points", 500, 0.2],
    ["oscp-cap-groups", 0, 2],
    ["oscp-cap-groups", 100, 1.5],
    ["oscp-cap-groups", 500, 1.25],
    ["oscp-cap-groups", 1_250, 1],
    ["oscp-cap", 0, 0.00003],
    ["oscp-cap", 6_000_000, 0.000025],
    ["oscp-cap", 40_000_000, 0.0000175],
    ["oscp-cap", 100_000_000, 0.00001],
    ["oauth-client-creds", 0, 10],
    ["oauth-client-creds", 100, 5],
    ["oauth-client-creds", 500, 2.5],
    ["c2c-data", 0, 0.0000002],
    ["c2c-data", 1_000_000_000, 0.00000009],
    ["c2c-data", 10_000_000_000, 0.00000003],
    ["c2c-data", 100_000_000_000, 0.000000015],
  ];

  app = samplerApp(config).start();

  window.onbeforeunload = function () {
    app.stop();
  };

  return app;
}
