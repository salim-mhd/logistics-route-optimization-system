/**
 * Centralized Common Color Tokens
 * Rule: Never scatter raw hex values inside pages or feature components.
 * Import THEME_COLORS here for SVG/canvas/charts, or use semantic Tailwind
 * utility classes mapped in src/index.css (@theme).
 */
export const THEME_COLORS = {
  brand: {
    primary: '#1d4ed8',       // cobalt-700
    primaryHover: '#1e40af',  // cobalt-800
    primarySoft: '#eff6ff',   // cobalt-50
    primaryBorder: '#bfdbfe', // cobalt-200
  },
  neutral: {
    canvas: '#f8fafc',        // slate-50
    surface: '#ffffff',
    surfaceMuted: '#f1f5f9',  // slate-100
    border: '#e2e8f0',        // slate-200
    borderStrong: '#cbd5e1',  // slate-300
    textPrimary: '#0f172a',   // slate-900
    textSecondary: '#475569', // slate-600
    textMuted: '#64748b',     // slate-500
  },
  status: {
    success: '#059669',       // emerald-600
    successSoft: '#ecfdf5',   // emerald-50
    successBorder: '#a7f3d0', // emerald-200
    warning: '#d97706',       // amber-600
    warningSoft: '#fffbeb',   // amber-50
    warningBorder: '#fde68a', // amber-200
    danger: '#dc2626',        // red-600
    dangerSoft: '#fef2f2',    // red-50
    dangerBorder: '#fecaca',  // red-200
    info: '#0284c7',          // sky-600
    infoSoft: '#f0f9ff',      // sky-50
    infoBorder: '#bae6fd',    // sky-200
  },
  graph: {
    edgeDefault: '#94a3b8',   // slate-400
    edgeOptimal: '#059669',   // emerald-600
    edgeCongested: '#d97706', // amber-600
    edgeBlocked: '#dc2626',   // red-600
    edgeCycle: '#7c3aed',     // violet-600
    nodeFill: '#ffffff',
    nodeTextInverse: '#ffffff',
    nodeStroke: '#334155',    // slate-700
    nodeSource: '#1d4ed8',    // cobalt-700
    nodeDestination: '#059669',
    nodeCycle: '#7c3aed',
    nodeCycleFill: '#f5f3ff',
  },
} as const;
