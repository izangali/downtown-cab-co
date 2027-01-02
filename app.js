/**
 * DOWN TOWN CAB CO - Portal App
 * Handles auth, role-based panels, CRUD, analytics, and accounting.
 */
(() => {
  'use strict';

  // --------------------------------------------------
  // UTILITIES
  // --------------------------------------------------
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const nowISO = () => new Date().toISOString();
  const fmtDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  const fmtDateTime = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  const fmtMoney = (n) => {
    const num = Number(n) || 0;
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const validPhone = (v) => !v || /^\d{6}$/.test(v);
  const normalizeDiscord = (v) => {
    const clean = String(v || '').trim();
    return clean.startsWith('@') ? clean : '@' + clean;
  };
  const validDiscord = (v) => /^@?[A-Za-z0-9._]{2,32}$/.test(String(v || '').trim());
  async function hashPassword(password) {
    if (!window.crypto || !crypto.subtle) {
      throw new Error('Se requiere un contexto seguro (HTTPS o localhost) para acceder al portal.');
    }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(password)));
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const escapeHTML = (str) => String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const initials = (name) => {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'DT';
    return ((parts[0][0] || '') + (parts[1] ? parts[1][0] : (parts[0][1] || ''))).toUpperCase();
  };
  const monthKey = (iso) => (iso || todayISO()).slice(0, 7);
  const thisMonth = () => todayISO().slice(0, 7);
  const relativeDay = (iso) => {
    const d = iso ? iso.slice(0, 10) : '';
    const t = todayISO();
    if (d === t) return 'Hoy';
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (d === y.toISOString().slice(0, 10)) return 'Ayer';
    return fmtDate(iso);
  };
  const shortDate = (iso) => {
    const d = new Date((iso || '').length === 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  };
  const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  function toast(msg, type = '') {
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  // --------------------------------------------------
  // STORE
  // --------------------------------------------------
  const STORE_KEY = 'dtc_data_v4';
  const SESSION_KEY = 'dtc_session';

  function defaultData() {
    const now = nowISO();
    const t = todayISO();
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    return {
      users: [
        { id: 'u_admin', username: 'frank_tower', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Frank Tower', dni: 'DTC-001', phone: '555001', discord: '@frank_tower', email: 'franktower@downtowncab.co', role: 'admin', rank: 'CEO', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_1', username: 'atreus_ackerman', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Atreus Ackerman', dni: 'DTC-002', phone: '555002', discord: '@atreus_ackerman', email: 'atreusackerman@downtowncab.co', role: 'admin', rank: 'Managing Director', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_2', username: 'benny_kaplan', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Benny Kaplan', dni: 'DTC-003', phone: '555003', discord: '@benny_kaplan', email: 'bennykaplan@downtowncab.co', role: 'admin', rank: 'Managing Director', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_3', username: 'sebastian_roca', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Sebastian Roca', dni: 'DTC-004', phone: '555004', discord: '@sebastian_roca', email: 'sebastianroca@downtowncab.co', role: 'admin', rank: 'Managing Director', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_4', username: 'violeta_towers', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Violeta Towers', dni: 'DTC-005', phone: '555005', discord: '@violeta_towers', email: 'violetatowers@downtowncab.co', role: 'admin', rank: 'Managing Director', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_rrhh_5', username: 'pedroski_molina', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Pedroski Molina', dni: 'DTC-006', phone: '555006', discord: '@pedroski_molina', email: 'pedroskimolina@downtowncab.co', role: 'rrhh', rank: 'People Manager', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_rrhh_6', username: 'jairo_morales', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Jairo Morales', dni: 'DTC-007', phone: '555007', discord: '@jairo_morales', email: 'jairomorales@downtowncab.co', role: 'rrhh', rank: 'Soho Management', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_7', username: 'heimdall_ackerman', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Heimdall Ackerman', dni: 'DTC-008', phone: '555008', discord: '@heimdall_ackerman', email: 'heimdallackerman@downtowncab.co', role: 'empleado', rank: 'Operations Lead', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_8', username: 'mike_zenteno', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Mike Zenteno', dni: 'DTC-009', phone: '555009', discord: '@mike_zenteno', email: 'mikezenteno@downtowncab.co', role: 'empleado', rank: 'Operations Lead', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_9', username: 'brauddy_rojas', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Brauddy Rojas', dni: 'DTC-010', phone: '555010', discord: '@brauddy_rojas', email: 'brauddyrojas@downtowncab.co', role: 'empleado', rank: 'Senior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_10', username: 'deen_white', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Deen White', dni: 'DTC-011', phone: '555011', discord: '@deen_white', email: 'deenwhite@downtowncab.co', role: 'empleado', rank: 'Pro Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_11', username: 'eduart_briggs', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Eduart Briggs', dni: 'DTC-012', phone: '555012', discord: '@eduart_briggs', email: 'eduartbriggs@downtowncab.co', role: 'empleado', rank: 'Pro Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_12', username: 'juan_espitia', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Juan Espitia', dni: 'DTC-013', phone: '555013', discord: '@juan_espitia', email: 'juanespitia@downtowncab.co', role: 'empleado', rank: 'Pro Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_13', username: 'mate_hash', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Mate Hash', dni: 'DTC-014', phone: '555014', discord: '@mate_hash', email: 'matehash@downtowncab.co', role: 'empleado', rank: 'Pro Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_14', username: 'moraa_ospina', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Moraa Ospina', dni: 'DTC-015', phone: '555015', discord: '@moraa_ospina', email: 'moraaospina@downtowncab.co', role: 'empleado', rank: 'Pro Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_15', username: 'yandel_roman', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Yandel Roman', dni: 'DTC-016', phone: '555016', discord: '@yandel_roman', email: 'yandelroman@downtowncab.co', role: 'empleado', rank: 'Pro Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_16', username: 'adrian_barak', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Adrian Barak', dni: 'DTC-017', phone: '555017', discord: '@adrian_barak', email: 'adrianbarak@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_17', username: 'akerot_krowrt', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Akerot Krowrt', dni: 'DTC-018', phone: '555018', discord: '@akerot_krowrt', email: 'akerotkrowrt@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_18', username: 'gael_castillo', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Gael Castillo', dni: 'DTC-019', phone: '555019', discord: '@gael_castillo', email: 'gaelcastillo@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_19', username: 'hank_zoma', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Hank Zoma', dni: 'DTC-020', phone: '555020', discord: '@hank_zoma', email: 'hankzoma@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_20', username: 'juani_benitez', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Juani Benitez', dni: 'DTC-021', phone: '555021', discord: '@juani_benitez', email: 'juanibenitez@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_21', username: 'keka_llynsus', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Keka Llynsus', dni: 'DTC-022', phone: '555022', discord: '@keka_llynsus', email: 'kekallynsus@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_22', username: 'matthew_vega', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Matthew Vega', dni: 'DTC-023', phone: '555023', discord: '@matthew_vega', email: 'matthewvega@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_23', username: 'mojarra_mora', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Mojarra Mora', dni: 'DTC-024', phone: '555024', discord: '@mojarra_mora', email: 'mojarramora@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_24', username: 'tomeu_garcia', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Tomeu Garcia', dni: 'DTC-025', phone: '555025', discord: '@tomeu_garcia', email: 'tomeugarcia@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_25', username: 'unai_diaz', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Unai Diaz', dni: 'DTC-026', phone: '555026', discord: '@unai_diaz', email: 'unaidiaz@downtowncab.co', role: 'empleado', rank: 'Support Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_26', username: 'aoi_kato', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Aoi Kato', dni: 'DTC-027', phone: '555027', discord: '@aoi_kato', email: 'aoikato@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_27', username: 'aurora_bianco', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Aurora Bianco', dni: 'DTC-028', phone: '555028', discord: '@aurora_bianco', email: 'aurorabianco@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_28', username: 'camilo_villar', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Camilo Villar', dni: 'DTC-029', phone: '555029', discord: '@camilo_villar', email: 'camilovillar@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_29', username: 'gertrudis_calvo', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Gertrudis Calvo', dni: 'DTC-030', phone: '555030', discord: '@gertrudis_calvo', email: 'gertrudiscalvo@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_30', username: 'hans_barret', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Hans Barret', dni: 'DTC-031', phone: '555031', discord: '@hans_barret', email: 'hansbarret@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_31', username: 'jey_manzanares', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Jey Manzanares', dni: 'DTC-032', phone: '555032', discord: '@jey_manzanares', email: 'jeymanzanares@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_32', username: 'juampe_rahmani', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Juampe Rahmani', dni: 'DTC-033', phone: '555033', discord: '@juampe_rahmani', email: 'juamperahmani@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_33', username: 'luca_bono', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Luca Bono', dni: 'DTC-034', phone: '555034', discord: '@luca_bono', email: 'lucabono@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_34', username: 'lucca_fontana', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Lucca Fontana', dni: 'DTC-035', phone: '555035', discord: '@lucca_fontana', email: 'luccafontana@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_35', username: 'maximo_aranda', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Maximo Aranda', dni: 'DTC-036', phone: '555036', discord: '@maximo_aranda', email: 'maximoaranda@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_36', username: 'noah_sterling', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Noah Sterling', dni: 'DTC-037', phone: '555037', discord: '@noah_sterling', email: 'noahsterling@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_37', username: 'prince_jackson', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Prince Jackson', dni: 'DTC-038', phone: '555038', discord: '@prince_jackson', email: 'princejackson@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_38', username: 'sebastiam_perez', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Sebastiam Perez', dni: 'DTC-039', phone: '555039', discord: '@sebastiam_perez', email: 'sebastiamperez@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_39', username: 'sebastian_iriarte', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Sebastian Iriarte', dni: 'DTC-040', phone: '555040', discord: '@sebastian_iriarte', email: 'sebastianiriarte@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_40', username: 'tetsu_batt', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Tetsu Batt', dni: 'DTC-041', phone: '555041', discord: '@tetsu_batt', email: 'tetsubatt@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_41', username: 'victor_malverde', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Victor Malverde', dni: 'DTC-042', phone: '555042', discord: '@victor_malverde', email: 'victormalverde@downtowncab.co', role: 'empleado', rank: 'Junior Driver', photo: '', status: 'activo', joined: '2026-01-01', bio: '' },
        { id: 'u_emp_42', username: 'anxo_rodriguez', password: '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f', name: 'Anxo Rodriguez', dni: 'DTC-043', phone: '555043', discord: '@anxo_rodriguez', email: 'anxorodriguez@downtowncab.co', role: 'empleado', rank: 'Future Talent', photo: '', status: 'activo', joined: '2026-01-01', bio: '' }
      ],
      absences: [
        { id: uid('abs'), userId: 'u_emp2', type: 'Vacaciones', from: d(10), to: d(15), reason: 'Vacaciones programadas', status: 'pendiente', createdAt: now, resolvedBy: '', resolvedAt: '' },
        { id: uid('abs'), userId: 'u_emp1', type: 'Permiso', from: d(-10), to: d(-10), reason: 'Asunto personal', status: 'aprobada', createdAt: now, resolvedBy: 'Laura Méndez', resolvedAt: now }
      ],
      infractions: [
        { id: uid('inf'), userId: 'u_emp3', type: 'Retraso', severity: 'leve', description: 'Llegada tarde al turno (15 min).', date: d(-6), createdBy: 'Laura Méndez' }
      ],
      bonuses: [
        { id: uid('bon'), userId: 'u_emp1', amount: 150, reason: 'Mejor rendimiento semanal', week: weekLabel(new Date()), date: t, createdBy: 'Frank Tower' }
      ],
      announcements: [
        { id: uid('ann'), title: 'Bienvenidos al nuevo portal interno', body: 'Ya está operativo el portal de empleados de Dowtown Cab Co. Desde aquí podréis registrar actividades, solicitar ausencias y consultar comunicados oficiales. Cualquier incidencia, comunicadla a RRHH.', date: now, author: 'Frank Tower', audience: 'todos' },
        { id: uid('ann'), title: 'Recordatorio: mantenimiento de vehículos', body: 'Recordamos a todos los conductores revisar el estado del vehículo asignado antes de iniciar el turno y reportar cualquier incidencia al departamento correspondiente.', date: now, author: 'Laura Méndez', audience: 'todos' }
      ],
      notifications: [
        { id: uid('not'), userId: 'u_emp1', text: 'Bienvenido al portal de empleados de Dowtown Cab Co.', date: now, read: false, type: 'info' },
        { id: uid('not'), userId: 'u_emp2', text: 'Bienvenido al portal de empleados de Dowtown Cab Co.', date: now, read: false, type: 'info' },
        { id: uid('not'), userId: 'u_emp3', text: 'Bienvenido al portal de empleados de Dowtown Cab Co.', date: now, read: false, type: 'info' },
        { id: uid('not'), userId: 'u_rrhh', text: 'Tienes una solicitud de ausencia pendiente de revisar.', date: now, read: false, type: 'alert' },
        { id: uid('not'), userId: 'u_admin', text: 'Portal configurado correctamente. Bienvenido, Frank.', date: now, read: false, type: 'info' }
      ],
      rankHistory: [
        { id: uid('rk'), userId: 'u_emp1', from: 'Conductor', to: 'Conductor Senior', reason: 'Buen desempeño sostenido', date: '2024-05-01', by: 'Frank Tower' },
        { id: uid('rk'), userId: 'u_rrhh', from: 'RRHH', to: 'Jefa de RRHH', reason: 'Nombramiento interno', date: '2023-01-15', by: 'Frank Tower' }
      ],
      observations: [
        { id: uid('obs'), userId: 'u_emp3', text: 'En periodo de adaptación. Revisar rendimiento a final de mes.', date: d(-5), by: 'Laura Méndez', private: true }
      ],
      accounting: [
        { id: uid('acc'), type: 'income', category: 'Servicios de taxi', amount: 1250, date: d(-2), description: 'Ingresos por servicios diarios', createdBy: 'Frank Tower' },
        { id: uid('acc'), type: 'income', category: 'Servicios de taxi', amount: 980, date: d(-6), description: 'Ingresos por servicios diarios', createdBy: 'Frank Tower' },
        { id: uid('acc'), type: 'income', category: 'Contratos', amount: 600, date: d(-12), description: 'Servicio corporativo programado', createdBy: 'Frank Tower' },
        { id: uid('acc'), type: 'expense', category: 'Combustible', amount: 420, date: d(-3), description: 'Repostaje flota', createdBy: 'Frank Tower' },
        { id: uid('acc'), type: 'expense', category: 'Mantenimiento', amount: 300, date: d(-9), description: 'Revisión vehículo DT-02', createdBy: 'Frank Tower' },
        { id: uid('acc'), type: 'expense', category: 'Licencias', amount: 150, date: d(-15), description: 'Tasas administrativas', createdBy: 'Frank Tower' }
      ],
      categories: {
        income: ['Servicios de taxi', 'Contratos', 'Bonos/Extras', 'Otros ingresos'],
        expense: ['Combustible', 'Mantenimiento', 'Salarios', 'Licencias', 'Seguros', 'Otros gastos']
      },
      fleet: [
        { id: uid('veh'), plate: 'DTC-001', model: 'Sedan Vapid Stanier', status: 'operativo', notes: 'Unidad compartida' },
        { id: uid('veh'), plate: 'DTC-002', model: 'Sedan Declasse Merit', status: 'operativo', notes: 'Unidad compartida' },
        { id: uid('veh'), plate: 'DTC-003', model: 'SUV Albany Cavalcade', status: 'taller', notes: 'Revisión de frenos · unidad compartida' }
      ],
      audit: [
        { id: uid('aud'), date: now, user: 'Sistema', action: 'Inicialización', detail: 'Portal de Dowtown Cab Co inicializado con datos de demostración.' }
      ],
      activities: [],
      absences: [],
      infractions: [],
      bonuses: [],
      announcements: [
        { id: uid('ann'), title: 'Bienvenidos al portal interno', body: 'Ya está operativo el portal de empleados de Dowtown Cab Co. Desde aquí podréis registrar actividades, solicitar ausencias y consultar comunicados oficiales. Cualquier incidencia, comunicadla a RRHH.', date: now, author: 'Dirección', audience: 'todos' }
      ],
      notifications: [],
      rankHistory: [],
      observations: [],
      accounting: [],
      categories: {
        income: ['Servicios de taxi', 'Contratos', 'Bonos/Extras', 'Otros ingresos'],
        expense: ['Combustible', 'Mantenimiento', 'Salarios', 'Licencias', 'Seguros', 'Otros gastos']
      },
      fleet: [
        { id: uid('veh'), plate: 'DTC-001', model: 'Sedan Vapid Stanier', status: 'operativo', notes: 'Unidad compartida' },
        { id: uid('veh'), plate: 'DTC-002', model: 'Sedan Declasse Merit', status: 'operativo', notes: 'Unidad compartida' },
        { id: uid('veh'), plate: 'DTC-003', model: 'SUV Albany Cavalcade', status: 'operativo', notes: 'Unidad compartida' }
      ],
      audit: [
        { id: uid('aud'), date: now, user: 'Sistema', action: 'Inicialización', detail: 'Portal de Dowtown Cab Co inicializado.' }
      ],
      settings: {
        companyName: 'Dowtown Cab Co.',
        ceo: 'Frank Tower',
        discord: 'https://discord.gg/94UhgCf4y4',
        currency: 'USD'
      }
    };
  }

  function weekLabel(d) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return date.getUTCFullYear() + '-S' + String(weekNo).padStart(2, '0');
  }

  function loadLocalData() {
    const defaults = defaultData();
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaults;
      const data = JSON.parse(raw);
      (data.users || []).forEach(u => {
        if (!u.discord) {
          const seed = defaults.users.find(x => x.id === u.id);
          u.discord = seed ? seed.discord : normalizeDiscord(u.username || 'usuario');
        }
        if (u.phone && !/^\d{6}$/.test(u.phone)) u.phone = '';
      });
      if (data.settings) data.settings.currency = 'USD';
      return data;
    } catch (e) {
      return defaults;
    }
  }

  const supa = (window.supabase && window.DTC_SUPABASE_URL && window.DTC_SUPABASE_ANON_KEY)
    ? window.supabase.createClient(window.DTC_SUPABASE_URL, window.DTC_SUPABASE_ANON_KEY)
    : null;

  let DB = loadLocalData();
  let _saveTimer = null;
  let _saving = false;

  function saveDB() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch (e) {}
    if (!supa) return;
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(async () => {
      try {
        _saving = true;
        await supa.from('portal_data').upsert({ id: 'main', data: DB, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      } catch (e) { console.warn('Supabase save error', e); }
      finally { _saving = false; }
    }, 250);
  }

  async function loadData() {
    const defaults = defaultData();
    if (!supa) {
      DB = loadLocalData();
      try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch(e){}
      return DB;
    }
    try {
      const { data, error } = await supa.from('portal_data').select('data').eq('id', 'main').maybeSingle();
      if (error) throw error;
      if (data && data.data) {
        DB = data.data;
        (DB.users || []).forEach(u => {
          if (!u.discord) {
            const seed = defaults.users.find(x => x.id === u.id);
            u.discord = seed ? seed.discord : normalizeDiscord(u.username || 'usuario');
          }
          if (u.phone && !/^\d{6}$/.test(u.phone)) u.phone = '';
        });
        if (DB.settings) DB.settings.currency = 'USD';
      } else {
        DB = loadLocalData();
        try { await supa.from('portal_data').upsert({ id: 'main', data: DB, updated_at: new Date().toISOString() }, { onConflict: 'id' }); } catch(e){}
      }
      try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch(e){}
    } catch (e) {
      console.warn('Supabase load error, using local data', e);
      DB = loadLocalData();
    }
    return DB;
  }

  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
  }
  function setSession(s) { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); }
  function clearSession() { localStorage.removeItem(SESSION_KEY); }

  function currentUser() {
    const s = getSession();
    if (!s) return null;
    return DB.users.find(u => u.id === s.userId) || null;
  }

  function isAdmin(u = currentUser()) { return !!u && u.role === 'admin'; }
  function isRRHH(u = currentUser()) { return !!u && (u.role === 'rrhh' || u.role === 'admin'); }
  function roleLabel(role) {
    return ({ admin: 'Administrador', rrhh: 'Recursos Humanos', empleado: 'Empleado' })[role] || role;
  }
  function userById(id) { return DB.users.find(u => u.id === id); }
  function userName(id) { const u = userById(id); return u ? u.name : '—'; }

  const RANK_PRIORITY = {
    'ceo': 0,
    'managing director': 1,
    'people manager': 2,
    'jefa de rrhh': 2,
    'soho management': 3,
    'operations lead': 4,
    'senior driver': 5,
    'conductor senior': 5,
    'pro driver': 6,
    'conductor': 7,
    'support driver': 8,
    'junior driver': 9,
    'conductor junior': 9,
    'future talent': 10
  };
  function rankWeight(rank) {
    const key = String(rank || '').trim().toLowerCase();
    if (!key) return 999;
    return Object.prototype.hasOwnProperty.call(RANK_PRIORITY, key) ? RANK_PRIORITY[key] : 500;
  }
  function compareByRank(a, b) {
    const ra = rankWeight(a.rank);
    const rb = rankWeight(b.rank);
    if (ra !== rb) return ra - rb;
    return (a.name || '').localeCompare((b.name || ''), 'es');
  }

  function logAudit(action, detail) {
    const u = currentUser();
    DB.audit.unshift({ id: uid('aud'), date: nowISO(), user: u ? u.name : 'Sistema', action, detail });
    if (DB.audit.length > 500) DB.audit.length = 500;
  }

  function notify(userId, text, type = 'info') {
    DB.notifications.unshift({ id: uid('not'), userId, text, date: nowISO(), read: false, type });
  }
  function notifyMany(userIds, text, type = 'info') {
    userIds.forEach(id => notify(id, text, type));
  }
  function notifyRole(role, text, type = 'info', excludeUserId = null) {
    DB.users.filter(u => u.role === role && u.status === 'activo' && u.id !== excludeUserId).forEach(u => notify(u.id, text, type));
  }
  function notifyAll(text, type = 'info') {
    DB.users.filter(u => u.status === 'activo').forEach(u => notify(u.id, text, type));
  }

  // --------------------------------------------------
  // AUTH
  // --------------------------------------------------
  const loginScreen = $('#login-screen');
  const appShell = $('#app-shell');
  const loginForm = $('#login-form');
  const loginError = $('#login-error');

  function showLogin() {
    loginScreen.style.display = '';
    appShell.classList.remove('active');
    hideForcePassword();
    loginError.classList.remove('show');
  }
  function showApp() {
    loginScreen.style.display = 'none';
    appShell.classList.add('active');
    renderApp();
  }

  const DEFAULT_PASSWORD_HASH = '1471538545f7dd4883ad389ed0d0611ed259ea5d4ce0412021b42a49b569700f';
  let pendingPasswordUserId = null;
  const forcePasswordForm = $('#force-password-form');

  function showForcePassword(user) {
    pendingPasswordUserId = user.id;
    loginForm.style.display = 'none';
    forcePasswordForm.style.display = '';
    loginError.textContent = '';
    loginError.classList.remove('show');
    $('#new-pass').value = '';
    $('#new-pass2').value = '';
    $('#new-pass').focus();
  }
  function hideForcePassword() {
    pendingPasswordUserId = null;
    forcePasswordForm.style.display = 'none';
    loginForm.style.display = '';
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pendingPasswordUserId) return;
    const username = $('#login-user').value.trim().toLowerCase();
    const password = $('#login-pass').value;
    let user = null;
    let usedDefault = false;
    try {
      const hash = await hashPassword(password);
      user = DB.users.find(u => u.username.toLowerCase() === username && u.password === hash);
      if (user && hash === DEFAULT_PASSWORD_HASH) usedDefault = true;
      // Migrate legacy demo accounts that still store plaintext passwords.
      if (!user) {
        const legacy = DB.users.find(u => u.username.toLowerCase() === username && u.password === password);
        if (legacy) { legacy.password = hash; saveDB(); user = legacy; usedDefault = (hash === DEFAULT_PASSWORD_HASH); }
      }
    } catch (err) {
      loginError.textContent = err.message || 'No se pudo verificar la contraseña.';
      loginError.classList.add('show');
      return;
    }
    if (!user) {
      loginError.textContent = 'Usuario o contraseña incorrectos. Revisa tus credenciales.';
      loginError.classList.add('show');
      return;
    }
    if (user.status !== 'activo') {
      loginError.textContent = 'Tu cuenta está inactiva. Contacta con administración.';
      loginError.classList.add('show');
      return;
    }
    loginError.classList.remove('show');
    $('#login-user').value = '';
    $('#login-pass').value = '';
    if (usedDefault || user.mustChangePassword) {
      showForcePassword(user);
      return;
    }
    completeLogin(user);
  });

  forcePasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = DB.users.find(u => u.id === pendingPasswordUserId);
    if (!user) { hideForcePassword(); return; }
    const p1 = $('#new-pass').value;
    const p2 = $('#new-pass2').value;
    if (p1.length < 8) { loginError.textContent = 'La nueva contraseña debe tener al menos 8 caracteres.'; loginError.classList.add('show'); return; }
    if (p1 !== p2) { loginError.textContent = 'Las contraseñas no coinciden.'; loginError.classList.add('show'); return; }
    try {
      const newHash = await hashPassword(p1);
      if (newHash === DEFAULT_PASSWORD_HASH) { loginError.textContent = 'Debes elegir una contraseña diferente a la inicial.'; loginError.classList.add('show'); return; }
      user.password = newHash;
      user.mustChangePassword = false;
      saveDB();
      hideForcePassword();
      loginError.classList.remove('show');
      toast('Contraseña actualizada correctamente.', 'success');
      completeLogin(user);
    } catch (err) {
      loginError.textContent = err.message || 'No se pudo guardar la contraseña.';
      loginError.classList.add('show');
    }
  });

  function completeLogin(user) {
    setSession({ userId: user.id, at: nowISO() });
    logAudit('Inicio de sesión', `${user.name} (${user.username}) inició sesión.`);
    saveDB();
    showApp();
    trackPage('Portal - Inicio');
  }

  $('#logout-btn').addEventListener('click', () => {
    const u = currentUser();
    if (u) { logAudit('Cierre de sesión', `${u.name} cerró sesión.`); saveDB(); }
    clearSession();
    showLogin();
  });

  // --------------------------------------------------
  // NAV / LAYOUT
  // --------------------------------------------------
  let activePanel = 'dashboard';

  const NAV = {
    empleado: [
      { section: 'Mi espacio', items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'home' },
        { id: 'profile', label: 'Mi perfil', icon: 'user' },
        { id: 'my-activities', label: 'Actividades', icon: 'clipboard' },
        { id: 'my-history', label: 'Historial', icon: 'history' },
        { id: 'my-absences', label: 'Ausencias', icon: 'calendar' },
        { id: 'my-rank', label: 'Mi rango', icon: 'badge' },
        { id: 'my-infractions', label: 'Infracciones', icon: 'alert' },
        { id: 'my-bonuses', label: 'Bonificaciones', icon: 'star' },
        { id: 'announcements', label: 'Comunicados', icon: 'megaphone' },
        { id: 'notifications', label: 'Notificaciones', icon: 'bell', badge: () => unreadCount() }
      ]}
    ],
    rrhh: [
      { section: 'Mi espacio', items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'home' },
        { id: 'profile', label: 'Mi perfil', icon: 'user' },
        { id: 'my-activities', label: 'Mis actividades', icon: 'clipboard' },
        { id: 'my-absences', label: 'Mis ausencias', icon: 'calendar' },
        { id: 'announcements', label: 'Comunicados', icon: 'megaphone' },
        { id: 'notifications', label: 'Notificaciones', icon: 'bell', badge: () => unreadCount() }
      ]},
      { section: 'Recursos Humanos', items: [
        { id: 'hr-employees', label: 'Empleados', icon: 'users' },
        { id: 'hr-hiring', label: 'Contrataciones', icon: 'user-plus' },
        { id: 'hr-ranks', label: 'Rangos', icon: 'badge' },
        { id: 'hr-infractions', label: 'Infracciones', icon: 'alert' },
        { id: 'hr-observations', label: 'Observaciones', icon: 'note' },
        { id: 'hr-absences', label: 'Ausencias', icon: 'calendar-check' },
        { id: 'hr-bonuses', label: 'Bonificaciones', icon: 'star' },
        { id: 'hr-activities', label: 'Actividad plantilla', icon: 'activity' },
        { id: 'hr-announcements', label: 'Publicar comunicados', icon: 'megaphone' }
      ]}
    ],
    admin: [
      { section: 'Mi espacio', items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'home' },
        { id: 'profile', label: 'Mi perfil', icon: 'user' },
        { id: 'my-absences', label: 'Mis ausencias', icon: 'calendar' },
        { id: 'notifications', label: 'Notificaciones', icon: 'bell', badge: () => unreadCount() }
      ]},
      { section: 'Administración', items: [
        { id: 'admin-overview', label: 'Resumen general', icon: 'chart' },
        { id: 'admin-employees', label: 'Gestión empleados', icon: 'users' },
        { id: 'admin-roles', label: 'Rangos y permisos', icon: 'shield' },
        { id: 'admin-hr', label: 'Recursos Humanos', icon: 'briefcase' },
        { id: 'admin-accounting', label: 'Contabilidad', icon: 'money' },
        { id: 'admin-analytics', label: 'Analíticas web', icon: 'globe' },
        { id: 'admin-fleet', label: 'Gestión de flota', icon: 'car' },
        { id: 'admin-announcements', label: 'Comunicados', icon: 'megaphone' },
        { id: 'admin-audit', label: 'Auditoría', icon: 'log' },
        { id: 'admin-settings', label: 'Configuración', icon: 'settings' }
      ]},
      { section: 'Operaciones RRHH', items: [
        { id: 'hr-hiring', label: 'Contrataciones', icon: 'user-plus' },
        { id: 'hr-ranks', label: 'Gestión de rangos', icon: 'badge' },
        { id: 'hr-infractions', label: 'Infracciones', icon: 'alert' },
        { id: 'hr-observations', label: 'Observaciones', icon: 'note' },
        { id: 'hr-absences', label: 'Ausencias', icon: 'calendar-check' },
        { id: 'hr-bonuses', label: 'Bonificaciones', icon: 'star' },
        { id: 'hr-activities', label: 'Actividad plantilla', icon: 'activity' }
      ]}
    ]
  };

  const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>',
    clipboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="4" rx="1.5"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.4"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    badge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4.5"/><path d="m8.5 12-2 9 5.5-3 5.5 3-2-9"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 1.8 20.5h20.4L12 3Z"/><path d="M12 9v4.5"/><circle cx="12" cy="16.5" r="0.8" fill="currentColor" stroke="none"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3.5 2.95 5.98 6.6.96-4.78 4.65 1.13 6.57L12 18.56 6.1 21.66l1.13-6.57L2.45 10.44l6.6-.96L12 3.5Z"/></svg>',
    megaphone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 14-5v12L7 15H5a2 2 0 0 1-2-2v-2Z"/><path d="M7 15v4.5a1 1 0 0 0 1.45.9L11 19"/><path d="M17 9a3 3 0 0 1 0 6"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0-6 6c0 7-2.5 7.5-2.5 7.5h17S18 16 18 9a6 6 0 0 0-6-6Z"/><path d="M9.7 19a2.5 2.5 0 0 0 4.6 0"/><path d="M12 3V1.8"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-1.5a4.5 4.5 0 0 0-4.5-4.5h-7A4.5 4.5 0 0 0 0 19.5V21"/><circle cx="8" cy="7.5" r="3.8"/><path d="M22 21v-1.5a4.5 4.5 0 0 0-3.4-4.36"/><path d="M16 3.86a3.8 3.8 0 0 1 0 7.28"/></svg>',
    'user-plus': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-1.5A4.5 4.5 0 0 0 10.5 15h-6A4.5 4.5 0 0 0 0 19.5V21"/><circle cx="7.5" cy="7.5" r="3.8"/><path d="M19 8v6M16 11h6"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5Z"/><path d="M14 2v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    'calendar-check': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="m9 15.5 2 2 4.5-5"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h3.5l2 6 5-12 2.5 6H21"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M7 16V9"/><path d="M12 16V5"/><path d="M17 16v-7"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 20 6.5V11c0 5.25-3.4 8.9-8 10-4.6-1.1-8-4.75-8-10V6.5L12 3Z"/><path d="m9 12 2 2 4-5"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7" width="19" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M2.5 12h19"/><path d="M12 12v2"/></svg>',
    money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v10"/><path d="M14.8 9.2c-.6-.9-1.6-1.4-2.8-1.4-1.8 0-3 1-3 2.4 0 1.5 1.3 2.1 3.2 2.4 1.9.3 3.3.9 3.3 2.5 0 1.5-1.3 2.5-3.3 2.5-1.4 0-2.7-.6-3.4-1.7"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.5 12h17"/><path d="M12 3c2.5 2.5 4 5.5 4 9s-1.5 6.5-4 9c-2.5-2.5-4-5.5-4-9s1.5-6.5 4-9Z"/></svg>',
    car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h-.8A1.7 1.7 0 0 1 2.5 15.3V12l1.8-4.6A2 2 0 0 1 6.2 6h11.6a2 2 0 0 1 1.9 1.4l1.8 4.6v3.3a1.7 1.7 0 0 1-1.7 1.7H19"/><path d="M7 17h10"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M2.5 12h19"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-1.8-3.1-2.5 1a7 7 0 0 0-1.7-1l-.4-2.6h-3.6l-.4 2.6c-.6.2-1.2.6-1.7 1l-2.5-1-1.8 3.1L4.7 11a7 7 0 0 0 0 2l-2.1 1.6 1.8 3.1 2.5-1c.5.4 1.1.8 1.7 1l.4 2.6h3.6l.4-2.6c.6-.2 1.2-.6 1.7-1l2.5 1 1.8-3.1L18.9 13c.1-.3.1-.7.1-1Z"/></svg>'
  };

  function icon(name) { return ICONS[name] || ICONS.home; }

  function unreadCount() {
    const u = currentUser();
    if (!u) return 0;
    return DB.notifications.filter(n => n.userId === u.id && !n.read).length;
  }

  function getNavForUser(u) {
    return NAV[u.role] || NAV.empleado;
  }

  function renderSidebar() {
    const u = currentUser();
    if (!u) return;
    const groups = getNavForUser(u);
    const nav = $('#sidebar-nav');
    nav.innerHTML = groups.map(g => `
      <div class="sidebar-section">
        <div class="sidebar-section-label">${escapeHTML(g.section)}</div>
        ${g.items.map(item => {
          const badge = typeof item.badge === 'function' ? item.badge() : 0;
          return `
            <button class="nav-item ${activePanel === item.id ? 'active' : ''}" data-panel="${item.id}">
              ${icon(item.icon)}
              <span>${escapeHTML(item.label)}</span>
              ${badge > 0 ? `<span class="nav-badge">${badge}</span>` : ''}
            </button>`;
        }).join('')}
      </div>
    `).join('');

    $$('.nav-item', nav).forEach(btn => {
      btn.addEventListener('click', () => {
        goTo(btn.dataset.panel);
        closeSidebar();
      });
    });

    $('#sidebar-avatar').textContent = initials(u.name);
    $('#sidebar-user-name').textContent = u.name;
    $('#sidebar-user-role').textContent = roleLabel(u.role);
    $('#topbar-role-pill').textContent = roleLabel(u.role);
  }

  function goTo(panelId) {
    activePanel = panelId;
    renderSidebar();
    renderPanel(panelId);
    const main = $('.main');
    if (main) main.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackPage('Portal - ' + panelId);
  }

  // Mobile sidebar
  const sidebar = $('#sidebar');
  const sidebarOverlay = $('#sidebar-overlay');
  function openSidebar() { sidebar.classList.add('open'); sidebarOverlay.classList.add('show'); }
  function closeSidebar() { sidebar.classList.remove('open'); sidebarOverlay.classList.remove('show'); }
  $('#mobile-menu-btn').addEventListener('click', openSidebar);
  sidebarOverlay.addEventListener('click', closeSidebar);

  function setTopbar(title, sub) {
    $('#topbar-title').textContent = title;
    $('#topbar-sub').textContent = sub || 'Dowtown Cab Co.';
  }

  function renderApp() {
    const u = currentUser();
    if (!u) { showLogin(); return; }
    $('#topbar-date').textContent = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    // default panel by role
    if (!activePanel) activePanel = 'dashboard';
    // ensure panel is allowed
    const allowed = getNavForUser(u).flatMap(g => g.items.map(i => i.id));
    if (!allowed.includes(activePanel)) activePanel = allowed[0] || 'dashboard';
    renderSidebar();
    renderPanel(activePanel);
  }
// --------------------------------------------------
// PORTAL LAYOUT HARDENING (fixes broken widths in Chrome/Vercel)
// --------------------------------------------------
(function applyPortalLayoutFixes() {
  const style = document.createElement('style');
  style.textContent = `
    @media (min-width: 1024px) {
      .app-shell.active { grid-template-columns: 272px minmax(0, 1fr) !important; }
      .sidebar { position: sticky !important; width: auto !important; min-height: 100vh; }
      .main { width: auto !important; }
      .sidebar-overlay { display: none !important; }
    }
    @media (max-width: 1023px) {
      .app-shell.active { grid-template-columns: minmax(0, 1fr) !important; }
      .sidebar { position: fixed !important; width: min(320px, calc(100% - 24px)) !important; }
      .main { width: 100% !important; }
    }
    .app-shell.active .main, .app-shell.active .sidebar { min-width: 0; }
  `;
  document.head.appendChild(style);

  const shell = document.getElementById('app-shell');
  const login = document.getElementById('login-screen');
  function syncVisibility() {
    if (!shell || !login) return;
    login.style.display = shell.classList.contains('active') ? 'none' : '';
  }
  syncVisibility();
  window.addEventListener('resize', syncVisibility);
})();

// --------------------------------------------------
// RENDER DISPATCH
// --------------------------------------------------
function renderPanel(id) {
  const u = currentUser();
  if (!u) return showLogin();
  const map = {
    'dashboard': renderDashboard,
    'profile': renderProfile,
    'my-activities': renderMyActivities,
    'my-history': renderMyHistory,
    'my-absences': renderMyAbsences,
    'my-rank': renderMyRank,
    'my-infractions': renderMyInfractions,
    'my-bonuses': renderMyBonuses,
    'announcements': renderAnnouncements,
    'notifications': renderNotifications,
    'hr-employees': renderHREmployees,
    'hr-hiring': renderHRHiring,
    'hr-ranks': renderHRRanks,
    'hr-infractions': renderHRInfractions,
    'hr-observations': renderHRObservations,
    'hr-absences': renderHRAbsences,
    'hr-bonuses': renderHRBonuses,
    'hr-activities': renderHRActivities,
    'hr-announcements': renderHRAnnouncements,
    'admin-overview': renderAdminOverview,
    'admin-employees': renderAdminEmployees,
    'admin-roles': renderAdminRoles,
    'admin-hr': renderAdminHR,
    'admin-accounting': renderAdminAccounting,
    'admin-analytics': renderAdminAnalytics,
    'admin-fleet': renderAdminFleet,
    'admin-announcements': renderAdminAnnouncements,
    'admin-audit': renderAdminAudit,
    'admin-settings': renderAdminSettings,
  };
  const fn = map[id] || renderDashboard;
  fn();
}

// --------------------------------------------------
// COMMON PIECES
// --------------------------------------------------
function panelHeader(title, desc, actions = '') {
  return `<div class="panel-header">
    <div>
      <div class="panel-title">${escapeHTML(title)}</div>
      ${desc ? `<div class="panel-desc">${escapeHTML(desc)}</div>` : ''}
    </div>
    ${actions ? `<div class="action-row">${actions}</div>` : ''}
  </div>`;
}

function statCard(label, value, meta, opts = {}) {
  return `<div class="stat-card ${opts.accent ? 'accent' : ''}">
    <div class="stat-card-top">
      <div class="stat-card-label">${escapeHTML(label)}</div>
      ${opts.icon ? `<div class="stat-card-icon">${icon(opts.icon)}</div>` : ''}
    </div>
    <div class="stat-card-value ${opts.money ? 'money' : ''}">${escapeHTML(String(value))}</div>
    ${meta ? `<div class="stat-card-meta">${escapeHTML(meta)}</div>` : ''}
  </div>`;
}

function emptyRow(cols, msg) { return `<tr><td colspan="${cols}" class="table-empty">${escapeHTML(msg)}</td></tr>`; }

function statusBadge(status) {
  const map = {
    'activo': ['green','Activo'], 'inactivo': ['gray','Inactivo'],
    'pendiente': ['yellow','Pendiente'], 'aprobada': ['green','Aprobada'], 'denegada': ['red','Denegada'],
    'operativo': ['green','Operativo'], 'taller': ['yellow','En taller'], 'baja': ['red','Baja'],
    'leve': ['yellow','Leve'], 'media': ['red','Media'], 'grave': ['red','Grave']
  };
  const m = map[status] || ['gray', status];
  return `<span class="badge badge-${m[0]}">${escapeHTML(m[1])}</span>`;
}

function roleBadge(role) {
  const map = { admin: ['dark','Admin'], rrhh: ['blue','RRHH'], empleado: ['gray','Empleado'] };
  const m = map[role] || ['gray', role];
  return `<span class="badge badge-${m[0]}">${m[1]}</span>`;
}

// Modal
const modalOverlay = $('#modal-overlay');
const modalTitle = $('#modal-title');
const modalSub = $('#modal-sub');
const modalBody = $('#modal-body');
const modalFooter = $('#modal-footer');
function openModal({ title, sub = '', body = '', footer = '', wide = false }) {
  modalTitle.textContent = title;
  modalSub.textContent = sub;
  modalSub.style.display = sub ? '' : 'none';
  modalBody.innerHTML = body;
  modalFooter.innerHTML = footer;
  modalFooter.style.display = footer ? '' : 'none';
  modalOverlay.querySelector('.modal').classList.toggle('modal-sm', !wide && !footer && body.length < 300);
  if (wide) modalOverlay.querySelector('.modal').classList.remove('modal-sm');
  modalOverlay.classList.add('show');
  modalOverlay.setAttribute('aria-hidden', 'false');
}
function closeModal() {
  modalOverlay.classList.remove('show');
  modalOverlay.setAttribute('aria-hidden', 'true');
  modalBody.innerHTML = '';
  modalFooter.innerHTML = '';
}
$('#modal-close').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
window._closeModal = closeModal;
window._openModal = openModal;

// --------------------------------------------------
// DASHBOARD (employee / general)
// --------------------------------------------------
function renderDashboard() {
  const u = currentUser();
  setTopbar('Dashboard', 'Resumen personal y laboral');
  const myActs = DB.activities.filter(a => a.userId === u.id);
  const myAbs = DB.absences.filter(a => a.userId === u.id);
  const myInf = DB.infractions.filter(a => a.userId === u.id);
  const myBon = DB.bonuses.filter(a => a.userId === u.id);
  const pendingAbs = myAbs.filter(a => a.status === 'pendiente').length;
  const thisWeekBon = myBon.filter(b => b.week === weekLabel(new Date())).reduce((s,b)=>s+Number(b.amount||0),0);
  const recentActs = [...myActs].sort((a,b)=> (b.date||'').localeCompare(a.date||'')).slice(0,5);
  const recentAnn = [...DB.announcements].sort((a,b)=> (b.date||'').localeCompare(a.date||'')).slice(0,3);
  const unread = unreadCount();

  let extra = '';
  if (isRRHH(u)) {
    const pendingAll = DB.absences.filter(a => a.status === 'pendiente').length;
    const monthActs = DB.activities.filter(a => (a.date||'').slice(0,7) === thisMonth()).length;
    extra = `
      <div class="stats-grid" style="margin-top:8px;">
        ${statCard('Empleados', DB.users.length, 'En plantilla', {icon:'users'})}
        ${statCard('Servicios del mes', monthActs, 'Toda la plantilla', {icon:'activity'})}
        ${statCard('Ausencias pendientes', pendingAll, 'Requieren revisión', {icon:'calendar', accent: pendingAll>0})}
        ${statCard('Comunicados', DB.announcements.length, 'Publicados', {icon:'megaphone'})}
      </div>`;
  }

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Bienvenido, ' + escapeHTML(u.name.split(' ')[0]), 'Aquí tienes un resumen de tu actividad en Dowtown Cab Co.')}
      <div class="stats-grid">
        ${statCard('Mis servicios', myActs.length, 'Total registrados', {icon:'clipboard'})}
        ${statCard('Ausencias', myAbs.length, pendingAbs + ' pendiente(s)', {icon:'calendar'})}
        ${statCard('Infracciones', myInf.length, myInf.length ? 'Consulta el detalle' : 'Sin infracciones', {icon:'alert'})}
        ${statCard('Bono semanal', fmtMoney(thisWeekBon), thisWeekBon > 0 ? 'Bono asignado esta semana' : 'Sin bono esta semana', {icon:'star', accent: thisWeekBon>0})}
      </div>
      ${extra}
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div><div class="card-title">Actividad reciente</div><div class="card-sub">Tus últimos servicios registrados</div></div>
            <button class="btn btn-outline btn-sm" data-goto="my-activities">Ver todo</button>
          </div>
          <div class="card-body no-pad">
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Ruta</th><th>Importe</th></tr></thead>
              <tbody>
                ${recentActs.length ? recentActs.map(a => `
                  <tr>
                    <td>${escapeHTML(fmtDate(a.date))}</td>
                    <td>${escapeHTML(a.type)}</td>
                    <td>${escapeHTML(a.origin || '—')} → ${escapeHTML(a.destination || '—')}</td>
                    <td>${fmtMoney(a.amount)}</td>
                  </tr>`).join('') : emptyRow(4,'No has registrado actividades todavía.')}
              </tbody>
            </table></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <div><div class="card-title">Comunicados</div><div class="card-sub">Últimos anuncios de la empresa</div></div>
            <button class="btn btn-outline btn-sm" data-goto="announcements">Ver todos</button>
          </div>
          <div class="item-list">
            ${recentAnn.length ? recentAnn.map(a => `
              <div class="list-item">
                <div style="min-width:0;">
                  <div class="list-item-title">${escapeHTML(a.title)}</div>
                  <div class="list-item-meta">${escapeHTML(fmtDate(a.date))} · ${escapeHTML(a.author || 'Dirección')}</div>
                </div>
              </div>`).join('') : `<div class="list-empty">No hay comunicados por ahora.</div>`}
          </div>
        </div>
      </div>
      <div class="section-note">
        <strong>Notificaciones:</strong> tienes ${unread} notificación(es) sin leer. ${unread ? 'Revisa el apartado de notificaciones para ponerte al día.' : 'Estás al día.'}
      </div>
    </div>`;

  bindGoto();
}

function bindGoto() {
  $$('#content [data-goto]').forEach(btn => btn.addEventListener('click', () => goTo(btn.dataset.goto)));
}


// --------------------------------------------------
// PROFILE
// --------------------------------------------------
function renderProfile() {
  const u = currentUser();
  setTopbar('Mi perfil', 'Datos, fotografía, identificador y rango');
  const acts = DB.activities.filter(a => a.userId === u.id).length;
  const infra = DB.infractions.filter(a => a.userId === u.id).length;
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Mi perfil', 'Consulta y actualiza tu información personal.')}
      <div class="profile-hero">
        <div class="avatar avatar-lg" id="profile-avatar">${u.photo ? `<img src="${escapeHTML(u.photo)}" alt="Foto de perfil">` : escapeHTML(initials(u.name))}</div>
        <div class="profile-hero-info">
          <div class="profile-name">${escapeHTML(u.name)}</div>
          <div class="profile-meta">${escapeHTML(u.rank || 'Sin rango asignado')} · ${escapeHTML(roleLabel(u.role))}</div>
          <div class="profile-badges">
            ${roleBadge(u.role)}
            ${statusBadge(u.status)}
            <span class="badge badge-gray">ID: ${escapeHTML(u.dni || u.id)}</span>
          </div>
        </div>
        <div class="action-row">
          <button class="btn btn-outline btn-sm" id="btn-edit-profile">Editar perfil</button>
        </div>
      </div>

      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Datos personales</div><div class="card-sub">Información de tu ficha</div></div></div>
          <div class="card-body">
            <div class="info-grid">
              <div class="info-item"><span class="info-label">Nombre completo</span><div class="info-value">${escapeHTML(u.name)}</div></div>
              <div class="info-item"><span class="info-label">Usuario</span><div class="info-value">${escapeHTML(u.username)}</div></div>
              <div class="info-item"><span class="info-label">Identificador / DNI</span><div class="info-value">${escapeHTML(u.dni || '—')}</div></div>
              <div class="info-item"><span class="info-label">Rango</span><div class="info-value">${escapeHTML(u.rank || '—')}</div></div>
              <div class="info-item"><span class="info-label">Discord</span><div class="info-value">${escapeHTML(u.discord || '—')}</div></div>
              <div class="info-item"><span class="info-label">Teléfono (opcional)</span><div class="info-value">${escapeHTML(u.phone || '—')}</div></div>
              <div class="info-item"><span class="info-label">Correo</span><div class="info-value">${escapeHTML(u.email || '—')}</div></div>
              <div class="info-item"><span class="info-label">Fecha de incorporación</span><div class="info-value">${escapeHTML(fmtDate(u.joined))}</div></div>
              <div class="info-item"><span class="info-label">Estado</span><div class="info-value">${statusBadge(u.status)}</div></div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Resumen laboral</div><div class="card-sub">Tu actividad dentro de la empresa</div></div></div>
          <div class="card-body">
            <div class="info-grid">
              <div class="info-item"><span class="info-label">Servicios registrados</span><div class="info-value">${acts}</div></div>
              <div class="info-item"><span class="info-label">Infracciones</span><div class="info-value">${infra}</div></div>
              <div class="info-item" style="grid-column: span 2; padding-right:0;"><span class="info-label">Nota interna</span><div class="info-value">Gestionada exclusivamente por Recursos Humanos.</div></div>
            </div>
            <div class="divider"></div>
            <div class="section-note">Para cambios de rango, identificador oficial o estado laboral, contacta con Recursos Humanos o Administración.</div>
          </div>
        </div>
      </div>
    </div>`;

  $('#btn-edit-profile').addEventListener('click', () => openProfileEditor());
}

function openProfileEditor() {
  const u = currentUser();
  openModal({
    title: 'Editar mi perfil',
    sub: 'Actualiza tus datos personales. El rango y rol los gestiona RRHH/Admin.',
    body: `
      <div class="form-grid">
        <div class="field"><label>Nombre completo</label><input id="ep-name" value="${escapeHTML(u.name)}"></div>
        <div class="field"><label>Discord (obligatorio)</label><input id="ep-discord" value="${escapeHTML(u.discord||'')}" placeholder="@usuario"></div>
        <div class="field"><label>Teléfono (opcional, 6 dígitos)</label><input id="ep-phone" value="${escapeHTML(u.phone||'')}" inputmode="numeric" maxlength="6" placeholder="123456"></div>
        <div class="field"><label>Correo</label><input id="ep-email" type="email" value="${escapeHTML(u.email||'')}"></div>
        <div class="field"><label>URL de foto (opcional)</label><input id="ep-photo" value="${escapeHTML(u.photo||'')}" placeholder="https://..."></div>
        <div class="field"><label>Nueva contraseña (opcional)</label><input id="ep-pass" type="password" placeholder="Dejar en blanco para no cambiar"></div>
        <div class="field"><label>Confirmar contraseña</label><input id="ep-pass2" type="password" placeholder="Repite la nueva contraseña"></div>
      </div>
    `,
    footer: `
      <button class="btn btn-outline btn-sm" id="ep-cancel">Cancelar</button>
      <button class="btn btn-primary btn-sm" id="ep-save">Guardar cambios</button>
    `
  });
  $('#ep-cancel').onclick = closeModal;
  $('#ep-save').onclick = async () => {
    const name = $('#ep-name').value.trim();
    const discordRaw = $('#ep-discord').value.trim();
    const phone = $('#ep-phone').value.trim();
    const email = $('#ep-email').value.trim();
    const photo = $('#ep-photo').value.trim();
    const pass = $('#ep-pass').value;
    const pass2 = $('#ep-pass2').value;
    if (!name) { toast('El nombre es obligatorio.', 'error'); return; }
    if (!validDiscord(discordRaw)) { toast('Indica un Discord válido (ej. @usuario).', 'error'); return; }
    if (!validPhone(phone)) { toast('El teléfono debe tener exactamente 6 dígitos o dejarse vacío.', 'error'); return; }
    if (pass && pass !== pass2) { toast('Las contraseñas no coinciden.', 'error'); return; }
    let storedPass = null;
    if (pass) {
      try { storedPass = await hashPassword(pass); }
      catch (err) { toast(err.message, 'error'); return; }
    }
    const user = DB.users.find(x => x.id === u.id);
    user.name = name; user.discord = normalizeDiscord(discordRaw); user.phone = phone; user.email = email; user.photo = photo;
    if (storedPass) user.password = storedPass;
    logAudit('Perfil actualizado', `${user.name} actualizó su perfil.`);
    saveDB();
    closeModal();
    toast('Perfil actualizado correctamente.', 'success');
    renderApp();
  };
}

// --------------------------------------------------
// MY ACTIVITIES
// --------------------------------------------------
function renderMyActivities() {
  const u = currentUser();
  setTopbar('Actividades', 'Registrar servicios diarios');
  const mine = [...DB.activities].filter(a => a.userId === u.id).sort((a,b)=> (b.date+a.id).localeCompare(a.date+a.id));
  const totalMonth = mine.filter(a => (a.date||'').slice(0,7) === thisMonth());
  const sumMonth = totalMonth.reduce((s,a)=>s+Number(a.amount||0),0);

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Registrar actividad', 'Lleva un registro de tus servicios diarios.', `<button class="btn btn-primary btn-sm" id="btn-new-activity">+ Nuevo servicio</button>`)}
      <div class="stats-grid three">
        ${statCard('Servicios este mes', totalMonth.length, 'En el mes actual', {icon:'clipboard'})}
        ${statCard('Importe del mes', fmtMoney(sumMonth), 'Suma de servicios registrados', {icon:'money', money:true})}
        ${statCard('Total histórico', mine.length, 'Servicios acumulados', {icon:'history'})}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Mis actividades</div><div class="card-sub">Historial personal de servicios</div></div></div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Origen</th><th>Destino</th><th>Importe</th><th>Notas</th><th></th></tr></thead>
            <tbody>
              ${mine.length ? mine.map(a => `
                <tr>
                  <td>${escapeHTML(fmtDate(a.date))}</td>
                  <td>${escapeHTML(a.type)}</td>
                  <td>${escapeHTML(a.origin||'—')}</td>
                  <td>${escapeHTML(a.destination||'—')}</td>
                  <td>${fmtMoney(a.amount)}</td>
                  <td>${escapeHTML(a.notes||'—')}</td>
                  <td><button class="btn btn-outline btn-sm btn-icon" data-del-act="${a.id}" title="Eliminar">✕</button></td>
                </tr>`).join('') : emptyRow(7,'No hay actividades registradas. Añade tu primer servicio.')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`;

  $('#btn-new-activity').addEventListener('click', () => openActivityModal());
  $$('#content [data-del-act]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.delAct;
    if (!confirm('¿Eliminar esta actividad?')) return;
    DB.activities = DB.activities.filter(a => a.id !== id);
    logAudit('Actividad eliminada', `${u.name} eliminó una actividad.`);
    saveDB(); toast('Actividad eliminada.', 'success'); renderMyActivities();
  }));
}

function openActivityModal() {
  const u = currentUser();
  openModal({
    title: 'Nuevo servicio',
    sub: 'Registra un servicio realizado.',
    wide: true,
    body: `
      <div class="form-grid">
        <div class="field"><label>Fecha</label><input id="act-date" type="date" value="${todayISO()}"></div>
        <div class="field"><label>Tipo de servicio</label>
          <select id="act-type">
            <option>Traslado</option><option>Recogida</option><option>Servicio programado</option><option>Encargo</option><option>Otro</option>
          </select>
        </div>
        <div class="field"><label>Origen</label><input id="act-origin" placeholder="Punto de origen"></div>
        <div class="field"><label>Destino</label><input id="act-dest" placeholder="Punto de destino"></div>
        <div class="field"><label>Importe ($)</label><input id="act-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
        <div class="field"><label>Notas</label><input id="act-notes" placeholder="Opcional"></div>
      </div>
    `,
    footer: `<button class="btn btn-outline btn-sm" id="act-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="act-save">Guardar servicio</button>`
  });
  $('#act-cancel').onclick = closeModal;
  $('#act-save').onclick = () => {
    const date = $('#act-date').value;
    const type = $('#act-type').value;
    const origin = $('#act-origin').value.trim();
    const destination = $('#act-dest').value.trim();
    const amount = parseFloat($('#act-amount').value || '0');
    const notes = $('#act-notes').value.trim();
    if (!date) { toast('La fecha es obligatoria.', 'error'); return; }
    DB.activities.unshift({ id: uid('act'), userId: u.id, date, type, origin, destination, amount: isNaN(amount)?0:amount, notes, createdAt: nowISO() });
    logAudit('Actividad registrada', `${u.name} registró un servicio (${type}, ${fmtMoney(amount)}).`);
    saveDB(); closeModal(); toast('Servicio registrado.', 'success'); renderMyActivities(); renderSidebar();
  };
}

// --------------------------------------------------
// MY HISTORY
// --------------------------------------------------
function renderMyHistory() {
  const u = currentUser();
  setTopbar('Historial', 'Consulta todas tus actividades');
  const mine = [...DB.activities].filter(a => a.userId === u.id).sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  const q = ($('#hist-search')?.value || '').toLowerCase();
  const filtered = q ? mine.filter(a => [a.date,a.type,a.origin,a.destination,a.notes].join(' ').toLowerCase().includes(q)) : mine;
  const total = filtered.reduce((s,a)=>s+Number(a.amount||0),0);

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Historial de actividades', 'Consulta todas tus actividades registradas.')}
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Todas mis actividades</div><div class="card-sub">${filtered.length} registro(s) · Total: ${fmtMoney(total)}</div></div>
          <div class="action-row">
            <input class="small-select" id="hist-search" placeholder="Buscar..." value="${escapeHTML(q)}" style="min-width:220px;">
          </div>
        </div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Origen</th><th>Destino</th><th>Importe</th><th>Notas</th></tr></thead>
            <tbody>
              ${filtered.length ? filtered.map(a => `
                <tr>
                  <td>${escapeHTML(fmtDate(a.date))}</td>
                  <td>${escapeHTML(a.type)}</td>
                  <td>${escapeHTML(a.origin||'—')}</td>
                  <td>${escapeHTML(a.destination||'—')}</td>
                  <td>${fmtMoney(a.amount)}</td>
                  <td>${escapeHTML(a.notes||'—')}</td>
                </tr>`).join('') : emptyRow(6,'No se encontraron actividades.')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`;
  const s = $('#hist-search');
  s.addEventListener('input', debounce(() => renderMyHistory(), 250));
  s.focus(); s.setSelectionRange(s.value.length, s.value.length);
}


// --------------------------------------------------
// MY ABSENCES
// --------------------------------------------------
function renderMyAbsences() {
  const u = currentUser();
  setTopbar('Ausencias', 'Solicitar permisos y vacaciones');
  const mine = [...DB.absences].filter(a => a.userId === u.id).sort((a,b)=> (b.createdAt||'').localeCompare(a.createdAt||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Mis ausencias', 'Solicita permisos y vacaciones y consulta su estado.', `<button class="btn btn-primary btn-sm" id="btn-new-absence">+ Nueva solicitud</button>`)}
      <div class="stats-grid three">
        ${statCard('Pendientes', mine.filter(a=>a.status==='pendiente').length, 'En espera de respuesta', {icon:'calendar'})}
        ${statCard('Aprobadas', mine.filter(a=>a.status==='aprobada').length, 'Solicitudes aceptadas', {icon:'calendar'})}
        ${statCard('Denegadas', mine.filter(a=>a.status==='denegada').length, 'Solicitudes rechazadas', {icon:'calendar'})}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Mis solicitudes</div><div class="card-sub">Historial de ausencias</div></div></div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Tipo</th><th>Desde</th><th>Hasta</th><th>Motivo</th><th>Estado</th><th>Resuelta por</th></tr></thead>
            <tbody>
              ${mine.length ? mine.map(a => `
                <tr>
                  <td>${escapeHTML(a.type)}</td>
                  <td>${escapeHTML(fmtDate(a.from))}</td>
                  <td>${escapeHTML(fmtDate(a.to))}</td>
                  <td>${escapeHTML(a.reason||'—')}</td>
                  <td>${statusBadge(a.status)}</td>
                  <td>${escapeHTML(a.resolvedBy||'—')}</td>
                </tr>`).join('') : emptyRow(6,'No has solicitado ausencias.')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`;

  $('#btn-new-absence').addEventListener('click', () => openNewAbsenceModal(renderMyAbsences));
}

function openNewAbsenceModal(afterSave) {
  const u = currentUser();
  if (!u) return;
  openModal({
    title: 'Nueva solicitud de ausencia',
    sub: 'Solicita un permiso o vacaciones.',
    body: `
      <div class="form-grid">
        <div class="field"><label>Tipo</label>
          <select id="ab-type"><option>Permiso</option><option>Vacaciones</option><option>Baja médica</option><option>Asunto personal</option><option>Otro</option></select>
        </div>
        <div class="field"><label>Desde</label><input id="ab-from" type="date" value="${todayISO()}"></div>
        <div class="field"><label>Hasta</label><input id="ab-to" type="date" value="${todayISO()}"></div>
        <div class="field full"><label>Motivo</label><textarea id="ab-reason" placeholder="Explica brevemente el motivo"></textarea></div>
      </div>`,
    footer: `<button class="btn btn-outline btn-sm" id="ab-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="ab-save">Enviar solicitud</button>`
  });
  $('#ab-cancel').onclick = closeModal;
  $('#ab-save').onclick = () => {
    const type = $('#ab-type').value;
    const from = $('#ab-from').value;
    const to = $('#ab-to').value;
    const reason = $('#ab-reason').value.trim();
    if (!from || !to) { toast('Indica las fechas.', 'error'); return; }
    if (to < from) { toast('La fecha final no puede ser anterior a la inicial.', 'error'); return; }
    DB.absences.unshift({ id: uid('abs'), userId: u.id, type, from, to, reason, status: 'pendiente', createdAt: nowISO(), resolvedBy:'', resolvedAt:'' });
    logAudit('Solicitud de ausencia', `${u.name} solicitó ${type.toLowerCase()} (${from} a ${to}).`);
    const absMsg = `${u.name} ha solicitado ${type.toLowerCase()} del ${fmtDate(from)} al ${fmtDate(to)}.`;
    notifyRole('rrhh', absMsg, 'alert', u.id);
    notifyRole('admin', absMsg, 'alert', u.id);
    saveDB(); closeModal(); toast('Solicitud enviada.', 'success');
    if (afterSave) afterSave(); else renderMyAbsences();
    renderSidebar();
  };
}

// --------------------------------------------------
// MY RANK
// --------------------------------------------------
function renderMyRank() {
  const u = currentUser();
  setTopbar('Mi rango', 'Consulta tu rango e historial de ascensos y descensos');
  const history = [...DB.rankHistory].filter(r => r.userId === u.id).sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Mi rango', 'Tu posición actual y el historial de cambios de rango.')}
      <div class="stats-grid three">
        ${statCard('Rango actual', u.rank || 'Sin rango', 'Posición dentro de la empresa', {icon:'badge', accent:true})}
        ${statCard('Cambios de rango', history.length, 'Movimientos registrados', {icon:'history'})}
        ${statCard('Estado', u.status === 'activo' ? 'Activo' : 'Inactivo', 'Situación laboral', {icon:'shield'})}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Historial de ascensos y descensos</div><div class="card-sub">Registro de cambios de rango</div></div></div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Fecha</th><th>Rango anterior</th><th>Nuevo rango</th><th>Motivo</th><th>Gestionado por</th></tr></thead>
            <tbody>
              ${history.length ? history.map(h => `
                <tr>
                  <td>${escapeHTML(fmtDate(h.date))}</td>
                  <td>${escapeHTML(h.from || '—')}</td>
                  <td><strong>${escapeHTML(h.to || '—')}</strong></td>
                  <td>${escapeHTML(h.reason || '—')}</td>
                  <td>${escapeHTML(h.by || '—')}</td>
                </tr>`).join('') : emptyRow(5,'No hay cambios de rango registrados.')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`;
}

// --------------------------------------------------
// MY INFRACTIONS
// --------------------------------------------------
function renderMyInfractions() {
  const u = currentUser();
  setTopbar('Infracciones', 'Consulta strikes y faltas');
  const mine = [...DB.infractions].filter(i => i.userId === u.id).sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Mis infracciones', 'Consulta tus strikes y faltas registradas.')}
      <div class="stats-grid three">
        ${statCard('Total', mine.length, 'Infracciones registradas', {icon:'alert', accent: mine.length>0})}
        ${statCard('Leves', mine.filter(i=>i.severity==='leve').length, 'Faltas leves', {icon:'alert'})}
        ${statCard('Graves/Medias', mine.filter(i=>i.severity==='grave'||i.severity==='media').length, 'Requieren atención', {icon:'alert'})}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Registro de infracciones</div><div class="card-sub">Strikes y faltas</div></div></div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Severidad</th><th>Descripción</th><th>Registrada por</th></tr></thead>
            <tbody>
              ${mine.length ? mine.map(i => `
                <tr>
                  <td>${escapeHTML(fmtDate(i.date))}</td>
                  <td>${escapeHTML(i.type)}</td>
                  <td>${statusBadge(i.severity)}</td>
                  <td>${escapeHTML(i.description||'—')}</td>
                  <td>${escapeHTML(i.createdBy||'—')}</td>
                </tr>`).join('') : emptyRow(5,'No tienes infracciones registradas.')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`;
}

// --------------------------------------------------
// MY BONUSES
// --------------------------------------------------
function renderMyBonuses() {
  const u = currentUser();
  setTopbar('Bonificaciones', 'Consulta si tienes bono semanal');
  const mine = [...DB.bonuses].filter(b => b.userId === u.id).sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  const thisWeek = mine.filter(b => b.week === weekLabel(new Date()));
  const weekTotal = thisWeek.reduce((s,b)=>s+Number(b.amount||0),0);
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Mis bonificaciones', 'Consulta tus bonos semanales y recompensas.')}
      <div class="stats-grid three">
        ${statCard('Bono esta semana', fmtMoney(weekTotal), thisWeek.length ? 'Tienes bonificación activa' : 'Sin bono esta semana', {icon:'star', accent: weekTotal>0, money:true})}
        ${statCard('Bonos recibidos', mine.length, 'Total histórico', {icon:'star'})}
        ${statCard('Total acumulado', fmtMoney(mine.reduce((s,b)=>s+Number(b.amount||0),0)), 'Suma de bonificaciones', {icon:'money', money:true})}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Historial de bonificaciones</div><div class="card-sub">Bonos concedidos</div></div></div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Fecha</th><th>Semana</th><th>Importe</th><th>Motivo</th><th>Concedido por</th></tr></thead>
            <tbody>
              ${mine.length ? mine.map(b => `
                <tr>
                  <td>${escapeHTML(fmtDate(b.date))}</td>
                  <td>${escapeHTML(b.week||'—')}</td>
                  <td><strong>${fmtMoney(b.amount)}</strong></td>
                  <td>${escapeHTML(b.reason||'—')}</td>
                  <td>${escapeHTML(b.createdBy||'—')}</td>
                </tr>`).join('') : emptyRow(5,'No tienes bonificaciones registradas.')}
            </tbody>
          </table></div>
        </div>
      </div>
    </div>`;
}


// --------------------------------------------------
// ANNOUNCEMENTS (read)
// --------------------------------------------------
function renderAnnouncements() {
  const u = currentUser();
  setTopbar('Comunicados', 'Lee circulares y anuncios de la empresa');
  const list = [...DB.announcements].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Comunicados internos', 'Circulares y anuncios oficiales de Dowtown Cab Co.')}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Tablón de comunicados</div><div class="card-sub">${list.length} comunicado(s)</div></div></div>
        <div class="item-list">
          ${list.length ? list.map(a => `
            <div class="list-item" style="display:block;">
              <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:8px;">
                <div class="list-item-title" style="font-size:16px;">${escapeHTML(a.title)}</div>
                <span class="badge badge-gray">${escapeHTML(a.audience === 'todos' ? 'General' : a.audience)}</span>
              </div>
              <div class="list-item-meta">${escapeHTML(fmtDateTime(a.date))} · ${escapeHTML(a.author || 'Dirección')}</div>
              <div class="list-item-body">${escapeHTML(a.body).replace(/\n/g,'<br>')}</div>
            </div>`).join('') : `<div class="list-empty">No hay comunicados publicados.</div>`}
        </div>
      </div>
    </div>`;
}

// --------------------------------------------------
// NOTIFICATIONS
// --------------------------------------------------
function renderNotifications() {
  const u = currentUser();
  setTopbar('Notificaciones', 'Recibe avisos de la empresa');
  const list = [...DB.notifications].filter(n => n.userId === u.id).sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  const unread = list.filter(n => !n.read).length;
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Notificaciones', 'Avisos y actualizaciones importantes.', `
        ${unread ? '<button class="btn btn-outline btn-sm" id="btn-mark-read">Marcar todas como leídas</button>' : ''}
      `)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Bandeja</div><div class="card-sub">${unread} sin leer · ${list.length} total</div></div></div>
        <div class="item-list">
          ${list.length ? list.map(n => `
            <div class="list-item notif-item ${n.read ? '' : 'unread'}">
              <span class="notif-dot" aria-hidden="true"></span>
              <div style="min-width:0; flex:1;">
                <div class="list-item-title">${escapeHTML(n.text)}</div>
                <div class="list-item-meta">${escapeHTML(fmtDateTime(n.date))}</div>
              </div>
              ${!n.read ? `<button class="btn btn-outline btn-sm" data-read-notif="${n.id}">Leída</button>` : '<span class="badge badge-gray">Leída</span>'}
            </div>`).join('') : `<div class="list-empty">No tienes notificaciones.</div>`}
        </div>
      </div>
    </div>`;

  $$('#content [data-read-notif]').forEach(btn => btn.addEventListener('click', () => {
    const n = DB.notifications.find(x => x.id === btn.dataset.readNotif);
    if (n) { n.read = true; saveDB(); renderNotifications(); renderSidebar(); }
  }));
  const mark = $('#btn-mark-read');
  if (mark) mark.addEventListener('click', () => {
    DB.notifications.forEach(n => { if (n.userId === u.id) n.read = true; });
    saveDB(); renderNotifications(); renderSidebar();
  });
}


// --------------------------------------------------
// HR: EMPLOYEES
// --------------------------------------------------
function renderHREmployees() {
  const u = currentUser();
  if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Empleados', 'Directorio completo y gestión de fichas laborales');

  const q = ($('#hr-emp-q')?.value || '').toLowerCase();
  const sort = $('#hr-emp-sort')?.value || 'rango';
  const statusFilter = $('#hr-emp-status')?.value || 'todos';

  const sanctionsOf = (id) => DB.infractions.filter(i => i.userId === id).length;
  const pendingOf = (id) => DB.absences.filter(a => a.userId === id && a.status === 'pendiente').length;

  let list = DB.users.filter(emp => {
    const matchesQuery = !q || [emp.name, emp.username, emp.dni, emp.discord, emp.rank, emp.role, emp.email]
      .join(' ').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'todos' || emp.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  if (sort === 'nombre') list.sort((a,b) => a.name.localeCompare(b.name, 'es'));
  else if (sort === 'usuario') list.sort((a,b) => a.username.localeCompare(b.username, 'es'));
  else if (sort === 'estado') list.sort((a,b) => a.status.localeCompare(b.status, 'es') || a.name.localeCompare(b.name, 'es'));
  else if (sort === 'incorporacion') list.sort((a,b) => (b.joined || '').localeCompare(a.joined || ''));
  else if (sort === 'sanciones') list.sort((a,b) => sanctionsOf(b.id) - sanctionsOf(a.id) || compareByRank(a,b));
  else list.sort(compareByRank);

  const totalActive = DB.users.filter(x => x.status === 'activo').length;
  const withSanctions = DB.users.filter(x => sanctionsOf(x.id) > 0).length;

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Directorio de empleados', 'Todas las fichas laborales, ordenadas y accesibles para RRHH.', `<button class="btn btn-primary btn-sm" id="hr-new-emp">+ Nuevo empleado</button>`)}

      <div class="stats-grid three">
        ${statCard('Empleados', DB.users.length, 'Fichas en la plataforma', {icon:'users'})}
        ${statCard('Activos', totalActive, 'Disponibles en plantilla', {icon:'shield'})}
        ${statCard('Con sanciones', withSanctions, 'Registro de infracciones', {icon:'alert', accent: withSanctions > 0})}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Plantilla completa</div>
            <div class="card-sub">${list.length} de ${DB.users.length} empleado(s) · Orden: ${escapeHTML(sort)}</div>
          </div>
          <div class="action-row">
            <input class="small-select" id="hr-emp-q" placeholder="Buscar por nombre, Discord, DNI..." value="${escapeHTML(q)}" style="min-width:240px;">
            <select class="small-select" id="hr-emp-status" aria-label="Filtrar por estado">
              <option value="todos" ${statusFilter==='todos'?'selected':''}>Todos los estados</option>
              <option value="activo" ${statusFilter==='activo'?'selected':''}>Activos</option>
              <option value="inactivo" ${statusFilter==='inactivo'?'selected':''}>Inactivos</option>
            </select>
            <select class="small-select" id="hr-emp-sort" aria-label="Ordenar empleados">
              <option value="rango" ${sort==='rango'?'selected':''}>Por rango</option>
              <option value="nombre" ${sort==='nombre'?'selected':''}>Por nombre</option>
              <option value="usuario" ${sort==='usuario'?'selected':''}>Por usuario</option>
              <option value="estado" ${sort==='estado'?'selected':''}>Por estado</option>
              <option value="incorporacion" ${sort==='incorporacion'?'selected':''}>Por incorporación</option>
              <option value="sanciones" ${sort==='sanciones'?'selected':''}>Por sanciones</option>
            </select>
          </div>
        </div>
        <div class="card-body">
          ${list.length ? `
            <div class="emp-grid">
              ${list.map(emp => {
                const infr = sanctionsOf(emp.id);
                const pend = pendingOf(emp.id);
                return `
                  <article class="emp-card">
                    <div class="emp-card-head">
                      <div class="avatar">${initials(emp.name)}</div>
                      <div class="emp-card-id">
                        <div class="emp-card-name">${escapeHTML(emp.name)}</div>
                        <div class="emp-card-rank">${escapeHTML(emp.rank || 'Sin rango')}</div>
                      </div>
                      ${statusBadge(emp.status)}
                    </div>
                    <div class="emp-card-badges">
                      ${roleBadge(emp.role)}
                      <span class="badge badge-gray">${escapeHTML(emp.dni || emp.id)}</span>
                    </div>
                    <div class="emp-card-info">
                      <div><span>Discord</span><strong>${escapeHTML(emp.discord || '—')}</strong></div>
                      <div><span>Teléfono</span><strong>${escapeHTML(emp.phone || 'No indicado')}</strong></div>
                      <div><span>Usuario</span><strong>${escapeHTML(emp.username)}</strong></div>
                      <div><span>Incorporación</span><strong>${escapeHTML(fmtDate(emp.joined))}</strong></div>
                    </div>
                    <div class="emp-card-metrics">
                      <span class="${infr ? 'kpi-bad' : 'kpi-good'}">${infr} sanción(es)</span>
                      <span class="${pend ? 'kpi-good' : 'muted'}">${pend} ausencia(s) pendiente(s)</span>
                    </div>
                    <div class="emp-card-actions">
                      <button class="btn btn-outline btn-sm" data-edit-emp="${emp.id}">Editar ficha</button>
                      ${emp.id !== u.id ? `<button class="btn btn-outline btn-sm" data-toggle-emp="${emp.id}">${emp.status==='activo'?'Desactivar':'Activar'}</button>` : ''}
                    </div>
                  </article>`;
              }).join('')}
            </div>` : `<div class="list-empty">No hay empleados que coincidan con los filtros.</div>`}
        </div>
      </div>

      <div class="section-note">Las notas internas privadas se gestionan desde el apartado <strong>Observaciones</strong> y nunca se muestran en el perfil del empleado.</div>
    </div>`;

  $('#hr-new-emp').addEventListener('click', () => openEmployeeModal());
  $$('#content [data-edit-emp]').forEach(b => b.addEventListener('click', () => openEmployeeModal(b.dataset.editEmp)));
  $$('#content [data-toggle-emp]').forEach(b => b.addEventListener('click', () => {
    const emp = DB.users.find(x => x.id === b.dataset.toggleEmp);
    if (!emp) return;
    emp.status = emp.status === 'activo' ? 'inactivo' : 'activo';
    logAudit('Estado de empleado', `${emp.name} marcado como ${emp.status}.`);
    saveDB(); renderHREmployees(); toast('Estado actualizado.', 'success');
  }));
  $('#hr-emp-q').addEventListener('input', debounce(() => renderHREmployees(), 250));
  $('#hr-emp-status').addEventListener('change', () => renderHREmployees());
  $('#hr-emp-sort').addEventListener('change', () => renderHREmployees());
}
function openEmployeeModal(id) {
  const u = currentUser();
  const emp = id ? DB.users.find(x=>x.id===id) : null;
  const isNew = !emp;
  openModal({
    title: isNew ? 'Nuevo empleado' : 'Editar empleado',
    sub: isNew ? 'Crea una ficha laboral nueva.' : 'Actualiza la ficha laboral.',
    wide: true,
    body: `
      <div class="form-grid">
        <div class="field"><label>Nombre completo</label><input id="em-name" value="${escapeHTML(emp?.name||'')}"></div>
        <div class="field"><label>Usuario</label><input id="em-user" value="${escapeHTML(emp?.username||'')}"></div>
        <div class="field"><label>Contraseña ${isNew?'':'(dejar en blanco para no cambiar)'}</label><input id="em-pass" type="password" value="${isNew ? 'dtc123' : ''}" placeholder="${isNew?'':'Sin cambios'}"></div>
        <div class="field"><label>DNI / Identificador</label><input id="em-dni" value="${escapeHTML(emp?.dni||'')}"></div>
        <div class="field"><label>Discord (obligatorio)</label><input id="em-discord" value="${escapeHTML(emp?.discord||'')}" placeholder="@usuario"></div>
        <div class="field"><label>Teléfono (opcional, 6 dígitos)</label><input id="em-phone" value="${escapeHTML(emp?.phone||'')}" inputmode="numeric" maxlength="6" placeholder="123456"></div>
        <div class="field"><label>Correo</label><input id="em-email" value="${escapeHTML(emp?.email||'')}"></div>
        <div class="field"><label>Rango</label><input id="em-rank" value="${escapeHTML(emp?.rank||'Conductor Junior')}"></div>
        <div class="field"><label>Rol del sistema</label>
          <select id="em-role">
            <option value="empleado" ${emp?.role==='empleado'?'selected':''}>Empleado</option>
            <option value="rrhh" ${emp?.role==='rrhh'?'selected':''}>RRHH</option>
            <option value="admin" ${emp?.role==='admin'?'selected':''}>Admin</option>
          </select>
        </div>
        <div class="field"><label>Estado</label>
          <select id="em-status">
            <option value="activo" ${emp?.status!=='inactivo'?'selected':''}>Activo</option>
            <option value="inactivo" ${emp?.status==='inactivo'?'selected':''}>Inactivo</option>
          </select>
        </div>
        <div class="field"><label>Fecha de incorporación</label><input id="em-joined" type="date" value="${escapeHTML(emp?.joined||todayISO())}"></div>
        <div class="field full"><label>Nota interna (solo RRHH/Admin, no visible para el empleado)</label><textarea id="em-bio">${escapeHTML(emp?.bio||'')}</textarea></div>
      </div>
      ${!isAdmin(u) ? '<div class="section-note mt-16">Como RRHH puedes gestionar fichas, pero los cambios de rol sensibles deben coordinarse con Administración.</div>' : ''}
    `,
    footer: `<button class="btn btn-outline btn-sm" id="em-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="em-save">${isNew?'Crear empleado':'Guardar cambios'}</button>`
  });
  $('#em-cancel').onclick = closeModal;
  $('#em-save').onclick = async () => {
    const name = $('#em-name').value.trim();
    const username = $('#em-user').value.trim().toLowerCase();
    const password = $('#em-pass').value;
    const dni = $('#em-dni').value.trim();
    const discordRaw = $('#em-discord').value.trim();
    const phone = $('#em-phone').value.trim();
    const email = $('#em-email').value.trim();
    const rank = $('#em-rank').value.trim();
    const role = $('#em-role').value;
    const status = $('#em-status').value;
    const joined = $('#em-joined').value || todayISO();
    const bio = $('#em-bio').value.trim();
    if (!name || !username) { toast('Nombre y usuario son obligatorios.', 'error'); return; }
    if (!validDiscord(discordRaw)) { toast('El Discord del empleado es obligatorio (ej. @usuario).', 'error'); return; }
    if (!validPhone(phone)) { toast('El teléfono debe tener 6 dígitos o dejarse vacío.', 'error'); return; }
    if (isNew && !password) { toast('La contraseña es obligatoria para nuevos empleados.', 'error'); return; }
    const dup = DB.users.find(x => x.username.toLowerCase() === username && x.id !== (emp?.id));
    if (dup) { toast('Ese nombre de usuario ya existe.', 'error'); return; }
    let storedPassword = emp?.password || '';
    if (password) {
      try { storedPassword = await hashPassword(password); }
      catch (err) { toast(err.message, 'error'); return; }
    }
    const discord = normalizeDiscord(discordRaw);
    if (isNew) {
      const newUser = { id: uid('u'), username, password: storedPassword, name, dni, discord, phone, email, role, rank, photo:'', status, joined, bio };
      DB.users.push(newUser);
      notify(newUser.id, 'Tu cuenta en Dowtown Cab Co. ha sido creada. Bienvenido/a.', 'info');
      logAudit('Empleado creado', `Se creó la ficha de ${name} (${username}).`);
    } else {
      Object.assign(emp, { name, username, dni, discord, phone, email, role, rank, status, joined, bio, password: storedPassword });
      logAudit('Empleado actualizado', `Se actualizó la ficha de ${name}.`);
    }
    saveDB(); closeModal(); toast(isNew ? 'Empleado creado.' : 'Empleado actualizado.', 'success'); renderHREmployees();
  };
}

// --------------------------------------------------
// HR: HIRING
// --------------------------------------------------
function renderHRHiring() {
  const u = currentUser();
  if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Contrataciones', 'Registrar nuevas incorporaciones');
  const recent = [...DB.users].sort((a,b)=> (b.joined||'').localeCompare(a.joined||'')).slice(0,8);
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Contrataciones', 'Registra nuevas incorporaciones a la empresa.', `<button class="btn btn-primary btn-sm" id="hr-hire-btn">+ Registrar incorporación</button>`)}
      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Nueva incorporación</div><div class="card-sub">Alta rápida de personal</div></div></div>
          <div class="card-body">
            <p style="font-size:14px; color:#5E5D58; line-height:1.8; margin-bottom:18px;">Registra un nuevo miembro del equipo creando su ficha laboral, usuario de acceso y rango inicial. El empleado podrá entrar al portal con sus credenciales.</p>
            <button class="btn btn-primary btn-sm" id="hr-hire-btn-2">Crear ficha de empleado</button>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Últimas incorporaciones</div><div class="card-sub">Ingresos recientes</div></div></div>
          <div class="item-list">
            ${recent.map(emp => `
              <div class="list-item">
                <div>
                  <div class="list-item-title">${escapeHTML(emp.name)}</div>
                  <div class="list-item-meta">${escapeHTML(emp.rank||'Sin rango')} · ${escapeHTML(fmtDate(emp.joined))}</div>
                </div>
                ${roleBadge(emp.role)}
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  $('#hr-hire-btn').addEventListener('click', () => openEmployeeModal());
  $('#hr-hire-btn-2').addEventListener('click', () => openEmployeeModal());
}


// --------------------------------------------------
// HR: RANKS
// --------------------------------------------------
function renderHRRanks() {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Rangos', 'Gestionar ascensos y descensos');
  const history = [...DB.rankHistory].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Gestión de rangos', 'Gestiona ascensos y descensos del personal.', `<button class="btn btn-primary btn-sm" id="rk-new">+ Registrar cambio</button>`)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Historial de rangos</div><div class="card-sub">${history.length} movimiento(s)</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Fecha</th><th>Empleado</th><th>Anterior</th><th>Nuevo</th><th>Motivo</th><th>Por</th></tr></thead>
          <tbody>
            ${history.length ? history.map(h => `
              <tr>
                <td>${escapeHTML(fmtDate(h.date))}</td>
                <td>${escapeHTML(userName(h.userId))}</td>
                <td>${escapeHTML(h.from||'—')}</td>
                <td><strong>${escapeHTML(h.to||'—')}</strong></td>
                <td>${escapeHTML(h.reason||'—')}</td>
                <td>${escapeHTML(h.by||'—')}</td>
              </tr>`).join('') : emptyRow(6,'No hay cambios de rango registrados.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  $('#rk-new').addEventListener('click', () => {
    const opts = DB.users.slice().sort(compareByRank).map(x=>`<option value="${x.id}">${escapeHTML(x.name)} (${escapeHTML(x.rank||'Sin rango')})</option>`).join('');
    openModal({
      title: 'Registrar cambio de rango',
      sub: 'Asciende o desciende a un empleado.',
      body: `
        <div class="form-grid">
          <div class="field full"><label>Empleado</label><select id="rk-user">${opts}</select></div>
          <div class="field"><label>Rango anterior</label><input id="rk-from" placeholder="Se rellena automáticamente"></div>
          <div class="field"><label>Nuevo rango</label><input id="rk-to" placeholder="Ej: Conductor Senior"></div>
          <div class="field full"><label>Motivo</label><textarea id="rk-reason" placeholder="Motivo del cambio"></textarea></div>
          <div class="field"><label>Fecha</label><input id="rk-date" type="date" value="${todayISO()}"></div>
        </div>`,
      footer: `<button class="btn btn-outline btn-sm" id="rk-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="rk-save">Guardar cambio</button>`
    });
    const sync = () => { const emp = DB.users.find(x=>x.id===$('#rk-user').value); $('#rk-from').value = emp?.rank || ''; };
    $('#rk-user').addEventListener('change', sync); sync();
    $('#rk-cancel').onclick = closeModal;
    $('#rk-save').onclick = () => {
      const userId = $('#rk-user').value;
      const from = $('#rk-from').value.trim();
      const to = $('#rk-to').value.trim();
      const reason = $('#rk-reason').value.trim();
      const date = $('#rk-date').value || todayISO();
      if (!to) { toast('Indica el nuevo rango.', 'error'); return; }
      const emp = DB.users.find(x=>x.id===userId);
      DB.rankHistory.unshift({ id: uid('rk'), userId, from, to, reason, date, by: u.name });
      if (emp) { emp.rank = to; notify(emp.id, `Tu rango ha sido actualizado a: ${to}.`, 'info'); }
      logAudit('Cambio de rango', `${emp?.name||'Empleado'}: ${from||'—'} → ${to}.`);
      saveDB(); closeModal(); toast('Cambio de rango registrado.', 'success'); renderHRRanks();
    };
  });
}

// --------------------------------------------------
// HR: INFRACTIONS
// --------------------------------------------------
function renderHRInfractions() {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Infracciones', 'Registrar strikes y faltas');
  const list = [...DB.infractions].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Infracciones', 'Registra strikes y faltas al personal.', `<button class="btn btn-primary btn-sm" id="inf-new">+ Registrar infracción</button>`)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Registro de infracciones</div><div class="card-sub">${list.length} registro(s)</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Fecha</th><th>Empleado</th><th>Tipo</th><th>Severidad</th><th>Descripción</th><th>Por</th><th></th></tr></thead>
          <tbody>
            ${list.length ? list.map(i => `
              <tr>
                <td>${escapeHTML(fmtDate(i.date))}</td>
                <td>${escapeHTML(userName(i.userId))}</td>
                <td>${escapeHTML(i.type)}</td>
                <td>${statusBadge(i.severity)}</td>
                <td>${escapeHTML(i.description||'—')}</td>
                <td>${escapeHTML(i.createdBy||'—')}</td>
                <td><button class="btn btn-outline btn-sm btn-icon" data-del-inf="${i.id}" title="Eliminar">✕</button></td>
              </tr>`).join('') : emptyRow(7,'No hay infracciones registradas.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  $('#inf-new').addEventListener('click', () => openInfractionModal());
  $$('#content [data-del-inf]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('¿Eliminar esta infracción?')) return;
    DB.infractions = DB.infractions.filter(x=>x.id!==b.dataset.delInf);
    logAudit('Infracción eliminada', 'Se eliminó una infracción.'); saveDB(); renderHRInfractions(); toast('Infracción eliminada.', 'success');
  }));
}

function openInfractionModal() {
  const u = currentUser();
  const opts = DB.users.slice().sort(compareByRank).map(x=>`<option value="${x.id}">${escapeHTML(x.name)}</option>`).join('');
  openModal({
    title: 'Registrar infracción',
    sub: 'Añade un strike o falta a un empleado.',
    body: `
      <div class="form-grid">
        <div class="field"><label>Empleado</label><select id="inf-user">${opts}</select></div>
        <div class="field"><label>Fecha</label><input id="inf-date" type="date" value="${todayISO()}"></div>
        <div class="field"><label>Tipo</label>
          <select id="inf-type"><option>Strike</option><option>Retraso</option><option>Falta de conducta</option><option>Incumplimiento de protocolo</option><option>Otro</option></select>
        </div>
        <div class="field"><label>Severidad</label>
          <select id="inf-sev"><option value="leve">Leve</option><option value="media">Media</option><option value="grave">Grave</option></select>
        </div>
        <div class="field full"><label>Descripción</label><textarea id="inf-desc" placeholder="Describe la infracción"></textarea></div>
      </div>`,
    footer: `<button class="btn btn-outline btn-sm" id="inf-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="inf-save">Registrar</button>`
  });
  $('#inf-cancel').onclick = closeModal;
  $('#inf-save').onclick = () => {
    const userId = $('#inf-user').value;
    const date = $('#inf-date').value || todayISO();
    const type = $('#inf-type').value;
    const severity = $('#inf-sev').value;
    const description = $('#inf-desc').value.trim();
    if (!description) { toast('Añade una descripción.', 'error'); return; }
    DB.infractions.unshift({ id: uid('inf'), userId, type, severity, description, date, createdBy: u.name });
    notify(userId, `Se ha registrado una infracción en tu ficha (${type}, ${severity}).`, 'alert');
    logAudit('Infracción registrada', `Infracción ${type} (${severity}) para ${userName(userId)}.`);
    saveDB(); closeModal(); toast('Infracción registrada.', 'success'); renderHRInfractions();
  };
}

// --------------------------------------------------
// HR: OBSERVATIONS
// --------------------------------------------------
function renderHRObservations() {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Observaciones', 'Añadir notas internas privadas');
  const list = [...DB.observations].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Observaciones internas', 'Notas privadas sobre empleados (solo RRHH/Admin).', `<button class="btn btn-primary btn-sm" id="obs-new">+ Nueva observación</button>`)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Notas privadas</div><div class="card-sub">${list.length} observación(es)</div></div></div>
        <div class="item-list">
          ${list.length ? list.map(o => `
            <div class="list-item">
              <div style="min-width:0; flex:1;">
                <div class="list-item-title">${escapeHTML(userName(o.userId))}</div>
                <div class="list-item-meta">${escapeHTML(fmtDate(o.date))} · Por ${escapeHTML(o.by||'—')}</div>
                <div class="list-item-body">${escapeHTML(o.text)}</div>
              </div>
              <button class="btn btn-outline btn-sm btn-icon" data-del-obs="${o.id}" title="Eliminar">✕</button>
            </div>`).join('') : `<div class="list-empty">No hay observaciones registradas.</div>`}
        </div>
      </div>
    </div>`;
  $('#obs-new').addEventListener('click', () => {
    const opts = DB.users.slice().sort(compareByRank).map(x=>`<option value="${x.id}">${escapeHTML(x.name)}</option>`).join('');
    openModal({
      title: 'Nueva observación',
      sub: 'Nota interna privada.',
      body: `
        <div class="form-grid">
          <div class="field"><label>Empleado</label><select id="obs-user">${opts}</select></div>
          <div class="field"><label>Fecha</label><input id="obs-date" type="date" value="${todayISO()}"></div>
          <div class="field full"><label>Observación</label><textarea id="obs-text" placeholder="Escribe la nota interna..."></textarea></div>
        </div>`,
      footer: `<button class="btn btn-outline btn-sm" id="obs-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="obs-save">Guardar</button>`
    });
    $('#obs-cancel').onclick = closeModal;
    $('#obs-save').onclick = () => {
      const userId = $('#obs-user').value;
      const date = $('#obs-date').value || todayISO();
      const text = $('#obs-text').value.trim();
      if (!text) { toast('Escribe una observación.', 'error'); return; }
      DB.observations.unshift({ id: uid('obs'), userId, text, date, by: u.name, private: true });
      logAudit('Observación añadida', `Observación interna sobre ${userName(userId)}.`);
      saveDB(); closeModal(); toast('Observación guardada.', 'success'); renderHRObservations();
    };
  });
  $$('#content [data-del-obs]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('¿Eliminar esta observación?')) return;
    DB.observations = DB.observations.filter(x=>x.id!==b.dataset.delObs);
    saveDB(); renderHRObservations(); toast('Observación eliminada.', 'success');
  }));
}

// --------------------------------------------------
// HR: ABSENCES APPROVAL
// --------------------------------------------------
function renderHRAbsences() {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Ausencias', 'Aprobar o denegar solicitudes');
  const list = [...DB.absences].sort((a,b)=> (b.createdAt||'').localeCompare(a.createdAt||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Solicitudes de ausencia', 'Revisa y gestiona las solicitudes del personal.', `<button class="btn btn-primary btn-sm" id="btn-new-absence">+ Nueva solicitud</button>`)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Solicitudes</div><div class="card-sub">${list.filter(a=>a.status==='pendiente').length} pendiente(s)</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Empleado</th><th>Tipo</th><th>Desde</th><th>Hasta</th><th>Motivo</th><th>Estado</th><th>Acción</th></tr></thead>
          <tbody>
            ${list.length ? list.map(a => `
              <tr>
                <td>${escapeHTML(userName(a.userId))}</td>
                <td>${escapeHTML(a.type)}</td>
                <td>${escapeHTML(fmtDate(a.from))}</td>
                <td>${escapeHTML(fmtDate(a.to))}</td>
                <td>${escapeHTML(a.reason||'—')}</td>
                <td>${statusBadge(a.status)}</td>
                <td>
                  ${a.status === 'pendiente' ? `
                    <div class="action-row">
                      <button class="btn btn-success btn-sm" data-abs-ok="${a.id}">Aprobar</button>
                      <button class="btn btn-danger btn-sm" data-abs-no="${a.id}">Denegar</button>
                    </div>` : `<span class="muted" style="font-size:12px;">${escapeHTML(a.resolvedBy||'')}</span>`}
                </td>
              </tr>`).join('') : emptyRow(7,'No hay solicitudes de ausencia.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  $('#btn-new-absence').addEventListener('click', () => openNewAbsenceModal(renderHRAbsences));
  $$('#content [data-abs-ok]').forEach(b => b.addEventListener('click', () => resolveAbsence(b.dataset.absOk, 'aprobada')));
  $$('#content [data-abs-no]').forEach(b => b.addEventListener('click', () => resolveAbsence(b.dataset.absNo, 'denegada')));
}
function resolveAbsence(id, status) {
  const u = currentUser();
  const a = DB.absences.find(x=>x.id===id); if (!a) return;
  a.status = status; a.resolvedBy = u.name; a.resolvedAt = nowISO();
  notify(a.userId, `Tu solicitud de ausencia (${a.type}, ${fmtDate(a.from)}) ha sido ${status}.`, status==='aprobada'?'info':'alert');
  logAudit('Ausencia ' + status, `${u.name} marcó como ${status} la ausencia de ${userName(a.userId)}.`);
  saveDB(); toast('Solicitud ' + status + '.', 'success'); renderHRAbsences(); renderSidebar();
}

// --------------------------------------------------
// HR: BONUSES
// --------------------------------------------------
function renderHRBonuses() {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Bonificaciones', 'Conceder bonos semanales');
  const list = [...DB.bonuses].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Bonificaciones', 'Concede bonos semanales al personal.', `<button class="btn btn-primary btn-sm" id="bon-new">+ Conceder bono</button>`)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Bonos concedidos</div><div class="card-sub">${list.length} registro(s)</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Fecha</th><th>Empleado</th><th>Semana</th><th>Importe</th><th>Motivo</th><th>Por</th></tr></thead>
          <tbody>
            ${list.length ? list.map(b => `
              <tr>
                <td>${escapeHTML(fmtDate(b.date))}</td>
                <td>${escapeHTML(userName(b.userId))}</td>
                <td>${escapeHTML(b.week||'—')}</td>
                <td><strong>${fmtMoney(b.amount)}</strong></td>
                <td>${escapeHTML(b.reason||'—')}</td>
                <td>${escapeHTML(b.createdBy||'—')}</td>
              </tr>`).join('') : emptyRow(6,'No hay bonificaciones registradas.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  $('#bon-new').addEventListener('click', () => {
    const opts = DB.users.slice().sort(compareByRank).map(x=>`<option value="${x.id}">${escapeHTML(x.name)}</option>`).join('');
    openModal({
      title: 'Conceder bonificación',
      sub: 'Asigna un bono semanal a un empleado.',
      body: `
        <div class="form-grid">
          <div class="field"><label>Empleado</label><select id="bon-user">${opts}</select></div>
          <div class="field"><label>Importe ($)</label><input id="bon-amount" type="number" min="0" step="0.01" value="100"></div>
          <div class="field"><label>Semana</label><input id="bon-week" value="${weekLabel(new Date())}"></div>
          <div class="field"><label>Fecha</label><input id="bon-date" type="date" value="${todayISO()}"></div>
          <div class="field full"><label>Motivo</label><textarea id="bon-reason" placeholder="Motivo del bono"></textarea></div>
        </div>`,
      footer:`<button class="btn btn-outline btn-sm" id="bon-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="bon-save">Conceder bono</button>`
    });
    $('#bon-cancel').onclick = closeModal;
    $('#bon-save').onclick = () => {
      const userId = $('#bon-user').value;
      const amount = parseFloat($('#bon-amount').value||'0');
      const week = $('#bon-week').value.trim() || weekLabel(new Date());
      const date = $('#bon-date').value || todayISO();
      const reason = $('#bon-reason').value.trim();
      if (!(amount > 0)) { toast('Indica un importe válido.', 'error'); return; }
      DB.bonuses.unshift({ id: uid('bon'), userId, amount, reason, week, date, createdBy: u.name });
      notify(userId, `Has recibido una bonificación de ${fmtMoney(amount)} (${week}).`, 'info');
      logAudit('Bonificación concedida', `Bono de ${fmtMoney(amount)} para ${userName(userId)}.`);
      saveDB(); closeModal(); toast('Bonificación concedida.', 'success'); renderHRBonuses();
    };
  });
}

// --------------------------------------------------
// HR: ACTIVITIES (all staff)
// --------------------------------------------------
function renderHRActivities() {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Actividad de plantilla', 'Consultar actividad de toda la plantilla');
  const q = ($('#hr-act-q')?.value || '').toLowerCase();
  const list = [...DB.activities].sort((a,b)=> (b.date||'').localeCompare(a.date||''))
    .filter(a => !q || [userName(a.userId), a.type, a.origin, a.destination, a.date, a.notes].join(' ').toLowerCase().includes(q));
  const total = list.reduce((s,a)=>s+Number(a.amount||0),0);
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Actividad de la plantilla', 'Consulta todos los servicios registrados por el equipo.')}
      <div class="stats-grid three">
        ${statCard('Registros', list.length, 'Servicios mostrados', {icon:'clipboard'})}
        ${statCard('Importe total', fmtMoney(total), 'Suma de los registros mostrados', {icon:'money', money:true})}
        ${statCard('Empleados activos', DB.users.filter(x=>x.status==='activo').length, 'En plantilla', {icon:'users'})}
      </div>
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Todos los servicios</div><div class="card-sub">Vista global</div></div>
          <input class="small-select" id="hr-act-q" placeholder="Buscar..." value="${escapeHTML(q)}" style="min-width:220px;">
        </div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Fecha</th><th>Empleado</th><th>Tipo</th><th>Origen</th><th>Destino</th><th>Importe</th></tr></thead>
          <tbody>
            ${list.length ? list.map(a => `
              <tr>
                <td>${escapeHTML(fmtDate(a.date))}</td>
                <td>${escapeHTML(userName(a.userId))}</td>
                <td>${escapeHTML(a.type)}</td>
                <td>${escapeHTML(a.origin||'—')}</td>
                <td>${escapeHTML(a.destination||'—')}</td>
                <td>${fmtMoney(a.amount)}</td>
              </tr>`).join('') : emptyRow(6,'No hay actividades registradas.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  const s = $('#hr-act-q'); s.addEventListener('input', debounce(()=>renderHRActivities(), 250));
}

// --------------------------------------------------
// HR: ANNOUNCEMENTS (publish)
// --------------------------------------------------
function renderHRAnnouncements() {
  renderAnnouncementsAdmin('Publicar comunicados', 'Publica circulares y anuncios para la plantilla.', false);
}
function renderAnnouncementsAdmin(title, sub, adminMode) {
  const u = currentUser(); if (!isRRHH(u)) return goTo('dashboard');
  setTopbar('Comunicados', sub);
  const list = [...DB.announcements].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader(title, sub, `<button class="btn btn-primary btn-sm" id="ann-new">+ Nuevo comunicado</button>`)}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Comunicados publicados</div><div class="card-sub">${list.length} comunicado(s)</div></div></div>
        <div class="item-list">
          ${list.length ? list.map(a => `
            <div class="list-item">
              <div style="min-width:0; flex:1;">
                <div class="list-item-title">${escapeHTML(a.title)}</div>
                <div class="list-item-meta">${escapeHTML(fmtDateTime(a.date))} · ${escapeHTML(a.author||'—')} · ${escapeHTML(a.audience||'todos')}</div>
                <div class="list-item-body">${escapeHTML(a.body).slice(0,180)}${a.body.length>180?'…':''}</div>
              </div>
              <div class="action-row">
                <button class="btn btn-outline btn-sm" data-del-ann="${a.id}">Eliminar</button>
              </div>
            </div>`).join('') : `<div class="list-empty">No hay comunicados publicados.</div>`}
        </div>
      </div>
    </div>`;
  $('#ann-new').addEventListener('click', () => openAnnouncementModal());
  $$('#content [data-del-ann]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('¿Eliminar este comunicado?')) return;
    DB.announcements = DB.announcements.filter(x=>x.id!==b.dataset.delAnn);
    logAudit('Comunicado eliminado', 'Se eliminó un comunicado.'); saveDB(); toast('Comunicado eliminado.', 'success');
    adminMode ? renderAdminAnnouncements() : renderHRAnnouncements();
  }));
}
function openAnnouncementModal() {
  const u = currentUser();
  openModal({
    title: 'Nuevo comunicado',
    sub: 'Publica un anuncio para la plantilla.',
    wide: true,
    body: `
      <div class="form-grid">
        <div class="field full"><label>Título</label><input id="ann-title" placeholder="Título del comunicado"></div>
        <div class="field"><label>Audiencia</label>
          <select id="ann-audience"><option value="todos">Todos</option><option value="empleados">Empleados</option><option value="rrhh">RRHH</option><option value="admin">Administración</option></select>
        </div>
        <div class="field"><label>Fecha</label><input id="ann-date" type="datetime-local" value="${new Date().toISOString().slice(0,16)}"></div>
        <div class="field full"><label>Mensaje</label><textarea id="ann-body" style="min-height:160px;" placeholder="Escribe el comunicado..."></textarea></div>
      </div>`,
    footer: `<button class="btn btn-outline btn-sm" id="ann-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="ann-save">Publicar</button>`
  });
  $('#ann-cancel').onclick = closeModal;
  $('#ann-save').onclick = () => {
    const title = $('#ann-title').value.trim();
    const body = $('#ann-body').value.trim();
    const audience = $('#ann-audience').value;
    const dateVal = $('#ann-date').value;
    if (!title || !body) { toast('Título y mensaje son obligatorios.', 'error'); return; }
    const date = dateVal ? new Date(dateVal).toISOString() : nowISO();
    DB.announcements.unshift({ id: uid('ann'), title, body, date, author: u.name, audience });
    const targets = audience === 'todos' ? DB.users.filter(x=>x.status==='activo') : DB.users.filter(x=>x.status==='activo' && x.role===audience);
    targets.forEach(t => notify(t.id, `Nuevo comunicado: ${title}`, 'info'));
    logAudit('Comunicado publicado', `"${title}" (${audience}).`);
    saveDB(); closeModal(); toast('Comunicado publicado.', 'success');
    if (activePanel === 'admin-announcements') renderAdminAnnouncements(); else renderHRAnnouncements();
    renderSidebar();
  };
}


// --------------------------------------------------
// ADMIN: OVERVIEW
// --------------------------------------------------
function renderAdminOverview() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Resumen general', 'Visión global de la empresa');
  const active = DB.users.filter(x=>x.status==='activo').length;
  const monthActs = DB.activities.filter(a => (a.date||'').slice(0,7) === thisMonth());
  const monthIncome = DB.accounting.filter(m => m.type==='income' && (m.date||'').slice(0,7) === thisMonth()).reduce((s,m)=>s+Number(m.amount||0),0);
  const monthExpense = DB.accounting.filter(m => m.type==='expense' && (m.date||'').slice(0,7) === thisMonth()).reduce((s,m)=>s+Number(m.amount||0),0);
  const pendingAbs = DB.absences.filter(a=>a.status==='pendiente').length;
  const recentAudit = [...DB.audit].slice(0,6);

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Resumen general', 'Control general de la plataforma y la empresa.')}
      <div class="stats-grid">
        ${statCard('Empleados activos', active, `de ${DB.users.length} en total`, {icon:'users'})}
        ${statCard('Servicios del mes', monthActs.length, 'Registrados por la plantilla', {icon:'activity'})}
        ${statCard('Beneficio del mes', fmtMoney(monthIncome - monthExpense), 'Ingresos menos gastos', {icon:'money', money:true, accent:(monthIncome-monthExpense)>=0})}
        ${statCard('Ausencias pendientes', pendingAbs, 'Por revisar', {icon:'calendar', accent: pendingAbs>0})}
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Estado de la empresa</div><div class="card-sub">Indicadores rápidos</div></div></div>
          <div class="card-body">
            <div class="info-grid">
              <div class="info-item"><span class="info-label">CEO</span><div class="info-value">${escapeHTML(DB.settings.ceo || 'Frank Tower')}</div></div>
              <div class="info-item"><span class="info-label">Empresa</span><div class="info-value">${escapeHTML(DB.settings.companyName || 'Dowtown Cab Co.')}</div></div>
              <div class="info-item"><span class="info-label">Vehículos en flota</span><div class="info-value">${DB.fleet.length}</div></div>
              <div class="info-item"><span class="info-label">Operativos</span><div class="info-value">${DB.fleet.filter(v=>v.status==='operativo').length}</div></div>
              <div class="info-item"><span class="info-label">Ingresos del mes</span><div class="info-value">${fmtMoney(monthIncome)}</div></div>
              <div class="info-item"><span class="info-label">Gastos del mes</span><div class="info-value">${fmtMoney(monthExpense)}</div></div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Actividad reciente</div><div class="card-sub">Últimas acciones del sistema</div></div><button class="btn btn-outline btn-sm" data-goto="admin-audit">Ver auditoría</button></div>
          <div class="item-list">
            ${recentAudit.map(a => `
              <div class="list-item">
                <div style="min-width:0;">
                  <div class="list-item-title">${escapeHTML(a.action)}</div>
                  <div class="list-item-meta">${escapeHTML(a.user)} · ${escapeHTML(fmtDateTime(a.date))}</div>
                  <div class="list-item-body">${escapeHTML(a.detail||'')}</div>
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  bindGoto();
}

// --------------------------------------------------
// ADMIN: EMPLOYEES (full control, reuses HR modal)
// --------------------------------------------------
function renderAdminEmployees() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Gestión de empleados', 'Control completo de trabajadores');
  // reuse HR employees UI but with delete option
  const q = ($('#adm-emp-q')?.value || '').toLowerCase();
  const list = DB.users
    .filter(x => !q || [x.name,x.username,x.dni,x.rank,x.role,x.email].join(' ').toLowerCase().includes(q))
    .slice()
    .sort(compareByRank);
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Gestión de empleados', 'Control completo de trabajadores.', `<button class="btn btn-primary btn-sm" id="adm-new-emp">+ Nuevo empleado</button>`)}
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Trabajadores</div><div class="card-sub">${list.length} registro(s)</div></div>
          <input class="small-select" id="adm-emp-q" placeholder="Buscar..." value="${escapeHTML(q)}" style="min-width:220px;">
        </div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Empleado</th><th>Usuario</th><th>Rango</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${list.length ? list.map(emp => `
              <tr>
                <td><strong>${escapeHTML(emp.name)}</strong><div style="font-size:12px;color:#7A7974;">${escapeHTML(emp.dni||'')} · ${escapeHTML(emp.email||'')}</div></td>
                <td>${escapeHTML(emp.username)}</td>
                <td>${escapeHTML(emp.rank||'—')}</td>
                <td>${roleBadge(emp.role)}</td>
                <td>${statusBadge(emp.status)}</td>
                <td><div class="action-row">
                  <button class="btn btn-outline btn-sm" data-edit-emp="${emp.id}">Editar</button>
                  ${emp.id !== u.id ? `<button class="btn btn-danger btn-sm" data-del-emp="${emp.id}">Eliminar</button>` : ''}
                </div></td>
              </tr>`).join('') : emptyRow(6,'No hay empleados.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  $('#adm-new-emp').addEventListener('click', () => openEmployeeModal());
  $$('#content [data-edit-emp]').forEach(b => b.addEventListener('click', () => openEmployeeModal(b.dataset.editEmp)));
  $$('#content [data-del-emp]').forEach(b => b.addEventListener('click', () => {
    const emp = DB.users.find(x=>x.id===b.dataset.delEmp); if (!emp) return;
    if (!confirm(`¿Eliminar la ficha de ${emp.name}? Esta acción no se puede deshacer.`)) return;
    DB.users = DB.users.filter(x=>x.id!==emp.id);
    logAudit('Empleado eliminado', `Se eliminó la ficha de ${emp.name}.`);
    saveDB(); toast('Empleado eliminado.', 'success'); renderAdminEmployees();
  }));
  const s = $('#adm-emp-q'); s.addEventListener('input', debounce(()=>renderAdminEmployees(), 250));
}

// --------------------------------------------------
// ADMIN: ROLES & PERMISSIONS
// --------------------------------------------------
function renderAdminRoles() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Rangos y permisos', 'Crear rangos y configurar accesos');
  // We'll manage ranks as a simple list stored in settings.ranks
  DB.settings.ranks = DB.settings.ranks || ['CEO', 'Jefa de RRHH', 'Conductor Senior', 'Conductor', 'Conductor Junior'];
  const ranks = DB.settings.ranks;
  const perms = [
    { name: 'Empleado', desc: 'Acceso al portal personal: dashboard, perfil, actividades, historial, ausencias, rango, infracciones, bonificaciones, comunicados y notificaciones.', color: 'gray' },
    { name: 'Recursos Humanos', desc: 'Espacio personal (actividades y solicitud de ausencias propias) y gestión de empleados, contrataciones, rangos, infracciones, observaciones, ausencias, bonificaciones, actividad global y publicación de comunicados.', color: 'blue' },
    { name: 'Administrador', desc: 'Espacio personal (solicitud de ausencias propias) y control total: dashboard general, empleados, rangos y permisos, RRHH, contabilidad, analíticas web, flota, comunicados, auditoría y configuración.', color: 'dark' }
  ];
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Rangos y permisos', 'Configura los rangos de la empresa y revisa los niveles de acceso.')}
      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Rangos de la empresa</div><div class="card-sub">Lista de rangos disponibles</div></div></div>
          <div class="card-body">
            <div class="inline-form" style="margin-bottom:18px;">
              <div class="field"><label>Nuevo rango</label><input id="new-rank-name" placeholder="Ej: Supervisor"></div>
              <button class="btn btn-primary btn-sm" id="add-rank-btn">Añadir</button>
            </div>
            <div class="item-list" style="border:1px solid #EBEAE5;">
              ${ranks.map((r, idx) => `
                <div class="list-item">
                  <div class="list-item-title">${escapeHTML(r)}</div>
                  <button class="btn btn-outline btn-sm" data-del-rank="${idx}">Quitar</button>
                </div>`).join('')}
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Niveles de acceso</div><div class="card-sub">Permisos por rol del sistema</div></div></div>
          <div class="item-list">
            ${perms.map(p => `
              <div class="list-item" style="display:block;">
                <div style="margin-bottom:8px;"><span class="badge badge-${p.color}">${p.name}</span></div>
                <div class="list-item-body" style="margin-top:0;">${escapeHTML(p.desc)}</div>
              </div>`).join('')}
          </div>
        </div>
      </div>
      <div class="section-note">Los permisos del sistema se asignan por rol (Empleado, RRHH, Admin) desde la ficha de cada trabajador. Los rangos son etiquetas laborales internas y pueden personalizarse libremente.</div>
    </div>`;
  $('#add-rank-btn').addEventListener('click', () => {
    const v = $('#new-rank-name').value.trim();
    if (!v) return;
    if (!DB.settings.ranks.includes(v)) DB.settings.ranks.push(v);
    logAudit('Rango creado', `Se añadió el rango "${v}".`);
    saveDB(); renderAdminRoles(); toast('Rango añadido.', 'success');
  });
  $$('#content [data-del-rank]').forEach(b => b.addEventListener('click', () => {
    const i = Number(b.dataset.delRank);
    const name = DB.settings.ranks[i];
    DB.settings.ranks.splice(i,1);
    logAudit('Rango eliminado', `Se quitó el rango "${name}".`);
    saveDB(); renderAdminRoles();
  }));
}

// --------------------------------------------------
// ADMIN: HR SUPERVISION
// --------------------------------------------------
function renderAdminHR() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Recursos Humanos', 'Supervisión de toda la gestión laboral');
  const pending = DB.absences.filter(a=>a.status==='pendiente').length;
  const lastInfs = [...DB.infractions].sort((a,b)=> (b.date||'').localeCompare(a.date||'')).slice(0,5);
  const lastObs = [...DB.observations].sort((a,b)=> (b.date||'').localeCompare(a.date||'')).slice(0,5);
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Supervisión de RRHH', 'Visión global de la gestión laboral.')}
      <div class="stats-grid">
        ${statCard('Empleados', DB.users.length, 'Total en plantilla', {icon:'users'})}
        ${statCard('Ausencias pendientes', pending, 'Por resolver', {icon:'calendar', accent: pending>0})}
        ${statCard('Infracciones', DB.infractions.length, 'Registradas', {icon:'alert'})}
        ${statCard('Bonos concedidos', DB.bonuses.length, 'Total histórico', {icon:'star'})}
      </div>
      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Últimas infracciones</div><div class="card-sub">Registro reciente</div></div><button class="btn btn-outline btn-sm" data-goto="hr-infractions">Gestionar</button></div>
          <div class="item-list">
            ${lastInfs.length ? lastInfs.map(i => `
              <div class="list-item"><div><div class="list-item-title">${escapeHTML(userName(i.userId))} · ${escapeHTML(i.type)}</div><div class="list-item-meta">${escapeHTML(fmtDate(i.date))} · ${escapeHTML(i.severity)}</div></div>${statusBadge(i.severity)}</div>
            `).join('') : `<div class="list-empty">Sin infracciones.</div>`}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Observaciones recientes</div><div class="card-sub">Notas internas</div></div><button class="btn btn-outline btn-sm" data-goto="hr-observations">Ver</button></div>
          <div class="item-list">
            ${lastObs.length ? lastObs.map(o => `
              <div class="list-item"><div><div class="list-item-title">${escapeHTML(userName(o.userId))}</div><div class="list-item-meta">${escapeHTML(fmtDate(o.date))} · ${escapeHTML(o.by||'')}</div><div class="list-item-body">${escapeHTML(o.text).slice(0,100)}${o.text.length>100?'…':''}</div></div></div>
            `).join('') : `<div class="list-empty">Sin observaciones.</div>`}
          </div>
        </div>
      </div>
      <div class="section-note">Desde aquí puedes supervisar RRHH. Para gestionar en detalle, usa los apartados de Recursos Humanos del menú (visibles para cuentas RRHH) o accede con una cuenta RRHH.</div>
    </div>`;
  bindGoto();
}

// --------------------------------------------------
// ADMIN: FLEET
// --------------------------------------------------
function renderAdminFleet() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Gestión de flota', 'Administrar vehículos empresariales');
  const list = DB.fleet;
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Flota de vehículos', 'Administra los vehículos de la empresa.', `<button class="btn btn-primary btn-sm" id="fleet-new">+ Nuevo vehículo</button>`)}
      <div class="stats-grid three">
        ${statCard('Vehículos', list.length, 'En la flota', {icon:'car'})}
        ${statCard('Operativos', list.filter(v=>v.status==='operativo').length, 'Listos para servicio', {icon:'car'})}
        ${statCard('En taller / baja', list.filter(v=>v.status!=='operativo').length, 'Requieren atención', {icon:'alert'})}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Vehículos</div><div class="card-sub">Listado de flota</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Matrícula</th><th>Modelo</th><th>Estado</th><th>Uso</th><th>Notas</th><th>Acciones</th></tr></thead>
          <tbody>
            ${list.length ? list.map(v => `
              <tr>
                <td><strong>${escapeHTML(v.plate)}</strong></td>
                <td>${escapeHTML(v.model||'—')}</td>
                <td>${statusBadge(v.status)}</td>
                <td><span class="badge badge-yellow">Compartido</span></td>
                <td>${escapeHTML(v.notes||'—')}</td>
                <td><div class="action-row">
                  <button class="btn btn-outline btn-sm" data-edit-veh="${v.id}">Editar</button>
                  <button class="btn btn-danger btn-sm" data-del-veh="${v.id}">Eliminar</button>
                </div></td>
              </tr>`).join('') : emptyRow(6,'No hay vehículos registrados.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
  $('#fleet-new').addEventListener('click', () => openVehicleModal());
  $$('#content [data-edit-veh]').forEach(b => b.addEventListener('click', ()=> openVehicleModal(b.dataset.editVeh)));
  $$('#content [data-del-veh]').forEach(b => b.addEventListener('click', ()=>{
    if(!confirm('¿Eliminar este vehículo?')) return;
    DB.fleet = DB.fleet.filter(x=>x.id!==b.dataset.delVeh);
    logAudit('Vehículo eliminado', 'Se eliminó un vehículo de la flota.'); saveDB(); renderAdminFleet(); toast('Vehículo eliminado.', 'success');
  }));
}
function openVehicleModal(id) {
  const v = id ? DB.fleet.find(x=>x.id===id) : null;
  openModal({
    title: v ? 'Editar vehículo' : 'Nuevo vehículo',
    sub: 'Ficha del vehículo.',
    body: `
      <div class="form-grid">
        <div class="field"><label>Matrícula / ID</label><input id="veh-plate" value="${escapeHTML(v?.plate||'')}"></div>
        <div class="field"><label>Modelo</label><input id="veh-model" value="${escapeHTML(v?.model||'')}"></div>
        <div class="field"><label>Estado</label>
          <select id="veh-status">
            <option value="operativo" ${v?.status==='operativo'?'selected':''}>Operativo</option>
            <option value="taller" ${v?.status==='taller'?'selected':''}>En taller</option>
            <option value="baja" ${v?.status==='baja'?'selected':''}>Baja</option>
          </select>
        </div>
        <div class="field"><label>Uso</label><input value="Compartido · toda la flota" disabled></div>
        <div class="field full"><label>Notas</label><textarea id="veh-notes">${escapeHTML(v?.notes||'')}</textarea></div>
      </div>`,
    footer:`<button class="btn btn-outline btn-sm" id="veh-cancel">Cancelar</button><button class="btn btn-primary btn-sm" id="veh-save">Guardar</button>`
  });
  $('#veh-cancel').onclick = closeModal;
  $('#veh-save').onclick = () => {
    const plate = $('#veh-plate').value.trim();
    const model = $('#veh-model').value.trim();
    const status = $('#veh-status').value;
    const notes = $('#veh-notes').value.trim();
    if (!plate) { toast('La matrícula/ID es obligatoria.', 'error'); return; }
    if (v) { Object.assign(v, {plate, model, status, notes}); delete v.assignedTo; logAudit('Vehículo actualizado', `Vehículo ${plate} actualizado.`); }
    else { DB.fleet.unshift({id:uid('veh'), plate, model, status, notes}); logAudit('Vehículo añadido', `Vehículo ${plate} añadido a la flota.`); }
    saveDB(); closeModal(); toast('Vehículo guardado.', 'success'); renderAdminFleet();
  };
}

// --------------------------------------------------
// ADMIN: ANNOUNCEMENTS / AUDIT / SETTINGS
// --------------------------------------------------
function renderAdminAnnouncements() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  renderAnnouncementsAdmin('Gestión de comunicados', 'Supervisa y publica comunicados de la empresa.', true);
}

function renderAdminAudit() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Auditoría', 'Consulta las acciones realizadas en la plataforma');
  const list = [...DB.audit].slice(0, 200);
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Registro de auditoría', 'Historial de acciones realizadas en el sistema.')}
      <div class="card">
        <div class="card-header"><div><div class="card-title">Acciones</div><div class="card-sub">Últimas ${list.length} acciones</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead>
          <tbody>
            ${list.length ? list.map(a => `
              <tr>
                <td>${escapeHTML(fmtDateTime(a.date))}</td>
                <td>${escapeHTML(a.user)}</td>
                <td><strong>${escapeHTML(a.action)}</strong></td>
                <td>${escapeHTML(a.detail||'')}</td>
              </tr>`).join('') : emptyRow(4,'No hay acciones registradas.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;
}

function renderAdminSettings() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Configuración', 'Gestiona la plataforma');
  const s = DB.settings;
  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Configuración', 'Ajustes generales de la plataforma.')}
      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Datos de la empresa</div><div class="card-sub">Información general</div></div></div>
          <div class="card-body">
            <div class="field"><label>Nombre de la empresa</label><input id="set-name" value="${escapeHTML(s.companyName||'')}"></div>
            <div class="field"><label>CEO</label><input id="set-ceo" value="${escapeHTML(s.ceo||'')}"></div>
            <div class="field"><label>Discord</label><input id="set-discord" value="${escapeHTML(s.discord||'')}"></div>
            <div class="form-actions"><button class="btn btn-primary btn-sm" id="set-save">Guardar ajustes</button></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Herramientas</div><div class="card-sub">Mantenimiento de datos locales</div></div></div>
          <div class="card-body">
            <p style="font-size:14px; color:#5E5D58; line-height:1.8; margin-bottom:16px;">Esta demo guarda los datos en <strong>localStorage</strong> del navegador. Puedes exportar una copia de seguridad o reiniciar los datos de demostración.</p>
            <div class="action-row">
              <button class="btn btn-outline btn-sm" id="set-export">Exportar datos (JSON)</button>
              <button class="btn btn-danger btn-sm" id="set-reset">Reiniciar demo</button>
            </div>
            <div class="divider"></div>
            <div class="section-note">Reiniciar la demo borrará usuarios, actividades, contabilidad y analíticas locales de este navegador y restaurará los datos de ejemplo.</div>
          </div>
        </div>
      </div>
    </div>`;
  $('#set-save').addEventListener('click', () => {
    DB.settings.companyName = $('#set-name').value.trim() || DB.settings.companyName;
    DB.settings.ceo = $('#set-ceo').value.trim() || DB.settings.ceo;
    DB.settings.discord = $('#set-discord').value.trim() || DB.settings.discord;
    logAudit('Configuración actualizada', 'Se actualizaron los ajustes de la empresa.');
    saveDB(); toast('Ajustes guardados.', 'success');
  });
  $('#set-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(DB, null, 2)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'downtown-cab-co-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('#set-reset').addEventListener('click', () => {
    if (!confirm('¿Reiniciar la demo? Se perderán los datos locales.')) return;
    localStorage.removeItem(STORE_KEY);
    localStorage.removeItem(SESSION_KEY);
    location.reload();
  });
}


// --------------------------------------------------
// ADMIN: ACCOUNTING
// --------------------------------------------------
function renderAdminAccounting() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Contabilidad', 'Gestión financiera de la empresa');

  const now = new Date();
  const month = thisMonth();
  const incomeMonth = DB.accounting.filter(m => m.type==='income' && (m.date||'').slice(0,7) === month).reduce((s,m)=>s+Number(m.amount||0),0);
  const expenseMonth = DB.accounting.filter(m => m.type==='expense' && (m.date||'').slice(0,7) === month).reduce((s,m)=>s+Number(m.amount||0),0);
  const net = incomeMonth - expenseMonth;

  // last 15 days balance
  const days15 = [];
  for (let i=14;i>=0;i--) { const d=new Date(); d.setDate(d.getDate()-i); days15.push(d.toISOString().slice(0,10)); }
  const last15 = DB.accounting.filter(m => (m.date||'') >= days15[0] && (m.date||'') <= days15[14]);
  const last15Net = last15.filter(m=>m.type==='income').reduce((s,m)=>s+Number(m.amount||0),0) - last15.filter(m=>m.type==='expense').reduce((s,m)=>s+Number(m.amount||0),0);

  const movements = [...DB.accounting].sort((a,b)=> (b.date||'').localeCompare(a.date||'') || (b.id||'').localeCompare(a.id||'')).slice(0,50);

  // Monthly evolution (last 6 months)
  const months = [];
  for (let i=5;i>=0;i--) { const d=new Date(now.getFullYear(), now.getMonth()-i, 1); months.push(d.toISOString().slice(0,7)); }
  const monthly = months.map(m => {
    const inc = DB.accounting.filter(x=>x.type==='income' && (x.date||'').slice(0,7)===m).reduce((s,x)=>s+Number(x.amount||0),0);
    const exp = DB.accounting.filter(x=>x.type==='expense' && (x.date||'').slice(0,7)===m).reduce((s,x)=>s+Number(x.amount||0),0);
    return { m, inc, exp };
  });

  // expense distribution by category (current month, fallback all)
  const expSource = DB.accounting.filter(x=>x.type==='expense' && (x.date||'').slice(0,7)===month);
  const expAll = expSource.length ? expSource : DB.accounting.filter(x=>x.type==='expense');
  const byCat = {};
  expAll.forEach(x => { const k = x.category || 'Otros gastos'; byCat[k] = (byCat[k]||0) + Number(x.amount||0); });
  const catEntries = Object.entries(byCat).sort((a,b)=>b[1]-a[1]);

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Contabilidad', 'Control financiero de Dowtown Cab Co.', `
        <button class="btn btn-outline btn-sm" id="acc-export">Exportar informe</button>
        <button class="btn btn-primary btn-sm" id="acc-new">+ Registrar movimiento</button>
      `)}

      <div class="stats-grid">
        ${statCard('Ingresos del mes', fmtMoney(incomeMonth), 'Datos reales de contabilidad', {icon:'money', money:true})}
        ${statCard('Gastos del mes', fmtMoney(expenseMonth), 'Datos reales de contabilidad', {icon:'money', money:true})}
        ${statCard('Beneficio neto', fmtMoney(net), 'Ingresos menos gastos', {icon:'chart', money:true, accent: net>=0})}
        ${statCard('Últimos 15 días', fmtMoney(last15Net), 'Balance del periodo', {icon:'history', money:true, accent: last15Net>=0})}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Ingresos frente a gastos</div><div class="card-sub">Últimos 6 meses</div></div>
            <div class="chart-legend"><span><span class="legend-dot" style="background:#5FA882"></span>Ingresos</span><span><span class="legend-dot" style="background:#D07A6E"></span>Gastos</span></div>
          </div>
          <div class="card-body">
            ${renderMonthBars(monthly)}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Distribución de gastos</div><div class="card-sub">${expSource.length ? 'Mes actual' : 'Acumulado (sin gastos este mes)'}</div></div></div>
          <div class="card-body">
            ${renderDonut(catEntries)}
          </div>
        </div>
      </div>

      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Registrar movimiento</div><div class="card-sub">Añade un ingreso o gasto</div></div></div>
          <div class="card-body">
            <div class="form-grid">
              <div class="field"><label>Tipo</label>
                <select id="acc-type"><option value="income">Ingreso</option><option value="expense">Gasto</option></select>
              </div>
              <div class="field"><label>Categoría</label><select id="acc-cat"></select></div>
              <div class="field"><label>Importe ($)</label><input id="acc-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
              <div class="field"><label>Fecha</label><input id="acc-date" type="date" value="${todayISO()}"></div>
              <div class="field full"><label>Descripción</label><input id="acc-desc" placeholder="Descripción del movimiento"></div>
            </div>
            <div class="form-actions"><button class="btn btn-primary btn-sm" id="acc-save">Guardar movimiento</button></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Categorías personalizables</div><div class="card-sub">Gestiona categorías de ingresos y gastos</div></div></div>
          <div class="card-body">
            <div class="field"><label>Tipo</label>
              <select id="cat-type"><option value="income">Ingresos</option><option value="expense">Gastos</option></select>
            </div>
            <div class="inline-form" style="margin-bottom:16px;">
              <div class="field"><label>Nueva categoría</label><input id="cat-name" placeholder="Nombre de categoría"></div>
              <button class="btn btn-outline btn-sm" id="cat-add">Añadir</button>
            </div>
            <div id="cat-list" class="item-list" style="border:1px solid #EBEAE5; max-height:220px; overflow:auto;"></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div><div class="card-title">Historial de movimientos</div><div class="card-sub">Últimos registros contables</div></div></div>
        <div class="card-body no-pad"><div class="table-wrap"><table class="data-table">
          <thead><tr><th>Fecha</th><th>Tipo</th><th>Categoría</th><th>Descripción</th><th>Importe</th><th>Por</th><th></th></tr></thead>
          <tbody>
            ${movements.length ? movements.map(m => `
              <tr>
                <td>${escapeHTML(fmtDate(m.date))}</td>
                <td>${m.type==='income' ? '<span class="badge badge-green">Ingreso</span>' : '<span class="badge badge-red">Gasto</span>'}</td>
                <td>${escapeHTML(m.category||'—')}</td>
                <td>${escapeHTML(m.description||'—')}</td>
                <td><strong class="${m.type==='income'?'kpi-good':'kpi-bad'}">${m.type==='income'?'+':'-'} ${fmtMoney(m.amount)}</strong></td>
                <td>${escapeHTML(m.createdBy||'—')}</td>
                <td><button class="btn btn-outline btn-sm btn-icon" data-del-acc="${m.id}" title="Eliminar">✕</button></td>
              </tr>`).join('') : emptyRow(7,'No hay movimientos contables registrados.')}
          </tbody>
        </table></div></div>
      </div>
    </div>`;

  function syncCats() {
    const type = $('#acc-type').value;
    const cats = DB.categories[type] || [];
    $('#acc-cat').innerHTML = cats.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('') || '<option value="General">General</option>';
  }
  function renderCatList() {
    const type = $('#cat-type').value;
    const cats = DB.categories[type] || [];
    $('#cat-list').innerHTML = cats.length ? cats.map((c,i) => `
      <div class="list-item"><span style="font-size:14px;">${escapeHTML(c)}</span><button class="btn btn-outline btn-sm" data-del-cat="${i}" data-cat-type="${type}">Quitar</button></div>
    `).join('') : `<div class="list-empty">Sin categorías.</div>`;
    $$('#cat-list [data-del-cat]').forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.catType; const idx = Number(b.dataset.delCat);
      DB.categories[t].splice(idx,1); saveDB(); renderCatList(); syncCats();
    }));
  }
  $('#acc-type').addEventListener('change', syncCats);
  $('#cat-type').addEventListener('change', renderCatList);
  syncCats(); renderCatList();

  $('#cat-add').addEventListener('click', () => {
    const type = $('#cat-type').value;
    const name = $('#cat-name').value.trim();
    if (!name) return;
    DB.categories[type] = DB.categories[type] || [];
    if (!DB.categories[type].includes(name)) DB.categories[type].push(name);
    $('#cat-name').value = '';
    saveDB(); renderCatList(); syncCats(); toast('Categoría añadida.', 'success');
  });

  $('#acc-save').addEventListener('click', () => {
    const type = $('#acc-type').value;
    const category = $('#acc-cat').value;
    const amount = parseFloat($('#acc-amount').value||'0');
    const date = $('#acc-date').value || todayISO();
    const description = $('#acc-desc').value.trim();
    if (!(amount > 0)) { toast('Indica un importe válido.', 'error'); return; }
    DB.accounting.unshift({ id: uid('acc'), type, category, amount, date, description, createdBy: u.name });
    logAudit('Movimiento contable', `${type==='income'?'Ingreso':'Gasto'} de ${fmtMoney(amount)} (${category}).`);
    saveDB(); toast('Movimiento registrado.', 'success'); renderAdminAccounting();
  });

  $$('#content [data-del-acc]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('¿Eliminar este movimiento?')) return;
    DB.accounting = DB.accounting.filter(x=>x.id!==b.dataset.delAcc);
    saveDB(); toast('Movimiento eliminado.', 'success'); renderAdminAccounting();
  }));

  $('#acc-new').addEventListener('click', () => { window.scrollTo({top:0,behavior:'smooth'}); $('#acc-amount').focus(); });
  $('#acc-export').addEventListener('click', () => exportAccounting());
}

function renderMonthBars(monthly) {
  const max = Math.max(1, ...monthly.map(m => Math.max(m.inc, m.exp)));
  return `
    <div class="split-bars">
      ${monthly.map(m => {
        const hInc = Math.max(2, Math.round((m.inc / max) * 100));
        const hExp = Math.max(2, Math.round((m.exp / max) * 100));
        const label = new Date(m.m + '-01T00:00:00').toLocaleDateString('es-ES', {month:'short'});
        return `
          <div class="split-col">
            <div class="split-bar-pair">
              <div class="split-bar income" style="height:${hInc}%;" title="Ingresos: ${fmtMoney(m.inc)}"></div>
              <div class="split-bar expense" style="height:${hExp}%;" title="Gastos: ${fmtMoney(m.exp)}"></div>
            </div>
            <div class="split-label">${escapeHTML(label)}</div>
          </div>`;
      }).join('')}
    </div>
    <div style="margin-top:14px; font-size:12px; color:#7A7974;">Pasa el cursor sobre las barras para ver importes.</div>`;
}

function renderDonut(entries) {
  if (!entries.length) return `<div class="list-empty">No hay gastos registrados para mostrar.</div>`;
  const total = entries.reduce((s, [,v])=>s+v,0) || 1;
  const colors = ['#F2C200','#3E3D3A','#D07A6E','#5FA882','#5A8FC2','#C9A46A','#8A7AB5','#7A7974'];
  let offset = 0;
  const radius = 70;
  const circ = 2 * Math.PI * radius;
  const segments = entries.map(([name, val], i) => {
    const frac = val / total;
    const dash = frac * circ;
    const seg = { name, val, color: colors[i % colors.length], dash, offset };
    offset += dash;
    return seg;
  });
  return `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg viewBox="0 0 180 180" class="chart-svg" style="width:180px;height:180px;">
          <circle cx="90" cy="90" r="${radius}" fill="none" stroke="#ECEAE5" stroke-width="22"></circle>
          ${segments.map(s => `
            <circle cx="90" cy="90" r="${radius}" fill="none" stroke="${s.color}" stroke-width="22"
              stroke-dasharray="${s.dash} ${circ - s.dash}" stroke-dashoffset="${-s.offset}"
              transform="rotate(-90 90 90)"></circle>`).join('')}
          <text x="90" y="86" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" fill="#7A7974">GASTOS</text>
          <text x="90" y="106" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="16" font-weight="700" fill="#141412">${escapeHTML(fmtMoney(total))}</text>
        </svg>
      </div>
      <div class="donut-legend">
        ${segments.map(s => `
          <div class="donut-legend-item">
            <div class="donut-legend-name"><span class="donut-swatch" style="background:${s.color}"></span><span>${escapeHTML(s.name)}</span></div>
            <div class="donut-legend-val">${fmtMoney(s.val)}</div>
          </div>`).join('')}
      </div>
    </div>`;
}

function exportAccounting() {
  const rows = [['Fecha','Tipo','Categoría','Descripción','Importe','Registrado por']];
  [...DB.accounting].sort((a,b)=> (a.date||'').localeCompare(b.date||'')).forEach(m => {
    rows.push([m.date, m.type, m.category||'', m.description||'', String(m.amount).replace('.',','), m.createdBy||'']);
  });
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(';')).join('\n');
  const blob = new Blob(["\uFEFF" + csv], {type:'text/csv;charset=utf-8;'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'contabilidad-downtown-cab-co.csv';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Informe exportado (CSV).', 'success');
}


// --------------------------------------------------
// ADMIN: ANALYTICS (own system)
// --------------------------------------------------
function getAnalytics() {
  try { return JSON.parse(localStorage.getItem('dtc_analytics')) || { visits: [], pages: {} }; }
  catch { return { visits: [], pages: {} }; }
}

function trackPage(pageName) {
  try {
    const key = 'dtc_analytics';
    const data = getAnalytics();
    const now = new Date().toISOString();
    const day = now.slice(0,10);
    const vidKey = 'dtc_vid';
    let vid = localStorage.getItem(vidKey);
    let unique = false;
    if (!vid) { vid = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(vidKey, vid); unique = true; }
    data.visits.push({
      t: now, day, page: pageName, path: location.pathname || '/portal',
      vid, unique,
      device: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'Escritorio',
      browser: detectBrowser(),
      ref: document.referrer || 'Directo'
    });
    if (data.visits.length > 3000) data.visits = data.visits.slice(-3000);
    data.pages[pageName] = (data.pages[pageName] || 0) + 1;
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) { /* silent */ }
}

function detectBrowser() {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua) || /Opera/.test(ua)) return 'Opera';
  if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) return 'Chrome';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'Safari';
  return 'Otro';
}

function renderAdminAnalytics() {
  const u = currentUser(); if (!isAdmin(u)) return goTo('dashboard');
  setTopbar('Analíticas web', 'Estadísticas de visitas de la página');
  const data = getAnalytics();
  const visits = data.visits || [];
  const now = new Date();
  const today = todayISO();
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate()-6); const weekAgoStr = weekAgo.toISOString().slice(0,10);
  const monthStr = thisMonth();

  const total = visits.length;
  const unique = new Set(visits.map(v=>v.vid)).size;
  const todayCount = visits.filter(v=>v.day===today).length;
  const weekCount = visits.filter(v=> (v.day||'') >= weekAgoStr).length;
  const monthCount = visits.filter(v=> (v.day||'').slice(0,7) === monthStr).length;

  // avg duration
  const durs = visits.map(v=>Number(v.dur||0)).filter(n=>n>0);
  const avgDur = durs.length ? Math.round(durs.reduce((a,b)=>a+b,0)/durs.length) : 0;
  const avgDurFmt = avgDur ? (Math.floor(avgDur/60) + 'm ' + (avgDur%60) + 's') : '—';

  // top pages
  const pageCounts = {};
  visits.forEach(v => { const p = v.page || 'Desconocida'; pageCounts[p] = (pageCounts[p]||0)+1; });
  const topPages = Object.entries(pageCounts).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const maxPage = topPages.length ? topPages[0][1] : 1;

  // devices
  const devCounts = {};
  visits.forEach(v => { const d = v.device || 'Otro'; devCounts[d] = (devCounts[d]||0)+1; });
  const devEntries = Object.entries(devCounts).sort((a,b)=>b[1]-a[1]);

  // browsers
  const brCounts = {};
  visits.forEach(v => { const b = v.browser || 'Otro'; brCounts[b] = (brCounts[b]||0)+1; });
  const brEntries = Object.entries(brCounts).sort((a,b)=>b[1]-a[1]);
  const maxBr = brEntries.length ? brEntries[0][1] : 1;

  // daily evolution last 14 days
  const days = [];
  for (let i=13;i>=0;i--) { const d=new Date(); d.setDate(d.getDate()-i); days.push(d.toISOString().slice(0,10)); }
  const daily = days.map(day => ({ day, count: visits.filter(v=>v.day===day).length }));

  $('#content').innerHTML = `
    <div class="panel active">
      ${panelHeader('Analíticas web', 'Sistema propio de analíticas (sin Google Analytics).', `<button class="btn btn-outline btn-sm" id="an-refresh">Actualizar</button>`)}
      <div class="stats-grid">
        ${statCard('Visitas totales', total, 'Páginas vistas registradas', {icon:'globe'})}
        ${statCard('Visitantes únicos', unique, 'Aproximado por navegador', {icon:'users'})}
        ${statCard('Tiempo medio', avgDurFmt, 'Permanencia estimada', {icon:'history'})}
        ${statCard('Hoy / 7d / 30d', `${todayCount} / ${weekCount} / ${monthCount}`, 'Visitas por periodo', {icon:'chart'})}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Evolución de visitas</div><div class="card-sub">Últimos 14 días</div></div></div>
          <div class="card-body">
            ${renderDailyVisitsChart(daily)}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Páginas más visitadas</div><div class="card-sub">Páginas con más tráfico</div></div></div>
          <div class="card-body">
            ${topPages.length ? `<div class="bar-chart">
              ${topPages.map(([name, count]) => `
                <div class="bar-row">
                  <div class="bar-label" title="${escapeHTML(name)}">${escapeHTML(name)}</div>
                  <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4,(count/maxPage)*100)}%"></div></div>
                  <div class="bar-value">${count}</div>
                </div>`).join('')}
            </div>` : `<div class="list-empty">Aún no hay datos de visitas.</div>`}
          </div>
        </div>
      </div>

      <div class="grid-2 equal">
        <div class="card">
          <div class="card-header"><div><div class="card-title">Dispositivos</div><div class="card-sub">Distribución por tipo de dispositivo</div></div></div>
          <div class="card-body">
            ${devEntries.length ? renderDonut(devEntries) : `<div class="list-empty">Sin datos.</div>`}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div><div class="card-title">Navegadores</div><div class="card-sub">Navegadores utilizados</div></div></div>
          <div class="card-body">
            ${brEntries.length ? `<div class="bar-chart">
              ${brEntries.map(([name, count], i) => `
                <div class="bar-row">
                  <div class="bar-label">${escapeHTML(name)}</div>
                  <div class="bar-track"><div class="bar-fill ${['','dark','blue','green','red'][i%5]}" style="width:${Math.max(4,(count/maxBr)*100)}%"></div></div>
                  <div class="bar-value">${count}</div>
                </div>`).join('')}
            </div>` : `<div class="list-empty">Sin datos.</div>`}
          </div>
        </div>
      </div>

      <div class="section-note">Las analíticas se registran de forma propia en este navegador (localStorage) cuando se visita la web o el portal. Es un sistema demostrativo sin servicios externos ni Google Analytics.</div>
    </div>`;

  $('#an-refresh').addEventListener('click', () => { renderAdminAnalytics(); toast('Analíticas actualizadas.', 'success'); });
}

function renderDailyVisitsChart(daily) {
  const max = Math.max(1, ...daily.map(d=>d.count));
  const w = 600, h = 220, padL = 36, padR = 10, padT = 10, padB = 30;
  const iw = w - padL - padR;
  const ih = h - padT - padB;
  const points = daily.map((d,i) => {
    const x = padL + (i * iw / Math.max(1, daily.length-1));
    const y = padT + ih - (d.count / max) * ih;
    return {x,y,d};
  });
  const line = points.map((p,i)=> (i===0?'M':'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
  const area = line + ` L ${points[points.length-1].x.toFixed(1)} ${(padT+ih).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT+ih).toFixed(1)} Z`;
  const yTicks = [0, Math.round(max/2), max];
  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" class="chart-svg" aria-label="Gráfico de visitas diarias">
        ${yTicks.map(t => {
          const y = padT + ih - (t/max)*ih;
          return `<g>
            <line x1="${padL}" y1="${y}" x2="${w-padR}" y2="${y}" stroke="#E6E4DD" stroke-width="1"/>
            <text x="${padL-8}" y="${y+4}" text-anchor="end" font-size="10" fill="#7A7974" font-family="DM Sans, sans-serif">${t}</text>
          </g>`;
        }).join('')}
        <path d="${area}" fill="rgba(242,194,0,0.12)"></path>
        <path d="${line}" fill="none" stroke="#D9A800" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
        ${points.map((p,i) => i%2===0 || i===points.length-1 ? `
          <g>
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#D9A800"></circle>
            <text x="${p.x.toFixed(1)}" y="${h-6}" text-anchor="middle" font-size="9" fill="#7A7974" font-family="DM Sans, sans-serif">${escapeHTML(shortDate(p.d.day))}</text>
          </g>` : '').join('')}
      </svg>
    </div>`;
}


// --------------------------------------------------
// BOOT
// --------------------------------------------------
async function boot() {
  await loadData();
  const s = getSession();
  const u = currentUser();
  if (s && u) {
    showApp();
    trackPage('Portal - Dashboard');
  } else {
    clearSession();
    showLogin();
  }
}

boot();

})();



// Theme (forced dark) + install instructions, PWA
(function(){
  const THEME_KEY = 'dtc_theme';
  const root = document.documentElement;
  const installBtn = document.getElementById('install-btn');

  function applyTheme(){
    root.setAttribute('data-theme','dark');
    try { localStorage.setItem(THEME_KEY, 'dark'); } catch(e){}
  }
  applyTheme();

  function showInstall(){
    const overlay = document.getElementById('modal-overlay');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    const foot = document.getElementById('modal-foot');
    if(!overlay || !title || !body || !foot) return;
    title.textContent = 'Instalar aplicación';
    body.innerHTML = `
      <div style="display:grid;gap:16px;">
        <div class="section-note"><strong>Dowtown Cab Co.</strong> se puede instalar como aplicación para acceder más rápido, a pantalla completa y como una app más.</div>
        <div class="card" style="box-shadow:none;">
          <div class="card-header"><div><div class="card-title">📱 iPhone / iPad (iOS)</div><div class="card-sub">Safari</div></div></div>
          <div class="card-body" style="font-size:14px;line-height:1.8;color:var(--p-muted,#555);">
            1. Abre <strong>https://tudominio.com/portal</strong> en <strong>Safari</strong>.<br>
            2. Pulsa el botón <strong>Compartir</strong> (icono de cuadrado con flecha hacia arriba).<br>
            3. Baja y toca <strong>“Añadir a pantalla de inicio”</strong>.<br>
            4. Pulsa <strong>Añadir</strong>. La app aparecerá en tu pantalla de inicio.
          </div>
        </div>
        <div class="card" style="box-shadow:none;">
          <div class="card-header"><div><div class="card-title">🤖 Android</div><div class="card-sub">Google Chrome</div></div></div>
          <div class="card-body" style="font-size:14px;line-height:1.8;color:var(--p-muted,#555);">
            1. Abre <strong>https://tudominio.com/portal</strong> en <strong>Chrome</strong>.<br>
            2. Pulsa el menú <strong>⋮</strong> (arriba a la derecha).<br>
            3. Toca <strong>“Instalar app”</strong> o <strong>“Añadir a pantalla de inicio”</strong>.<br>
            4. Confirma en <strong>Instalar</strong>. Se añadirá como una app.
          </div>
        </div>
        <div class="card" style="box-shadow:none;">
          <div class="card-header"><div><div class="card-title">💻 PC (Windows / Mac)</div><div class="card-sub">Chrome o Edge</div></div></div>
          <div class="card-body" style="font-size:14px;line-height:1.8;color:var(--p-muted,#555);">
            1. Abre <strong>https://tudominio.com/portal</strong> en <strong>Chrome</strong> o <strong>Edge</strong>.<br>
            2. En la barra de direcciones, haz clic en el icono de <strong>instalar</strong> (monitor con flecha) o abre el menú <strong>⋮</strong>.<br>
            3. Selecciona <strong>“Instalar Dowtown Cab Co…”</strong> / <strong>“Instalar esta app”</strong>.<br>
            4. La app se abrirá en su propia ventana y quedará anclada.
          </div>
        </div>
      </div>`;
    foot.innerHTML = '<button type="button" class="btn btn-primary" id="install-close-btn">Entendido</button>';
    overlay.classList.add('show');
    overlay.setAttribute('aria-hidden','false');
    const close = function(){ overlay.classList.remove('show'); overlay.setAttribute('aria-hidden','true'); };
    document.getElementById('modal-close').onclick = close;
    document.getElementById('install-close-btn').onclick = close;
    overlay.onclick = function(e){ if(e.target === overlay) close(); };
  }

  if(installBtn){ installBtn.addEventListener('click', showInstall); }

  if('serviceWorker' in navigator){
    window.addEventListener('load', function(){ navigator.serviceWorker.register('/sw.js').catch(function(){}); });
  }
})();

(function(){
  var li=document.getElementById('login-install-link');
  if(li) li.addEventListener('click',function(e){e.preventDefault(); var b=document.getElementById('install-btn'); if(b) b.click();});
})();
