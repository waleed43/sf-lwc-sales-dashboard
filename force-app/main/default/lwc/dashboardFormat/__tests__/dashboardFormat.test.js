import { toIsoDate, currentYearRange, formatCurrency, toSeries, toRows } from 'c/dashboardFormat';

describe('dashboardFormat', () => {
    it('formats ISO dates with padding', () => {
        expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    });

    it('builds the current year range', () => {
        expect(currentYearRange(new Date(2026, 6, 15))).toEqual({
            startDate: '2026-01-01',
            endDate: '2026-12-31'
        });
    });

    it('formats currency without decimals', () => {
        expect(formatCurrency(12345.67)).toBe('$12,346');
        expect(formatCurrency(null)).toBe('$0');
    });

    it('splits points into series', () => {
        expect(toSeries([{ label: 'A', amount: 10, count: 2 }, { label: 'B' }])).toEqual({
            labels: ['A', 'B'],
            values: [10, 0],
            counts: [2, 0]
        });
        expect(toSeries()).toEqual({ labels: [], values: [], counts: [] });
    });

    it('flattens opportunity rows', () => {
        const rows = toRows([
            {
                Id: '006A',
                Name: 'Deal',
                Account: { Name: 'Acme' },
                Owner: { Name: 'Sam' },
                Amount: 5
            },
            { Id: '006B', Name: 'Orphan' }
        ]);
        expect(rows[0]).toMatchObject({
            url: '/lightning/r/Opportunity/006A/view',
            AccountName: 'Acme',
            OwnerName: 'Sam'
        });
        expect(rows[1].AccountName).toBe('');
        expect(toRows()).toEqual([]);
    });
});
