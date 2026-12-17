import React, { useCallback, useEffect, useState } from 'react';
import { Box, CheckCircle2, Eye, EyeOff, Plus, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import type { AnatomyGeometryKey, AnatomyOrganRecord } from '../types/mts';

const GEOMETRY_OPTIONS: AnatomyGeometryKey[] = [
  'lungs',
  'heart',
  'kidney',
  'brain',
  'liver',
  'stomach',
  'pancreas',
  'intestines',
  'eye',
  'ear',
  'skin',
  'skeletal',
  'muscular',
  'endocrine',
  'reproductive',
];

export const AdminAnatomyCms: React.FC = () => {
  const [organs, setOrgans] = useState<(AnatomyOrganRecord & { linkedMcqCount?: number; linkedNotesCount?: number })[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Edit state for selected organ
  const [editOrgan, setEditOrgan] = useState<AnatomyOrganRecord | null>(null);

  // New organ draft
  const [newOrganName, setNewOrganName] = useState('');
  const [newSystem, setNewSystem] = useState('Respiratory System');
  const [newChapter, setNewChapter] = useState('Gaseous Exchange');
  const [newClassLevel, setNewClassLevel] = useState<'Class 11' | 'Class 12'>('Class 11');
  const [newGeometry, setNewGeometry] = useState<AnatomyGeometryKey>('lungs');
  const [newOverview, setNewOverview] = useState('');

  const loadOrgans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/anatomy/organs?includeDrafts=1');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.organs) ? data.organs : [];
        setOrgans(list);
        if (!selectedId && list[0]) {
          setSelectedId(list[0].modelId);
          setEditOrgan(list[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadOrgans();
  }, [loadOrgans]);

  const handleSelectOrgan = (o: AnatomyOrganRecord) => {
    setSelectedId(o.modelId);
    setEditOrgan({ ...o });
    setStatusMessage(null);
  };

  const handleSaveEdit = async () => {
    if (!editOrgan) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/admin/anatomy/organs/${encodeURIComponent(editOrgan.modelId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editOrgan),
      });
      if (res.ok) {
        setStatusMessage(`Saved changes to ${editOrgan.organ} (${editOrgan.modelId}, v${editOrgan.version}).`);
        loadOrgans();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (organ: AnatomyOrganRecord) => {
    const nextStatus = organ.publicationStatus === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    const res = await fetch(`/api/admin/anatomy/organs/${encodeURIComponent(organ.modelId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicationStatus: nextStatus }),
    });
    if (res.ok) {
      setStatusMessage(`${organ.organ} is now ${nextStatus}.`);
      loadOrgans();
      if (editOrgan?.modelId === organ.modelId) {
        setEditOrgan({ ...editOrgan, publicationStatus: nextStatus });
      }
    }
  };

  const handleCreateOrgan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrganName.trim()) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/anatomy/organs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organ: newOrganName.trim(),
          system: newSystem.trim(),
          chapterTitle: newChapter.trim(),
          classLevel: newClassLevel,
          geometryKey: newGeometry,
          overview: newOverview.trim(),
          publicationStatus: 'PUBLISHED',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewOrganName('');
        setNewOverview('');
        setShowAddForm(false);
        setStatusMessage(`Created and published 3D Anatomy model ${data.organ.modelId} (${data.organ.organ}).`);
        await loadOrgans();
        handleSelectOrgan(data.organ);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 text-slate-900">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <Box className="w-4 h-4" /> Admin 3D Anatomy &amp; Physiology CMS
          </div>
          <h2 className="text-xl font-extrabold text-[#071A3D] mt-0.5">
            Manage Organs, Labels, Physiology Stages, Chapter Links &amp; Licensing
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            All {organs.length} models use verified open-educational procedural geometry with full license &amp; attribution metadata.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] hover:bg-[#0D47C9] px-4 py-2 text-xs font-bold text-white transition"
          >
            <Plus className="w-4 h-4" /> Add 3D Organ Model
          </button>
          <button
            type="button"
            onClick={loadOrgans}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {statusMessage}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateOrgan}
          className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            type="text"
            required
            value={newOrganName}
            onChange={(e) => setNewOrganName(e.target.value)}
            placeholder="Organ / System Name (e.g., Thyroid Gland)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={newSystem}
            onChange={(e) => setNewSystem(e.target.value)}
            placeholder="Body System"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={newChapter}
            onChange={(e) => setNewChapter(e.target.value)}
            placeholder="PM&DC Chapter Title"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <select
            value={newClassLevel}
            onChange={(e) => setNewClassLevel(e.target.value as 'Class 11' | 'Class 12')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            <option value="Class 11">Class 11</option>
            <option value="Class 12">Class 12</option>
          </select>
          <select
            value={newGeometry}
            onChange={(e) => setNewGeometry(e.target.value as AnatomyGeometryKey)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            {GEOMETRY_OPTIONS.map((g) => (
              <option key={g} value={g}>
                3D Geometry Preset: {g}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
          >
            {saving ? 'Creating...' : 'Create & Publish Organ'}
          </button>
          <textarea
            rows={2}
            value={newOverview}
            onChange={(e) => setNewOverview(e.target.value)}
            placeholder="Verified MDCAT overview..."
            className="sm:col-span-2 lg:col-span-3 rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900"
          />
        </form>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* Organ Registry List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2 max-h-[620px] overflow-y-auto">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100">
            Organ &amp; System Catalog ({organs.length})
          </div>
          {loading ? (
            <div className="text-xs text-slate-500 py-4">Loading anatomy models...</div>
          ) : (
            organs.map((o) => {
              const active = o.modelId === selectedId;
              return (
                <div
                  key={o.modelId}
                  onClick={() => handleSelectOrgan(o)}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    active
                      ? 'border-[#0D47C9] bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[#071A3D]">{o.organ}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePublish(o);
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                        o.publicationStatus === 'PUBLISHED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {o.publicationStatus === 'PUBLISHED' ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {o.publicationStatus}
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {o.system} · {o.classLevel}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1 flex items-center justify-between">
                    <span>{o.structures.length} structures</span>
                    <span className="font-mono-tabular">{o.linkedMcqCount ?? 0} linked MCQs</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Organ Detail Editor */}
        {editOrgan && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#0D47C9]">{editOrgan.modelId}</span>
                <h3 className="text-lg font-extrabold text-[#071A3D]">{editOrgan.organ}</h3>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
              >
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Model Metadata'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Organ Name</label>
                <input
                  type="text"
                  value={editOrgan.organ}
                  onChange={(e) => setEditOrgan({ ...editOrgan, organ: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Body System</label>
                <input
                  type="text"
                  value={editOrgan.system}
                  onChange={(e) => setEditOrgan({ ...editOrgan, system: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mapped Biology Chapter</label>
                <input
                  type="text"
                  value={editOrgan.chapterTitle}
                  onChange={(e) => setEditOrgan({ ...editOrgan, chapterTitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Version</label>
                <input
                  type="text"
                  value={editOrgan.version}
                  onChange={(e) => setEditOrgan({ ...editOrgan, version: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Academic Overview</label>
                <textarea
                  rows={3}
                  value={editOrgan.overview}
                  onChange={(e) => setEditOrgan({ ...editOrgan, overview: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900"
                />
              </div>
            </div>

            {/* License & Attribution Verification (Section 55) */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                <ShieldCheck className="w-4 h-4" /> Legal Source, License &amp; Attribution Metadata
              </div>
              <div className="grid gap-2 sm:grid-cols-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600">Curriculum Source</label>
                  <input
                    type="text"
                    value={editOrgan.source}
                    onChange={(e) => setEditOrgan({ ...editOrgan, source: e.target.value })}
                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600">License</label>
                  <input
                    type="text"
                    value={editOrgan.license}
                    onChange={(e) => setEditOrgan({ ...editOrgan, license: e.target.value })}
                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600">Attribution</label>
                  <input
                    type="text"
                    value={editOrgan.attribution}
                    onChange={(e) => setEditOrgan({ ...editOrgan, attribution: e.target.value })}
                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                  />
                </div>
              </div>
            </div>

            {/* Interactive Structures Summary */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[#071A3D]">
                Interactive Clickable 3D Structures ({editOrgan.structures.length})
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {editOrgan.structures.map((st) => (
                  <div key={st.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center gap-2 font-bold text-[#071A3D]">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-slate-300"
                        style={{ backgroundColor: st.colorHex }}
                      />
                      {st.name}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{st.function}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
