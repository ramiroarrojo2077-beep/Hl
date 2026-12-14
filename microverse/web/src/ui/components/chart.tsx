/**
 * Time-series chart (uPlot) of an engine series vs simulation time, with the control-run baseline
 * dashed and a cursor line synchronized to playback. Tapping the chart seeks the simulation.
 */
import { useEffect, useRef } from "preact/hooks";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import type { Series } from "../../engines/types";
import { fmtNum } from "../../core/format";

const AU = 1.495978707e11;
const DAY = 86400;
const YEAR = 365.25 * DAY;

export function timeUnit(total: number): { f: number; label: string } {
  if (total > 2 * YEAR) return { f: YEAR, label: "años" };
  if (total > 3 * DAY) return { f: DAY, label: "días" };
  if (total > 3 * 3600) return { f: 3600, label: "h" };
  if (total > 180) return { f: 60, label: "min" };
  return { f: 1, label: "s" };
}

export function valueUnit(unit: string, maxAbs: number): { f: number; label: string } {
  if (unit === "m") {
    if (maxAbs > 0.05 * AU) return { f: AU, label: "UA" };
    if (maxAbs > 1e4) return { f: 1000, label: "km" };
  }
  if (unit === "m/s" && maxAbs > 1e4) return { f: 1000, label: "km/s" };
  if (unit === "s") return timeUnit(maxAbs);
  return { f: 1, label: unit };
}

const fmtTick = (v: number) => (v === 0 ? "0" : Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3 ? v.toExponential(1) : fmtNum(v, 3));

export function Chart({ series, times, now, onSeek, height = 170 }: { series: Series; times: Float64Array; now: number; onSeek?: (t: number) => void; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const plot = useRef<uPlot | null>(null);
  const nowRef = useRef(now);
  const seekRef = useRef(onSeek);
  seekRef.current = onSeek;
  const tu = timeUnit(times[times.length - 1] - times[0]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let maxAbs = 0;
    for (const v of series.values) if (Number.isFinite(v)) maxAbs = Math.max(maxAbs, Math.abs(v));
    const vu = valueUnit(series.unit, maxAbs);
    const x = Array.from(times, (t) => (t - times[0]) / tu.f);
    const y = Array.from(series.values, (v) => (Number.isFinite(v) ? v / vu.f : null));
    const data: uPlot.AlignedData = series.baseline
      ? [x, y, Array.from(series.baseline, (v) => (Number.isFinite(v) ? v / vu.f : null))]
      : [x, y];
    const cursorLine: uPlot.Plugin = {
      hooks: {
        draw: [(u) => {
          const t = (nowRef.current - times[0]) / tu.f;
          const px = u.valToPos(t, "x", true);
          const ctx = u.ctx;
          ctx.save();
          ctx.strokeStyle = "rgba(95,212,255,0.9)";
          ctx.lineWidth = 1.5 * devicePixelRatio;
          ctx.beginPath();
          ctx.moveTo(px, u.bbox.top);
          ctx.lineTo(px, u.bbox.top + u.bbox.height);
          ctx.stroke();
          ctx.restore();
        }],
      },
    };
    const axisStyle = { stroke: "#8b98a8", grid: { stroke: "rgba(120,160,210,0.10)", width: 1 }, ticks: { stroke: "rgba(120,160,210,0.2)", width: 1 }, font: "11px Inter, sans-serif" };
    const opts: uPlot.Options = {
      width: Math.max(200, el.clientWidth),
      height,
      plugins: [cursorLine],
      legend: { show: !!series.baseline },
      cursor: { drag: { x: false, y: false }, points: { show: false } },
      scales: { x: { time: false } },
      axes: [
        { ...axisStyle, label: `tiempo simulado (${tu.label})`, labelSize: 16, labelFont: "11px Inter, sans-serif", values: (_u, vals) => vals.map(fmtTick) },
        { ...axisStyle, size: 58, values: (_u, vals) => vals.map(fmtTick), label: vu.label, labelSize: 14, labelFont: "11px Inter, sans-serif" },
      ],
      series: [
        {},
        { label: series.baseline ? "Escenario" : series.label, stroke: "#5fd4ff", width: 2, spanGaps: false, points: { show: false } },
        ...(series.baseline ? [{ label: "Sistema real (control)", stroke: "#ffb74d", width: 1.5, dash: [6, 5], points: { show: false } } as uPlot.Series] : []),
      ],
    };
    const u = new uPlot(opts, data, el);
    plot.current = u;
    const onClick = (e: MouseEvent) => {
      const t = u.posToVal(e.offsetX, "x");
      if (Number.isFinite(t)) seekRef.current?.(times[0] + t * tu.f);
    };
    u.over.addEventListener("click", onClick);
    const ro = new ResizeObserver(() => u.setSize({ width: Math.max(200, el.clientWidth), height }));
    ro.observe(el);
    return () => { ro.disconnect(); u.over.removeEventListener("click", onClick); u.destroy(); plot.current = null; };
  }, [series, times, height]);

  useEffect(() => {
    nowRef.current = now;
    plot.current?.redraw(false, false);
  }, [now]);

  return <div ref={box} />;
}
