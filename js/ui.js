(function () {
  "use strict";

  const moneyFormatter = new Intl.NumberFormat("es-CR", {
    maximumFractionDigits: 0
  });

  const percentFormatter = new Intl.NumberFormat("es-CR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  function formatMoney(value) {
    return moneyFormatter.format(Math.round(Number(value) || 0));
  }

  function formatPercent(value) {
    return percentFormatter.format(Number(value) || 0) + "%";
  }

  function itemTitle(item) {
    const enchantment = String(item.enchantment || "0");
    return item.tier + "." + enchantment + " " + item.name;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function showToast(message) {
    const toast = qs("[data-toast]");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function () {
      toast.classList.remove("show");
    }, 2600);
  }

  function setActiveView(viewName) {
    qsa("[data-view]").forEach(function (view) {
      view.classList.toggle("active", view.dataset.view === viewName);
    });
    qsa("[data-view-link]").forEach(function (link) {
      link.classList.toggle("active", link.dataset.viewLink === viewName);
    });
    qs(".sidebar").classList.remove("open");
  }

  function renderItemSelector(state) {
    const selector = qs("[data-item-selector]");
    selector.innerHTML = state.items.map(function (item) {
      return '<option value="' + item.id + '">' + escapeHtml(itemTitle(item)) + "</option>";
    }).join("");
    selector.value = state.selectedItemId || state.items[0]?.id || "";
  }

  function renderCurrentItem(state) {
    const item = state.items.find(function (entry) {
      return entry.id === state.selectedItemId;
    }) || state.items[0];

    if (!item) {
      return;
    }

    state.selectedItemId = item.id;
    const form = qs("[data-item-form]");
    form.elements.name.value = item.name;
    form.elements.tier.value = item.tier;
    form.elements.enchantment.value = item.enchantment;

    const result = window.AlbionCalc.analyzeItem(item, state.settings);
    const priceRoot = qs("[data-price-inputs]");
    priceRoot.innerHTML = window.AlbionData.CITIES.map(function (city) {
      const isCheap = result.hasEnoughData && city === result.buyCity;
      const isExpensive = result.hasEnoughData && city === result.sellCity;
      const badge = isCheap ? '<span class="badge buy">Compra</span>' : isExpensive ? '<span class="badge sell">Venta</span>' : "";
      const className = "city-field" + (isCheap ? " cheapest" : "") + (isExpensive ? " expensive" : "");
      return [
        '<label class="' + className + '">',
        badge,
        "<span>" + escapeHtml(city) + "</span>",
        '<input type="number" min="0" step="1" data-city-price="' + escapeHtml(city) + '" value="' + (item.prices[city] || "") + '">',
        "</label>"
      ].join("");
    }).join("");

    qs("[data-current-spread]").textContent = formatPercent(result.spreadPercent);
    renderTradeForm(state);
    renderTradeResults(result);
  }

  function renderTradeForm(state) {
    const form = qs("[data-trade-form]");
    Object.keys(state.settings).forEach(function (key) {
      if (form.elements[key]) {
        form.elements[key].value = state.settings[key];
      }
    });
  }

  function renderTradeResults(result) {
    const root = qs("[data-trade-results]");
    const netClass = result.netProfit >= 0 ? "positive" : "negative";
    root.innerHTML = [
      resultCard("Inversion total", formatMoney(result.investment)),
      resultCard("Ingreso total", formatMoney(result.revenue)),
      resultCard("Ganancia bruta", formatMoney(result.grossProfit), result.grossProfit >= 0 ? "positive" : "negative"),
      resultCard("Impuestos", formatMoney(result.taxes), "negative"),
      resultCard("Ganancia neta", formatMoney(result.netProfit), netClass),
      resultCard("ROI", formatPercent(result.roi), result.roi >= 0 ? "positive" : "negative")
    ].join("");
  }

  function resultCard(label, value, className) {
    return '<div class="result-card"><span class="metric-label">' + label + '</span><strong class="' + (className || "") + '">' + value + "</strong></div>";
  }

  function renderDashboard(state) {
    const dashboard = window.AlbionCalc.getDashboard(state.items, state.settings);
    const cards = [
      ["Mejor oportunidad", dashboard.best ? itemTitle(dashboard.best.item) : "-", dashboard.best ? formatMoney(dashboard.best.netProfit) : "Sin datos"],
      ["Ciudad mas barata", dashboard.cheapestCity, "Apariciones como compra"],
      ["Ciudad mas cara", dashboard.expensiveCity, "Apariciones como venta"],
      ["Articulo rentable", dashboard.profitableItem ? itemTitle(dashboard.profitableItem) : "-", "Ordenado por ROI"],
      ["ROI promedio", formatPercent(dashboard.averageRoi), dashboard.opportunities + " oportunidades"],
      ["Diferencia promedio", formatPercent(dashboard.averageSpread), "Spread medio"]
    ];

    qs("[data-dashboard-cards]").innerHTML = cards.map(function (card) {
      return '<article class="metric-card"><span class="metric-label">' + escapeHtml(card[0]) + '</span><strong class="metric-value">' + escapeHtml(card[1]) + '</strong><span class="metric-sub">' + escapeHtml(card[2]) + "</span></article>";
    }).join("");

    const bestRoot = qs("[data-best-opportunity]");
    if (!dashboard.best) {
      bestRoot.innerHTML = '<div class="empty-state">Agrega precios en al menos dos ciudades para ver oportunidades.</div>';
    } else {
      const best = dashboard.best;
      bestRoot.innerHTML = [
        "<h3>" + escapeHtml(itemTitle(best.item)) + "</h3>",
        '<span class="' + (best.roi >= 0 ? "positive" : "negative") + '">' + formatPercent(best.roi) + " ROI</span>",
        '<div class="trade-route"><strong>' + escapeHtml(best.buyCity) + '</strong><span>-></span><strong>' + escapeHtml(best.sellCity) + "</strong></div>",
        '<div class="result-grid">',
        resultCard("Compra/u", formatMoney(best.buyPrice)),
        resultCard("Venta/u", formatMoney(best.sellPrice)),
        resultCard("Ganancia neta", formatMoney(best.netProfit), best.netProfit >= 0 ? "positive" : "negative"),
        resultCard("Diferencia", formatPercent(best.spreadPercent)),
        "</div>"
      ].join("");
    }

    renderHistory(state);
  }

  function renderHistory(state) {
    const root = qs("[data-history-list]");
    if (!state.history.length) {
      root.innerHTML = '<div class="empty-state">El historial aparecera al guardar cambios.</div>';
      return;
    }
    root.innerHTML = state.history.slice(0, 12).map(function (entry) {
      return '<div class="history-entry"><strong>' + escapeHtml(entry.label) + '</strong><span>' + escapeHtml(new Date(entry.date).toLocaleString()) + "</span></div>";
    }).join("");
  }

  function renderMassive(state) {
    const root = qs("[data-massive-list]");
    if (!state.items.length) {
      root.innerHTML = '<div class="empty-state">Crea tu primer articulo para iniciar la comparacion masiva.</div>';
      return;
    }
    root.innerHTML = state.items.map(function (item) {
      const result = window.AlbionCalc.analyzeItem(item, state.settings);
      const rows = window.AlbionData.CITIES.map(function (city) {
        return '<label class="price-mini-row"><span>' + escapeHtml(city) + '</span><input type="number" min="0" step="1" data-card-price="' + item.id + '" data-city="' + escapeHtml(city) + '" value="' + (item.prices[city] || "") + '"></label>';
      }).join("");
      return [
        '<article class="item-card">',
        '<div class="item-card-header"><div><strong>' + escapeHtml(itemTitle(item)) + '</strong><div class="metric-sub">' + escapeHtml(result.buyCity) + " -> " + escapeHtml(result.sellCity) + '</div></div><span class="' + (result.roi >= 0 ? "positive" : "negative") + '">' + formatPercent(result.roi) + "</span></div>",
        '<div class="price-mini-grid">' + rows + "</div>",
        "</article>"
      ].join("");
    }).join("");
  }

  function renderRanking(state) {
    const ranking = window.AlbionCalc.getRanking(state.items, state.settings);
    const root = qs("[data-ranking-table]");
    if (!ranking.length) {
      root.innerHTML = '<tr><td colspan="6"><div class="empty-state">No hay suficientes datos para generar ranking.</div></td></tr>';
      return;
    }
    root.innerHTML = ranking.map(function (result) {
      return [
        "<tr>",
        "<td><strong>" + escapeHtml(itemTitle(result.item)) + "</strong></td>",
        "<td>" + escapeHtml(result.buyCity) + " - " + formatMoney(result.buyPrice) + "</td>",
        "<td>" + escapeHtml(result.sellCity) + " - " + formatMoney(result.sellPrice) + "</td>",
        '<td class="' + (result.profitPerUnit >= 0 ? "positive" : "negative") + '">' + formatMoney(result.profitPerUnit) + "</td>",
        '<td class="' + (result.roi >= 0 ? "positive" : "negative") + '">' + formatPercent(result.roi) + "</td>",
        "<td>" + formatPercent(result.spreadPercent) + "</td>",
        "</tr>"
      ].join("");
    }).join("");
  }

  function renderDatabase(state) {
    const root = qs("[data-database-table]");
    if (!state.items.length) {
      root.innerHTML = '<tr><td colspan="5"><div class="empty-state">La base local esta vacia.</div></td></tr>';
      return;
    }
    root.innerHTML = state.items.map(function (item) {
      const result = window.AlbionCalc.analyzeItem(item, state.settings);
      return [
        "<tr>",
        "<td><strong>" + escapeHtml(itemTitle(item)) + '</strong><div class="metric-sub">' + escapeHtml(item.updatedAt ? new Date(item.updatedAt).toLocaleString() : "") + "</div></td>",
        "<td>" + escapeHtml(result.buyCity) + "</td>",
        "<td>" + escapeHtml(result.sellCity) + "</td>",
        '<td class="' + (result.roi >= 0 ? "positive" : "negative") + '">' + formatPercent(result.roi) + "</td>",
        '<td><div class="action-cell">',
        '<button class="ghost-button" type="button" data-row-action="edit" data-id="' + item.id + '">Editar</button>',
        '<button class="ghost-button" type="button" data-row-action="duplicate" data-id="' + item.id + '">Duplicar</button>',
        '<button class="danger-button" type="button" data-row-action="delete" data-id="' + item.id + '">Eliminar</button>',
        "</div></td>",
        "</tr>"
      ].join("");
    }).join("");
  }

  function renderAll(state) {
    if (!state.items.length) {
      const item = window.AlbionData.makeItem();
      state.items.push(item);
      state.selectedItemId = item.id;
    }

    renderItemSelector(state);
    renderCurrentItem(state);
    renderDashboard(state);
    renderMassive(state);
    renderRanking(state);
    renderDatabase(state);
  }

  function refreshComparatorAnalysis(state) {
    const item = state.items.find(function (entry) {
      return entry.id === state.selectedItemId;
    }) || state.items[0];
    if (!item) {
      return;
    }
    const result = window.AlbionCalc.analyzeItem(item, state.settings);
    qsa("[data-city-price]").forEach(function (input) {
      const field = input.closest(".city-field");
      if (!field) {
        return;
      }
      const city = input.dataset.cityPrice;
      field.classList.toggle("cheapest", result.hasEnoughData && city === result.buyCity);
      field.classList.toggle("expensive", result.hasEnoughData && city === result.sellCity);
      const existingBadge = field.querySelector(".badge");
      if (existingBadge) {
        existingBadge.remove();
      }
      if (result.hasEnoughData && city === result.buyCity) {
        field.insertAdjacentHTML("afterbegin", '<span class="badge buy">Compra</span>');
      }
      if (result.hasEnoughData && city === result.sellCity) {
        field.insertAdjacentHTML("afterbegin", '<span class="badge sell">Venta</span>');
      }
    });
    qs("[data-current-spread]").textContent = formatPercent(result.spreadPercent);
    renderTradeResults(result);
  }

  window.AlbionUI = {
    qs: qs,
    qsa: qsa,
    formatMoney: formatMoney,
    formatPercent: formatPercent,
    itemTitle: itemTitle,
    escapeHtml: escapeHtml,
    showToast: showToast,
    setActiveView: setActiveView,
    renderAll: renderAll,
    renderItemSelector: renderItemSelector,
    renderCurrentItem: renderCurrentItem,
    renderDashboard: renderDashboard,
    renderMassive: renderMassive,
    renderRanking: renderRanking,
    renderDatabase: renderDatabase,
    refreshComparatorAnalysis: refreshComparatorAnalysis
  };
})();
