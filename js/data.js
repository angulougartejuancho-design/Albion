(function () {
  "use strict";

  const STORAGE_KEY = "albion-market-comparator:v1";

  const CITIES = [
    "Caerleon",
    "Martlock",
    "Bridgewatch",
    "Fort Sterling",
    "Lymhurst",
    "Thetford",
    "Brecilien"
  ];

  const DEFAULT_SETTINGS = {
    quantity: 1,
    marketTax: 6.5,
    premiumTax: 0,
    transportCost: 0
  };

  const SAMPLE_ITEMS = [
    {
      name: "Leather",
      tier: "T8",
      enchantment: "0",
      prices: {
        Martlock: 85000,
        Caerleon: 105000,
        Bridgewatch: 92000,
        Lymhurst: 89000,
        Thetford: 87000,
        "Fort Sterling": 93000,
        Brecilien: 98000
      }
    },
    {
      name: "Bag",
      tier: "T7",
      enchantment: "1",
      prices: {
        Martlock: 76000,
        Caerleon: 112000,
        Bridgewatch: 82500,
        Lymhurst: 80100,
        Thetford: 79000,
        "Fort Sterling": 88000,
        Brecilien: 97000
      }
    },
    {
      name: "Cape",
      tier: "T6",
      enchantment: "2",
      prices: {
        Martlock: 48500,
        Caerleon: 70200,
        Bridgewatch: 53000,
        Lymhurst: 51000,
        Thetford: 49900,
        "Fort Sterling": 56000,
        Brecilien: 64000
      }
    }
  ];

  function createId() {
    return "item-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function emptyPrices() {
    return CITIES.reduce(function (prices, city) {
      prices[city] = 0;
      return prices;
    }, {});
  }

  function normalizeItem(item) {
    const prices = emptyPrices();
    Object.keys(item.prices || {}).forEach(function (city) {
      if (CITIES.includes(city)) {
        prices[city] = Number(item.prices[city]) || 0;
      }
    });

    return {
      id: item.id || createId(),
      name: String(item.name || "Nuevo articulo").trim(),
      tier: item.tier || "T4",
      enchantment: String(item.enchantment ?? "0"),
      prices: prices,
      updatedAt: item.updatedAt || new Date().toISOString()
    };
  }

  function makeItem(partial) {
    return normalizeItem(Object.assign({
      id: createId(),
      name: "Nuevo articulo",
      tier: "T4",
      enchantment: "0",
      prices: emptyPrices()
    }, partial || {}));
  }

  function createInitialState() {
    return {
      selectedItemId: "",
      items: SAMPLE_ITEMS.map(makeItem),
      settings: Object.assign({}, DEFAULT_SETTINGS),
      history: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createInitialState();
        fresh.selectedItemId = fresh.items[0]?.id || "";
        return fresh;
      }

      const parsed = JSON.parse(raw);
      const items = Array.isArray(parsed.items) ? parsed.items.map(normalizeItem) : [];
      return {
        selectedItemId: parsed.selectedItemId || items[0]?.id || "",
        items: items,
        settings: Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {}),
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 25) : []
      };
    } catch (error) {
      console.warn("No se pudo cargar LocalStorage", error);
      const fresh = createInitialState();
      fresh.selectedItemId = fresh.items[0]?.id || "";
      return fresh;
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function exportableState(state) {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      cities: CITIES,
      settings: state.settings,
      items: state.items,
      history: state.history
    };
  }

  window.AlbionData = {
    CITIES: CITIES,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    SAMPLE_ITEMS: SAMPLE_ITEMS,
    createId: createId,
    emptyPrices: emptyPrices,
    makeItem: makeItem,
    createInitialState: createInitialState,
    loadState: loadState,
    saveState: saveState,
    exportableState: exportableState,
    normalizeItem: normalizeItem
  };
})();
