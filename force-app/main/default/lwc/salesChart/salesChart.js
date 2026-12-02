import { LightningElement, api } from 'lwc';
import { loadScript } from 'lightning/platformResourceLoader';
import chartjs from '@salesforce/resourceUrl/chartjs';

const COLORS = [
    '#0176d3',
    '#1b96ff',
    '#57a3fd',
    '#78b0fd',
    '#aacbff',
    '#2e844a',
    '#45c65a',
    '#ba0517',
    '#fe9339',
    '#706e6b'
];

/**
 * Thin wrapper around Chart.js (loaded from a static resource).
 * Fires "segmentselect" with { label, index } when a bar or point is clicked.
 */
export default class SalesChart extends LightningElement {
    @api type = 'bar';
    @api title;
    @api seriesLabel = 'Amount';

    _labels = [];
    _values = [];
    chart;
    chartjsLoaded = false;
    error;

    @api
    get labels() {
        return this._labels;
    }
    set labels(v) {
        this._labels = v || [];
        this.updateChart();
    }

    @api
    get values() {
        return this._values;
    }
    set values(v) {
        this._values = v || [];
        this.updateChart();
    }

    get isEmpty() {
        return this.chartjsLoaded && this._values.length === 0;
    }

    renderedCallback() {
        if (this.chartjsLoaded) {
            return;
        }
        this.chartjsLoaded = true;
        loadScript(this, chartjs)
            .then(() => this.initChart())
            .catch((e) => {
                this.error = e && e.message ? e.message : 'Could not load Chart.js';
            });
    }

    initChart() {
        const container = this.template.querySelector('div.chart-container');
        if (!container || typeof window.Chart !== 'function') {
            this.error = 'Chart.js is not available';
            return;
        }
        const canvas = document.createElement('canvas');
        container.appendChild(canvas);
        this.chart = new window.Chart(canvas.getContext('2d'), this.buildConfig());
    }

    buildConfig() {
        const isLine = this.type === 'line';
        return {
            type: this.type,
            data: {
                labels: [...this._labels],
                datasets: [
                    {
                        label: this.seriesLabel,
                        data: [...this._values],
                        backgroundColor: this.backgroundColors(),
                        borderColor: '#0176d3',
                        fill: isLine,
                        tension: 0.3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                onClick: (evt, elements) => this.handleChartClick(elements)
            }
        };
    }

    /** Bars get one colour per label; recomputed on every update because data usually arrives after init. */
    backgroundColors() {
        return this.type === 'line' ? 'rgba(1,118,211,0.15)' : this._labels.map((_, i) => COLORS[i % COLORS.length]);
    }

    handleChartClick(elements) {
        if (!elements || elements.length === 0) {
            return;
        }
        const index = elements[0].index;
        this.dispatchEvent(
            new CustomEvent('segmentselect', {
                detail: { label: this._labels[index], index }
            })
        );
    }

    updateChart() {
        if (!this.chart) {
            return;
        }
        this.chart.data.labels = [...this._labels];
        this.chart.data.datasets[0].data = [...this._values];
        this.chart.data.datasets[0].backgroundColor = this.backgroundColors();
        this.chart.update();
    }

    disconnectedCallback() {
        if (this.chart) {
            this.chart.destroy();
            this.chart = undefined;
        }
        this.chartjsLoaded = false;
    }
}
