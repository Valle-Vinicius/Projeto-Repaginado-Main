import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import { API_URL } from '../api';
import ModuleIcon, { type ModuleIconName } from '../components/ModuleIcon';
import { lerSidebarRecolhida, salvarSidebarRecolhida } from '../../js/core/preferences.js';
import logo from '../../assets/images/babycare-logo.png';
import {
  ajustarEstoque,
  carregarCatalogo,
  criarProduto,
  desativarProduto,
  editarProduto,
} from './api';
import type {
  CategoriaProduto,
  Produto,
  ProdutoEdicaoPayload,
  ProdutoPayload,
  StatusEstoque,
  StatusProduto,
} from './types';
import { confirmar as confirmarAcao } from '../../js/core/ui.js';
import '../dashboard/dashboard.css';
import './products.css';

const PAGE_SIZE = 10;
const STOCK_STATES: StatusEstoque[] = ['NORMAL', 'BAIXO', 'SEM_ESTOQUE'];
const NAV_ITEMS: {
  href: string;
  label: string;
  icon: ModuleIconName;
  managerOnly?: boolean;
}[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/produtos', label: 'Produtos', icon: 'package' },
  { href: '/estoque', label: 'Estoque', icon: 'warehouse' },
  { href: '/recebimentos', label: 'Recebimentos', icon: 'package-check' },
  { href: '/expedicoes', label: 'Expedições', icon: 'truck' },
  { href: '/validade', label: 'Validade', icon: 'calendar-clock' },
  { href: '/relatorios', label: 'Relatórios', icon: 'chart' },
  { href: '/auditoria', label: 'Auditoria', icon: 'clipboard-check' },
  { href: '/usuarios', label: 'Usuários', icon: 'users', managerOnly: true },
];

interface UsuarioPagina {
  nome: string;
  perfil: string;
}

type ModalState =
  | { kind: 'edit' | 'duplicate'; product: Produto }
  | { kind: 'stock'; product: Produto }
  | null;

type Notice = { type: 'success' | 'error'; text: string } | null;
type ProductDialogSubmission =
  | { mode: 'edit'; payload: ProdutoEdicaoPayload }
  | { mode: 'duplicate'; payload: ProdutoPayload };

function readUser(): UsuarioPagina {
  const stored =
    localStorage.getItem('babycareUsuario') ||
    sessionStorage.getItem('babycareUsuario') ||
    localStorage.getItem('babycareUser') ||
    sessionStorage.getItem('babycareUser');
  if (!stored) return { nome: 'Usuário Babycare', perfil: '' };

  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null) {
      return { nome: 'Usuário Babycare', perfil: '' };
    }
    const record = parsed as Record<string, unknown>;
    return {
      nome: typeof record.nome === 'string' ? record.nome : 'Usuário Babycare',
      perfil:
        typeof record.perfilCodigo === 'string'
          ? record.perfilCodigo
          : typeof record.perfil === 'string'
            ? record.perfil
            : typeof record.role === 'string'
              ? record.role
              : '',
    };
  } catch {
    return { nome: 'Usuário Babycare', perfil: '' };
  }
}

function normalizeRole(profile: string): string {
  return profile
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .trim()
    .toUpperCase()
    .replace(/[ -]+/gu, '_');
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/u)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toLocaleUpperCase('pt-BR'))
      .join('') || 'U'
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value);
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
        .format(date)
        .replace(/\./gu, '');
}

function stockLabel(status: StatusEstoque): string {
  return {
    NORMAL: 'Normal',
    BAIXO: 'Estoque baixo',
    SEM_ESTOQUE: 'Sem estoque',
  }[status];
}

function getParams(searchParams: URLSearchParams) {
  const rawStatus = searchParams.get('status') ?? 'ATIVO';
  const status: 'ATIVO' | 'INATIVO' | 'TODOS' =
    rawStatus === 'INATIVO' || rawStatus === 'TODOS' ? rawStatus : 'ATIVO';
  const rawStock = searchParams.get('estoque') ?? '';
  const stock: StatusEstoque | '' = STOCK_STATES.includes(rawStock as StatusEstoque)
    ? (rawStock as StatusEstoque)
    : '';
  const requestedPage = Number(searchParams.get('pagina') ?? 1);

  return {
    search: searchParams.get('busca') ?? '',
    categoryId: searchParams.get('categoriaId') ?? '',
    status,
    stock,
    page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
  };
}

function Icon({
  name,
  size = 17,
}: {
  name:
    | 'search'
    | 'plus'
    | 'download'
    | 'box'
    | 'edit'
    | 'stock'
    | 'more'
    | 'copy'
    | 'ban'
    | 'close'
    | 'left'
    | 'right'
    | 'menu'
    | 'logout';
  size?: number;
}) {
  const paths: Record<typeof name, ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 4.5 4.5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 18v3h14v-3" /></>,
    box: <><path d="m4 7 8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10" /></>,
    edit: <><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4 4 16.5Z" /><path d="m14.8 5.7 3.5 3.5" /></>,
    stock: <><path d="M4 19V5m0 14h16" /><path d="m7 15 4-4 3 2 5-6" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="1" /><path d="M16 8V4H4v12h4" /></>,
    ban: <><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    left: <path d="m15 18-6-6 6-6" />,
    right: <path d="m9 18 6-6-6-6" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function Sidebar({
  user,
  open,
  collapsed,
  reduceMotion,
  onClose,
  onToggleCollapsed,
  onLogout,
  onHelp,
}: {
  user: UsuarioPagina;
  open: boolean;
  collapsed: boolean;
  reduceMotion: boolean;
  onClose: () => void;
  onToggleCollapsed: () => void;
  onLogout: () => void;
  onHelp: () => void;
}) {
  const [query, setQuery] = useState('');
  const role = normalizeRole(user.perfil);
  const canManageUsers = role === 'GERENTE' || role === 'ADMINISTRADOR';
  const filteredItems = NAV_ITEMS.filter(
    (item) =>
      (!item.managerOnly || canManageUsers) &&
      item.label.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'))
  );

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.button
            className="bc-sidebar-scrim"
            type="button"
            aria-label="Fechar menu"
            onClick={onClose}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
          />
        )}
      </AnimatePresence>
      <aside className={`bc-sidebar${open ? ' is-open' : ''}`} aria-label="Navegação principal">
        <div className="bc-sidebar-brand">
          <Link to="/dashboard" aria-label="Babycare — Dashboard" onClick={onClose}>
            <img src={logo} alt="Babycare" />
            <span className="bc-brand-caption">GESTÃO COM CUIDADO</span>
          </Link>
          <button
            className="bc-icon-button bc-sidebar-collapse"
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            aria-pressed={collapsed}
            title={collapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button className="bc-icon-button bc-sidebar-close" type="button" onClick={onClose}>
            <Icon name="close" />
            <span className="sr-only">Fechar menu</span>
          </button>
        </div>
        <label className="bc-sidebar-search">
          <Icon name="search" />
          <input
            aria-label="Filtrar navegação"
            type="search"
            placeholder="Pesquisar módulo"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <span className="bc-shortcut">⌘ K</span>
        </label>
        <p className="bc-nav-caption"><span className="bc-nav-caption-mark" /> Operação</p>
        <nav className="bc-nav" aria-label="Menu principal">
          {filteredItems.map((item) => {
            const active = item.href === '/produtos';
            return (
              <Link
                key={item.href}
                className={`bc-nav-link${active ? ' is-active' : ''}`}
                to={item.href}
                onClick={onClose}
                title={item.label}
                aria-current={active ? 'page' : undefined}
              >
                <span className="bc-nav-icon"><ModuleIcon name={item.icon} /></span>
                <span className="bc-nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <p className="bc-nav-caption bc-nav-caption-system"><span className="bc-nav-caption-mark" /> Sistema</p>
        <nav className="bc-nav bc-nav-system" aria-label="Sistema">
          <Link className="bc-nav-link" to="/configuracoes" onClick={onClose} title="Configurações">
            <span className="bc-nav-icon"><ModuleIcon name="settings" /></span>
            <span className="bc-nav-label">Configurações</span>
          </Link>
          <button className="bc-nav-link bc-nav-help" type="button" onClick={onHelp} title="Ajuda e suporte">
            <span className="bc-nav-icon"><ModuleIcon name="life-buoy" /></span>
            <span className="bc-nav-label">Ajuda e suporte</span>
          </button>
        </nav>
        <div className="bc-sidebar-user">
          <span className="bc-avatar" aria-hidden="true">{initials(user.nome)}</span>
          <span className="bc-user-copy">
            <strong>{user.nome}</strong>
            <small>{user.perfil.replaceAll('_', ' ') || 'Perfil de acesso'}</small>
          </span>
          <button
            className="bc-icon-button bc-logout"
            type="button"
            aria-label="Sair da conta"
            onClick={onLogout}
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>
    </>
  );
}

function ProductRow({
  product,
  canAdjustStock,
  canDeactivate,
  menuOpen,
  reduceMotion,
  onCopy,
  onEdit,
  onAdjust,
  onDuplicate,
  onDeactivate,
  onToggleMenu,
}: {
  product: Produto;
  canAdjustStock: boolean;
  canDeactivate: boolean;
  menuOpen: boolean;
  reduceMotion: boolean;
  onCopy: (sku: string) => void;
  onEdit: () => void;
  onAdjust: () => void;
  onDuplicate: () => void;
  onDeactivate: () => void;
  onToggleMenu: () => void;
}) {
  const stockPercent = Math.min(
    100,
    (product.estoque / Math.max(product.estoqueMinimo, 1)) * 100
  );

  return (
    <motion.tr
      layout={!reduceMotion}
      initial={reduceMotion ? false : { opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="bc-product-row"
    >
      <td className="bc-product-cell">
        <span className="bc-product-avatar" aria-hidden="true"><Icon name="box" size={16} /></span>
        <span className="bc-product-copy">
          <strong>{product.nome}</strong>
          <small>{product.descricao || 'Sem descrição cadastrada'}</small>
        </span>
      </td>
      <td>
        <span className="bc-product-sku">
          <span>{product.sku || '—'}</span>
          {product.sku && (
            <button
              className="bc-copy-sku"
              type="button"
              title="Copiar SKU"
              aria-label={`Copiar SKU ${product.sku}`}
              onClick={() => onCopy(product.sku)}
            >
              <Icon name="copy" size={14} />
            </button>
          )}
        </span>
      </td>
      <td><span className="bc-product-category">{product.categoria}</span></td>
      <td>
        <div className={`bc-stock-readout is-${product.status.toLowerCase()}`}>
          <span className="bc-stock-quantity tabular-nums">
            {formatNumber(product.estoque)} <small>{product.unidade}</small>
          </span>
          <span className="bc-stock-minimum tabular-nums">
            mín. {formatNumber(product.estoqueMinimo)}
          </span>
          <span
            className="bc-stock-track"
            role="img"
            aria-label={`${Math.round(stockPercent)}% do estoque mínimo`}
          >
            <span style={{ width: `${stockPercent}%` }} />
          </span>
        </div>
      </td>
      <td>
        <span className={`bc-product-status is-${product.statusProduto.toLowerCase()}`}>
          <i aria-hidden="true" />
          {product.statusProduto === 'ATIVO' ? 'Ativo' : 'Inativo'}
        </span>
        <small className={`bc-stock-status is-${product.status.toLowerCase()}`}>
          {stockLabel(product.status)}
        </small>
      </td>
      <td className="bc-product-updated">{formatDate(product.atualizadoEm)}</td>
      <td>
        <div className="bc-product-actions">
          <button
            className="bc-row-action"
            type="button"
            title="Editar produto"
            aria-label={`Editar ${product.nome}`}
            disabled={product.statusProduto !== 'ATIVO'}
            onClick={onEdit}
          >
            <Icon name="edit" size={15} />
          </button>
          {canAdjustStock && product.statusProduto === 'ATIVO' && (
            <button
              className="bc-row-action"
              type="button"
              title="Ajustar estoque"
              aria-label={`Ajustar estoque de ${product.nome}`}
              onClick={onAdjust}
            >
              <Icon name="stock" size={15} />
            </button>
          )}
          <div className="bc-product-menu-wrap">
            <button
              className={`bc-row-action${menuOpen ? ' is-open' : ''}`}
              type="button"
              title="Mais ações"
              aria-label={`Mais ações para ${product.nome}`}
              aria-expanded={menuOpen}
              onClick={onToggleMenu}
            >
              <Icon name="more" size={17} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  className="bc-product-menu"
                  initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="menu"
                >
                  <button type="button" role="menuitem" onClick={onDuplicate}>
                    <Icon name="copy" size={14} /> Duplicar cadastro
                  </button>
                  {canDeactivate && product.statusProduto === 'ATIVO' && (
                    <button
                      className="is-danger"
                      type="button"
                      role="menuitem"
                      onClick={onDeactivate}
                    >
                      <Icon name="ban" size={14} /> Inativar produto
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </td>
    </motion.tr>
  );
}

function ProductDialog({
  mode,
  product,
  categories,
  suggestedSku,
  reduceMotion,
  onClose,
  onSubmit,
}: {
  mode: 'edit' | 'duplicate';
  product: Produto;
  categories: CategoriaProduto[];
  suggestedSku: string;
  reduceMotion: boolean;
  onClose: () => void;
  onSubmit: (submission: ProductDialogSubmission) => Promise<void>;
}) {
  const [name, setName] = useState(mode === 'duplicate' ? `${product.nome} (cópia)` : product.nome);
  const [sku, setSku] = useState(suggestedSku);
  const [categoryId, setCategoryId] = useState(String(product.categoriaId ?? ''));
  const [description, setDescription] = useState(product.descricao ?? '');
  const [minimum, setMinimum] = useState(String(product.estoqueMinimo));
  const [unit, setUnit] = useState(product.unidade);
  const [hasExpiry, setHasExpiry] = useState(product.possuiValidade);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const basePayload = {
      nome: name.trim(),
      descricao: description.trim() || null,
      categoriaId: Number(categoryId),
      estoqueMinimo: Number(minimum),
      unidade: unit,
      possuiValidade: hasExpiry,
    };
    setSaving(true);
    try {
      if (mode === 'duplicate') {
        await onSubmit({
          mode: 'duplicate',
          payload: { ...basePayload, codigo: sku.trim().toUpperCase() },
        });
      } else {
        await onSubmit({ mode: 'edit', payload: basePayload });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      className="bc-product-dialog-scrim"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.section
        className="bc-product-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-dialog-title"
        initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: 5 }}
        transition={{ duration: 0.22 }}
      >
        <header className="bc-product-dialog-header">
          <div>
            <p className="bc-kicker"><span>{mode === 'edit' ? '01' : '02'}</span> Catálogo</p>
            <h2 id="product-dialog-title">
              {mode === 'edit' ? 'Editar produto' : 'Duplicar cadastro'}
            </h2>
            <p>
              {mode === 'edit'
                ? 'Atualize os dados descritivos sem alterar o histórico de estoque.'
                : 'A cópia começa sem saldo; o estoque permanece vinculado ao original.'}
            </p>
          </div>
          <button className="bc-icon-button" type="button" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </header>
        <form className="bc-product-form" onSubmit={(event) => void submit(event)}>
          <label>
            Nome do produto
            <input
              autoFocus
              required
              minLength={3}
              maxLength={150}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {mode === 'duplicate' ? (
            <label>
              SKU da cópia
              <input
                required
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9][A-Za-z0-9_-]*"
                value={sku}
                onChange={(event) => setSku(event.target.value.toUpperCase())}
              />
            </label>
          ) : (
            <label>
              SKU
              <input value={product.sku} disabled />
            </label>
          )}
          <label>
            Categoria
            <select
              required
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              <option value="">Selecione uma categoria</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.nome}</option>
              ))}
            </select>
          </label>
          <label>
            Estoque mínimo
            <input
              type="number"
              min="0"
              step="1"
              required
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
            />
          </label>
          <label>
            Unidade
            <select required value={unit} onChange={(event) => setUnit(event.target.value)}>
              {['UN', 'CX', 'PCT', 'KG', 'G', 'L', 'ML'].map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="bc-product-form-wide">
            Descrição
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label className="bc-product-checkbox bc-product-form-wide">
            <input
              type="checkbox"
              checked={hasExpiry}
              onChange={(event) => setHasExpiry(event.target.checked)}
            />
            Acompanhar validade dos lotes
          </label>
          <div className="bc-product-dialog-actions bc-product-form-wide">
            <button className="bc-button-secondary" type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="bc-button-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando…' : mode === 'edit' ? 'Salvar alterações' : 'Criar cópia'}
            </button>
          </div>
        </form>
      </motion.section>
    </motion.div>
  );
}

function StockDialog({
  product,
  reduceMotion,
  onClose,
  onSubmit,
}: {
  product: Produto;
  reduceMotion: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    produtoId: number;
    quantidadeNova: number;
    observacao: string;
    numeroLote?: string;
    dataValidade?: string;
  }) => Promise<void>;
}) {
  const [quantity, setQuantity] = useState(String(product.estoque));
  const [reason, setReason] = useState('');
  const [batch, setBatch] = useState('');
  const [expiry, setExpiry] = useState('');
  const [saving, setSaving] = useState(false);
  const requiresBatch = Number(quantity) > product.estoque;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        produtoId: product.id,
        quantidadeNova: Number(quantity),
        observacao: reason.trim(),
        ...(requiresBatch ? { numeroLote: batch.trim() } : {}),
        ...(requiresBatch && product.possuiValidade ? { dataValidade: expiry } : {}),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      className="bc-product-dialog-scrim"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.section
        className="bc-product-dialog bc-stock-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-dialog-title"
        initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: 5 }}
        transition={{ duration: 0.22 }}
      >
        <header className="bc-product-dialog-header">
          <div>
            <p className="bc-kicker"><span>03</span> Ajuste rastreável</p>
            <h2 id="stock-dialog-title">Ajustar estoque</h2>
            <p>{product.nome} · saldo atual {formatNumber(product.estoque)} {product.unidade}</p>
          </div>
          <button className="bc-icon-button" type="button" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </header>
        <form className="bc-product-form" onSubmit={(event) => void submit(event)}>
          <label>
            Novo saldo ({product.unidade})
            <input
              autoFocus
              type="number"
              min="0"
              step="1"
              required
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          <label className="bc-product-form-wide">
            Justificativa
            <textarea
              required
              maxLength={255}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Descreva o motivo deste ajuste"
            />
          </label>
          {requiresBatch && (
            <>
              <label>
                Número do lote
                <input
                  required
                  maxLength={80}
                  value={batch}
                  onChange={(event) => setBatch(event.target.value)}
                />
              </label>
              {product.possuiValidade && (
                <label>
                  Data de validade
                  <input
                    required
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={expiry}
                    onChange={(event) => setExpiry(event.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <p className="bc-stock-dialog-note bc-product-form-wide">
            {requiresBatch
              ? 'O aumento cria ou atualiza um lote e registra a movimentação no histórico.'
              : 'A redução será distribuída pelos lotes segundo a regra FEFO e registrada na auditoria.'}
          </p>
          <div className="bc-product-dialog-actions bc-product-form-wide">
            <button className="bc-button-secondary" type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="bc-button-primary" type="submit" disabled={saving}>
              {saving ? 'Registrando…' : 'Confirmar ajuste'}
            </button>
          </div>
        </form>
      </motion.section>
    </motion.div>
  );
}

function makeCopySku(product: Produto, products: Produto[]): string {
  const base = (product.sku || `PRODUTO-${product.id}`)
    .replace(/-COPIA(?:-\d+)?$/u, '')
    .slice(0, 43);
  const existing = new Set(products.map((item) => item.sku.toUpperCase()));
  let suffix = '-COPIA';
  let candidate = `${base}${suffix}`;
  let index = 2;
  while (existing.has(candidate.toUpperCase())) {
    suffix = `-COPIA-${index}`;
    candidate = `${base.slice(0, 50 - suffix.length)}${suffix}`;
    index += 1;
  }
  return candidate;
}

function downloadCsv(products: Produto[]) {
  const columns = [
    ['SKU', (product: Produto) => product.sku],
    ['Produto', (product: Produto) => product.nome],
    ['Descrição', (product: Produto) => product.descricao ?? ''],
    ['Categoria', (product: Produto) => product.categoria],
    ['Estoque', (product: Produto) => product.estoque],
    ['Estoque mínimo', (product: Produto) => product.estoqueMinimo],
    ['Unidade', (product: Produto) => product.unidade],
    ['Status', (product: Produto) => product.statusProduto],
    ['Status do estoque', (product: Produto) => product.status],
    ['Atualizado em', (product: Produto) => product.atualizadoEm ?? ''],
  ] as const;
  const escape = (value: string | number) => `"${String(value).replace(/"/gu, '""')}"`;
  const rows = [
    columns.map(([label]) => escape(label)).join(';'),
    ...products.map((product) =>
      columns.map(([, getValue]) => escape(getValue(product))).join(';')
    ),
  ];
  const blob = new Blob([`\uFEFF${rows.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'babycare-produtos.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

function ProductsPage() {
  const reduceMotion = useReducedMotion() ?? false;
  const user = useMemo(readUser, []);
  const role = normalizeRole(user.perfil);
  const canAdminister = role === 'ADMINISTRADOR';
  const canAdjustStock = role === 'GERENTE' || role === 'ADMINISTRADOR';
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => getParams(searchParams), [searchParams]);
  const [products, setProducts] = useState<Produto[]>([]);
  const [categories, setCategories] = useState<CategoriaProduto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<Notice>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(lerSidebarRecolhida);
  const searchRef = useRef<HTMLInputElement>(null);

  const loadCatalog = useCallback(async (signal?: AbortSignal): Promise<boolean> => {
    setLoading(true);
    setError('');
    try {
      const catalog = await carregarCatalogo(signal ?? new AbortController().signal);
      if (!signal?.aborted) {
        setProducts(catalog.produtos);
        setCategories(catalog.categorias);
      }
      return true;
    } catch (cause: unknown) {
      if (signal?.aborted) return false;
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o catálogo.');
      return false;
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Produtos | Babycare';
    const controller = new AbortController();
    void loadCatalog(controller.signal);
    return () => {
      controller.abort();
      document.title = 'Login | Babycare';
    };
  }, [loadCatalog]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModal(null);
        setOpenMenuId(null);
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!modal) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [modal]);

  const visibleProducts = useMemo(() => {
    const search = filters.search.trim().toLocaleLowerCase('pt-BR');
    return products.filter((product) => {
      const matchesSearch =
        !search ||
        [product.nome, product.sku, product.categoria, product.descricao ?? '']
          .some((value) => value.toLocaleLowerCase('pt-BR').includes(search));
      const matchesCategory =
        !filters.categoryId || String(product.categoriaId ?? '') === filters.categoryId;
      const matchesStatus =
        filters.status === 'TODOS' || product.statusProduto === filters.status;
      const matchesStock = !filters.stock || product.status === filters.stock;
      return matchesSearch && matchesCategory && matchesStatus && matchesStock;
    });
  }, [filters, products]);

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / PAGE_SIZE));
  const currentPage = Math.min(filters.page, totalPages);
  const pageProducts = visibleProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );
  const metrics = useMemo(
    () => ({
      total: products.length,
      active: products.filter((product) => product.statusProduto === 'ATIVO').length,
      low: products.filter((product) => product.status === 'BAIXO').length,
      empty: products.filter((product) => product.status === 'SEM_ESTOQUE').length,
    }),
    [products]
  );
  const hasFilters =
    Boolean(filters.search.trim() || filters.categoryId || filters.stock) ||
    filters.status !== 'ATIVO';
  const firstResult = visibleProducts.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastResult = Math.min(currentPage * PAGE_SIZE, visibleProducts.length);

  useEffect(() => {
    if (filters.page > totalPages) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (totalPages > 1) next.set('pagina', String(totalPages));
        else next.delete('pagina');
        return next;
      }, { replace: true });
    }
  }, [filters.page, setSearchParams, totalPages]);

  function updateParams(updates: Record<string, string>, replace = true) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(updates).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      if (!Object.prototype.hasOwnProperty.call(updates, 'pagina')) next.delete('pagina');
      return next;
    }, { replace });
  }

  function showNotice(type: 'success' | 'error', text: string) {
    setNotice({ type, text });
  }

  async function refreshAfterMutation(message: string) {
    setModal(null);
    setOpenMenuId(null);
    const refreshed = await loadCatalog();
    if (!refreshed) {
      showNotice('error', `${message} Não foi possível atualizar a lista; recarregue para conferir.`);
      return;
    }
    showNotice('success', message);
  }

  async function handleProductSubmit(
    product: Produto,
    submission: ProductDialogSubmission
  ) {
    try {
      if (submission.mode === 'edit') {
        await editarProduto(product.id, submission.payload);
        await refreshAfterMutation('Produto atualizado.');
      } else {
        await criarProduto(submission.payload);
        await refreshAfterMutation('Cópia criada sem saldo de estoque.');
      }
    } catch (cause: unknown) {
      showNotice(
        'error',
        cause instanceof Error ? cause.message : 'Não foi possível salvar o produto.'
      );
    }
  }

  async function handleStockAdjustment(payload: {
    produtoId: number;
    quantidadeNova: number;
    observacao: string;
    numeroLote?: string;
    dataValidade?: string;
  }) {
    try {
      await ajustarEstoque(payload);
      await refreshAfterMutation('Ajuste registrado no histórico de estoque.');
    } catch (cause: unknown) {
      showNotice(
        'error',
        cause instanceof Error ? cause.message : 'Não foi possível ajustar o estoque.'
      );
    }
  }

  async function handleDeactivate(product: Produto) {
    setOpenMenuId(null);
    const confirmado = await confirmarAcao(
      `Inativar "${product.nome}"? O histórico será preservado. Produtos com saldo ativo não podem ser inativados.`,
      'Inativar produto',
      'Inativar'
    );
    if (!confirmado) {
      return;
    }
    try {
      await desativarProduto(product.id);
      await refreshAfterMutation('Produto inativado. O histórico foi preservado.');
    } catch (cause: unknown) {
      showNotice(
        'error',
        cause instanceof Error ? cause.message : 'Não foi possível inativar o produto.'
      );
    }
  }

  async function copySku(sku: string) {
    try {
      await navigator.clipboard.writeText(sku);
      showNotice('success', `SKU ${sku} copiado.`);
    } catch {
      showNotice('error', 'Não foi possível copiar o SKU neste navegador.');
    }
  }

  async function handleLogout() {
    try {
      await fetch(`${API_URL.replace(/\/$/u, '')}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (cause: unknown) {
      console.warn('[Produtos] Não foi possível encerrar a sessão no servidor.', cause);
    } finally {
      ['babycareUsuario', 'babycareUser'].forEach((key) => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });
      window.location.assign('/login');
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    searchRef.current?.blur();
  }

  function handleExport() {
    if (visibleProducts.length === 0) {
      showNotice('error', 'Não há produtos nos filtros atuais para exportar.');
      return;
    }
    downloadCsv(visibleProducts);
    showNotice('success', `${formatNumber(visibleProducts.length)} produtos exportados.`);
  }

  function selectMetric(metric: 'total' | 'active' | 'low' | 'empty') {
    if (metric === 'total') updateParams({ status: 'TODOS', estoque: '' });
    if (metric === 'active') updateParams({ status: 'ATIVO', estoque: '' });
    if (metric === 'low') updateParams({ status: 'TODOS', estoque: 'BAIXO' });
    if (metric === 'empty') updateParams({ status: 'TODOS', estoque: 'SEM_ESTOQUE' });
  }

  const searchTerm = filters.search;
  const roleLabel = user.perfil.replaceAll('_', ' ').toLocaleLowerCase('pt-BR');
  const avatar = initials(user.nome);

  return (
    <div className={`bc-app bc-products-app min-h-screen${sidebarCollapsed ? ' has-collapsed-sidebar' : ''}`}>
      <Sidebar
        user={user}
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        reduceMotion={reduceMotion}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapsed={() => {
          const next = !sidebarCollapsed;
          setSidebarCollapsed(next);
          salvarSidebarRecolhida(next);
        }}
        onLogout={() => void handleLogout()}
        onHelp={() => showNotice('success', 'Ajuda e suporte será conectado nesta etapa do produto.')}
      />
      <main className="bc-main">
        <header className="bc-topbar">
          <div className="bc-topbar-title">
            <button
              className="bc-icon-button bc-menu-trigger"
              type="button"
              aria-label="Abrir menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <div>
              <p className="bc-breadcrumb">Babycare <span>/</span> <strong>Produtos</strong></p>
              <h1>Produtos</h1>
            </div>
          </div>
          <div className="bc-topbar-tools">
            <form className="bc-global-search" role="search" onSubmit={handleSearchSubmit}>
              <Icon name="search" size={16} />
              <input
                ref={searchRef}
                aria-label="Buscar produtos"
                aria-keyshortcuts="/"
                title="Pressione / ou Ctrl+K para pesquisar"
                type="search"
                placeholder="Buscar produto, SKU..."
                value={searchTerm}
                onChange={(event) => updateParams({ busca: event.target.value })}
              />
              <span className="bc-search-hint">Ctrl K</span>
            </form>
            <span className="bc-topbar-rule" aria-hidden="true" />
            <div className="bc-topbar-profile">
              <span className="bc-avatar" aria-hidden="true">{avatar}</span>
              <span className="bc-user-copy">
                <strong>{user.nome}</strong>
                <small>{roleLabel || 'Perfil de acesso'}</small>
              </span>
            </div>
          </div>
        </header>

        <div className="bc-content bc-products-content">
          <section className="bc-products-heading">
            <div className="bc-products-heading-copy">
              <span className="bc-products-heading-icon" aria-hidden="true">
                <ModuleIcon name="package" size={22} />
              </span>
              <div>
                <div className="bc-products-title-line">
                  <h2>Produtos</h2>
                  <span className="bc-products-count">{formatNumber(metrics.total)} no catálogo</span>
                </div>
                <p>Consulte o catálogo e acompanhe os níveis de estoque em um só lugar.</p>
              </div>
            </div>
            <div className="bc-products-header-actions">
              <button className="bc-button-secondary" type="button" onClick={handleExport}>
                <Icon name="download" size={15} /> Exportar CSV
              </button>
              <Link className="bc-button-primary" to="/formulario-produto" data-shortcut="new">
                <Icon name="plus" size={16} /> Cadastrar produto
              </Link>
            </div>
          </section>

          <section className="bc-product-metrics" aria-label="Indicadores do catálogo">
            <button
              className={`bc-product-metric is-total${filters.status === 'TODOS' && !filters.stock ? ' is-selected' : ''}`}
              type="button"
              aria-pressed={filters.status === 'TODOS' && !filters.stock}
              onClick={() => selectMetric('total')}
            >
              <span className="bc-product-metric-icon" aria-hidden="true">
                <ModuleIcon name="package" />
              </span>
              <span className="bc-product-metric-copy">
                <span className="bc-product-metric-top">Catálogo completo</span>
                <strong className="tabular-nums">{formatNumber(metrics.total)}</strong>
                <span className="bc-product-metric-caption">produtos cadastrados</span>
              </span>
            </button>
            <button
              className={`bc-product-metric is-active${filters.status === 'ATIVO' && !filters.stock ? ' is-selected' : ''}`}
              type="button"
              aria-pressed={filters.status === 'ATIVO' && !filters.stock}
              onClick={() => selectMetric('active')}
            >
              <span className="bc-product-metric-icon" aria-hidden="true">
                <ModuleIcon name="package-check" />
              </span>
              <span className="bc-product-metric-copy">
                <span className="bc-product-metric-top">Em operação</span>
                <strong className="tabular-nums">{formatNumber(metrics.active)}</strong>
                <span className="bc-product-metric-caption">ativos</span>
              </span>
            </button>
            <button
              className={`bc-product-metric is-low${filters.stock === 'BAIXO' ? ' is-selected' : ''}`}
              type="button"
              aria-pressed={filters.stock === 'BAIXO'}
              onClick={() => selectMetric('low')}
            >
              <span className="bc-product-metric-icon" aria-hidden="true">
                <ModuleIcon name="alert-triangle" />
              </span>
              <span className="bc-product-metric-copy">
                <span className="bc-product-metric-top">Atenção</span>
                <strong className="tabular-nums">{formatNumber(metrics.low)}</strong>
                <span className="bc-product-metric-caption">estoque baixo</span>
              </span>
            </button>
            <button
              className={`bc-product-metric is-empty${filters.stock === 'SEM_ESTOQUE' ? ' is-selected' : ''}`}
              type="button"
              aria-pressed={filters.stock === 'SEM_ESTOQUE'}
              onClick={() => selectMetric('empty')}
            >
              <span className="bc-product-metric-icon" aria-hidden="true">
                <ModuleIcon name="package-x" />
              </span>
              <span className="bc-product-metric-copy">
                <span className="bc-product-metric-top">Crítico</span>
                <strong className="tabular-nums">{formatNumber(metrics.empty)}</strong>
                <span className="bc-product-metric-caption">sem estoque</span>
              </span>
            </button>
          </section>

          <section className="bc-product-table-panel" aria-labelledby="catalog-table-heading">
            <header className="bc-product-table-header">
              <div className="bc-product-table-title">
                <span className="bc-product-table-mark" aria-hidden="true">
                  <ModuleIcon name="package" />
                </span>
                <div>
                  <p className="bc-kicker"><span>01</span> Inventário de produtos</p>
                  <h2 id="catalog-table-heading">Catálogo</h2>
                </div>
              </div>
              <span className="bc-product-result-count" aria-live="polite">
                {formatNumber(visibleProducts.length)} {visibleProducts.length === 1 ? 'produto' : 'produtos'}
              </span>
            </header>
            <div className="bc-product-filters">
              <label className="bc-product-search">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  aria-label="Pesquisar por nome, SKU, código ou categoria"
                  placeholder="Nome, SKU, código ou categoria"
                  value={searchTerm}
                  onChange={(event) => updateParams({ busca: event.target.value })}
                />
              </label>
              <label className="bc-product-select">
                <span>Categoria</span>
                <select
                  aria-label="Filtrar por categoria"
                  value={filters.categoryId}
                  onChange={(event) => updateParams({ categoriaId: event.target.value })}
                >
                  <option value="">Todas</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.nome}</option>
                  ))}
                </select>
              </label>
              <label className="bc-product-select">
                <span>Status</span>
                <select
                  aria-label="Filtrar por status"
                  value={filters.status}
                  onChange={(event) => updateParams({ status: event.target.value })}
                >
                  <option value="ATIVO">Ativos</option>
                  <option value="INATIVO">Inativos</option>
                  <option value="TODOS">Todos</option>
                </select>
              </label>
              <label className="bc-product-select">
                <span>Estoque</span>
                <select
                  aria-label="Filtrar por situação do estoque"
                  value={filters.stock}
                  onChange={(event) => updateParams({ estoque: event.target.value })}
                >
                  <option value="">Todos</option>
                  <option value="NORMAL">Normal</option>
                  <option value="BAIXO">Baixo</option>
                  <option value="SEM_ESTOQUE">Sem estoque</option>
                </select>
              </label>
              <AnimatePresence>
                {hasFilters && (
                  <motion.button
                    className="bc-product-clear"
                    type="button"
                    initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: 3 }}
                    transition={{ duration: 0.18 }}
                    onClick={() =>
                      setSearchParams((current) => {
                        const next = new URLSearchParams(current);
                        ['busca', 'categoriaId', 'estoque', 'pagina'].forEach((key) =>
                          next.delete(key)
                        );
                        next.delete('status');
                        return next;
                      }, { replace: true })
                    }
                  >
                    Limpar filtros
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
            <div className="bc-product-table-scroll">
              <table className="bc-products-table">
                <thead>
                  <tr>
                    <th scope="col">Produto</th>
                    <th scope="col">SKU</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Estoque / mínimo</th>
                    <th scope="col">Status</th>
                    <th scope="col">Atualizado</th>
                    <th scope="col"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false} mode="popLayout">
                    {!loading && pageProducts.map((product) => (
                      <ProductRow
                        key={product.id}
                        product={product}
                        canAdjustStock={canAdjustStock}
                        canDeactivate={canAdminister}
                        menuOpen={openMenuId === product.id}
                        reduceMotion={reduceMotion}
                        onCopy={(sku) => void copySku(sku)}
                        onEdit={() => setModal({ kind: 'edit', product })}
                        onAdjust={() => setModal({ kind: 'stock', product })}
                        onDuplicate={() => {
                          setOpenMenuId(null);
                          setModal({ kind: 'duplicate', product });
                        }}
                        onDeactivate={() => void handleDeactivate(product)}
                        onToggleMenu={() =>
                          setOpenMenuId((current) => (current === product.id ? null : product.id))
                        }
                      />
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
              <AnimatePresence mode="wait">
                {loading && (
                  <motion.div
                    className="bc-product-empty-state"
                    key="loading"
                    initial={reduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reduceMotion ? undefined : { opacity: 0 }}
                    role="status"
                  >
                    <span className="bc-loading-mark" aria-hidden="true" />
                    Carregando catálogo...
                  </motion.div>
                )}
                {!loading && !error && visibleProducts.length === 0 && (
                  <motion.div
                    className="bc-product-empty-state"
                    key="empty"
                    initial={reduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reduceMotion ? undefined : { opacity: 0 }}
                  >
                    <span className="bc-empty-mark" aria-hidden="true"><Icon name="box" size={20} /></span>
                    <strong>Nenhum produto encontrado</strong>
                    <span>Ajuste os filtros ou limpe a busca para ver o catálogo completo.</span>
                  </motion.div>
                )}
                {!loading && error && (
                  <motion.div
                    className="bc-product-empty-state is-error"
                    key="error"
                    initial={reduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    role="alert"
                  >
                    <strong>Não foi possível carregar os produtos.</strong>
                    <span>{error}</span>
                    <button className="bc-button-secondary" type="button" onClick={() => void loadCatalog()}>
                      Tentar novamente
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <footer className="bc-product-pagination">
              <span>
                Mostrando <strong>{formatNumber(firstResult)}–{formatNumber(lastResult)}</strong> de{' '}
                <strong>{formatNumber(visibleProducts.length)}</strong> produtos
              </span>
              <div className="bc-pagination-controls">
                <button
                  className="bc-pagination-button"
                  type="button"
                  aria-label="Página anterior"
                  disabled={currentPage <= 1 || loading}
                  onClick={() => updateParams({ pagina: String(currentPage - 1) }, false)}
                >
                  <Icon name="left" size={15} />
                  <span>Anterior</span>
                </button>
                <span className="bc-pagination-current">
                  <strong>{formatNumber(currentPage)}</strong>
                  <span>/</span>
                  {formatNumber(totalPages)}
                </span>
                <button
                  className="bc-pagination-button"
                  type="button"
                  aria-label="Próxima página"
                  disabled={currentPage >= totalPages || loading}
                  onClick={() => updateParams({ pagina: String(currentPage + 1) }, false)}
                >
                  <span>Próxima</span>
                  <Icon name="right" size={15} />
                </button>
              </div>
            </footer>
          </section>
        </div>
      </main>

      <AnimatePresence>
        {modal?.kind === 'edit' || modal?.kind === 'duplicate' ? (
          <ProductDialog
            key={`${modal.kind}-${modal.product.id}`}
            mode={modal.kind}
            product={modal.product}
            categories={categories}
            reduceMotion={reduceMotion}
            suggestedSku={modal.kind === 'duplicate' ? makeCopySku(modal.product, products) : modal.product.sku}
            onClose={() => setModal(null)}
            onSubmit={(submission) => handleProductSubmit(modal.product, submission)}
          />
        ) : modal?.kind === 'stock' ? (
          <StockDialog
            key={`stock-${modal.product.id}`}
            product={modal.product}
            reduceMotion={reduceMotion}
            onClose={() => setModal(null)}
            onSubmit={handleStockAdjustment}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {notice && (
          <motion.div
            className={`bc-toast bc-product-toast is-${notice.type}`}
            role={notice.type === 'error' ? 'alert' : 'status'}
            initial={reduceMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 5 }}
          >
            {notice.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default ProductsPage;
