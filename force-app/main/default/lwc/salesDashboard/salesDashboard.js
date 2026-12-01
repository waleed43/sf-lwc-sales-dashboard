import { LightningElement, wire } from 'lwc';
import getFilterOptions from '@salesforce/apex/SalesDashboardController.getFilterOptions';
import getDashboardData from '@salesforce/apex/SalesDashboardController.getDashboardData';
import getOpportunities from '@salesforce/apex/SalesDashboardController.getOpportunities';
import CURRENCY from '@salesforce/i18n/currency';
import LOCALE from '@salesforce/i18n/locale';
import { currentYearRange, formatCurrency, toSeries, toRows } from 'c/dashboardFormat';

const ALL = '';

const COLUMNS = [
    {
        label: 'Opportunity',
        fieldName: 'url',
        type: 'url',
        typeAttributes: { label: { fieldName: 'Name' }, target: '_self' }
    },
    { label: 'Account', fieldName: 'AccountName' },
    { label: 'Owner', fieldName: 'OwnerName' },
    { label: 'Stage', fieldName: 'StageName' },
    {
        label: 'Amount',
        fieldName: 'Amount',
        type: 'currency',
        cellAttributes: { alignment: 'right' }
    },
    { label: 'Close Date', fieldName: 'CloseDate', type: 'date-local' },
    {
        label: 'Probability',
        fieldName: 'Probability',
        type: 'number',
        cellAttributes: { alignment: 'right' }
    }
];

export default class SalesDashboard extends LightningElement {
    columns = COLUMNS;

    // Filters (wire parameters must be fields so they stay reactive)
    startDate;
    endDate;
    ownerId = null;
    stage = null;
    drillStage = null;

    ownerOptions = [{ label: 'All owners', value: ALL }];
    stageOptions = [{ label: 'All stages', value: ALL }];
    data;
    rows = [];
    error;
    drillError;

    connectedCallback() {
        const range = currentYearRange();
        this.startDate = range.startDate;
        this.endDate = range.endDate;
    }

    @wire(getFilterOptions)
    wiredOptions({ data, error }) {
        if (data) {
            this.ownerOptions = [{ label: 'All owners', value: ALL }, ...data.owners];
            this.stageOptions = [{ label: 'All stages', value: ALL }, ...data.stages];
        } else if (error) {
            this.error = reduceError(error);
        }
    }

    @wire(getDashboardData, {
        startDate: '$startDate',
        endDate: '$endDate',
        ownerId: '$ownerId',
        stage: '$stage'
    })
    wiredData({ data, error }) {
        if (data) {
            this.data = data;
            this.error = undefined;
        } else if (error) {
            this.error = reduceError(error);
            this.data = undefined;
        }
    }

    @wire(getOpportunities, {
        startDate: '$startDate',
        endDate: '$endDate',
        ownerId: '$ownerId',
        stage: '$stage',
        drillStage: '$drillStage'
    })
    wiredOpps({ data, error }) {
        if (data) {
            this.rows = toRows(data);
            this.drillError = undefined;
        } else if (error) {
            this.drillError = reduceError(error);
            this.rows = [];
        }
    }

    // ---------- view model ----------
    get isLoading() {
        return !this.data && !this.error;
    }
    get ownerValue() {
        return this.ownerId || ALL;
    }
    get stageValue() {
        return this.stage || ALL;
    }
    get kpis() {
        const d = this.data || {};
        const money = (v) => formatCurrency(v, CURRENCY, LOCALE);
        return [
            {
                key: 'pipeline',
                label: 'Open pipeline',
                value: money(d.openPipeline),
                sub: `${d.openCount || 0} open deals`
            },
            {
                key: 'won',
                label: 'Closed won',
                value: money(d.wonAmount),
                sub: `${d.wonCount || 0} deals`
            },
            {
                key: 'winrate',
                label: 'Win rate',
                value: `${d.winRate || 0}%`,
                sub: `${d.lostCount || 0} lost`
            },
            {
                key: 'avg',
                label: 'Average deal',
                value: money(d.averageDealSize),
                sub: 'closed won'
            }
        ];
    }
    get stageSeries() {
        return toSeries(this.data ? this.data.byStage : []);
    }
    get monthSeries() {
        return toSeries(this.data ? this.data.wonByMonth : []);
    }
    get drillTitle() {
        const scope = this.drillStage || this.stage || 'All stages';
        return `Opportunities: ${scope} (${this.rows.length})`;
    }
    get hasDrill() {
        return !!this.drillStage;
    }
    get hasRows() {
        return this.rows.length > 0;
    }

    // ---------- handlers ----------
    handleStartDate(event) {
        this.startDate = event.detail.value || null;
    }
    handleEndDate(event) {
        this.endDate = event.detail.value || null;
    }
    handleOwner(event) {
        this.ownerId = event.detail.value || null;
    }
    handleStage(event) {
        this.stage = event.detail.value || null;
        this.drillStage = null;
    }
    handleStageSelect(event) {
        this.drillStage = event.detail.label;
    }
    handleClearDrill() {
        this.drillStage = null;
    }
    handleReset() {
        const range = currentYearRange();
        this.startDate = range.startDate;
        this.endDate = range.endDate;
        this.ownerId = null;
        this.stage = null;
        this.drillStage = null;
    }
}

function reduceError(error) {
    if (Array.isArray(error?.body)) {
        return error.body.map((e) => e.message).join(', ');
    }
    return error?.body?.message || error?.message || 'Unknown error';
}
