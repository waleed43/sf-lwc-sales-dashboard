/**
 * Pure helpers shared by the dashboard components (easy to unit test).
 */
const pad = (n) => String(n).padStart(2, '0');

export function toIsoDate(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Default range: the current calendar year. */
export function currentYearRange(today = new Date()) {
    const y = today.getFullYear();
    return {
        startDate: toIsoDate(new Date(y, 0, 1)),
        endDate: toIsoDate(new Date(y, 11, 31))
    };
}

export function formatCurrency(value, currency = 'USD', locale = 'en-US') {
    return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

/** Splits Apex Point[] into Chart.js friendly arrays. */
export function toSeries(points = []) {
    return {
        labels: points.map((p) => p.label),
        values: points.map((p) => Number(p.amount) || 0),
        counts: points.map((p) => p.count || 0)
    };
}

/** Flattens Opportunity rows for lightning-datatable (relationship fields + record URL). */
export function toRows(opps = []) {
    return opps.map((o) => ({
        Id: o.Id,
        url: `/lightning/r/Opportunity/${o.Id}/view`,
        Name: o.Name,
        AccountName: o.Account ? o.Account.Name : '',
        OwnerName: o.Owner ? o.Owner.Name : '',
        StageName: o.StageName,
        Amount: o.Amount,
        CloseDate: o.CloseDate,
        Probability: o.Probability
    }));
}
