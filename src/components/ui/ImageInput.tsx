import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useApp } from '../../lib/appContext.tsx';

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
    if (!file.type.startsWith('image/')) {
      notify('error', 'Veuillez sélectionner une image PNG, JPG ou WEBP.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Lecture impossible'));
        reader.readAsDataURL(file);
      });
      const res = await api.staff.post<{ url: string }>('/api/admin/upload', { dataUrl });
      onChange(res.url);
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
          className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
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
          {uploading ? 'Envoi...' : 'Fichier'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200"
            aria-label="Retirer l'image"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {value && (
        <div className="mt-2 w-20 h-20 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
          <img src={value} alt={label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </div>
      )}
      {!value && (
        <div className="hidden items-center gap-1 text-[11px] text-slate-400">
          <ImageIcon className="w-3 h-3" />
        </div>
      )}
    </div>
  );
}
