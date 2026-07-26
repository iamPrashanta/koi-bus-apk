"use client";
import React, { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import Metrics from '@/components/Metrics';
import InteractiveMap from '@/components/InteractiveMap';
import TripDrawer from '@/components/TripDrawer';
import FleetTable from '@/components/FleetTable';
import ReplayPanel from '@/components/ReplayPanel';
import RoutesPanel from '@/components/RoutesPanel';
import DriversPanel from '@/components/DriversPanel';
import DevicesPanel from '@/components/DevicesPanel';
import OperatorSetupCard from '@/components/OperatorSetupCard';
import ToastContainer from '@/components/ToastContainer';
import ThemeToggle from '@/components/ThemeToggle';
import { Compass, X, LayoutDashboard, Bus as BusIcon, RotateCcw, ChevronRight } from 'lucide-react';
import { useAuth } from '@/stores/useAuth';
import { useToast } from '@/stores/useToast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { socket } from '@/lib/socket';

export default function AdminPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const pushToast = useToast((s) => s.push);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<string>('');

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    logout();
    window.location.href = '/login';
  };

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now.toUTCString().replace('GMT', 'UTC').replace(/^[A-Za-z]+, /, ''));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Connect Socket.IO
  useEffect(() => {
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, []);

  // Fetch Bootstrap Data
  const { data: bootstrapData } = useQuery({
    queryKey: ['dashboard', 'bootstrap'],
    queryFn: async () => {
      const res = await api.get('/dashboard/bootstrap');
      return res.data;
    },
    refetchInterval: 10000,
  });

  const operatorId = bootstrapData?.operator?.id || 1;

  // Fetch System Health
  const { data: healthData } = useQuery({
    queryKey: ['system', 'health'],
    queryFn: async () => {
      const res = await api.get('/system/health');
      return res.data;
    },
    refetchInterval: 15000,
  });

  // Fetch Live Map Data (trips)
  const { data: liveMapData, refetch: refetchLiveMap } = useQuery({
    queryKey: ['operators', operatorId, 'live-map'],
    queryFn: async () => {
      const res = await api.get(`/operators/${operatorId}/live-map`);
      return res.data;
    },
    refetchInterval: 3000,
  });

  // Fetch active buses (buses with a currently ONGOING trip) — used to
  // overlay live status/speed onto the full fleet list below.
  const { data: fleetData, refetch: refetchFleet } = useQuery({
    queryKey: ['trips', 'buses', 'active'],
    queryFn: async () => {
      const res = await api.get('/trips/buses/active');
      return res.data;
    },
    refetchInterval: 5000,
  });

  // Fetch every bus the operator owns — Fleet Grid's job is to show the
  // whole fleet (including idle buses with no trip yet), not just the
  // subset that happens to have an active trip right now.
  const { data: allBusesData, refetch: refetchAllBuses } = useQuery({
    queryKey: ['buses'],
    queryFn: async () => {
      const res = await api.get('/buses');
      return res.data;
    },
    enabled: !!bootstrapData?.operator,
    refetchInterval: 10000,
  });

  // Fetch Routes — Route Coverage tab uses this directly; Fleet Grid's
  // "Add Bus" / "Dispatch Trip" forms also need the route+bus list, so this
  // is no longer gated to only the routes tab.
  const { data: routesData } = useQuery({
    queryKey: ['routes'],
    queryFn: async () => {
      const res = await api.get('/routes');
      return res.data;
    },
    enabled: !!bootstrapData?.operator,
  });

  // Global stop directory — lets RoutesPanel offer "attach an existing
  // stop" instead of always creating a brand new one.
  const { data: stopsData } = useQuery({
    queryKey: ['stops'],
    queryFn: async () => {
      const res = await api.get('/stops');
      return res.data;
    },
    enabled: activeTab === 'routes',
  });

  // Fetch Driver roster — Drivers Shift tab plus Fleet Grid's dispatch form
  // (needs the off-duty driver list).
  const { data: driversData } = useQuery({
    queryKey: ['driver', 'roster'],
    queryFn: async () => {
      const res = await api.get('/driver/roster');
      return res.data;
    },
    enabled: !!bootstrapData?.operator,
    refetchInterval: 15000,
  });

  // Fetch Devices (Telemetry Devices tab)
  const { data: devicesData } = useQuery({
    queryKey: ['devices'],
    queryFn: async () => {
      const res = await api.get('/devices');
      return res.data;
    },
    enabled: activeTab === 'devices',
  });

  // Listen to socket events for immediate refetch
  useEffect(() => {
    const onTripUpdate = () => {
      refetchLiveMap();
      refetchFleet();
    };
    socket.on('trip:started', onTripUpdate);
    socket.on('trip:ended', onTripUpdate);
    socket.on('location:update', refetchLiveMap);

    return () => {
      socket.off('trip:started', onTripUpdate);
      socket.off('trip:ended', onTripUpdate);
      socket.off('location:update', refetchLiveMap);
    };
  }, [refetchLiveMap, refetchFleet]);

  const activeTripsCount = bootstrapData?.stats?.activeTrips || 0;
  const activeDriversCount = bootstrapData?.stats?.activeDrivers || 0;
  const activeBusesCount = bootstrapData?.stats?.activeBuses || 0;
  const onlineDevicesCount = healthData?.redis?.status === 'healthy' ? activeBusesCount : 0;
  
  const liveTrips = liveMapData?.data?.trips || [];
  const activeBuses = fleetData?.data || [];

  const totalSpeed = liveTrips.reduce((acc: number, curr: any) => acc + (curr.speed || 0), 0);
  const avgSpeedVal = liveTrips.length > 0 ? Math.round(totalSpeed / liveTrips.length) : 0;

  // Fleet Grid's base list is every bus the operator owns, not just the
  // ones currently on an ONGOING trip — a freshly added bus with no trip
  // yet is still part of the fleet, just idle. `activeBuses` (from
  // /trips/buses/active) is only used here to look up whether a given bus
  // currently has a trip, so live status/speed can be overlaid on top.
  const allBuses = (allBusesData?.data || []).filter(
    (b: any) => !bootstrapData?.operator || b.operatorId === bootstrapData.operator.id
  );
  const activeTripByBusId = new Map(activeBuses.map((b: any) => [b.id, b.trip]));

  // For "who's driving this bus right now" in Fleet Grid — cross-reference
  // the driver roster's own currentTrip pointer back to a tripId.
  const driversList = driversData?.data || [];
  const driverByTripId = new Map(
    driversList.filter((d: any) => d.currentTrip).map((d: any) => [d.currentTrip.tripId, { id: d.id, name: d.name }])
  );

  const mappedBuses = allBuses.map((bus: any) => {
    const activeTrip = activeTripByBusId.get(bus.id);
    const liveTrip = activeTrip ? liveTrips.find((t: any) => t.tripId === activeTrip.id) : undefined;
    const assignedDriver = activeTrip ? driverByTripId.get(activeTrip.id) : undefined;
    return {
      ...bus,
      // The Bus model's real column is `registrationNumber` — FleetTable,
      // LeafletMap, and TripDrawer all read `licensePlate` (the mock-data
      // field name they were originally built against). Aliasing here
      // keeps those components unchanged rather than reshaping them.
      licensePlate: bus.registrationNumber,
      trip: activeTrip || null,
      driver: assignedDriver || null,
      // IDLE: no trip dispatched at all. OFFLINE: dispatched but no live
      // telemetry yet. ONLINE/ONGOING: actively reporting a position.
      status: liveTrip?.status || (activeTrip ? 'OFFLINE' : 'IDLE'),
      speed: liveTrip?.speed || 0,
      heading: liveTrip?.heading || 0,
      routeId: liveTrip?.routeId || bus.routeId || '',
      telemetryHistory: liveTrip ? [{
        lat: liveTrip.lat,
        lng: liveTrip.lng,
        speed: liveTrip.speed,
      }] : [],
    };
  });

  // Flat, real-schema route shape shared by RoutesPanel and FleetTable's
  // dispatch/add-bus forms (both need code/name/buses; only RoutesPanel
  // additionally needs the stop sequence).
  const mappedRoutes = (routesData?.data || []).map((r: any) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    isActive: r.isActive,
    buses: r.buses || [],
    stops: (r.versions?.[0]?.routeStops || []).map((rs: any) => ({
      id: rs.stop.id,
      name: rs.stop.name,
      lat: rs.stop.latitude,
      lng: rs.stop.longitude,
      sequence: rs.sequence,
    })),
  }));

  const handleCreateOperator = async (data: { code: string; name: string; type: string }) => {
    try {
      await api.post('/operators', data);
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'bootstrap'] });
      pushToast('success', `Operator "${data.name}" created.`);
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to create operator.');
      throw err;
    }
  };

  const handleCreateRoute = async (data: { code: string; name: string }) => {
    try {
      await api.post('/routes', { ...data, operatorId: bootstrapData.operator.id });
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      pushToast('success', `Route "${data.code}" created.`);
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to create route.');
      throw err;
    }
  };

  const handleToggleRouteActive = async (routeId: number, isActive: boolean) => {
    try {
      await api.put(`/routes/${routeId}`, { isActive });
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      pushToast('success', isActive ? 'Route enabled.' : 'Route disabled.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to update route.');
      throw err;
    }
  };

  const handleAddStop = async (
    routeId: number,
    data: { stopId: number } | { name: string; latitude: number; longitude: number; city: string }
  ) => {
    try {
      await api.post(`/routes/${routeId}/stops`, data);
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['stops'] });
      pushToast('success', 'Stop added to route.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to add stop.');
      throw err;
    }
  };

  const handleRemoveStop = async (routeId: number, stopId: number) => {
    try {
      await api.delete(`/routes/${routeId}/stops/${stopId}`);
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      pushToast('success', 'Stop removed from route.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to remove stop.');
      throw err;
    }
  };

  const handleAddDriver = async (data: { firstName: string; lastName: string; phone: string; password: string; licenseNo: string }) => {
    try {
      await api.post('/driver', data);
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      pushToast('success', `Driver "${data.firstName}" added to crew.`);
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to add driver.');
      throw err;
    }
  };

  const handleCreateBus = async (data: { registrationNumber: string; routeId: number }) => {
    try {
      await api.post('/buses', { ...data, operatorId: bootstrapData.operator.id });
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      pushToast('success', `Bus "${data.registrationNumber}" added to fleet.`);
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to add bus.');
      throw err;
    }
  };

  const handleDispatchTrip = async (data: { routeId: number; busId: number; driverId: number; busType: string }) => {
    try {
      await api.post('/trips/dispatch', data);
      queryClient.invalidateQueries({ queryKey: ['trips', 'buses', 'active'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['operators', operatorId, 'live-map'] });
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'bootstrap'] });
      pushToast('success', 'Trip dispatched and started.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to dispatch trip.');
      throw err;
    }
  };

  const handleScheduleShift = async (data: { routeId: number; busId: number; driverId: number; busType: string; startTime: string }) => {
    try {
      await api.post('/trips/schedule', data);
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      pushToast('success', 'Shift allocated — driver will see it as their upcoming shift.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to allocate shift.');
      throw err;
    }
  };

  const handleEndShift = async (tripId: number) => {
    try {
      await api.post(`/trips/${tripId}/end`);
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      queryClient.invalidateQueries({ queryKey: ['trips', 'buses', 'active'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'bootstrap'] });
      pushToast('success', 'Shift ended — driver is now off duty.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to end shift.');
      throw err;
    }
  };

  const handleReassignDriver = async (tripId: number, driverId: number) => {
    try {
      await api.post(`/trips/${tripId}/assign-driver`, { driverId });
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      queryClient.invalidateQueries({ queryKey: ['trips', 'buses', 'active'] });
      pushToast('success', 'Driver reassigned.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to reassign driver.');
      throw err;
    }
  };

  const handleRemoveDriverFromTrip = async (tripId: number) => {
    try {
      await api.delete(`/trips/${tripId}/assign-driver`);
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      queryClient.invalidateQueries({ queryKey: ['trips', 'buses', 'active'] });
      pushToast('success', 'Driver removed from trip.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to remove driver.');
      throw err;
    }
  };

  const handleRescheduleShift = async (tripId: number, startTime: string) => {
    try {
      await api.put(`/trips/${tripId}/reschedule`, { startTime });
      queryClient.invalidateQueries({ queryKey: ['driver', 'roster'] });
      pushToast('success', 'Shift rescheduled.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to reschedule shift.');
      throw err;
    }
  };

  const handleNotifyDriver = async (driverId: number, message: string) => {
    try {
      await api.post(`/driver/${driverId}/notify`, { message });
      pushToast('success', 'Message sent to driver.');
    } catch (err: any) {
      pushToast('error', err?.response?.data?.error || 'Failed to send message.');
      throw err;
    }
  };

  const globalStats = {
    activeTrips: activeTripsCount,
    activeDrivers: activeDriversCount,
    activeBuses: activeBusesCount,
    onlineDevices: onlineDevicesCount,
    avgSpeed: avgSpeedVal,
    activeAlerts: 0,
  };

  const mobileNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'fleet', label: 'Fleet Grid', icon: BusIcon },
    { id: 'replay', label: 'Route Replay', icon: RotateCcw },
  ];

  const TAB_LABELS: Record<string, string> = {
    dashboard: 'Dashboard',
    fleet: 'Fleet Grid',
    routes: 'Route Coverage',
    drivers: 'Drivers Shift',
    devices: 'Telemetry Devices',
    incidents: 'Incident Control',
    replay: 'Route Replay',
  };

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 dark:bg-[#030303] text-zinc-900 dark:text-gray-100 font-sans antialiased selection:bg-blue-600 selection:text-white">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} incidentsCount={0} />

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="md:hidden flex items-center justify-between h-16 px-4 bg-white/80 dark:bg-black/80 border-b border-zinc-200 dark:border-white/5 sticky top-0 z-40 backdrop-blur-md shrink-0">
            <button onClick={() => setIsMobileMenuOpen(true)} className="flex items-center space-x-3 focus:outline-none cursor-pointer group">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-emerald-500 shadow-md shrink-0 group-hover:scale-105 transition-transform">
                <Compass className="w-6 h-6 text-white animate-spin-slow" />
              </div>
              <div className="text-left">
                <h1 className="text-sm font-display font-bold tracking-wider text-zinc-900 dark:text-white group-hover:text-blue-400 transition-colors">KOI BUS</h1>
              </div>
            </button>
        </div>

        {/* Universal header — every tab gets this, with a breadcrumb trail
            showing where the user is (Operator Dashboard / <Section>). */}
        <header className="hidden md:flex h-16 shrink-0 border-b border-zinc-200 dark:border-white/5 bg-white/60 dark:bg-black/40 backdrop-blur-md px-6 items-center justify-between sticky top-0 z-30">
          <div className="flex items-center space-x-3.5 min-w-0">
            <nav className="flex items-center space-x-1.5 text-xs font-mono text-zinc-500 dark:text-gray-400 min-w-0">
              <span className="truncate">{bootstrapData?.operator?.name || 'Loading...'}</span>
              <ChevronRight className="w-3 h-3 shrink-0 text-zinc-400 dark:text-gray-600" />
              <span className="text-zinc-900 dark:text-white font-bold truncate">{TAB_LABELS[activeTab] || activeTab}</span>
            </nav>
            {activeTab === 'dashboard' && (
              <>
                <div className="h-4 w-[1px] bg-zinc-300 dark:bg-white/10 shrink-0" />
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-md glow-indicator-active shrink-0">LIVE NETWORK</span>
              </>
            )}
          </div>
          <div className="flex items-center space-x-4 shrink-0">
            <div className="flex items-center space-x-1.5 font-mono text-xs text-zinc-500 dark:text-gray-400 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-200 dark:border-white/5 px-3 py-1 rounded-md">
              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
              <span>{currentTime}</span>
            </div>
            <ThemeToggle />
            <div className="flex items-center space-x-2">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-zinc-900 dark:text-white leading-none">{user?.firstName} {user?.lastName}</p>
                <p className="text-[10px] text-zinc-500 dark:text-gray-500 font-mono">ROLE: {user?.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="ml-4 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20 rounded-md text-xs font-bold tracking-wider uppercase transition-colors"
              >
                Log out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 space-y-6">
          {bootstrapData && !bootstrapData.operator ? (
            <OperatorSetupCard onCreate={handleCreateOperator} />
          ) : (
            <>
          {activeTab === 'dashboard' && <Metrics stats={globalStats} />}

          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col xl:flex-row gap-6">
                <InteractiveMap 
                  buses={mappedBuses}
                  routes={[]}
                  selectedBusId={selectedBusId} 
                  onSelectBus={setSelectedBusId} 
                  selectedRouteId={selectedRouteId} 
                  onSelectRoute={setSelectedRouteId} 
                />
                
                {/* Health & Activities Disabled Placeholder */}
                <div className="flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 w-full xl:w-96">
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-4">System Health</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-zinc-500 dark:text-zinc-400">Database</span>
                      <span className={healthData?.database?.status === 'healthy' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{healthData?.database?.status || 'Loading'}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-zinc-500 dark:text-zinc-400">Redis Cache</span>
                      <span className={healthData?.redis?.status === 'healthy' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{healthData?.redis?.status || 'Loading'}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-zinc-500 dark:text-zinc-400">WebSocket</span>
                      <span className={healthData?.websocket?.status === 'healthy' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{healthData?.websocket?.status || 'Loading'}</span>
                    </div>
                  </div>

                  <div className="mt-8 border-t border-zinc-200 dark:border-zinc-800 pt-4 flex flex-col items-center justify-center flex-1">
                     <p className="text-zinc-400 dark:text-zinc-500 text-sm font-mono tracking-widest uppercase">Incidents Disabled</p>
                     <p className="text-zinc-400 dark:text-zinc-600 text-xs mt-2">Coming in Phase 6</p>
                  </div>
                </div>
              </div>

              <FleetTable
                buses={mappedBuses}
                onSelectBus={setSelectedBusId}
                routes={mappedRoutes}
                drivers={driversData?.data || []}
                onCreateBus={handleCreateBus}
                onDispatchTrip={handleDispatchTrip}
                onScheduleShift={handleScheduleShift}
                onReassignDriver={handleReassignDriver}
                onRemoveDriverFromTrip={handleRemoveDriverFromTrip}
                onNotifyDriver={handleNotifyDriver}
              />
            </div>
          )}

          {activeTab === 'fleet' && (
            <div className="space-y-6 animate-fade-in">
              <FleetTable
                buses={mappedBuses}
                onSelectBus={(id) => { setSelectedBusId(id); setActiveTab('dashboard'); }}
                routes={mappedRoutes}
                drivers={driversData?.data || []}
                onCreateBus={handleCreateBus}
                onDispatchTrip={handleDispatchTrip}
                onScheduleShift={handleScheduleShift}
                onReassignDriver={handleReassignDriver}
                onRemoveDriverFromTrip={handleRemoveDriverFromTrip}
                onNotifyDriver={handleNotifyDriver}
              />
            </div>
          )}

          {activeTab === 'routes' && (
            <div className="animate-fade-in">
              <RoutesPanel
                routes={mappedRoutes}
                allStops={stopsData?.data || []}
                selectedRouteId={selectedRouteId}
                onSelectRoute={setSelectedRouteId}
                onCreateRoute={handleCreateRoute}
                onToggleRouteActive={handleToggleRouteActive}
                onAddStop={handleAddStop}
                onRemoveStop={handleRemoveStop}
              />
            </div>
          )}

          {activeTab === 'drivers' && (
            <div className="animate-fade-in">
              <DriversPanel
                drivers={driversData?.data || []}
                onAddDriver={handleAddDriver}
                onEndShift={handleEndShift}
                onRescheduleShift={handleRescheduleShift}
                onNotifyDriver={handleNotifyDriver}
              />
            </div>
          )}

          {activeTab === 'devices' && (
            <div className="animate-fade-in">
              <DevicesPanel devices={devicesData?.data || []} />
            </div>
          )}

          {activeTab === 'replay' && (
            <div className="animate-fade-in">
              <ReplayPanel routes={[]} />
            </div>
          )}
            </>
          )}
        </main>
      </div>

      <TripDrawer busId={selectedBusId} onClose={() => setSelectedBusId(null)} buses={mappedBuses} drivers={[]} routes={[]} devices={[]} onCenterMap={() => {}} onSetTab={(tab) => { setActiveTab(tab); setSelectedBusId(null); }} />

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-white/98 dark:bg-[#030303]/98 backdrop-blur-lg flex flex-col p-6 animate-fade-in md:hidden">
          {/* Mobile menu implementation omitted for brevity, logic follows desktop */}
        </div>
      )}

      <ToastContainer />
    </div>
  );
}
