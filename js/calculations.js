(function () {
  "use strict";

  function asNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function getValidCityPrices(item) {
    return window.AlbionData.CITIES
      .map(function (city) {
        return { city: city, price: asNumber(item.prices?.[city]) };
      })
      .filter(function (entry) {
        return entry.price > 0;
      });
  }

  function analyzeItem(item, settings) {
    const validPrices = getValidCityPrices(item);
    if (validPrices.length < 2) {
      return {
        item: item,
        hasEnoughData: false,
        buyCity: "-",
        sellCity: "-",
        buyPrice: 0,
        sellPrice: 0,
        spread: 0,
        spreadPercent: 0,
        investment: 0,
        revenue: 0,
        grossProfit: 0,
        netProfit: 0,
        profitPerUnit: 0,
        roi: 0,
        taxes: 0,
        transportCost: asNumber(settings.transportCost)
      };
    }

    const min = validPrices.reduce(function (best, entry) {
      return entry.price < best.price ? entry : best;
    }, validPrices[0]);

    const max = validPrices.reduce(function (best, entry) {
      return entry.price > best.price ? entry : best;
    }, validPrices[0]);

    const quantity = Math.max(1, Math.floor(asNumber(settings.quantity)));
    const marketTaxRate = asNumber(settings.marketTax) / 100;
    const premiumTaxRate = asNumber(settings.premiumTax) / 100;
    const transportCost = asNumber(settings.transportCost);
    const investment = min.price * quantity;
    const revenue = max.price * quantity;
    const grossProfit = revenue - investment;
    const taxes = revenue * (marketTaxRate + premiumTaxRate);
    const netProfit = grossProfit - taxes - transportCost;
    const roi = investment > 0 ? (netProfit / investment) * 100 : 0;
    const spread = max.price - min.price;
    const spreadPercent = min.price > 0 ? (spread / min.price) * 100 : 0;

    return {
      item: item,
      hasEnoughData: true,
      buyCity: min.city,
      sellCity: max.city,
      buyPrice: min.price,
      sellPrice: max.price,
      spread: spread,
      spreadPercent: spreadPercent,
      investment: investment,
      revenue: revenue,
      grossProfit: grossProfit,
      netProfit: netProfit,
      profitPerUnit: netProfit / quantity,
      roi: roi,
      taxes: taxes,
      transportCost: transportCost
    };
  }

  function analyzeAll(items, settings) {
    return items.map(function (item) {
      return analyzeItem(item, settings);
    });
  }

  function getRanking(items, settings) {
    return analyzeAll(items, settings)
      .filter(function (result) {
        return result.hasEnoughData;
      })
      .sort(function (a, b) {
        return b.roi - a.roi;
      });
  }

  function getDashboard(items, settings) {
    const ranking = getRanking(items, settings);
    const best = ranking[0] || null;
    const cityStats = window.AlbionData.CITIES.reduce(function (acc, city) {
      acc[city] = { cheap: 0, expensive: 0 };
      return acc;
    }, {});

    ranking.forEach(function (result) {
      cityStats[result.buyCity].cheap += 1;
      cityStats[result.sellCity].expensive += 1;
    });

    const cheapestCity = Object.keys(cityStats).sort(function (a, b) {
      return cityStats[b].cheap - cityStats[a].cheap;
    })[0] || "-";

    const expensiveCity = Object.keys(cityStats).sort(function (a, b) {
      return cityStats[b].expensive - cityStats[a].expensive;
    })[0] || "-";

    const averageRoi = ranking.length
      ? ranking.reduce(function (sum, item) { return sum + item.roi; }, 0) / ranking.length
      : 0;

    const averageSpread = ranking.length
      ? ranking.reduce(function (sum, item) { return sum + item.spreadPercent; }, 0) / ranking.length
      : 0;

    return {
      best: best,
      cheapestCity: cheapestCity,
      expensiveCity: expensiveCity,
      profitableItem: best?.item || null,
      averageRoi: averageRoi,
      averageSpread: averageSpread,
      opportunities: ranking.length
    };
  }

  window.AlbionCalc = {
    asNumber: asNumber,
    getValidCityPrices: getValidCityPrices,
    analyzeItem: analyzeItem,
    analyzeAll: analyzeAll,
    getRanking: getRanking,
    getDashboard: getDashboard
  };
})();
