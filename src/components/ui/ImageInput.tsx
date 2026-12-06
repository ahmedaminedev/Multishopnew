import React, { useRef, useState } from 'react';
import { ArrowLeft, Film, Plus, Upload, X } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useApp } from '../../lib/appContext.tsx';

async function uploadSingleImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Veuillez sélectionner une image PNG, JPG ou WEBP.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Lecture impossible'));
    reader.readAsDataURL(file);
  });
  const res = await api.staff.post<{ url: string }>('/api/admin/upload', { dataUrl });
  return res.url;
}

export function ImageInput({
  value,
  onChange,
  label = 'Image',
  placeholder = 'https://... ou téléverser un fichier',
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  placeholder?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { notify } = useApp();

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadSingleImageFile(file);
      onChange(url);
      notify('success', 'Image téléversée.');
    } catch (err: any) {
      notify('error', err?.message || 'Échec du téléversement.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Envoi...' : 'Importer'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200 bg-white"
            aria-label="Retirer l'image"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {value && (
        <div className="mt-2 w-24 h-20 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
          <img src={value} alt={label} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
        </div>
      )}
    </div>
  );
}

export function MultiImageInput({
  values,
  onChange,
  label = 'Galerie d’images',
  placeholder = 'https://... puis Ajouter, ou importer plusieurs fichiers',
}: {
  values: string[];
  onChange: (urls: string[]) => void;
  label?: string;
  placeholder?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const { notify } = useApp();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const added: string[] = [];
    try {
      for (const file of Array.from(files)) {
        const url = await uploadSingleImageFile(file);
        added.push(url);
      }
      onChange([...values, ...added]);
      notify('success', `${added.length} image(s) ajoutée(s).`);
    } catch (err: any) {
      if (added.length > 0) onChange([...values, ...added]);
      notify('error', err?.message || 'Échec du téléversement.');
    } finally {
      setUploading(false);
    }
  };

  const addUrl = () => {
    const clean = urlDraft.trim();
    if (!clean) return;
    if (!values.includes(clean)) {
      onChange([...values, clean]);
    }
    setUrlDraft('');
  };

  const promoteMain = (idx: number) => {
    if (idx <= 0 || idx >= values.length) return;
    const next = [...values];
    const [picked] = next.splice(idx, 1);
    onChange([picked, ...next]);
  };

  const removeAt = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addUrl();
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-w-[180px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
        />
        <button
          type="button"
          onClick={addUrl}
          disabled={!urlDraft.trim()}
          className="px-3 py-2 text-xs font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg inline-flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" /> URL
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Envoi...' : 'Importer'}
        </button>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-2.5 pt-1">
          {values.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative group w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden"
            >
              <img
                src={url}
                alt={`Image ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {idx === 0 ? (
                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-blue-600/90 text-white text-[9px] font-semibold">
                  Principale
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => promoteMain(idx)}
                  title="Définir comme principale"
                  className="absolute bottom-1 left-1 p-1 rounded bg-white/90 text-slate-700 hover:text-blue-600 shadow opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label="Retirer"
                className="absolute top-1 right-1 p-0.5 rounded-full bg-white/90 text-slate-600 hover:text-red-600 shadow"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function isDirectVideoFileUrl(url: string) {
  return (
    url.startsWith('/uploads/') ||
    /\.(mp4|webm|mov)(\?.*)?$/i.test(url)
  );
}

export function VideoInput({
  value,
  onChange,
  label = 'Vidéo produit (optionnel)',
  placeholder = 'URL MP4 / YouTube / Vimeo ou importer une vidéo (max 25 Mo)',
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  placeholder?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { notify } = useApp();

  const handleVideoFile = async (file: File) => {
    if (file.size > 25 * 1024 * 1024) {
      notify('error', 'La vidéo ne doit pas dépasser 25 Mo.');
      return;
    }
    setUploading(true);
    try {
      const res = await api.staff.uploadVideo(file);
      onChange(res.url);
      notify('success', 'Vidéo téléversée.');
    } catch (err: any) {
      notify('error', err?.message || 'Échec de l’envoi vidéo (MP4, WebM ou MOV).');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
        />
        <input
          ref={fileRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleVideoFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Envoi...' : 'Importer'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200 bg-white"
            aria-label="Retirer la vidéo"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {value && (
        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
          {isDirectVideoFileUrl(value) ? (
            <video src={value} controls className="max-h-40 rounded-lg w-full bg-black" />
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-700 px-1 py-1">
              <Film className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">{value}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MultiVideoInput({
  values,
  onChange,
  label = 'Vidéos (optionnel)',
}: {
  values: string[];
  onChange: (urls: string[]) => void;
  label?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const { notify } = useApp();

  const handleFile = async (file: File) => {
    if (file.size > 25 * 1024 * 1024) {
      notify('error', 'La vidéo ne doit pas dépasser 25 Mo.');
      return;
    }
    setUploading(true);
    try {
      const res = await api.staff.uploadVideo(file);
      onChange([...values, res.url]);
      notify('success', 'Vidéo téléversée.');
    } catch (err: any) {
      notify('error', err?.message || 'Échec du téléversement vidéo.');
    } finally {
      setUploading(false);
    }
  };

  const addUrl = () => {
    const clean = urlDraft.trim();
    if (!clean) return;
    if (!values.includes(clean)) onChange([...values, clean]);
    setUrlDraft('');
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addUrl();
            }
          }}
          placeholder="URL vidéo ou importer MP4/WebM..."
          className="flex-1 min-w-[180px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
        />
        <button
          type="button"
          onClick={addUrl}
          disabled={!urlDraft.trim()}
          className="px-3 py-2 text-xs font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg inline-flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" /> URL
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Envoi...' : 'Importer'}
        </button>
      </div>
      {values.length > 0 && (
        <div className="space-y-1.5">
          {values.map((url, idx) => (
            <div key={`${url}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate text-slate-700">{url}</span>
              </div>
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                className="text-slate-400 hover:text-red-600 p-0.5"
                aria-label="Retirer la vidéo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
