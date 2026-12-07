// SENTINEL: the risk officer. Every trade needs its approval. Paper trading only.

function check(trade, { capital, riskPct, livePrice }) {
  const reasons = [];
  if (!trade || !trade.symbol) reasons.push('no symbol');
  if (!['BUY', 'SELL'].includes(trade && trade.side)) reasons.push('side must be BUY or SELL');
  const qty = Math.floor(+(trade && trade.qty));
  if (!(qty > 0)) reasons.push('quantity must be a positive whole number');
  const stop = +(trade && trade.stop);
  if (!(stop > 0)) reasons.push('every trade needs a stop-loss');
  if (!(livePrice > 0)) reasons.push('no live price, so I cannot measure risk');
  if (reasons.length) return { approved: false, reasons };

  if (trade.side === 'BUY' && stop >= livePrice) return { approved: false, reasons: ['stop-loss must be below the price for a buy'] };
  if (trade.side === 'SELL' && stop <= livePrice) return { approved: false, reasons: ['stop-loss must be above the price for a sell'] };

  const riskAmt = Math.abs(livePrice - stop) * qty;
  const maxRisk = capital * (riskPct / 100);
  if (riskAmt > maxRisk) {
    const maxQty = Math.floor(maxRisk / Math.abs(livePrice - stop));
    return { approved: false, reasons: [`risk ${riskAmt.toFixed(0)} is above the ${riskPct}% limit of ${maxRisk.toFixed(0)}; max quantity is ${maxQty}`], maxQty };
  }
  return { approved: true, qty, riskAmt, riskPctUsed: (riskAmt / capital) * 100 };
}

module.exports = { check };
