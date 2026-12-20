import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  GitBranch,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Package,
  Route,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import {
  CommonBadge,
  CommonButton,
  CommonSidebar,
  CommonToastContainer,
  CommonToastVariant,
  ToastItem,
} from './components/common';
import { AnalyticsTab } from './components/features/AnalyticsTab';
import { DashboardTab } from './components/features/DashboardTab';
import { DeliveriesTab } from './components/features/DeliveriesTab';
import { HubsTab } from './components/features/HubsTab';
import { RouteOptimizerTab } from './components/features/RouteOptimizerTab';
import { RoutesManagementTab } from './components/features/RoutesManagementTab';
import { SettingsTab } from './components/features/SettingsTab';
import { TrafficControlTab } from './components/features/TrafficControlTab';
import { UsersTab } from './components/features/UsersTab';
import { useAuth } from './context/AuthContext';
import { ApiError, apiRequest } from './lib/api';
import { connectSocketWithAuth, disconnectSocket, getSocket } from './lib/socket';
import { AuthPage } from './pages/AuthPage';
import {
  CycleResult,
  DeliveryItem,
  Hub,
  LiveEventEntry,
  RouteItem,
  SummaryData,
  TopRoutesResult,
  TrafficLogItem,
} from './types';

export const App: React.FC = () => {
  const { user, isAdmin, loading: authLoading, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [routeFilter, setRouteFilter] = useState('all');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryItem[]>([]);
  const [topRoutes, setTopRoutes] = useState<TopRoutesResult | null>(null);
  const [cycles, setCycles] = useState<CycleResult | null>(null);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [trafficLogs, setTrafficLogs] = useState<TrafficLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [socketConnected, setSocketConnected] = useState(false);
  const [liveEvents, setLiveEvents] = useState<LiveEventEntry[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((variant: CommonToastVariant, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, variant, message }]);
  }, []);

  const showError = useCallback(
    (message: string) => {
      pushToast('error', message);
    },
    [pushToast]
  );

  const showSuccess = useCallback(
    (message: string) => {
      pushToast('success', message);
    },
    [pushToast]
  );

  const handleSignOut = useCallback(() => {
    logout();
    setHubs([]);
    setRoutes([]);
    setDeliveries([]);
    setTopRoutes(null);
    setCycles(null);
    setSummary(null);
    setTrafficLogs([]);
    setLiveEvents([]);
    setSocketConnected(false);
    setToasts([]);
    window.history.replaceState(null, '', '/login');
  }, [logout]);

  // Keep clean pathname URL strictly aligned with JWT auth state (no hash)
  useEffect(() => {
    if (authLoading) return;
    if (!user && window.location.pathname !== '/login') {
      window.history.replaceState(null, '', '/login');
    } else if (user && window.location.pathname === '/login') {
      window.history.replaceState(null, '', '/');
    }
  }, [user, authLoading]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [hubsRes, routesRes, deliveriesRes, topRes, cyclesRes, summaryRes, logsRes] =
        await Promise.all([
          apiRequest<Hub[]>('/hubs?limit=100'),
          apiRequest<RouteItem[]>('/routes?all=true'),
          apiRequest<DeliveryItem[]>('/deliveries?limit=100'),
          apiRequest<TopRoutesResult>('/analytics/top-routes?limit=5'),
          apiRequest<CycleResult>('/analytics/cycles'),
          apiRequest<SummaryData>('/analytics/summary'),
          apiRequest<TrafficLogItem[]>('/traffic/logs?limit=25'),
        ]);

      setHubs(hubsRes.data);
      setRoutes(routesRes.data);
      setDeliveries(deliveriesRes.data);
      setTopRoutes(topRes.data);
      setCycles(cyclesRes.data);
      setSummary(summaryRes.data);
      setTrafficLogs(logsRes.data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleSignOut();
        return;
      }
      showError(err instanceof Error ? err.message : 'Unable to reach Logistics API');
    } finally {
      setLoading(false);
    }
  }, [user, handleSignOut, showError]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    void loadAll();
  }, [user, loadAll]);

  useEffect(() => {
    if (!user) {
      disconnectSocket();
      setSocketConnected(false);
      return;
    }

    const socket = getSocket();

    const pushEvent = (event: string, summaryText: string, timestamp?: string) => {
      setLiveEvents((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          event,
          timestamp: timestamp || new Date().toISOString(),
          summary: summaryText,
        },
        ...prev.slice(0, 29),
      ]);
    };

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onTrafficUpdated = (msg: {
      timestamp: string;
      payload: {
        actor?: string;
        routeIds?: string[];
        updatedRoutes?: Array<{ sourceHub?: { code?: string }; destinationHub?: { code?: string } }>;
        recalculation?: { updatedCount?: number; reroutedCount?: number };
      };
    }) => {
      const first = msg.payload.updatedRoutes?.[0];
      const corridorLabel =
        first?.sourceHub?.code && first?.destinationHub?.code
          ? `${first.sourceHub.code} → ${first.destinationHub.code}`
          : `${msg.payload.routeIds?.length ?? 1} route(s)`;
      const actor = msg.payload.actor ?? 'System';
      const recalc = msg.payload.recalculation;
      pushEvent(
        'Traffic Updated',
        `${actor} updated ${corridorLabel} · ${recalc?.updatedCount ?? 0} deliveries recalculated (${recalc?.reroutedCount ?? 0} rerouted)`,
        msg.timestamp
      );
      void loadAll();
    };

    const onRouteCreated = (msg: {
      timestamp: string;
      payload: {
        actor?: string;
        route?: { sourceHub?: { code?: string }; destinationHub?: { code?: string } };
      };
    }) => {
      const src = msg.payload.route?.sourceHub?.code;
      const dst = msg.payload.route?.destinationHub?.code;
      const corridor = src && dst ? `${src} → ${dst}` : 'a new route';
      pushEvent(
        'Create Route',
        `${msg.payload.actor ?? 'System'} created ${corridor}`,
        msg.timestamp
      );
      void loadAll();
    };

    const onRouteUpdated = (msg: {
      timestamp: string;
      payload: {
        actor?: string;
        route?: { sourceHub?: { code?: string }; destinationHub?: { code?: string } };
      };
    }) => {
      const src = msg.payload.route?.sourceHub?.code;
      const dst = msg.payload.route?.destinationHub?.code;
      const corridor = src && dst ? `${src} → ${dst}` : 'a route';
      pushEvent(
        'Update Route',
        `${msg.payload.actor ?? 'System'} updated ${corridor}`,
        msg.timestamp
      );
      void loadAll();
    };

    const onRouteDeleted = (msg: {
      timestamp: string;
      payload: { actor?: string };
    }) => {
      pushEvent(
        'Delete Route',
        `${msg.payload.actor ?? 'System'} removed a route`,
        msg.timestamp
      );
      void loadAll();
    };

    const onDeliveryRecalc = (msg: {
      timestamp: string;
      payload: { updatedCount?: number; reroutedCount?: number };
    }) => {
      pushEvent(
        'Deliveries Updated',
        `${msg.payload.updatedCount ?? 0} delivery path(s) recalculated (${msg.payload.reroutedCount ?? 0} rerouted)`,
        msg.timestamp
      );
    };

    const onQueueProcessed = (msg: {
      timestamp: string;
      payload: { jobId?: string };
    }) => {
      pushEvent(
        'Routes Refreshed',
        'All affected deliveries have been updated',
        msg.timestamp
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('traffic:updated', onTrafficUpdated);
    socket.on('route:created', onRouteCreated);
    socket.on('route:updated', onRouteUpdated);
    socket.on('route:deleted', onRouteDeleted);
    socket.on('delivery:recalculated', onDeliveryRecalc);
    socket.on('queue:job-processed', onQueueProcessed);

    connectSocketWithAuth();
    if (socket.connected) setSocketConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('traffic:updated', onTrafficUpdated);
      socket.off('route:created', onRouteCreated);
      socket.off('route:updated', onRouteUpdated);
      socket.off('route:deleted', onRouteDeleted);
      socket.off('delivery:recalculated', onDeliveryRecalc);
      socket.off('queue:job-processed', onQueueProcessed);
    };
  }, [user, loadAll]);

  // Checking existing JWT session before rendering dashboard or login
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-text-secondary">
        <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-5 py-3 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Verifying session...
        </div>
      </div>
    );
  }

  // Strictly block dashboard when signed out — only allow Sign In page
  if (!user) {
    return (
      <>
        <CommonToastContainer toasts={toasts} onDismiss={dismissToast} />
        <AuthPage
          onSuccess={(message) => {
            window.history.replaceState(null, '', '/');
            showSuccess(message);
          }}
        />
      </>
    );
  }

  const sidebarItems = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'optimizer', label: 'Route Optimizer', icon: <Navigation className="h-4 w-4" /> },
    { key: 'traffic', label: 'Traffic Control', icon: <Activity className="h-4 w-4" /> },
    { key: 'routes', label: 'Routes', icon: <Route className="h-4 w-4" />, badge: routes.length },
    { key: 'hubs', label: 'Hubs', icon: <MapPin className="h-4 w-4" />, badge: hubs.length },
    { key: 'deliveries', label: 'Deliveries', icon: <Package className="h-4 w-4" />, badge: deliveries.length },
    {
      key: 'analytics',
      label: 'Analytics & Cycles',
      icon: <BarChart3 className="h-4 w-4" />,
      badge: cycles?.totalCycles || undefined,
    },
    ...(isAdmin
      ? [{ key: 'users', label: 'Users', icon: <Users className="h-4 w-4" /> }]
      : []),
  ];

  const kpis = [
    {
      label: 'Active Hubs',
      value: summary?.totalHubs ?? hubs.length,
      icon: <MapPin className="h-4 w-4 text-primary" />,
      targetTab: 'hubs',
      onClick: () => setActiveTab('hubs'),
    },
    {
      label: 'Active Routes',
      value: summary?.activeRoutes ?? routes.filter((r) => !r.isBlocked).length,
      icon: <Route className="h-4 w-4 text-success" />,
      targetTab: 'routes',
      onClick: () => {
        setRouteFilter('open');
        setActiveTab('routes');
      },
    },
    {
      label: 'Blocked Routes',
      value: summary?.blockedRoutes ?? routes.filter((r) => r.isBlocked).length,
      icon: <Activity className="h-4 w-4 text-danger" />,
      targetTab: 'routes',
      onClick: () => {
        setRouteFilter('blocked');
        setActiveTab('routes');
      },
    },
    {
      label: 'Avg Traffic',
      value: `${(summary?.avgTrafficMultiplier ?? 1).toFixed(2)}x`,
      icon: <Activity className="h-4 w-4 text-warning" />,
      targetTab: 'traffic',
      onClick: () => setActiveTab('traffic'),
    },
    {
      label: 'Pending / Rerouted',
      value: (summary?.deliveries?.PENDING ?? 0) + (summary?.deliveries?.REROUTED ?? 0),
      icon: <Package className="h-4 w-4 text-info" />,
      targetTab: 'deliveries',
      onClick: () => setActiveTab('deliveries'),
    },
    {
      label: 'Cycle Alerts',
      value: summary?.cycleCount ?? cycles?.totalCycles ?? 0,
      icon: <GitBranch className="h-4 w-4 text-warning" />,
      targetTab: 'analytics',
      onClick: () => setActiveTab('analytics'),
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-text-primary">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <CommonButton
              size="sm"
              variant="outline"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 px-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </CommonButton>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-white sm:h-9 sm:w-9">
              <Navigation className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-text-primary sm:text-base">
                RouteOps Optimizer
              </h1>
              <p className="hidden truncate text-xs text-text-muted sm:block">
                Smart Delivery Routing · Live Traffic · Fleet Operations
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <CommonBadge variant={socketConnected ? 'success' : 'danger'}>
              <span className={`h-2 w-2 rounded-full ${socketConnected ? 'bg-success' : 'bg-danger'}`} />
              <span className="hidden sm:inline">
                {socketConnected ? 'Live Updates On' : 'Offline'}
              </span>
              <span className="sm:hidden">{socketConnected ? 'Live' : 'Off'}</span>
            </CommonBadge>
          </div>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-61px)]">
        {/* Left Navigation Sidebar (<aside>) */}
        <CommonSidebar
          title="Operations"
          items={sidebarItems}
          activeKey={activeTab}
          onSelect={(key) => {
            if (key === 'routes') setRouteFilter('all');
            setActiveTab(key);
          }}
          mobileOpen={sidebarOpen}
          onMobileClose={() => setSidebarOpen(false)}
          footer={
            <div className="flex flex-col gap-2.5">
              <div className="rounded-md border border-border bg-canvas px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-text-primary">
                    {user.name}
                  </span>
                  <CommonBadge
                    variant={
                      user.role === 'ADMIN'
                        ? 'primary'
                        : user.role === 'DISPATCHER'
                        ? 'info'
                        : 'neutral'
                    }
                    size="sm"
                  >
                    <Shield className="h-3 w-3" />
                    {user.role}
                  </CommonBadge>
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-text-muted">
                  {user.email}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <CommonButton
                  variant="unstyled"
                  fullWidth
                  onClick={() => {
                    setActiveTab('settings');
                    setSidebarOpen(false);
                  }}
                  leftIcon={
                    <Settings
                      className={`h-4 w-4 shrink-0 ${
                        activeTab === 'settings' ? 'text-primary' : 'text-text-muted'
                      }`}
                    />
                  }
                  className={[
                    'flex items-center justify-start gap-2.5 rounded-md border px-2.5 py-2 text-left text-sm font-medium transition-colors',
                    activeTab === 'settings'
                      ? 'border-primary-border bg-primary-soft text-primary'
                      : 'border-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary',
                  ].join(' ')}
                >
                  Settings
                </CommonButton>
                <CommonButton
                  variant="danger-ghost"
                  fullWidth
                  onClick={() => {
                    setSidebarOpen(false);
                    handleSignOut();
                  }}
                  leftIcon={<LogOut className="h-4 w-4 shrink-0" />}
                  className="h-auto justify-start gap-2.5 px-2.5 py-2 text-sm"
                >
                  Sign Out
                </CommonButton>
              </div>
            </div>
          }
        />

        <main className="min-w-0 flex-1 overflow-x-hidden px-3 py-4 sm:px-6 sm:py-5">
          {/* KPI Grid (clickable navigation cards) */}
          <section className="mb-4 grid grid-cols-2 gap-2.5 sm:mb-5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
            {kpis.map((kpi) => (
              <CommonButton
                key={kpi.label}
                variant="unstyled"
                onClick={kpi.onClick}
                className="flex min-w-0 flex-col gap-1 rounded-md border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-primary-soft/30 focus-visible:ring-2 focus-visible:ring-primary/20 sm:px-4 sm:py-3"
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="truncate text-[10px] font-medium text-text-muted uppercase sm:text-[11px]">
                    {kpi.label}
                  </span>
                  <span className="shrink-0">{kpi.icon}</span>
                </div>
                <span className="font-mono text-lg font-bold text-text-primary tabular-nums sm:text-xl">
                  {loading ? '—' : kpi.value}
                </span>
              </CommonButton>
            ))}
          </section>

          {/* Main Content */}
          <div className="min-w-0">
            {activeTab === 'dashboard' && (
              <DashboardTab
                hubs={hubs}
                routes={routes}
                topRoutes={topRoutes}
                cycles={cycles}
                summary={summary}
                trafficLogs={trafficLogs}
                socketConnected={socketConnected}
                liveEvents={liveEvents}
                onNavigate={setActiveTab}
              />
            )}
              {activeTab === 'optimizer' && (
                <RouteOptimizerTab hubs={hubs} routes={routes} onError={showError} />
              )}
              {activeTab === 'traffic' && (
                <TrafficControlTab
                  routes={routes}
                  trafficLogs={trafficLogs}
                  onUpdated={loadAll}
                  onError={showError}
                  onSuccess={showSuccess}
                />
              )}
              {activeTab === 'routes' && (
                <RoutesManagementTab
                  hubs={hubs}
                  routes={routes}
                  initialStatusFilter={routeFilter}
                  onRefresh={loadAll}
                  onError={showError}
                  onSuccess={showSuccess}
                />
              )}
              {activeTab === 'hubs' && (
                <HubsTab
                  hubs={hubs}
                  onRefresh={loadAll}
                  onError={showError}
                  onSuccess={showSuccess}
                />
              )}
              {activeTab === 'deliveries' && (
                <DeliveriesTab
                  hubs={hubs}
                  deliveries={deliveries}
                  onRefresh={loadAll}
                  onError={showError}
                  onSuccess={showSuccess}
                />
              )}
              {activeTab === 'analytics' && (
                <AnalyticsTab
                  hubs={hubs}
                  routes={routes}
                  topRoutes={topRoutes}
                  cycles={cycles}
                  onRefresh={loadAll}
                />
              )}
              {activeTab === 'users' && isAdmin && (
                <UsersTab onError={showError} onSuccess={showSuccess} />
              )}
              {activeTab === 'settings' && (
                <SettingsTab onError={showError} onSuccess={showSuccess} />
              )}
          </div>
        </main>
      </div>
      <CommonToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
