// Export CSV compatible Excel (séparateur « ; », UTF-8 avec BOM) : une ligne par questionnaire,
// une colonne par étape de trajet, et les valeurs déduites marquées comme telles.
import { QUESTIONS, MAX_LEGS, tripLegs, gridRows, modeById, rawValue, applies } from './questions.js';

const fmtDate = t => t ? new Date(t).toLocaleString('fr-CH', { dateStyle: 'short', timeStyle: 'short' }) : '';

export function toRows(surveys, surveyors) {
  const name = id => surveyors.find(s => s.id === id)?.name || '';
  const head = ['ID', 'Sondeur', 'Début', 'Envoyé', 'Modifié', 'Durée (s)'];
  for (const q of QUESTIONS) {
    if (q.type === 'trip') {
      if (q.id === 'retour') head.push('Retour (source)');
      for (let i = 1; i <= MAX_LEGS; i++) head.push(`${q.title} n°${i} départ`, `${q.title} n°${i} arrivée`, `${q.title} n°${i} mode`);
    } else if (q.type === 'grid') q.rows.forEach(r => head.push(`${q.title} [${r.v}]`));
    else head.push(q.title);
  }
  head.push('Questions passées');
  const rows = [head];
  for (const s of surveys) {
    const a = s.answers || {};
    const r = [s.id, name(s.surveyorId), fmtDate(s.startedAt), fmtDate(s.submittedAt), fmtDate(s.updatedAt), s.durationMs ? Math.round(s.durationMs / 1000) : ''];
    for (const q of QUESTIONS) {
      const na = !applies(q, a);
      if (q.type === 'trip') {
        if (q.id === 'retour') r.push(a.retourIdentique === 'Oui' ? 'Déduit : aller inversé' : a.retourIdentique ? 'Saisi' : '');
        const legs = tripLegs(a, q.dir);
        for (let i = 0; i < MAX_LEGS; i++) {
          const l = legs[i];
          r.push(l?.from?.name || '', l?.to?.name || '', l?.mode ? (l.mode === 'autre' ? (l.other || 'Autre') : modeById(l.mode).v) : '');
        }
      } else if (q.type === 'grid') {
        const rows = gridRows(q, a); q.rows.forEach(row => {
          const x = rows.find(y => y.id === row.id); r.push(x?.value == null ? '' : x.deduced ? `${x.value} (déduit : ${x.reason})` : x.value);
        });
      } else if (na) r.push(`Non concerné (${q.naReason || 'déduit'})`);
      else if (q.type === 'multi') r.push((a[q.id] || []).map(rawValue).join(' | '));
      else if (q.type === 'place') r.push(a[q.id]?.name || '');
      else r.push(rawValue(a[q.id]));
    }
    r.push((s.skipped || []).join(', '));
    rows.push(r);
  }
  return rows;
}

export function downloadCsv(surveys, surveyors) {
  const rows = toRows(surveys, surveyors);
  const esc = v => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = '﻿' + rows.map(r => r.map(esc).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `sondage-escalade-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
