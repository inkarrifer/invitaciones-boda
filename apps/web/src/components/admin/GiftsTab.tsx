import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  Gift,
  ImagePlus,
  Landmark,
  Pencil,
  Plus,
  Receipt,
  Save,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  commitGiftsImport,
  createAdminGiftItem,
  createAdminPaymentMethod,
  deleteAdminContribution,
  deleteAdminGiftItem,
  deleteAdminGiftItemImage,
  deleteAdminPaymentMethod,
  deleteAdminPaymentMethodQr,
  downloadAdminContributionsCsv,
  downloadGiftsImportTemplate,
  fetchAdminContributionReceiptBlob,
  fetchAdminContributions,
  fetchAdminGiftRegistry,
  formatMoney,
  previewGiftsImport,
  reorderAdminPaymentMethods,
  reviewAdminContribution,
  updateAdminGiftItem,
  updateAdminGiftRegistry,
  updateAdminPaymentMethod,
  uploadAdminGiftItemImage,
  uploadAdminPaymentMethodQr,
  type AdminContributionItem,
  type AdminContributionsResponse,
  type AdminGiftItem,
  type AdminGiftPaymentMethod,
  type AdminGiftRegistryResponse,
  type ContributionStatus,
  type CurrencyCode,
  type GiftImportRowData,
  type GiftVisibility,
  type PaymentMethodType,
  type UserRole,
} from '../../lib/api';
import { BulkImportModal } from './BulkImportModal';

interface GiftsTabProps {
  eventSlug: string;
  userRole: UserRole;
}

type SubTab = 'items' | 'methods' | 'contributions';

const STATUS_BADGE: Record<
  ContributionStatus,
  { label: string; className: string }
> = {
  APPROVED: {
    label: 'Aprobado',
    className: 'bg-emerald-100 text-emerald-700',
  },
  PENDING_VERIFICATION: {
    label: 'En verificación',
    className: 'bg-amber-100 text-amber-800',
  },
  REJECTED: { label: 'Rechazado', className: 'bg-rose-100 text-rose-700' },
  INITIATED: { label: 'Iniciado', className: 'bg-slate-100 text-slate-600' },
  CANCELLED: { label: 'Cancelado', className: 'bg-stone-200 text-stone-600' },
};

const VISIBILITY_LABEL: Record<GiftVisibility, string> = {
  ALL: 'Civil y Religiosa',
  CIVIL: 'Solo Civil',
  RELIGIOUS: 'Solo Religiosa',
};

const DEFAULT_GIFT_CATEGORIES = [
  'Hogar',
  'Electrodomésticos',
  'Cocina',
  'Dormitorio',
  'Decoración',
  'Muebles',
  'Luna de miel',
  'Experiencias',
  'Tecnología',
  'Bienestar',
  'Otros',
];

const ADD_CATEGORY_VALUE = '__ADD_NEW_CATEGORY__';

function normalizeCategoryKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60 * 1000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function GiftsTab({ eventSlug, userRole }: GiftsTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('items');
  const [registryData, setRegistryData] =
    useState<AdminGiftRegistryResponse | null>(null);
  const [contribData, setContribData] =
    useState<AdminContributionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Registry settings form
  const [regName, setRegName] = useState('');
  const [regCurrency, setRegCurrency] = useState<CurrencyCode>('PEN');
  const [regAccepting, setRegAccepting] = useState(true);
  const [regClosesAt, setRegClosesAt] = useState('');
  const [regTtl, setRegTtl] = useState(24);
  const [savingReg, setSavingReg] = useState(false);

  // Gift item form
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showItemForm, setShowItemForm] = useState(false);
  const [showGiftImportModal, setShowGiftImportModal] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryDraft, setNewCategoryDraft] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>('PEN');
  const [itemVisibility, setItemVisibility] = useState<GiftVisibility>('ALL');
  const [itemAllowPartial, setItemAllowPartial] = useState(true);
  const [itemMinContrib, setItemMinContrib] = useState('');
  const [itemAllowOverfund, setItemAllowOverfund] = useState(false);
  const [itemIsFree, setItemIsFree] = useState(false);
  const [itemActive, setItemActive] = useState(true);
  const [itemDeadlineAt, setItemDeadlineAt] = useState('');
  const [itemImageFile, setItemImageFile] = useState<File | null>(null);
  const [itemImagePreview, setItemImagePreview] = useState<string | null>(null);
  const [savingItem, setSavingItem] = useState(false);

  // Payment method form
  const [editingMethodId, setEditingMethodId] = useState<string | null>(null);
  const [showMethodForm, setShowMethodForm] = useState(false);
  const [pmType, setPmType] = useState<PaymentMethodType>('YAPE');
  const [pmLabel, setPmLabel] = useState('');
  const [pmCurrency, setPmCurrency] = useState<CurrencyCode>('PEN');
  const [pmHolder, setPmHolder] = useState('');
  const [pmPhone, setPmPhone] = useState('');
  const [pmBank, setPmBank] = useState('');
  const [pmAccount, setPmAccount] = useState('');
  const [pmCci, setPmCci] = useState('');
  const [pmInstructions, setPmInstructions] = useState('');
  const [pmActive, setPmActive] = useState(true);
  const [savingMethod, setSavingMethod] = useState(false);

  // Contributions filters & receipt preview
  const [filterScope, setFilterScope] = useState<'registry' | 'event'>(
    'registry',
  );
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterMethod, setFilterMethod] = useState<string>('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<{
    url: string;
    isPdf: boolean;
    title: string;
  } | null>(null);

  const loadRegistry = useCallback(async () => {
    try {
      const data = await fetchAdminGiftRegistry(eventSlug);
      setRegistryData(data);
      setRegName(data.registry.name);
      setRegCurrency(data.registry.defaultCurrency);
      setRegAccepting(data.registry.acceptingContributions);
      setRegClosesAt(toDatetimeLocalValue(data.registry.closesAt));
      setRegTtl(data.registry.reservationTtlHours);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error cargando mesa de regalos',
      );
    }
  }, [eventSlug]);

  const loadContributions = useCallback(async () => {
    try {
      const data = await fetchAdminContributions(eventSlug, {
        scope: filterScope,
        status: (filterStatus || undefined) as ContributionStatus | undefined,
        methodType: (filterMethod || undefined) as PaymentMethodType | undefined,
      });
      setContribData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando aportes');
    }
  }, [eventSlug, filterScope, filterStatus, filterMethod]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([loadRegistry(), loadContributions()]).finally(() =>
      setLoading(false),
    );
  }, [loadRegistry, loadContributions]);

  useEffect(() => {
    return () => {
      if (receiptPreview?.url) URL.revokeObjectURL(receiptPreview.url);
    };
  }, [receiptPreview]);

  function showSuccess(msg: string) {
    setError(null);
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3500);
  }

  // Registry settings handler
  async function handleSaveRegistry(e: React.FormEvent) {
    e.preventDefault();
    setSavingReg(true);
    setError(null);
    try {
      await updateAdminGiftRegistry(eventSlug, {
        name: regName.trim(),
        defaultCurrency: regCurrency,
        acceptingContributions: regAccepting,
        closesAt: regClosesAt ? new Date(regClosesAt).toISOString() : null,
        reservationTtlHours: Number(regTtl) || 24,
      });
      await loadRegistry();
      showSuccess('Configuración de la mesa guardada.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar configuración',
      );
    } finally {
      setSavingReg(false);
    }
  }

  function getAvailableCategories(): string[] {
    const map = new Map<string, string>();
    const addUnique = (raw: string | null | undefined) => {
      const cleaned = raw?.trim();
      if (!cleaned) return;
      const key = normalizeCategoryKey(cleaned);
      if (!map.has(key)) map.set(key, cleaned);
    };
    DEFAULT_GIFT_CATEGORIES.forEach(addUnique);
    (registryData?.items ?? []).forEach((it) => addUnique(it.category));
    customCategories.forEach(addUnique);
    addUnique(itemCategory);
    return Array.from(map.values());
  }

  function handleConfirmNewCategory() {
    const cleaned = newCategoryDraft.trim();
    if (!cleaned) {
      setAddingCategory(false);
      return;
    }
    const available = getAvailableCategories();
    const existing = available.find(
      (cat) => normalizeCategoryKey(cat) === normalizeCategoryKey(cleaned),
    );
    if (existing) {
      setItemCategory(existing);
    } else {
      setCustomCategories((prev) => [...prev, cleaned]);
      setItemCategory(cleaned);
    }
    setNewCategoryDraft('');
    setAddingCategory(false);
  }

  // Gift Item CRUD
  function startNewItem(free = false) {
    setEditingItemId(null);
    setItemTitle(free ? 'Lluvia de sobres' : '');
    setItemDesc(
      free
        ? 'Tu cariño y compañía son nuestro mejor regalo. Si deseas aportar libremente, puedes hacerlo aquí.'
        : '',
    );
    setItemCategory(free ? '' : 'Hogar');
    setAddingCategory(false);
    setNewCategoryDraft('');
    setItemPrice(free ? '0' : '');
    setItemCurrency(regCurrency);
    setItemVisibility('ALL');
    setItemAllowPartial(true);
    setItemMinContrib('');
    setItemAllowOverfund(free);
    setItemIsFree(free);
    setItemActive(true);
    setItemDeadlineAt('');
    setItemImageFile(null);
    setItemImagePreview(null);
    setShowItemForm(true);
  }

  function startEditItem(item: AdminGiftItem) {
    setEditingItemId(item.id);
    setItemTitle(item.title);
    setItemDesc(item.description ?? '');
    setItemCategory(item.category ?? '');
    setAddingCategory(false);
    setNewCategoryDraft('');
    setItemPrice(String(item.price));
    setItemCurrency(item.currency);
    setItemVisibility(item.visibleIn);
    setItemAllowPartial(item.allowPartial);
    setItemMinContrib(
      item.minContribution !== null ? String(item.minContribution) : '',
    );
    setItemAllowOverfund(item.allowOverfund);
    setItemIsFree(item.isFreeAmount);
    setItemActive(item.isActive);
    setItemDeadlineAt(
      item.deadlineAt
        ? (() => {
            const d = new Date(item.deadlineAt);
            const off = d.getTimezoneOffset() * 60 * 1000;
            return new Date(d.getTime() - off).toISOString().slice(0, 16);
          })()
        : '',
    );
    setItemImageFile(null);
    setItemImagePreview(item.imageUrl ?? null);
    setShowItemForm(true);
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    setSavingItem(true);
    setError(null);
    const payload = {
      title: itemTitle.trim(),
      description: itemDesc.trim() || null,
      category: itemCategory.trim() || null,
      price: itemIsFree ? '0' : itemPrice.trim(),
      currency: itemCurrency,
      visibleIn: itemVisibility,
      allowPartial: itemIsFree ? true : itemAllowPartial,
      minContribution:
        !itemIsFree && itemAllowPartial && itemMinContrib.trim()
          ? itemMinContrib.trim()
          : null,
      allowOverfund: itemIsFree ? true : itemAllowOverfund,
      isFreeAmount: itemIsFree,
      deadlineAt: itemDeadlineAt
        ? new Date(itemDeadlineAt).toISOString()
        : null,
      isActive: itemActive,
    };

    try {
      if (editingItemId) {
        await updateAdminGiftItem(editingItemId, payload);
        if (itemImageFile) {
          await uploadAdminGiftItemImage(editingItemId, itemImageFile);
        }
        showSuccess('Regalo actualizado.');
      } else {
        const created = await createAdminGiftItem(eventSlug, payload);
        if (itemImageFile && created?.id) {
          await uploadAdminGiftItemImage(created.id, itemImageFile);
        }
        showSuccess('Regalo agregado.');
      }
      setShowItemForm(false);
      setEditingItemId(null);
      setItemImageFile(null);
      setItemImagePreview(null);
      await loadRegistry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando regalo');
    } finally {
      setSavingItem(false);
    }
  }

  async function handleDeleteItem(item: AdminGiftItem) {
    if (!window.confirm(`¿Eliminar "${item.title}"?`)) return;
    setError(null);
    try {
      await deleteAdminGiftItem(item.id);
      await loadRegistry();
      showSuccess('Regalo eliminado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando regalo');
    }
  }

  async function handleUploadItemImage(itemId: string, file: File) {
    setError(null);
    try {
      await uploadAdminGiftItemImage(itemId, file);
      await loadRegistry();
      showSuccess('Imagen del regalo actualizada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo imagen');
    }
  }

  // Payment method CRUD
  function startNewMethod(type: PaymentMethodType = 'YAPE') {
    setEditingMethodId(null);
    setPmType(type);
    setPmLabel(
      type === 'YAPE'
        ? 'Yape'
        : type === 'PLIN'
          ? 'Plin'
          : type === 'CARD_GATEWAY'
            ? 'Tarjeta (Mercado Pago)'
            : 'Transferencia bancaria',
    );
    setPmCurrency('PEN');
    setPmHolder('');
    setPmPhone('');
    setPmBank('');
    setPmAccount('');
    setPmCci('');
    setPmInstructions('');
    setPmActive(true);
    setShowMethodForm(true);
  }

  function startEditMethod(pm: AdminGiftPaymentMethod) {
    setEditingMethodId(pm.id);
    setPmType(pm.type);
    setPmLabel(pm.label);
    setPmCurrency(pm.currency ?? 'PEN');
    setPmHolder(pm.accountHolder ?? '');
    setPmPhone(pm.phoneNumber ?? '');
    setPmBank(pm.bankName ?? '');
    setPmAccount(pm.accountNumber ?? '');
    setPmCci(pm.cci ?? '');
    setPmInstructions(pm.instructions ?? '');
    setPmActive(pm.isActive);
    setShowMethodForm(true);
  }

  async function handleSaveMethod(e: React.FormEvent) {
    e.preventDefault();
    setSavingMethod(true);
    setError(null);
    const payload = editingMethodId
      ? {
          type: pmType,
          label: pmLabel.trim(),
          currency: pmType === 'CARD_GATEWAY' ? null : pmCurrency,
          accountHolder:
            pmType === 'CARD_GATEWAY' ? null : pmHolder.trim() || null,
          phoneNumber:
            pmType === 'YAPE' || pmType === 'PLIN'
              ? pmPhone.trim() || null
              : null,
          bankName: pmType === 'BANK_TRANSFER' ? pmBank.trim() || null : null,
          accountNumber:
            pmType === 'BANK_TRANSFER' ? pmAccount.trim() || null : null,
          cci: pmType === 'BANK_TRANSFER' ? pmCci.trim() || null : null,
          provider:
            pmType === 'CARD_GATEWAY' ? ('MERCADOPAGO_PRO' as const) : null,
          instructions: pmInstructions.trim() || null,
          isActive: pmActive,
        }
      : {
          type: pmType,
          label: pmLabel.trim(),
          ...(pmType !== 'CARD_GATEWAY' ? { currency: pmCurrency } : {}),
          ...(pmType !== 'CARD_GATEWAY' && pmHolder.trim()
            ? { accountHolder: pmHolder.trim() }
            : {}),
          ...((pmType === 'YAPE' || pmType === 'PLIN') && pmPhone.trim()
            ? { phoneNumber: pmPhone.trim() }
            : {}),
          ...(pmType === 'BANK_TRANSFER' && pmBank.trim()
            ? { bankName: pmBank.trim() }
            : {}),
          ...(pmType === 'BANK_TRANSFER' && pmAccount.trim()
            ? { accountNumber: pmAccount.trim() }
            : {}),
          ...(pmType === 'BANK_TRANSFER' && pmCci.trim()
            ? { cci: pmCci.trim() }
            : {}),
          ...(pmType === 'CARD_GATEWAY'
            ? { provider: 'MERCADOPAGO_PRO' as const }
            : {}),
          ...(pmInstructions.trim()
            ? { instructions: pmInstructions.trim() }
            : {}),
          isActive: pmActive,
        };

    try {
      if (editingMethodId) {
        await updateAdminPaymentMethod(editingMethodId, payload);
        showSuccess('Método de pago actualizado.');
      } else {
        await createAdminPaymentMethod(eventSlug, payload);
        showSuccess('Método de pago agregado.');
      }
      setShowMethodForm(false);
      setEditingMethodId(null);
      await loadRegistry();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error guardando método de pago',
      );
    } finally {
      setSavingMethod(false);
    }
  }

  async function handleMoveMethod(pmId: string, direction: -1 | 1) {
    if (!registryData) return;
    const list = [...registryData.paymentMethods];
    const idx = list.findIndex((item) => item.id === pmId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;
    const temp = list[idx];
    list[idx] = list[swapIdx];
    list[swapIdx] = temp;

    setError(null);
    try {
      const reordered = await reorderAdminPaymentMethods(
        eventSlug,
        list.map((item) => item.id),
      );
      setRegistryData((prev) =>
        prev ? { ...prev, paymentMethods: reordered } : prev,
      );
      showSuccess('Orden de métodos actualizado.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error reordenando métodos',
      );
    }
  }

  async function handleDeleteMethod(pm: AdminGiftPaymentMethod) {
    if (!window.confirm(`¿Eliminar "${pm.label}"?`)) return;
    setError(null);
    try {
      await deleteAdminPaymentMethod(pm.id);
      await loadRegistry();
      showSuccess('Método eliminado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando método');
    }
  }

  async function handleUploadQr(pmId: string, file: File) {
    setError(null);
    try {
      await uploadAdminPaymentMethodQr(pmId, file);
      await loadRegistry();
      showSuccess('QR actualizado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo QR');
    }
  }

  // Review contribution
  async function handleReview(
    contrib: AdminContributionItem,
    status: 'APPROVED' | 'REJECTED',
  ) {
    setError(null);
    try {
      await reviewAdminContribution(contrib.id, {
        status,
        reviewNotes: reviewNotes.trim() || null,
      });
      setReviewingId(null);
      setReviewNotes('');
      await Promise.all([loadContributions(), loadRegistry()]);
      showSuccess(
        status === 'APPROVED'
          ? 'Aporte aprobado y sumado al progreso.'
          : 'Aporte rechazado.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error revisando aporte');
    }
  }

  async function handleOpenReceipt(contrib: AdminContributionItem) {
    setError(null);
    try {
      const blob = await fetchAdminContributionReceiptBlob(contrib.id);
      if (receiptPreview?.url) URL.revokeObjectURL(receiptPreview.url);
      const url = URL.createObjectURL(blob);
      setReceiptPreview({
        url,
        isPdf: blob.type === 'application/pdf',
        title: `${contrib.guestName} · ${formatMoney(contrib.amount, contrib.currency)}`,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo abrir el comprobante',
      );
    }
  }

  async function handleDeleteContribution(contrib: AdminContributionItem) {
    if (
      !window.confirm(
        `¿Eliminar el aporte de "${contrib.guestName}" (${formatMoney(contrib.amount, contrib.currency)})? También se borrará su comprobante si tiene uno.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deleteAdminContribution(contrib.id);
      await Promise.all([loadContributions(), loadRegistry()]);
      showSuccess('Aporte eliminado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando aporte');
    }
  }

  if (loading && !registryData) {
    return (
      <p className="text-sm text-stone-500">Cargando mesa de regalos...</p>
    );
  }

  const pendingCount = contribData?.summary.pendingCount ?? 0;

  return (
    <div className="space-y-6">
      {/* Sub-navegación */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('items')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
              subTab === 'items'
                ? 'bg-stone-800 text-white'
                : 'text-stone-600 hover:bg-[#FAF7F2]'
            }`}
          >
            <Gift className="h-3.5 w-3.5" />
            <span>Regalos ({registryData?.items.length ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('methods')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
              subTab === 'methods'
                ? 'bg-stone-800 text-white'
                : 'text-stone-600 hover:bg-[#FAF7F2]'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Métodos de pago</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('contributions')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
              subTab === 'contributions'
                ? 'bg-stone-800 text-white'
                : 'text-stone-600 hover:bg-[#FAF7F2]'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>Abonos</span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-stone-900">
                {pendingCount}
              </span>
            )}
          </button>
        </div>

        {registryData?.registry.linkedEvents && (
          <span className="text-[11px] text-stone-500">
            Compartida con:{' '}
            <strong>
              {registryData.registry.linkedEvents
                .map((e) => (e.type === 'CIVIL' ? 'Civil' : 'Religiosa'))
                .join(' + ')}
            </strong>
          </span>
        )}
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
          {error}
        </p>
      )}
      {feedback && (
        <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          {feedback}
        </p>
      )}

      {/* SUB-TAB: REGALOS */}
      {subTab === 'items' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl text-stone-800">
                Lista de Regalos
              </h2>
              <p className="text-xs text-stone-500">
                Sube artículos con precio o crea la opción de Lluvia de sobres (aporte libre).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowGiftImportModal(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#1E466E]" />
                <span>Importar Excel/CSV</span>
              </button>
              <button
                type="button"
                onClick={() => startNewItem(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Lluvia de sobres</span>
              </button>
              <button
                type="button"
                onClick={() => startNewItem(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-800 px-4 py-2 text-xs font-medium text-white hover:bg-stone-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nuevo regalo</span>
              </button>
            </div>
          </div>

          {showItemForm && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
              onClick={() => setShowItemForm(false)}
            >
              <form
                onSubmit={handleSaveItem}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
              >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl text-stone-800">
                  {editingItemId ? 'Editar regalo' : 'Agregar regalo'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowItemForm(false)}
                  className="cursor-pointer rounded-full p-1 text-stone-400 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Título *
                  </label>
                  <input
                    type="text"
                    required
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="Ej. Luna de miel en Cusco"
                    className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Categoría
                  </label>
                  {addingCategory ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        maxLength={60}
                        value={newCategoryDraft}
                        onChange={(e) => setNewCategoryDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmNewCategory();
                          } else if (e.key === 'Escape') {
                            setAddingCategory(false);
                            setNewCategoryDraft('');
                          }
                        }}
                        placeholder="Ej. Jardín / Viajes"
                        className="min-w-0 flex-1 rounded-xl border border-[#B89B72] bg-white px-3 py-2 text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleConfirmNewCategory}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-stone-800 px-3 py-2 text-xs font-medium text-white hover:bg-stone-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Usar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCategory(false);
                          setNewCategoryDraft('');
                        }}
                        aria-label="Cancelar nueva categoría"
                        className="cursor-pointer rounded-xl border border-stone-200 p-2 text-stone-500 hover:bg-stone-50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <select
                      value={itemCategory}
                      onChange={(e) => {
                        if (e.target.value === ADD_CATEGORY_VALUE) {
                          setNewCategoryDraft('');
                          setAddingCategory(true);
                        } else {
                          setItemCategory(e.target.value);
                        }
                      }}
                      className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                    >
                      <option value="">Sin categoría</option>
                      {getAvailableCategories().map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value={ADD_CATEGORY_VALUE}>
                        + Agregar otra categoría...
                      </option>
                    </select>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Foto referencial del regalo (opcional)
                  </label>
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-stone-300 bg-[#FAF7F2]/60 p-3">
                    <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-white">
                      {itemImagePreview ? (
                        <img
                          src={itemImagePreview}
                          alt="Vista previa"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Gift className="h-6 w-6 text-stone-400" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>
                          {itemImageFile
                            ? 'Cambiar imagen'
                            : itemImagePreview
                              ? 'Reemplazar foto'
                              : 'Seleccionar foto'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              if (
                                itemImagePreview &&
                                itemImagePreview.startsWith('blob:')
                              ) {
                                URL.revokeObjectURL(itemImagePreview);
                              }
                              setItemImageFile(file);
                              setItemImagePreview(URL.createObjectURL(file));
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {itemImageFile && (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              itemImagePreview &&
                              itemImagePreview.startsWith('blob:')
                            ) {
                              URL.revokeObjectURL(itemImagePreview);
                            }
                            setItemImageFile(null);
                            const existing = editingItemId
                              ? registryData?.items.find(
                                  (it) => it.id === editingItemId,
                                )?.imageUrl ?? null
                              : null;
                            setItemImagePreview(existing);
                          }}
                          className="cursor-pointer text-xs text-rose-600 hover:underline"
                        >
                          Quitar selección
                        </button>
                      )}
                      <span className="w-full text-[11px] text-stone-500">
                        JPG, PNG, WEBP o AVIF (máx. 8 MB).
                      </span>
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Descripción breve
                  </label>
                  <textarea
                    rows={2}
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Visible en
                  </label>
                  <select
                    value={itemVisibility}
                    onChange={(e) =>
                      setItemVisibility(e.target.value as GiftVisibility)
                    }
                    className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                  >
                    <option value="ALL">Boda Civil y Religiosa</option>
                    <option value="CIVIL">Solo Boda Civil</option>
                    <option value="RELIGIOUS">Solo Boda Religiosa</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Moneda
                  </label>
                  <select
                    value={itemCurrency}
                    onChange={(e) =>
                      setItemCurrency(e.target.value as CurrencyCode)
                    }
                    className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                  >
                    <option value="PEN">Soles (PEN)</option>
                    <option value="USD">Dólares (USD)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Fecha límite de aporte (opcional)
                  </label>
                  <input
                    type="datetime-local"
                    value={itemDeadlineAt}
                    onChange={(e) => setItemDeadlineAt(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                  />
                </div>

                {!itemIsFree && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-600">
                        Precio / Meta *
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        required
                        value={itemPrice}
                        onChange={(e) => setItemPrice(e.target.value)}
                        placeholder="Ej. 500"
                        className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                      />
                    </div>
                    {itemAllowPartial && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-stone-600">
                          Aporte mínimo (opcional)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={itemMinContrib}
                          onChange={(e) => setItemMinContrib(e.target.value)}
                          placeholder="Ej. 50"
                          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs text-stone-700">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={itemIsFree}
                    onChange={(e) => setItemIsFree(e.target.checked)}
                  />
                  <span>Aporte libre (Lluvia de sobres)</span>
                </label>
                {!itemIsFree && (
                  <>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={itemAllowPartial}
                        onChange={(e) => setItemAllowPartial(e.target.checked)}
                      />
                      <span>Permitir aportes parciales</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={itemAllowOverfund}
                        onChange={(e) => setItemAllowOverfund(e.target.checked)}
                      />
                      <span>Permitir superar la meta</span>
                    </label>
                  </>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={itemActive}
                    onChange={(e) => setItemActive(e.target.checked)}
                  />
                  <span>Visible en la invitación</span>
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingItem}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2.5 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingItem ? 'Guardando...' : 'Guardar regalo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowItemForm(false)}
                  className="cursor-pointer rounded-full border border-stone-200 px-4 py-2.5 text-xs text-stone-600 hover:bg-stone-50"
                >
                  Cancelar
                </button>
              </div>
              </form>
            </div>
          )}

          {registryData?.items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-sm text-stone-500">
              Aún no hay regalos cargados. Crea el primero o agrega la opción de Lluvia de sobres.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {registryData?.items.map((item) => {
                const percent =
                  !item.isFreeAmount && item.price > 0
                    ? Math.min(
                        100,
                        Math.round((item.raisedAmount / item.price) * 100),
                      )
                    : 0;
                return (
                  <div
                    key={item.id}
                    className={`flex gap-4 rounded-2xl border bg-white p-4 shadow-xs ${
                      item.isActive
                        ? 'border-stone-200'
                        : 'border-dashed border-stone-300 opacity-70'
                    }`}
                  >
                    <div className="flex w-24 shrink-0 flex-col items-center gap-1.5">
                      <div className="flex h-20 w-24 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-[#FAF7F2]">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Gift className="h-6 w-6 text-stone-400" />
                        )}
                      </div>
                      <div className="flex gap-1">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 px-2 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-[#FAF7F2]">
                          <ImagePlus className="h-3 w-3" />
                          <span>Foto</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadItemImage(item.id, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {item.imageUrl && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteAdminGiftItemImage(item.id);
                              await loadRegistry();
                            }}
                            aria-label="Quitar foto"
                            className="cursor-pointer rounded-full p-0.5 text-stone-400 hover:text-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-serif text-lg text-stone-800">
                            {item.title}
                          </h3>
                          <p className="text-[11px] text-stone-500">
                            {item.isFreeAmount
                              ? 'Aporte libre'
                              : formatMoney(item.price, item.currency)}{' '}
                            · {VISIBILITY_LABEL[item.visibleIn]}
                            {!item.isActive ? ' · Oculto' : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => startEditItem(item)}
                            aria-label="Editar"
                            className="cursor-pointer rounded-md p-1.5 text-stone-500 hover:bg-stone-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            aria-label="Eliminar"
                            className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {!item.isFreeAmount && (
                        <div className="space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                            <div
                              className="h-full rounded-full bg-[#B89B72]"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-stone-600">
                            Aprobado:{' '}
                            <strong>
                              {formatMoney(item.raisedAmount, item.currency)}
                            </strong>{' '}
                            ({percent}%)
                            {item.pendingAmount > 0 && (
                              <span className="ml-1 text-amber-700">
                                · {formatMoney(item.pendingAmount, item.currency)}{' '}
                                en verificación
                              </span>
                            )}
                          </p>
                        </div>
                      )}
                      {item.isFreeAmount && (
                        <p className="text-[11px] text-stone-600">
                          Aprobado:{' '}
                          <strong>
                            {formatMoney(item.raisedAmount, item.currency)}
                          </strong>
                          {item.pendingAmount > 0 && (
                            <span className="ml-1 text-amber-700">
                              · {formatMoney(item.pendingAmount, item.currency)}{' '}
                              en verificación
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: MÉTODOS DE PAGO */}
      {subTab === 'methods' && (
        <div className="space-y-6">
          {/* Configuración general de la mesa */}
          <form
            onSubmit={handleSaveRegistry}
            className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <h2 className="font-serif text-2xl text-stone-800">
              Configuración de la Mesa
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  Título de la sección
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  Moneda por defecto
                </label>
                <select
                  value={regCurrency}
                  onChange={(e) =>
                    setRegCurrency(e.target.value as CurrencyCode)
                  }
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                >
                  <option value="PEN">PEN (S/)</option>
                  <option value="USD">USD (US$)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  Reserva regalo único (horas)
                </label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={regTtl}
                  onChange={(e) => setRegTtl(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  Fecha de cierre automático (opcional)
                </label>
                <input
                  type="datetime-local"
                  value={regClosesAt}
                  onChange={(e) => setRegClosesAt(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-4 py-2.5 text-xs font-medium text-stone-700">
                  <input
                    type="checkbox"
                    checked={regAccepting}
                    onChange={(e) => setRegAccepting(e.target.checked)}
                  />
                  <span>Recibiendo aportes actualmente (desmarca para pausar)</span>
                </label>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingReg}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingReg ? 'Guardando...' : 'Guardar configuración'}</span>
            </button>
          </form>

          {/* Pasarela tarjeta info */}
          <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#FAF7F2] px-5 py-4 text-xs text-stone-600">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-stone-800">
                Pasarela de pagos con tarjeta (Mercado Pago Checkout Pro)
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  registryData?.gatewayConfigured
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {registryData?.gatewayConfigured
                  ? registryData.gatewayStatus?.sandbox
                    ? 'Activa (Modo Sandbox)'
                    : 'Activa (Producción)'
                  : 'Pendiente de credenciales'}
              </span>
            </div>

            {registryData?.gatewayStatus && (
              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                {[
                  {
                    name: 'MP_ACCESS_TOKEN',
                    ok: registryData.gatewayStatus.accessTokenConfigured,
                  },
                  {
                    name: 'MP_WEBHOOK_SECRET',
                    ok: registryData.gatewayStatus.webhookSecretConfigured,
                  },
                  {
                    name: 'PUBLIC_WEB_URL',
                    ok: registryData.gatewayStatus.publicWebUrlConfigured,
                  },
                  {
                    name: 'MP_PUBLIC_KEY (Bricks)',
                    ok: registryData.gatewayStatus.publicKeyConfigured,
                  },
                ].map((envItem) => (
                  <div
                    key={envItem.name}
                    className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5"
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        envItem.ok ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                    />
                    <span className="truncate font-mono text-[10px]">
                      {envItem.name}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] leading-relaxed">
              Las claves se cargan en las variables de entorno del servidor (`.env` / Coolify). Mientras falte <code>MP_ACCESS_TOKEN</code>, la opción de tarjeta permanece oculta automáticamente para los invitados. URL del webhook para Mercado Pago:{' '}
              <code className="rounded bg-white px-1.5 py-0.5 text-[10px] ring-1 ring-stone-200">
                {`${window.location.origin}${registryData?.gatewayStatus?.webhookPath || '/api/webhooks/mercadopago'}`}
              </code>
            </p>
          </div>

          {/* Lista de métodos manuales */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-xl text-stone-800">
                Yape, Plin, Cuentas Bancarias y Tarjeta
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startNewMethod('YAPE')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]"
                >
                  <Smartphone className="h-3.5 w-3.5" /> + Yape
                </button>
                <button
                  type="button"
                  onClick={() => startNewMethod('PLIN')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]"
                >
                  <Smartphone className="h-3.5 w-3.5" /> + Plin
                </button>
                <button
                  type="button"
                  onClick={() => startNewMethod('BANK_TRANSFER')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-stone-700"
                >
                  <Landmark className="h-3.5 w-3.5" /> + Transferencia
                </button>
                <button
                  type="button"
                  onClick={() => startNewMethod('CARD_GATEWAY')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#B89B72] bg-white px-3.5 py-1.5 text-xs font-medium text-[#8C7250] hover:bg-[#FAF7F2]"
                >
                  <CreditCard className="h-3.5 w-3.5" /> + Tarjeta
                </button>
              </div>
            </div>

            {showMethodForm && (
              <form
                onSubmit={handleSaveMethod}
                className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-lg text-stone-800">
                    {editingMethodId ? 'Editar método' : 'Nuevo método de pago'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowMethodForm(false)}
                    className="cursor-pointer rounded-full p-1 text-stone-400 hover:bg-stone-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-600">
                      Tipo
                    </label>
                    <select
                      value={pmType}
                      onChange={(e) =>
                        setPmType(e.target.value as PaymentMethodType)
                      }
                      className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                    >
                      <option value="YAPE">Yape</option>
                      <option value="PLIN">Plin</option>
                      <option value="BANK_TRANSFER">Transferencia bancaria</option>
                      <option value="CARD_GATEWAY">
                        Tarjeta (Mercado Pago Checkout Pro)
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-600">
                      Etiqueta visible *
                    </label>
                    <input
                      type="text"
                      required
                      value={pmLabel}
                      onChange={(e) => setPmLabel(e.target.value)}
                      placeholder="Ej. Yape - Yeni / BCP Soles"
                      className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                    />
                  </div>
                  {pmType !== 'CARD_GATEWAY' && (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-stone-600">
                          Moneda
                        </label>
                        <select
                          value={pmCurrency}
                          onChange={(e) =>
                            setPmCurrency(e.target.value as CurrencyCode)
                          }
                          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                        >
                          <option value="PEN">Soles (PEN)</option>
                          <option value="USD">Dólares (USD)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-stone-600">
                          Titular
                        </label>
                        <input
                          type="text"
                          value={pmHolder}
                          onChange={(e) => setPmHolder(e.target.value)}
                          placeholder="Nombre completo del titular"
                          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                        />
                      </div>
                    </>
                  )}

                  {(pmType === 'YAPE' || pmType === 'PLIN') && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-600">
                        Número celular
                      </label>
                      <input
                        type="text"
                        value={pmPhone}
                        onChange={(e) => setPmPhone(e.target.value)}
                        placeholder="999 888 777"
                        className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                      />
                    </div>
                  )}

                  {pmType === 'BANK_TRANSFER' && (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-stone-600">
                          Banco
                        </label>
                        <input
                          type="text"
                          value={pmBank}
                          onChange={(e) => setPmBank(e.target.value)}
                          placeholder="BCP / BBVA / Interbank / Scotiabank"
                          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-stone-600">
                          Número de cuenta
                        </label>
                        <input
                          type="text"
                          value={pmAccount}
                          onChange={(e) => setPmAccount(e.target.value)}
                          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-stone-600">
                          CCI (interbancario)
                        </label>
                        <input
                          type="text"
                          value={pmCci}
                          onChange={(e) => setPmCci(e.target.value)}
                          className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                        />
                      </div>
                    </>
                  )}

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-stone-600">
                      Instrucciones adicionales (opcional)
                    </label>
                    <input
                      type="text"
                      value={pmInstructions}
                      onChange={(e) => setPmInstructions(e.target.value)}
                      placeholder="Ej. Para montos mayores a S/ 500 usa transferencia CCI."
                      className="w-full rounded-xl border border-stone-200 bg-[#FAF7F2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#B89B72] focus:bg-white"
                    />
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-stone-700">
                  <input
                    type="checkbox"
                    checked={pmActive}
                    onChange={(e) => setPmActive(e.target.checked)}
                  />
                  <span>Activo para invitados</span>
                </label>

                {error && (
                  <p className="rounded-xl bg-rose-50 px-4 py-2 text-xs text-rose-600">
                    {error}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingMethod}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-800 px-5 py-2 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{savingMethod ? 'Guardando...' : 'Guardar método'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMethodForm(false)}
                    className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600 hover:bg-stone-50"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {(registryData?.paymentMethods.length ?? 0) > 1 && (
              <p className="text-[11px] text-stone-500">
                Usa las flechas <strong>↑ / ↓</strong> para elegir el orden en que aparecen los métodos en el modal de regalos.
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {registryData?.paymentMethods.map((pm, pmIndex) => (
                <div
                  key={pm.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border bg-white p-4 shadow-xs ${
                    pm.isActive
                      ? 'border-stone-200'
                      : 'border-dashed border-stone-300 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8C7250]">
                        #{pmIndex + 1} · {pm.type}{' '}
                        {pm.currency ? `· ${pm.currency}` : ''}
                        {!pm.isActive ? ' · Inactivo' : ''}
                      </p>
                      <h4 className="font-serif text-lg text-stone-800">
                        {pm.label}
                      </h4>
                      <div className="mt-1 space-y-0.5 text-xs text-stone-600">
                        {pm.accountHolder && <p>Titular: {pm.accountHolder}</p>}
                        {pm.phoneNumber && <p>Celular: {pm.phoneNumber}</p>}
                        {pm.bankName && <p>Banco: {pm.bankName}</p>}
                        {pm.accountNumber && <p>Cuenta: {pm.accountNumber}</p>}
                        {pm.cci && <p>CCI: {pm.cci}</p>}
                      </div>
                    </div>
                    <div className="flex gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMoveMethod(pm.id, -1)}
                        disabled={pmIndex === 0}
                        title="Mover antes"
                        aria-label="Mover antes"
                        className="cursor-pointer rounded-md p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveMethod(pm.id, 1)}
                        disabled={
                          pmIndex ===
                          (registryData?.paymentMethods.length ?? 0) - 1
                        }
                        title="Mover después"
                        aria-label="Mover después"
                        className="cursor-pointer rounded-md p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditMethod(pm)}
                        aria-label="Editar"
                        className="cursor-pointer rounded-md p-1.5 text-stone-500 hover:bg-stone-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMethod(pm)}
                        aria-label="Eliminar"
                        className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {(pm.type === 'YAPE' || pm.type === 'PLIN') && (
                    <div className="flex items-center gap-3 border-t border-stone-100 pt-3">
                      {pm.qrImageUrl && (
                        <img
                          src={pm.qrImageUrl}
                          alt={`QR ${pm.label}`}
                          className="h-14 w-14 rounded-lg border border-stone-200 object-contain p-0.5"
                        />
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{pm.qrImageUrl ? 'Cambiar QR' : 'Subir QR'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadQr(pm.id, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {pm.qrImageUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteAdminPaymentMethodQr(pm.id);
                            await loadRegistry();
                          }}
                          className="cursor-pointer text-[11px] text-rose-600 hover:underline"
                        >
                          Quitar QR
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB: ABONOS Y COMPROBANTES */}
      {subTab === 'contributions' && contribData && (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <p className="text-[11px] uppercase tracking-wider text-stone-500">
                Aprobado (PEN)
              </p>
              <p className="mt-1 font-serif text-2xl text-emerald-700">
                {formatMoney(contribData.summary.approvedTotals.PEN, 'PEN')}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <p className="text-[11px] uppercase tracking-wider text-stone-500">
                Aprobado (USD)
              </p>
              <p className="mt-1 font-serif text-2xl text-emerald-700">
                {formatMoney(contribData.summary.approvedTotals.USD, 'USD')}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <p className="text-[11px] uppercase tracking-wider text-stone-500">
                En verificación
              </p>
              <p className="mt-1 font-serif text-2xl text-amber-700">
                {contribData.summary.pendingCount}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <p className="text-[11px] uppercase tracking-wider text-stone-500">
                Total aprobados
              </p>
              <p className="mt-1 font-serif text-2xl text-stone-800">
                {contribData.summary.approvedCount}
              </p>
            </div>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap gap-2 rounded-2xl border border-stone-200 bg-white p-3 text-xs">
            <select
              value={filterScope}
              onChange={(e) =>
                setFilterScope(e.target.value as 'registry' | 'event')
              }
              className="rounded-xl border border-stone-200 bg-[#FAF7F2] px-3 py-1.5"
            >
              <option value="registry">Toda la mesa compartida</option>
              <option value="event">Solo este evento</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-xl border border-stone-200 bg-[#FAF7F2] px-3 py-1.5"
            >
              <option value="">Todos los estados</option>
              <option value="PENDING_VERIFICATION">En verificación</option>
              <option value="APPROVED">Aprobados</option>
              <option value="REJECTED">Rechazados</option>
            </select>
            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="rounded-xl border border-stone-200 bg-[#FAF7F2] px-3 py-1.5"
            >
              <option value="">Todos los métodos</option>
              <option value="YAPE">Yape</option>
              <option value="PLIN">Plin</option>
              <option value="BANK_TRANSFER">Transferencia</option>
              <option value="CARD_GATEWAY">Tarjeta</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                setError(null);
                try {
                  await downloadAdminContributionsCsv(eventSlug, {
                    scope: filterScope,
                    status: (filterStatus || undefined) as
                      | ContributionStatus
                      | undefined,
                    methodType: (filterMethod || undefined) as
                      | PaymentMethodType
                      | undefined,
                  });
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : 'Error exportando CSV',
                  );
                }
              }}
              className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 font-medium text-stone-700 hover:bg-[#FAF7F2]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>

          {contribData.contributions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-stone-300 bg-white/70 p-10 text-center text-sm text-stone-500">
              No hay aportes registrados con esos filtros.
            </div>
          ) : (
            <div className="space-y-3">
              {contribData.contributions.map((c) => {
                const badge = STATUS_BADGE[c.status];
                return (
                  <div
                    key={c.id}
                    className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-lg text-stone-800">
                            {c.guestName}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] text-stone-600 ring-1 ring-stone-200">
                            {c.event.type === 'CIVIL' ? 'Civil' : 'Religiosa'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600">
                          <strong>{c.giftItem.title}</strong> ·{' '}
                          {c.paymentMethod?.label || c.methodType}
                          {c.operationCode ? ` · Op: ${c.operationCode}` : ''}
                        </p>
                        {(c.guestPhone || c.guestEmail) && (
                          <p className="text-[11px] text-stone-500">
                            {[c.guestPhone, c.guestEmail]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                        {c.message && (
                          <p className="text-xs italic text-stone-600">
                            “{c.message}”
                          </p>
                        )}
                        {c.reviewedBy && c.reviewedAt && (
                          <p className="text-[10px] text-stone-400">
                            Revisado por {c.reviewedBy.name} el{' '}
                            {new Date(c.reviewedAt).toLocaleString('es-PE')}
                            {c.reviewNotes ? ` — ${c.reviewNotes}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="font-serif text-2xl text-stone-800">
                          {formatMoney(c.amount, c.currency)}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {new Date(c.createdAt).toLocaleString('es-PE')}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                      {c.hasReceipt && (
                        <button
                          type="button"
                          onClick={() => handleOpenReceipt(c)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Ver comprobante</span>
                        </button>
                      )}

                      {reviewingId === c.id ? (
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={reviewNotes}
                            onChange={(e) => setReviewNotes(e.target.value)}
                            placeholder="Nota opcional (ej. Verificado en Yape)"
                            className="min-w-[180px] flex-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs outline-none focus:border-[#B89B72]"
                          />
                          <button
                            type="button"
                            onClick={() => handleReview(c, 'APPROVED')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Aprobar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(c, 'REJECTED')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Rechazar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingId(null);
                              setReviewNotes('');
                            }}
                            className="cursor-pointer text-xs text-stone-500 hover:underline"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        c.methodType !== 'CARD_GATEWAY' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingId(c.id);
                              setReviewNotes(c.reviewNotes ?? '');
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-stone-700"
                          >
                            <span>
                              {c.status === 'PENDING_VERIFICATION'
                                ? 'Revisar / Aprobar'
                                : 'Cambiar revisión'}
                            </span>
                          </button>
                        )
                      )}

                      {userRole === 'ADMIN' &&
                        !(
                          c.methodType === 'CARD_GATEWAY' &&
                          c.status === 'APPROVED'
                        ) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteContribution(c)}
                            title="Eliminar aporte (solo ADMIN)"
                            className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Eliminar</span>
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal de comprobante privado */}
      {receiptPreview && (
        <div
          onClick={() => {
            URL.revokeObjectURL(receiptPreview.url);
            setReceiptPreview(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3">
              <p className="text-sm font-medium text-stone-800">
                Comprobante · {receiptPreview.title}
              </p>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(receiptPreview.url);
                  setReceiptPreview(null);
                }}
                className="cursor-pointer rounded-full p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-stone-100 p-4 text-center">
              {receiptPreview.isPdf ? (
                <iframe
                  src={receiptPreview.url}
                  title="Comprobante PDF"
                  className="h-[70vh] w-full rounded-lg bg-white"
                />
              ) : (
                <img
                  src={receiptPreview.url}
                  alt="Comprobante"
                  className="mx-auto max-h-[75vh] w-auto rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {showGiftImportModal && (
        <BulkImportModal<GiftImportRowData>
          title="Importar regalos desde Excel/CSV"
          description="Carga múltiples artículos respetando categorías, precios, moneda, aportes parciales y visibilidad (ALL/CIVIL/RELIGIOUS)."
          columns={[
            { label: 'Título', render: (d) => d.title || '—' },
            { label: 'Categoría', render: (d) => d.category ?? '—' },
            {
              label: 'Precio',
              render: (d) =>
                d.isFreeAmount
                  ? 'Aporte libre'
                  : formatMoney(Number(d.price) || 0, d.currency),
            },
            {
              label: 'Visibilidad',
              render: (d) => VISIBILITY_LABEL[d.visibleIn] ?? d.visibleIn,
            },
          ]}
          onClose={() => setShowGiftImportModal(false)}
          onDownloadTemplate={(format) =>
            downloadGiftsImportTemplate(eventSlug, format)
          }
          onPreview={(file) => previewGiftsImport(eventSlug, file)}
          onCommit={(file) => commitGiftsImport(eventSlug, file)}
          onImported={async (res) => {
            await loadRegistry();
            showSuccess(`Se importaron ${res.importedCount} regalos.`);
          }}
        />
      )}
    </div>
  );
}
