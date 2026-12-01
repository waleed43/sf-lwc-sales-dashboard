import { createElement } from 'lwc';
import SalesDashboard from 'c/salesDashboard';
import getFilterOptions from '@salesforce/apex/SalesDashboardController.getFilterOptions';
import getDashboardData from '@salesforce/apex/SalesDashboardController.getDashboardData';
import getOpportunities from '@salesforce/apex/SalesDashboardController.getOpportunities';

jest.mock('lightning/platformResourceLoader', () => ({ loadScript: jest.fn(() => Promise.resolve()) }), {
    virtual: true
});

jest.mock(
    '@salesforce/apex/SalesDashboardController.getFilterOptions',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/SalesDashboardController.getDashboardData',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/SalesDashboardController.getOpportunities',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);

const DATA = {
    openPipeline: 6000,
    wonAmount: 4000,
    openCount: 3,
    wonCount: 2,
    lostCount: 1,
    winRate: 66.7,
    averageDealSize: 2000,
    byStage: [
        { label: 'Prospecting', amount: 2000, count: 2 },
        { label: 'Closed Won', amount: 4000, count: 2 }
    ],
    wonByMonth: [{ label: 'Jan 2026', amount: 1000, count: 1 }]
};

const OPPS = [
    {
        Id: '006000000000001AAA',
        Name: 'Big deal',
        Account: { Name: 'Acme' },
        Owner: { Name: 'Sam' },
        StageName: 'Prospecting',
        Amount: 2000,
        CloseDate: '2026-06-01'
    }
];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const $ = (el, id) => el.shadowRoot.querySelector(`[data-id="${id}"]`);

function mount() {
    const el = createElement('c-sales-dashboard', { is: SalesDashboard });
    document.body.appendChild(el);
    return el;
}

describe('c-sales-dashboard', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('defaults the filters to the current calendar year', async () => {
        const el = mount();
        await flush();
        const year = new Date().getFullYear();
        expect($(el, 'start').value).toBe(`${year}-01-01`);
        expect($(el, 'end').value).toBe(`${year}-12-31`);
        expect(getDashboardData.getLastConfig()).toEqual({
            startDate: `${year}-01-01`,
            endDate: `${year}-12-31`,
            ownerId: null,
            stage: null
        });
    });

    it('renders KPI tiles and passes series to the charts', async () => {
        const el = mount();
        getDashboardData.emit(DATA);
        await flush();

        expect($(el, 'pipeline').textContent).toContain('$6,000');
        expect($(el, 'won').textContent).toContain('2 deals');
        expect($(el, 'winrate').textContent).toContain('66.7%');
        const stageChart = $(el, 'stage-chart');
        expect(stageChart.labels).toEqual(['Prospecting', 'Closed Won']);
        expect(stageChart.values).toEqual([2000, 4000]);
        expect($(el, 'month-chart').labels).toEqual(['Jan 2026']);
    });

    it('populates owner and stage options', async () => {
        const el = mount();
        getFilterOptions.emit({
            owners: [{ label: 'Sam', value: '005A' }],
            stages: [{ label: 'Prospecting', value: 'Prospecting' }]
        });
        await flush();
        expect($(el, 'owner').options).toHaveLength(2);
        expect($(el, 'stage').options[1].value).toBe('Prospecting');
    });

    it('re-queries when owner and stage filters change', async () => {
        const el = mount();
        $(el, 'owner').dispatchEvent(new CustomEvent('change', { detail: { value: '005A' } }));
        $(el, 'stage').dispatchEvent(new CustomEvent('change', { detail: { value: 'Prospecting' } }));
        await flush();
        expect(getDashboardData.getLastConfig()).toMatchObject({
            ownerId: '005A',
            stage: 'Prospecting'
        });
    });

    it('drills down when a stage bar is clicked and can clear it', async () => {
        const el = mount();
        getDashboardData.emit(DATA);
        await flush();

        $(el, 'stage-chart').dispatchEvent(
            new CustomEvent('segmentselect', {
                detail: { label: 'Prospecting', index: 0 }
            })
        );
        await flush();
        expect(getOpportunities.getLastConfig().drillStage).toBe('Prospecting');

        getOpportunities.emit(OPPS);
        await flush();
        expect($(el, 'drill-title').textContent).toBe('Opportunities: Prospecting (1)');
        expect($(el, 'table').data[0]).toMatchObject({
            AccountName: 'Acme',
            url: '/lightning/r/Opportunity/006000000000001AAA/view'
        });

        $(el, 'clear-drill').click();
        await flush();
        expect(getOpportunities.getLastConfig().drillStage).toBeNull();
    });

    it('reset puts filters back to defaults', async () => {
        const el = mount();
        $(el, 'start').dispatchEvent(new CustomEvent('change', { detail: { value: '2020-01-01' } }));
        $(el, 'end').dispatchEvent(new CustomEvent('change', { detail: { value: '' } }));
        await flush();
        expect(getDashboardData.getLastConfig()).toMatchObject({
            startDate: '2020-01-01',
            endDate: null
        });

        $(el, 'reset').click();
        await flush();
        expect(getDashboardData.getLastConfig().startDate).toBe(`${new Date().getFullYear()}-01-01`);
    });

    it('shows errors from Apex', async () => {
        const el = mount();
        getDashboardData.error({
            message: 'Start date must be on or before end date.'
        });
        getOpportunities.error({ message: 'No access' });
        getFilterOptions.error({ message: 'Options failed' });
        await flush();
        expect($(el, 'error').textContent).toBeTruthy();
        expect($(el, 'drill-error').textContent).toBe('No access');
        expect($(el, 'no-rows')).not.toBeNull();
    });
});
