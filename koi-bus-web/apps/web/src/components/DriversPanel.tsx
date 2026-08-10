import React, { useState } from 'react';
import { RealDriver } from '../types';
import { Users, Phone, BadgeCheck, Calendar, Route as RouteIcon, Search, Plus, Loader2, Square, Clock, Pencil, Check, MessageSquare } from 'lucide-react';

interface DriversPanelProps {
  drivers: RealDriver[];
  onAddDriver: (data: { firstName: string; lastName: string; phone: string; password: string; licenseNo: string }) => Promise<void>;
  onEndShift: (tripId: number) => Promise<void>;
  onRescheduleShift: (tripId: number, startTime: string) => Promise<void>;
  onNotifyDriver: (driverId: number, message: string) => Promise<void>;
}

const inputClass = 'w-full p-2 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-600 focus:outline-none focus:border-blue-500';
const selectClass = 'w-full p-2 bg-zinc-100 dark:bg-[#0a0a0c] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white focus:outline-none';

function toLocalDatetimeInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AddDriverForm({ onAddDriver, onDone }: { onAddDriver: DriversPanelProps['onAddDriver']; onDone: () => void }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [licenseNo, setLicenseNo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onAddDriver({ firstName, lastName, phone, password, licenseNo });
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to add driver');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-xl p-4 border border-zinc-200 dark:border-white/10 space-y-3">
      <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-white/70">Add Driver to Crew</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input type="text" required placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} />
        <input type="text" placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} />
        <input type="text" required placeholder="Phone (login)" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
        <input type="password" required placeholder="Temporary password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        <input type="text" placeholder="License No. (optional)" value={licenseNo} onChange={(e) => setLicenseNo(e.target.value)} className={`${inputClass} md:col-span-2`} />
      </div>
      {error && <p className="text-[10px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[10px] tracking-wider rounded-lg transition flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
          ADD DRIVER
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded-lg text-[10px] font-semibold transition"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function RescheduleForm({ tripId, currentStart, onRescheduleShift, onDone }: {
  tripId: number;
  currentStart: string;
  onRescheduleShift: DriversPanelProps['onRescheduleShift'];
  onDone: () => void;
}) {
  const [startTime, setStartTime] = useState(() => toLocalDatetimeInputValue(new Date(currentStart)));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setError('');
    setSubmitting(true);
    try {
      await onRescheduleShift(tripId, new Date(startTime).toISOString());
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to reschedule');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-1.5 mt-2 pt-2 border-t border-amber-500/20">
      <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={selectClass} />
      {error && <p className="text-[9px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex gap-1.5">
        <button
          onClick={handleSave}
          disabled={submitting}
          className="flex-1 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-[9px] font-bold uppercase tracking-wide transition disabled:opacity-60 flex items-center justify-center gap-1"
        >
          {submitting ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Check className="w-2.5 h-2.5" />}
          Save
        </button>
        <button onClick={onDone} className="px-2 py-1 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 rounded text-[9px] font-semibold transition">
          Cancel
        </button>
      </div>
    </div>
  );
}

function NotifyForm({ driverId, onNotifyDriver, onDone }: {
  driverId: number;
  onNotifyDriver: DriversPanelProps['onNotifyDriver'];
  onDone: () => void;
}) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async () => {
    if (!message.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await onNotifyDriver(driverId, message.trim());
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to send message');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-1.5 p-2.5 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-200 dark:border-white/10 rounded-lg">
      <input
        type="text"
        autoFocus
        placeholder="Short message to this driver..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={500}
        className={inputClass}
      />
      {error && <p className="text-[9px] text-red-500 dark:text-red-400">{error}</p>}
      <div className="flex gap-1.5">
        <button
          onClick={handleSend}
          disabled={submitting || !message.trim()}
          className="flex-1 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[9px] font-bold uppercase tracking-wide transition disabled:opacity-60 flex items-center justify-center gap-1"
        >
          {submitting ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <MessageSquare className="w-2.5 h-2.5" />}
          Send
        </button>
        <button onClick={onDone} className="px-2 py-1 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 rounded text-[9px] font-semibold transition">
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function DriversPanel({ drivers, onAddDriver, onEndShift, onRescheduleShift, onNotifyDriver }: DriversPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on' | 'off'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [endingTripId, setEndingTripId] = useState<number | null>(null);
  const [reschedulingDriverId, setReschedulingDriverId] = useState<number | null>(null);
  const [notifyingDriverId, setNotifyingDriverId] = useState<number | null>(null);

  const handleEndShift = async (tripId: number) => {
    setEndingTripId(tripId);
    try {
      await onEndShift(tripId);
    } finally {
      setEndingTripId(null);
    }
  };

  const filtered = drivers.filter((d) => {
    const matchesSearch =
      d.name.toLowerCase().includes(searchTerm.toLowerCase()) || d.phone.includes(searchTerm);
    const matchesStatus =
      statusFilter === 'all' || (statusFilter === 'on' ? d.onDuty : !d.onDuty);
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-semibold text-zinc-900 dark:text-white tracking-wide">Operator Crew Roster</h2>
          <p className="text-xs text-zinc-500 dark:text-gray-400">Driver profiles and current trip assignment, live from dispatch.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-lg px-3 py-1.5 w-60">
            <Search className="w-4 h-4 text-zinc-400 dark:text-gray-500 mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Search by name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-500 focus:outline-none w-full"
            />
          </div>

          <div className="flex items-center space-x-1 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-600 dark:text-gray-300">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'on' | 'off')}
              className="bg-transparent focus:outline-none font-medium cursor-pointer text-zinc-900 dark:text-white"
            >
              <option value="all" className="bg-white dark:bg-[#0e0e11] text-zinc-600 dark:text-gray-300">All Drivers</option>
              <option value="on" className="bg-white dark:bg-[#0e0e11] text-emerald-600 dark:text-emerald-400">On Duty</option>
              <option value="off" className="bg-white dark:bg-[#0e0e11] text-zinc-500 dark:text-gray-400">Off Duty</option>
            </select>
          </div>

          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded-lg text-[10px] font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" /> ADD DRIVER
          </button>
        </div>
      </div>

      {showAddForm && (
        <AddDriverForm onAddDriver={onAddDriver} onDone={() => setShowAddForm(false)} />
      )}

      {drivers.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 border border-zinc-200 dark:border-white/5 text-center">
          <Users className="w-8 h-8 text-zinc-400 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-zinc-500 dark:text-gray-400">No driver profiles registered for this operator yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((driver) => (
            <div
              key={driver.id}
              className="glass-panel rounded-xl p-4 border border-zinc-200 dark:border-white/5 flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-xs font-bold text-zinc-900 dark:text-white leading-none">{driver.name}</h3>
                  <span className="text-[10px] font-mono text-zinc-400 dark:text-gray-500 mt-1 block">ID: {driver.id}</span>
                  <span
                    className={`inline-block text-[9px] px-1.5 py-0.5 rounded-full border font-bold uppercase tracking-wider mt-1.5 ${
                      driver.onDuty
                        ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                        : 'text-zinc-500 dark:text-gray-400 bg-zinc-500/10 border-zinc-500/20'
                    }`}
                  >
                    {driver.onDuty ? 'On Duty' : 'Off Duty'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs py-2.5 border-t border-b border-zinc-200 dark:border-white/5 font-sans">
                <div className="flex items-center justify-between text-zinc-500 dark:text-gray-400">
                  <span className="flex items-center gap-2">
                    <BadgeCheck className="w-3.5 h-3.5 text-zinc-400 dark:text-gray-500 shrink-0" />
                    License
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-white font-mono">{driver.licenseNo || '—'}</span>
                </div>
                <div className="flex items-center justify-between text-zinc-500 dark:text-gray-400">
                  <span className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-zinc-400 dark:text-gray-500 shrink-0" />
                    Joined
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-white">
                    {new Date(driver.joinedAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </div>

              {driver.currentTrip && (
                <div className="space-y-1.5 p-2.5 bg-blue-500/5 border border-blue-500/20 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-blue-600 dark:text-blue-400">
                      <RouteIcon className="w-3 h-3" />
                      Current Trip
                    </div>
                    <button
                      onClick={() => handleEndShift(driver.currentTrip!.tripId)}
                      disabled={endingTripId === driver.currentTrip.tripId}
                      className="flex items-center gap-1 px-1.5 py-0.5 bg-red-500/10 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white border border-red-500/20 rounded text-[9px] font-bold uppercase tracking-wide transition disabled:opacity-60"
                      title="End shift (take driver off duty)"
                    >
                      {endingTripId === driver.currentTrip.tripId ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Square className="w-2.5 h-2.5" />}
                      End Shift
                    </button>
                  </div>
                  <p className="text-xs text-zinc-900 dark:text-white font-semibold">
                    {driver.currentTrip.routeName || 'Unknown route'}{' '}
                    {driver.currentTrip.routeCode && (
                      <span className="text-zinc-400 dark:text-gray-500 font-mono">[{driver.currentTrip.routeCode}]</span>
                    )}
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-gray-400 font-mono">
                    Bus {driver.currentTrip.busNumber || 'Unassigned'} • {driver.currentTrip.tripStatus}
                  </p>
                </div>
              )}

              {driver.upcomingShift && (
                <div className="space-y-1.5 p-2.5 bg-amber-500/5 border border-amber-500/20 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-600 dark:text-amber-400">
                      <Clock className="w-3 h-3" />
                      Upcoming Shift
                    </div>
                    {reschedulingDriverId !== driver.id && (
                      <button
                        onClick={() => setReschedulingDriverId(driver.id)}
                        className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/10 hover:bg-amber-500 text-amber-600 dark:text-amber-400 hover:text-white border border-amber-500/20 rounded text-[9px] font-bold uppercase tracking-wide transition"
                        title="Reschedule this shift"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                        Reschedule
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-zinc-900 dark:text-white font-semibold">
                    {driver.upcomingShift.routeName || 'Unknown route'}{' '}
                    {driver.upcomingShift.routeCode && (
                      <span className="text-zinc-400 dark:text-gray-500 font-mono">[{driver.upcomingShift.routeCode}]</span>
                    )}
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-gray-400 font-mono">
                    Bus {driver.upcomingShift.busNumber || 'Unassigned'} •{' '}
                    {new Date(driver.upcomingShift.startTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                  {reschedulingDriverId === driver.id && (
                    <RescheduleForm
                      tripId={driver.upcomingShift.tripId}
                      currentStart={driver.upcomingShift.startTime}
                      onRescheduleShift={onRescheduleShift}
                      onDone={() => setReschedulingDriverId(null)}
                    />
                  )}
                </div>
              )}

              {notifyingDriverId === driver.id ? (
                <NotifyForm driverId={driver.id} onNotifyDriver={onNotifyDriver} onDone={() => setNotifyingDriverId(null)} />
              ) : (
                <div className="flex gap-2">
                  <a
                    href={`tel:${driver.phone}`}
                    className="flex-1 flex items-center justify-center space-x-1.5 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 p-2 rounded-lg text-[10px] font-semibold transition"
                  >
                    <Phone className="w-3 h-3" />
                    <span>CALL {driver.phone}</span>
                  </a>
                  <button
                    onClick={() => setNotifyingDriverId(driver.id)}
                    className="shrink-0 flex items-center justify-center px-3 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-600 dark:text-gray-300 border border-zinc-300 dark:border-white/10 rounded-lg transition"
                    title="Send a short message"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
