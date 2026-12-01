import { createElement } from 'lwc';
import SalesChart from 'c/salesChart';
import { loadScript } from 'lightning/platformResourceLoader';

jest.mock('lightning/platformResourceLoader', () => ({ loadScript: jest.fn() }), { virtual: true });

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('c-sales-chart', () => {
    let chartInstance;

    beforeEach(() => {
        chartInstance = {
            data: { labels: [], datasets: [{ data: [] }] },
            update: jest.fn(),
            destroy: jest.fn()
        };
        window.Chart = jest.fn((ctx, config) => {
            chartInstance.config = config;
            chartInstance.data = config.data;
            return chartInstance;
        });
        HTMLCanvasElement.prototype.getContext = jest.fn(() => ({}));
        loadScript.mockResolvedValue();
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        delete window.Chart;
        jest.clearAllMocks();
    });

    function mount(props = {}) {
        const el = createElement('c-sales-chart', { is: SalesChart });
        Object.assign(
            el,
            {
                type: 'bar',
                title: 'Pipeline',
                labels: ['Prospecting', 'Closed Won'],
                values: [100, 200]
            },
            props
        );
        document.body.appendChild(el);
        return el;
    }

    it('loads Chart.js once and creates a chart with the data', async () => {
        const el = mount();
        await flush();

        expect(loadScript).toHaveBeenCalledTimes(1);
        expect(window.Chart).toHaveBeenCalledTimes(1);
        expect(chartInstance.config.type).toBe('bar');
        expect(chartInstance.config.data.labels).toEqual(['Prospecting', 'Closed Won']);
        expect(chartInstance.config.data.datasets[0].data).toEqual([100, 200]);
        expect(el.shadowRoot.querySelector('canvas')).not.toBeNull();
    });

    it('updates the existing chart when data changes', async () => {
        const el = mount();
        await flush();

        el.labels = ['Negotiation'];
        el.values = [50];
        expect(chartInstance.update).toHaveBeenCalled();
        expect(chartInstance.data.labels).toEqual(['Negotiation']);
        expect(chartInstance.data.datasets[0].data).toEqual([50]);
    });

    it('fires segmentselect when a bar is clicked', async () => {
        const el = mount();
        await flush();
        const handler = jest.fn();
        el.addEventListener('segmentselect', handler);

        chartInstance.config.options.onClick({}, [{ index: 1 }]);
        chartInstance.config.options.onClick({}, []);

        expect(handler).toHaveBeenCalledTimes(1);
        expect(handler.mock.calls[0][0].detail).toEqual({
            label: 'Closed Won',
            index: 1
        });
    });

    it('uses a filled line for line charts', async () => {
        mount({ type: 'line' });
        await flush();
        expect(chartInstance.config.data.datasets[0].fill).toBe(true);
    });

    it('shows an empty message when there is no data', async () => {
        const el = mount({ labels: [], values: [] });
        await flush();
        expect(el.shadowRoot.querySelector('[data-id="empty"]')).not.toBeNull();
    });

    it('shows an error when Chart.js fails to load', async () => {
        loadScript.mockRejectedValue(new Error('blocked'));
        const el = mount();
        await flush();
        expect(el.shadowRoot.querySelector('[data-id="error"]').textContent).toBe('blocked');
    });

    it('destroys the chart when removed', async () => {
        const el = mount();
        await flush();
        document.body.removeChild(el);
        expect(chartInstance.destroy).toHaveBeenCalled();
    });
});
