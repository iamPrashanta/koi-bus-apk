import React, { useState } from 'react';
import { Search, Navigation, Plus, Send, Loader2, UserCog, X, MessageSquare, Check } from 'lucide-react';
import { RealRoute, RealDriver } from '../types';

interface FleetTableProps {
  buses: any[];
  onSelectBus: (busId: string | null) => void;
  routes?: RealRoute[];
  drivers?: RealDriver[];
  onCreateBus?: (data: { registrationNumber: string; routeId: number }) => Promise<void>;
  onDispatchTrip?: (data: { routeId: number; busId: number; driverId: number; busType: string }) => Promise<void>;
  onScheduleShift?: (data: { routeId: number; busId: number; driverId: number; busType: string; startTime: string }) => Promise<void>;
  onReassignDriver?: (tripId: number, driverId: number) => Promise<void>;
  onRemoveDriverFromTrip?: (tripId: number) => Promise<void>;
  onNotifyDriver?: (driverId: number, message: string) => Promise<void>;
}

type SortField = 'licensePlate' | 'speed' | 'passengerCount' | 'scheduleDelay';
type SortOrder = 'asc' | 'desc';

const BUS_TYPES = ['LOCAL', 'EXPRESS', 'AC', 'SUPER'];

const selectClass = 'w-full p-2 bg-zinc-100 dark:bg-[#0a0a0c] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white focus:outline-none';
const inputClass = 'w-full p-2 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-600 focus:outline-none focus:border-blue-500';
const cancelButtonClass = 'px-3 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded-lg text-[10px] font-semibold transition';

function AddBusForm({ routes, onCreateBus, onDone }: { routes: RealRoute[]; onCreateBus: NonNullable<FleetTableProps['onCreateBus']>; onDone: () => void }) {
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [routeId, setRouteId] = useState(routes[0]?.id ? String(routes[0].id) : '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!routeId) { setError('Select a route first'); return; }
    setSubmitting(true);
    try {
      await onCreateBus({ registrationNumber, routeId: Number(routeId) });
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to add bus');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-xl p-4 border border-zinc-200 dark:border-white/10 space-y-3">
      <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/70">Add Bus to Fleet</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <input
          type="text"
          required
          placeholder="Registration No. (e.g. WB-01-1234)"
          value={registrationNumber}
          onChange={(e) => setRegistrationNumber(e.target.value)}
          className={inputClass}
        />
        <select value={routeId} onChange={(e) => setRouteId(e.target.value)} className={selectClass}>
          <option value="">-- Select route --</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>[{r.code}] {r.name}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[10px] tracking-wider rounded-lg transition flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
            ADD BUS
          </button>
          <button type="button" onClick={onDone} className={cancelButtonClass}>
            Cancel
          </button>
        </div>
      </div>
      {error && <p className="text-[10px] text-red-500 dark:text-red-400">{error}</p>}
    </form>
  );
}

function toLocalDatetimeInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function DispatchTripForm({
  routes,
  drivers,
  onDispatchTrip,
  onScheduleShift,
  onDone,
}: {
  routes: RealRoute[];
  drivers: RealDriver[];
  onDispatchTrip: NonNullable<FleetTableProps['onDispatchTrip']>;
  onScheduleShift?: FleetTableProps['onScheduleShift'];
  onDone: () => void;
}) {
  const [routeId, setRouteId] = useState(routes[0]?.id ? String(routes[0].id) : '');
  const [busId, setBusId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [busType, setBusType] = useState('LOCAL');
  const [startNow, setStartNow] = useState(true);
  const [startTime, setStartTime] = useState(() => toLocalDatetimeInputValue(new Date()));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const availableBuses = routes.find((r) => String(r.id) === routeId)?.buses || [];
  // A driver is only unavailable while genuinely ONGOING right now — one
  // with a future scheduled shift can still be booked for a different slot.
  const bookableDrivers = drivers.filter((d) => !d.onDuty);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!routeId || !busId || !driverId) { setError('Route, bus, and driver are all required'); return; }
    if (!startNow && !startTime) { setError('Pick a date and time for the shift'); return; }

    setSubmitting(true);
    try {
      if (startNow) {
        await onDispatchTrip({ routeId: Number(routeId), busId: Number(busId), driverId: Number(driverId), busType });
      } else if (onScheduleShift) {
        await onScheduleShift({
          routeId: Number(routeId),
          busId: Number(busId),
          driverId: Number(driverId),
          busType,
          startTime: new Date(startTime).toISOString(),
        });
      }
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save shift');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-xl p-4 border border-zinc-200 dark:border-white/10 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/70">
          {startNow ? 'Dispatch New Trip' : 'Allocate Driver Shift'}
        </h3>
        {onScheduleShift && (
          <div className="flex items-center gap-1 text-[10px] font-mono">
            <button
              type="button"
              onClick={() => setStartNow(true)}
              className={`px-2 py-1 rounded ${startNow ? 'bg-blue-600 text-white' : 'bg-black/5 dark:bg-white/5 text-zinc-500 dark:text-gray-400'}`}
            >
              Start now
            </button>
            <button
              type="button"
              onClick={() => setStartNow(false)}
              className={`px-2 py-1 rounded ${!startNow ? 'bg-blue-600 text-white' : 'bg-black/5 dark:bg-white/5 text-zinc-500 dark:text-gray-400'}`}
            >
              Schedule for later
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <select value={routeId} onChange={(e) => { setRouteId(e.target.value); setBusId(''); }} className={selectClass}>
          <option value="">-- Route --</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>[{r.code}] {r.name}</option>
          ))}
        </select>
        <select value={busId} onChange={(e) => setBusId(e.target.value)} className={selectClass} disabled={!routeId}>
          <option value="">-- Bus on route --</option>
          {availableBuses.map((b) => (
            <option key={b.id} value={b.id}>{b.registrationNumber}</option>
          ))}
        </select>
        <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className={selectClass}>
          <option value="">-- Available driver --</option>
          {bookableDrivers.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select value={busType} onChange={(e) => setBusType(e.target.value)} className={selectClass}>
          {BUS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {!startNow && (
        <div className="space-y-1">
          <label className="text-[10px] font-mono text-zinc-500 dark:text-gray-400 uppercase tracking-wider">Shift start date &amp; time</label>
          <input
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={selectClass}
          />
        </div>
      )}

      {routeId && availableBuses.length === 0 && (
        <p className="text-[10px] text-amber-600 dark:text-amber-400">No buses assigned to this route yet — add one first.</p>
      )}
      {error && <p className="text-[10px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[10px] tracking-wider rounded-lg transition flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
          {startNow ? 'START TRIP' : 'ALLOCATE SHIFT'}
        </button>
        <button type="button" onClick={onDone} className={cancelButtonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function DriverManageRow({
  bus,
  drivers,
  onReassignDriver,
  onRemoveDriverFromTrip,
  onNotifyDriver,
  onDone,
}: {
  bus: any;
  drivers: RealDriver[];
  onReassignDriver?: FleetTableProps['onReassignDriver'];
  onRemoveDriverFromTrip?: FleetTableProps['onRemoveDriverFromTrip'];
  onNotifyDriver?: FleetTableProps['onNotifyDriver'];
  onDone: () => void;
}) {
  const tripId = bus.trip?.id;
  const currentDriverId = bus.driver?.id;
  const [selectedDriverId, setSelectedDriverId] = useState(currentDriverId ? String(currentDriverId) : '');
  const [message, setMessage] = useState('');
  const [busyAction, setBusyAction] = useState<'reassign' | 'remove' | 'notify' | null>(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  // Anyone off-duty, plus whoever is already driving this bus (so re-saving
  // the same driver isn't blocked by the dropdown excluding them).
  const selectableDrivers = drivers.filter((d) => !d.onDuty || d.id === currentDriverId);

  const handleReassign = async () => {
    if (!tripId || !selectedDriverId) return;
    setError('');
    setBusyAction('reassign');
    try {
      await onReassignDriver!(tripId, Number(selectedDriverId));
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to reassign driver');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemove = async () => {
    if (!tripId) return;
    setError('');
    setBusyAction('remove');
    try {
      await onRemoveDriverFromTrip!(tripId);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to remove driver');
    } finally {
      setBusyAction(null);
    }
  };

  const handleNotify = async () => {
    if (!currentDriverId || !message.trim()) return;
    setError('');
    setBusyAction('notify');
    try {
      await onNotifyDriver!(currentDriverId, message.trim());
      setMessage('');
      setSent(true);
      setTimeout(() => setSent(false), 2000);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to send message');
    } finally {
      setBusyAction(null);
    }
  };

  if (!tripId) {
    return (
      <tr>
        <td colSpan={5} className="p-3 bg-black/[0.02] dark:bg-white/[0.02] border-b border-zinc-200 dark:border-white/5">
          <p className="text-[11px] text-zinc-500 dark:text-gray-400">This bus has no active trip — dispatch it first to assign a driver.</p>
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td colSpan={5} className="p-4 bg-black/[0.02] dark:bg-white/[0.02] border-b border-zinc-200 dark:border-white/5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/70">Reassign driver</p>
            <div className="flex gap-2">
              <select value={selectedDriverId} onChange={(e) => setSelectedDriverId(e.target.value)} className={selectClass}>
                <option value="">-- Select driver --</option>
                {selectableDrivers.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}{d.id === currentDriverId ? ' (current)' : ''}</option>
                ))}
              </select>
              <button
                onClick={handleReassign}
                disabled={!selectedDriverId || busyAction !== null}
                className="shrink-0 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-[10px] font-semibold transition disabled:opacity-60 flex items-center gap-1"
              >
                {busyAction === 'reassign' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                Save
              </button>
              {currentDriverId && (
                <button
                  onClick={handleRemove}
                  disabled={busyAction !== null}
                  className="shrink-0 px-2 py-2 bg-red-500/10 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white border border-red-500/20 rounded-md transition disabled:opacity-60"
                  title="Remove driver from this trip"
                >
                  {busyAction === 'remove' ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                </button>
              )}
            </div>
          </div>

          {currentDriverId && onNotifyDriver && (
            <div className="space-y-2">
              <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/70">Notify {bus.driver?.name}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Short message (e.g. traffic ahead, take detour)"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={500}
                  className={inputClass}
                />
                <button
                  onClick={handleNotify}
                  disabled={!message.trim() || busyAction !== null}
                  className="shrink-0 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-[10px] font-semibold transition disabled:opacity-60 flex items-center gap-1"
                >
                  {busyAction === 'notify' ? <Loader2 className="w-3 h-3 animate-spin" /> : sent ? <Check className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
                  {sent ? 'Sent' : 'Send'}
                </button>
              </div>
            </div>
          )}
        </div>
        {error && <p className="text-[10px] text-red-500 dark:text-red-400 mt-2">{error}</p>}
        <button onClick={onDone} className={`${cancelButtonClass} mt-3`}>Close</button>
      </td>
    </tr>
  );
}

export default function FleetTable({
  buses,
  onSelectBus,
  routes = [],
  drivers = [],
  onCreateBus,
  onDispatchTrip,
  onScheduleShift,
  onReassignDriver,
  onRemoveDriverFromTrip,
  onNotifyDriver,
}: FleetTableProps) {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('licensePlate');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [activeForm, setActiveForm] = useState<'none' | 'add-bus' | 'dispatch'>('none');
  const [manageDriverBusId, setManageDriverBusId] = useState<string | null>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filteredBuses = buses
    .filter((bus) => {
      const licensePlate = bus.licensePlate || '';
      const matchesSearch = licensePlate.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesSearch;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortField === 'licensePlate') {
        comparison = (a.licensePlate || '').localeCompare(b.licensePlate || '');
      } else if (sortField === 'speed') {
        comparison = (a.speed || 0) - (b.speed || 0);
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const canManageDrivers = !!(onReassignDriver || onRemoveDriverFromTrip);

  return (
    <div className="glass-panel rounded-2xl p-6 border border-zinc-200 dark:border-white/5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-semibold text-zinc-900 dark:text-white tracking-wide">Fleet Operations Grid</h2>
          <p className="text-xs text-zinc-500 dark:text-gray-400">Sort, query, and manage active dispatch assets.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-lg px-3 py-1.5 w-64">
            <Search className="w-4 h-4 text-zinc-400 dark:text-gray-500 mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Search plate..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-500 focus:outline-none w-full"
            />
          </div>

          {onCreateBus && (
            <button
              onClick={() => setActiveForm((v) => (v === 'add-bus' ? 'none' : 'add-bus'))}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded-lg text-[10px] font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" /> ADD BUS
            </button>
          )}

          {onDispatchTrip && (
            <button
              onClick={() => setActiveForm((v) => (v === 'dispatch' ? 'none' : 'dispatch'))}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-white border border-emerald-500/20 rounded-lg text-[10px] font-semibold transition"
            >
              <Send className="w-3.5 h-3.5" /> DISPATCH TRIP
            </button>
          )}
        </div>
      </div>

      {activeForm === 'add-bus' && onCreateBus && (
        <AddBusForm routes={routes} onCreateBus={onCreateBus} onDone={() => setActiveForm('none')} />
      )}

      {activeForm === 'dispatch' && onDispatchTrip && (
        <DispatchTripForm routes={routes} drivers={drivers} onDispatchTrip={onDispatchTrip} onScheduleShift={onScheduleShift} onDone={() => setActiveForm('none')} />
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-white/5">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-black/[0.02] dark:bg-white/[0.02] border-b border-zinc-200 dark:border-white/5 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/50">
              <th className="p-4 cursor-pointer hover:text-zinc-900 dark:hover:text-white" onClick={() => handleSort('licensePlate')}>
                Bus ID {sortField === 'licensePlate' && (sortOrder === 'asc' ? '▲' : '▼')}
              </th>
              <th className="p-4">Status</th>
              <th className="p-4">Driver</th>
              <th className="p-4 cursor-pointer hover:text-zinc-900 dark:hover:text-white" onClick={() => handleSort('speed')}>
                Velocity {sortField === 'speed' && (sortOrder === 'asc' ? '▲' : '▼')}
              </th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-white/5 text-xs text-zinc-600 dark:text-gray-300">
            {filteredBuses.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-zinc-400 dark:text-gray-500 font-sans">
                  No operational fleet buses found matching current search filters.
                </td>
              </tr>
            ) : (
              filteredBuses.map((bus) => {
                const isOnline = bus.status === 'ONGOING' || bus.status === 'ONLINE';
                const statusBadge = isOnline ? (
                  <span className="flex items-center space-x-1.5 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full w-fit animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 glow-indicator-active" />
                    <span className="font-mono text-[9px] uppercase tracking-wider">ONLINE</span>
                  </span>
                ) : (
                  <span className="flex items-center space-x-1.5 text-zinc-500 dark:text-gray-400 bg-zinc-500/10 border border-zinc-500/20 px-2.5 py-1 rounded-full w-fit">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-gray-500" />
                    <span className="font-mono text-[9px] uppercase tracking-wider">{bus.status || 'OFFLINE'}</span>
                  </span>
                );

                return (
                  <React.Fragment key={bus.id}>
                    <tr className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors duration-150 align-middle relative group">
                      <td className="p-4 font-mono font-semibold text-zinc-900 dark:text-white">
                        <button
                          onClick={() => onSelectBus(bus.id)}
                          className="text-left hover:text-blue-600 dark:hover:text-blue-400 transition"
                        >
                          {bus.licensePlate}
                        </button>
                      </td>

                      <td className="p-4">{statusBadge}</td>

                      <td className="p-4">
                        {bus.driver ? (
                          <span className="text-zinc-900 dark:text-white font-medium">{bus.driver.name}</span>
                        ) : (
                          <span className="text-zinc-400 dark:text-gray-500 italic">Unassigned</span>
                        )}
                      </td>

                      <td className="p-4 font-mono font-medium text-zinc-900 dark:text-white text-sm">
                        {bus.speed || 0} <span className="text-[10px] text-zinc-400 dark:text-gray-500 font-normal">MPH</span>
                      </td>

                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          {canManageDrivers && (
                            <button
                              onClick={() => setManageDriverBusId((v) => (v === bus.id ? null : bus.id))}
                              className="px-2 py-1 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded transition text-[10px] font-semibold flex items-center space-x-1"
                              title="Manage driver"
                            >
                              <UserCog className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onSelectBus(bus.id)}
                            className="px-2 py-1 bg-blue-500/15 hover:bg-blue-500 text-blue-600 dark:text-blue-400 hover:text-white border border-blue-500/20 rounded transition text-[10px] font-semibold flex items-center space-x-1"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>LOCATE</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                    {manageDriverBusId === bus.id && (
                      <DriverManageRow
                        bus={bus}
                        drivers={drivers}
                        onReassignDriver={onReassignDriver}
                        onRemoveDriverFromTrip={onRemoveDriverFromTrip}
                        onNotifyDriver={onNotifyDriver}
                        onDone={() => setManageDriverBusId(null)}
                      />
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
