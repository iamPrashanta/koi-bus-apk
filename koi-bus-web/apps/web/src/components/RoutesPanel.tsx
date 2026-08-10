import React, { useState } from 'react';
import { RealRoute, RealStop } from '../types';
import { MapPin, Bus as BusIcon, Compass, CheckCircle2, Plus, Loader2, X, Power } from 'lucide-react';

interface RoutesPanelProps {
  routes: RealRoute[];
  allStops: RealStop[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string | null) => void;
  onCreateRoute: (data: { code: string; name: string }) => Promise<void>;
  onToggleRouteActive: (routeId: number, isActive: boolean) => Promise<void>;
  onAddStop: (
    routeId: number,
    data: { stopId: number } | { name: string; latitude: number; longitude: number; city: string }
  ) => Promise<void>;
  onRemoveStop: (routeId: number, stopId: number) => Promise<void>;
}

const inputClass = 'w-full p-2 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-600 focus:outline-none focus:border-blue-500';
const selectClass = 'w-full p-2 bg-zinc-100 dark:bg-[#0a0a0c] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white focus:outline-none';
const cancelButtonClass = 'px-3 py-1.5 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded-lg text-[10px] font-semibold transition';

function NewRouteForm({ onCreateRoute, onDone }: { onCreateRoute: RoutesPanelProps['onCreateRoute']; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreateRoute({ code, name });
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create route');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5 p-3 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-xl">
      <input
        type="text"
        required
        placeholder="Line code (e.g. R7)"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className={inputClass}
      />
      <input
        type="text"
        required
        placeholder="Line name (e.g. Howrah - Salt Lake)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={inputClass}
      />
      {error && <p className="text-[10px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[10px] tracking-wider rounded-lg transition flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
          CREATE LINE
        </button>
        <button type="button" onClick={onDone} className={cancelButtonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddStopForm({
  routeId,
  routeStopIds,
  allStops,
  onAddStop,
  onDone,
}: {
  routeId: number;
  routeStopIds: number[];
  allStops: RealStop[];
  onAddStop: RoutesPanelProps['onAddStop'];
  onDone: () => void;
}) {
  const [mode, setMode] = useState<'existing' | 'new'>(allStops.length > 0 ? 'existing' : 'new');
  const availableStops = allStops.filter((s) => !routeStopIds.includes(s.id));
  const [stopId, setStopId] = useState(availableStops[0]?.id ? String(availableStops[0].id) : '');
  const [name, setName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [city, setCity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'existing') {
      if (!stopId) { setError('Select a stop'); return; }
    } else {
      const lat = Number(latitude);
      const lng = Number(longitude);
      if (Number.isNaN(lat) || lat < -90 || lat > 90) {
        setError('Latitude must be a number between -90 and 90');
        return;
      }
      if (Number.isNaN(lng) || lng < -180 || lng > 180) {
        setError('Longitude must be a number between -180 and 180');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'existing') {
        await onAddStop(routeId, { stopId: Number(stopId) });
      } else {
        await onAddStop(routeId, { name, latitude: Number(latitude), longitude: Number(longitude), city });
      }
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to add stop');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5 p-3 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-xl">
      <div className="flex items-center gap-1 text-[10px] font-mono">
        <button
          type="button"
          onClick={() => setMode('existing')}
          className={`px-2 py-1 rounded ${mode === 'existing' ? 'bg-blue-600 text-white' : 'bg-black/5 dark:bg-white/5 text-zinc-500 dark:text-gray-400'}`}
        >
          Existing stop
        </button>
        <button
          type="button"
          onClick={() => setMode('new')}
          className={`px-2 py-1 rounded ${mode === 'new' ? 'bg-blue-600 text-white' : 'bg-black/5 dark:bg-white/5 text-zinc-500 dark:text-gray-400'}`}
        >
          New stop
        </button>
      </div>

      {mode === 'existing' ? (
        availableStops.length === 0 ? (
          <p className="text-[10px] text-zinc-400 dark:text-gray-500">No other stops in the directory yet — create a new one instead.</p>
        ) : (
          <select value={stopId} onChange={(e) => setStopId(e.target.value)} className={selectClass}>
            {availableStops.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.city})</option>
            ))}
          </select>
        )
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <input type="text" required placeholder="Stop name" value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} col-span-2`} />
          <input type="text" required placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} className={`${inputClass} col-span-2`} />
          <input type="number" step="any" min={-90} max={90} required placeholder="Latitude (-90 to 90)" value={latitude} onChange={(e) => setLatitude(e.target.value)} className={inputClass} />
          <input type="number" step="any" min={-180} max={180} required placeholder="Longitude (-180 to 180)" value={longitude} onChange={(e) => setLongitude(e.target.value)} className={inputClass} />
        </div>
      )}

      {error && <p className="text-[10px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting || (mode === 'existing' && availableStops.length === 0)}
          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[10px] tracking-wider rounded-lg transition flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
          ADD STOP
        </button>
        <button type="button" onClick={onDone} className={cancelButtonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function RoutesPanel({
  routes,
  allStops,
  selectedRouteId,
  onSelectRoute,
  onCreateRoute,
  onToggleRouteActive,
  onAddStop,
  onRemoveStop,
}: RoutesPanelProps) {
  const [activeId, setActiveId] = useState<number | null>(
    selectedRouteId ? Number(selectedRouteId) : routes[0]?.id ?? null
  );
  const [showNewRouteForm, setShowNewRouteForm] = useState(false);
  const [showAddStopForm, setShowAddStopForm] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);
  const [removingStopId, setRemovingStopId] = useState<number | null>(null);

  if (routes.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-12 border border-zinc-200 dark:border-white/5 text-center space-y-4 max-w-md mx-auto">
        <MapPin className="w-8 h-8 text-zinc-400 dark:text-gray-600 mx-auto" />
        <p className="text-sm text-zinc-500 dark:text-gray-400">No routes configured for this operator yet.</p>
        {showNewRouteForm ? (
          <NewRouteForm onCreateRoute={onCreateRoute} onDone={() => setShowNewRouteForm(false)} />
        ) : (
          <button
            onClick={() => setShowNewRouteForm(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold tracking-wide transition"
          >
            <Plus className="w-3.5 h-3.5" /> New Route
          </button>
        )}
      </div>
    );
  }

  const selectedRoute = routes.find((r) => r.id === activeId) || routes[0];

  const handleToggleActive = async () => {
    setTogglingActive(true);
    try {
      await onToggleRouteActive(selectedRoute.id, !selectedRoute.isActive);
    } finally {
      setTogglingActive(false);
    }
  };

  const handleRemoveStop = async (stopId: number) => {
    setRemovingStopId(stopId);
    try {
      await onRemoveStop(selectedRoute.id, stopId);
    } finally {
      setRemovingStopId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Route List Selection Panel */}
      <div className="lg:col-span-1 glass-panel rounded-2xl p-4 border border-zinc-200 dark:border-white/5 space-y-3 flex flex-col h-[550px]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-display font-semibold text-zinc-900 dark:text-white tracking-wide">Route Coverage Lines</h2>
            <p className="text-[11px] text-zinc-500 dark:text-gray-400">Select a line to inspect its stops and assigned fleet.</p>
          </div>
          <button
            onClick={() => setShowNewRouteForm((v) => !v)}
            className="shrink-0 p-1.5 bg-blue-500/15 hover:bg-blue-500 text-blue-600 dark:text-blue-400 hover:text-white border border-blue-500/20 rounded-lg transition"
            title="Add new route"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {showNewRouteForm && (
          <NewRouteForm onCreateRoute={onCreateRoute} onDone={() => setShowNewRouteForm(false)} />
        )}

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {routes.map((route) => {
            const isSelected = activeId === route.id;
            return (
              <button
                key={route.id}
                onClick={() => {
                  setActiveId(route.id);
                  onSelectRoute(String(route.id));
                }}
                className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between group ${
                  isSelected
                    ? 'bg-black/[0.03] dark:bg-white/[0.03] border-zinc-300 dark:border-white/15 shadow-lg'
                    : 'bg-transparent border-zinc-200 dark:border-white/5 hover:bg-black/[0.01] dark:hover:bg-white/[0.01] hover:border-zinc-300 dark:hover:border-white/10'
                } ${!route.isActive ? 'opacity-60' : ''}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold text-blue-700 dark:text-white bg-blue-500/20 border border-blue-500/30">
                      {route.code}
                    </span>
                    <span className="text-xs font-bold text-zinc-700 dark:text-gray-200 group-hover:text-zinc-900 dark:group-hover:text-white transition">
                      {route.name}
                    </span>
                    {!route.isActive && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-gray-700/40 text-zinc-500 dark:text-gray-400 border border-zinc-300 dark:border-gray-600/40 uppercase">
                        Disabled
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-500 dark:text-gray-400">{route.stops.length} stops</p>
                </div>

                <span className="text-xs font-mono font-bold text-zinc-900 dark:text-white shrink-0">
                  {route.buses.length} Bus{route.buses.length === 1 ? '' : 'es'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Route Detail Panel */}
      {selectedRoute && (
        <div className="lg:col-span-2 glass-panel rounded-2xl p-5 border border-zinc-200 dark:border-white/5 flex flex-col h-[550px] overflow-y-auto space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-200 dark:border-white/5 pb-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-500/10 border border-blue-500/30">
                <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-base font-display font-bold text-zinc-900 dark:text-white flex items-center">
                  {selectedRoute.name}
                  <span className="ml-2 text-xs font-mono text-zinc-500 dark:text-gray-400 font-normal">[{selectedRoute.code}]</span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-gray-400">
                  {selectedRoute.isActive ? 'Active line' : 'Currently disabled'}
                </p>
              </div>
            </div>

            <button
              onClick={handleToggleActive}
              disabled={togglingActive}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold tracking-wide transition border disabled:opacity-60 ${
                selectedRoute.isActive
                  ? 'bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-white border-emerald-500/30'
                  : 'bg-zinc-500/10 hover:bg-zinc-500 text-zinc-500 dark:text-gray-400 hover:text-white border-zinc-400/30'
              }`}
            >
              {togglingActive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
              {selectedRoute.isActive ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          {/* Core stats — only real counts, nothing derived/invented */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-black/[0.01] dark:bg-white/[0.01] border border-zinc-200 dark:border-white/5 rounded-xl">
              <span className="text-[9px] font-mono text-zinc-500 dark:text-gray-500 uppercase block">Stops on route</span>
              <span className="text-lg font-display font-bold text-zinc-900 dark:text-white">{selectedRoute.stops.length}</span>
            </div>
            <div className="p-3 bg-black/[0.01] dark:bg-white/[0.01] border border-zinc-200 dark:border-white/5 rounded-xl">
              <span className="text-[9px] font-mono text-zinc-500 dark:text-gray-500 uppercase block">Assigned buses</span>
              <span className="text-lg font-display font-bold text-blue-600 dark:text-blue-400">{selectedRoute.buses.length}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Stops Checklist */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1.5">
                  <MapPin className="w-4 h-4 text-zinc-400 dark:text-gray-400 shrink-0" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/40">Scheduled Stops</h3>
                </div>
                <button
                  onClick={() => setShowAddStopForm((v) => !v)}
                  className="shrink-0 p-1 bg-blue-500/15 hover:bg-blue-500 text-blue-600 dark:text-blue-400 hover:text-white border border-blue-500/20 rounded-md transition"
                  title="Add stop to route"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {showAddStopForm && (
                <AddStopForm
                  routeId={selectedRoute.id}
                  routeStopIds={selectedRoute.stops.map((s) => s.id)}
                  allStops={allStops}
                  onAddStop={onAddStop}
                  onDone={() => setShowAddStopForm(false)}
                />
              )}

              {selectedRoute.stops.length === 0 ? (
                <p className="text-xs text-zinc-400 dark:text-gray-500 p-4 bg-black/[0.01] dark:bg-white/[0.01] rounded-lg border border-zinc-200 dark:border-white/5 text-center">
                  No stop sequence published for this route yet.
                </p>
              ) : (
                <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-[1px] before:bg-zinc-200 dark:before:bg-white/10">
                  {selectedRoute.stops.map((stop, sIdx) => {
                    const isTerminus = sIdx === 0 || sIdx === selectedRoute.stops.length - 1;
                    return (
                      <div key={stop.id} className="flex items-center pl-7 relative group">
                        <span
                          className={`absolute left-1.5 top-1.5 -translate-x-1/2 w-3.5 h-3.5 rounded-full border bg-white dark:bg-[#0e0e11] flex items-center justify-center transition-all ${
                            isTerminus ? 'border-amber-400 scale-110 shadow' : 'border-blue-400'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isTerminus ? 'bg-amber-400' : 'bg-blue-400'}`} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="text-xs font-semibold text-zinc-700 dark:text-gray-200 block truncate leading-none">
                            {stop.name}
                          </span>
                          <span className="text-[9px] text-zinc-400 dark:text-gray-500 font-mono">
                            LAT: {stop.lat.toFixed(4)} | LNG: {stop.lng.toFixed(4)}
                          </span>
                        </div>
                        {isTerminus && (
                          <span className="text-[9px] px-1 bg-amber-400/10 text-amber-600 dark:text-amber-400 font-mono border border-amber-400/20 rounded uppercase mr-1.5">
                            Terminus
                          </span>
                        )}
                        <button
                          onClick={() => handleRemoveStop(stop.id)}
                          disabled={removingStopId === stop.id}
                          className="shrink-0 p-1 text-zinc-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 rounded transition opacity-0 group-hover:opacity-100 disabled:opacity-60"
                          title="Remove stop"
                        >
                          {removingStopId === stop.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assigned buses */}
            <div className="space-y-3">
              <div className="flex items-center space-x-1.5">
                <BusIcon className="w-4 h-4 text-zinc-400 dark:text-gray-400 shrink-0" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/40">Assigned Fleet</h3>
              </div>

              <div className="space-y-2.5">
                {selectedRoute.buses.length === 0 ? (
                  <p className="text-xs text-zinc-400 dark:text-gray-500 p-4 bg-black/[0.01] dark:bg-white/[0.01] rounded-lg border border-zinc-200 dark:border-white/5 text-center">
                    No buses assigned to this route yet.
                  </p>
                ) : (
                  selectedRoute.buses.map((bus) => (
                    <div
                      key={bus.id}
                      className="p-3 bg-black/[0.01] hover:bg-black/[0.02] dark:bg-white/[0.01] dark:hover:bg-white/[0.02] border border-zinc-200 dark:border-white/5 rounded-lg transition flex items-center justify-between"
                    >
                      <span className="font-mono text-xs font-bold text-zinc-900 dark:text-white">{bus.registrationNumber}</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
