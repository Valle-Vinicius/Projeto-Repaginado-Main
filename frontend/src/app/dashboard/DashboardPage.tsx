import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logo from '../../assets/images/babycare-logo.png';
import { API_URL } from '../api';
import { carregarDashboard } from './api';
import ModuleIcon, { type ModuleIconName } from '../components/ModuleIcon';
import {
  carregarFiltros,
  lerSidebarRecolhida,
  salvarFiltros,
  salvarSidebarRecolhida,
} from '../../js/core/preferences.js';
import type {
  AtividadeDashboard,
  DadosDashboard,
  LoteAlerta,
  MovimentacaoPorDia,
  PeriodoDashboard,
  ProdutoAlerta,
  ProdutoMovimentado,
} from './types';
import './dashboard.css';

interface UsuarioDashboard {
  nome: string;
  perfil: string;
}

interface NavegacaoItem {
  href: string;
  label: string;
  icon: ModuleIconName;
  managerOnly?: boolean;
  badge?: 'estoque' | 'validade';
}

type IconName =
  | 'search'
  | 'refresh'
  | 'arrow'
  | 'logout'
  | 'menu'
  | 'close';

const PERIOD_OPTIONS: { value: PeriodoDashboard; label: string; caption: string }[] = [
  { value: 'hoje', label: 'Hoje', caption: 'hoje' },
  { value: '7d', label: 'Últimos 7 dias', caption: 'nos últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias', caption: 'nos últimos 30 dias' },
  { value: 'mes', label: 'Este mês', caption: 'neste mês' },
];

const NAV_ITEMS: NavegacaoItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/produtos', label: 'Produtos', icon: 'package' },
  { href: '/estoque', label: 'Estoque', icon: 'warehouse', badge: 'estoque' },
  { href: '/recebimentos', label: 'Recebimentos', icon: 'package-check' },
  { href: '/expedicoes', label: 'Expedições', icon: 'truck' },
  { href: '/validade', label: 'Validade', icon: 'calendar-clock', badge: 'validade' },
  { href: '/relatorios', label: 'Relatórios', icon: 'chart' },
  { href: '/auditoria', label: 'Auditoria', icon: 'clipboard-check' },
  { href: '/usuarios', label: 'Usuários', icon: 'users', managerOnly: true },
];

const PERIOD_LABELS: Record<PeriodoDashboard, string> = {
  hoje: 'hoje',
  '7d': 'nos últimos 7 dias',
  '30d': 'nos últimos 30 dias',
  mes: 'neste mês',
};

const ICONS: Record<IconName, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  refresh: (
    <path d="M20 11a8 8 0 0 0-14.8-4L4 9m0-4v4h4M4 13a8 8 0 0 0 14.8 4L20 15m0 4v-4h-4" />
  ),
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  logout: <path d="M10 5H5v14h5m4-11 4 4-4 4m-6-4h10" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
};

function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

function readUsuario(): UsuarioDashboard {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['babycareUsuario', 'babycareUser']) {
      const saved = storage.getItem(key);
      if (!saved) continue;

      try {
        const value: unknown = JSON.parse(saved);
        if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
        const record = value as Record<string, unknown>;
        return {
          nome: typeof record.nome === 'string' ? record.nome : 'Usuário Babycare',
          perfil: String(
            record.perfilCodigo || record.perfil || record.cargo || record.role || ''
          ),
        };
      } catch {
        continue;
      }
    }
  }
  return { nome: 'Usuário Babycare', perfil: '' };
}

function normalizarPerfil(perfil: string): string {
  return perfil
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .replace(/[_-]+/gu, ' ')
    .toLocaleLowerCase('pt-BR')
    .replace(/(^|\s)\S/gu, (letter) => letter.toLocaleUpperCase('pt-BR'));
}

function getIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/u).filter(Boolean);
  if (partes.length === 0) return 'U';
  return partes.length > 1
    ? `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase()
    : partes[0].slice(0, 2).toUpperCase();
}

function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits }).format(value);
}

function formatQuantity(value: number): string {
  return formatNumber(value, 3);
}

function formatDate(value: string): string {
  const dateValue = value.slice(0, 10);
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function buildChart(points: MovimentacaoPorDia[], key: 'entradas' | 'saidas'): string {
  if (points.length === 0) return '';
  const maximum = Math.max(1, ...points.flatMap((point) => [point.entradas, point.saidas]));
  return points
    .map((point, index) => {
      const x = points.length === 1 ? 500 : (index / (points.length - 1)) * 1000;
      const y = 206 - (point[key] / maximum) * 176;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function areaPath(points: string): string {
  if (!points) return '';
  const coordinates = points.split(' ');
  const firstX = coordinates[0].split(',')[0];
  const lastX = coordinates[coordinates.length - 1].split(',')[0];
  return `M ${firstX} 208 L ${coordinates.join(' L ')} L ${lastX} 208 Z`;
}

function getFirstName(user: UsuarioDashboard): string {
  const name = user.nome.trim();
  return name ? name.split(/\s+/u)[0] : 'Marina';
}

function useSystemReducedMotion(): boolean {
  return useReducedMotion() ?? false;
}

function Sidebar({
  user,
  data,
  open,
  collapsed,
  reduceMotion,
  onClose,
  onToggleCollapsed,
  onLogout,
  onHelp,
}: {
  user: UsuarioDashboard;
  data: DadosDashboard | null;
  open: boolean;
  collapsed: boolean;
  reduceMotion: boolean;
  onClose: () => void;
  onToggleCollapsed: () => void;
  onLogout: () => void;
  onHelp: () => void;
}) {
  const [query, setQuery] = useState('');
  const location = useLocation();
  const normalizedRole = user.perfil
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toUpperCase()
    .replace(/[ -]+/gu, '_');
  const canManageUsers = ['GERENTE', 'ADMINISTRADOR'].includes(normalizedRole);
  const lowStockCount = data
    ? data.resumo.estoqueBaixo + data.resumo.semEstoque
    : 0;
  const expiryCount = data?.resumoValidades.produtosPendentes ?? 0;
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
            const active = location.pathname.replace(/\/+$/u, '') === item.href;
            const badgeCount =
              item.badge === 'estoque'
                ? lowStockCount
                : item.badge === 'validade'
                  ? expiryCount
                  : 0;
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
                {badgeCount > 0 && (
                  <span className={`bc-nav-badge bc-nav-badge-${item.badge}`}>
                    {badgeCount > 99 ? '99+' : formatNumber(badgeCount)}
                  </span>
                )}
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
          <span className="bc-avatar" aria-hidden="true">{getIniciais(user.nome)}</span>
          <span className="bc-user-copy">
            <strong>{user.nome}</strong>
            <small>{normalizarPerfil(user.perfil) || 'Perfil de acesso'}</small>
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

function DashboardHeader({
  user,
  search,
  onSearchChange,
  onSearch,
  onOpenMenu,
  searchRef,
}: {
  user: UsuarioDashboard;
  search: string;
  onSearchChange: (value: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onOpenMenu: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <header className="bc-topbar">
      <div className="bc-topbar-title">
        <button
          className="bc-icon-button bc-menu-trigger"
          type="button"
          aria-label="Abrir menu"
          onClick={onOpenMenu}
        >
          <Icon name="menu" />
        </button>
        <div>
          <p className="bc-breadcrumb">Babycare <span>/</span> <strong>Dashboard</strong></p>
          <h1>Dashboard</h1>
        </div>
      </div>
      <div className="bc-topbar-tools">
        <form className="bc-global-search" role="search" onSubmit={onSearch}>
          <Icon name="search" />
          <input
            ref={searchRef}
            type="search"
            aria-label="Buscar produtos"
            aria-keyshortcuts="/"
            title="Pressione / ou Ctrl+K para pesquisar"
            placeholder="Buscar produto, SKU..."
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <span className="bc-search-hint">Ctrl K</span>
        </form>
        <span className="bc-topbar-rule" aria-hidden="true" />
        <div className="bc-topbar-profile">
          <span className="bc-avatar bc-avatar-small" aria-hidden="true">
            {getIniciais(user.nome)}
          </span>
          <span className="bc-user-copy">
            <strong>{user.nome}</strong>
            <small>{normalizarPerfil(user.perfil) || 'Perfil de acesso'}</small>
          </span>
        </div>
      </div>
    </header>
  );
}

function MetricBlock({
  number,
  title,
  note,
  className,
  children,
  reduceMotion,
  delay = 0,
}: {
  number: string;
  title: string;
  note: string;
  className: string;
  children?: ReactNode;
  reduceMotion: boolean;
  delay?: number;
}) {
  return (
    <motion.article
      className={`bc-metric ${className}`}
      initial={reduceMotion ? false : { opacity: 0, y: 9 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay, ease: 'easeOut' }}
    >
      <span className="bc-metric-label">{title}</span>
      <strong className="bc-metric-number tabular-nums">{number}</strong>
      <span className="bc-metric-note">{note}</span>
      {children}
    </motion.article>
  );
}

function MovementChart({
  data,
  period,
  reduceMotion,
}: {
  data: DadosDashboard;
  period: PeriodoDashboard;
  reduceMotion: boolean;
}) {
  const entries = useMemo(() => buildChart(data.grafico, 'entradas'), [data.grafico]);
  const exits = useMemo(() => buildChart(data.grafico, 'saidas'), [data.grafico]);
  const labels = useMemo(() => {
    if (data.grafico.length === 0) return [];
    const count = Math.min(5, data.grafico.length);
    return Array.from({ length: count }, (_, index) => {
      const pointIndex =
        count === 1
          ? 0
          : Math.round((index / (count - 1)) * (data.grafico.length - 1));
      return data.grafico[pointIndex];
    });
  }, [data.grafico]);

  return (
    <motion.section
      className="bc-panel bc-flow-panel"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.08 }}
      aria-labelledby="flow-heading"
    >
      <div className="bc-panel-heading">
        <div>
          <p className="bc-kicker"><span>03</span> Fluxo do estoque</p>
          <h2 id="flow-heading">Entradas e saídas</h2>
        </div>
        <div className="bc-chart-legend">
          <span><i className="bc-legend-entry" /> Entradas</span>
          <span><i className="bc-legend-exit" /> Saídas</span>
        </div>
      </div>

      <div className="bc-flow-totals" aria-label={`Totais ${PERIOD_LABELS[period]}`}>
        <div className="bc-flow-total bc-flow-total-entry">
          <span>Entradas</span>
          <strong className="tabular-nums">{formatQuantity(data.resumo.entradasPeriodo)}</strong>
        </div>
        <div className="bc-flow-total bc-flow-total-exit">
          <span>Saídas</span>
          <strong className="tabular-nums">{formatQuantity(data.resumo.saidasPeriodo)}</strong>
        </div>
        <span className="bc-flow-context">{PERIOD_LABELS[period]}</span>
      </div>

      <div className="bc-chart" role="img" aria-label="Gráfico de entradas e saídas por dia">
        <div className="bc-chart-y-axis" aria-hidden="true">
          <span>{formatQuantity(Math.max(0, ...data.grafico.flatMap((item) => [item.entradas, item.saidas])))}</span>
          <span>{formatQuantity(Math.max(0, ...data.grafico.flatMap((item) => [item.entradas, item.saidas])) / 2)}</span>
          <span>0</span>
        </div>
        <div className="bc-chart-stage">
          <div className="bc-chart-grid" aria-hidden="true"><i /><i /><i /></div>
          {data.grafico.length > 0 && (
            <svg viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
              <path className="bc-chart-area bc-chart-area-entry" d={areaPath(entries)} />
              <path className="bc-chart-area bc-chart-area-exit" d={areaPath(exits)} />
              <motion.polyline
                className="bc-chart-line bc-chart-line-entry"
                points={entries}
                initial={reduceMotion ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
              />
              <motion.polyline
                className="bc-chart-line bc-chart-line-exit"
                points={exits}
                initial={reduceMotion ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.65, delay: 0.08, ease: 'easeOut' }}
              />
              {data.grafico.map((point, index) => {
                const max = Math.max(
                  1,
                  ...data.grafico.flatMap((item) => [item.entradas, item.saidas])
                );
                const x =
                  data.grafico.length === 1
                    ? 500
                    : (index / (data.grafico.length - 1)) * 1000;
                const entryY = 206 - (point.entradas / max) * 176;
                const exitY = 206 - (point.saidas / max) * 176;
                return (
                  <g key={`${point.data}-${index}`} className="bc-chart-data-point">
                    <circle cx={x} cy={entryY} r="3.5" className="bc-chart-point-entry">
                      <title>{`${formatDate(point.data)} · Entradas: ${formatQuantity(point.entradas)}`}</title>
                    </circle>
                    <circle cx={x} cy={exitY} r="3.5" className="bc-chart-point-exit">
                      <title>{`${formatDate(point.data)} · Saídas: ${formatQuantity(point.saidas)}`}</title>
                    </circle>
                  </g>
                );
              })}
            </svg>
          )}
          {data.grafico.length === 0 && (
            <p className="bc-chart-empty">Sem movimentações registradas neste período.</p>
          )}
        </div>
      </div>
      <div className="bc-chart-labels" aria-hidden="true">
        {labels.map((point, index) => (
          <span key={`${point.data}-${index}`}>{formatDate(point.data)}</span>
        ))}
      </div>
      <p className="bc-chart-footnote">
        <span className="bc-live-mark" /> Série diária · somente movimentações confirmadas
      </p>
    </motion.section>
  );
}

function AlertPanel({
  data,
  reduceMotion,
}: {
  data: DadosDashboard;
  reduceMotion: boolean;
}) {
  const alerts = [
    {
      code: 'A1',
      title: 'Produtos sem estoque',
      detail: 'Reposição imediata necessária',
      count: data.resumo.semEstoque,
      href: '/estoque?status=SEM_ESTOQUE',
      tone: 'critical',
    },
    {
      code: 'A2',
      title: 'Estoque abaixo do mínimo',
      detail: 'Abaixo do nível definido',
      count: data.resumo.estoqueBaixo,
      href: '/estoque?status=BAIXO',
      tone: 'warning',
    },
    {
      code: 'A3',
      title: 'Produtos com validade vencida',
      detail: 'Lotes vencidos com saldo ativo',
      count: data.resumoValidades.vencidos,
      href: '/validade?status=VENCIDOS',
      tone: 'critical',
    },
    {
      code: 'A4',
      title: 'Validade nos próximos 7 dias',
      detail: 'Lotes que exigem conferência',
      count: data.resumoValidades.ate7Dias,
      href: '/validade?status=CRITICO',
      tone: 'attention',
    },
  ].filter((alert) => alert.count > 0);

  return (
    <motion.section
      className="bc-panel bc-alert-panel"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.14 }}
      aria-labelledby="alerts-heading"
    >
      <div className="bc-panel-heading">
        <div>
          <p className="bc-kicker"><span>04</span> Sinais abertos</p>
          <h2 id="alerts-heading">Central de alertas</h2>
        </div>
        <span className="bc-count-mark">
          {String(alerts.length).padStart(2, '0')} <small>ativos</small>
        </span>
      </div>
      <div className="bc-alert-list" aria-live="polite">
        {alerts.length === 0 ? (
          <div className="bc-empty">
            <span className="bc-empty-mark">OK</span>
            <span><strong>Tudo em ordem</strong><small>Sem alertas de estoque ou validade.</small></span>
          </div>
        ) : (
          alerts.map((alert, index) => (
            <Link
              className={`bc-alert-row bc-alert-${alert.tone}`}
              to={alert.href}
              key={alert.code}
            >
              <span className="bc-alert-code">{alert.code}</span>
              <span className="bc-alert-copy">
                <strong>{alert.title}</strong>
                <small>{alert.detail}</small>
              </span>
              <span className="bc-alert-quantity tabular-nums">{formatNumber(alert.count)}</span>
              <Icon name="arrow" className="bc-alert-arrow" />
              <span className="sr-only">Abrir filtro correspondente</span>
              <motion.span
                className="bc-alert-enter"
                initial={reduceMotion ? false : { opacity: 0, x: -3 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: index * 0.04 }}
              />
            </Link>
          ))
        )}
      </div>
      <Link className="bc-panel-link" to="/estoque?status=BAIXO">
        Ver pendências <Icon name="arrow" />
      </Link>
    </motion.section>
  );
}

function ActivityTable({ items }: { items: AtividadeDashboard[] }) {
  return (
    <div className="bc-table-scroll">
      <table className="bc-activity-table">
        <thead>
          <tr>
            <th>Atividade</th>
            <th>Responsável</th>
            <th>Data</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td className="bc-table-empty" colSpan={4}>Nenhuma atividade neste período.</td></tr>
          ) : (
            items.slice(0, 8).map((activity) => (
              <tr key={activity.id}>
                <td>
                  <span className={`bc-activity-type bc-activity-${activity.tipo.toLowerCase()}`}>
                    {activity.tipo === 'ENTRADA' ? '+' : activity.tipo === 'SAIDA' ? '−' : '±'}
                  </span>
                  {activity.atividade}
                </td>
                <td>{activity.usuario}</td>
                <td className="bc-activity-date">{formatDateTime(activity.criadoEm)}</td>
                <td>
                  <span className={`bc-status-chip${activity.status === 'CANCELADA' ? ' is-cancelled' : ''}`}>
                    {activity.status}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function CategoryDistribution({
  data,
  reduceMotion,
}: {
  data: DadosDashboard;
  reduceMotion: boolean;
}) {
  const total = data.categorias.reduce((sum, category) => sum + category.total, 0);
  return (
    <motion.section
      className="bc-panel bc-category-panel"
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: 0.12 }}
      aria-labelledby="category-heading"
    >
      <div className="bc-panel-heading">
        <div>
          <p className="bc-kicker"><span>05</span> Composição do catálogo</p>
          <h2 id="category-heading">Produtos por categoria</h2>
        </div>
        <span className="bc-count-mark">{formatNumber(total)} <small>itens</small></span>
      </div>
      {data.categorias.length === 0 ? (
        <div className="bc-empty"><span className="bc-empty-mark">—</span><span><strong>Sem categorias</strong><small>Não há dados para este recorte.</small></span></div>
      ) : (
        <div className="bc-category-list">
          {data.categorias.slice(0, 5).map((category, index) => {
            const percentage =
              data.resumo.totalProdutos > 0
                ? Math.round((category.total / data.resumo.totalProdutos) * 100)
                : 0;
            return (
              <div className="bc-category-row" key={category.nome}>
                <span className="bc-category-index">{String(index + 1).padStart(2, '0')}</span>
                <div className="bc-category-body">
                  <div className="bc-category-heading">
                    <strong>{category.nome}</strong>
                    <span className="tabular-nums">{formatNumber(category.total)} <small>/ {percentage}%</small></span>
                  </div>
                  <div className="bc-category-track">
                    <motion.span
                      className={`bc-category-bar bc-category-bar-${index % 4}`}
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{ width: `${Math.min(100, percentage)}%` }}
                      transition={{ duration: 0.45, delay: index * 0.045 }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Link className="bc-panel-link" to="/produtos">
        Abrir catálogo <Icon name="arrow" />
      </Link>
    </motion.section>
  );
}

function getExpiryByProduct(data: DadosDashboard): Map<number, LoteAlerta> {
  const lots = [...data.alertas.produtosVencidos, ...data.alertas.produtosProximosDaValidade].sort(
    (first, second) => first.diasParaVencer - second.diasParaVencer
  );
  const nearest = new Map<number, LoteAlerta>();
  lots.forEach((lot) => {
    if (!nearest.has(lot.produtoId)) nearest.set(lot.produtoId, lot);
  });
  return nearest;
}

function CriticalStockTable({
  data,
  reduceMotion,
}: {
  data: DadosDashboard;
  reduceMotion: boolean;
}) {
  const products: ProdutoAlerta[] = [
    ...data.alertas.semEstoque.map((product) => ({ ...product, status: 'SEM_ESTOQUE' })),
    ...data.alertas.estoqueBaixo,
  ].slice(0, 6);
  const expiryByProduct = getExpiryByProduct(data);

  return (
    <motion.section
      className="bc-panel bc-critical-panel"
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: 0.17 }}
      aria-labelledby="critical-heading"
    >
      <div className="bc-panel-heading">
        <div>
          <p className="bc-kicker"><span>06</span> Reposição imediata</p>
          <h2 id="critical-heading">Estoque crítico</h2>
        </div>
        <span className="bc-count-mark bc-count-warning">
          {formatNumber(data.resumo.semEstoque + data.resumo.estoqueBaixo)} <small>itens</small>
        </span>
      </div>
      <div className="bc-table-scroll">
        <table className="bc-critical-table">
          <thead>
            <tr>
              <th>Produto / SKU</th>
              <th>Lote / validade</th>
              <th>Atual</th>
              <th>Mínimo</th>
              <th><span className="sr-only">Ação</span></th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr><td colSpan={5} className="bc-table-empty">Nenhum produto crítico no momento.</td></tr>
            ) : (
              products.map((product) => {
                const expiry = expiryByProduct.get(product.id);
                return (
                  <tr key={`${product.id}-${product.status}`}>
                    <td>
                      <strong>{product.nome}</strong>
                      <small>{product.codigo || 'SKU não informado'}</small>
                    </td>
                    <td>
                      <strong>{expiry?.numeroLote || '—'}</strong>
                      <small>{expiry ? formatDate(expiry.dataValidade) : 'Sem lote próximo'}</small>
                    </td>
                    <td className={`bc-stock-current${product.estoqueAtual <= 0 ? ' is-zero' : ''}`}>
                      {formatQuantity(product.estoqueAtual)}
                    </td>
                    <td>{formatQuantity(product.estoqueMinimo)}</td>
                    <td>
                      <Link
                        className="bc-row-action"
                        to={`/estoque?status=${product.estoqueAtual <= 0 ? 'SEM_ESTOQUE' : 'BAIXO'}`}
                        aria-label={`Abrir estoque de ${product.nome}`}
                      >
                        <Icon name="arrow" />
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <Link className="bc-panel-link" to="/estoque?status=BAIXO">
        Ver lista de reposição <Icon name="arrow" />
      </Link>
    </motion.section>
  );
}

function ExpiryPanel({ data }: { data: DadosDashboard }) {
  const lots = [...data.alertas.produtosVencidos, ...data.alertas.produtosProximosDaValidade]
    .sort((first, second) => first.diasParaVencer - second.diasParaVencer)
    .slice(0, 4);

  return (
    <section className="bc-panel bc-expiry-panel" aria-labelledby="expiry-heading">
      <div className="bc-panel-heading">
        <div>
          <p className="bc-kicker"><span>07</span> Janelas de validade</p>
          <h2 id="expiry-heading">Lotes a acompanhar</h2>
        </div>
        <span className="bc-count-mark">{formatNumber(data.resumoValidades.ate30Dias)} <small>até 30 dias</small></span>
      </div>
      <div className="bc-expiry-ranges">
        <div className="bc-expiry-range bc-expiry-range-critical">
          <strong>{formatNumber(data.resumoValidades.ate7Dias)}</strong>
          <span>Até 7 dias</span>
        </div>
        <div className="bc-expiry-range">
          <strong>{formatNumber(data.resumoValidades.de8a30Dias)}</strong>
          <span>8–30 dias</span>
        </div>
        <div className="bc-expiry-range">
          <strong>{formatNumber(data.resumoValidades.acima30Dias)}</strong>
          <span>Mais de 30</span>
        </div>
      </div>
      <div className="bc-expiry-list">
        {lots.length === 0 ? (
          <div className="bc-empty"><span className="bc-empty-mark">OK</span><span><strong>Nenhum lote próximo</strong><small>Sem lotes vencidos ou próximos de vencer.</small></span></div>
        ) : (
          lots.map((lot) => {
            const expired = lot.diasParaVencer < 0;
            const critical = !expired && lot.diasParaVencer <= 7;
            return (
              <div className={`bc-expiry-item${expired ? ' is-expired' : critical ? ' is-critical' : ''}`} key={lot.loteId}>
                <span className="bc-expiry-day tabular-nums">
                  {expired ? '!' : formatNumber(lot.diasParaVencer)}
                </span>
                <span className="bc-expiry-copy">
                  <strong>{lot.nome}</strong>
                  <small>Lote {lot.numeroLote || '—'} · vence {formatDate(lot.dataValidade)}</small>
                </span>
                <span className="bc-expiry-status">{expired ? 'Vencido' : critical ? 'Crítico' : 'Atenção'}</span>
              </div>
            );
          })
        )}
      </div>
      <Link className="bc-panel-link" to="/validade?status=CRITICO">
        Conferir validades <Icon name="arrow" />
      </Link>
    </section>
  );
}

function TopProducts({ items }: { items: ProdutoMovimentado[] }) {
  const maximum = Math.max(1, ...items.map((item) => item.totalMovimentado));
  return (
    <section className="bc-panel bc-top-products" aria-labelledby="top-products-heading">
      <div className="bc-panel-heading">
        <div>
          <p className="bc-kicker"><span>08</span> Maior circulação</p>
          <h2 id="top-products-heading">Produtos movimentados</h2>
        </div>
        <span className="bc-count-mark">{String(items.length).padStart(2, '0')} <small>itens</small></span>
      </div>
      {items.length === 0 ? (
        <div className="bc-empty"><span className="bc-empty-mark">—</span><span><strong>Sem movimentações</strong><small>Os produtos aparecem após movimentações confirmadas.</small></span></div>
      ) : (
        <div className="bc-top-product-list">
          {items.slice(0, 5).map((product, index) => (
            <div className="bc-top-product" key={product.id}>
              <span className="bc-top-rank">{String(index + 1).padStart(2, '0')}</span>
              <div className="bc-top-product-main">
                <div className="bc-top-product-heading">
                  <strong>{product.nome}</strong>
                  <span className="tabular-nums">{formatQuantity(product.totalMovimentado)} un.</span>
                </div>
                <div className="bc-top-product-track">
                  <span style={{ width: `${Math.max(3, (product.totalMovimentado / maximum) * 100)}%` }} />
                </div>
                <small>{formatQuantity(product.saidas)} saídas · {formatQuantity(product.entradas)} entradas · {formatQuantity(product.ajustes)} ajustes</small>
              </div>
            </div>
          ))}
        </div>
      )}
      <Link className="bc-panel-link" to="/relatorios">
        Abrir relatórios <Icon name="arrow" />
      </Link>
    </section>
  );
}

function DashboardPage() {
  const reduceMotion = useSystemReducedMotion();
  const navigate = useNavigate();
  const user = useMemo(readUsuario, []);
  const [period, setPeriod] = useState<PeriodoDashboard>(() => {
    const saved = carregarFiltros('dashboard-spa').periodo;
    return PERIOD_OPTIONS.some((option) => option.value === saved)
      ? (saved as PeriodoDashboard)
      : '30d';
  });
  const [data, setData] = useState<DadosDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(lerSidebarRecolhida);
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);
  const hasLoadedData = useRef(false);

  useEffect(() => {
    document.title = 'Dashboard | Babycare';
    return () => {
      document.title = 'Login | Babycare';
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    if (!hasLoadedData.current) setLoading(true);
    else setRefreshing(true);

    carregarDashboard(period, controller.signal)
      .then((result) => {
        if (!result || controller.signal.aborted) return;
        hasLoadedData.current = true;
        setData(result);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          cause instanceof Error ? cause.message : 'Não foi possível carregar o dashboard.';
        setError(message);
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setRefreshing(false);
      });

    return () => controller.abort();
  }, [period, refreshToken]);

  useEffect(() => {
    const updateOnReturn = () => {
      if (!document.hidden) setRefreshToken((current) => current + 1);
    };
    const updateOnPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setRefreshToken((current) => current + 1);
    };
    document.addEventListener('visibilitychange', updateOnReturn);
    window.addEventListener('pageshow', updateOnPageShow);
    return () => {
      document.removeEventListener('visibilitychange', updateOnReturn);
      window.removeEventListener('pageshow', updateOnPageShow);
    };
  }, []);

  useEffect(() => {
    salvarFiltros('dashboard-spa', { periodo: period });
  }, [period]);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  function showToast(message: string) {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = search.trim();
    if (!term) return;
    navigate(`/produtos?busca=${encodeURIComponent(term)}`);
  }

  async function handleLogout() {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (cause: unknown) {
      console.warn('[Dashboard] Não foi possível encerrar a sessão no servidor.', cause);
    } finally {
      ['babycareUsuario', 'babycareUser'].forEach((key) => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });
      window.location.assign('/login');
    }
  }

  const today = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const dateLabel = `Hoje é ${today.charAt(0).toUpperCase()}${today.slice(1)}.`;

  return (
    <div className={`bc-app min-h-screen font-sans${sidebarCollapsed ? ' has-collapsed-sidebar' : ''}`}>
      <Sidebar
        user={user}
        data={data}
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
        onHelp={() => showToast('Ajuda e suporte será conectado nesta etapa do produto.')}
      />
      <main className="bc-main">
        <DashboardHeader
          user={user}
          search={search}
          onSearchChange={setSearch}
          onSearch={handleSearch}
          onOpenMenu={() => setSidebarOpen(true)}
          searchRef={searchRef}
        />
        <div className="bc-content">
          <section className="bc-intro">
            <div className="bc-intro-copy">
              <p className="bc-kicker"><span>01</span> Centro de controle · Babycare</p>
              <h2>Olá, <strong>{getFirstName(user)}.</strong></h2>
              <p className="bc-date">{dateLabel}</p>
              <small>Posição atual do catálogo e do estoque, com movimentações no período selecionado.</small>
            </div>
            <div className="bc-intro-actions">
              <label className="bc-period-control">
                <span>Período analisado</span>
                <select
                  aria-label="Período do dashboard"
                  value={period}
                  onChange={(event) => setPeriod(event.target.value as PeriodoDashboard)}
                >
                  {PERIOD_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <button
                className="bc-refresh-button"
                type="button"
                onClick={() => setRefreshToken((current) => current + 1)}
                disabled={refreshing}
                aria-label="Atualizar dashboard"
              >
                <Icon name="refresh" className={refreshing ? 'is-spinning' : undefined} />
                <span>{refreshing ? 'Atualizando' : 'Atualizar'}</span>
              </button>
              <Link className="bc-primary-action" to="/estoque?acao=entrada" data-shortcut="new">
                <span aria-hidden="true">+</span> Nova movimentação
              </Link>
            </div>
          </section>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                className="bc-error-banner"
                role="alert"
                initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <span className="bc-error-mark">!</span>
                <span><strong>Não foi possível atualizar o dashboard.</strong><small>{error}</small></span>
                <button type="button" onClick={() => setRefreshToken((current) => current + 1)}>
                  Tentar novamente
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {loading && !data ? (
            <div className="bc-loading-state" role="status" aria-live="polite">
              <span className="bc-loading-mark" />
              <strong>Consolidando os dados do estoque</strong>
              <small>Consultando catálogo, movimentações e validades.</small>
            </div>
          ) : data ? (
            <>
              <section className="bc-metrics" aria-label="Indicadores principais">
                <MetricBlock
                  className="bc-metric-stock"
                  title="Posição atual do estoque"
                  number={formatQuantity(data.resumo.estoqueTotal)}
                  note="unidades registradas"
                  reduceMotion={reduceMotion}
                  delay={0}
                >
                  <div className="bc-stock-flow-note">
                    <span><i className="bc-legend-entry" /> +{formatQuantity(data.resumo.entradasPeriodo)}</span>
                    <span><i className="bc-legend-exit" /> −{formatQuantity(data.resumo.saidasPeriodo)}</span>
                    <small>{PERIOD_LABELS[period]}</small>
                  </div>
                  <Link to="/estoque" className="bc-inline-link">Ver movimentações <Icon name="arrow" /></Link>
                </MetricBlock>
                <MetricBlock
                  className="bc-metric-products"
                  title="Catálogo"
                  number={formatNumber(data.resumo.totalProdutos)}
                  note="produtos ativos"
                  reduceMotion={reduceMotion}
                  delay={0.04}
                >
                  <Link to="/produtos" className="bc-inline-link">Ver catálogo <Icon name="arrow" /></Link>
                </MetricBlock>
                <MetricBlock
                  className="bc-metric-low"
                  title="Atenção"
                  number={formatNumber(data.resumo.estoqueBaixo)}
                  note="produtos abaixo do mínimo"
                  reduceMotion={reduceMotion}
                  delay={0.08}
                >
                  <Link to="/estoque?status=BAIXO" className="bc-inline-link">Revisar estoque <Icon name="arrow" /></Link>
                </MetricBlock>
                <MetricBlock
                  className="bc-metric-movements"
                  title="Atividade"
                  number={formatNumber(data.resumo.movimentacoesPeriodo)}
                  note={`movimentações ${PERIOD_LABELS[period]}`}
                  reduceMotion={reduceMotion}
                  delay={0.12}
                >
                  <span
                    className={`bc-comparison bc-comparison-${data.resumo.variacaoMovimentacoesPercentual === null ? 'neutral' : data.resumo.variacaoMovimentacoesPercentual >= 0 ? 'up' : 'down'}`}
                  >
                    {data.resumo.variacaoMovimentacoesPercentual === null
                      ? 'Sem histórico anterior para comparar'
                      : `${data.resumo.variacaoMovimentacoesPercentual > 0 ? '+' : ''}${formatNumber(data.resumo.variacaoMovimentacoesPercentual, 1)}% vs. período anterior`}
                  </span>
                </MetricBlock>
              </section>

              <section className="bc-primary-grid" aria-label="Movimentações e alertas">
                <MovementChart data={data} period={period} reduceMotion={reduceMotion} />
                <AlertPanel data={data} reduceMotion={reduceMotion} />
              </section>

              <section className="bc-operational-grid" aria-label="Resumo operacional">
                <div className="bc-operational-left">
                  <CategoryDistribution data={data} reduceMotion={reduceMotion} />
                  <motion.section
                    className="bc-panel bc-activity-panel"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.18 }}
                    aria-labelledby="activity-heading"
                  >
                    <div className="bc-panel-heading">
                      <div>
                        <p className="bc-kicker"><span>09</span> Rastreabilidade</p>
                        <h2 id="activity-heading">Atividades recentes</h2>
                      </div>
                      <Link className="bc-panel-link bc-panel-link-compact" to="/estoque">
                        Histórico <Icon name="arrow" />
                      </Link>
                    </div>
                    <ActivityTable items={data.atividadesRecentes} />
                  </motion.section>
                </div>
                <div className="bc-operational-right">
                  <CriticalStockTable data={data} reduceMotion={reduceMotion} />
                  <ExpiryPanel data={data} />
                  <TopProducts items={data.produtosMaisMovimentados} />
                </div>
              </section>
            </>
          ) : (
            <div className="bc-loading-state bc-load-error" role="status">
              <span className="bc-error-mark">!</span>
              <strong>Os dados do dashboard não estão disponíveis.</strong>
              <button type="button" onClick={() => setRefreshToken((current) => current + 1)}>
                Tentar novamente
              </button>
            </div>
          )}
        </div>
      </main>
      <AnimatePresence>
        {toast && (
          <motion.div
            className="bc-toast"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default DashboardPage;
