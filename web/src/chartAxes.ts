import type uPlot from "uplot";

export const NARROW_AXIS_FONT = "12px system-ui";

export const narrowYAxisSize: uPlot.Axis.Size = (plot, values) => {
  const ctx = plot.ctx;
  ctx.save();
  ctx.font = NARROW_AXIS_FONT;
  const labelWidth = Math.max(0, ...(values ?? []).map((value) => ctx.measureText(value ?? "").width));
  ctx.restore();

  // Allow for uPlot's 10px ticks, 5px gap, and a little outer padding.
  return Math.max(40, Math.ceil(labelWidth) + 19);
};
