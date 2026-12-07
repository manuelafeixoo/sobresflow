import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Wallet,
  Plus,
  ArrowLeftRight,
  CalendarRange,
  Repeat,
  History,
  PieChart,
  Sun,
  Moon,
  RotateCcw,
  Download,
  Upload,
  Pencil,
  Trash2,
  X,
  Check,
  Search,
  Sparkles,
  PiggyBank,
  Landmark,
  Scale,
} from 'lucide-react';

const SUPABASE_URL = 'https://fuvqysijitzfirsefilt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5QxgsLT9ffqvMKhcyfyKOA_UtmfbwAP';
const SHARED_SPACE_ID = 'hogar-principal';
const TABLE_NAME = 'sobresflow_spaces';
const STORAGE_KEY = 'sobresflow_full_v1';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ICONS = [
  '🏠',
  '🛒',
  '🎬',
  '🚌',
  '✈️',
  '💡',
  '💊',
  '🎁',
  '🐷',
  '🍽️',
  '🧸',
  '🔁',
  '📚',
  '🛠️',
];
const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444'];

const INITIAL_DATA = {
  unallocated: 500,
  accounts: [
    { id: 'acc-bank', name: 'Cuenta Bancaria Principal', type: 'bank', balance: 2500 },
    { id: 'acc-cash', name: 'Efectivo', type: 'cash', balance: 120 },
    { id: 'acc-card', name: 'Tarjeta de Crédito', type: 'credit', balance: -120 },
  ],
  envelopes: [
    {
      id: 'env-food',
      name: 'Comida y Supermercado',
      budget: 450,
      balance: 320,
      icon: '🛒',
      color: '#10b981',
      isGoal: false,
      goalAmount: 0,
    },
    {
      id: 'env-leisure',
      name: 'Ocio y Salidas',
      budget: 200,
      balance: 30,
      icon: '🎬',
      color: '#f59e0b',
      isGoal: false,
      goalAmount: 0,
    },
    {
      id: 'env-savings',
      name: 'Ahorro Viaje',
      budget: 300,
      balance: 1650,
      icon: '✈️',
      color: '#3b82f6',
      isGoal: true,
      goalAmount: 3000,
    },
  ],
  transactions: [
    {
      id: 'tx-1',
      type: 'income',
      amount: 2500,
      concept: 'Nómina mensual',
      date: '2026-12-01',
      accountId: 'acc-bank',
      envelopeId: null,
    },
    {
      id: 'tx-2',
      type: 'expense',
      amount: 130,
      concept: 'Compra semanal',
      date: '2026-12-02',
      accountId: 'acc-bank',
      envelopeId: 'env-food',
    },
    {
      id: 'tx-3',
      type: 'expense',
      amount: 170,
      concept: 'Cena y cine',
      date: '2026-12-03',
      accountId: 'acc-card',
      envelopeId: 'env-leisure',
    },
    {
      id: 'tx-4',
      type: 'expense',
      amount: 200,
      concept: 'Reserva billetes',
      date: '2026-12-04',
      accountId: 'acc-bank',
      envelopeId: 'env-savings',
    },
  ],
  recurring: [
    {
      id: 'rec-1',
      type: 'income',
      amount: 2200,
      concept: 'Nómina',
      dayOfMonth: 1,
      accountId: 'acc-bank',
      envelopeId: null,
      lastAppliedMonth: '',
    },
    {
      id: 'rec-2',
      type: 'expense',
      amount: 750,
      concept: 'Alquiler / Hipoteca',
      dayOfMonth: 5,
      accountId: 'acc-bank',
      envelopeId: 'env-food',
      lastAppliedMonth: '',
    },
  ],
  monthClosures: [],
};

const eur = (n) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);

const roundMoney = (n) => Math.round((Number(n) || 0) * 100) / 100;

const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const normalizeState = (rawObj) => ({
  ...INITIAL_DATA,
  ...(rawObj || {}),
  unallocated: roundMoney(rawObj?.unallocated ?? INITIAL_DATA.unallocated),
  accounts: Array.isArray(rawObj?.accounts) ? rawObj.accounts : INITIAL_DATA.accounts,
  envelopes: Array.isArray(rawObj?.envelopes) ? rawObj.envelopes : INITIAL_DATA.envelopes,
  transactions: Array.isArray(rawObj?.transactions)
    ? rawObj.transactions
    : INITIAL_DATA.transactions,
  recurring: Array.isArray(rawObj?.recurring) ? rawObj.recurring : INITIAL_DATA.recurring,
  monthClosures: Array.isArray(rawObj?.monthClosures)
    ? rawObj.monthClosures
    : INITIAL_DATA.monthClosures,
});

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [tab, setTab] = useState('dashboard');
  const [syncStatus, setSyncStatus] = useState('conectando'); // conectando | sincronizado | guardando | sin-conexion

  const skipNextCloudPushRef = useRef(false);
  const isSavingRef = useRef(false);

  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return normalizeState(JSON.parse(raw));
      }
    } catch (_) {}
    return INITIAL_DATA;
  });

  // Cargar espacio compartido desde Supabase + escuchar cambios en tiempo real
  useEffect(() => {
    let active = true;

    const loadSharedSpace = async () => {
      try {
        const { data, error } = await supabase
          .from(TABLE_NAME)
          .select('data')
          .eq('id', SHARED_SPACE_ID)
          .maybeSingle();

        if (!active) return;
        if (error) {
          setSyncStatus('sin-conexion');
          return;
        }

        if (data?.data) {
          const remoteState = normalizeState(data.data);
          skipNextCloudPushRef.current = true;
          setState(remoteState);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteState));
          setSyncStatus('sincronizado');
        } else {
          const fallbackLocal = normalizeState(
            (() => {
              try {
                const r = localStorage.getItem(STORAGE_KEY);
                return r ? JSON.parse(r) : INITIAL_DATA;
              } catch (_) {
                return INITIAL_DATA;
              }
            })()
          );
          await supabase.from(TABLE_NAME).upsert(
            {
              id: SHARED_SPACE_ID,
              data: fallbackLocal,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          );
          if (active) setSyncStatus('sincronizado');
        }
      } catch (_) {
        if (active) setSyncStatus('sin-conexion');
      }
    };

    loadSharedSpace();

    const channel = supabase
      .channel(`sobresflow-${SHARED_SPACE_ID}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: TABLE_NAME,
          filter: `id=eq.${SHARED_SPACE_ID}`,
        },
        (payload) => {
          if (!active || isSavingRef.current) return;
          const nextData = payload.new?.data;
          if (!nextData) return;
          const remoteState = normalizeState(nextData);
          const currentSerialized = JSON.stringify(state);
          const remoteSerialized = JSON.stringify(remoteState);
          if (currentSerialized !== remoteSerialized) {
            skipNextCloudPushRef.current = true;
            setState(remoteState);
            localStorage.setItem(STORAGE_KEY, remoteSerialized);
            setSyncStatus('sincronizado');
          }
        }
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') {
          setSyncStatus((prev) => (prev === 'conectando' ? 'sincronizado' : prev));
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setSyncStatus('sin-conexion');
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // Guardar en localStorage y sincronizar con Supabase al cambiar el estado
  useEffect(() => {
    const serialized = JSON.stringify(state);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (_) {}

    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return;
    }

    let cancelled = false;
    const pushToCloud = async () => {
      isSavingRef.current = true;
      setSyncStatus('guardando');
      try {
        const { error } = await supabase.from(TABLE_NAME).upsert(
          {
            id: SHARED_SPACE_ID,
            data: state,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
        if (!cancelled) {
          setSyncStatus(error ? 'sin-conexion' : 'sincronizado');
        }
      } catch (_) {
        if (!cancelled) setSyncStatus('sin-conexion');
      } finally {
        setTimeout(() => {
          isSavingRef.current = false;
        }, 250);
      }
    };

    const timer = setTimeout(pushToCloud, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state]);

  // Dashboard filters & sort
  const [envFilter, setEnvFilter] = useState('all'); // all | alert | empty
  const [envSort, setEnvSort] = useState('default'); // default | name | balance_asc | spent_desc

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txMode, setTxMode] = useState('expense'); // expense | income | account_transfer
  const [editingTxId, setEditingTxId] = useState(null);
  const [txAmount, setTxAmount] = useState('');
  const [txConcept, setTxConcept] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txAccountId, setTxAccountId] = useState('');
  const [txToAccountId, setTxToAccountId] = useState('');
  const [txEnvelopeId, setTxEnvelopeId] = useState('');

  const [fillModalOpen, setFillModalOpen] = useState(false);
  const [fillAmounts, setFillAmounts] = useState({});

  const [envTransferOpen, setEnvTransferOpen] = useState(false);
  const [fromEnvId, setFromEnvId] = useState('');
  const [toEnvId, setToEnvId] = useState('');
  const [envTransferAmt, setEnvTransferAmt] = useState('');

  const [envFormOpen, setEnvFormOpen] = useState(false);
  const [editingEnvId, setEditingEnvId] = useState(null);
  const [envName, setEnvName] = useState('');
  const [envBudget, setEnvBudget] = useState('');
  const [envIcon, setEnvIcon] = useState('🛒');
  const [envColor, setEnvColor] = useState('#10b981');
  const [envIsGoal, setEnvIsGoal] = useState(false);
  const [envGoalAmount, setEnvGoalAmount] = useState('');

  const [closeMonthOpen, setCloseMonthOpen] = useState(false);
  const [closeMode, setCloseMode] = useState('rollover'); // rollover | reset
  const [autoFillOnRollover, setAutoFillOnRollover] = useState(false);
  const [keepGoalsOnReset, setKeepGoalsOnReset] = useState(true);

  // History filters
  const [searchQ, setSearchQ] = useState('');
  const [filterEnv, setFilterEnv] = useState('all');
  const [filterAcc, setFilterAcc] = useState('all');
  const [filterDateFrom, setFilterDateFrom] = useState('');

  // New account & edit account state
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('bank');
  const [accBalance, setAccBalance] = useState('');

  const [editingAccId, setEditingAccId] = useState(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccType, setEditAccType] = useState('bank');
  const [editAccBalance, setEditAccBalance] = useState('');

  // Recurring state
  const [recType, setRecType] = useState('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recConcept, setRecConcept] = useState('');
  const [recDay, setRecDay] = useState('1');
  const [recAccId, setRecAccId] = useState('');
  const [recEnvId, setRecEnvId] = useState('');

  // Totals & accounting check
  const totalAccounts = useMemo(
    () => roundMoney(state.accounts.reduce((s, a) => s + Number(a.balance || 0), 0)),
    [state.accounts]
  );
  const totalEnvelopes = useMemo(
    () => roundMoney(state.envelopes.reduce((s, e) => s + Number(e.balance || 0), 0)),
    [state.envelopes]
  );
  const unallocatedNum = roundMoney(state.unallocated || 0);
  const allocatedPlusUnallocated = roundMoney(totalEnvelopes + unallocatedNum);
  const accountingDiff = roundMoney(totalAccounts - allocatedPlusUnallocated);
  const isBalanced = Math.abs(accountingDiff) < 0.01;

  // Ajusta automáticamente Dinero Sin Asignar para que cuadre con Total en Cuentas
  const handleReconcileUnallocated = () => {
    setState((prev) => {
      const accSum = roundMoney(prev.accounts.reduce((s, a) => s + Number(a.balance || 0), 0));
      const envSum = roundMoney(prev.envelopes.reduce((s, e) => s + Number(e.balance || 0), 0));
      return {
        ...prev,
        unallocated: roundMoney(accSum - envSum),
      };
    });
  };

  // Filtered & sorted envelopes
  const visibleEnvelopes = useMemo(() => {
    const list = state.envelopes.filter((e) => {
      const ratio = e.budget > 0 ? (e.balance / e.budget) * 100 : 100;
      if (envFilter === 'empty') return e.balance <= 0;
      if (envFilter === 'alert') return e.balance > 0 && ratio <= 20;
      return true;
    });
    if (envSort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (envSort === 'balance_asc') return [...list].sort((a, b) => a.balance - b.balance);
    if (envSort === 'spent_desc') {
      return [...list].sort((a, b) => {
        const sa = a.budget > 0 ? (a.budget - a.balance) / a.budget : 0;
        const sb = b.budget > 0 ? (b.budget - b.balance) / b.budget : 0;
        return sb - sa;
      });
    }
    return list;
  }, [state.envelopes, envFilter, envSort]);

  // Open transaction modal
  const openNewTx = (mode = 'expense') => {
    setEditingTxId(null);
    setTxMode(mode);
    setTxAmount('');
    setTxConcept('');
    setTxDate(new Date().toISOString().slice(0, 10));
    setTxAccountId(state.accounts[0]?.id || '');
    setTxToAccountId(state.accounts[1]?.id || state.accounts[0]?.id || '');
    setTxEnvelopeId(state.envelopes[0]?.id || '');
    setTxModalOpen(true);
  };

  const openEditTx = (tx) => {
    if (tx.type === 'transfer') return;
    setEditingTxId(tx.id);
    setTxMode(tx.type);
    setTxAmount(String(tx.amount));
    setTxConcept(tx.concept);
    setTxDate(tx.date);
    setTxAccountId(tx.accountId || state.accounts[0]?.id || '');
    setTxEnvelopeId(tx.envelopeId || state.envelopes[0]?.id || '');
    setTxModalOpen(true);
  };

  const applyTxEffect = (prev, tx, sign = 1) => {
    let nextAccounts = prev.accounts.map((a) => ({ ...a }));
    let nextEnvelopes = prev.envelopes.map((e) => ({ ...e }));
    let nextUnallocated = Number(prev.unallocated || 0);
    const amt = Number(tx.amount || 0) * sign;

    if (tx.type === 'income') {
      nextAccounts = nextAccounts.map((a) =>
        a.id === tx.accountId ? { ...a, balance: roundMoney(Number(a.balance) + amt) } : a
      );
      nextUnallocated = roundMoney(nextUnallocated + amt);
    } else if (tx.type === 'expense') {
      nextAccounts = nextAccounts.map((a) =>
        a.id === tx.accountId ? { ...a, balance: roundMoney(Number(a.balance) - amt) } : a
      );
      if (tx.envelopeId) {
        nextEnvelopes = nextEnvelopes.map((e) =>
          e.id === tx.envelopeId ? { ...e, balance: roundMoney(Number(e.balance) - amt) } : e
        );
      } else {
        nextUnallocated = roundMoney(nextUnallocated - amt);
      }
    } else if (tx.type === 'transfer') {
      nextAccounts = nextAccounts.map((a) => {
        if (a.id === tx.fromAccountId) return { ...a, balance: roundMoney(Number(a.balance) - amt) };
        if (a.id === tx.toAccountId) return { ...a, balance: roundMoney(Number(a.balance) + amt) };
        return a;
      });
    }

    return {
      ...prev,
      accounts: nextAccounts,
      envelopes: nextEnvelopes,
      unallocated: roundMoney(nextUnallocated),
    };
  };

  const handleSaveTx = (e) => {
    e.preventDefault();
    const amt = parseFloat(txAmount);
    if (!amt || amt <= 0) return;

    setState((prev) => {
      let working = prev;
      if (editingTxId) {
        const oldTx = prev.transactions.find((t) => t.id === editingTxId);
        if (oldTx) working = applyTxEffect(working, oldTx, -1);
      }

      if (txMode === 'account_transfer') {
        if (!txAccountId || !txToAccountId || txAccountId === txToAccountId) return prev;
        const newTx = {
          id: editingTxId || uid('tx'),
          type: 'transfer',
          amount: amt,
          concept: txConcept.trim() || 'Traspaso entre cuentas',
          date: txDate,
          fromAccountId: txAccountId,
          toAccountId: txToAccountId,
        };
        working = applyTxEffect(working, newTx, 1);
        const nextList = editingTxId
          ? working.transactions.map((t) => (t.id === editingTxId ? newTx : t))
          : [newTx, ...working.transactions];
        return { ...working, transactions: nextList };
      }

      const newTx = {
        id: editingTxId || uid('tx'),
        type: txMode,
        amount: amt,
        concept: txConcept.trim() || (txMode === 'income' ? 'Ingreso' : 'Gasto'),
        date: txDate,
        accountId: txAccountId || prev.accounts[0]?.id,
        envelopeId: txMode === 'expense' ? txEnvelopeId : null,
      };
      working = applyTxEffect(working, newTx, 1);
      const nextList = editingTxId
        ? working.transactions.map((t) => (t.id === editingTxId ? newTx : t))
        : [newTx, ...working.transactions];

      return { ...working, transactions: nextList };
    });

    setTxModalOpen(false);
    setEditingTxId(null);
  };

  const handleDeleteTx = (txId) => {
    setState((prev) => {
      const target = prev.transactions.find((t) => t.id === txId);
      if (!target) return prev;
      const reverted = applyTxEffect(prev, target, -1);
      return {
        ...reverted,
        transactions: reverted.transactions.filter((t) => t.id !== txId),
      };
    });
  };

  // Fill envelopes modal
  const openFillEnvelopes = () => {
    const initial = {};
    state.envelopes.forEach((e) => {
      initial[e.id] = '';
    });
    setFillAmounts(initial);
    setFillModalOpen(true);
  };

  const fillByBudget = () => {
    let pool = Number(state.unallocated || 0);
    const nextMap = {};
    state.envelopes.forEach((e) => {
      const needed = Math.max(0, Number(e.budget || 0) - Number(e.balance || 0));
      const assign = Math.min(pool, needed);
      nextMap[e.id] = assign > 0 ? String(assign) : '';
      pool -= assign;
    });
    setFillAmounts(nextMap);
  };

  const submitFillEnvelopes = (e) => {
    e.preventDefault();
    const totalToAssign = Object.values(fillAmounts).reduce(
      (s, v) => s + (parseFloat(v) > 0 ? parseFloat(v) : 0),
      0
    );
    if (totalToAssign <= 0 || totalToAssign > Number(state.unallocated || 0) + 0.001) return;

    setState((prev) => ({
      ...prev,
      unallocated: roundMoney(Number(prev.unallocated || 0) - totalToAssign),
      envelopes: prev.envelopes.map((env) => {
        const add = parseFloat(fillAmounts[env.id]) || 0;
        return add > 0 ? { ...env, balance: roundMoney(Number(env.balance || 0) + add) } : env;
      }),
    }));
    setFillModalOpen(false);
  };

  // Envelope transfer
  const openEnvTransfer = () => {
    setFromEnvId(state.envelopes[0]?.id || '');
    setToEnvId(state.envelopes[1]?.id || state.envelopes[0]?.id || '');
    setEnvTransferAmt('');
    setEnvTransferOpen(true);
  };

  const submitEnvTransfer = (e) => {
    e.preventDefault();
    const amt = parseFloat(envTransferAmt);
    if (!amt || amt <= 0 || !fromEnvId || !toEnvId || fromEnvId === toEnvId) return;

    setState((prev) => ({
      ...prev,
      envelopes: prev.envelopes.map((env) => {
        if (env.id === fromEnvId)
          return { ...env, balance: roundMoney(Number(env.balance || 0) - amt) };
        if (env.id === toEnvId)
          return { ...env, balance: roundMoney(Number(env.balance || 0) + amt) };
        return env;
      }),
    }));
    setEnvTransferOpen(false);
  };

  // Create / edit / delete envelope
  const openCreateEnv = () => {
    setEditingEnvId(null);
    setEnvName('');
    setEnvBudget('');
    setEnvIcon('🛒');
    setEnvColor('#10b981');
    setEnvIsGoal(false);
    setEnvGoalAmount('');
    setEnvFormOpen(true);
  };

  const openEditEnv = (env) => {
    setEditingEnvId(env.id);
    setEnvName(env.name);
    setEnvBudget(String(env.budget || 0));
    setEnvIcon(env.icon || '🛒');
    setEnvColor(env.color || '#10b981');
    setEnvIsGoal(Boolean(env.isGoal));
    setEnvGoalAmount(String(env.goalAmount || 0));
    setEnvFormOpen(true);
  };

  const submitEnvForm = (e) => {
    e.preventDefault();
    if (!envName.trim()) return;
    const budgetNum = Math.max(0, parseFloat(envBudget) || 0);
    const goalNum = envIsGoal ? Math.max(0, parseFloat(envGoalAmount) || 0) : 0;

    setState((prev) => {
      if (editingEnvId) {
        return {
          ...prev,
          envelopes: prev.envelopes.map((env) =>
            env.id === editingEnvId
              ? {
                  ...env,
                  name: envName.trim(),
                  budget: budgetNum,
                  icon: envIcon,
                  color: envColor,
                  isGoal: envIsGoal,
                  goalAmount: goalNum,
                }
              : env
          ),
        };
      }
      return {
        ...prev,
        envelopes: [
          ...prev.envelopes,
          {
            id: uid('env'),
            name: envName.trim(),
            budget: budgetNum,
            balance: 0,
            icon: envIcon,
            color: envColor,
            isGoal: envIsGoal,
            goalAmount: goalNum,
          },
        ],
      };
    });
    setEnvFormOpen(false);
  };

  const deleteEnvelope = (envId) => {
    const target = state.envelopes.find((e) => e.id === envId);
    if (!target) return;
    const confirmed = window.confirm(
      `¿Seguro que quieres eliminar el sobre "${target.name}"? Su saldo (${eur(
        target.balance
      )}) volverá a Dinero Sin Asignar.`
    );
    if (!confirmed) return;

    setState((prev) => {
      const found = prev.envelopes.find((e) => e.id === envId);
      const returned = Number(found?.balance || 0);
      return {
        ...prev,
        unallocated: roundMoney(Number(prev.unallocated || 0) + returned),
        envelopes: prev.envelopes.filter((e) => e.id !== envId),
      };
    });
    if (editingEnvId === envId) {
      setEnvFormOpen(false);
      setEditingEnvId(null);
    }
  };

  // Accounts: add / edit / delete
  const handleAddAccount = (e) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const bal = parseFloat(accBalance) || 0;
    setState((prev) => ({
      ...prev,
      unallocated: roundMoney(Number(prev.unallocated || 0) + bal),
      accounts: [
        ...prev.accounts,
        { id: uid('acc'), name: accName.trim(), type: accType, balance: roundMoney(bal) },
      ],
    }));
    setAccName('');
    setAccBalance('');
  };

  const startEditAccount = (acc) => {
    setEditingAccId(acc.id);
    setEditAccName(acc.name);
    setEditAccType(acc.type);
    setEditAccBalance(String(acc.balance));
  };

  const handleSaveEditAccount = (e) => {
    e.preventDefault();
    if (!editingAccId || !editAccName.trim()) return;
    const nextBal = roundMoney(parseFloat(editAccBalance) || 0);

    setState((prev) => {
      const target = prev.accounts.find((a) => a.id === editingAccId);
      const diff = roundMoney(nextBal - Number(target?.balance || 0));
      return {
        ...prev,
        unallocated: roundMoney(Number(prev.unallocated || 0) + diff),
        accounts: prev.accounts.map((a) =>
          a.id === editingAccId
            ? { ...a, name: editAccName.trim(), type: editAccType, balance: nextBal }
            : a
        ),
      };
    });
    setEditingAccId(null);
  };

  const handleDeleteAccount = (accId) => {
    if (state.accounts.length <= 1) return;
    const target = state.accounts.find((a) => a.id === accId);
    if (!target) return;
    const confirmed = window.confirm(
      `¿Seguro que quieres eliminar la cuenta "${target.name}"? Se eliminarán también sus movimientos asociados.`
    );
    if (!confirmed) return;

    setState((prev) => {
      if (prev.accounts.length <= 1) return prev;
      const found = prev.accounts.find((a) => a.id === accId);
      const bal = Number(found?.balance || 0);
      return {
        ...prev,
        unallocated: roundMoney(Number(prev.unallocated || 0) - bal),
        accounts: prev.accounts.filter((a) => a.id !== accId),
        transactions: prev.transactions.filter(
          (t) => t.accountId !== accId && t.fromAccountId !== accId && t.toAccountId !== accId
        ),
      };
    });
    if (editingAccId === accId) {
      setEditingAccId(null);
    }
  };

  // Recurring
  const handleAddRecurring = (e) => {
    e.preventDefault();
    const amt = parseFloat(recAmount);
    if (!amt || amt <= 0) return;
    const day = Math.min(28, Math.max(1, parseInt(recDay, 10) || 1));
    setState((prev) => ({
      ...prev,
      recurring: [
        ...prev.recurring,
        {
          id: uid('rec'),
          type: recType,
          amount: amt,
          concept: recConcept.trim() || (recType === 'income' ? 'Ingreso fijo' : 'Gasto fijo'),
          dayOfMonth: day,
          accountId: recAccId || prev.accounts[0]?.id,
          envelopeId: recType === 'expense' ? recEnvId || prev.envelopes[0]?.id : null,
          lastAppliedMonth: '',
        },
      ],
    }));
    setRecAmount('');
    setRecConcept('');
  };

  const executeRecurring = (rec) => {
    const monthKey = new Date().toISOString().slice(0, 7);
    const todayStr = new Date().toISOString().slice(0, 10);
    const newTx = {
      id: uid('tx'),
      type: rec.type,
      amount: rec.amount,
      concept: `${rec.concept} (Recurrente)`,
      date: todayStr,
      accountId: rec.accountId,
      envelopeId: rec.envelopeId,
    };
    setState((prev) => {
      const updated = applyTxEffect(prev, newTx, 1);
      return {
        ...updated,
        transactions: [newTx, ...updated.transactions],
        recurring: updated.recurring.map((r) =>
          r.id === rec.id ? { ...r, lastAppliedMonth: monthKey } : r
        ),
      };
    });
  };

  const applyAllRecurringMonth = () => {
    const monthKey = new Date().toISOString().slice(0, 7);
    const todayStr = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      let working = prev;
      const created = [];
      const nextRec = prev.recurring.map((r) => {
        if (r.lastAppliedMonth === monthKey) return r;
        const tx = {
          id: uid('tx'),
          type: r.type,
          amount: r.amount,
          concept: `${r.concept} (Recurrente)`,
          date: todayStr,
          accountId: r.accountId,
          envelopeId: r.envelopeId,
        };
        created.push(tx);
        working = applyTxEffect(working, tx, 1);
        return { ...r, lastAppliedMonth: monthKey };
      });
      return {
        ...working,
        transactions: [...created, ...working.transactions],
        recurring: nextRec,
      };
    });
  };

  // Month closure
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentMonthExpenses = useMemo(
    () =>
      state.transactions.filter(
        (t) => t.type === 'expense' && (t.date || '').startsWith(currentMonthStr)
      ),
    [state.transactions, currentMonthStr]
  );

  const totalBudgeted = useMemo(
    () => state.envelopes.reduce((s, e) => s + Number(e.budget || 0), 0),
    [state.envelopes]
  );

  const totalSpentCurrentMonth = useMemo(
    () => currentMonthExpenses.reduce((s, t) => s + Number(t.amount || 0), 0),
    [currentMonthExpenses]
  );

  const handleCloseMonth = (e) => {
    e.preventDefault();
    const leftoverSum = state.envelopes.reduce((s, env) => s + Number(env.balance || 0), 0);

    setState((prev) => {
      let nextUnallocated = Number(prev.unallocated || 0);
      let nextEnvelopes = prev.envelopes.map((env) => ({ ...env }));

      if (closeMode === 'reset') {
        nextEnvelopes = nextEnvelopes.map((env) => {
          if (env.isGoal && keepGoalsOnReset) return env;
          nextUnallocated += Number(env.balance || 0);
          return { ...env, balance: 0 };
        });
      } else if (closeMode === 'rollover' && autoFillOnRollover) {
        nextEnvelopes = nextEnvelopes.map((env) => {
          const needed = Math.max(0, Number(env.budget || 0) - Number(env.balance || 0));
          const take = Math.min(nextUnallocated, needed);
          nextUnallocated -= take;
          return { ...env, balance: roundMoney(Number(env.balance || 0) + take) };
        });
      }

      const closureRecord = {
        id: uid('cls'),
        month: currentMonthStr,
        mode: closeMode,
        budgeted: totalBudgeted,
        spent: totalSpentCurrentMonth,
        leftover: leftoverSum,
        closedAt: new Date().toISOString(),
      };

      return {
        ...prev,
        unallocated: roundMoney(nextUnallocated),
        envelopes: nextEnvelopes,
        monthClosures: [closureRecord, ...(prev.monthClosures || [])],
      };
    });
    setCloseMonthOpen(false);
  };

  // Backup Export / Import / Reset
  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sobresflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.envelopes) && Array.isArray(parsed.accounts)) {
          setState(normalizeState(parsed));
        }
      } catch (_) {}
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleFactoryReset = () => {
    const confirmed = window.confirm(
      '¿Seguro que quieres reiniciar a los datos de ejemplo iniciales? Se perderán tus sobres y movimientos actuales si no has exportado un JSON.'
    );
    if (!confirmed) return;
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_DATA);
  };

  // Filtered transactions
  const filteredTx = useMemo(() => {
    return state.transactions.filter((t) => {
      if (filterEnv !== 'all' && t.envelopeId !== filterEnv) return false;
      if (filterAcc !== 'all') {
        const matchesAcc =
          t.accountId === filterAcc || t.fromAccountId === filterAcc || t.toAccountId === filterAcc;
        if (!matchesAcc) return false;
      }
      if (filterDateFrom && (t.date || '') < filterDateFrom) return false;
      if (searchQ.trim()) {
        const q = searchQ.toLowerCase();
        if (!(t.concept || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [state.transactions, filterEnv, filterAcc, filterDateFrom, searchQ]);

  // Report data
  const spentByEnvelope = useMemo(() => {
    const map = {};
    currentMonthExpenses.forEach((t) => {
      if (t.envelopeId) map[t.envelopeId] = (map[t.envelopeId] || 0) + Number(t.amount || 0);
    });
    return state.envelopes.map((env) => ({
      ...env,
      spent: map[env.id] || 0,
    }));
  }, [state.envelopes, currentMonthExpenses]);

  const maxBarVal = useMemo(
    () =>
      Math.max(
        100,
        ...spentByEnvelope.map((x) => Math.max(Number(x.budget || 0), Number(x.spent || 0)))
      ),
    [spentByEnvelope]
  );

  const totalDonutSpent = useMemo(
    () => spentByEnvelope.reduce((s, x) => s + Number(x.spent || 0), 0),
    [spentByEnvelope]
  );

  const navItems = [
    { id: 'dashboard', label: 'Panel', icon: Wallet },
    { id: 'accounts', label: 'Cuentas', icon: Landmark },
    { id: 'history', label: 'Historial', icon: History },
    { id: 'recurring', label: 'Recurrentes', icon: Repeat },
    { id: 'reports', label: 'Reportes', icon: PieChart },
  ];

  const syncBadgeLabel =
    syncStatus === 'guardando'
      ? 'Guardando en nube...'
      : syncStatus === 'sincronizado'
      ? 'Nube activa'
      : syncStatus === 'sin-conexion'
      ? 'Modo local'
      : 'Conectando...';

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 pb-20 md:pb-8 transition-colors">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-lg tracking-tight">SobresFlow</span>
                <span
                  className={`hidden sm:inline-block ml-2 text-xs px-2 py-0.5 rounded-full ${
                    syncStatus === 'sincronizado'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : syncStatus === 'guardando'
                      ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {syncBadgeLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setCloseMonthOpen(true)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <CalendarRange className="w-3.5 h-3.5 text-indigo-600" />
                <span>Cerrar Mes</span>
              </button>

              <button
                type="button"
                onClick={handleExportJSON}
                title="Exportar copia JSON"
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-4 h-4" />
              </button>

              <label
                title="Importar copia JSON"
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJSON}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleFactoryReset}
                title="Reiniciar datos de fábrica"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reiniciar</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label="Cambiar tema"
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-6xl mx-auto px-4 pt-5 flex gap-6">
          {/* Desktop Sidebar */}
          <aside className="hidden md:flex flex-col w-52 shrink-0 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0 space-y-6">
            {/* Top Summary KPIs */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total en Cuentas
                </p>
                <p className="text-2xl font-bold mt-1">{eur(totalAccounts)}</p>
                {isBalanced ? (
                  <p className="text-xs mt-1 text-emerald-600">✓ Cuadre contable exacto</p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-amber-600 font-medium">
                      Diferencia: {eur(accountingDiff)}
                    </span>
                    <button
                      type="button"
                      onClick={handleReconcileUnallocated}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 font-medium inline-flex items-center gap-1"
                      title="Ajustar Dinero Sin Asignar para que cuadre con Total en Cuentas"
                    >
                      <Scale className="w-3 h-3" />
                      <span>Cuadrar Sin Asignar</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Asignado en Sobres
                </p>
                <p className="text-2xl font-bold mt-1">{eur(totalEnvelopes)}</p>
                <p className="text-xs text-slate-400 mt-1">
                  {state.envelopes.length} sobres activos
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Dinero Sin Asignar
                </p>
                <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                  {eur(unallocatedNum)}
                </p>
                <p className="text-xs text-slate-400 mt-1">Listo para repartir en sobres</p>
              </div>
            </section>

            {/* TAB 1: DASHBOARD */}
            {tab === 'dashboard' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-lg font-bold">Tus Sobres</h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={openFillEnvelopes}
                      className="px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Llenar Sobres</span>
                    </button>
                    <button
                      type="button"
                      onClick={openEnvTransfer}
                      className="px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                      <span>Transferir</span>
                    </button>
                    <button
                      type="button"
                      onClick={openCreateEnv}
                      className="px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Nuevo Sobre</span>
                    </button>
                  </div>
                </div>

                {/* Quick Filters & Sort */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs">
                    {[
                      { id: 'all', label: 'Todos' },
                      { id: 'alert', label: 'En alerta (≤20%)' },
                      { id: 'empty', label: 'Agotados (≤0€)' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setEnvFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg font-medium ${
                          envFilter === f.id
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={envSort}
                    onChange={(e) => setEnvSort(e.target.value)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="default">Orden: Predeterminado</option>
                    <option value="name">Orden: Nombre (A-Z)</option>
                    <option value="balance_asc">Orden: Menor saldo</option>
                    <option value="spent_desc">Orden: Mayor % gastado</option>
                  </select>
                </div>

                {/* Envelopes Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleEnvelopes.map((env) => {
                    const ratio =
                      env.budget > 0
                        ? Math.max(0, Math.min(100, (env.balance / env.budget) * 100))
                        : 0;
                    const barColor =
                      env.balance <= 0
                        ? 'bg-red-500'
                        : ratio <= 20
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';

                    const goalPct =
                      env.isGoal && env.goalAmount > 0
                        ? Math.max(0, Math.min(100, (env.balance / env.goalAmount) * 100))
                        : 0;

                    return (
                      <div
                        key={env.id}
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                              style={{ backgroundColor: `${env.color}20` }}
                            >
                              {env.icon}
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h3 className="font-semibold text-sm">{env.name}</h3>
                                {env.isGoal && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium flex items-center gap-0.5">
                                    <PiggyBank className="w-3 h-3" /> Meta
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">
                                Objetivo mensual: {eur(env.budget)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditEnv(env)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                              title="Editar sobre"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-baseline justify-between">
                          <span
                            className={`text-xl font-bold ${
                              env.balance < 0
                                ? 'text-red-600'
                                : env.balance === 0
                                ? 'text-red-500'
                                : ''
                            }`}
                          >
                            {eur(env.balance)}
                          </span>
                          <span className="text-xs text-slate-400">
                            {Math.round(ratio)}% del objetivo
                          </span>
                        </div>

                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${barColor}`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>

                        {env.isGoal && Number(env.goalAmount) > 0 && (
                          <div className="pt-1 space-y-1">
                            <div className="flex justify-between text-[11px] text-blue-600 dark:text-blue-400">
                              <span>Meta ahorro: {eur(env.goalAmount)}</span>
                              <span>{goalPct.toFixed(0)}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-blue-100 dark:bg-blue-950 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-blue-500"
                                style={{ width: `${goalPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* TAB 2: ACCOUNTS */}
            {tab === 'accounts' && (
              <section className="space-y-4">
                <h1 className="text-lg font-bold">Cuentas y Cuadre Contable</h1>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {state.accounts.map((acc) => {
                    const isEditing = editingAccId === acc.id;
                    return (
                      <div
                        key={acc.id}
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        {isEditing ? (
                          <form onSubmit={handleSaveEditAccount} className="space-y-2 text-sm">
                            <input
                              type="text"
                              required
                              value={editAccName}
                              onChange={(e) => setEditAccName(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                            />
                            <select
                              value={editAccType}
                              onChange={(e) => setEditAccType(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            >
                              <option value="bank">Bancaria</option>
                              <option value="cash">Efectivo</option>
                              <option value="credit">Tarjeta de Crédito</option>
                            </select>
                            <input
                              type="number"
                              step="0.01"
                              value={editAccBalance}
                              onChange={(e) => setEditAccBalance(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
                            />
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              {state.accounts.length > 1 ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAccount(acc.id)}
                                  className="px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Eliminar</span>
                                </button>
                              ) : (
                                <span />
                              )}
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingAccId(null)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium"
                                >
                                  Guardar
                                </button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs uppercase tracking-wider text-slate-400">
                                  {acc.type === 'bank'
                                    ? 'Cuenta Bancaria'
                                    : acc.type === 'cash'
                                    ? 'Efectivo'
                                    : 'Tarjeta Crédito'}
                                </p>
                                <h3 className="font-semibold mt-0.5">{acc.name}</h3>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditAccount(acc)}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                                  title="Editar cuenta"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <p
                              className={`text-xl font-bold pt-1 ${
                                acc.balance < 0 ? 'text-red-500' : ''
                              }`}
                            >
                              {eur(acc.balance)}
                            </p>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleAddAccount}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 items-end"
                >
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-xs text-slate-500 mb-1">Nombre de cuenta</label>
                    <input
                      type="text"
                      value={accName}
                      onChange={(e) => setAccName(e.target.value)}
                      placeholder="Ej. Cuenta Ahorro"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Tipo</label>
                    <select
                      value={accType}
                      onChange={(e) => setAccType(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="bank">Bancaria</option>
                      <option value="cash">Efectivo</option>
                      <option value="credit">Tarjeta de Crédito</option>
                    </select>
                  </div>
                  <div className="w-36">
                    <label className="block text-xs text-slate-500 mb-1">Saldo inicial (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={accBalance}
                      onChange={(e) => setAccBalance(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                  >
                    Añadir cuenta
                  </button>
                </form>
              </section>
            )}

            {/* TAB 3: HISTORY */}
            {tab === 'history' && (
              <section className="space-y-4">
                <h1 className="text-lg font-bold">Historial de Transacciones</h1>

                <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="Buscar concepto..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <select
                    value={filterEnv}
                    onChange={(e) => setFilterEnv(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="all">Todos los sobres</option>
                    {state.envelopes.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.icon} {e.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterAcc}
                    onChange={(e) => setFilterAcc(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="all">Todas las cuentas</option>
                    {state.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTx.length === 0 && (
                    <p className="p-6 text-center text-sm text-slate-400">
                      No hay movimientos con estos filtros.
                    </p>
                  )}
                  {filteredTx.map((tx) => {
                    const env = state.envelopes.find((e) => e.id === tx.envelopeId);
                    return (
                      <div key={tx.id} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{tx.concept}</p>
                          <p className="text-xs text-slate-400">
                            {tx.date} ·{' '}
                            {tx.type === 'income'
                              ? 'Ingreso → Sin asignar'
                              : tx.type === 'transfer'
                              ? 'Traspaso entre cuentas'
                              : `${env ? `${env.icon} ${env.name}` : 'Sin sobre'}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-bold text-sm ${
                              tx.type === 'income'
                                ? 'text-emerald-600'
                                : tx.type === 'transfer'
                                ? 'text-blue-600'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                            {eur(tx.amount)}
                          </span>
                          {tx.type !== 'transfer' && (
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                              title="Editar"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteTx(tx.id)}
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* TAB 4: RECURRING */}
            {tab === 'recurring' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-lg font-bold">Transacciones Recurrentes</h1>
                  <button
                    type="button"
                    onClick={applyAllRecurringMonth}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium"
                  >
                    Aplicar recurrentes del mes
                  </button>
                </div>

                <form
                  onSubmit={handleAddRecurring}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Tipo</label>
                    <select
                      value={recType}
                      onChange={(e) => setRecType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="expense">Gasto fijo</option>
                      <option value="income">Ingreso fijo</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Concepto</label>
                    <input
                      type="text"
                      value={recConcept}
                      onChange={(e) => setRecConcept(e.target.value)}
                      placeholder="Ej. Gimnasio"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Importe (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  {recType === 'expense' && (
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Sobre</label>
                      <select
                        value={recEnvId}
                        onChange={(e) => setRecEnvId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      >
                        {state.envelopes.map((env) => (
                          <option key={env.id} value={env.id}>
                            {env.icon} {env.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 text-white text-sm font-medium"
                  >
                    Añadir regla
                  </button>
                </form>

                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {state.recurring.map((rec) => (
                    <div key={rec.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-sm">{rec.concept}</p>
                        <p className="text-xs text-slate-400">
                          Día {rec.dayOfMonth} · {rec.type === 'income' ? 'Ingreso' : 'Gasto'} ·{' '}
                          {eur(rec.amount)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => executeRecurring(rec)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20 text-xs font-medium"
                      >
                        Registrar ahora
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 5: REPORTS */}
            {tab === 'reports' && (
              <section className="space-y-6">
                <h1 className="text-lg font-bold">Reportes del Mes ({currentMonthStr})</h1>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Budget vs Spent */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                    <h2 className="font-semibold text-sm">Presupuestado vs. Gastado</h2>
                    <div className="space-y-3">
                      {spentByEnvelope.map((item) => {
                        const bPct = Math.min(
                          100,
                          (Number(item.budget || 0) / maxBarVal) * 100
                        );
                        const sPct = Math.min(
                          100,
                          (Number(item.spent || 0) / maxBarVal) * 100
                        );
                        return (
                          <div key={item.id} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>
                                {item.icon} {item.name}
                              </span>
                              <span>
                                Gastado: <strong>{eur(item.spent)}</strong> / Obj:{' '}
                                {eur(item.budget)}
                              </span>
                            </div>
                            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-slate-300 dark:bg-slate-600"
                                style={{ width: `${bPct}%` }}
                              />
                            </div>
                            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${sPct}%`,
                                  backgroundColor: item.color || '#10b981',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Donut Distribution */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                    <h2 className="font-semibold text-sm">Distribución de Gastos por Sobre</h2>
                    <div className="flex flex-col sm:flex-row items-center gap-6">
                      <svg viewBox="0 0 120 120" className="w-36 h-36 shrink-0">
                        {(() => {
                          let accPct = 0;
                          const r = 42;
                          const circ = 2 * Math.PI * r;
                          if (totalDonutSpent <= 0) {
                            return (
                              <circle
                                cx="60"
                                cy="60"
                                r={r}
                                fill="none"
                                stroke="#cbd5e1"
                                strokeWidth="14"
                              />
                            );
                          }
                          return spentByEnvelope
                            .filter((x) => x.spent > 0)
                            .map((x) => {
                              const frac = x.spent / totalDonutSpent;
                              const dash = frac * circ;
                              const offset = -accPct * circ;
                              accPct += frac;
                              return (
                                <circle
                                  key={x.id}
                                  cx="60"
                                  cy="60"
                                  r={r}
                                  fill="none"
                                  stroke={x.color || '#10b981'}
                                  strokeWidth="14"
                                  strokeDasharray={`${dash} ${circ}`}
                                  strokeDashoffset={offset}
                                  transform="rotate(-90 60 60)"
                                />
                              );
                            });
                        })()}
                        <text
                          x="60"
                          y="63"
                          textAnchor="middle"
                          className="fill-slate-800 dark:fill-slate-100 text-[11px] font-bold"
                        >
                          {eur(totalDonutSpent)}
                        </text>
                      </svg>

                      <div className="flex-1 w-full space-y-2 text-xs">
                        {spentByEnvelope.map((x) => {
                          const pct =
                            totalDonutSpent > 0
                              ? ((x.spent / totalDonutSpent) * 100).toFixed(1)
                              : '0.0';
                          return (
                            <div key={x.id} className="flex items-center justify-between">
                              <span className="flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: x.color || '#10b981' }}
                                />
                                {x.name}
                              </span>
                              <span className="font-medium">
                                {eur(x.spent)} ({pct}%)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Month closures history */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <h2 className="font-semibold text-sm">Historial de Cierres Mensuales</h2>
                  {(state.monthClosures || []).length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Aún no se ha registrado ningún cierre mensual.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {state.monthClosures.map((c) => (
                        <div key={c.id} className="py-2 flex flex-wrap justify-between gap-2">
                          <span className="font-medium">
                            Mes {c.month} ·{' '}
                            {c.mode === 'rollover'
                              ? 'Acumular (Rollover)'
                              : 'Reset a Sin Asignar'}
                          </span>
                          <span>
                            Gastado: {eur(c.spent)} · Sobrante previo: {eur(c.leftover)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>

        {/* Floating Action Button */}
        <button
          type="button"
          onClick={() => openNewTx('expense')}
          className="fixed bottom-20 md:bottom-6 right-5 z-30 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center gap-2 text-sm font-semibold"
        >
          <Plus className="w-5 h-5" />
          <span>Añadir Transacción</span>
        </button>

        {/* Mobile Bottom Nav */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-around py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center px-2 py-1 rounded-lg text-[11px] ${
                  active ? 'text-emerald-600 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* MODAL 1: ADD / EDIT TRANSACTION */}
        {txModalOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveTx}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">
                  {editingTxId ? 'Editar Transacción' : 'Nueva Transacción'}
                </h2>
                <button type="button" onClick={() => setTxModalOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!editingTxId && (
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium">
                  {[
                    { id: 'expense', label: 'Gasto' },
                    { id: 'income', label: 'Ingreso' },
                    { id: 'account_transfer', label: 'Traspaso Cuentas' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTxMode(m.id)}
                      className={`py-1.5 rounded-lg ${
                        txMode === m.id ? 'bg-white dark:bg-slate-900 shadow-sm' : ''
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Importe (€)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    Concepto / Comercio / Fuente
                  </label>
                  <input
                    type="text"
                    value={txConcept}
                    onChange={(e) => setTxConcept(e.target.value)}
                    placeholder="Ej. Supermercado"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>

                {txMode === 'account_transfer' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Cuenta origen</label>
                      <select
                        value={txAccountId}
                        onChange={(e) => setTxAccountId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {state.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Cuenta destino</label>
                      <select
                        value={txToAccountId}
                        onChange={(e) => setTxToAccountId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {state.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        {txMode === 'income' ? 'Cuenta destino' : 'Cuenta de origen'}
                      </label>
                      <select
                        value={txAccountId}
                        onChange={(e) => setTxAccountId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {state.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({eur(a.balance)})
                          </option>
                        ))}
                      </select>
                    </div>

                    {txMode === 'expense' && (
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">Sobre afectado</label>
                        <select
                          value={txEnvelopeId}
                          onChange={(e) => setTxEnvelopeId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {state.envelopes.map((env) => (
                            <option key={env.id} value={env.id}>
                              {env.icon} {env.name} ({eur(env.balance)})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 2: FILL ENVELOPES */}
        {fillModalOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={submitFillEnvelopes}
              className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-base">Llenar Sobres</h2>
                  <p className="text-xs text-slate-500">
                    Disponible sin asignar:{' '}
                    <strong className="text-emerald-600">{eur(state.unallocated)}</strong>
                  </p>
                </div>
                <button type="button" onClick={() => setFillModalOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={fillByBudget}
                className="w-full py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20"
              >
                Llenar según presupuesto objetivo
              </button>

              <div className="space-y-2.5">
                {state.envelopes.map((env) => (
                  <div key={env.id} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {env.icon} {env.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        Actual: {eur(env.balance)} · Obj: {eur(env.budget)}
                      </p>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={fillAmounts[env.id] || ''}
                      onChange={(e) =>
                        setFillAmounts((prev) => ({ ...prev, [env.id]: e.target.value }))
                      }
                      placeholder="0.00"
                      className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-right"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFillModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                >
                  Aplicar asignación
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 3: ENVELOPE TRANSFER */}
        {envTransferOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={submitEnvTransfer}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Transferencia entre Sobres</h2>
                <button type="button" onClick={() => setEnvTransferOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Desde sobre</label>
                  <select
                    value={fromEnvId}
                    onChange={(e) => setFromEnvId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {state.envelopes.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.icon} {e.name} ({eur(e.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Hacia sobre</label>
                  <select
                    value={toEnvId}
                    onChange={(e) => setToEnvId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {state.envelopes.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.icon} {e.name} ({eur(e.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Importe a mover (€)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={envTransferAmt}
                    onChange={(e) => setEnvTransferAmt(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEnvTransferOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                >
                  Mover saldo
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 4: CREATE / EDIT ENVELOPE */}
        {envFormOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={submitEnvForm}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">
                  {editingEnvId ? 'Editar Sobre' : 'Nuevo Sobre'}
                </h2>
                <button type="button" onClick={() => setEnvFormOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Nombre del sobre</label>
                  <input
                    type="text"
                    required
                    value={envName}
                    onChange={(e) => setEnvName(e.target.value)}
                    placeholder="Ej. Transporte"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    Presupuesto mensual objetivo (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={envBudget}
                    onChange={(e) => setEnvBudget(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 mb-1">Icono</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setEnvIcon(ic)}
                        className={`w-9 h-9 rounded-xl border text-lg flex items-center justify-center ${
                          envIcon === ic
                            ? 'border-emerald-600 bg-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-500 mb-1">Color</label>
                  <div className="flex gap-2">
                    {COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setEnvColor(col)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center ${
                          envColor === col
                            ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white'
                            : ''
                        }`}
                        style={{ backgroundColor: col }}
                      >
                        {envColor === col && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs pt-1">
                  <input
                    type="checkbox"
                    checked={envIsGoal}
                    onChange={(e) => setEnvIsGoal(e.target.checked)}
                  />
                  <span>Es un sobre de ahorro / meta (Sinking Fund)</span>
                </label>

                {envIsGoal && (
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">
                      Importe de meta objetivo (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={envGoalAmount}
                      onChange={(e) => setEnvGoalAmount(e.target.value)}
                      placeholder="1000.00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {editingEnvId ? (
                  <button
                    type="button"
                    onClick={() => deleteEnvelope(editingEnvId)}
                    className="px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar sobre</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEnvFormOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                  >
                    Guardar sobre
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 5: MONTH CLOSURE */}
        {closeMonthOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={handleCloseMonth}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Cierre / Reinicio Mensual</h2>
                <button type="button" onClick={() => setCloseMonthOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1">
                <p>
                  Objetivo total del mes: <strong>{eur(totalBudgeted)}</strong>
                </p>
                <p>
                  Gastado este mes: <strong>{eur(totalSpentCurrentMonth)}</strong>
                </p>
                <p>
                  Saldo actual en sobres: <strong>{eur(totalEnvelopes)}</strong>
                </p>
              </div>

              <div className="space-y-2 text-sm">
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="closeMode"
                    checked={closeMode === 'rollover'}
                    onChange={() => setCloseMode('rollover')}
                    className="mt-1"
                  />
                  <div>
                    <p className="font-medium">Acumular sobrantes (Rollover)</p>
                    <p className="text-xs text-slate-500">Mantiene el saldo actual en cada sobre.</p>
                  </div>
                </label>

                {closeMode === 'rollover' && (
                  <label className="flex items-center gap-2 pl-6 text-xs">
                    <input
                      type="checkbox"
                      checked={autoFillOnRollover}
                      onChange={(e) => setAutoFillOnRollover(e.target.checked)}
                    />
                    <span>Completar hasta presupuesto objetivo desde Sin Asignar</span>
                  </label>
                )}

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="closeMode"
                    checked={closeMode === 'reset'}
                    onChange={() => setCloseMode('reset')}
                    className="mt-1"
                  />
                  <div>
                    <p className="font-medium">Devolver sobrantes a "Sin asignar" (Reset)</p>
                    <p className="text-xs text-slate-500">
                      Pone a 0 el saldo de sobres y lo pasa al fondo común.
                    </p>
                  </div>
                </label>

                {closeMode === 'reset' && (
                  <label className="flex items-center gap-2 pl-6 text-xs">
                    <input
                      type="checkbox"
                      checked={keepGoalsOnReset}
                      onChange={(e) => setKeepGoalsOnReset(e.target.checked)}
                    />
                    <span>Conservar intacto el saldo de sobres de Ahorro / Meta</span>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCloseMonthOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  Confirmar cierre
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}