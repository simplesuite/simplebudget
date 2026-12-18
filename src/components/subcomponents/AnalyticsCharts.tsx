import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import { alpha, useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { init, use, type ComposeOption, type EChartsType } from 'echarts/core';
import {
    BarChart, LineChart,
    type BarSeriesOption, type LineSeriesOption,
} from 'echarts/charts';
import {
    AriaComponent, GridComponent, LegendComponent, TooltipComponent,
    type AriaComponentOption, type GridComponentOption, type LegendComponentOption, type TooltipComponentOption,
} from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

use([BarChart, LineChart, AriaComponent, GridComponent, LegendComponent, TooltipComponent, SVGRenderer]);

type ChartOption = ComposeOption<
    BarSeriesOption | LineSeriesOption |
    AriaComponentOption | GridComponentOption | LegendComponentOption | TooltipComponentOption
>;

export const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const compactCurrency = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
});

export const chartColors = ['#4c809e', '#D6A058', '#6bbf8a', '#e07b7b', '#9b7fd4', '#e0a84c', '#5cc2c7', '#d4708f', '#8aad5e', '#c9884c'];

function Chart({ label, height, option }: { label: string; height: number; option: ChartOption }) {
    const container = useRef<HTMLDivElement>(null);
    const instance = useRef<EChartsType | null>(null);
    const theme = useTheme();
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

    useEffect(() => {
        const element = container.current;
        if (!element) return;

        const chart = init(element, null, { renderer: 'svg' });
        instance.current = chart;
        const resize = () => chart.resize();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
        if (observer) observer.observe(element);
        else window.addEventListener('resize', resize);

        return () => {
            if (observer) observer.disconnect();
            else window.removeEventListener('resize', resize);
            instance.current = null;
            chart.dispose();
        };
    }, []);

    useEffect(() => {
        instance.current?.setOption({
            ...option,
            animation: !reducedMotion,
            color: chartColors,
            textStyle: { fontFamily: theme.typography.fontFamily, color: theme.palette.text.secondary },
            aria: { enabled: true, label: { enabled: true } },
            tooltip: {
                renderMode: 'richText',
                confine: true,
                backgroundColor: theme.palette.background.paper,
                borderColor: theme.palette.divider,
                textStyle: { color: theme.palette.text.primary },
                ...option.tooltip,
            },
        }, { notMerge: true });
    }, [option, reducedMotion, theme]);

    return <Box ref={container} role="img" aria-label={label} sx={{ width: '100%', minWidth: 0, height }} />;
}

const currencyValue = (value: unknown) =>
    typeof value === 'number' ? currency.format(value) : '—';

type Series = {
    name: string; color: string; values: (number | null)[]; type?: 'bar' | 'line';
    /** Overrides the chart's `stepped` for this line. */
    stepped?: boolean;
    dashed?: boolean;
};

export function SeriesChart({
    label, categories, series, kind = 'bar', height = 224, unit = 'currency', stepped = false, stack = false,
}: {
    label: string;
    categories: (string | number)[];
    series: Series[];
    kind?: 'bar' | 'line' | 'area';
    stepped?: boolean;
    /** Stack bar series on top of each other. */
    stack?: boolean;
    height?: number;
    unit?: 'currency' | 'count';
}) {
    const theme = useTheme();
    const legend = series.length > 1;
    const textColor = theme.palette.text.secondary;
    const categoryAxis = {
        type: 'category' as const,
        data: categories.map(String),
        boundaryGap: kind === 'bar',
        axisLine: { lineStyle: { color: theme.palette.divider } },
        axisTick: { show: false },
        axisLabel: { color: textColor, hideOverlap: true },
    };
    const valueAxis = {
        type: 'value' as const,
        minInterval: unit === 'count' ? 1 : undefined,
        axisLabel: {
            color: textColor,
            formatter: (value: number) => unit === 'currency' ? compactCurrency.format(value) : String(value),
        },
        splitLine: { lineStyle: { color: theme.palette.divider } },
    };

    return (
        <Chart label={label} height={height} option={{
            grid: { top: 12, right: 12, bottom: legend ? 45 : 8, left: 4, outerBoundsMode: 'same' },
            xAxis: categoryAxis,
            yAxis: valueAxis,
            tooltip: { trigger: 'axis', valueFormatter: unit === 'currency' ? currencyValue : undefined },
            legend: legend ? { type: 'scroll', bottom: 0, textStyle: { color: textColor } } : undefined,
            series: series.map(({ name, color, values, type, stepped: seriesStepped, dashed }): BarSeriesOption | LineSeriesOption => {
                const seriesKind = type ?? kind;
                if (seriesKind === 'line' || seriesKind === 'area') {
                    return {
                        name, type: 'line', data: values, step: (seriesStepped ?? stepped) ? 'end' : undefined, connectNulls: false,
                        showSymbol: !dashed && values.filter(value => value !== null).length <= ((seriesStepped ?? stepped) ? 1 : 6), symbolSize: 7,
                        itemStyle: { color }, lineStyle: { color, width: 2.5, type: dashed ? 'dashed' : 'solid' },
                        areaStyle: seriesKind === 'area' ? { color: alpha(color, 0.2) } : undefined,
                    };
                }
                return {
                    name, type: 'bar', data: values, barMaxWidth: 34, stack: stack ? 'total' : undefined,
                    itemStyle: { color, borderRadius: [4, 4, 0, 0] },
                };
            }),
        }} />
    );
}
