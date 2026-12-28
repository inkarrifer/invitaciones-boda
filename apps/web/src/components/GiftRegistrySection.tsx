import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  HeartHandshake,
  Landmark,
  LayoutGrid,
  MessageCircle,
  Search,
  Send,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  createCardCheckout,
  fetchPublicContributionStatus,
  fetchPublicGifts,
  fetchPublicPaymentMethods,
  formatMoney,
  submitGiftContribution,
  type CreateContributionResponse,
  type CurrencyCode,
  type GiftPaymentMethodPublic,
  type PublicContributionStatusResponse,
  type PublicEvent,
  type PublicGiftItem,
  type PublicGiftsResponse,
  type PublicGuestGroup,
} from '../lib/api';
import { FloralDivider } from './FloralOrnament';

export type GiftSectionVariant = 'light' | 'midnight' | 'royal';

interface GiftRegistrySectionProps {
  event: PublicEvent;
  guestGroup?: PublicGuestGroup | null;
  variant: GiftSectionVariant;
  accentTextClass?: string;
}

const QUICK_AMOUNTS_PEN = [50, 100, 200, 300];
const QUICK_AMOUNTS_USD = [20, 50, 100, 150];

function getMethodTypeBadge(type: GiftPaymentMethodPublic['type']) {
  switch (type) {
    case 'YAPE':
      return { label: 'Yape', icon: Smartphone };
    case 'PLIN':
      return { label: 'Plin', icon: Smartphone };
    case 'BANK_TRANSFER':
      return { label: 'Transferencia', icon: Landmark };
    default:
      return { label: 'Tarjeta', icon: CreditCard };
  }
}

export function GiftRegistrySection({
  event,
  guestGroup,
  variant,
  accentTextClass = 'text-[#8C7250]',
}: GiftRegistrySectionProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<PublicGiftsResponse | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [returnModal, setReturnModal] = useState<{
    hint: string;
    loading: boolean;
    info: PublicContributionStatusResponse | null;
    error: string | null;
  } | null>(null);

  const [activeGift, setActiveGift] = useState<PublicGiftItem | null>(null);
  const [methods, setMethods] = useState<GiftPaymentMethodPublic[]>([]);
  const [loadingMethods, setLoadingMethods] = useState(false);
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState('');
  const [guestName, setGuestName] = useState(guestGroup?.groupName ?? '');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [operationCode, setOperationCode] = useState('');
  const [message, setMessage] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateContributionResponse | null>(null);

  const isMidnight = variant === 'midnight';
  const isRoyal = variant === 'royal';

  const loadGifts = async () => {
    try {
      const res = await fetchPublicGifts(event.slug);
      setData(res);
    } catch {
      setData(null);
    }
  };

  useEffect(() => {
    void loadGifts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.slug]);

  useEffect(() => {
    const giftPayment = searchParams.get('giftPayment');
    const contributionId = searchParams.get('contributionId');
    const mpPaymentId =
      searchParams.get('payment_id') || searchParams.get('collection_id');
    if (!giftPayment || !contributionId) return;

    let cancelled = false;
    setReturnModal({
      hint: giftPayment,
      loading: true,
      info: null,
      error: null,
    });

    const pollStatus = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const info = await fetchPublicContributionStatus(
            event.slug,
            contributionId,
            mpPaymentId,
          );
          if (cancelled) return;
          setReturnModal({
            hint: giftPayment,
            loading: false,
            info,
            error: null,
          });
          if (info.status !== 'INITIATED') {
            if (info.status === 'APPROVED') void loadGifts();
            return;
          }
        } catch (err) {
          if (cancelled) return;
          setReturnModal({
            hint: giftPayment,
            loading: false,
            info: null,
            error:
              err instanceof Error
                ? err.message
                : 'No pudimos consultar el estado de tu pago.',
          });
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
      }
    };

    void pollStatus();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, event.slug]);

  function closeReturnModal() {
    setReturnModal(null);
    const next = new URLSearchParams(searchParams);
    [
      'giftPayment',
      'contributionId',
      'payment_id',
      'collection_id',
      'collection_status',
      'status',
      'preference_id',
      'external_reference',
      'payment_type',
      'merchant_order_id',
      'site_id',
      'processing_mode',
      'merchant_account_id',
    ].forEach((key) => next.delete(key));
    setSearchParams(next, { replace: true });
  }

  const items = data?.items ?? [];
  const registry = data?.registry ?? null;
  const hasIntro = Boolean(event.giftInfo?.trim());

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.isFreeAmount) set.add('Lluvia de sobres');
      else if (item.category?.trim()) set.add(item.category.trim());
    });
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'ALL') return items;
    if (selectedCategory === 'Lluvia de sobres') {
      return items.filter((item) => item.isFreeAmount);
    }
    return items.filter(
      (item) => !item.isFreeAmount && item.category?.trim() === selectedCategory,
    );
  }, [items, selectedCategory]);

  const catalogFilteredItems = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return filteredItems.filter((item) => {
      if (onlyAvailable && item.isGoalReached && !item.allowOverfund) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [filteredItems, catalogSearch, onlyAvailable]);

  useEffect(() => {
    if (!catalogOpen && !activeGift) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [catalogOpen, activeGift]);

  const compatibleMethods = useMemo(() => {
    if (!activeGift) return [];
    if (activeGift.isFreeAmount) return methods;
    return methods.filter(
      (m) => !m.currency || m.currency === activeGift.currency,
    );
  }, [activeGift, methods]);

  const selectedMethod =
    compatibleMethods.find((m) => m.id === selectedMethodId) ??
    compatibleMethods[0] ??
    null;

  const activeCurrency: CurrencyCode = activeGift
    ? activeGift.isFreeAmount
      ? selectedMethod?.currency ?? activeGift.currency
      : activeGift.currency
    : 'PEN';

  if (!hasIntro && items.length === 0 && !returnModal) {
    return null;
  }

  async function openGiftModal(gift: PublicGiftItem) {
    setActiveGift(gift);
    setModalError(null);
    setResult(null);
    setReceiptFile(null);
    setOperationCode('');
    setMessage('');

    const defaultAmount = gift.isFreeAmount
      ? ''
      : !gift.allowPartial
        ? String(gift.remainingAmount)
        : gift.minContribution && gift.minContribution <= gift.remainingAmount
          ? String(gift.minContribution)
          : '';
    setAmountInput(defaultAmount);

    setLoadingMethods(true);
    try {
      const list = await fetchPublicPaymentMethods(event.slug);
      setMethods(list);
      const compatible = gift.isFreeAmount
        ? list
        : list.filter((m) => !m.currency || m.currency === gift.currency);
      setSelectedMethodId(compatible[0]?.id ?? list[0]?.id ?? '');
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'No pudimos cargar los datos de pago.',
      );
    } finally {
      setLoadingMethods(false);
    }
  }

  function closeModal() {
    setActiveGift(null);
    setResult(null);
    setModalError(null);
  }

  async function handleCopy(key: string, value: string) {
    await navigator.clipboard?.writeText(value).catch(() => null);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2000);
  }

  async function handleDownloadQr(url: string, label: string) {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = `qr-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(url, '_blank', 'noreferrer');
    }
  }

  const isCardSelected = selectedMethod?.type === 'CARD_GATEWAY';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGift || !selectedMethod) return;

    setModalError(null);
    setSubmitting(true);
    try {
      if (isCardSelected) {
        const session = await createCardCheckout(event.slug, activeGift.id, {
          paymentMethodId: selectedMethod.id,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim() || undefined,
          guestPhone: guestPhone.trim() || undefined,
          message: message.trim() || undefined,
          amount: amountInput.trim(),
        });
        window.location.href = session.checkoutUrl;
        return;
      }

      const created = await submitGiftContribution(event.slug, activeGift.id, {
        paymentMethodId: selectedMethod.id,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim() || undefined,
        guestPhone: guestPhone.trim() || undefined,
        message: message.trim() || undefined,
        amount: amountInput.trim(),
        currency: activeCurrency,
        operationCode: operationCode.trim() || undefined,
        receiptFile,
      });
      setResult(created);
      void loadGifts();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'No pudimos registrar tu aporte.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Palette tokens per variant
  const wrapperClass = isMidnight
    ? 'mx-auto max-w-3xl'
    : isRoyal
      ? ''
      : 'px-6 py-4';

  const containerClass = isMidnight
    ? 'rounded-3xl border border-[#D4AF37]/20 bg-[#0F1624]/90 p-7 shadow-2xl shadow-black/50 backdrop-blur-md sm:p-9'
    : isRoyal
      ? 'rounded-3xl border border-[#C7A972]/55 bg-white p-7 shadow-[0_10px_30px_-10px_rgba(199,169,114,0.28)] ring-1 ring-[#C7A972]/15 sm:p-9'
      : 'mx-auto max-w-2xl rounded-3xl border border-[#DFD5C5] bg-white p-7 shadow-md shadow-stone-300/35 sm:p-10';

  const headingClass = isMidnight
    ? 'font-serif text-3xl text-white'
    : isRoyal
      ? 'font-serif text-3xl text-[#1E466E]'
      : 'font-serif text-3xl text-stone-800';

  const subTextClass = isMidnight
    ? 'text-slate-300'
    : isRoyal
      ? 'text-slate-600'
      : 'text-stone-600';

  const accentIconClass = isMidnight
    ? 'text-[#D4AF37]'
    : isRoyal
      ? 'text-[#C7A972]'
      : accentTextClass;

  const chipActiveClass = isMidnight
    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#090D16]'
    : isRoyal
      ? 'border-[#1E466E] bg-[#1E466E] text-white'
      : 'border-stone-800 bg-stone-800 text-white';

  const chipIdleClass = isMidnight
    ? 'border-slate-700 bg-[#0B101B] text-slate-300 hover:border-[#D4AF37]/50'
    : isRoyal
      ? 'border-[#D8D1C5] bg-[#FAF8F4] text-slate-600 hover:border-[#1E466E]/40'
      : 'border-stone-200 bg-[#FAF7F2] text-stone-600 hover:border-stone-300';

  const cardClass = isMidnight
    ? 'border-[#D4AF37]/20 bg-[#0B101B]/90'
    : isRoyal
      ? 'border-[#E2DACD] bg-[#FAF8F4]/70'
      : 'border-[#E5DDD0] bg-[#FAF7F2]/60';

  const primaryBtnClass = isMidnight
    ? 'bg-gradient-to-r from-[#E5C158] via-[#D4AF37] to-[#B68D2C] text-[#090D16] hover:brightness-105'
    : isRoyal
      ? 'bg-[#1E466E] text-white hover:bg-[#163554]'
      : 'bg-stone-800 text-stone-50 hover:bg-stone-700';

  const progressTrackClass = isMidnight
    ? 'bg-slate-800'
    : isRoyal
      ? 'bg-[#E5DEC9]'
      : 'bg-stone-200';

  const progressFillClass = isMidnight
    ? 'bg-gradient-to-r from-[#B68D2C] to-[#F3E5AB]'
    : isRoyal
      ? 'bg-[#1E466E]'
      : 'bg-[#B89B72]';

  const quickAmounts =
    activeCurrency === 'USD' ? QUICK_AMOUNTS_USD : QUICK_AMOUNTS_PEN;

  const previewLimit = isRoyal ? 3 : 4;
  const previewItems = filteredItems.slice(0, previewLimit);
  const showCatalogButton =
    items.length > previewLimit || filteredItems.length > previewLimit;

  const renderGiftCard = (gift: PublicGiftItem) => {
    const percent =
      !gift.isFreeAmount && gift.price > 0
        ? Math.min(100, Math.round((gift.raisedAmount / gift.price) * 100))
        : 0;
    const isClosedForGift =
      !registry?.isOpen ||
      !data?.hasPaymentMethods ||
      gift.isDeadlinePassed ||
      (gift.isGoalReached && !gift.allowOverfund) ||
      gift.isReserved;

    return (
      <article
        key={gift.id}
        className={`flex flex-col overflow-hidden rounded-2xl border transition ${cardClass}`}
      >
        {gift.imageUrl ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/5">
            <img
              src={gift.imageUrl}
              alt={gift.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div
            className={`flex aspect-[4/3] w-full items-center justify-center ${
              isMidnight
                ? 'bg-[#131C2E]'
                : isRoyal
                  ? 'bg-[#EFECE6]'
                  : 'bg-[#F2ECE1]'
            }`}
          >
            {gift.isFreeAmount ? (
              <HeartHandshake
                className={`h-10 w-10 opacity-60 ${accentIconClass}`}
              />
            ) : (
              <Gift className={`h-10 w-10 opacity-50 ${accentIconClass}`} />
            )}
          </div>
        )}

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider ${
                isMidnight
                  ? 'text-[#D4AF37]'
                  : isRoyal
                    ? 'text-[#B59457]'
                    : accentTextClass
              }`}
            >
              {gift.isFreeAmount ? 'Aporte libre' : gift.category || 'Regalo'}
            </span>

            {gift.isGoalReached && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <Check className="h-3 w-3" />
                Meta alcanzada
              </span>
            )}
            {!gift.isGoalReached && gift.isReserved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                <Clock className="h-3 w-3" />
                En verificación
              </span>
            )}
          </div>

          <h3
            className={`mt-1.5 font-serif text-lg leading-snug ${
              isMidnight
                ? 'text-white'
                : isRoyal
                  ? 'text-[#1E466E]'
                  : 'text-stone-800'
            }`}
          >
            {gift.title}
          </h3>

          {gift.description && (
            <p className={`mt-1 line-clamp-2 text-xs ${subTextClass}`}>
              {gift.description}
            </p>
          )}

          <div className="mt-auto pt-4">
            {gift.isFreeAmount ? (
              <p className={`text-xs font-medium ${subTextClass}`}>
                El monto que nazca de tu corazón
              </p>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      isMidnight
                        ? 'text-[#F3E5AB]'
                        : isRoyal
                          ? 'text-[#1E466E]'
                          : 'text-stone-800'
                    }`}
                  >
                    {formatMoney(gift.price, gift.currency)}
                  </span>
                  <span className={`text-[11px] ${subTextClass}`}>
                    {percent}% completado
                  </span>
                </div>
                <div
                  className={`h-1.5 w-full overflow-hidden rounded-full ${progressTrackClass}`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${progressFillClass}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                {gift.allowPartial && !gift.isGoalReached && (
                  <p className={`text-[10px] ${subTextClass}`}>
                    Acepta aportes parciales
                    {gift.minContribution
                      ? ` desde ${formatMoney(gift.minContribution, gift.currency)}`
                      : ''}
                  </p>
                )}
              </div>
            )}

            {gift.deadlineAt && !gift.isGoalReached && (
              <p
                className={`mt-1 text-[10px] font-medium ${
                  gift.isDeadlinePassed ? 'text-rose-500' : subTextClass
                }`}
              >
                {gift.isDeadlinePassed
                  ? 'Plazo finalizado'
                  : `Hasta el ${new Intl.DateTimeFormat('es-PE', {
                      day: 'numeric',
                      month: 'short',
                    }).format(new Date(gift.deadlineAt))}`}
              </p>
            )}

            <button
              type="button"
              disabled={isClosedForGift}
              onClick={() => openGiftModal(gift)}
              className={`mt-3 w-full cursor-pointer rounded-full px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${primaryBtnClass}`}
            >
              {gift.isDeadlinePassed
                ? 'Plazo finalizado'
                : gift.isGoalReached && !gift.allowOverfund
                ? '¡Regalo completado!'
                : gift.isReserved
                  ? 'En verificación'
                  : !data?.hasPaymentMethods
                    ? 'Próximamente'
                    : gift.isFreeAmount
                      ? 'Hacer un aporte'
                      : gift.allowPartial
                        ? 'Aportar a este regalo'
                        : 'Regalar'}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <motion.section
      id="regalos"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6 }}
      className={wrapperClass}
    >
      <div className={containerClass}>
        <div className="text-center">
          <div
            className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full ${
              isMidnight
                ? 'border border-[#D4AF37]/30 bg-[#131C2E]'
                : isRoyal
                  ? 'bg-[#FAF8F4]'
                  : 'bg-[#FAF7F2]'
            }`}
          >
            <Gift className={`h-5 w-5 ${accentIconClass}`} />
          </div>
          <h2 className={`mt-3 ${headingClass}`}>
            {registry?.name || 'Mesa de Regalos'}
          </h2>
          {variant === 'light' ? (
            <FloralDivider className="mt-3" />
          ) : (
            <div
              className={`mx-auto mt-3 h-px w-16 ${
                isMidnight ? 'bg-[#D4AF37]/50' : 'bg-[#C7A972]'
              }`}
            />
          )}
          {hasIntro && (
            <p
              className={`mx-auto mt-4 max-w-xl whitespace-pre-line text-sm leading-relaxed ${subTextClass}`}
            >
              {event.giftInfo}
            </p>
          )}
          {registry && !registry.isOpen && items.length > 0 && (
            <p className="mt-3 inline-flex rounded-full bg-amber-100 px-3.5 py-1 text-xs font-medium text-amber-800">
              La mesa de regalos se encuentra pausada temporalmente.
            </p>
          )}
        </div>

        {items.length > 0 && (
          <>
            {categories.length > 1 && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                    selectedCategory === 'ALL' ? chipActiveClass : chipIdleClass
                  }`}
                >
                  Todos
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                      selectedCategory === cat ? chipActiveClass : chipIdleClass
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div
              className={`mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 ${
                isRoyal ? 'lg:grid-cols-3' : ''
              }`}
            >
              {previewItems.map(renderGiftCard)}
            </div>

            {showCatalogButton && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setCatalogOpen(true)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-6 py-2.5 text-xs font-semibold transition ${
                    isMidnight
                      ? 'border-[#D4AF37]/50 bg-[#0B101B] text-[#F3E5AB] hover:border-[#D4AF37]'
                      : isRoyal
                        ? 'border-[#1E466E]/30 bg-[#FAF8F4] text-[#1E466E] hover:border-[#1E466E]'
                        : 'border-stone-300 bg-[#FAF7F2] text-stone-800 hover:border-stone-400'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>Ver todos los regalos ({items.length})</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal / Drawer de Catálogo Completo de Regalos */}
      <AnimatePresence>
        {catalogOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCatalogOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-5"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className={`flex h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-4xl sm:rounded-3xl ${
                isMidnight
                  ? 'border border-[#D4AF37]/30 bg-[#0F1624] text-slate-100'
                  : 'bg-white text-stone-800'
              }`}
            >
              {/* Header */}
              <div
                className={`flex items-start justify-between gap-3 border-b px-5 py-4 sm:px-7 ${
                  isMidnight ? 'border-[#D4AF37]/20' : 'border-stone-200'
                }`}
              >
                <div>
                  <p
                    className={`text-[10px] font-semibold uppercase tracking-[0.22em] ${accentIconClass}`}
                  >
                    Catálogo completo · {catalogFilteredItems.length}{' '}
                    {catalogFilteredItems.length === 1 ? 'opción' : 'opciones'}
                  </p>
                  <h3
                    className={`mt-0.5 font-serif text-2xl ${
                      isMidnight
                        ? 'text-white'
                        : isRoyal
                          ? 'text-[#1E466E]'
                          : 'text-stone-800'
                    }`}
                  >
                    {registry?.name || 'Mesa de Regalos'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCatalogOpen(false)}
                  aria-label="Cerrar catálogo"
                  className={`cursor-pointer rounded-full p-2 ${
                    isMidnight
                      ? 'text-slate-300 hover:bg-white/10'
                      : 'text-stone-500 hover:bg-stone-100'
                  }`}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Buscador y filtros */}
              <div
                className={`space-y-3 border-b px-5 py-3.5 sm:px-7 ${
                  isMidnight
                    ? 'border-[#D4AF37]/15 bg-[#0B101B]/60'
                    : 'border-stone-100 bg-[#FAF7F2]/60'
                }`}
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search
                      className={`pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 ${subTextClass}`}
                    />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Buscar regalo o categoría..."
                      className={`w-full rounded-full border py-2 pr-4 pl-10 text-xs outline-none ${
                        isMidnight
                          ? 'border-slate-700 bg-[#0B101B] text-white placeholder:text-slate-500 focus:border-[#D4AF37]'
                          : 'border-stone-200 bg-white text-stone-800 focus:border-[#1E466E]'
                      }`}
                    />
                  </div>
                  <label
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs ${subTextClass}`}
                  >
                    <input
                      type="checkbox"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked)}
                    />
                    <span>Solo disponibles</span>
                  </label>
                </div>

                {categories.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('ALL')}
                      className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1 text-[11px] font-medium transition ${
                        selectedCategory === 'ALL'
                          ? chipActiveClass
                          : chipIdleClass
                      }`}
                    >
                      Todos
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1 text-[11px] font-medium transition ${
                          selectedCategory === cat
                            ? chipActiveClass
                            : chipIdleClass
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Grilla scrollable */}
              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
                {catalogFilteredItems.length === 0 ? (
                  <p className={`py-12 text-center text-sm ${subTextClass}`}>
                    No encontramos regalos con esos filtros.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {catalogFilteredItems.map(renderGiftCard)}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal / Bottom-sheet de Aporte */}
      <AnimatePresence>
        {activeGift && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeModal}
            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl p-6 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-7 ${
                isMidnight
                  ? 'border border-[#D4AF37]/30 bg-[#0F1624] text-slate-100'
                  : 'bg-white text-stone-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className={`text-[10px] font-semibold uppercase tracking-[0.22em] ${accentIconClass}`}
                  >
                    {activeGift.isFreeAmount
                      ? 'Lluvia de sobres'
                      : 'Hacer un regalo'}
                  </p>
                  <h3
                    className={`mt-0.5 font-serif text-2xl ${
                      isMidnight
                        ? 'text-white'
                        : isRoyal
                          ? 'text-[#1E466E]'
                          : 'text-stone-800'
                    }`}
                  >
                    {activeGift.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Cerrar"
                  className={`cursor-pointer rounded-full p-2 ${
                    isMidnight
                      ? 'text-slate-300 hover:bg-white/10'
                      : 'text-stone-500 hover:bg-stone-100'
                  }`}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {result ? (
                <div className="mt-6 space-y-5 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-serif text-2xl">
                      ¡Gracias por tu regalo!
                    </h4>
                    <p className={`text-sm ${subTextClass}`}>
                      Registramos tu aporte de{' '}
                      <strong>
                        {formatMoney(result.amount, result.currency)}
                      </strong>{' '}
                      vía {result.methodLabel}. Los novios lo validarán en breve.
                    </p>
                  </div>

                  {result.whatsappUrl && (
                    <a
                      href={result.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#20bd5a]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Avisar por WhatsApp a los novios</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={closeModal}
                    className={`cursor-pointer text-xs underline underline-offset-4 ${subTextClass}`}
                  >
                    Volver a la invitación
                  </button>
                </div>
              ) : loadingMethods ? (
                <p className={`py-10 text-center text-sm ${subTextClass}`}>
                  Cargando datos de pago...
                </p>
              ) : compatibleMethods.length === 0 ? (
                <p className={`py-8 text-center text-sm ${subTextClass}`}>
                  No hay métodos de pago activos para esta moneda en este momento.
                </p>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-5">
                  {/* Selector de método */}
                  <div>
                    <p className="mb-2 text-xs font-medium opacity-80">
                      1. Elige cómo deseas abonar
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {compatibleMethods.map((method) => {
                        const badge = getMethodTypeBadge(method.type);
                        const Icon = badge.icon;
                        const active = selectedMethod?.id === method.id;
                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => setSelectedMethodId(method.id)}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                              active ? chipActiveClass : chipIdleClass
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{method.label}</span>
                            {method.currency && (
                              <span className="opacity-70">
                                ({method.currency})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Datos del método seleccionado */}
                  {selectedMethod && isCardSelected && (
                    <div
                      className={`space-y-2 rounded-2xl border p-4 text-xs ${
                        isMidnight
                          ? 'border-[#D4AF37]/25 bg-[#0B101B]'
                          : 'border-stone-200 bg-[#FAF7F2]/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <CreditCard className={`h-4 w-4 ${accentIconClass}`} />
                        <span>Pago seguro con tarjeta vía Mercado Pago</span>
                      </div>
                      <p className="leading-relaxed opacity-80">
                        Al continuar, serás redirigido de forma segura a Mercado Pago para pagar con tarjeta de crédito o débito (no almacenamos los datos de tu tarjeta).
                      </p>
                      {selectedMethod.instructions && (
                        <p className="text-[11px] leading-relaxed opacity-80">
                          {selectedMethod.instructions}
                        </p>
                      )}
                    </div>
                  )}

                  {selectedMethod && !isCardSelected && (
                    <div
                      className={`space-y-3 rounded-2xl border p-4 text-xs ${
                        isMidnight
                          ? 'border-[#D4AF37]/25 bg-[#0B101B]'
                          : 'border-stone-200 bg-[#FAF7F2]/80'
                      }`}
                    >
                      {selectedMethod.accountHolder && (
                        <p>
                          <span className="opacity-70">Titular: </span>
                          <strong>{selectedMethod.accountHolder}</strong>
                        </p>
                      )}

                      {selectedMethod.phoneNumber && (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="opacity-70">Número: </span>
                            <strong className="text-sm tracking-wide">
                              {selectedMethod.phoneNumber}
                            </strong>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                `phone-${selectedMethod.id}`,
                                selectedMethod.phoneNumber!,
                              )
                            }
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium ${
                              isMidnight
                                ? 'border-[#D4AF37]/40 text-[#F3E5AB]'
                                : 'border-stone-300 bg-white text-stone-700'
                            }`}
                          >
                            {copiedKey === `phone-${selectedMethod.id}` ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copiar
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {selectedMethod.bankName && (
                        <p>
                          <span className="opacity-70">Banco: </span>
                          <strong>{selectedMethod.bankName}</strong>
                        </p>
                      )}

                      {selectedMethod.accountNumber && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="opacity-70">Cuenta: </span>
                            <strong className="break-all">
                              {selectedMethod.accountNumber}
                            </strong>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                `acc-${selectedMethod.id}`,
                                selectedMethod.accountNumber!,
                              )
                            }
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium ${
                              isMidnight
                                ? 'border-[#D4AF37]/40 text-[#F3E5AB]'
                                : 'border-stone-300 bg-white text-stone-700'
                            }`}
                          >
                            {copiedKey === `acc-${selectedMethod.id}` ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copiar
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {selectedMethod.cci && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="opacity-70">CCI: </span>
                            <strong className="break-all">
                              {selectedMethod.cci}
                            </strong>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                `cci-${selectedMethod.id}`,
                                selectedMethod.cci!,
                              )
                            }
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium ${
                              isMidnight
                                ? 'border-[#D4AF37]/40 text-[#F3E5AB]'
                                : 'border-stone-300 bg-white text-stone-700'
                            }`}
                          >
                            {copiedKey === `cci-${selectedMethod.id}` ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copiar
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {selectedMethod.qrImageUrl && (
                        <div className="flex flex-col items-center gap-2 pt-2">
                          <img
                            src={selectedMethod.qrImageUrl}
                            alt={`QR ${selectedMethod.label}`}
                            className="h-44 w-44 rounded-xl border border-stone-200 bg-white object-contain p-1.5"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadQr(
                                selectedMethod.qrImageUrl!,
                                selectedMethod.label,
                              )
                            }
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-medium ${
                              isMidnight
                                ? 'border-[#D4AF37]/40 text-[#F3E5AB]'
                                : 'border-stone-300 bg-white text-stone-700'
                            }`}
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Descargar QR</span>
                          </button>
                        </div>
                      )}

                      {selectedMethod.instructions && (
                        <p className="pt-1 text-[11px] leading-relaxed opacity-80">
                          {selectedMethod.instructions}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Monto */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium opacity-80">
                      2. Monto del aporte ({activeCurrency === 'USD' ? 'US$' : 'S/'}) *
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      readOnly={!activeGift.isFreeAmount && !activeGift.allowPartial}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder={
                        activeGift.minContribution
                          ? `Mínimo ${activeGift.minContribution}`
                          : 'Ej. 100'
                      }
                      className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none ${
                        isMidnight
                          ? 'border-slate-700 bg-[#0B101B] text-white focus:border-[#D4AF37]'
                          : 'border-stone-200 bg-[#FAF7F2]/60 focus:border-[#1E466E] focus:bg-white'
                      }`}
                    />
                    {(activeGift.isFreeAmount || activeGift.allowPartial) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {quickAmounts
                          .filter(
                            (v) =>
                              activeGift.isFreeAmount ||
                              activeGift.allowOverfund ||
                              v <= activeGift.remainingAmount,
                          )
                          .map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setAmountInput(String(val))}
                              className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                                Number(amountInput) === val
                                  ? chipActiveClass
                                  : chipIdleClass
                              }`}
                            >
                              {formatMoney(val, activeCurrency)}
                            </button>
                          ))}
                      </div>
                    )}
                    {!activeGift.isFreeAmount && activeGift.allowPartial && (
                      <p className={`mt-1 text-[11px] ${subTextClass}`}>
                        Saldo pendiente:{' '}
                        {formatMoney(activeGift.remainingAmount, activeGift.currency)}
                      </p>
                    )}
                  </div>

                  {/* Datos del invitado */}
                  <div className="space-y-3">
                    <p className="text-xs font-medium opacity-80">
                      3. Registra tu aporte para que los novios puedan confirmarlo
                    </p>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Tu nombre completo *"
                      className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none ${
                        isMidnight
                          ? 'border-slate-700 bg-[#0B101B] text-white placeholder:text-slate-500 focus:border-[#D4AF37]'
                          : 'border-stone-200 bg-[#FAF7F2]/60 focus:border-[#1E466E] focus:bg-white'
                      }`}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="email"
                        maxLength={120}
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder={
                          isCardSelected
                            ? 'Correo para comprobante (recomendado)'
                            : 'Correo (opcional)'
                        }
                        className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none ${
                          isMidnight
                            ? 'border-slate-700 bg-[#0B101B] text-white placeholder:text-slate-500 focus:border-[#D4AF37]'
                            : 'border-stone-200 bg-[#FAF7F2]/60 focus:border-[#1E466E] focus:bg-white'
                        }`}
                      />
                      <input
                        type="tel"
                        maxLength={30}
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="Teléfono (opcional)"
                        className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none ${
                          isMidnight
                            ? 'border-slate-700 bg-[#0B101B] text-white placeholder:text-slate-500 focus:border-[#D4AF37]'
                            : 'border-stone-200 bg-[#FAF7F2]/60 focus:border-[#1E466E] focus:bg-white'
                        }`}
                      />
                    </div>
                    {!isCardSelected && (
                      <>
                        <input
                          type="text"
                          maxLength={80}
                          value={operationCode}
                          onChange={(e) => setOperationCode(e.target.value)}
                          placeholder="N° de operación (opcional)"
                          className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none ${
                            isMidnight
                              ? 'border-slate-700 bg-[#0B101B] text-white placeholder:text-slate-500 focus:border-[#D4AF37]'
                              : 'border-stone-200 bg-[#FAF7F2]/60 focus:border-[#1E466E] focus:bg-white'
                          }`}
                        />
                        <label
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed px-4 py-2.5 text-xs ${
                            isMidnight
                              ? 'border-slate-600 text-slate-300 hover:border-[#D4AF37]'
                              : 'border-stone-300 text-stone-600 hover:border-stone-400'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <Upload className="h-4 w-4 shrink-0" />
                            <span className="truncate">
                              {receiptFile
                                ? receiptFile.name
                                : 'Adjuntar comprobante / captura (opcional)'}
                            </span>
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif,application/pdf"
                            className="sr-only"
                            onChange={(e) =>
                              setReceiptFile(e.target.files?.[0] ?? null)
                            }
                          />
                        </label>
                      </>
                    )}
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Dedicatoria para los novios (opcional)"
                      className={`w-full resize-none rounded-xl border px-4 py-2.5 text-sm outline-none ${
                        isMidnight
                          ? 'border-slate-700 bg-[#0B101B] text-white placeholder:text-slate-500 focus:border-[#D4AF37]'
                          : 'border-stone-200 bg-[#FAF7F2]/60 focus:border-[#1E466E] focus:bg-white'
                      }`}
                    />
                  </div>

                  {modalError && (
                    <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs text-rose-600">
                      {modalError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition disabled:opacity-60 ${primaryBtnClass}`}
                  >
                    {isCardSelected ? (
                      <>
                        <ExternalLink className="h-4 w-4" />
                        <span>
                          {submitting
                            ? 'Redirigiendo a Mercado Pago...'
                            : 'Ir a pagar con tarjeta'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>
                          {submitting ? 'Registrando...' : 'Registrar mi aporte'}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de retorno desde Mercado Pago */}
      <AnimatePresence>
        {returnModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeReturnModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-md space-y-4 rounded-3xl p-7 text-center shadow-2xl ${
                isMidnight
                  ? 'border border-[#D4AF37]/30 bg-[#0F1624] text-slate-100'
                  : 'bg-white text-stone-800'
              }`}
            >
              {returnModal.loading ? (
                <>
                  <Clock className={`mx-auto h-10 w-10 animate-pulse ${accentIconClass}`} />
                  <h3 className="font-serif text-2xl">
                    Verificando tu pago...
                  </h3>
                  <p className={`text-sm ${subTextClass}`}>
                    Estamos confirmando el estado de tu transacción con Mercado Pago.
                  </p>
                </>
              ) : returnModal.error ? (
                <>
                  <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
                  <h3 className="font-serif text-2xl">
                    No pudimos consultar el pago
                  </h3>
                  <p className={`text-sm ${subTextClass}`}>{returnModal.error}</p>
                </>
              ) : returnModal.info?.status === 'APPROVED' ? (
                <>
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                  <h3 className="font-serif text-2xl">
                    ¡Gracias por tu regalo!
                  </h3>
                  <p className={`text-sm ${subTextClass}`}>
                    Tu pago de{' '}
                    <strong>
                      {formatMoney(
                        returnModal.info.amount,
                        returnModal.info.currency,
                      )}
                    </strong>{' '}
                    para <strong>{returnModal.info.giftTitle}</strong> fue
                    confirmado con éxito.
                  </p>
                </>
              ) : returnModal.info?.status === 'REJECTED' ||
                returnModal.info?.status === 'CANCELLED' ||
                returnModal.hint === 'failure' ? (
                <>
                  <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
                  <h3 className="font-serif text-2xl">
                    El pago no se completó
                  </h3>
                  <p className={`text-sm ${subTextClass}`}>
                    No se realizó ningún cargo. Puedes volver a intentarlo o elegir Yape, Plin o Transferencia.
                  </p>
                </>
              ) : (
                <>
                  <Clock className="mx-auto h-12 w-12 text-amber-500" />
                  <h3 className="font-serif text-2xl">
                    Tu pago está siendo verificado
                  </h3>
                  <p className={`text-sm ${subTextClass}`}>
                    Mercado Pago o tu banco está revisando la operación. En cuanto se apruebe se reflejará automáticamente en la mesa de regalos.
                  </p>
                </>
              )}

              <button
                type="button"
                onClick={closeReturnModal}
                className={`mt-2 w-full cursor-pointer rounded-full px-6 py-3 text-xs font-semibold transition ${primaryBtnClass}`}
              >
                Volver a la invitación
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
