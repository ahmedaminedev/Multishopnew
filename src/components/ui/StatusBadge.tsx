import React from 'react';

const STATUS_MAP: Record<string, string> = {
  // Green / positive
  'Actif': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Confirmé': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Confirmée': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Confirmée (par tél)': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Reçu': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Payé': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Livrée': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Livrée au client': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Terminé': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Converti en produit': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Vente confirmée': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Retenue': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Client régulier': 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // Blue / active progress
  'Nouveau': 'bg-blue-50 text-blue-700 border-blue-200',
  'Nouvelle commande': 'bg-blue-50 text-blue-700 border-blue-200',
  'Commandé': 'bg-blue-50 text-blue-700 border-blue-200',
  'En préparation': 'bg-blue-50 text-blue-700 border-blue-200',
  'Expédiée': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Prise par le livreur': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'En cours de livraison': 'bg-blue-50 text-blue-700 border-blue-200',
  'Contacté': 'bg-sky-50 text-sky-700 border-sky-200',
  'Intéressé': 'bg-blue-50 text-blue-700 border-blue-200',
  'Offre disponible': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Achat décidé': 'bg-blue-50 text-blue-700 border-blue-200',
  'Active': 'bg-blue-50 text-blue-700 border-blue-200',
  'En cours': 'bg-blue-50 text-blue-700 border-blue-200',
  'Site Web': 'bg-blue-50 text-blue-700 border-blue-200',
  'Facebook': 'bg-sky-50 text-sky-700 border-sky-200',
  'TikTok': 'bg-slate-900 text-white border-slate-900',
  'Instagram': 'bg-pink-50 text-pink-700 border-pink-200',
  'WhatsApp': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Autre': 'bg-slate-100 text-slate-700 border-slate-200',

  // Amber / warning / waiting
  'Pas encore prise par le livreur': 'bg-amber-50 text-amber-700 border-amber-200',
  'À étudier': 'bg-amber-50 text-amber-700 border-amber-200',
  'Recherche de grossistes': 'bg-amber-50 text-amber-700 border-amber-200',
  'En négociation': 'bg-amber-50 text-amber-700 border-amber-200',
  'En attente': 'bg-amber-50 text-amber-700 border-amber-200',
  'En attente de réception': 'bg-amber-50 text-amber-700 border-amber-200',
  'Partiellement reçu': 'bg-amber-50 text-amber-700 border-amber-200',
  'Partiellement payé': 'bg-amber-50 text-amber-700 border-amber-200',
  'À confirmer': 'bg-amber-50 text-amber-700 border-amber-200',
  'À faire': 'bg-amber-50 text-amber-700 border-amber-200',
  'À recontacter': 'bg-amber-50 text-amber-700 border-amber-200',
  'Prix proposé': 'bg-amber-50 text-amber-700 border-amber-200',
  'Haute': 'bg-orange-50 text-orange-700 border-orange-200',

  // Red / critical / cancelled / return
  'Retour': 'bg-orange-50 text-orange-800 border-orange-300',
  'Urgente': 'bg-red-50 text-red-700 border-red-200',
  'Non payé': 'bg-red-50 text-red-700 border-red-200',
  'Annulé': 'bg-red-50 text-red-700 border-red-200',
  'Annulée': 'bg-red-50 text-red-700 border-red-200',
  'Abandonné': 'bg-slate-100 text-slate-600 border-slate-200',
  'Non retenu': 'bg-slate-100 text-slate-600 border-slate-200',
  'Non intéressé': 'bg-slate-100 text-slate-600 border-slate-200',
  'Refusée': 'bg-red-50 text-red-700 border-red-200',
  'Inactif': 'bg-slate-100 text-slate-600 border-slate-200',
  'Archivé': 'bg-slate-100 text-slate-500 border-slate-200',
};

export function StatusBadge({ label }: { label: string }) {
  const cls = STATUS_MAP[label] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}
