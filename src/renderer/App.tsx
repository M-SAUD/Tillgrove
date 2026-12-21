import type {SetupState} from '../shared/learning';
import type {Purpose} from '../shared/types';
import {LearningHub,ReminderSettings,PracticeTools} from './components/LearningHub';
import './learning.css';
import { ReconciliationHelp, useDeleteDialog } from "./components/ui/RecordActions";
import { RecordLink } from "./components/RecordLink";
import { ColorPicker } from "./components/ui/ColorPicker";
import { DashboardLayout } from './components/DashboardLayout';
import { CurrencyOverview, ExchangeRateScheduler, currencyAmount } from './components/CurrencyOverview';
import { CurrencyPicker } from './components/ui/CurrencyPicker';
import { CurrencySettings } from './components/CurrencySettings';
import { CurrencyIntro } from './components/CurrencyIntro';
import { CurrencyBreakdown } from './components/CurrencyBreakdown';
import { currencyName } from '../shared/currency-catalog';
import { shouldShowCurrencyIntro } from '../shared/currency-guidance';
import { valueBalance, type ValuationRate } from '../shared/currency-valuation';
import { award, equipLevelReward, PipPanel, usePip } from './components/Progress';
import { Line, LineChart } from 'recharts';
import { SidebarProvider, SidebarTrigger } from "./components/ui/sidebar";
import { AppSidebar, PracticeModeIndicator } from "./components/layout/AppSidebar";
import { CloudFeatures, planName } from "./components/layout/CloudFeatures";
import type { CloudStatus } from "../shared/types";
import { StreakProgress } from './components/StreakProgress';
import { formatMoney, useWorkspaceLocale } from "./components/ui";
import { Buddy } from "./components/Buddy";
import { documentInputSchema, workspaceInputSchema } from "../shared/schemas";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  BookOpen,
  CalendarClock,
  Calculator,
  CircleDollarSign,
  FileBarChart,
  Fingerprint, Eye, EyeOff,
  Gauge,

  Lock,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Tags,
  UsersRound,
  WalletCards,
  X,
  Square,
  Copy,
  CircleCheck,
  CircleAlert,
  Paperclip,
  Pencil,
  SlidersHorizontal,
  icons,
} from "lucide-react";
import tillgroveMark from "../assets/tillgrove-mark.svg?url";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import Decimal from "decimal.js";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import type {
  AccountDetail,
  AccountType,
  AppTheme,
  DashboardData,
  Category,
  CategoryKind,
  FinancialAccount,
  JournalEntry,
  LedgerDocument,
  ReportResult,
  ReportType,
  TransactionInput,
  Workspace,
} from "../shared/types";
import {
  authenticateWithPlatformAuthenticator,
  platformAuthenticatorAvailable,
  registerWithPlatformAuthenticator,
} from "./lib/webauthn";
import { useLedgerStore } from "./store";
import { CloudBackupPanel } from "./components/CloudBackupPanel";
import {
  ActionItem,
  ActionMenu,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Money,
  Select,
} from "./components/ui";

export type Page =
  | "cloud-features"
  | "dashboard"
  | "transactions"
  | "accounts"
  | "categories"
  | "documents"
  | "contacts"
  | "recurring"
  | "budgets"
  | "reports"
  | "audit"
  | "settings";
const today = () => new Date().toISOString().slice(0, 10),
  monthStart = () => `${today().slice(0, 7)}-01`,
  value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const dateOffset=(days:number)=>{const value=new Date();value.setDate(value.getDate()+days);return value.toISOString().slice(0,10)};
const transactionPeriod=(preset:string)=>{const end=today();if(preset==='last-week')return{from:dateOffset(-13),to:dateOffset(-7)};if(preset==='last-month'){const value=new Date();value.setMonth(value.getMonth()-1);const from=new Date(value.getFullYear(),value.getMonth(),1).toISOString().slice(0,10),to=new Date(value.getFullYear(),value.getMonth()+1,0).toISOString().slice(0,10);return{from,to}};if(preset==='this-year')return{from:`${end.slice(0,4)}-01-01`,to:end};return{from:monthStart(),to:end}};
const dashboardPeriod=(preset:string)=>{const end=today();if(preset==='last-month'){const value=new Date();value.setMonth(value.getMonth()-1);return{from:new Date(value.getFullYear(),value.getMonth(),1).toISOString().slice(0,10),to:new Date(value.getFullYear(),value.getMonth()+1,0).toISOString().slice(0,10)}}if(preset==='this-year')return{from:`${end.slice(0,4)}-01-01`,to:end};if(preset==='last-six-months'){const value=new Date();value.setMonth(value.getMonth()-5);return{from:new Date(value.getFullYear(),value.getMonth(),1).toISOString().slice(0,10),to:end}}return{from:monthStart(),to:end}};
const resolveAmount = (expression: string) => {
  const source = expression.replace(/\s+/g, "");
  if (!source || !/^[0-9+*/.\-()]+$/.test(source)) return "";
  let index = 0;
  const readExpression = (): number | undefined => {
    let result = readTerm();
    while (result !== undefined && (source[index] === "+" || source[index] === "-")) {
      const operator = source[index++], right = readTerm();
      if (right === undefined) return undefined;
      result = operator === "+" ? result + right : result - right;
    }
    return result;
  };
  const readTerm = (): number | undefined => {
    let result = readFactor();
    while (result !== undefined && (source[index] === "*" || source[index] === "/")) {
      const operator = source[index++], right = readFactor();
      if (right === undefined || (operator === "/" && right === 0)) return undefined;
      result = operator === "*" ? result * right : result / right;
    }
    return result;
  };
  const readFactor = (): number | undefined => {
    const sign = source[index] === "-" ? (index++, -1) : 1;
    if (source[index] === "(") {
      index++;
      const result = readExpression();
      if (source[index++] !== ")") return undefined;
      return result === undefined ? undefined : sign * result;
    }
    const match = source.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) return undefined;
    index += match[0].length;
    return sign * Number(match[0]);
  };
  const result = readExpression();
  return result !== undefined && index === source.length && Number.isFinite(result) && result >= 0
    ? String(Number(result.toFixed(8)))
    : "";
};
export { resolveAmount };

function unwrap<T>(
  result: { ok: true; data: T } | { ok: false; error: { message: string } },
) {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}
function useAction() {
  const refresh = useLedgerStore((s) => s.refresh),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
      after?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, clear: () => setError("") };
}

export function App() {
  const [auth, setAuth] = useState<{
      pinConfigured: boolean;
      locked: boolean;
      helloEnrolled: boolean;
    }>(),
    [error, setError] = useState("");
  const load = async () => {
    const result = await window.ledgerApi.auth.status();
    if (result.ok) setAuth(result.data);
    else setError(result.error.message);
  };
  useEffect(() => {
    void load();
  }, []);
  if (!auth) return <Splash text={error || "Opening your secure ledger…"} />;
  if (!auth.pinConfigured) return <PinSetup onDone={load} />;
  if (auth.locked)
    return <Unlock helloEnrolled={auth.helloEnrolled} onDone={load} />;
  return <LedgerApplication onLocked={load} />;
}
function TitleBar() {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    const { system } = window.ledgerApi;
    let acceptInitial = true;
    const unsubscribe = system.onMaximizedChange(value => {
      acceptInitial = false;
      setMaximized(value);
    });
    void system.isMaximized().then(result => {
      if (acceptInitial && result.ok) setMaximized(result.data);
    });
    return () => { acceptInitial = false; unsubscribe(); };
  }, []);
  const action = maximized ? "Restore" : "Maximize";
  return (
    <div className="titlebar">
      <div className="titlebar-drag">
        <img className="titlebar-mark" src={tillgroveMark} alt="" width={18} height={18} /> Tillgrove
      </div>
      <div className="window-controls">
        <button
          aria-label="Minimize" title="Minimize"
          onClick={() => void window.ledgerApi.system.minimize()}
        >
          <Minus />
        </button>
        <button
          aria-label={action} title={action}
          onClick={() => void window.ledgerApi.system.toggleMaximize()}
        >
          {maximized ? <Copy /> : <Square />}
        </button>
        <button
          aria-label="Close" title="Close"
          className="close"
          onClick={() => void window.ledgerApi.system.close()}
        >
          <X />
        </button>
      </div>
    </div>
  );
}
function Splash({ text }: { text: string }) {
  return (
    <>
      <TitleBar />
      <main className="auth-page">
        <img src={tillgroveMark} width={72} height={72} alt="" className="splash-mark" />
        <h1>Tillgrove</h1>
        <p>{text}</p>
      </main>
    </>
  );
}
function PinSetup({ onDone }: { onDone(): Promise<void> }) {
  const [visible,reveal]=useState({pin:false,confirm:false});
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget),
      pin = value(form, "pin");
    if (pin !== value(form, "confirm")) return setError("The PINs don’t match. Enter the same PIN in both fields.");
    setBusy(true);
    const result = await window.ledgerApi.auth.setupPin(pin);
    setBusy(false);
    if (!result.ok) setError(result.error.message);
    else await onDone();
  };
  return (
    <>
      <TitleBar />
      <main className="auth-page">
        <Card className="auth-card">
          <header className="pin-heading">
            <h1><Lock aria-hidden="true" />Create your PIN</h1>
            <p>Use this PIN to unlock Tillgrove on this device.</p>
          </header>
          <form onSubmit={submit} className="form-stack" onInput={() => setError("")}>
            <div className="field"><label htmlFor="setup-pin">PIN (4–12 digits)</label><span className="pin-entry"><Input id="setup-pin"
                name="pin"
                type={visible.pin?"text":"password"}
                inputMode="numeric"
                autoComplete="new-password"
                pattern="[0-9]{4,12}"
                title="Use 4 to 12 digits"
                required
                autoFocus
              /><button type="button" aria-controls="setup-pin" aria-pressed={visible.pin} onClick={()=>reveal({...visible,pin:!visible.pin})} aria-label={(visible.pin?"Hide ":"Show ")+"PIN"}>{visible.pin?<EyeOff size={19} aria-hidden="true"/>:<Eye size={19} aria-hidden="true"/>}</button></span>
            </div>
            <div className="field"><label htmlFor="setup-confirm">Confirm PIN</label><span className="pin-entry"><Input id="setup-confirm"
                name="confirm"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "pin-error" : undefined}
                type={visible.confirm?"text":"password"}
                inputMode="numeric"
                autoComplete="new-password"
                required
              /><button type="button" aria-controls="setup-confirm" aria-pressed={visible.confirm} onClick={()=>reveal({...visible,confirm:!visible.confirm})} aria-label={(visible.confirm?"Hide ":"Show ")+"confirmation PIN"}>{visible.confirm?<EyeOff size={19} aria-hidden="true"/>:<Eye size={19} aria-hidden="true"/>}</button></span>
            </div>
            {error && <div id="pin-error" role="alert" className="form-error">{error}</div>}
            <Button disabled={busy}>{busy ? "Creating PIN…" : "Create PIN"}</Button>
          </form>
        </Card>
      </main>
    </>
  );
}
function Unlock({
  helloEnrolled,
  onDone,
}: {
  helloEnrolled: boolean;
  onDone(): Promise<void>;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const pin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    const result = await window.ledgerApi.auth.unlockPin(
      value(new FormData(event.currentTarget), "pin"),
    );
    setBusy(false);
    if (!result.ok) setError(result.error.message);
    else await onDone();
  };
  const hello = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const options = unwrap(
          await window.ledgerApi.auth.authenticationOptions(),
        ),
        response = await authenticateWithPlatformAuthenticator(options);
      unwrap(await window.ledgerApi.auth.verifyAuthentication(response));
      await onDone();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Windows Hello failed",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <TitleBar />
      <main className="auth-page">
        <Card className="auth-card">
          <header className="pin-heading">
            <h1><Lock aria-hidden="true" />Unlock Tillgrove</h1>
            <p>{helloEnrolled ? "Use Windows Hello or enter your PIN." : "Enter your PIN to open the app."}</p>
          </header>
          {helloEnrolled && (
            <Button className="hello-button" disabled={busy} onClick={() => void hello()}>
              <Fingerprint /> {busy ? "Waiting for Windows Hello…" : "Use Windows Hello"}
            </Button>
          )}
          {helloEnrolled && <div className="divider">or</div>}
          <form onSubmit={pin} className="form-stack" onInput={() => setError("")}>
            <Field label="PIN">
              <Input name="pin" type="password" inputMode="numeric" autoComplete="current-password" required autoFocus />
            </Field>
            {error && <div role="alert" className="form-error">{error}</div>}
            <Button disabled={busy}>{busy ? "Checking…" : "Unlock"}</Button>
          </form>
        </Card>
      </main>
    </>
  );
}

function LedgerApplication({ onLocked }: { onLocked(): Promise<void> }) {
  const {
      workspaces,
      workspaceId,
      accounts,
      categories,
      demoIds,
      loadWorkspaces,
      error,
      clearError,
    } = useLedgerStore(),
    [page, setPage] = useState<Page>("dashboard"),
    [guideOpen,setGuideOpen]=useState(false),
    [currencyIntro,setCurrencyIntro]=useState<{id:string;kind:'live'|'practice'}>(),
    [cloud,setCloud]=useState<CloudStatus>(),
    [accountOpen, setAccountOpen] = useState(false),
    [workspaceOpen, setWorkspaceOpen] = useState(false),
    [quickType, setQuickType] = useState<"income" | "expense" | "transfer">(),
    [detailId, setDetailId] = useState<string>(),
    [setupVersion, setSetupVersion] = useState(0),
    [guidedWorkspace, setGuidedWorkspace] = useState(() => localStorage.getItem('tillgrove:first-transaction-tour') || ''),
    [celebration, setCelebration] = useState("");
  useEffect(() => {
    const handle = (event: Event) => {
      const message=(event as CustomEvent<string>).detail;
      setCelebration(previous=>{
        if(!previous||previous.includes(message))return previous||message;
        if(message.startsWith('Pip reached'))return previous+' '+message;
        if(previous.includes('Pip reached'))return message+' '+previous.slice(previous.indexOf('Pip reached'));
        return message;
      });
    };
    window.addEventListener("trackbuddy-celebration", handle);
    return () => window.removeEventListener("trackbuddy-celebration", handle);
  }, []);
  useEffect(() => { const update = () => setSetupVersion((version) => version + 1); window.addEventListener("trackbuddy-setup", update); return () => window.removeEventListener("trackbuddy-setup", update); }, []);
  useEffect(() => {
    void loadWorkspaces().finally(()=>markReady(true));
    let active = true;
    void window.ledgerApi.preferences.theme().then((result) => {
      if (active && result.ok) document.documentElement.dataset.theme = result.data;
    });
    return () => { active = false; };
  }, [loadWorkspaces]);
  useEffect(()=>{
    let current=true;
    const update=(event:Event)=>{current=false;setCloud((event as CustomEvent<CloudStatus>).detail)};
    window.addEventListener("tillgrove-cloud",update);
    void window.ledgerApi.cloud.status().then(r=>{if(current&&r.ok)setCloud(r.data)}).catch(()=>{});
    return ()=>{current=false;window.removeEventListener("tillgrove-cloud",update)};
  },[]);
  useEffect(()=>{setDetailId(undefined);setQuickType(undefined);setAccountOpen(false);setGuideOpen(false);setCurrencyIntro(undefined)},[workspaceId]);
  useEffect(()=>{
    let live=true;
    const intro=(event:Event)=>{const detail=(event as CustomEvent<{id:string;kind:'live'|'practice';createdCurrency:string;baseCurrency:string;hadForeignAccount:boolean}>).detail;
      void window.ledgerApi.guide.setup().then(result=>{if(!live||!result.ok||useLedgerStore.getState().workspaceId!==detail.id)return;
        let seen=false,disabled=false;try{seen=!!localStorage.getItem(`tillgrove:currency-intro:${detail.id}`);disabled=!!localStorage.getItem(`tillgrove:currency-intro-off:${detail.kind}`);}catch{/* The existing account check still prevents repeat prompts. */}
        if(shouldShowCurrencyIntro({...detail,seen,disabled,experience:result.data?.experience})){try{localStorage.setItem(`tillgrove:currency-intro:${detail.id}`,'1');}catch{/* Local preferences are optional. */}setCurrencyIntro({id:detail.id,kind:detail.kind});}
      }).catch(()=>{});
    };
    const replay=(event:Event)=>{const detail=(event as CustomEvent<{id:string;kind:'live'|'practice'}>).detail;if(useLedgerStore.getState().workspaceId===detail.id){setGuideOpen(false);setCurrencyIntro(detail);}};
    window.addEventListener('tillgrove:foreign-account-created',intro);window.addEventListener('tillgrove:currency-guide',replay);
    return ()=>{live=false;window.removeEventListener('tillgrove:foreign-account-created',intro);window.removeEventListener('tillgrove:currency-guide',replay);};
  },[]);
  const pip = usePip(workspaces.find(w=>w.id===workspaceId)?.id ?? workspaces[0]?.id ?? '');
  useEffect(()=>{ setCelebration(''); },[workspaceId,pip.hidden]);
  useEffect(()=>{
    if (!celebration) return;
    const timer = window.setTimeout(()=>setCelebration(''), 9000);
    return ()=>window.clearTimeout(timer);
  },[celebration]);
  const [setupOpen,openSetup]=useState(false);
  const [ready,markReady]=useState(false);
  useEffect(()=>{
   const start=()=>openSetup(true),guide=()=>setGuideOpen(true);
   window.addEventListener('resume-setup',start);window.addEventListener('open-guide',guide);
   return ()=>{window.removeEventListener('resume-setup',start);window.removeEventListener('open-guide',guide)};
  },[]);
  if (!ready&&!workspaces.length)return <Splash text="Opening your workspaces…"/>;
  if (!workspaces.length||setupOpen)
    return (
      <>
        <TitleBar />
        {error ? <p role="alert">{error} <Button onClick={()=>void loadWorkspaces()}>Retry</Button></p> : <Onboarding onCreated={loadWorkspaces} close={()=>openSetup(false)} onTour={id=>{localStorage.setItem('tillgrove:first-transaction-tour',id);setGuidedWorkspace(id);setPage('dashboard')}} />}
      </>
    );
  const workspace =
    workspaces.find((item) => item.id === workspaceId) ?? workspaces[0]!;
  const nav: Array<[Page, string, ReactNode]> = [
    ["dashboard", "Overview", <Gauge />],
    ["transactions", "Transactions", <ArrowLeftRight />],
    ["accounts", "Accounts", <WalletCards />],
    ["categories", "Categories", <Tags />],
    ["documents", "Invoices & bills", <ReceiptText />],
    ["contacts", "Contacts & taxes", <UsersRound />],
    ["recurring", "Recurring", <CalendarClock />],
    ["budgets", "Budgets", <CircleDollarSign />],
    ["reports", "Reports", <FileBarChart />],
    ["audit", "Audit history", <BookOpen />],
  ];
  void setupVersion;
  const setup = readSetup(workspace.id);
  const priority = new Set(["dashboard", "transactions", "accounts", ...setup.goals]);
  const primaryNav = nav.filter(([id]) => priority.has(id));
  const secondaryNav = nav.filter(([id]) => !priority.has(id));
  const go=(next:Page)=>{setPage(next);setDetailId(undefined);window.scrollTo(0,0)};
  const practice=demoIds.includes(workspace.id);
  const create=()=>setWorkspaceOpen(true);
  const lock=async()=>{await window.ledgerApi.auth.lock();await onLocked()};
  return (
    <div className="desktop">
      <TitleBar />
      <ExchangeRateScheduler key={workspace.id} workspace={workspace} accounts={accounts} />
      <SidebarProvider>
        <AppSidebar workspace={workspace} purpose={id=>readSetup(id).purpose} page={page} go={go} primary={primaryNav} secondary={secondaryNav}
          create={create} guide={()=>setGuideOpen(true)} lock={lock} status={cloud}/>
        <main className="workspace">
          <header data-tour="navigation" className="topbar">
            <SidebarTrigger/>
            {practice && <PracticeModeIndicator create={()=>openSetup(true)}/>}
            <div className="top-actions">
              <Button variant="ghost" aria-label="Open Tillgrove Guide" title="Help and guided tours" onClick={()=>setGuideOpen(true)}><BookOpen size={17}/></Button>
              <span className="sync-state">
                <i /> Saved locally
              </span>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <Button data-tour="quick" className="quick-add-button"><Plus /> Quick Add</Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content className="action-menu quick-add-menu" align="end" sideOffset={6}>
                    {(["income", "expense", "transfer"] as const).map((type) => {
                      const Icon = { income: ArrowDownLeft, expense: ArrowUpRight, transfer: ArrowLeftRight }[type];
                      return <DropdownMenu.Item key={type} className="action-item" onSelect={() => setQuickType(type)}>
                        <Icon size={17} aria-hidden="true" /> Add {type}
                      </DropdownMenu.Item>;
                    })}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
              <Button
                variant="ghost"
                onClick={lock}
              >
                <Lock /> Lock
              </Button>
            </div>
          </header>
          {error && (
            <div className="global-error">
              {error}
              <button onClick={clearError}>×</button>
            </div>
          )}
          <div className="page-content" data-tour={page} key={workspace.id}>
            {practice && guidedWorkspace===workspace.id && <Card className="guided-first-transaction"><h2>Let's record your first practice transaction</h2><p>These are fictional finances. Record an expense using a practice account and category. You can enter any amount and note.</p><div className="setup-actions"><Button onClick={()=>setQuickType('expense')}>Record a practice expense</Button><Button variant="ghost" onClick={()=>{localStorage.removeItem('tillgrove:first-transaction-tour');setGuidedWorkspace('')}}>Skip tour</Button></div></Card>}
            {page==="cloud-features"?<CloudFeatures plan={planName(cloud)}/>:detailId ? (
              <AccountDetails
                accountId={detailId}
                onBack={() => setDetailId(undefined)}
                workspace={workspace}
              />
            ) : (
              <PageContent
                page={page}
                workspace={workspace}
                onAccountOpen={() => setAccountOpen(true)}
                onTransactionOpen={(type) => setQuickType(type)}
                onCategoriesOpen={() => go("categories")}
                onDetail={setDetailId}
              />
            )}
          </div>
        </main>
      </SidebarProvider>
      <LearningHub key={workspace.id} workspace={workspace} page={page} go={go} free={!!cloud&&(!cloud.connected||cloud.account?.plan===null)} open={guideOpen} close={()=>setGuideOpen(false)}/>
      {currencyIntro&&<CurrencyIntro onClose={(disable,openGuide)=>{if(disable)try{localStorage.setItem(`tillgrove:currency-intro-off:${currencyIntro.kind}`,'1');}catch{/* Local preferences are optional. */}setCurrencyIntro(undefined);if(openGuide)setGuideOpen(true);}}/>}
      {!localStorage.getItem("pip:quiet") && celebration && <div className="celebration" role="status">
        {!pip.hidden && <Buddy key={celebration} expression="cheerful" accessory={pip.equipped} motion={celebration.includes('Pip reached') ? 'dance' : 'jump'} />}
        <span><strong>Nice work!</strong> {celebration}</span>
        {celebration.includes('Pip reached')&&<Button variant="secondary" onClick={()=>{if(equipLevelReward(workspace.id))setCelebration('')}}>Equip</Button>}
        <Button variant="ghost" aria-label="Dismiss celebration" onClick={() => setCelebration("")}><X /></Button>
        <span className="celebration-confetti" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
      </div>}
      <AccountModal
        open={accountOpen}
        onOpenChange={setAccountOpen}
        workspace={workspace}
      />
      <WorkspaceModal open={workspaceOpen} onOpenChange={setWorkspaceOpen} />
      <TransactionModal open={Boolean(quickType)} onOpenChange={(open) => !open && setQuickType(undefined)} workspace={workspace} accounts={accounts} categories={categories} defaultType={quickType} guided={practice && guidedWorkspace===workspace.id && quickType==='expense'} onSaved={() => {if(practice && guidedWorkspace===workspace.id && quickType==='expense'){localStorage.removeItem('tillgrove:first-transaction-tour');setGuidedWorkspace('');setCelebration('You recorded a practice transaction! Open the Guide to keep learning.')}setQuickType(undefined)}} />
    </div>
  );
}
function WorkspaceModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
}) {
  const action = useAction(),loadWorkspaces=useLedgerStore((state)=>state.loadWorkspaces),setWorkspace=useLedgerStore((state)=>state.setWorkspace);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New workspace"
      description="Create a separate set of accounts and transactions."
    >
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void action.run(
            async () => {
              const created=unwrap(
                await window.ledgerApi.workspaces.create(validateWorkspace({
                  name: value(form, "name"),
                  purpose:value(form,"purpose"),
                  locale: value(form, "locale"),
                  currency: value(form, "currency"),
                  timezone: value(form, "timezone"),
                  fiscalYearStartMonth: Number(value(form, "fiscal")),
                })),
              );
              saveSetup(created.id,{purpose:value(form,"purpose")==="personal"?"personal":"business",goals:defaults(created.purpose!)});
              await loadWorkspaces();
              setWorkspace(created.id);
            },
            () => onOpenChange(false),
          );
        }}
      >
        <Field label="Workspace name">
          <Input
            name="name"
            required
            autoFocus
            placeholder="Personal, household, or business"
          />
        </Field>
        <Field label="Workspace purpose"><Select name="purpose" required defaultValue=""><option value="" disabled>Choose a purpose</option><option value="business">Business</option><option value="personal">Personal</option></Select></Field>
        <Field label="Default currency">
          <CurrencyPicker name="currency" defaultValue="LKR" label="Default currency" />
        </Field>
        <Field label="Locale"><Input name="locale" defaultValue={navigator.language || "en-US"} required /></Field>
        <Field label="Timezone"><Input name="timezone" defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"} required /></Field>
        <Field label="Fiscal year starts"><Select name="fiscal" defaultValue="1">{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{new Intl.DateTimeFormat("en",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2024,i,1)))}</option>)}</Select></Field>
        {action.error && <div className="form-error full" role="alert">{action.error}</div>}
        <div className="modal-actions full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button>Create workspace</Button>
        </div>
      </form>
    </Modal>
  );
}
function PageContent({
  page,
  workspace,
  onAccountOpen,
  onTransactionOpen,
  onCategoriesOpen,
  onDetail,
}: {
  page: Page;
  workspace: Workspace;
  onAccountOpen(): void;
  onTransactionOpen(type: "income" | "expense"): void;
  onCategoriesOpen(): void;
  onDetail(id: string): void;
}) {
  if (page === "dashboard") return <Dashboard key={workspace.id} workspace={workspace} onAccountOpen={onAccountOpen} onTransactionOpen={onTransactionOpen} onCategoriesOpen={onCategoriesOpen} />;
  if (page === "transactions") return <Transactions workspace={workspace} />;
  if (page === "accounts")
    return (
      <Accounts
        key={workspace.id}
        workspace={workspace}
        onAdd={onAccountOpen}
        onDetail={onDetail}
      />
    );
  if (page === "categories") return <Categories workspace={workspace} />;
  if (page === "documents") return <Documents workspace={workspace} />;
  if (page === "contacts") return <Contacts workspace={workspace} />;
  if (page === "recurring") return <Recurring workspace={workspace} />;
  if (page === "budgets") return <Budgets workspace={workspace} />;
  if (page === "reports") return <Reports key={workspace.id} workspace={workspace} />;
  if (page === "audit") return <Audit />;
  return <SettingsPage workspace={workspace} />;
}
type SetupPreferences = { purpose: "personal" | "business"; goals: string[] };
const goalChoices = [
  ["transactions", "Track income and expenses"], ["budgets", "Plan budgets"],
  ["reports", "Understand reports"], ["documents", "Manage invoices and bills"],
  ["recurring", "Track recurring payments"],["contacts","Organize customers and suppliers"],
] as const;
const preferencesKey = (id: string) => `trackbuddy:setup:${id}`;
function readSetup(id: string): SetupPreferences {
  const purpose=useLedgerStore.getState().workspaces.find(w=>w.id===id)?.purpose;
  try { const saved = JSON.parse(localStorage.getItem(preferencesKey(id)) || "null") as SetupPreferences | null; if (saved && Array.isArray(saved.goals) && (saved.purpose === "personal" || saved.purpose === "business")) return {...saved,purpose:purpose??"personal"}; } catch { /* use defaults */ }
  return {purpose:purpose??"personal",goals:purpose?defaults(purpose):[]};
}
function saveSetup(id: string, setup: SetupPreferences) { localStorage.setItem(preferencesKey(id), JSON.stringify(setup)); window.dispatchEvent(new Event("trackbuddy-setup")); }
function validateWorkspace(input: Parameters<typeof workspaceInputSchema.parse>[0]) {
  const result = workspaceInputSchema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues.map((issue) => issue.message).join(" "));
  return result.data;
}
function Onboarding({ onCreated,close,onTour }: { onCreated(): Promise<void>;close():void;onTour(id:string):void }) {
  const pip = usePip('');
  const [state,setState]=useState<SetupState>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [compare,showCompare]=useState(false);
  const hasWorkspace=useLedgerStore(s=>s.workspaces.length>0);
  useEffect(()=>{void window.ledgerApi.guide.setup().then(r=>{
    if(!r.ok)return setError(r.error.message);
    setState(r.data?.status!=='completed'&&r.data?r.data:freshSetup());
  })},[]);
  if(!state)return <main className="auth-page" role="status">{error||'Opening setup…'}</main>;
  const {step,purpose,goals,name,currency,locale,timezone,fiscal}=state;
  const persist=async(next:SetupState)=>{
    setState(next);const result=await window.ledgerApi.guide.save(next);
    if(!result.ok)setError(result.error.message);
    return result.ok;
  };
  const change=(key:keyof SetupState,v:string|number)=>void persist({...state,[key]:v});
  const finish=async(sample?:Purpose, guided=false)=>{
    setBusy(true);setError('');
    try{
      if(!sample&&!purpose)throw Error('Choose Personal or Business.');
      const workspace=sample?unwrap(await window.ledgerApi.workspaces.createDemo({purpose:sample,locale,currency,timezone})):
        unwrap(await window.ledgerApi.workspaces.create(validateWorkspace({name,purpose,locale,currency,timezone,fiscalYearStartMonth:fiscal})));
      if(!sample&&purpose)saveSetup(workspace.id,{purpose,goals});
      await persist({...state,status:sample?'paused':'completed',practice:state.practice||!!sample});
      await onCreated();useLedgerStore.getState().setWorkspace(workspace.id);if(guided)onTour(workspace.id);close();
    }catch(e){setError(e instanceof Error?e.message:'Could not create workspace')}finally{setBusy(false)}
  };
  const paused=state.status==='paused';
  const next=()=>{
    setError('');
    if(step===2)try{validateWorkspace({name,locale,currency,timezone,fiscalYearStartMonth:fiscal})}catch(e){return setError((e as Error).message)}
    change('step',step+1);
  };
  const samples=<div className="setup-actions">{(['personal','business'] as const).map(p=><Button key={p} disabled={busy} variant="secondary" onClick={()=>void finish(p)}>{p==='personal'?'Personal':'Business'} Practice</Button>)}</div>;
  return <main className="auth-page onboarding"><Dialog.Root open><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className="modal setup-modal" onEscapeKeyDown={e=>e.preventDefault()} onInteractOutside={e=>e.preventDefault()}>
    <div className="setup-heading">{!pip.hidden && <Buddy expression={step===0?'welcome':'curious'} motion={busy?'waiting':'idle'}/>}<div><Dialog.Title>{paused?'Welcome back': ['Make Tillgrove yours','What would you like to do?','Create your first workspace','How familiar are you with accounting?','Ready to begin?'][step]}</Dialog.Title>
    <Dialog.Description>{paused?'Your setup is saved on this device.':`Step ${step+1} of 5 · ${['Choose how you want to use Tillgrove.','Put the tools you use most first.','Check your local preferences.','Optional. Choose a starting point for your lessons.','Meet Pip in the Guide for a walkthrough and your first XP.'][step]}`}</Dialog.Description></div></div>
    {hasWorkspace&&<Button variant="ghost" onClick={close}>Return to workspace</Button>}
    {paused?<><div className="setup-actions"><Button onClick={()=>void persist({...state,status:'active'})}>Resume setup</Button><Button variant="secondary" onClick={()=>void persist({...freshSetup(),practice:state.practice})}>Restart setup</Button></div>{samples}</>:<>
    {step>0&&<Button variant="ghost" onClick={()=>void persist({...freshSetup(),practice:state.practice})}>Restart setup</Button>}
    {step===0&&<><fieldset className="setup-options"><legend>How will you use Tillgrove?</legend>
    {(['personal','business'] as const).map(p=><label key={p} className="setup-choice"><input type="radio" name="purpose" checked={purpose===p} onChange={()=>void persist({...state,purpose:p,goals:defaults(p)})}/><span><strong>{p==='personal'?'Personal finances':'Business finances'}</strong><small>{p==='personal'?'Follow spending, budgets and bills at home.':'Manage sales, supplier bills and customer payments.'}</small></span></label>)}</fieldset>
    <Button variant="ghost" onClick={()=>showCompare(!compare)}>Compare workspaces</Button>
    {compare&&<p>Personal puts budgets and recurring expenses first. Business highlights invoices, bills and reports. Both include all local tools for free. You can change the layout without changing your records.</p>}</>}
    {step===1&&<fieldset className="setup-options"><legend>Main uses</legend>{goalChoices.map(([id,label])=><label className="setup-choice" key={id}><input type="checkbox" checked={goals.includes(id)} onChange={e=>void persist({...state,goals:e.target.checked?[...goals,id]:goals.filter(g=>g!==id)})}/>{label}</label>)}</fieldset>}
    {step === 2 && <div className="form-grid"><Field label="Workspace name"><Input value={name} onChange={(event)=>change("name",event.target.value)} placeholder={purpose==='personal'?'My finances':'My business'} autoFocus/></Field><Field label="Currency"><CurrencyPicker value={currency} onValueChange={v=>change("currency",v)}/></Field><Field label="Locale"><Input value={locale} onChange={(event)=>change("locale",event.target.value)}/></Field><Field label="Timezone"><Input value={timezone} onChange={(event)=>change("timezone",event.target.value)}/></Field><Field label="Fiscal year starts"><Select value={String(fiscal)} onValueChange={v=>change("fiscal",Number(v))}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2024,i,1)))}</option>)}</Select></Field></div>}
    {step===3&&<fieldset className="setup-options"><legend>Experience</legend>{(['beginner','familiar','experienced'] as const).map(v=><label className="setup-choice" key={v}><input type="radio" checked={state.experience===v} onChange={()=>change('experience',v)}/>{v[0]!.toUpperCase()+v.slice(1)}</label>)}</fieldset>}
    {step===4&&<><p>{name} · {purpose} · {currency} · {timezone}</p><p>Try a guided expense with fictional Practice data before recording your own finances.</p><Button variant="secondary" disabled={busy||!purpose} onClick={()=>purpose&&void finish(purpose,true)}>Start guided practice tour</Button></>}
    <div className="setup-actions">{step>0&&<Button variant="secondary" disabled={busy} onClick={()=>change('step',step-1)}>Back</Button>}
    <Button variant="ghost" disabled={busy} onClick={()=>void persist({...state,status:'paused'}).then(ok=>{if(ok)close()})}>Skip for now</Button>
    {step<4?<Button disabled={!purpose} onClick={next}>Continue</Button>:<Button disabled={busy} onClick={()=>void finish()}>Create workspace</Button>}</div>
    {(step===0||step===4)&&<><p className="setup-note">Try fictional records without choosing a real workspace.</p>{samples}</>}</>}
    {error&&<p role="alert" className="form-error">{error}</p>}
  </Dialog.Content></Dialog.Portal></Dialog.Root></main>
}
function defaults(p:Purpose){return p==='business'?['documents','contacts','reports']:['budgets','recurring']}
function freshSetup():SetupState{return {version:1,status:'active',step:0,goals:[],name:'',currency:'USD',locale:navigator.language||'en-US',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',fiscal:1,practice:false}}
function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  compact=false,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  // Page subtitles are intentionally suppressed to keep every workspace view compact.
  void description;
  return (
    <div className={`page-header ${compact?'compact-page-header':''}`}>
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      <div className="header-actions">{actions}</div>
    </div>
  );
}
function Dashboard({ workspace, onAccountOpen, onTransactionOpen, onCategoriesOpen }: { workspace: Workspace; onAccountOpen(): void; onTransactionOpen(type: "income" | "expense"): void; onCategoriesOpen(): void }) {
  const { refresh, loading, transactions, accounts, categories: workspaceCategories } = useLedgerStore(),
    [dashboard, setDashboard] = useState<DashboardData>(),
    [period, setPeriod] = useState("this-month"),
    [range, setRange] = useState(() => dashboardPeriod("this-month")),
    [customFrom, setCustomFrom] = useState(range.from),
    [customTo, setCustomTo] = useState(range.to),
    [rangeError, setRangeError] = useState(""),
    [dashboardLoading, setDashboardLoading] = useState(false),
    [customOpen, setCustomOpen] = useState(false),
    chartGroups = useMemo(() => {
      const grouped = new Map<string, Array<{name: string; amount: number; exactAmount: string}>>();
      for (const kind of ["income", "expenses"] as const) {
        for (const section of dashboard?.[kind] ?? []) {
          const rows = grouped.get(section.currency) ?? [];
          rows.push({ name: kind === "income" ? "Income" : "Expenses", amount: Number(section.total), exactAmount: section.total });
          grouped.set(section.currency, rows);
        }
      }
      return [...grouped];
    }, [dashboard]);
  const hasAccount = accounts.some((account) => account.workspaceId === workspace.id && !account.isArchived);
  const hasEntry = transactions.some((entry) => entry.workspaceId === workspace.id && !entry.deletedAt && (entry.type === "income" || entry.type === "expense" || entry.type === "transfer"));
  const firstCategory = workspaceCategories.find((category) => category.workspaceId === workspace.id && !category.isArchived && (category.kind === "expense" || category.kind === "income"));
  useEffect(() => {
    let active = true;
    setDashboard(undefined);
    setDashboardLoading(true);
    void window.ledgerApi.reports.dashboard(workspace.id, range.from, range.to).then((result) => {
      if (!active) return;
      setDashboardLoading(false);
      if (result.ok) { setDashboard(result.data); setRangeError(""); }
      else setRangeError(result.error.message);
    });
    return () => { active = false; };
  }, [workspace.id, range.from, range.to, transactions]);
  const selectPeriod = (next: string) => {
    const nextRange = dashboardPeriod(next);
    setPeriod(next); setRange(nextRange); setCustomFrom(nextRange.from); setCustomTo(nextRange.to); setCustomOpen(false); setRangeError("");
  };
  const applyCustomRange = () => {
    if (!customFrom || !customTo || customFrom > customTo) { setRangeError("Choose a complete date range where From is not after To."); return; }
    setPeriod("custom"); setRange({ from: customFrom, to: customTo }); setCustomOpen(false); setRangeError("");
  };
  const pieDataFor = (section: NonNullable<typeof dashboard>["income"][number]) => {
    const rows = section.rows.map((row) => ({ ...row, currency: section.currency, exactAmount:row.amount, amount: Number(row.amount) })).sort((a, b) => new Decimal(b.exactAmount).cmp(a.exactAmount));
    const topRows = rows.slice(0, 5), otherAmount = rows.slice(5).reduce((sum, row) => sum.plus(row.exactAmount), new Decimal(0));
    return !otherAmount.isZero() ? [...topRows, { id: "other", name: "Other", amount: otherAmount.toNumber(), exactAmount:otherAmount.toString(), currency: section.currency }] : topRows;
  };
  const pip = usePip(workspace.id);
  useEffect(()=>{
    if (hasAccount && !pip.unlocked.includes("Visor")) award(workspace.id,"setup");
  },[hasAccount,workspace.id,pip.unlocked]);
  const pie = (kind:"income"|"expenses")=>{
          const sections = dashboard?.[kind] ?? [], title = kind === "income" ? "Income by category" : "Spending by category";
          const colors = ["var(--category-first, #175cd3)", "#83bf9c", "#d99d77", "#80afe7", "#de8796", "#a4a5ad"];
          return <Card key={kind} className="pie-card"><div className="card-title"><h2>{title}</h2></div>
            {sections.length ? sections.map((section) => {
              const pieData = pieDataFor(section), total = pieData.reduce((sum, row) => sum + row.amount, 0), exactTotal=pieData.reduce((sum,row)=>sum.plus(row.exactAmount),new Decimal(0)).toString();
              return <div className="currency-chart" key={section.currency}>
                <h3>{section.currency}</h3>
                <p className="sr-only">{title} in {section.currency}. {pieData.length} categories, totaling {exactTotal}.</p>
                <div className="pie-chart" aria-hidden="true"><ResponsiveContainer><PieChart>
                  <Pie isAnimationActive={false} data={pieData} dataKey="amount" nameKey="name" innerRadius="58%" outerRadius="80%" paddingAngle={2}>
                    {pieData.map((row, index) => <Cell key={row.id} fill={colors[index]} />)}
                  </Pie>
                  <Tooltip formatter={(amount, name, item) => [formatMoney(String(item.payload?.exactAmount??amount), section.currency, workspace.locale), name]} />
                </PieChart></ResponsiveContainer></div>
                <div className="pie-breakdown">{pieData.map((row, index) => <div key={row.id}>
                  <i aria-hidden="true" style={{ backgroundColor: colors[index] }} />
                  <span>{row.name} <small>{Math.round((row.amount / (total || 1)) * 100)}%</small></span>
                  <Money value={row.exactAmount} currency={section.currency} />
                </div>)}</div>
              </div>;
            }) : <Empty title="No category activity" text={`Post ${kind === "income" ? "income" : "expense"} entries to see this breakdown.`} />}
          </Card>;
  };
  const count = (title:string,value:number,hint:string) => <Card className="metric"><span>{title}</span><strong>{value}</strong><small>{hint}</small></Card>;
  const active = dashboard && !dashboardLoading && (hasEntry || hasAccount || dashboard.outstanding.length>0);
  return <DashboardLayout business={readSetup(workspace.id).purpose==="business"} id={workspace.id} toolbar={<>
      {!loading && !hasEntry && <section className="getting-started" aria-labelledby="getting-started-title">
        {!pip.hidden && <Buddy accessory={pip.equipped} expression={hasAccount ? "cheerful" : "welcome"} />}
        <div><h2 id="getting-started-title">{hasAccount ? "Record your first transaction" : "Start with an account"}</h2>
          <p>{hasAccount ? "Add income or an expense to see your activity and balance here." : "Add a bank or cash account so you can record income and expenses."}</p></div>
        {!hasAccount ? <Button onClick={onAccountOpen}>Add an account</Button> : firstCategory ? <Button onClick={() => onTransactionOpen(firstCategory.kind)}>Record a transaction</Button> : <Button onClick={onCategoriesOpen}>Create a category</Button>}
        <ol className="setup-checklist" aria-label="Getting started progress">
          <li><Check aria-hidden="true" /> Workspace ready</li>
          <li aria-current={!hasAccount ? "step" : undefined}>{hasAccount ? <Check aria-hidden="true" /> : <WalletCards aria-hidden="true" />} {hasAccount ? "Account ready" : "Add your first account"}</li>
          <li aria-current={hasAccount ? "step" : undefined}><ReceiptText aria-hidden="true" /> Record your first transaction</li>
        </ol>
      </section>}
      {(hasEntry || hasAccount) && <div className="dashboard-toolbar">
        <div className="dashboard-periods" role="group" aria-label="Dashboard date range">
          {[["this-month", "This month"], ["last-month", "Last month"], ["this-year", "This year"], ["last-six-months", "Last 6 months"]].map(([key, label]) => <Button key={key} type="button" variant={period === key ? "primary" : "secondary"} aria-pressed={period === key} onClick={() => selectPeriod(key!)}>{label}</Button>)}
          <Button type="button" variant={customOpen ? "primary" : "secondary"} aria-expanded={customOpen} aria-pressed={period === "custom"} onClick={() => setCustomOpen((open) => !open)}>Custom range</Button>
          {customOpen && <><Input aria-label="Dashboard start date" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} /><Input aria-label="Dashboard end date" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} /><Button type="button" variant={period === "custom" ? "primary" : "secondary"} onClick={applyCustomRange}>Apply</Button></>}
        </div>
        <Button variant="secondary" onClick={() => void refresh()}>
          <RefreshCw className={loading ? "spin" : ""} /> Refresh
        </Button>
      </div>}
      {rangeError && <div className="form-error dashboard-range-error" role="alert">{rangeError}</div>}
      {dashboardLoading && <div className="dashboard-loading" role="status">Updating dashboard…</div>}
    </>} widgets={{
      flow: active && <Metric label="Cash flow" sections={dashboard.cashFlow} emptyCurrency={workspace.currency}/>,
      invoices: active && count("Overdue invoices",dashboard.overdueInvoices,"Past due"),
      bills: active && count("Upcoming bills",dashboard.upcomingBills,"Due today or later"),
      balance: active && <Metric label="Included balance" sections={dashboard.balances}/>,
      income: active && <Metric label="Income" sections={dashboard.income} emptyCurrency={workspace.currency}/>,
      expenses: active && <Metric label="Expenses" sections={dashboard.expenses} emptyCurrency={workspace.currency}/>,
      budgets: active && count("Budget alerts",dashboard.budgetAlerts.length,"At least 80% used"),
      recurring: active && count("Recurring",dashboard.pendingRecurring,"Pending entries"),
      trend: active && hasEntry && <Card>
          <div className="card-title">
            <div>
              <h2>Income and spending</h2>
            </div>
          </div>
          {chartGroups.length ? chartGroups.map(([currency, chart]) => (
            <div key={currency} className="currency-chart">
              <h3>{currency}</h3>
              <div className="chart" aria-hidden="true"><ResponsiveContainer>
                {dashboard.trend.filter(p=>p.currency===currency).length > 1 ?
                <LineChart data={dashboard.trend.filter(p=>p.currency===currency).map(p=>({...p,income:Number(p.income),expenses:Number(p.expenses)}))}>
                  <CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="month" minTickGap={18} tickFormatter={v=>String(v).length===10?String(v).slice(5):String(v)} tick={{fill:"var(--muted)"}}/><YAxis width={75} tick={{fill:"var(--muted)"}}/>
                  <Tooltip formatter={value=>formatMoney(Number(value),currency,workspace.locale)}/>
                  <Line dataKey="income" name="Income" type="monotone" stroke="var(--chart-blue)" strokeWidth={3} dot={false} isAnimationActive={false}/>
                  <Line dataKey="expenses" name="Expenses" stroke="var(--muted)" strokeDasharray="5 4" strokeWidth={2} dot={false} isAnimationActive={false}/>
                </LineChart> : <BarChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="amount" isAnimationActive={false} radius={[6,6,0,0]} maxBarSize={72}>{chart.map(row=><Cell key={row.name} fill={row.name==="Income"?"var(--chart-blue)":"#d39875"}/>)}</Bar>
                </BarChart>}
              </ResponsiveContainer></div>
              <dl className="chart-values" aria-label={`Income and spending in ${currency}`}>
                {chart.map((row) => <div key={row.name}><dt>{row.name}</dt><dd><Money value={row.exactAmount} currency={currency} /></dd></div>)}
              </dl>
              <div className="sr-only">{dashboard.trend.filter(p=>p.currency===currency).map(p=><p key={p.month}>{p.month} · Income {p.income} · Expenses {p.expenses} {currency}</p>)}</div>
            </div>
          )) : (
            <Empty
              title="No activity yet"
              text="Add a transaction to populate this chart."
            />
          )}
        </Card>,
      recent: active && hasEntry &&         <Card>
          <div className="card-title">
            <div>
              <h2>Recent entries</h2>
            </div>
          </div>
          {dashboard?.recent.length ? (
            <div className="compact-list">
              {dashboard.recent.map((entry) => (
                <div key={entry.id}>
                  <span>
                    <strong><RecordLink entry={entry}>{entry.description}</RecordLink></strong>
                    <small>
                      {entry.date} · {entry.type}
                    </small>
                  </span>
                  <Money value={entry.amount} currency={entry.currency} />
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="Your ledger is ready"
              text="Record income, an expense, or a transfer."
            />
          )}
        </Card>,
      expensesPie: active && hasEntry && pie("expenses"),
      incomePie: active && hasEntry && pie("income"),
      due: active && <Card><div className="card-title"><h2>Outstanding documents</h2></div>
        {dashboard.outstanding.length ? <div className="compact-list">{dashboard.outstanding.map(doc=><div key={doc.id}>
          <span><strong>{doc.contactName}</strong><small>{doc.kind} <RecordLink document={doc}>{doc.number}</RecordLink> · {doc.status==="overdue"?"Overdue":"Due"} {doc.dueDate}</small></span>
          <Money value={doc.total} currency={doc.currency}/>
        </div>)}</div> : <Empty title="All caught up" text="No unpaid invoices or bills."/>}
      </Card>,
      progress: <><PipPanel id={workspace.id}/><StreakProgress workspace={workspace} revision={transactions}/></>
    }}/>;
}
function Metric({
  label,
  sections,
  emptyCurrency,
}: {
  label: string;
  emptyCurrency?: string;
  sections?: Array<{ currency: string; total: string }>;
}) {
  const locale = useWorkspaceLocale();
  return (
    <Card className="metric">
      <span>{label}</span>
      {sections?.length ? <div className="metric-values">{sections.map((section) => <strong key={section.currency}>{!formatMoney(section.total,section.currency,locale).includes(section.currency) && <span className="metric-currency">{section.currency}</span>} <Money value={section.total} currency={section.currency} /></strong>)}</div> : <strong>{emptyCurrency ? <Money value="0" currency={emptyCurrency} /> : "No accounts included"}</strong>}
      <small>{sections && sections.length > 1 ? "Currencies shown separately" : "Selected period"}</small>
    </Card>
  );
}

export { TransactionContext };

function Transactions({ workspace }: { workspace: Workspace }) {
  const deletion = useDeleteDialog();
  const { transactions, accounts, categories, documents } = useLedgerStore(),
    [open, setOpen] = useState(false),
    [editing, setEditing] = useState<JournalEntry>(),
    [search, setSearch] = useState(""),
    [period,setPeriod]=useState('this-month'),
    [expanded, setExpanded] = useState<string>(),
    action = useAction(),
    range=transactionPeriod(period),
    visible = transactions.filter((entry) =>
      entry.date>=range.from&&entry.date<=range.to&&
      `${entry.description} ${entry.note ?? ""} ${entry.reference ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    totals=visible.filter((entry)=>!entry.deletedAt && (entry.type==='income' || entry.type==='expense')).reduce<Record<string,{income:Decimal;expenses:Decimal}>>((result,entry)=>{const total=result[entry.currency]??{income:new Decimal(0),expenses:new Decimal(0)};if(entry.type==='income')total.income=total.income.plus(entry.amount);else total.expenses=total.expenses.plus(entry.amount);result[entry.currency]=total;return result},{}),
    summary=Object.entries(totals).length ? Object.entries(totals) : [[workspace.currency,{income:new Decimal(0),expenses:new Decimal(0)}]] as Array<[string,{income:Decimal;expenses:Decimal}]>,
    groups = Object.entries(
      visible.reduce<Record<string, JournalEntry[]>>((result, entry) => {
        (result[entry.date] ??= []).push(entry);
        return result;
      }, {}),
    );
  const TransactionContext = ({entry,accounts,categories}:{entry:JournalEntry;accounts:FinancialAccount[];categories:Category[]}) => {
    const category=categories.find((item)=>item.id===entry.categoryId);
    const from=accounts.find((item)=>item.id===entry.fromAccountId);
    const to=accounts.find((item)=>item.id===entry.toAccountId);
    const account=from??to;
    const accountChip=(item:FinancialAccount|undefined,label?:string)=><span className="record-account"><IconVisual name={item?.icon}/><b>{label?`${label} ${item?.name??'Account'}`:item?.name??'Account'}</b></span>;
    if(entry.type==='transfer') return <span className="transaction-context">{accountChip(from)}<span className="context-arrow" aria-hidden="true">-&gt;</span>{accountChip(to)}</span>;
    return <span className="transaction-context">{category&&<span className="record-category" style={{color:category.color??undefined}}><IconVisual name={category.icon}/><b>{category.name}</b></span>}{account&&accountChip(account,from?'From':'To')}</span>;
  };
  return (
    <>
      {deletion.dialog}
      <PageHeader
        eyebrow="MONEY MOVEMENT"
        title="Transactions"
        description="Income, expenses, and transfers grouped by posting date."
        compact
        actions={
          <Button data-tour="entry"
            onClick={() => {
              setEditing(undefined);
              setOpen(true);
            }}
          >
            <Plus /> New transaction
          </Button>
        }
      />
      <div aria-label="Transaction period summary">{summary.map(([currency,total]) => <section key={currency} aria-label={`${currency} summary`}>
        {summary.length > 1 && <h2 className="summary-currency">{currency}</h2>}
        <div className="transaction-summary"><div><span>Income</span><strong><Money value={total.income.toString()} currency={currency} tone="income"/></strong></div><div><span>Expenses</span><strong><Money value={total.expenses.toString()} currency={currency} tone="expense"/></strong></div><div className={total.income.minus(total.expenses).isNegative()?'negative-flow':''}><span>Net flow</span><strong><Money value={total.income.minus(total.expenses).toString()} currency={currency} tone="net"/></strong></div></div>
      </section>)}</div>
      <Card>
        <div className="table-tools" data-tour="details">
          <div className="search">
            <Search />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notes or references"
            />
          </div>
          <div className="period-filters" role="group" aria-label="Transaction date range">{[['this-month','This month'],['last-week','Last week'],['last-month','Last month'],['this-year','This year']].map(([key,label])=><Button key={key} type="button" variant={period===key?'primary':'secondary'} onClick={()=>setPeriod(key!)}>{label}</Button>)}</div>
          <span className="entries-status-help">
            <Badge tone="blue">{visible.length} {visible.length === 1 ? "entry" : "entries"}</Badge>
            <ReconciliationHelp/>
          </span>
        </div>
        {groups.length ? (
          <div className="date-groups">
            {groups.map(([date, entries]) => (
              <section key={date}>
                <h3>
                  {new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </h3>
                {entries.map((entry) => (
                  <div
                    className={`transaction-row ${entry.deletedAt ? "deleted" : ""}`}
                    key={entry.id}
                    onClick={event => {
                      if(event.target instanceof Element && event.target.closest("button,[role=dialog],[role=menu],.modal-overlay"))return;
                      setExpanded(expanded === entry.id ? undefined : entry.id);
                    }}
                  >
                    <span>
                      <strong>{entry.transferFeeParentId ? 'Transfer fee' : entry.sourceId ? entry.note?.trim() || documents.find(doc=>doc.id===entry.sourceId)?.contactName || transactionTitle(entry,accounts,categories) : <RecordLink entry={entry}>{transactionTitle(entry,accounts,categories)}</RecordLink>}</strong>
                      <small className="entry-context">
                        {entry.type}
                        <TransactionContext entry={entry} accounts={accounts} categories={categories}/>
                        {entry.reference && !entry.transferFeeParentId && <RecordLink entry={entry}>{entry.reference}</RecordLink>}
                        {entry.transferFeeParentId && <span>Linked to transfer</span>}
                      </small>
                    </span>
                    <Money value={entry.amount} currency={entry.currency} tone={entry.type==='income'||entry.type==='expense'||entry.type==='transfer'?entry.type:undefined} />
                    <span data-tour="review" title={entry.reconciled ? 'This posted transaction has been reconciled against an account statement.' : 'This posted transaction has not yet been reconciled against an account statement.'}><Badge
                      tone={
                        entry.deletedAt
                          ? "red"
                          : entry.reconciled
                            ? "green"
                            : "neutral"
                      }
                    >
                      {entry.deletedAt
                        ? "Deleted"
                        : entry.reconciled
                          ? "Reconciled"
                          : "Unreconciled"}
                    </Badge></span>
                    {!entry.transferFeeParentId && <ActionMenu label={`Actions for ${entry.description}`}>
                      {entry.deletedAt ? (
                        <ActionItem
                          onSelect={() =>
                            void action.run(async () => {
                              unwrap(
                                await window.ledgerApi.transactions.restore(
                                  entry.id,
                                ),
                              );
                            })
                          }
                        >
                          Restore
                        </ActionItem>
                      ) : (
                        <>
                          {["income", "expense", "transfer"].includes(entry.type) && (
                            <ActionItem
                              onSelect={() => {
                                setEditing(entry);
                                setOpen(true);
                              }}
                            >
                              Edit
                            </ActionItem>
                          )}
                          <ActionItem
                            onSelect={() =>
                              void action.run(async () => {
                                unwrap(
                                  await window.ledgerApi.attachments.add(
                                    workspace.id,
                                    entry.id,
                                  ),
                                );
                              })
                            }
                          >
                            Attach receipt
                          </ActionItem>
                          <ActionItem
                            onSelect={() =>
                              void action.run(async () => {
                                unwrap(
                                  await window.ledgerApi.transactions.reconcile(
                                    entry.id,
                                    !entry.reconciled,
                                  ),
                                );
                              })
                            }
                          >
                            {entry.reconciled
                              ? "Mark unreconciled"
                              : "Mark reconciled"}
                          </ActionItem>
                          <ActionItem danger onSelect={()=>deletion.ask({
                            kind:"transaction", name:(entry.note||entry.description)+" / "+entry.date+" / "+formatMoney(entry.amount,entry.currency,workspace.locale),
                            remove:()=>void action.run(async()=>{
                              unwrap(await window.ledgerApi.transactions.remove(entry.id,"Deleted from transaction list"));
                            })
                          })}>Delete</ActionItem>
                        </>
                      )}
                    </ActionMenu>}
                    {expanded === entry.id && (
                      <div className="transaction-detail">
                        <span>
                          <b>Type</b>
                          {entry.type}
                        </span>
                        <span>
                          <b>Date</b>
                          {entry.date}
                        </span>
                        <span>
                          <b>Note</b>
                          {entry.note || "No note"}
                        </span>
                        <span>
                          <b>Status</b>
                          {entry.reconciled ? "Reconciled" : "Unreconciled"}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <Empty
            title="No matching transactions"
            text="Create a transaction or change your search."
          />
        )}
      </Card>
      <TransactionModal
        open={open}
        onOpenChange={setOpen}
        workspace={workspace}
        accounts={accounts}
        categories={categories}
        entry={editing}
      />
    </>
  );
}
function TransactionContext({entry,accounts,categories}:{entry:JournalEntry;accounts:FinancialAccount[];categories:Category[]}){const category=categories.find((item)=>item.id===entry.categoryId),from=accounts.find((item)=>item.id===entry.fromAccountId),to=accounts.find((item)=>item.id===entry.toAccountId);if(entry.type==='transfer')return <span className="transaction-context"><IconVisual name={from?.icon}/>{from?.name??'Account'} → <IconVisual name={to?.icon}/>{to?.name??'Account'}</span>;return <span className="transaction-context">{category&&<><i style={{color:category.color??undefined}}><IconVisual name={category.icon}/></i>{category.name} · </>}{entry.type==='expense'?'From':'To'} {entry.type==='expense'?from?.name:to?.name}</span>}
function transactionTitle(entry:JournalEntry,accounts:FinancialAccount[],categories:Category[]){const category=categories.find((item)=>item.id===entry.categoryId),from=accounts.find((item)=>item.id===entry.fromAccountId),to=accounts.find((item)=>item.id===entry.toAccountId);if(entry.type==='transfer')return `${from?.name??'Account'} → ${to?.name??'Account'}`;return entry.note?.trim()||category?.name||(entry.type==='income'?'Income':entry.type==='expense'?'Expense':entry.description.replace(entry.reference??'','').replace(/^[\s\u00b7]+|[\s\u00b7]+$/g,'')||entry.type)}
function CalculatorPopover({amount,onApply}:{amount:string;onApply(value:string):void}){const[open,setOpen]=useState(false),[expression,setExpression]=useState(amount),[error,setError]=useState(''),result=resolveAmount(expression),append=(key:string)=>setExpression((current)=>key==='Backspace'?current.slice(0,-1):`${current}${key}`),apply=()=>{if(!result)return setError('Enter a valid calculation.');onApply(result);setError('');setOpen(false)};return <div className="calculator-popover-wrap"><Button type="button" variant="secondary" onClick={()=>{setExpression(amount);setError('');setOpen(true)}}>Calculator</Button>{open&&<div className="calculator-popover" role="dialog" aria-label="Amount calculator" onKeyDown={(event)=>{if(event.key==='Escape'){event.preventDefault();setOpen(false)}if(event.key==='Enter'){event.preventDefault();apply()}}}><span className="calculator-label">Expression</span><Input aria-label="Calculator expression" value={expression} onChange={(event)=>{if(/^[0-9+*/.\-()\s]*$/.test(event.target.value)){setExpression(event.target.value);setError('')}}} autoFocus/><span className="calculator-label">Result</span><strong className="calculator-result">{result||'—'}</strong><div className="calculator-keypad">{['7','8','9','4','5','6','1','2','3','.','0','Backspace','+','-','*','/','='].map((key)=><button type="button" key={key} className={key==='='?'equals':''} onClick={()=>key==='='?setExpression((current)=>resolveAmount(current)||current):append(key)}>{key==='Backspace'?'⌫':key==='*'?'×':key==='/'?'÷':key}</button>)}</div>{error&&<small className="calculator-error" role="alert">{error}</small>}<div className="calculator-actions"><Button type="button" variant="secondary" onClick={()=>setOpen(false)}>Cancel</Button><Button type="button" disabled={!result} onClick={apply}>Apply amount</Button></div></div>}</div>}
export { CalculatorPopover };

function CompactCalculatorPopover({amount,onApply}:{amount:string;onApply(value:string):void}) {
  const [open,setOpen]=useState(false),[expression,setExpression]=useState(amount),[error,setError]=useState("");
  const result=resolveAmount(expression);
  const close=()=>{setError("");setOpen(false)};
  const append=(key:string)=>setExpression((current)=>key==='Backspace'?current.slice(0,-1):`${current}${key}`);
  const apply=()=>{if(!result){setError("Enter a valid calculation such as 34 + 333.");return;}onApply(result);close();};
  return <div className="calculator-popover-wrap">
    <Button type="button" variant="secondary" className="calculator-trigger" aria-label="Open amount calculator" title="Calculator" aria-expanded={open} onClick={()=>{setExpression(amount);setError("");setOpen(true)}}><Calculator aria-hidden="true"/></Button>
    {open&&<div className="calculator-popover" role="dialog" aria-modal="true" aria-label="Amount calculator" onKeyDown={(event)=>{if(event.key==='Escape'){event.preventDefault();close();}if(event.key==='Enter'){event.preventDefault();apply();}}}>
      <span className="calculator-label">Expression</span>
      <Input aria-label="Calculator expression" aria-describedby={error?"calculator-error":undefined} value={expression} onChange={(event)=>{if(/^[0-9+*/.\-()\s]*$/.test(event.target.value)){setExpression(event.target.value);setError("");}}} autoFocus/>
      <span className="calculator-label">Result</span><strong className="calculator-result">{result||"—"}</strong>
      <div className="calculator-keypad">{['7','8','9','4','5','6','1','2','3','.','0','Backspace','+','-','*','/','='].map((key)=><button type="button" key={key} className={key==='='?'equals':''} onClick={()=>key==='='?setExpression((current)=>resolveAmount(current)||current):append(key)}>{key==='Backspace'?'Backspace':key==='*'?'×':key==='/'?'÷':key}</button>)}</div>
      {error&&<small id="calculator-error" className="calculator-error" role="alert">{error}</small>}
      <div className="calculator-actions"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="button" disabled={!result} onClick={apply}>Apply amount</Button></div>
    </div>}
  </div>;
}

function TransactionModal({
  open,
  onOpenChange,
  workspace,
  accounts,
  categories,
  entry,
  defaultType,
  defaultAccountId,
  onSaved,
  guided = false,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  workspace: Workspace;
  accounts: FinancialAccount[];
  categories: Category[];
  entry?: JournalEntry;
  defaultType?: "income" | "expense" | "transfer";
  defaultAccountId?: string;
  onSaved?(): void | Promise<void>;
  guided?: boolean;
}) {
  const [type, setType] = useState<"income" | "expense" | "transfer">(
      "expense",
    ),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [amount, setAmount] = useState(""),
    [conversionMode, setConversionMode] = useState<'rate'|'received'>('rate'),
    [receivedAmount, setReceivedAmount] = useState(''),
    [feeEnabled, setFeeEnabled] = useState(false),
    [feeTreatment, setFeeTreatment] = useState<'separate'|'withheld'>('separate'),
    [amountError,setAmountError] = useState(""),
    [attachReference, setAttachReference] = useState(false),
    [referenceFile,setReferenceFile] = useState<{path:string;name:string}>(),
    [attachmentError,setAttachmentError]=useState(''),
    [calculatorOpen, setCalculatorOpen] = useState(false),
    action = useAction();
  useEffect(() => {
    if (open) {
      setType(
        defaultType ?? (entry?.type === "income" ||
          entry?.type === "expense" ||
          entry?.type === "transfer"
          ? entry.type
          : "expense"),
      );
      setFrom(entry?.fromAccountId ?? defaultAccountId ?? "");
      setTo(entry?.toAccountId ?? defaultAccountId ?? "");
      setAmount(entry?.amount ?? "");
      setConversionMode(entry?.receivedAmount ? 'received' : 'rate');setReceivedAmount(entry?.receivedAmount ?? '');
      setFeeEnabled(Boolean(entry?.fee));setFeeTreatment(entry?.fee?.treatment ?? 'separate');
      setAmountError("");
      setAttachReference(false);
      setReferenceFile(undefined);setAttachmentError('');
    }
  }, [open, entry, defaultAccountId, defaultType]);
  const active = accounts.filter((a) => !a.isArchived),
    source = active.find((a) => a.id === from),
    destination = active.find((a) => a.id === to),
    cross =
      type === "transfer" &&
      source &&
      destination &&
      source.currency !== destination.currency;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget),
      input: TransactionInput = {
        workspaceId: workspace.id,
        date: value(form, "date"),
        type,
        amount,
        note: value(form, "note"),
      };
    if (type === "income") {
      input.toAccountId = value(form, "to");
      input.categoryId = value(form, "category");
    } else if (type === "expense") {
      input.fromAccountId = value(form, "from");
      input.categoryId = value(form, "category");
    } else {
      input.fromAccountId = value(form, "from");
      input.toAccountId = value(form, "to");
      if (cross) { if(conversionMode==='rate')input.exchangeRate = value(form, "rate");else input.receivedAmount = value(form, "received"); }
      if(feeEnabled)input.fee={amount:value(form,'feeAmount'),categoryId:value(form,'feeCategory'),treatment:feeTreatment};
    }
    void action.run(
      async () => {
        const posted = unwrap(
          entry
            ? await window.ledgerApi.transactions.replace(entry.id, input)
            : await window.ledgerApi.transactions.create(input),
        );
        if(referenceFile) unwrap(await window.ledgerApi.attachments.addSelected(workspace.id,posted.id,referenceFile.path));
        else if (attachReference)
          unwrap(
            await window.ledgerApi.attachments.add(workspace.id, posted.id),
          );
        if (!entry) {
          window.dispatchEvent(new CustomEvent("trackbuddy-recorded", { detail: workspace.id }));
          try {
            const result = await window.ledgerApi.transactions.milestoneCount(workspace.id);
            if (result.ok && (result.data === 1 || result.data === 100)) {
              const key = `trackbuddy:milestone:${workspace.id}:${result.data}`;
              if (!localStorage.getItem(key)) {
                localStorage.setItem(key, "1");
                window.dispatchEvent(new CustomEvent("trackbuddy-celebration", {
                  detail: result.data === 1 ? "You recorded your first transaction." : "You recorded 100 transactions.",
                }));
              }
            }
          } catch { /* Optional feedback must not change the outcome of a posted transaction. */ }
        }
      },
      () => { onOpenChange(false); void onSaved?.(); },
    );
  };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Edit transaction" : "Record transaction"}
      description={
        entry
          ? "Editing posts an audited reversal and replacement."
          : "Currency is derived from the selected account."
      }
    >
      <form onSubmit={submit} className="form-grid">
        {guided && <p className="full">Choose an amount, select a practice account and an expense category, then record the transaction. Closing this form leaves the tour available to resume.</p>}
        <div className="field full">
          <span>Type</span>
          <div className="type-tabs">
            {(["expense", "income", "transfer"] as const).map((item) => (
              <button
                type="button"
                key={item}
                disabled={guided && item !== 'expense'}
                className={type === item ? "active" : ""}
                onClick={() => setType(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <Field label="Date">
          <Input
            type="date"
            name="date"
            defaultValue={entry?.date ?? today()}
            required
          />
        </Field>
        <div className="amount-control"><Field label="Amount">
          <Input
            name="amount"
            value={amount}
            onChange={(event) => {
              const next = event.target.value;
              if (/^[0-9+*/.\-()]*$/.test(next)) { setAmount(next); setAmountError(""); }
            }}
            onBlur={() => { const resolved=resolveAmount(amount); if(amount&&!resolved)setAmountError("Enter a valid calculation, for example 34 + 333."); else { setAmount(resolved); setAmountError(""); } }}
            onKeyDown={(event)=>{if(event.key==='Enter'){event.preventDefault();setAmount((current)=>resolveAmount(current)||current)}}}
            inputMode="decimal"
            placeholder="0.00"
            required
          />
          {amountError&&<small className="calculator-error" role="alert">{amountError}</small>}
        </Field><CompactCalculatorPopover amount={amount} onApply={(resolved)=>{setAmount(resolved);setAmountError("");}}/></div>
        <div className="calculator full">
          <button type="button" className="calculator-toggle" onClick={()=>setCalculatorOpen(!calculatorOpen)}>Calculator {calculatorOpen?'Hide':'Show'}</button>
          {calculatorOpen&&<div className="calc-display">{amount || "0"}</div>}
          <div className="calc-grid">
            {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "⌫"].map(
              (key) => (
                <button
                  type="button"
                  key={key}
                  onClick={() =>
                    setAmount((current) =>
                      key === "⌫" ? current.slice(0, -1) : `${current}${key}`,
                    )
                  }
                >
                  {key}
                </button>
              ),
            )}
          </div>
        </div>
        <div className="calculator-operators">{['+','-','*','/','='].map((key)=><button type="button" key={key} onClick={()=>setAmount((current)=>key==='='?(resolveAmount(current)||current):`${current}${key}`)}>{key==='*'?'×':key==='/'?'÷':key}</button>)}</div>
        {(type === "expense" || type === "transfer") && (
          <OptionField
            name="from"
            label="From account"
            items={active}
            value={from}
            onChange={id=>{setFrom(id);if(id===to)setTo("")}}
          />
        )}{" "}
        {(type === "income" || (type === "transfer" && active.length>0)) && (
          <OptionField
            name="to"
            label="To account"
            items={type === "transfer" ? active.filter(a => a.id !== from) : active}
            second={type==="transfer" && active.length===1}
            value={to}
            onChange={setTo}
          />
        )}{" "}
        {(type === "income" || type === "expense") && (
          <CategoryField
            key={type}
            kind={type}
            initialId={entry?.categoryId}
            name="category"
            categories={categories.filter(
              (c) => c.kind === type && !c.isArchived,
            )}
          />
        )}{" "}
        {cross && <>
          <Field label="Calculate using"><Select aria-label="Calculate transfer using" value={conversionMode} onValueChange={(value)=>setConversionMode(value as 'rate'|'received')}><option value="rate">Exchange rate</option><option value="received">Amount received</option></Select></Field>
          {conversionMode==='rate' ? <Field label={`Exchange rate (${source.currency} → ${destination.currency})`}><Input name="rate" type="number" inputMode="decimal" min="0.00000001" step="any" defaultValue={entry?.exchangeRate} placeholder="1.00" required /></Field> : <Field label={`Amount received (${destination.currency})`}><Input name="received" type="number" inputMode="decimal" min="0.00000001" step="any" value={receivedAmount} onChange={(event)=>setReceivedAmount(event.target.value)} placeholder="0.00" required /></Field>}
          {conversionMode==='received' && <p className="full muted">The recorded exchange rate is calculated from the amount sent and the amount received.</p>}
        </>}
        {type==='transfer' && <>
          <label className="checkbox full"><input type="checkbox" checked={feeEnabled} onChange={(event)=>setFeeEnabled(event.target.checked)} /> Add a transfer fee</label>
          {feeEnabled && <>
            <Field label={`Transfer fee${source ? ` (${source.currency})` : ''}`}><Input name="feeAmount" type="number" inputMode="decimal" min="0.00000001" step="any" defaultValue={entry?.fee?.amount} required /></Field>
            <Field label="Fee treatment"><Select aria-label="Fee treatment" value={feeTreatment} onValueChange={(value)=>setFeeTreatment(value as 'separate'|'withheld')}><option value="separate">Charged separately</option><option value="withheld">Deducted from amount sent</option></Select></Field>
            <CategoryField label="Fee category" name="feeCategory" kind="expense" initialId={entry?.fee?.categoryId} categories={categories.filter((category)=>category.kind==='expense'&&!category.isArchived)} />
            <p className="muted">{feeTreatment==='withheld'?'The fee is deducted from the amount sent before conversion.':'The fee is added to the amount debited from the source account.'} It is recorded as a separate expense.</p>
          </>}
        </>}
        <div className="attachment-field"><Paperclip/><span>{referenceFile?.name||'No reference file selected'}</span><Button type="button" variant="secondary" onClick={()=>void window.ledgerApi.attachments.select().then((result)=>{if(!result.ok)setAttachmentError(result.error.message);else if(result.data){setReferenceFile(result.data);setAttachmentError('')}}).catch(()=>setAttachmentError('Unable to choose a file. Please try again.'))}>Choose file</Button>{attachmentError&&<small className="attachment-error" role="alert">{attachmentError}</small>}</div>
        <Field label="Note">
          <Input name="note" defaultValue={entry?.note ?? ""} />
        </Field>
        {action.error && <div className="form-error full" role="alert">{action.error}</div>}
        <div className="modal-actions full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={action.busy || active.length < (type==="transfer"?2:1) || (type!=="transfer"&&!categories.some(c=>c.kind===type&&!c.isArchived))}>
            {entry ? "Save correction" : "Post transaction"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function useActiveWorkspace() {
  return useLedgerStore(s=>s.workspaces.find(w=>w.id===s.workspaceId) ?? s.workspaces[0]!);
}

function OptionField({name,label,items,value:current,onChange,second=false,currency}:{
  name:string;label:string;items:FinancialAccount[];value?:string;
  onChange?(value:string):void;second?:boolean;currency?:string;
}){
  const workspace=useActiveWorkspace();
  const [open,setOpen]=useState(false);
  const [created,setCreated]=useState("");
  const missing=!items.length||second;
  return <>
    {missing ? <div className="field missing-choice"><span>{label}</span>
      <small>{second?"Transfers need two active accounts.":currency?"No active "+currency+" accounts.":"No active accounts in this workspace."}</small>
      <Button type="button" variant="secondary" onClick={()=>setOpen(true)}><Plus size={15}/>{second?"Create another account":"Create account"}</Button>
    </div> : <Field label={label}>
      <Select name={name} required value={current??created} onValueChange={onChange??setCreated}>
        <option value="">Choose account</option>
        {items.map(item=><option key={item.id} value={item.id}>{item.name} &middot; {item.currency}</option>)}
      </Select>
    </Field>}
    {open && <AccountModal open onOpenChange={setOpen} workspace={workspace} currency={currency} onCreated={id=>(onChange??setCreated)(id)}/>}
  </>;
}
function CategoryField({
  name,kind,initialId,label='Category',
  categories,
  error,
  onValueChange,
}: {
  name: string;kind?:CategoryKind;initialId?:string;label?:string;
  categories: Category[];
  error?: string;
  onValueChange?(): void;
}) {
  const workspace=useActiveWorkspace();
  const [creating,setCreating]=useState(false);
  const [selected, setSelected] = useState<Category|undefined>(()=>categories.find(c=>c.id===initialId)),
    [open, setOpen] = useState(false),
    [search, setSearch] = useState(""),
    visible = categories.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  if(!categories.length || creating) return <>
    <div className="field missing-choice"><span>{label}</span>
      <small>No active {kind} categories.</small>
      <Button type="button" variant="secondary" onClick={()=>setCreating(true)}><Plus size={15}/>Create category</Button>
    </div>
    {creating && <CategoryModal open onOpenChange={setCreating} workspace={workspace} kind={kind} onCreated={category=>{setSelected(category);onValueChange?.()}}/>}
  </>;
  return (
    <Field label={label}>
      <input type="hidden" name={name} value={selected?.id ?? ""} />
      <Button type="button" variant="secondary" className="category-select-button" aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} onClick={() => setOpen(true)}>
        {selected ? <><i style={{ color: selected.color ?? undefined }}><IconVisual name={selected.icon} /></i>{selected.name}</> : "Choose category"}
      </Button>
      {error && <small id={`${name}-error`} className="field-error" role="alert">{error}</small>}
      <Modal open={open} onOpenChange={setOpen} title="Select category" description="Choose a matching income or expense category.">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search categories" autoFocus />
        <div className="category-picker-list">
          {visible.map((item) => <button type="button" key={item.id} aria-pressed={selected?.id === item.id} className={selected?.id === item.id ? "selected" : ""} onClick={() => { setSelected(item); setOpen(false); onValueChange?.(); }}>
            <i style={{ color: item.color ?? undefined }}><IconVisual name={item.icon} /></i><span>{item.name}</span>
          </button>)}
          {!visible.length && <p className="category-picker-empty">No matching categories.</p>}
        </div>
      </Modal>
    </Field>
  );
}
const iconCatalog=['tags','wallet','bank','receipt-text','badge-dollar-sign','car-front','utensils','house','heart-pulse','graduation-cap','plane','shirt','smartphone','wrench','gift','briefcase-business','trending-up','circle-ellipsis','credit-card','banknote','coins','piggy-bank','chart-pie','chart-no-axes-combined','calculator','circle-percent','hand-coins','badge-indian-rupee','receipt-cent','chart-no-axes-column-increasing','shopping-cart','shopping-bag','shopping-basket','coffee','pizza','sandwich','salad','apple','ice-cream-cone','beer','wine','fuel','bus','train-front','bike','motorcycle','ship','sailboat','tram-front','map-pin','route','navigation','building-2','store','warehouse','key','calendar','clock','alarm-clock','calendar-days','clipboard-list','notebook-pen','sticky-note','book-open','bookmark','film','music','camera','gamepad-2','tv','microphone','headphones','dog','cat','paw-print','flower','tree-pine','sun','cloud-rain','umbrella','snowflake','dumbbell','trophy','medal','ticket','popcorn','party-popper','stethoscope','pill-bottle','ambulance','activity','lock','shield-check','fingerprint','eye','user-round','users-round','settings','sliders-horizontal','palette'] as const;
const iconAliases:Record<string,string>={bank:'Landmark',wallet:'WalletCards','receipt-text':'ReceiptText','badge-dollar-sign':'BadgeDollarSign','car-front':'CarFront','heart-pulse':'HeartPulse','graduation-cap':'GraduationCap','briefcase-business':'BriefcaseBusiness','circle-ellipsis':'CircleEllipsis','chart-no-axes-combined':'ChartNoAxesCombined','chart-no-axes-column-increasing':'ChartNoAxesColumnIncreasing','circle-percent':'CirclePercent','hand-coins':'HandCoins','badge-indian-rupee':'BadgeIndianRupee','receipt-cent':'ReceiptCent','ice-cream-cone':'IceCreamCone','train-front':'TrainFront',motorcycle:'Motorbike',microphone:'Microchip',fingerprint:'FingerprintPattern','map-pin':'MapPin','building-2':'Building2','alarm-clock':'AlarmClock','calendar-days':'CalendarDays','clipboard-list':'ClipboardList','notebook-pen':'NotebookPen','sticky-note':'StickyNote','book-open':'BookOpen','gamepad-2':'Gamepad2','paw-print':'PawPrint','tree-pine':'TreePine','cloud-rain':'CloudRain','party-popper':'PartyPopper','pill-bottle':'PillBottle','shield-check':'ShieldCheck','user-round':'UserRound','users-round':'UsersRound','sliders-horizontal':'SlidersHorizontal'};
const iconOptions=iconCatalog.map((key)=>[key,(icons as Record<string,typeof Tags>)[iconAliases[key]??key.replace(/(^|-)\w/g,(part)=>part.replace('-','').toUpperCase())]??Tags] as const);
function IconPicker({name,defaultValue='tags'}:{name:string;defaultValue?:string}){const[selected,setSelected]=useState(defaultValue),[open,setOpen]=useState(false),[search,setSearch]=useState(''),Icon=iconOptions.find(([key])=>key===selected)?.[1]??Tags,visible=iconOptions.filter(([key])=>key.includes(search.toLowerCase()));return <Field label="Icon"><input type="hidden" name={name} value={selected}/><Button type="button" variant="secondary" className="select-icon-button" onClick={()=>setOpen(true)}><Icon aria-hidden="true"/> Select icon</Button><Modal open={open} onOpenChange={setOpen} title="Select an icon" description="Search and choose an icon for this record."><Input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search icons" autoFocus/><div className="icon-picker-grid">{visible.map(([key,OptionIcon])=><button type="button" key={key} aria-label={`Use ${key} icon`} aria-pressed={selected===key} className={selected===key?'selected':''} onClick={()=>{setSelected(key);setOpen(false)}}><OptionIcon/><span>{key.replace(/-/g,' ')}</span></button>)}</div></Modal></Field>}
function IconVisual({name}:{name?:string|null}){const found=iconOptions.find(([key])=>key===name),Icon=found?.[1]??Tags;return <Icon aria-hidden="true"/>}

const accountLabels: Record<AccountType, string> = {
  cash: "Cash",
  debit_card: "Debit card",
  credit_card: "Credit card",
  virtual: "Virtual",
  investment: "Investment",
  receivable: "Owes me / receivable",
  payable: "I owe / payable",
};
const accountDefaultIcons:Record<AccountType,string>={cash:'badge-dollar-sign',debit_card:'credit-card',credit_card:'credit-card',virtual:'wallet',investment:'trending-up',receivable:'receipt-text',payable:'receipt-text'};
const AccountDecimal=Decimal.clone({precision:40,rounding:Decimal.ROUND_HALF_UP});
function visibleGroupTotals(items:FinancialAccount[]){const totals=new Map<string,Decimal>();for(const account of items){const signed=account.type==='credit_card'||account.type==='payable'?new AccountDecimal(account.balance).negated():new AccountDecimal(account.balance);totals.set(account.currency,(totals.get(account.currency)??new AccountDecimal(0)).plus(signed));}return [...totals].sort(([a],[b])=>a.localeCompare(b));}
function Accounts({
  workspace,
  onAdd,
  onDetail,
}: {
  workspace: Workspace;
  onAdd(): void;
  onDetail(id: string): void;
}) {
  const deletion = useDeleteDialog();
  const [valuationState, setValuationState] = useState<{workspaceId:string;display:string;rates:ValuationRate[]}>();
  const handleValuationChange = useCallback((next:{workspaceId:string;display:string;rates:ValuationRate[]}) => setValuationState(current => current?.workspaceId===next.workspaceId && current.display===next.display && JSON.stringify(current.rates)===JSON.stringify(next.rates) ? current : next), []);
  const [showConverted, setShowConverted] = useState(false);
  useEffect(()=>{try{setShowConverted(localStorage.getItem(`tillgrove:show-converted:${workspace.id}`)==='true');}catch{setShowConverted(false);}},[workspace.id]);
  const display = valuationState?.workspaceId === workspace.id ? valuationState.display : workspace.currency;
  const rates = valuationState?.workspaceId === workspace.id ? valuationState.rates : [];
  const asOf = new Intl.DateTimeFormat('sv-SE',{timeZone:workspace.timezone}).format(new Date());
  const accounts = useLedgerStore((s) => s.accounts),
    action = useAction(),
    [editing, setEditing] = useState<FinancialAccount>(),
    [editOpen, setEditOpen] = useState(false),
    [accountSearch, setAccountSearch] = useState(''),
    [accountFilter, setAccountFilter] = useState('all'),
    [currencyFilter, setCurrencyFilter] = useState('all'),
    [statusFilter, setStatusFilter] = useState('all'),
    [groupBy, setGroupBy] = useState(() => { try { return localStorage.getItem(`tillgrove:account-group:${workspace.id}`) || 'class'; } catch { return 'class'; } }),
    [sortBy, setSortBy] = useState(() => {try{return localStorage.getItem(`tillgrove:account-sort:${workspace.id}`)||'name';}catch{return 'name';}}),
    visibleAccounts=accounts.filter((account)=>{const liability=account.type==='credit_card'||account.type==='payable';return `${account.name} ${accountLabels[account.type]} ${account.currency} ${currencyName(account.currency,workspace.locale)} ${currencyName(account.currency,'en')}`.toLocaleLowerCase().includes(accountSearch.trim().toLocaleLowerCase()) && (accountFilter==='all'||accountFilter==='assets'&&!liability||accountFilter==='liabilities'&&liability||accountFilter==='included'&&!account.excludeFromTotal||accountFilter==='excluded'&&account.excludeFromTotal) && (currencyFilter==='all'||currencyFilter===account.currency) && (statusFilter==='all'||(statusFilter==='active'?!account.isArchived:account.isArchived))}).sort((a,b)=>{
      const byName=()=>a.name.localeCompare(b.name);
      if(sortBy==='created')return b.createdAt.localeCompare(a.createdAt)||byName();
      if(sortBy==='currency')return a.currency.localeCompare(b.currency)||byName();
      if(sortBy==='type')return accountLabels[a.type].localeCompare(accountLabels[b.type])||byName();
      if(sortBy==='native')return a.currency.localeCompare(b.currency)||new Decimal(b.balance).cmp(a.balance)||byName();
      if(sortBy==='converted'){const left=valueBalance(a.balance,a.currency,display,rates,asOf),right=valueBalance(b.balance,b.currency,display,rates,asOf);if(left===null)return right===null?byName():1;if(right===null)return -1;return new Decimal(right).cmp(left)||byName();}
      return byName();
    }),
    groupedAccounts=[...visibleAccounts.reduce((groups,account)=>{const label=groupBy==='currency'?account.currency:groupBy==='type'?accountLabels[account.type]:groupBy==='none'?'All accounts':account.excludeFromTotal?'Excluded from overview':account.type==='credit_card'||account.type==='payable'?'Liabilities':'Assets';const list=groups.get(label)??[];list.push(account);groups.set(label,list);return groups},new Map<string,FinancialAccount[]>()).entries()];
  return (
    <>
      {deletion.dialog}
      <PageHeader
        eyebrow="FINANCIAL ACCOUNTS"
        title="Accounts"
        description="Every account has a fixed type and currency."
        actions={
          <Button data-tour="account" onClick={onAdd}>
            <Plus /> Add account
          </Button>
        }
      />
      <CurrencyOverview workspace={workspace} accounts={accounts} onValuationChange={handleValuationChange} />
      <CurrencyBreakdown workspace={workspace} accounts={accounts} display={display} rates={rates} asOf={asOf}/>
      <Card>
        <div className="account-filter-bar"><label className="field"><span>Search accounts</span><Input value={accountSearch} onChange={(event)=>setAccountSearch(event.target.value)} placeholder="Search by name, type or currency" /></label><Field label="Show accounts"><Select aria-label="Show accounts" value={accountFilter} onValueChange={setAccountFilter}><option value="all">All accounts</option><option value="assets">Assets</option><option value="liabilities">Liabilities</option><option value="included">Included in overview</option><option value="excluded">Excluded from overview</option></Select></Field>{new Set(accounts.map(account=>account.currency)).size>1&&<Field label="Currency"><CurrencyPicker label="Filter currency" value={currencyFilter} onValueChange={setCurrencyFilter} codes={[...new Set(accounts.map((account)=>account.currency))]} allLabel="All currencies" locale={workspace.locale}/></Field>}<Field label="Status"><Select aria-label="Account status" value={statusFilter} onValueChange={setStatusFilter}><option value="all">All statuses</option><option value="active">Active</option><option value="archived">Archived</option></Select></Field><Field label="Group by"><Select aria-label="Group accounts" value={groupBy} onValueChange={(value)=>{setGroupBy(value);try{localStorage.setItem(`tillgrove:account-group:${workspace.id}`,value)}catch{/* Device preferences are optional. */}}}><option value="class">Assets and liabilities</option><option value="currency">Currency</option><option value="type">Account type</option><option value="none">No grouping</option></Select></Field><Field label="Sort by"><Select aria-label="Sort accounts" value={sortBy} onValueChange={value=>{setSortBy(value);try{localStorage.setItem(`tillgrove:account-sort:${workspace.id}`,value)}catch{/* Device preferences are optional. */}}}><option value="name">Name</option><option value="native">Native balance (within currency)</option><option value="converted">Estimated balance</option><option value="currency">Currency</option><option value="type">Account type</option><option value="created">Recently created</option></Select></Field></div>
        {accounts.some(account=>account.currency!==display)&&<label className="account-converted-toggle"><input type="checkbox" checked={showConverted} onChange={(event)=>{const checked=event.target.checked;setShowConverted(checked);try{localStorage.setItem(`tillgrove:show-converted:${workspace.id}`,String(checked));}catch{/* Device preferences are optional. */}}} /> Show estimated balances in {display}</label>}
        {visibleAccounts.length ? (
          <div className="account-groups">
            {groupedAccounts.map(([group, items]) => <details key={`${groupBy}:${group}`} open><summary>{group} <span>({items.length})</span><small className="account-group-subtotal">Visible net{items.some(item=>item.isArchived||item.excludeFromTotal)?' (includes excluded or archived)':''}: {visibleGroupTotals(items).map(([currency,total])=><span key={currency}>{currency} <Money value={total.toString()} currency={currency}/>{' '}</span>)}</small></summary><div className="account-list">{items.map((account) => (
              <div
                key={account.id}
                className={account.isArchived ? "archived" : ""}
              >
                <button
                  className="account-main"
                  onClick={() => onDetail(account.id)}
                >
                  <span className="account-icon" style={account.color?{backgroundColor:account.color,color:'#fff'}:undefined}><IconVisual name={account.icon}/></span>
                  <span>
                    <strong>{account.name}</strong>
                    <small>
                      {accountLabels[account.type]} · {account.currency}
                      {account.excludeFromTotal
                        ? " · Excluded from overview"
                        : ""}
                    </small>
                  </span>
                </button>
                <div className="account-balance"><Money value={account.balance} currency={account.currency} />{showConverted && account.currency!==display && (()=>{const converted=valueBalance(account.balance,account.currency,display,rates,asOf);return <small>{converted===null?`Rate unavailable for ${display}`:`≈ ${currencyAmount(converted,display,workspace.locale)}`}</small>})()}</div>
                <Badge>{account.isArchived ? "Archived" : "Active"}</Badge>
                <ActionMenu>
                  <ActionItem
                    onSelect={() => {
                      setEditing(account);
                      setEditOpen(true);
                    }}
                  >
                    Edit
                  </ActionItem>
                  <ActionItem
                    onSelect={() =>
                      void action.run(async () => {
                        unwrap(
                          await window.ledgerApi.accounts.archive(
                            account.id,
                            !account.isArchived,
                          ),
                        );
                      })
                    }
                  >
                    {account.isArchived ? "Restore" : "Archive"}
                  </ActionItem>
                  <ActionItem danger onSelect={()=>deletion.ask({
                            kind:"account", name:account.name,
                            remove:()=>void action.run(async()=>{
                              unwrap(await window.ledgerApi.accounts.delete(account.id));
                            })
                          })}>Delete</ActionItem>
                </ActionMenu>
              </div>
            ))}</div></details>)}
          </div>
        ) : (
          <Empty
            title={accounts.length ? "No matching accounts" : "No financial accounts"}
            text={accounts.length ? "Change your search or filter to see more accounts." : `Create an account in ${workspace.name} to get started.`}
          />
        )}
        {!visibleAccounts.length && (accounts.length?<Button type="button" variant="secondary" onClick={()=>{setAccountSearch('');setAccountFilter('all');setCurrencyFilter('all');setStatusFilter('all');}}>Clear filters</Button>:<Button type="button" variant="secondary" onClick={onAdd}>Add your first account</Button>)}
      </Card>
      {editing && (
        <AccountEditModal
          open={editOpen}
          onOpenChange={setEditOpen}
          account={editing}
        />
      )}
    </>
  );
}
function AccountModal({
  currency,onCreated,
  open,
  onOpenChange,
  workspace,
}: {
  currency?:string;onCreated?(id:string):void;
  open: boolean;
  onOpenChange(value: boolean): void;
  workspace: Workspace;
}) {
  const [accountType,setAccountType]=useState<AccountType>('cash'),action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      event.stopPropagation();
      let createdId="";
      const form = new FormData(event.currentTarget);
      const createdCurrency=value(form,'currency');
      let hadForeignAccount=true;
      void action.run(
        async () => {
          if(createdCurrency!==workspace.currency){try{const existing=await window.ledgerApi.accounts.list(workspace.id,true);if(existing.ok)hadForeignAccount=existing.data.some(account=>account.currency!==workspace.currency);}catch{/* Account creation remains available if guidance cannot be prepared. */}}
          createdId=unwrap(
            await window.ledgerApi.accounts.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              type: value(form, "type") as AccountType,
              currency: value(form, "currency"),
              openingAmount: value(form, "opening"),
              icon: value(form, "icon"),
              color: value(form, "color"),
              note: value(form, "note"),
              excludeFromTotal: form.get("exclude") === "on",
            }),
          ).id;
        },
        () => {onCreated?.(createdId);onOpenChange(false);if(createdCurrency!==workspace.currency)window.dispatchEvent(new CustomEvent('tillgrove:foreign-account-created',{detail:{id:workspace.id,kind:workspace.kind,createdCurrency,baseCurrency:workspace.currency,hadForeignAccount}}));},
      );
    };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Create account"
      description="Account type and currency cannot be changed later."
    >
      <form onSubmit={submit} className="form-grid">
        <Field label="Name">
          <Input name="name" required autoFocus />
        </Field>
        <Field label="Type">
          <Select name="type" value={accountType} onValueChange={v=>setAccountType(v as AccountType)}>
            {Object.entries(accountLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Currency">
          {currency?<><input type="hidden" name="currency" value={currency}/><div className="static-field">{currency}</div></>:<CurrencySelect name="currency" defaultValue={workspace.currency} />}
        </Field>
        <Field label="Opening amount">
          <Input name="opening" type="number" inputMode="decimal" step="any" placeholder="0" />
        </Field>
        <IconPicker key={accountType} name="icon" defaultValue={accountDefaultIcons[accountType]} />
        <ColorPicker/>
        <Field label="Note">
          <Input name="note" placeholder="Optional note" />
        </Field>
        <label className="checkbox">
          <input name="exclude" type="checkbox" /> Exclude from overview total
        </label>
        {action.error && <div className="form-error full">{action.error}</div>}
        <div className="modal-actions full">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={action.busy}>Create account</Button>
        </div>
      </form>
    </Modal>
  );
}
function AccountEditModal({
  open,
  onOpenChange,
  account,
  onSaved,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  account: FinancialAccount;
  onSaved?(): void | Promise<void>;
}) {
  const action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.accounts.update(account.id, {
              name: value(form, "name"),
              note: value(form, "note"),
              icon: value(form, "icon"),
              color: value(form, "color"),
              excludeFromTotal: form.get("exclude") === "on",
            }),
          );
        },
        () => { onOpenChange(false); void onSaved?.(); },
      );
    };
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Edit account">
      <form onSubmit={submit} className="form-grid">
        <Field label="Name">
          <Input name="name" defaultValue={account.name} required />
        </Field>
        <Field label="Type and currency">
          <div className="static-field">
            {accountLabels[account.type]} · {account.currency}
          </div>
        </Field>
        <IconPicker name="icon" defaultValue={account.icon ?? "wallet"} />
        <ColorPicker initial={account.color}/>
        <Field label="Note">
          <Input name="note" defaultValue={account.note ?? ""} />
        </Field>
        <label className="checkbox">
          <input
            name="exclude"
            type="checkbox"
            defaultChecked={account.excludeFromTotal}
          />{" "}
          Exclude from overview total
        </label>
        {action.error && <div className="form-error full">{action.error}</div>}
        <Button className="full">Save changes</Button>
      </form>
    </Modal>
  );
}
function BalanceAdjustmentModal({open,onOpenChange,account}:{open:boolean;onOpenChange(value:boolean):void;account:FinancialAccount}){const locale=useWorkspaceLocale(),action=useAction(),submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const form=new FormData(event.currentTarget);void action.run(async()=>{unwrap(await window.ledgerApi.accounts.adjustBalance(account.id,{date:value(form,'date'),desiredBalance:value(form,'balance'),note:value(form,'note')}))},()=>onOpenChange(false))};return <Modal open={open} onOpenChange={onOpenChange} title="Adjust account balance" description={`Current balance: ${formatMoney(account.balance, account.currency, locale)}. This posts an audited adjustment.`}><form className="form-grid" onSubmit={submit}><Field label="Date"><Input name="date" type="date" defaultValue={today()} required/></Field><Field label="Desired current balance"><Input name="balance" type="number" inputMode="decimal" step="any" defaultValue={account.balance} required/></Field><Field label="Note"><Input name="note" placeholder="Reason for this adjustment"/></Field>{action.error&&<div className="form-error full" role="alert">{action.error}</div>}<div className="modal-actions full"><Button type="button" variant="secondary" onClick={()=>onOpenChange(false)}>Cancel</Button><Button disabled={action.busy}>Post adjustment</Button></div></form></Modal>}
export { BalanceAdjustmentModal };

function RefreshingBalanceAdjustmentModal({open,onOpenChange,account,onSaved}:{open:boolean;onOpenChange(value:boolean):void;account:FinancialAccount;onSaved():void|Promise<void>}) {
  const locale = useWorkspaceLocale();
  const action=useAction();
  const submit=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    void action.run(async()=>{unwrap(await window.ledgerApi.accounts.adjustBalance(account.id,{date:value(form,"date"),desiredBalance:value(form,"balance"),note:value(form,"note")}));},()=>{onOpenChange(false);void onSaved();});
  };
  return <Modal open={open} onOpenChange={onOpenChange} title="Adjust account balance" description={`Current balance: ${formatMoney(account.balance, account.currency, locale)}. This posts an audited adjustment.`}>
    <form className="form-grid" onSubmit={submit}><Field label="Date"><Input name="date" type="date" defaultValue={today()} required/></Field><Field label="Desired current balance"><Input name="balance" type="number" inputMode="decimal" step="any" defaultValue={account.balance} required/></Field><Field label="Note"><Input name="note" placeholder="Reason for this adjustment"/></Field>{action.error&&<div className="form-error full" role="alert">{action.error}</div>}<div className="modal-actions full"><Button type="button" variant="secondary" onClick={()=>onOpenChange(false)}>Cancel</Button><Button disabled={action.busy}>Post adjustment</Button></div></form>
  </Modal>;
}

function AccountDetails({
  accountId,
  onBack,
  workspace,
}: {
  accountId: string;
  onBack(): void;
  workspace: Workspace;
}) {
  const [detail, setDetail] = useState<AccountDetail>(),
    [error, setError] = useState(""),
    [edit, setEdit] = useState<JournalEntry>(),
    [open, setOpen] = useState(false),
    [accountEditOpen,setAccountEditOpen]=useState(false),
    [adjustOpen,setAdjustOpen]=useState(false),
    [search,setSearch]=useState(""),
    [typeFilter,setTypeFilter]=useState<"all"|"income"|"expense"|"transfer"|"adjustment">("all"),
    [dateFilter,setDateFilter]=useState<"this-month"|"last-month"|"all-time">("all-time"),
    { accounts, categories } = useLedgerStore();
  const loadDetail=useCallback(async()=>{
    setError("");
    const result=await window.ledgerApi.accounts.detail(accountId);
    if (result.ok) setDetail(result.data);
    else setError(result.error.message);
  },[accountId]);
  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);
  if (error) return <div className="form-error">{error}</div>;
  if (!detail)
    return <Empty title="Loading account" text="Preparing running balances…" />;
  const visibleTransactions=detail.transactions.filter((transaction)=>{
    const matchesType=typeFilter==='all'||transaction.type===typeFilter;
    const query=search.trim().toLowerCase();
    const matchesSearch=!query||`${transaction.description} ${transaction.note??""} ${transaction.reference??""}`.toLowerCase().includes(query);
    const range=dateFilter==='all-time'?undefined:dateFilter==='this-month'?{from:monthStart(),to:today()}:transactionPeriod('last-month');
    return matchesType&&matchesSearch&&(!range||(transaction.date>=range.from&&transaction.date<=range.to));
  });
  return (
    <>
      <PageHeader
        eyebrow="ACCOUNT DETAIL"
        title={detail.account.name}
        description={`${accountLabels[detail.account.type]} · ${detail.account.currency}`}
        actions={
          <>
            <Button variant="secondary" onClick={onBack}>
              <ArrowLeft /> Accounts
            </Button>
            <Button variant="secondary" aria-label="Edit account" onClick={()=>setAccountEditOpen(true)}><Pencil/> Edit account</Button>
            <Button variant="secondary" onClick={()=>setAdjustOpen(true)}><SlidersHorizontal/> Adjust balance</Button>
            <Button
              onClick={() => {
                setEdit(undefined);
                setOpen(true);
              }}
            >
              <Plus /> Add record
            </Button>
          </>
        }
      />
      <div className="metric-grid">
        <Card className="metric">
          <span>Current balance</span>
          <strong>
            <Money
              value={detail.account.balance}
              currency={detail.account.currency}
            />
          </strong>
        </Card>
        <Card className="metric">
          <span>Transactions</span>
          <strong>{detail.transactions.length}</strong>
        </Card>
      </div>
      <Card>
        <div className="account-activity-toolbar">
          <div className="search"><Search aria-hidden="true"/><Input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search account activity" aria-label="Search account activity"/></div>
          <div className="filter-pills" role="group" aria-label="Transaction type">{([['all','All'],['income','Income'],['expense','Expense'],['transfer','Transfer'],['adjustment','Adjustment']] as const).map(([key,label])=><Button key={key} type="button" variant={typeFilter===key?'primary':'secondary'} aria-pressed={typeFilter===key} onClick={()=>setTypeFilter(key)}>{label}</Button>)}</div>
          <div className="filter-pills" role="group" aria-label="Transaction date range">{([['this-month','This month'],['last-month','Last month'],['all-time','All time']] as const).map(([key,label])=><Button key={key} type="button" variant={dateFilter===key?'primary':'secondary'} aria-pressed={dateFilter===key} onClick={()=>setDateFilter(key)}>{label}</Button>)}</div>
        </div>
        {visibleTransactions.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Running balance</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((transaction,index) => (<>
                  {transaction.date!==visibleTransactions[index-1]?.date&&<tr className="account-date-group"><td colSpan={5}>{new Date(`${transaction.date}T12:00:00`).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</td></tr>}
                  <tr key={transaction.id}>
                    <td>{transaction.date}</td>
                    <td>
                      <strong><RecordLink entry={transaction}>{transaction.description}</RecordLink></strong>
                      <small>{transaction.type==='adjustment'?'Balance adjustment':transaction.type}</small>
                    </td>
                    <td>
                      <Money
                        value={transaction.amount}
                        currency={transaction.currency}
                      />
                    </td>
                    <td>
                      <Money
                        value={transaction.runningBalance}
                        currency={detail.account.currency}
                      />
                    </td>
                    <td>{transaction.type!=='adjustment'&&!transaction.transferFeeParentId&&<ActionMenu>
                        <ActionItem
                          onSelect={() => {
                            setEdit(transaction);
                            setOpen(true);
                          }}
                        >
                          Edit transaction
                        </ActionItem>
                      </ActionMenu>}</td>
                  </tr></>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No matching activity"
            text="Change the search, type, or date filters to see more account transactions."
          />
        )}
      </Card>
      <TransactionModal
        open={open}
        onOpenChange={setOpen}
        workspace={workspace}
        accounts={accounts}
        categories={categories}
        entry={edit}
        defaultAccountId={detail.account.id}
        onSaved={loadDetail}
      />
      <AccountEditModal open={accountEditOpen} onOpenChange={setAccountEditOpen} account={detail.account} onSaved={loadDetail}/>
      <RefreshingBalanceAdjustmentModal open={adjustOpen} onOpenChange={setAdjustOpen} account={detail.account} onSaved={loadDetail}/>
    </>
  );
}

function Categories({ workspace }: { workspace: Workspace }) {
  const deletion = useDeleteDialog();
  const categories = useLedgerStore((s) => s.categories),
    [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Category>(),
    action = useAction();
  const show = (category?: Category) => {
    setEditing(category);
    setOpen(true);
  };
  return (
    <>
      {deletion.dialog}
      <PageHeader
        eyebrow="CLASSIFICATION"
        title="Categories"
        description="Customize how income and expenses are organized."
        actions={
          <Button data-tour="category" onClick={() => show()}>
            <Plus /> Add category
          </Button>
        }
      />
      <div className="two-column">
        {(["income", "expense"] as CategoryKind[]).map((kind) => (
          <Card key={kind}>
            <div className="card-title">
              <div>
                <span>{kind.toUpperCase()}</span>
                <h2>
                  {kind === "income"
                    ? "Income categories"
                    : "Expense categories"}
                </h2>
              </div>
              <span className="category-count" aria-label={`${categories.filter((c) => c.kind === kind).length} ${kind} categories`}>
                {categories.filter((c) => c.kind === kind).length}
              </span>
            </div>
            <div className="category-list">
              {categories
                .filter((c) => c.kind === kind)
                .map((category) => (
                  <div
                    key={category.id}
                    className={category.isArchived ? "archived" : ""}
                  >
                    <i style={{ background: category.color ?? "#0c66e4" }}>
                      <IconVisual name={category.icon}/>
                    </i>
                    <span>
                      <strong>{category.name}</strong>
                      <small>
                        {category.isArchived
                          ? "Archived"
                          : "Available for new transactions"}
                      </small>
                    </span>
                    <ActionMenu>
                      <ActionItem onSelect={() => show(category)}>
                        Edit
                      </ActionItem>
                      <ActionItem
                        onSelect={() =>
                          void action.run(async () => {
                            unwrap(
                              await window.ledgerApi.categories.archive(
                                category.id,
                                !category.isArchived,
                              ),
                            );
                          })
                        }
                      >
                        {category.isArchived ? "Restore" : "Archive"}
                      </ActionItem>
                      <ActionItem danger onSelect={()=>deletion.ask({
                            kind:"category", name:category.name,
                            remove:()=>void action.run(async()=>{
                              unwrap(await window.ledgerApi.categories.delete(category.id));
                            })
                          })}>Delete</ActionItem>
                    </ActionMenu>
                  </div>
                ))}
            </div>
          </Card>
        ))}
      </div>
      <CategoryModal
        open={open}
        onOpenChange={setOpen}
        workspace={workspace}
        category={editing}
      />
    </>
  );
}
function CategoryModal({
  open,
  onOpenChange,
  workspace,
  category,kind,onCreated,
}: {
  open: boolean;
  onOpenChange(value: boolean): void;
  workspace: Workspace;
  category?: Category;kind?:CategoryKind;onCreated?(item:Category):void;
}) {
  const action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      event.stopPropagation();
      let created:Category|undefined;
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          if (category)
            unwrap(
              await window.ledgerApi.categories.update(category.id, {
                name: value(form, "name"),
                icon: value(form, "icon"),
                color: value(form, "color"),
              }),
            );
          else
            created=unwrap(
              await window.ledgerApi.categories.create({
                workspaceId: workspace.id,
                name: value(form, "name"),
                kind: value(form, "kind") as CategoryKind,
                icon: value(form, "icon"),
                color: value(form, "color"),
              }),
            );
        },
        () => {if(created)onCreated?.(created);onOpenChange(false)},
      );
    };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={category ? "Edit category" : "Create category"}
    >
      <form onSubmit={submit} className="form-grid">
        <Field label="Name">
          <Input name="name" defaultValue={category?.name} required />
        </Field>
        <Field label="Classification">
          {kind ? <><input type="hidden" name="kind" value={kind}/><div className="static-field">{kind}</div></> : category ? (
            <div className="static-field">{category.kind}</div>
          ) : (
            <Select name="kind">
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          )}
        </Field>
        <IconPicker name="icon" defaultValue={category?.icon ?? "tags"} />
        <ColorPicker initial={category?.color}/>
        {action.error && <div className="form-error full">{action.error}</div>}
        <Button className="full">
          {category ? "Save changes" : "Create category"}
        </Button>
      </form>
    </Modal>
  );
}

function Documents({ workspace }: { workspace: Workspace }) {
  const { documents, contacts, categories, taxes, accounts } = useLedgerStore(),
    activeContacts = contacts.filter(c=>!c.isArchived),
    [contactOpen,setContactOpen]=useState(false),
    [contactId,setContactId]=useState(""),
    [open, setOpen] = useState(false),
    [kind, setKind] = useState<"invoice" | "bill">("invoice"),
    [lineKeys, setLineKeys] = useState([0]),
    [nextLineKey, setNextLineKey] = useState(1),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    action = useAction(),
    [payment,setPayment] = useState<LedgerDocument>(),
    [paymentAccount,setPaymentAccount] = useState(""),
    eligibleAccounts=accounts.filter(a=>!a.isArchived&&a.currency===payment?.currency);
  useEffect(() => {
    if (open) {
      setContactId("");
      setLineKeys([0]);
      setNextLineKey(1);
      setFieldErrors({});
    }
  }, [open, kind]);
  const clearFieldError = (key: string) => setFieldErrors((current) => {
    if (!current[key]) return current;
    const next = { ...current };
    delete next[key];
    return next;
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      workspaceId: workspace.id,
      kind,
      contactId: value(form, "contact"),
      issueDate: value(form, "issue"),
      dueDate: value(form, "due"),
      currency: value(form, "currency"),
      note: value(form, "note"),
      lines: lineKeys.map((key) => ({
        description: value(form, `description-${key}`),
        categoryId: value(form, `category-${key}`),
        quantity: value(form, `quantity-${key}`),
        unitPrice: value(form, `price-${key}`),
        taxRateId: value(form, `tax-${key}`) || null,
      })),
    };
    const parsed = documentInputSchema.safeParse(input);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        errors[key] ??= issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    void action.run(
      async () => { unwrap(await window.ledgerApi.documents.create(parsed.data)); },
      () => { setOpen(false); setLineKeys([0]); },
    );
  };
  const itemCategories = categories.filter((category) => category.kind === (kind === "invoice" ? "income" : "expense") && !category.isArchived);
  return (
    <>
      <PageHeader
        eyebrow="RECEIVABLES & PAYABLES"
        title="Invoices & bills"
        description="Posted documents flow into accrual reports."
        actions={
          <>
            <Button data-tour="bill" variant="secondary" onClick={() => { setKind("bill"); setOpen(true); }}>New bill</Button>
            <Button data-tour="invoice" onClick={() => { setKind("invoice"); setOpen(true); }}>New invoice</Button>
          </>
        }
      />
      <Card>
        {documents.length ? (
          <div className="simple-list">
            {documents.map((document) => (
              <div key={document.id}>
                <span data-tour="lines"><strong><RecordLink document={document}>{document.number}</RecordLink> &middot; {document.contactName}</strong><small>{document.issueDate} &middot; due {document.dueDate}</small></span>
                <Money value={document.total} currency={document.currency} />
                <Badge>{document.status}</Badge>
                {document.status !== "paid" && <Button data-tour="payment" variant="ghost" onClick={() => {action.clear();setPaymentAccount("");setPayment(document)}}>Mark paid</Button>}
              </div>
            ))}
          </div>
        ) : <Empty title="No documents" text="Create an invoice or bill." />}
      </Card>
      {payment && <Modal open onOpenChange={()=>setPayment(undefined)} title={"Record payment for "+payment.number} description={"Choose an active "+payment.currency+" account. The payment will be dated today."}>
        <form className="form-grid" onSubmit={e=>{e.preventDefault();if(eligibleAccounts.some(a=>a.id===paymentAccount))void action.run(async()=>{unwrap(await window.ledgerApi.documents.pay(payment.id,paymentAccount,today()))},()=>setPayment(undefined))}}>
          <OptionField name="payment" label={payment.kind==="bill"?"Pay from":"Deposit into"} items={eligibleAccounts} currency={payment.currency} value={paymentAccount} onChange={setPaymentAccount}/>
          <div className="field"><span>Total</span><Money value={payment.total} currency={payment.currency}/></div>
          {action.error&&<div className="form-error full" role="alert">{action.error}</div>}
          <Button className="full" disabled={action.busy||!eligibleAccounts.some(a=>a.id===paymentAccount)}>Confirm payment</Button>
        </form>
      </Modal>}
      <Modal open={open} onOpenChange={setOpen} title={kind === "invoice" ? "Post invoice" : "Post bill"} description="Add one or more items. Each item can use its own category and tax rate.">
        <form onSubmit={submit} className="form-grid">
          {activeContacts.length ? (
          <Field label="Contact">
            <Select name="contact" required aria-invalid={Boolean(fieldErrors.contactId)} value={contactId} onValueChange={id=>{setContactId(id);clearFieldError("contactId")}}>
              <option value="">Choose contact</option>
              {activeContacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
            </Select>
            {fieldErrors.contactId && <small className="field-error" role="alert">{fieldErrors.contactId}</small>}
          </Field>
          ) : <div className="field missing-choice"><span>Contact</span><small>No active contacts in this workspace.</small>
            <Button type="button" variant="secondary" onClick={()=>setContactOpen(true)}><Plus size={15}/>Create contact</Button></div>}
          <CurrencySelectField name="currency" defaultValue={workspace.currency} />
          <Field label="Issue date">
            <Input name="issue" type="date" defaultValue={today()} required aria-invalid={Boolean(fieldErrors.issueDate)} onChange={() => clearFieldError("issueDate")} />
            {fieldErrors.issueDate && <small className="field-error" role="alert">{fieldErrors.issueDate}</small>}
          </Field>
          <Field label="Due date">
            <Input name="due" type="date" defaultValue={today()} required aria-invalid={Boolean(fieldErrors.dueDate)} onChange={() => clearFieldError("dueDate")} />
            {fieldErrors.dueDate && <small className="field-error" role="alert">{fieldErrors.dueDate}</small>}
          </Field>
          <div className="document-lines full">
            <div className="document-lines-heading">
              <div><h3>Items</h3><p>Categories and tax are applied per item.</p></div>
              <Button type="button" variant="secondary" disabled={lineKeys.length >= 100} onClick={() => { setLineKeys((current) => [...current, nextLineKey]); setNextLineKey((current) => current + 1); }}><Plus /> Add item</Button>
            </div>
            {lineKeys.map((key, index) => {
              const errorPath = (field: string) => `lines.${index}.${field}`;
              return (
                <fieldset className="document-line" key={key}>
                  <legend>Item {index + 1}</legend>
                  {lineKeys.length > 1 && <Button type="button" className="remove-document-line" variant="ghost" aria-label={`Remove item ${index + 1}`} onClick={() => setLineKeys((current) => current.filter((item) => item !== key))}><X /></Button>}
                  <Field label="Description">
                    <Input name={`description-${key}`} required maxLength={500} aria-invalid={Boolean(fieldErrors[errorPath("description")])} onChange={() => clearFieldError(errorPath("description"))} />
                    {fieldErrors[errorPath("description")] && <small className="field-error" role="alert">{fieldErrors[errorPath("description")]}</small>}
                  </Field>
                  <CategoryField kind={kind==="invoice"?"income":"expense"} name={`category-${key}`} categories={itemCategories} error={fieldErrors[errorPath("categoryId")]} onValueChange={() => clearFieldError(errorPath("categoryId"))} />
                  <Field label="Quantity">
                    <Input name={`quantity-${key}`} type="number" inputMode="decimal" min="0.00000001" step="any" defaultValue="1" required aria-invalid={Boolean(fieldErrors[errorPath("quantity")])} onChange={() => clearFieldError(errorPath("quantity"))} />
                    {fieldErrors[errorPath("quantity")] && <small className="field-error" role="alert">{fieldErrors[errorPath("quantity")]}</small>}
                  </Field>
                  <Field label="Unit price">
                    <Input name={`price-${key}`} type="number" inputMode="decimal" min="0.00000001" step="any" required aria-invalid={Boolean(fieldErrors[errorPath("unitPrice")])} onChange={() => clearFieldError(errorPath("unitPrice"))} />
                    {fieldErrors[errorPath("unitPrice")] && <small className="field-error" role="alert">{fieldErrors[errorPath("unitPrice")]}</small>}
                  </Field>
                  <Field label="Tax">
                    <Select name={`tax-${key}`}><option value="">No tax</option>{taxes.map((tax) => <option key={tax.id} value={tax.id}>{tax.name} &middot; {tax.rate}%</option>)}</Select>
                  </Field>
                </fieldset>
              );
            })}
          </div>
          <Field label="Note"><Input name="note" maxLength={2000} /></Field>
          {(action.error || Object.keys(fieldErrors).length > 0) && <div className="form-error full" role="alert">{action.error || "Check the highlighted fields and try again."}</div>}
          <Button className="full" disabled={action.busy||!activeContacts.length||!itemCategories.length}>Post {kind}</Button>
        </form>
      </Modal>
      {contactOpen && <ContactModal workspace={workspace} open onOpenChange={setContactOpen} onCreated={setContactId} initialType={kind==="bill"?"vendor":"customer"}/>}
    </>
  );
}
function ContactModal({workspace,open:contactOpen,onOpenChange:setContactOpen,onCreated,initialType="customer"}:{
  workspace:Workspace;open:boolean;onOpenChange(v:boolean):void;onCreated?(id:string):void;initialType?:"customer"|"vendor";
}){
  const action=useAction();
  const addContact = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault(); event.stopPropagation();
      let contactId="";
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          contactId=unwrap(
            await window.ledgerApi.contacts.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              type: value(form, "type") as "customer" | "vendor" | "both",
              email: value(form, "email"),
              phone: value(form, "phone"),
              address: value(form, "address"),
            }),
          ).id;
        },
        () => {onCreated?.(contactId);setContactOpen(false)},
      );
    };
  return (      <Modal
        open={contactOpen}
        onOpenChange={setContactOpen}
        title="Add contact"
      >
        <form onSubmit={addContact} className="form-grid">
          <Field label="Name">
            <Input name="name" required />
          </Field>
          <Field label="Type">
            <Select name="type" defaultValue={initialType}>
              <option value="customer">Customer</option>
              <option value="vendor">Vendor</option>
              <option value="both">Both</option>
            </Select>
          </Field>
          <Field label="Email">
            <Input name="email" type="email" />
          </Field>
          <Field label="Phone">
            <Input name="phone" />
          </Field>
          <Field label="Address">
            <Input name="address" />
          </Field>
          {action.error && <div className="form-error full" role="alert">{action.error}</div>}
          <Button className="full">Create contact</Button>
        </form>
      </Modal>
);
}
function Contacts({ workspace }: { workspace: Workspace }) {
  const { contacts, taxes } = useLedgerStore(),
    [contactOpen, setContactOpen] = useState(false),
    [taxOpen, setTaxOpen] = useState(false),
    action = useAction();
  const addTax = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.taxes.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              rate: value(form, "rate"),
              mode: value(form, "mode") as "inclusive" | "exclusive",
            }),
          );
        },
        () => setTaxOpen(false),
      );
    };
  return (
    <>
      <PageHeader
        eyebrow="MASTER DATA"
        title="Contacts & taxes"
        description="Reusable contacts and tax rules."
        actions={
          <>
            <Button data-tour="tax" variant="secondary" onClick={() => setTaxOpen(true)}>
              Add tax
            </Button>
            <Button data-tour="contact" onClick={() => setContactOpen(true)}>Add contact</Button>
          </>
        }
      />
      <div className="two-column">
        <Card>
          <h2>Contacts</h2>
          <div className="simple-list">
            {contacts.map((contact) => (
              <div key={contact.id}>
                <span>
                  <strong>{contact.name}</strong>
                  <small>{contact.type}</small>
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2>Tax rates</h2>
          <div className="simple-list">
            {taxes.map((tax) => (
              <div key={tax.id}>
                <span>
                  <strong>{tax.name}</strong>
                  <small>{tax.mode}</small>
                </span>
                <Badge>{tax.rate}%</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <ContactModal workspace={workspace} open={contactOpen} onOpenChange={setContactOpen}/>
      <Modal open={taxOpen} onOpenChange={setTaxOpen} title="Add tax rate">
        <form onSubmit={addTax} className="form-grid">
          <Field label="Name">
            <Input name="name" required />
          </Field>
          <Field label="Rate %">
            <Input name="rate" type="number" inputMode="decimal" min="0" step="any" required />
          </Field>
          <Field label="Calculation">
            <Select name="mode">
              <option value="exclusive">Exclusive</option>
              <option value="inclusive">Inclusive</option>
            </Select>
          </Field>
          {action.error && <div className="form-error full" role="alert">{action.error}</div>}
          <Button className="full">Create tax</Button>
        </form>
      </Modal>
    </>
  );
}
function Recurring({ workspace }: { workspace: Workspace }) {
  const { rules, occurrences, accounts, categories } = useLedgerStore(),
    [open, setOpen] = useState(false),
    action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.recurring.create({
              workspaceId: workspace.id,
              name: value(form, "name"),
              frequency: value(form, "frequency") as
                | "daily"
                | "weekly"
                | "monthly"
                | "yearly",
              interval: Number(value(form, "interval")),
              nextDueDate: value(form, "date"),
              template: {
                workspaceId: workspace.id,
                date: value(form, "date"),
                type: "expense",
                amount: value(form, "amount"),
                fromAccountId: value(form, "from"),
                categoryId: value(form, "category"),
                note: value(form, "name"),
              },
            }),
          );
        },
        () => setOpen(false),
      );
    };
  return (
    <>
      <PageHeader
        eyebrow="SCHEDULED WORK"
        title="Recurring entries"
        description="Due entries wait for review."
        actions={<Button data-tour="rule" onClick={() => setOpen(true)}>New rule</Button>}
      />
      <div className="two-column">
        <Card>
          <h2>Pending occurrences</h2>
          <div className="simple-list">
            {occurrences
              .filter((item) => item.status === "pending")
              .map((item) => (
                <div key={item.id}>
                  <span>
                    <strong>{item.ruleName}</strong>
                    <small>Due {item.dueDate}</small>
                  </span>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void action.run(async () => {
                        unwrap(await window.ledgerApi.recurring.skip(item.id));
                      })
                    }
                  >
                    Skip
                  </Button>
                  <Button
                    onClick={() =>
                      void action.run(async () => {
                        unwrap(await window.ledgerApi.recurring.post(item.id));
                      })
                    }
                  >
                    Post
                  </Button>
                </div>
              ))}
          </div>
        </Card>
        <Card>
          <h2>Rules</h2>
          <div className="simple-list">
            {rules.map((rule) => (
              <div key={rule.id}>
                <span>
                  <strong>{rule.name}</strong>
                  <small>
                    Every {rule.interval} {rule.frequency}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Create recurring expense"
      >
        <form onSubmit={submit} className="form-grid">
          <Field label="Rule name">
            <Input name="name" required />
          </Field>
          <Field label="First due date">
            <Input name="date" type="date" defaultValue={today()} required />
          </Field>
          <Field label="Frequency">
            <Select name="frequency">
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="yearly">Yearly</option>
              <option value="daily">Daily</option>
            </Select>
          </Field>
          <Field label="Every">
            <Input name="interval" type="number" inputMode="numeric" min="1" step="1" defaultValue="1" required />
          </Field>
          <Field label="Amount">
            <Input name="amount" type="number" inputMode="decimal" min="0.00000001" step="any" required />
          </Field>
          <OptionField
            name="from"
            label="Pay from"
            items={accounts.filter((a) => !a.isArchived)}
          />
          <CategoryField
            name="category" kind="expense"
            categories={categories.filter(
              (c) => c.kind === "expense" && !c.isArchived,
            )}
          />
          {action.error && <div className="form-error full" role="alert">{action.error}</div>}
          <Button className="full" disabled={!accounts.some(a=>!a.isArchived)||!categories.some(c=>!c.isArchived&&c.kind==="expense")}>Create rule</Button>
        </form>
      </Modal>
    </>
  );
}
function Budgets({ workspace }: { workspace: Workspace }) {
  const { budgets, categories } = useLedgerStore(),
    [open, setOpen] = useState(false),
    action = useAction(),
    submit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void action.run(
        async () => {
          unwrap(
            await window.ledgerApi.budgets.upsert({
              workspaceId: workspace.id,
              categoryId: value(form, "category"),
              period: value(form, "period") as
                | "monthly"
                | "quarterly"
                | "yearly",
              startDate: value(form, "date"),
              plannedAmount: value(form, "amount"),
              currency: value(form, "currency"),
            }),
          );
        },
        () => setOpen(false),
      );
    };
  return (
    <>
      <PageHeader
        eyebrow="PLANNING"
        title="Budgets"
        description="Compare planned amounts with actual category activity."
        actions={<Button data-tour="budget" onClick={() => setOpen(true)}>Set budget</Button>}
      />
      <Card>
        <div className="budget-bars">
          {budgets.map((budget) => (
            <BudgetBar key={budget.id} budget={budget} />
          ))}
        </div>
        {!budgets.length && (
          <Empty
            title="No budgets"
            text="Set a target for an income or expense category."
          />
        )}
      </Card>
      <Modal open={open} onOpenChange={setOpen} title="Set budget">
        <form onSubmit={submit} className="form-grid">
          <CategoryField
            name="category"
            categories={categories.filter((c) => !c.isArchived)}
          />
          <Field label="Period">
            <Select name="period">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </Select>
          </Field>
          <Field label="Start date">
            <Input name="date" type="date" defaultValue={monthStart()} />
          </Field>
          <CurrencySelectField
            name="currency"
            defaultValue={workspace.currency}
          />
          <Field label="Planned amount">
            <Input name="amount" type="number" inputMode="decimal" min="0.00000001" step="any" required />
          </Field>
          {action.error && <div className="form-error full" role="alert">{action.error}</div>}
          <Button className="full" disabled={!categories.some(c=>!c.isArchived)}>Save budget</Button>
        </form>
      </Modal>
    </>
  );
}
function BudgetBar({
  budget,
}: {
  budget: {
    categoryName: string;
    actualAmount: string;
    plannedAmount: string;
    currency: string;
    period: string;
  };
}) {
  const percent = Math.min(
    100,
    (Number(budget.actualAmount) /
      Math.max(Number(budget.plannedAmount), 0.0001)) *
      100,
  );
  return (
    <div className="budget-row">
      <div>
        <span>
          <strong>{budget.categoryName}</strong>
          <small>{budget.period}</small>
        </span>
        <span>
          <Money value={budget.actualAmount} currency={budget.currency} /> of{" "}
          <Money value={budget.plannedAmount} currency={budget.currency} />
        </span>
      </div>
      <div className="progress">
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
function Reports({ workspace }: { workspace: Workspace }) {
  const requests=useRef(0);
  const [type, setType] = useState<ReportType>("profit-loss"),
    [from, setFrom] = useState(monthStart()),
    [to, setTo] = useState(today()),
    [report, setReport] = useState<ReportResult>(),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [showConverted,setShowConverted]=useState(false),
    [display,setDisplay]=useState(()=>{try{return localStorage.getItem(`tillgrove:display-currency:${workspace.id}`)||workspace.currency;}catch{return workspace.currency;}});
  const selectRange = (preset: "this-month" | "last-six-months") => {
    const range = dashboardPeriod(preset);
    setFrom(range.from);
    setTo(range.to);
  };
  const generate = useCallback(async (manual=false) => {
    const request=++requests.current;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
      setReport(undefined);
      setError("Choose a complete date range where From is not after To.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await window.ledgerApi.reports.generate(workspace.id, type, from, to, manual, showConverted?display:undefined);
      if(request!==requests.current)return;
      if (result.ok) {
        setReport(result.data);
        setError("");
      } else {
        setReport(undefined);
        setError(result.error.message);
      }
    } catch {
      if(request!==requests.current)return;
      setReport(undefined);
      setError("Could not generate this report.");
    } finally {
      if(request===requests.current)setLoading(false);
    }
  }, [workspace.id, type, from, to,showConverted,display]);
  useEffect(() => { const counter=requests; void generate(); return ()=>{counter.current++}; }, [generate]);
  const exportReport = async (format: "csv" | "xlsx" | "pdf") => {
    setError("");
    try {
      if(!report?.reportId)throw new Error('Report snapshot unavailable');
      const result = await window.ledgerApi.reports.export(workspace.id, report.reportId, format);
      if (!result.ok) setError(result.error.message);
      else if (result.data) award(workspace.id, "report");
    } catch {
      setError("Could not export this report.");
    }
  };
  const currencyCount = report ? new Set(report.trend?.length ? report.trend.map((point) => point.currency) : report.sections.map((section) => section.currency)).size : 0;
  const hasRows = Boolean(report && (report.sections.some((section) => section.rows.length > 0) || report.trend?.length));
  const generatedAt = report ? new Date(report.generatedAt).toLocaleString(workspace.locale, { dateStyle: "medium", timeStyle: "short" }) : "";
  return (
    <>
      <PageHeader
        eyebrow="FINANCIAL STATEMENTS"
        title="Reports"
        description="Review clear, currency-separated summaries for your selected period."
        actions={<Button data-tour="report" onClick={() => void generate(true)} disabled={loading}>{loading ? "Updating?" : "Run report"}</Button>}
      />
      <div className="report-layout">
        <Card className="report-control-card">
          <div className="report-filters">
            <Field label="Report">
              <Select value={type} onValueChange={v=>setType(v as ReportType)}>
                <option value="profit-loss">Profit & loss</option>
                <option value="balance-sheet">Balance sheet</option>
                <option value="cash-flow">Cash flow</option>
                <option value="net-worth">Net worth</option>
                <option value="category">Category breakdown</option>
                <option value="debt">Debt progress</option>
                <option value="income-expense-trend">Income vs expenses trend</option>
              </Select>
            </Field>
            <Field label="From"><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
            <Field label="To"><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
            <label className="account-converted-toggle"><input type="checkbox" checked={showConverted} onChange={event=>setShowConverted(event.target.checked)} /> Show estimated conversion</label>
            {showConverted && <Field label="Conversion currency"><CurrencyPicker label="Conversion currency" value={display} onValueChange={setDisplay} locale={workspace.locale}/></Field>}
            <div className="report-presets" role="group" aria-label="Report date range">
              <Button type="button" variant="secondary" aria-pressed={from === dashboardPeriod("this-month").from && to === dashboardPeriod("this-month").to} onClick={() => selectRange("this-month")}>This month</Button>
              <Button type="button" variant="secondary" aria-pressed={from === dashboardPeriod("last-six-months").from && to === dashboardPeriod("last-six-months").to} onClick={() => selectRange("last-six-months")}>Last 6 months</Button>
            </div>
            <div data-tour="export" className="report-export-group" role="group" aria-label="Export report">
              <span>Export</span>
              {([ ["csv", "CSV"], ["xlsx", "Excel"], ["pdf", "PDF"] ] as const).map(([format, label]) => <Button key={format} type="button" variant="secondary" disabled={!report || loading} onClick={() => void exportReport(format)}>{label}</Button>)}
            </div>
          </div>
        </Card>
        {error && <div className="form-error report-error" role="alert">{error}</div>}
        {report ? (
          <Card className="report-output">
            <div className="report-heading">
              <div><span className="eyebrow">REPORT READY</span><h2>{report.title}</h2><p>{["balance-sheet", "net-worth", "debt"].includes(report.type) ? `As of ${report.to} (all history)` : `${report.from} to ${report.to}`} | Generated {generatedAt}</p></div>
              <Badge tone="blue">{currencyCount} {currencyCount === 1 ? "currency" : "currencies"}</Badge>
            </div>
            {report.conversion && <section className="report-section" aria-label="Estimated conversion"><h3>Estimated conversion <span>{report.conversion.currency}</span></h3><p>{report.conversion.basis==='closing-date'?'Rates at the report end date.':'Rates for each entry date.'} Reference estimates are not official accounting rates.</p>{report.conversion.groups.map(group=><div key={group.label}><strong>{group.label}</strong><span>{group.valuation.total===null?'Unavailable: missing rates':`≈ ${currencyAmount(group.valuation.total,report.conversion!.currency,workspace.locale)}`}</span></div>)}{report.conversion.groups.some(group=>group.valuation.missing.length>0)&&<p role="status">Missing rates: {[...new Set(report.conversion.groups.flatMap(group=>group.valuation.missing.map(item=>`${item.currency} (${item.date})`)))].join(', ')}.</p>}{report.conversion.failedYears.length>0&&<p role="status">Some rate lookups failed for {report.conversion.failedYears.join(', ')}. Cached and manual rates remain available.</p>}<details><summary>Rate sources and dates</summary>{report.conversion.groups.flatMap(group=>group.valuation.ratesUsed.map(rate=>`${rate.base}/${rate.quote}: ${rate.rate} · ${rate.source} · observed ${rate.effectiveDate}${rate.requestedDate?` · requested ${rate.requestedDate}`:''}`)).filter((item,index,all)=>all.indexOf(item)===index).map(item=><p key={item}>{item}</p>)}</details></section>}
            {loading ? <div className="dashboard-loading" role="status">Refreshing report?</div> : !hasRows ? <Empty title="No activity in this period" text="Choose another date range or record activity to populate this report." /> : (
              <div className="report">
                {report.conversion && report.conversion.trend.length>0 && <section className="report-section"><h3>Estimated monthly trend <span>{report.conversion.currency}</span></h3>{report.conversion.trend.map(point=><div key={point.month}><span>{point.month}</span><span>Income {point.income.total===null?'Unavailable':`≈ ${currencyAmount(point.income.total,report.conversion!.currency,workspace.locale)}`} · Expenses {point.expenses.total===null?'Unavailable':`≈ ${currencyAmount(point.expenses.total,report.conversion!.currency,workspace.locale)}`}</span></div>)}</section>}
                {report.trend?.length ? (
                  <div className="trend-reports">
                    {[...new Set(report.trend.map((point) => point.currency))].map((currency) => {
                      const points = report.trend!.filter((point) => point.currency === currency);
                      return <section className="trend-report" key={currency}>
                        <h3>{currency} trend</h3>
                        <div className="trend-chart">
                          <ResponsiveContainer><BarChart data={points} margin={{ top: 8, right: 10, left: 4, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" /><XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={{ stroke: "var(--line)" }} tickLine={{ stroke: "var(--line)" }} /><YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip formatter={(amount, name) => [formatMoney(Number(amount), currency, workspace.locale), name]} contentStyle={{ background: "var(--surface-raised)", borderColor: "var(--line)", borderRadius: 10, color: "var(--ink)" }} /><Legend /><Bar dataKey="income" name="Income" fill="var(--success)" radius={[4, 4, 0, 0]} /><Bar dataKey="expenses" name="Expenses" fill="var(--danger)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
                        </div>
                        <div className="report-section trend-breakdown">{points.map((point) => <div key={point.month}><span>{point.month}</span><span>Income <Money value={point.income} currency={currency} tone="income" /> Expenses <Money value={point.expenses} currency={currency} tone="expense" /></span></div>)}</div>
                      </section>;
                    })}
                  </div>
                ) : null}
                {report.sections.map((section) => <section className="report-section" key={section.currency}>
                  <h3>{section.currency}<span>{section.rows.length} {section.rows.length === 1 ? "account" : "accounts"}</span></h3>
                  {section.rows.map((item) => {const converted=report.conversion?.rows.find(row=>row.accountId===item.id);return <div key={item.id}><span>{item.name}</span><span><Money value={item.amount} currency={section.currency} />{converted && <small className="report-converted-row">{converted.valuation.total===null?'Rate unavailable':`≈ ${currencyAmount(converted.valuation.total,report.conversion!.currency,workspace.locale)}`}</small>}</span></div>})}
                  <div className="report-total"><strong>Total</strong><Money value={section.total} currency={section.currency} /></div>
                </section>)}
                {report.excludesDeleted && <p className="report-disclosure">Deleted entries are excluded from this report.</p>}
              </div>
            )}
          </Card>
        ) : (
          <Card className="report-empty"><Empty title={loading ? "Preparing report" : "No report to show"} text={loading ? "Calculating the selected period?" : "Choose a valid date range to generate a report."} /></Card>
        )}
      </div>
    </>
  );
}
function Audit() {
  const audit = useLedgerStore((s) => s.audit);
  return (
    <>
      <PageHeader
        eyebrow="TRACEABILITY"
        title="Audit history"
        description="A permanent trail of ledger changes."
      />
      <Card>
        {audit.length ? (
          <div className="timeline">
            {audit.map((event) => (
              <div key={event.id}>
                <i />
                <span>
                  <strong>{event.action.replace(/_/g, " ")}</strong>
                  <small>
                    {event.entityType} · {event.entityId.slice(0, 8)}
                  </small>
                  {event.note && <p>{event.note}</p>}
                </span>
                <time>{new Date(event.createdAt).toLocaleString()}</time>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="No audit events"
            text="Changes appear here as you use the ledger."
          />
        )}
      </Card>
    </>
  );
}
function SettingsPage({ workspace }: { workspace: Workspace }) {
  const [status, setStatus] = useState<{ helloEnrolled: boolean }>(),

    [sampleMessage, setSampleMessage] = useState(""),
    [available, setAvailable] = useState(false),
    [message, setMessage] = useState<{success: boolean; text: string}>(),
    [theme, setTheme] = useState<AppTheme>("charcoal"),
    [setup, setSetup] = useState(() => readSetup(workspace.id)),
    isDemo = useLedgerStore(state=>state.demoIds.includes(workspace.id)),
    [backupBusy, setBackupBusy] = useState(false),
    [backupMessage, setBackupMessage] = useState("");
  useEffect(() => { setSetup(readSetup(workspace.id)); }, [workspace.id]);
  useEffect(() => {
    void window.ledgerApi.auth.status().then((result) => {
      if (result.ok) setStatus(result.data);
    });
    void platformAuthenticatorAvailable()
      .then(setAvailable)
      .catch(() => setAvailable(false));
    void window.ledgerApi.preferences.theme().then((result) => {
      if (result.ok) setTheme(result.data);
    });
  }, []);
  const enroll = async () => {
    try {
      const options = unwrap(await window.ledgerApi.auth.registrationOptions()),
        response = await registerWithPlatformAuthenticator(options);
      unwrap(await window.ledgerApi.auth.verifyRegistration(response));
      setStatus({ helloEnrolled: true });
      setMessage({success: true, text: "Windows Hello enrolled successfully."});
    } catch (reason) {
      setMessage({success: false, text: reason instanceof Error ? reason.message : "Enrollment failed"});
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="PREFERENCES & SECURITY"
        title="Settings"
        description="Workspace defaults and application access."
      />
      <div className="settings-layout">
        <nav className="settings-index" aria-label="Settings sections" onClick={event => {
          const link = (event.target as HTMLElement).closest("a");
          const destination = link?.hash.slice(1);
          if (destination) {
            event.preventDefault();
            const section = document.getElementById(destination);
            section?.focus({ preventScroll: true });
            section?.scrollIntoView({ block: "start" });
          }
        }}>
          <a href="#settings-workspace">Workspace</a>
          <a href="#settings-currencies">Currencies</a>
          <a href="#settings-device">Appearance &amp; security</a>
          <a href="#settings-backup">Backup &amp; cloud</a>
        </nav>
        <section tabIndex={-1} id="settings-workspace" aria-labelledby="settings-workspace-title">
          <h2 className="settings-group-title" id="settings-workspace-title">Workspace</h2>
          <div className="settings-grid">
        <Card>
          <h2>{workspace.name}</h2>
          <div className="settings-list">
            <div>
              <span>Locale</span>
              <strong>{workspace.locale}</strong>
            </div>
            <div>
              <span>Currency</span>
              <strong>{workspace.currency}</strong>
            </div>
            <div>
              <span>Timezone</span>
              <strong>{workspace.timezone}</strong>
            </div>
          </div>
        </Card>
        <Card><h2 data-tour="preferences">Your priorities</h2><p className="muted">Selected sections appear first in the sidebar. All sections remain available.</p><Field label="Use"><Select disabled={isDemo} value={workspace.purpose??""} onValueChange={async v=>{const purpose=v as Purpose;const r=await window.ledgerApi.workspaces.purpose(workspace.id,purpose);if(!r.ok)return setSampleMessage(r.error.message);const next={purpose,goals:setup.goals};setSetup(next);saveSetup(workspace.id,next);await useLedgerStore.getState().loadWorkspaces()}}><option disabled value="">Choose a purpose</option><option value="personal">Personal</option><option value="business">Business</option></Select></Field><div className="setup-options">{goalChoices.map(([id,label])=><label className="setup-choice" key={id}><input type="checkbox" checked={setup.goals.includes(id)} onChange={(event)=>{const next={...setup,goals:event.target.checked?[...setup.goals,id]:setup.goals.filter((item)=>item!==id)};setSetup(next);saveSetup(workspace.id,next)}}/>{label}</label>)}</div></Card>
        <PracticeTools workspace={workspace}/>
        {sampleMessage&&<p role="alert">{sampleMessage}</p>}
        <Card>
          <h2 data-tour="help">Getting started</h2><Button variant="secondary" onClick={()=>window.dispatchEvent(new Event("resume-setup"))}>Resume or restart setup</Button><ReminderSettings/>
          <p className="muted">Find your way from an empty workspace to your first recorded transaction.</p>
          <Button variant="secondary" onClick={() => window.dispatchEvent(new Event("open-guide"))}><BookOpen aria-hidden="true" /> Open quick guide</Button>
        </Card>
          </div>
        </section>
        <section tabIndex={-1} id="settings-currencies" aria-labelledby="settings-currencies-title"><h2 className="settings-group-title" id="settings-currencies-title">Currencies</h2><div className="settings-grid"><CurrencySettings key={workspace.id} workspace={workspace}/></div></section>
        <section tabIndex={-1} data-tour="theme" id="settings-device" aria-labelledby="settings-device-title">
          <h2 className="settings-group-title" id="settings-device-title">Appearance &amp; security</h2>
          <div className="settings-grid">
        <Card>
          <h2>Appearance</h2>
          <p className="muted">Choose a theme for this device.</p>
          <div className="theme-grid">
            {(
              ["charcoal", "vercel", "midnight", "dark", "peach", "pink", "citrus"] as AppTheme[]
            ).map((item) => (
              <button
                key={item}
                aria-pressed={theme === item}
                className={
                  theme === item ? "theme-option selected" : "theme-option"
                }
                onClick={() => {
                  document.documentElement.dataset.theme = item;
                  setTheme(item);
                  void window.ledgerApi.preferences.setTheme(item);
                }}
              >
                <i className={`theme-swatch ${item}`} />
                <span>{item}</span>
              </button>
            ))}
          </div>
        </Card>
        <PipPanel key={workspace.id} id={workspace.id} settings />
        <Card>
          <h2 data-tour="security">Windows Hello</h2>
          <p className="muted">
            The PIN locks the app. Your ledger and attachments stay unencrypted on this device. Windows Hello is optional. Use your device’s face recognition, fingerprint or Windows PIN to unlock Tillgrove. Your app PIN still works.
          </p>
          <div className="hello-status">
            <Badge
              tone={
                status?.helloEnrolled ? "green" : available ? "blue" : "neutral"
              }
            >
              {status?.helloEnrolled
                ? "Enrolled"
                : available
                  ? "Available"
                  : "Unavailable"}
            </Badge>
            {available && !status?.helloEnrolled && (
              <Button onClick={() => void enroll()}>Enroll</Button>
            )}
          </div>
          {message && (
            <div className="hello-feedback" role={message.success ? "status" : "alert"}>
              {message.success ? <CircleCheck aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
              <span>{message.text}</span>
            </div>
          )}
        </Card>
          </div>
        </section>
        <section tabIndex={-1} data-tour="backup" id="settings-backup" aria-labelledby="settings-backup-title">
          <h2 className="settings-group-title" id="settings-backup-title">Backup &amp; cloud</h2>
          <div className="settings-grid">
        <Card>
          <h2>Local backup</h2>
          <p className="muted">Back up all workspaces and attachments to a folder you choose. The backup is not encrypted, so store it somewhere secure.</p>
          <p className="muted">Restoring replaces current data and the PIN with those in the backup. Tillgrove will ask for confirmation and restart.</p>
          <div className="backup-actions">
            <Button data-tour="backup-action" disabled={backupBusy} onClick={() => { setBackupBusy(true); setBackupMessage(""); void window.ledgerApi.backup.create().then((result) => { if (!result.ok) setBackupMessage(result.error.message); else if (result.data) { award(workspace.id,"backup"); setBackupMessage(`Backup saved to ${result.data}`); } }).catch(() => setBackupMessage("Could not create the backup. Try again.")).finally(() => setBackupBusy(false)); }}>Create backup</Button>
            <Button variant="secondary" disabled={backupBusy} onClick={() => { setBackupBusy(true); setBackupMessage(""); void window.ledgerApi.backup.restore().then((result) => { if (!result.ok) setBackupMessage(result.error.message); }).catch(() => setBackupMessage("Could not restore the backup. Try again.")).finally(() => setBackupBusy(false)); }}>Restore backup</Button>
          </div>
          {backupMessage && <p role="status" className="backup-message">{backupMessage}</p>}
        </Card>
        <CloudBackupPanel />
          </div>
        </section>
      </div>

    </>
  );
}
function CurrencySelect({
  name,
  defaultValue = "LKR",
}: {
  name: string;
  defaultValue?: string;
}) {
  return <CurrencyPicker name={name} defaultValue={defaultValue} />;
}
function CurrencySelectField({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue: string;
}) {
  return (
    <Field label="Currency">
      <CurrencySelect name={name} defaultValue={defaultValue} />
    </Field>
  );
}
