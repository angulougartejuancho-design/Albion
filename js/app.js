(function () {
  "use strict";

  let state = window.AlbionData.loadState();

  function persist(message) {
    window.AlbionData.saveState(state);
    window.AlbionUI.renderAll(state);
    if (message) {
      window.AlbionUI.showToast(message);
    }
  }

  function currentItem() {
    return state.items.find(function (item) {
      return item.id === state.selectedItemId;
    }) || state.items[0];
  }

  function addHistory(label) {
    state.history.unshift({
      label: label,
      date: new Date().toISOString()
    });
    state.history = state.history.slice(0, 25);
  }

  function readCurrentForm() {
    const item = currentItem();
    if (!item) {
      return;
    }

    const form = window.AlbionUI.qs("[data-item-form]");
    item.name = form.elements.name.value.trim() || "Sin nombre";
    item.tier = form.elements.tier.value;
    item.enchantment = form.elements.enchantment.value;
    window.AlbionUI.qsa("[data-city-price]").forEach(function (input) {
      item.prices[input.dataset.cityPrice] = Number(input.value) || 0;
    });
    item.updatedAt = new Date().toISOString();
  }

  function readTradeSettings() {
    const form = window.AlbionUI.qs("[data-trade-form]");
    Object.keys(state.settings).forEach(function (key) {
      state.settings[key] = Number(form.elements[key].value) || 0;
    });
    state.settings.quantity = Math.max(1, Math.floor(state.settings.quantity));
  }

  function createNewItem() {
    const item = window.AlbionData.makeItem();
    state.items.unshift(item);
    state.selectedItemId = item.id;
    addHistory("Articulo creado: " + window.AlbionUI.itemTitle(item));
    persist("Articulo creado");
    window.AlbionUI.setActiveView("comparator");
  }

  function duplicateItem(id) {
    const source = state.items.find(function (item) {
      return item.id === id;
    }) || currentItem();
    if (!source) {
      return;
    }
    const copy = window.AlbionData.makeItem({
      name: source.name + " copia",
      tier: source.tier,
      enchantment: source.enchantment,
      prices: Object.assign({}, source.prices)
    });
    state.items.unshift(copy);
    state.selectedItemId = copy.id;
    addHistory("Articulo duplicado: " + window.AlbionUI.itemTitle(copy));
    persist("Articulo duplicado");
    window.AlbionUI.setActiveView("comparator");
  }

  function deleteItem(id) {
    const item = state.items.find(function (entry) {
      return entry.id === id;
    }) || currentItem();
    if (!item) {
      return;
    }
    const confirmed = confirm("Eliminar " + window.AlbionUI.itemTitle(item) + "?");
    if (!confirmed) {
      return;
    }
    state.items = state.items.filter(function (entry) {
      return entry.id !== item.id;
    });
    state.selectedItemId = state.items[0]?.id || "";
    addHistory("Articulo eliminado: " + window.AlbionUI.itemTitle(item));
    persist("Articulo eliminado");
  }

  function loadSampleData() {
    state.items = window.AlbionData.SAMPLE_ITEMS.map(window.AlbionData.makeItem);
    state.selectedItemId = state.items[0]?.id || "";
    addHistory("Datos demo cargados");
    persist("Datos demo cargados");
  }

  function resetData() {
    if (!confirm("Restablecer todos los datos locales?")) {
      return;
    }
    state = window.AlbionData.createInitialState();
    state.selectedItemId = state.items[0]?.id || "";
    persist("Datos restablecidos");
  }

  function updateMassivePrice(input) {
    const item = state.items.find(function (entry) {
      return entry.id === input.dataset.cardPrice;
    });
    if (!item) {
      return;
    }
    item.prices[input.dataset.city] = Number(input.value) || 0;
    item.updatedAt = new Date().toISOString();
    window.AlbionData.saveState(state);
    window.AlbionUI.renderDashboard(state);
    window.AlbionUI.renderRanking(state);
    window.AlbionUI.renderDatabase(state);
  }

  function exportJson() {
    const payload = JSON.stringify(window.AlbionData.exportableState(state), null, 2);
    downloadFile("albion-market-data.json", payload, "application/json");
    window.AlbionUI.qs("[data-json-preview]").value = payload;
    addHistory("Exportacion JSON generada");
    persist("JSON exportado");
  }

  function exportCsv() {
    const ranking = window.AlbionCalc.getRanking(state.items, state.settings);
    const headers = ["Articulo", "Comprar en", "Vender en", "Compra unidad", "Venta unidad", "Ganancia unidad", "ROI", "Diferencia porcentual"];
    const rows = ranking.map(function (result) {
      return [
        window.AlbionUI.itemTitle(result.item),
        result.buyCity,
        result.sellCity,
        result.buyPrice,
        result.sellPrice,
        result.profitPerUnit.toFixed(2),
        result.roi.toFixed(2),
        result.spreadPercent.toFixed(2)
      ];
    });
    const csv = [headers].concat(rows).map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\n");
    downloadFile("albion-market-ranking.csv", csv, "text/csv");
    addHistory("Exportacion CSV generada");
    persist("CSV exportado");
  }

  function csvCell(value) {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function importStateFromText(text) {
    try {
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed.items) ? parsed.items : Array.isArray(parsed) ? parsed : [];
      if (!items.length) {
        throw new Error("El JSON no contiene articulos.");
      }
      state.items = items.map(window.AlbionData.normalizeItem);
      state.settings = Object.assign({}, window.AlbionData.DEFAULT_SETTINGS, parsed.settings || state.settings);
      state.history = Array.isArray(parsed.history) ? parsed.history.slice(0, 25) : state.history;
      state.selectedItemId = state.items[0]?.id || "";
      addHistory("Importacion JSON completada");
      persist("JSON importado");
    } catch (error) {
      window.AlbionUI.showToast("JSON invalido: " + error.message);
    }
  }

  function wireEvents() {
    window.AlbionUI.qsa("[data-view-link]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.AlbionUI.renderAll(state);
        window.AlbionUI.setActiveView(button.dataset.viewLink);
      });
    });

    window.AlbionUI.qs("[data-menu-toggle]").addEventListener("click", function () {
      window.AlbionUI.qs(".sidebar").classList.toggle("open");
    });

    document.addEventListener("click", function (event) {
      const actionButton = event.target.closest("[data-action]");
      if (actionButton) {
        runAction(actionButton.dataset.action);
      }

      const rowButton = event.target.closest("[data-row-action]");
      if (rowButton) {
        const action = rowButton.dataset.rowAction;
        const id = rowButton.dataset.id;
        if (action === "edit") {
          state.selectedItemId = id;
          persist();
          window.AlbionUI.setActiveView("comparator");
        }
        if (action === "duplicate") {
          duplicateItem(id);
        }
        if (action === "delete") {
          deleteItem(id);
        }
      }
    });

    window.AlbionUI.qs("[data-item-selector]").addEventListener("change", function (event) {
      state.selectedItemId = event.target.value;
      persist();
    });

    window.AlbionUI.qs("[data-item-form]").addEventListener("input", function () {
      readCurrentForm();
      window.AlbionData.saveState(state);
      window.AlbionUI.renderItemSelector?.(state);
      window.AlbionUI.refreshComparatorAnalysis(state);
      window.AlbionUI.renderDashboard(state);
      window.AlbionUI.renderRanking(state);
      window.AlbionUI.renderDatabase(state);
    });

    window.AlbionUI.qs("[data-price-inputs]").addEventListener("input", function (event) {
      if (!event.target.matches("[data-city-price]")) {
        return;
      }
      readCurrentForm();
      window.AlbionData.saveState(state);
      window.AlbionUI.refreshComparatorAnalysis(state);
      window.AlbionUI.renderDashboard(state);
      window.AlbionUI.renderMassive(state);
      window.AlbionUI.renderRanking(state);
      window.AlbionUI.renderDatabase(state);
    });

    window.AlbionUI.qs("[data-trade-form]").addEventListener("input", function () {
      readTradeSettings();
      window.AlbionData.saveState(state);
      window.AlbionUI.refreshComparatorAnalysis(state);
      window.AlbionUI.renderDashboard(state);
      window.AlbionUI.renderMassive(state);
      window.AlbionUI.renderRanking(state);
      window.AlbionUI.renderDatabase(state);
    });

    window.AlbionUI.qs("[data-massive-list]").addEventListener("input", function (event) {
      if (event.target.matches("[data-card-price]")) {
        updateMassivePrice(event.target);
      }
    });

    window.AlbionUI.qs("[data-json-file]").addEventListener("change", function (event) {
      const file = event.target.files[0];
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        window.AlbionUI.qs("[data-json-preview]").value = String(reader.result || "");
        importStateFromText(String(reader.result || ""));
      };
      reader.readAsText(file);
    });
  }

  function runAction(action) {
    if (action === "new-item") {
      createNewItem();
    }
    if (action === "save-current") {
      readCurrentForm();
      readTradeSettings();
      addHistory("Cambios guardados: " + window.AlbionUI.itemTitle(currentItem()));
      persist("Cambios guardados");
    }
    if (action === "duplicate-current") {
      duplicateItem(state.selectedItemId);
    }
    if (action === "delete-current") {
      deleteItem(state.selectedItemId);
    }
    if (action === "load-sample") {
      loadSampleData();
    }
    if (action === "clear-history") {
      state.history = [];
      persist("Historial limpio");
    }
    if (action === "export-json") {
      exportJson();
    }
    if (action === "export-csv") {
      exportCsv();
    }
    if (action === "import-json") {
      window.AlbionUI.setActiveView("export");
      window.AlbionUI.qs("[data-json-file]").click();
    }
    if (action === "import-json-text") {
      importStateFromText(window.AlbionUI.qs("[data-json-preview]").value);
    }
    if (action === "reset-data") {
      resetData();
    }
  }

  wireEvents();
  persist();
})();
