import {t} from '../../language';
import { useState, useEffect, useRef, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronsUpDown,
  Cloud,
  FlaskConical,
  LayoutGrid,
  Lock,
  Palette,
  Pencil,
  Plus,
  Settings,
  UserRound,
} from "lucide-react";
import type { Workspace, CloudStatus } from "../../../shared/types";
import type { Page } from "../../App";
import { practiceWorkspace, useLedgerStore } from "../../store";
import { Button, Input, Field, Modal } from "../ui";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenuButton,
  useSidebar,
} from "../ui/sidebar";
import {
  WorkspaceAvatar,
  WorkspaceAppearance,
  initials,
  preference,
} from "./WorkspaceAvatar";
import { planName } from "./CloudFeatures";

type Link = [Page, string, ReactNode];
type Props = {
  workspace: Workspace;
  page: Page;
  go: (page: Page) => void;
  primary: Link[];
  secondary: Link[];
  purpose: (id: string) => string;
  create: () => void;
  guide: () => void;
  lock: () => void;
  status?: CloudStatus;
};
const localName = "tillgrove:display-name",
  lastReal = "tillgrove:last-real";
export function PracticeModeIndicator({ create }: { create: () => void }) {
  const { workspaces, demoIds, setWorkspace } = useLedgerStore();
  const live = workspaces.filter((w) => !demoIds.includes(w.id));
  const target = live.find((w) => w.id === preference(lastReal)) ?? live[0];
  return (
    <div className="practice-notice">
      <FlaskConical size={16} />
      <strong>
        Practice mode<span> · Sample data</span>
      </strong>
      <button onClick={() => (target ? setWorkspace(target.id) : create())}>
        {target ? "Return to finances" : "Create real workspace"}
      </button>
    </div>
  );
}
function SwitchTrigger({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Popover.Trigger data-tour={label.startsWith('Switch')?'switch':'profile'} className="tg-identity"  aria-label={label}>
          {children}
          <ChevronsUpDown size={15} />
        </Popover.Trigger>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tg-tip" side="right" sideOffset={8}>
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function AppSidebar({
  workspace: w,
  page,
  go,
  primary,
  secondary,
  purpose,
  create,
  guide,
  lock,
  status,
}: Props) {
  const { workspaces, demoIds, setWorkspace } = useLedgerStore();
  const { state, isMobile, setOpenMobile } = useSidebar(),
    rail = !isMobile && state === "collapsed";
  const [menu, open] = useState<"workspace" | "profile">(),
    [modal, show] = useState<"appearance" | "profile" | "manage">();
  const [name, rename] = useState(() => preference(localName)),
    [query, search] = useState(""),
    [more, expand] = useState(true);
  const [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  const practice = demoIds.includes(w.id),
    plan = planName(status),
    free =
      status !== undefined &&
      (!status.connected || status.account?.plan === null),
    user = name || "Local user";
  const lastTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!practice)
      try {
        localStorage.setItem(lastReal, w.id);
      } catch {
        /* optional */
      }
  }, [practice, w.id]);
  const secondaryActive = secondary.some(([id]) => id === page);
  useEffect(() => {
    if (secondaryActive) expand(true);
  }, [page, secondaryActive, w.id]);
  const close = () => {
    open(undefined);
    show(undefined);
    search("");
    fail("");
    setOpenMobile(false);
  };
  const navigate = (p: Page) => {
    close();
    go(p);
  };
  const select = (id: string) => {
    close();
    if (w.id !== id) {
      setWorkspace(id);
      go("dashboard");
    }
  };
  const startPractice = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await practiceWorkspace();
      if (useLedgerStore.getState().workspaceId === w.id) select(id);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to open practice mode");
    } finally {
      setBusy(false);
    }
  };
  const identity = (item: Workspace) => ({
    id: item.id,
    name: item.name,
    business: purpose(item.id) === "business",
  });
  const subtitle = (item: Workspace) =>
    (demoIds.includes(item.id) ? "Practice · " : "") +
    (item.purpose ? (identity(item).business ? "Business" : "Personal") : "Purpose unset");
  const matches = workspaces.filter((item) =>
    [item.name, item.currency, subtitle(item)]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const listing = (manage: boolean) => (
    <>
      {(manage || workspaces.length >= 6) && (
        <Input
          aria-label="Search workspaces"
          placeholder="Search workspaces"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <div className="ws-list">
        {matches.map((item) => (
          <div key={item.id}>
            <button
              className="tg-identity"
              title={item.name}
              aria-pressed={item.id === w.id}
              onClick={() => select(item.id)}
            >
              <WorkspaceAvatar {...identity(item)} />
              <span className="tg-copy">
                <strong>{item.name}</strong>
                <small>
                  {subtitle(item)} · {item.currency}
                </small>
              </span>
              {item.id === w.id && <Check size={16} />}
            </button>
            {manage && (
              <button
                aria-label={"Settings for " + item.name}
                onClick={() => {
                  select(item.id);
                  go("settings");
                }}
              >
                <Settings size={16} />
              </button>
            )}
          </div>
        ))}
        {!matches.length && <p role="status">No matching workspaces</p>}
      </div>
      <button
        className="tg-action"
        onClick={() => {
          close();
          create();
        }}
      >
        <Plus />
        Create workspace
      </button>
    </>
  );
  const links = (items: Link[]) =>
    items.map(([id, label, icon]) => (
      <SidebarMenuButton
        key={id}
        tooltip={t(label)}
        isActive={page === id}
        onClick={() => navigate(id)}
      >
        {icon}
        <span>{t(label)}</span>
      </SidebarMenuButton>
    ));
  const popup = (
    which: "workspace" | "profile",
    label: string,
    trigger: ReactNode,
    children: ReactNode,
  ) => (
    <Popover.Root
      open={menu === which}
      onOpenChange={(v) => {
        open(v ? which : undefined);
        search("");
        fail("");
        if (v) lastTrigger.current = document.activeElement as HTMLElement;
      }}
    >
      <SwitchTrigger label={label}>{trigger}</SwitchTrigger>
      <Popover.Portal>
        <Popover.Content
          className="tg-popup"
          aria-label={
            which === "workspace" ? "Your workspaces" : "User profile"
          }
          side={rail ? "right" : which === "profile" ? "top" : "bottom"}
          align={rail && which === "profile" ? "end" : "start"}
          sideOffset={8}
          collisionPadding={{ top: 38, bottom: 10, left: 8, right: 8 }}
          onCloseAutoFocus={(e) => {
            if (document.querySelector(".modal")) e.preventDefault();
          }}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
  const dialog = (next: typeof modal) => {
    open(undefined);
    search("");
    show(next);
  };
  const finish = () => {
    show(undefined);
    search("");
    lastTrigger.current?.focus();
  };
  const avatar = (
    <span className="ws-avatar">{name ? initials(name) : <UserRound />}</span>
  );
  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          {popup(
            "workspace",
            "Switch workspace, " + w.name + ", " + subtitle(w),
            <>
              <WorkspaceAvatar {...identity(w)} />
              <span className="tg-copy">
                <strong>{w.name}</strong>
                <small>{subtitle(w)}</small>
              </span>
            </>,
            <>
              <div className="tg-heading">Your workspaces</div>
              {listing(false)}
              <button
                className="tg-action"
                onClick={() => navigate("settings")}
              >
                <Settings />
                Workspace settings
              </button>
              <button
                className="tg-action"
                onClick={() => dialog("appearance")}
              >
                <Palette />
                Customize workspace
              </button>
              {!practice && (
                <button
                  className="tg-action"
                  disabled={busy}
                  onClick={() => void startPractice()}
                >
                  <FlaskConical />
                  Explore practice mode
                </button>
              )}
              <button className="tg-action" onClick={() => dialog("manage")}>
                <LayoutGrid />
                Manage workspaces
              </button>
              {error && <p role="alert">{error}</p>}
            </>,
          )}
        </SidebarHeader>
        <SidebarContent>
          <div className="tg-heading">Workspace</div>
          {links(primary)}
          {secondary.length > 0 && (
            <details
              className="tg-more"
              open={rail || more}
              onToggle={(e) => {
                if (!rail) expand(e.currentTarget.open);
              }}
            >
              <summary>More</summary>
              {["Finance", "Insights"].map((group) => {
                const items = secondary.filter(
                  ([id]) =>
                    ["reports", "audit"].includes(id) ===
                    (group === "Insights"),
                );
                return items.length ? (
                  <div key={group}>
                    <div className="tg-heading">{group}</div>
                    {links(items)}
                  </div>
                ) : null;
              })}
            </details>
          )}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenuButton
            tooltip={t("Settings")}
            isActive={page === "settings"}
            onClick={() => navigate("settings")}
          >
            <Settings />
            <span>{t("Settings")}</span>
          </SidebarMenuButton>
          {free && (
            <SidebarMenuButton
              className="tg-cloud"
              tooltip="Cloud features"
              isActive={page === "cloud-features"}
              onClick={() => navigate("cloud-features")}
            >
              <Cloud />
              <span>Cloud features</span>
              <ArrowUpRight />
            </SidebarMenuButton>
          )}
          {popup(
            "profile",
            "User profile, " + user + ", " + plan,
            <>
              {avatar}
              <span className="tg-copy">
                <strong>{user}</strong>
                <small>{plan}</small>
              </span>
            </>,
            <>
              <div className="tg-profile">
                {avatar}
                <span className="tg-copy">
                  <strong>{user}</strong>
                  <small>{plan}</small>
                </span>
              </div>
              <p className="muted">Your data is saved on this device.</p>
              <button className="tg-action" onClick={() => dialog("profile")}>
                <Pencil />
                Edit display name
              </button>
              {free && (
                <button
                  className="tg-action"
                  onClick={() => navigate("cloud-features")}
                >
                  <Cloud />
                  View plans
                </button>
              )}
              <button
                className="tg-action"
                onClick={() => {
                  close();
                  guide();
                }}
              >
                <BookOpen />
                Tillgrove Guide
              </button>
              {status?.configured && (
                <button
                  className="tg-action"
                  onClick={() => {
                    navigate("settings");
                    requestAnimationFrame(() =>
                      document
                        .getElementById("cloud-backup-heading")
                        ?.scrollIntoView({ block: "center" }),
                    );
                  }}
                >
                  <UserRound />
                  Cloud account
                </button>
              )}
              <button
                className="tg-action"
                onClick={() => navigate("settings")}
              >
                <Settings />
                Settings
              </button>
              <button
                className="tg-action"
                onClick={() => {
                  close();
                  lock();
                }}
              >
                <Lock />
                Lock application
              </button>
            </>,
          )}
        </SidebarFooter>
      </Sidebar>
      <Modal
        open={!!modal}
        onOpenChange={(v) => {
          if (!v) finish();
        }}
        title={
          modal === "appearance"
            ? "Customize workspace"
            : modal === "manage"
              ? "Manage workspaces"
              : "Edit display name"
        }
        description={
          modal === "manage"
            ? "Select a workspace or open its settings."
            : "Saved on this device only."
        }
      >
        {modal === "appearance" ? (
          <WorkspaceAppearance {...identity(w)} close={finish} />
        ) : modal === "manage" ? (
          <div className="tg-manage">{listing(true)}</div>
        ) : (
          <form
            className="ws-custom"
            onSubmit={(e) => {
              e.preventDefault();
              const next = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              localStorage.setItem(localName, next);
              rename(next);
              finish();
            }}
          >
            <Field label="Display name">
              <Input
                name="name"
                placeholder="Local user"
                defaultValue={name}
                maxLength={60}
              />
            </Field>
            <Button>Save name</Button>
          </form>
        )}
      </Modal>
    </>
  );
}
